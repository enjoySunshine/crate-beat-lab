import { Logger } from "../../../util/log.js";
import { vec } from "../../../math/vector.js";
import { ImageFiltering, parseImageFiltering } from "../../filtering.js";
import { GraphicsDiagnostics } from "../../graphics-diagnostics.js";
import { ImageSource, ImageSourceAttributeConstants } from "../../image-source.js";
import { parseImageWrapping } from "../../wrapping.js";
import { Framebuffer } from "../framebuffer.js";
import { glsl } from "../glsl.js";
import { VertexLayout } from "../vertex-layout.js";
const defaultPassthroughFragment = glsl`
in vec2 v_uv;
uniform sampler2D u_image;
out vec4 fragColor;
void main() {
  fragColor = texture(u_image, v_uv);
}`;
const quadVertexSource = glsl`
in vec2 a_position;
in vec2 a_uv;
out vec2 v_uv;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = a_uv;
}`;
function getSourceDimensions(graphicsContext, source) {
  if (source instanceof Framebuffer) {
    return [source.width, source.height];
  }
  if (source instanceof ImageSource) {
    return [source.width, source.height];
  }
  const gl = graphicsContext.__gl;
  return [gl.drawingBufferWidth, gl.drawingBufferHeight];
}
class ShaderPass {
  constructor(options) {
    this._logger = Logger.getInstance();
    this._initialUniforms = null;
    this._shader = null;
    this._layout = null;
    this._disposed = false;
    const { graphicsContext, name, fragmentSource, uniforms, scale, filtering } = options;
    this._graphicsContext = graphicsContext.asWebGL("ShaderPass");
    this.name = name ?? "anonymous shader pass";
    this._fragmentSource = fragmentSource ? fragmentSource : defaultPassthroughFragment;
    this._initialUniforms = uniforms ?? null;
    this.scale = scale ?? 1;
    this.filtering = filtering ?? ImageFiltering.Blended;
    if (true) {
      if (this._fragmentSource.includes("u_screen_texture")) {
        this._logger.warnOnce(
          `ShaderPass "${this.name}" references u_screen_texture which is only available to a Material's composite fragmentSource, passes run in texture space. Pass the screen as an explicit source instead.`
        );
      }
    }
  }
  _initialize() {
    if (this._shader) {
      return;
    }
    if (this._disposed) {
      throw new Error(`ShaderPass "${this.name}" has been disposed and cannot be used. Create a new pass instance.`);
    }
    if (!this._graphicsContext) {
      throw new Error(`ShaderPass "${this.name}" requires the WebGL graphics context`);
    }
    this._shader = this._graphicsContext.createShader({
      name: `pass ${this.name}`,
      vertexSource: quadVertexSource,
      fragmentSource: this._fragmentSource,
      uniforms: this._initialUniforms
    });
    this._layout = new VertexLayout({
      gl: this._graphicsContext.__gl,
      shader: this._shader,
      vertexBuffer: this._graphicsContext.__screenQuadBuffer,
      attributes: [
        ["a_position", 2],
        ["a_uv", 2]
      ],
      suppressWarnings: true
    });
    this._initialUniforms = null;
  }
  /**
   * The compiled {@apilink Shader} backing this pass, compiling it if necessary
   */
  getShader() {
    this._initialize();
    return this._shader;
  }
  /**
   * Declarative uniforms for this pass, changes are uploaded on the next draw
   */
  get uniforms() {
    if (this._shader) {
      return this._shader.uniforms;
    }
    if (!this._initialUniforms) {
      this._initialUniforms = {};
    }
    return this._initialUniforms;
  }
  _resolveSource(name, source) {
    if (source instanceof Framebuffer) {
      return { name, texture: source.texture, width: source.width, height: source.height };
    }
    if (source instanceof ImageSource) {
      if (!source.isLoaded) {
        this._logger.warnOnce(`ShaderPass "${this.name}" source "${name}" is an ImageSource that is not loaded, it will sample black`);
        return { name, texture: null };
      }
      const image = source.image;
      const maybeFiltering = image.getAttribute(ImageSourceAttributeConstants.Filtering);
      const filtering = maybeFiltering ? parseImageFiltering(maybeFiltering) : null;
      const wrapX = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingX));
      const wrapY = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingY));
      const texture = this._graphicsContext.textureLoader.load(image, { filtering, wrapping: { x: wrapX, y: wrapY } });
      return { name, texture, width: image.width, height: image.height };
    }
    return { name, texture: source };
  }
  draw(sourceOrOptions, maybeDestination) {
    let options;
    if (sourceOrOptions instanceof Framebuffer || sourceOrOptions instanceof ImageSource || sourceOrOptions instanceof WebGLTexture || maybeDestination !== void 0) {
      options = { source: sourceOrOptions, destination: maybeDestination ?? null };
    } else {
      options = sourceOrOptions;
    }
    if (!this._graphicsContext) {
      return;
    }
    this._initialize();
    const gl = this._graphicsContext.__gl;
    const shader = this._shader;
    const { destination, uniforms, elapsed } = options;
    const resolved = [];
    let primary;
    if (options.sources) {
      for (const [name, source] of Object.entries(options.sources)) {
        resolved.push(this._resolveSource(name, source));
      }
      primary = resolved[0];
    }
    if (options.source !== void 0) {
      primary = this._resolveSource("u_image", options.source);
      resolved.unshift(primary);
    }
    if (uniforms) {
      for (const [key, value] of Object.entries(uniforms)) {
        shader.uniforms[key] = value;
      }
    }
    shader.use();
    const destinationWidth = destination ? destination.width : gl.drawingBufferWidth;
    const destinationHeight = destination ? destination.height : gl.drawingBufferHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER, destination ? destination.glFramebuffer : null);
    gl.viewport(0, 0, destinationWidth, destinationHeight);
    for (let slot = 0; slot < resolved.length; slot++) {
      gl.activeTexture(gl.TEXTURE0 + slot);
      gl.bindTexture(gl.TEXTURE_2D, resolved[slot].texture);
      shader.trySetUniformInt(resolved[slot].name, slot);
    }
    if (!("u_resolution" in shader.uniforms)) {
      shader.trySetUniformFloatVector("u_resolution", vec(destinationWidth, destinationHeight));
    }
    if (!("u_texelSize" in shader.uniforms) && primary?.width && primary?.height) {
      shader.trySetUniformFloatVector("u_texelSize", vec(1 / primary.width, 1 / primary.height));
    }
    if (!("u_time_ms" in shader.uniforms)) {
      shader.trySetUniformFloat("u_time_ms", performance.now());
    }
    if (!("u_elapsed_ms" in shader.uniforms)) {
      shader.trySetUniformFloat("u_elapsed_ms", elapsed ?? 0);
    }
    this._layout.use();
    gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    GraphicsDiagnostics.DrawCallCount++;
  }
  /**
   * Deletes the compiled shader program, the pass cannot be used afterwards
   */
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      this._shader?.dispose();
      this._shader = null;
      this._layout = null;
    }
  }
}
export {
  ShaderPass,
  getSourceDimensions
};
