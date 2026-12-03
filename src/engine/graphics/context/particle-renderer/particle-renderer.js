import { Shader } from "../shader.js";
import particleVertexSource from "../../../_asset_stub.js";
import particleFragmentSource from "../../../_asset_stub.js";
import { vec } from "../../../math/vector.js";
import { Color } from "../../../color.js";
import { ImageSourceAttributeConstants } from "../../image-source.js";
import { parseImageWrapping } from "../../wrapping.js";
import { parseImageFiltering } from "../../filtering.js";
import { ParticleTransform } from "../../../particles/particles.js";
class ParticleRenderer {
  constructor() {
    this.type = "ex.particle";
    this.priority = 0;
  }
  initialize(gl, context) {
    this._gl = gl;
    this._context = context;
    this._shader = new Shader({
      graphicsContext: context,
      vertexSource: particleVertexSource,
      fragmentSource: particleFragmentSource,
      onPreLink: (program) => {
        gl.transformFeedbackVaryings(
          program,
          ["finalPosition", "finalVelocity", "finalRotation", "finalAngularVelocity", "finalLifeMs"],
          gl.INTERLEAVED_ATTRIBS
        );
      }
    });
    this._shader.compile();
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
  }
  _getTexture(image) {
    const maybeFiltering = image.getAttribute(ImageSourceAttributeConstants.Filtering);
    const filtering = maybeFiltering ? parseImageFiltering(maybeFiltering) : null;
    const wrapX = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingX));
    const wrapY = parseImageWrapping(image.getAttribute(ImageSourceAttributeConstants.WrappingY));
    const force = image.getAttribute("forceUpload") === "true" ? true : false;
    const texture = this._context.textureLoader.load(
      image,
      {
        filtering,
        wrapping: { x: wrapX, y: wrapY }
      },
      force
    );
    image.removeAttribute("forceUpload");
    return texture;
  }
  draw(renderer, elapsed) {
    const gl = this._gl;
    this._shader.use();
    this._shader.setUniformMatrix("u_matrix", this._context.ortho);
    const transform = renderer.particle.transform === ParticleTransform.Local ? this._context.getTransform() : this._context.getTransform().multiply(renderer.emitter.transform.get().inverse);
    this._shader.setUniformAffineMatrix("u_transform", transform);
    this._shader.setUniformBoolean("fade", renderer.particle.fade ? true : false);
    this._shader.setUniformBoolean("useTexture", renderer.particle.graphic ? true : false);
    this._shader.setUniformFloat("maxLifeMs", renderer.particle.life ?? 2e3);
    this._shader.setUniformFloat("deltaMs", elapsed);
    this._shader.setUniformFloatVector("gravity", renderer.particle.acc ?? vec(0, 0));
    this._shader.setUniformFloatColor("beginColor", renderer.particle.beginColor ?? Color.Transparent);
    this._shader.setUniformFloatColor("endColor", renderer.particle.endColor ?? Color.Transparent);
    let startSize = renderer.particle.startSize ?? 0;
    let endSize = renderer.particle.endSize ?? 0;
    const size = renderer.particle.size ?? 0;
    if (size > 0) {
      startSize = size;
      endSize = size;
    }
    this._shader.setUniformFloat("startSize", startSize ?? 10);
    this._shader.setUniformFloat("endSize", endSize ?? 10);
    this._shader.setUniformFloat("startOpacity", renderer.particle.opacity ?? 1);
    if (renderer.particle.focus) {
      this._shader.setUniformFloatVector("focus", renderer.particle.focus);
      this._shader.setUniformFloat("focusAccel", renderer.particle.focusAccel ?? 0);
    }
    if (renderer.particle.graphic) {
      const graphic = renderer.particle.graphic;
      const texture = this._getTexture(graphic.image.image);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      this._shader.setUniformInt("graphic", 0);
    }
    renderer.draw(gl);
  }
  get hasPendingDraws() {
    return false;
  }
  flush() {
  }
  dispose() {
  }
}
export {
  ParticleRenderer
};
