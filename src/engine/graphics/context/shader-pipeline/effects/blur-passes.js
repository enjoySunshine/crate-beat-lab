import { vec } from "../../../../math/vector.js";
import { glsl } from "../../glsl.js";
import { ShaderPass } from "../shader-pass.js";
import { ShaderPipeline } from "../shader-pipeline.js";
const gaussianBlurFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_texelSize;
uniform vec2 u_direction;
uniform float u_strength;
out vec4 fragColor;
void main() {
  vec2 offset = u_texelSize * u_direction * u_strength;
  // 9-tap gaussian, weights sum to 1.0
  vec4 sum = texture(u_image, v_uv) * 0.2270270270;
  sum += texture(u_image, v_uv + offset * 1.0) * 0.1945945946;
  sum += texture(u_image, v_uv - offset * 1.0) * 0.1945945946;
  sum += texture(u_image, v_uv + offset * 2.0) * 0.1216216216;
  sum += texture(u_image, v_uv - offset * 2.0) * 0.1216216216;
  sum += texture(u_image, v_uv + offset * 3.0) * 0.0540540541;
  sum += texture(u_image, v_uv - offset * 3.0) * 0.0540540541;
  sum += texture(u_image, v_uv + offset * 4.0) * 0.0162162162;
  sum += texture(u_image, v_uv - offset * 4.0) * 0.0162162162;
  fragColor = sum;
}`;
function createBlurPasses(options) {
  const { graphicsContext, scale, strength } = options;
  return [
    new ShaderPass({
      graphicsContext,
      name: "gaussian blur horizontal",
      fragmentSource: gaussianBlurFragmentSource,
      scale: scale ?? 0.5,
      uniforms: {
        u_direction: vec(1, 0),
        u_strength: strength ?? 1
      }
    }),
    new ShaderPass({
      graphicsContext,
      name: "gaussian blur vertical",
      fragmentSource: gaussianBlurFragmentSource,
      uniforms: {
        u_direction: vec(0, 1),
        u_strength: strength ?? 1
      }
    })
  ];
}
class BlurEffect {
  constructor(options) {
    this.scale = options.scale ?? 0.5;
    this._pipeline = new ShaderPipeline({
      graphicsContext: options.graphicsContext,
      name: "blur effect",
      passes: createBlurPasses(options)
    });
    [this._horizontal, this._vertical] = this._pipeline.passes;
  }
  /**
   * Blur radius multiplier in texels of the (downsampled) blur resolution
   */
  get strength() {
    return this._horizontal.uniforms.u_strength;
  }
  set strength(value) {
    this._horizontal.uniforms.u_strength = value;
    this._vertical.uniforms.u_strength = value;
  }
  process(source, destination, options) {
    this._pipeline.process(source, destination, options);
  }
  /**
   * Every internal pass's compiled {@apilink Shader}, in the order they run
   */
  getShaders() {
    return this._pipeline.getShaders();
  }
  dispose() {
    this._pipeline.dispose();
  }
}
export {
  BlurEffect,
  createBlurPasses,
  gaussianBlurFragmentSource
};
