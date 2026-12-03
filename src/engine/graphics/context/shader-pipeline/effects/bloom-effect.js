import { vec } from "../../../../math/vector.js";
import { ImageFiltering } from "../../../filtering.js";
import { Framebuffer } from "../../framebuffer.js";
import { glsl } from "../../glsl.js";
import { getSourceDimensions, ShaderPass } from "../shader-pass.js";
import { mergePassSources } from "../shader-pipeline.js";
const thresholdFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform float u_threshold;
out vec4 fragColor;
void main() {
  vec4 color = texture(u_image, v_uv);
  float luminance = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
  fragColor = luminance > u_threshold ? color : vec4(0.0);
}`;
const downsampleFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_texelSize;
out vec4 fragColor;
void main() {
  vec4 A = texture(u_image, v_uv + u_texelSize * vec2(-1.0,  1.0));
  vec4 B = texture(u_image, v_uv + u_texelSize * vec2( 0.0,  1.0));
  vec4 C = texture(u_image, v_uv + u_texelSize * vec2( 1.0,  1.0));
  vec4 D = texture(u_image, v_uv + u_texelSize * vec2(-0.5,  0.5));
  vec4 E = texture(u_image, v_uv + u_texelSize * vec2( 0.5,  0.5));
  vec4 F = texture(u_image, v_uv + u_texelSize * vec2(-1.0,  0.0));
  vec4 G = texture(u_image, v_uv);
  vec4 H = texture(u_image, v_uv + u_texelSize * vec2( 1.0,  0.0));
  vec4 I = texture(u_image, v_uv + u_texelSize * vec2(-0.5, -0.5));
  vec4 J = texture(u_image, v_uv + u_texelSize * vec2( 0.5, -0.5));
  vec4 K = texture(u_image, v_uv + u_texelSize * vec2(-1.0, -1.0));
  vec4 L = texture(u_image, v_uv + u_texelSize * vec2( 0.0, -1.0));
  vec4 M = texture(u_image, v_uv + u_texelSize * vec2( 1.0, -1.0));

  vec4 quadNW = (A + B + F + G) * 0.25;
  vec4 quadNE = (B + C + G + H) * 0.25;
  vec4 quadSW = (F + G + K + L) * 0.25;
  vec4 quadSE = (G + H + L + M) * 0.25;
  vec4 quadC  = (D + E + I + J) * 0.25;

  // weights sum to exactly 1.0, no change in brightness
  fragColor = 0.125 * (quadNW + quadNE + quadSW + quadSE) + 0.5 * quadC;
}`;
const upsampleMergeFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_larger;
uniform sampler2D u_smaller;
uniform vec2 u_texelSize;
out vec4 fragColor;
void main() {
  vec4 A = texture(u_smaller, v_uv + u_texelSize * vec2(-1.0,  1.0));
  vec4 B = texture(u_smaller, v_uv + u_texelSize * vec2( 1.0,  1.0));
  vec4 C = texture(u_smaller, v_uv + u_texelSize * vec2(-1.0, -1.0));
  vec4 D = texture(u_smaller, v_uv + u_texelSize * vec2( 1.0, -1.0));
  vec4 blurred = (A + B + C + D) * 0.25;

  fragColor = blurred + texture(u_larger, v_uv);
}`;
const combineFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform sampler2D u_original;
uniform float u_intensity;
out vec4 fragColor;
void main() {
  vec4 original = texture(u_original, v_uv);
  vec4 bloom = texture(u_image, v_uv) * u_intensity;
  fragColor = clamp(original + bloom, 0.0, 1.0);
}`;
class BloomEffect {
  constructor(options) {
    this._downFramebuffers = [];
    this._upFramebuffers = [];
    this._disposed = false;
    const { graphicsContext, threshold, intensity, levels } = options;
    this._graphicsContext = graphicsContext.asWebGL("BloomEffect");
    this._levels = Math.max(1, levels ?? 4);
    this._threshold = new ShaderPass({
      graphicsContext,
      name: "bloom threshold",
      fragmentSource: thresholdFragmentSource,
      uniforms: {
        u_threshold: threshold ?? 0.8
      }
    });
    this._downsample = new ShaderPass({
      graphicsContext,
      name: "bloom downsample",
      fragmentSource: downsampleFragmentSource
    });
    this._upsampleMerge = new ShaderPass({
      graphicsContext,
      name: "bloom upsample merge",
      fragmentSource: upsampleMergeFragmentSource
    });
    this._combine = new ShaderPass({
      graphicsContext,
      name: "bloom combine",
      fragmentSource: combineFragmentSource,
      uniforms: {
        u_intensity: intensity ?? 1
      }
    });
  }
  /**
   * Luminance cutoff (0-1) above which pixels contribute to the bloom
   */
  get threshold() {
    return this._threshold.uniforms.u_threshold;
  }
  set threshold(value) {
    this._threshold.uniforms.u_threshold = value;
  }
  /**
   * Multiplies the bloom light **added on top of** the original image.
   *
   * 1 is the neutral amount, values above 1 read as hotter, values below 1 are subtle.
   */
  get intensity() {
    return this._combine.uniforms.u_intensity;
  }
  set intensity(value) {
    this._combine.uniforms.u_intensity = value;
  }
  _ensureFramebuffers(graphicsContext, sourceWidth, sourceHeight) {
    let width = sourceWidth;
    let height = sourceHeight;
    for (let level = 0; level < this._levels; level++) {
      width = Math.max(1, Math.floor(width / 2));
      height = Math.max(1, Math.floor(height / 2));
      if (!this._downFramebuffers[level]) {
        this._downFramebuffers[level] = new Framebuffer({
          graphicsContext,
          width,
          height,
          filtering: ImageFiltering.Blended
        });
      } else {
        this._downFramebuffers[level].resize(width, height);
      }
      if (level < this._levels - 1) {
        if (!this._upFramebuffers[level]) {
          this._upFramebuffers[level] = new Framebuffer({
            graphicsContext,
            width,
            height,
            filtering: ImageFiltering.Blended
          });
        } else {
          this._upFramebuffers[level].resize(width, height);
        }
      }
    }
  }
  process(source, destination, options) {
    if (this._disposed) {
      throw new Error("BloomEffect has been disposed and cannot be used. Create a new effect instance.");
    }
    const elapsed = options?.elapsed;
    const uniforms = options?.uniforms;
    const extraSources = options?.sources;
    if (!this._graphicsContext) {
      return;
    }
    const [sourceWidth, sourceHeight] = getSourceDimensions(this._graphicsContext, source);
    this._ensureFramebuffers(this._graphicsContext, sourceWidth, sourceHeight);
    this._threshold.draw({
      sources: mergePassSources({ u_image: source }, extraSources),
      destination: this._downFramebuffers[0],
      uniforms,
      elapsed
    });
    for (let level = 1; level < this._levels; level++) {
      const target = this._downFramebuffers[level];
      this._downsample.draw({
        sources: mergePassSources({ u_image: this._downFramebuffers[level - 1] }, extraSources),
        destination: target,
        uniforms: {
          ...uniforms,
          u_texelSize: vec(target.texelSize[0], target.texelSize[1])
        }
      });
    }
    let smaller = this._downFramebuffers[this._levels - 1];
    for (let level = this._levels - 2; level >= 0; level--) {
      this._upsampleMerge.draw({
        sources: mergePassSources({ u_larger: this._downFramebuffers[level], u_smaller: smaller }, extraSources),
        destination: this._upFramebuffers[level],
        uniforms
      });
      smaller = this._upFramebuffers[level];
    }
    this._combine.draw({
      sources: mergePassSources({ u_image: smaller, u_original: source }, extraSources),
      destination,
      uniforms,
      elapsed
    });
  }
  /**
   * Every internal pass's compiled {@apilink Shader}, in the order they run: threshold,
   * downsample, upsample-merge, combine
   */
  getShaders() {
    return [this._threshold, this._downsample, this._upsampleMerge, this._combine].map((pass) => pass.getShader());
  }
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      this._threshold.dispose();
      this._downsample.dispose();
      this._upsampleMerge.dispose();
      this._combine.dispose();
      for (const framebuffer of this._downFramebuffers) {
        framebuffer.dispose();
      }
      for (const framebuffer of this._upFramebuffers) {
        framebuffer.dispose();
      }
      this._downFramebuffers.length = 0;
      this._upFramebuffers.length = 0;
    }
  }
}
export {
  BloomEffect
};
