import { Color } from "../../../../color.js";
import { vec } from "../../../../math/vector.js";
import { glsl } from "../../glsl.js";
import { ShaderPass } from "../shader-pass.js";
import { ShaderPipeline } from "../shader-pipeline.js";
import { gaussianBlurFragmentSource } from "./blur-passes.js";
const silhouetteFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform vec4 u_glow_color;
uniform float u_glow_intensity;
out vec4 fragColor;
void main() {
  float alpha = texture(u_image, v_uv).a;
  // premultiplied glow color scaled by the silhouette
  fragColor = vec4(u_glow_color.rgb * u_glow_color.a, u_glow_color.a) * alpha * u_glow_intensity;
}`;
const compositeFragmentSource = glsl`#pragma excalibur premultiply(off)
in vec2 v_uv;
uniform sampler2D u_image;
uniform sampler2D u_original;
out vec4 fragColor;
void main() {
  vec4 original = texture(u_original, v_uv);
  vec4 glow = clamp(texture(u_image, v_uv), 0.0, 1.0);
  fragColor = original + glow * (1.0 - original.a);
}`;
function createGlowPasses(options) {
  const { graphicsContext, color, scale, strength, intensity } = options;
  return [
    new ShaderPass({
      graphicsContext,
      name: "glow silhouette",
      fragmentSource: silhouetteFragmentSource,
      scale: scale ?? 0.5,
      uniforms: {
        u_glow_color: color ?? Color.White,
        u_glow_intensity: intensity ?? 1
      }
    }),
    new ShaderPass({
      graphicsContext,
      name: "glow blur horizontal",
      fragmentSource: gaussianBlurFragmentSource,
      scale: scale ?? 0.5,
      uniforms: {
        u_direction: vec(1, 0),
        u_strength: strength ?? 2
      }
    }),
    new ShaderPass({
      graphicsContext,
      name: "glow blur vertical",
      fragmentSource: gaussianBlurFragmentSource,
      scale: scale ?? 0.5,
      uniforms: {
        u_direction: vec(0, 1),
        u_strength: strength ?? 2
      }
    }),
    new ShaderPass({
      graphicsContext,
      name: "glow composite",
      fragmentSource: compositeFragmentSource
    })
  ];
}
class GlowEffect {
  constructor(options) {
    this.scale = options.scale ?? 0.5;
    this._color = options.color ?? Color.White;
    this._pipeline = new ShaderPipeline({
      graphicsContext: options.graphicsContext,
      name: "glow effect",
      passes: createGlowPasses(options)
    });
    [this._silhouette, this._horizontal, this._vertical] = this._pipeline.passes;
  }
  /**
   * Glow color. Assign a new color to change it, mutating the color instance in place
   * will not be picked up.
   */
  get color() {
    return this._color;
  }
  set color(value) {
    this._color = value;
    this._silhouette.uniforms.u_glow_color = value;
  }
  /**
   * Multiplies the halo's **opacity**.
   *
   * The halo saturates at full opacity, so 0-1 is the useful range for fading a glow in and
   * out; values above 1 make the core denser and hotter before saturating.
   */
  get intensity() {
    return this._silhouette.uniforms.u_glow_intensity;
  }
  set intensity(value) {
    this._silhouette.uniforms.u_glow_intensity = value;
  }
  /**
   * Blur radius multiplier in texels of the (downsampled) glow resolution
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
  GlowEffect,
  createGlowPasses
};
