import { Logger } from "../../util/log.js";
const PROCESSED_MARKER = "// processed by the excalibur glsl tag";
const VERSION_REGEX = /^\s*#version[^\n]*\r?\n?/;
const FLOAT_PRECISION_REGEX = /^[ \t]*precision\s+(lowp|mediump|highp)\s+float\s*;/m;
const FRAGMENT_OUT_REGEX = /\bout\s+(?:(?:lowp|mediump|highp)\s+)?vec4\s+([A-Za-z_][A-Za-z0-9_]*)\s*;/;
const MAIN_REGEX = /\bvoid\s+main\s*\(/;
const NO_PREMULTIPLY_PRAGMA_REGEX = /^[ \t]*#pragma\s+excalibur\s+premultiply\s*\(\s*off\s*\)[ \t]*\r?\n?/m;
const CALL_REGEX = /([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
const SAMPLER_RENAMES = {
  texture: "ex_texture",
  textureLod: "ex_textureLod",
  texelFetch: "ex_texelFetch"
};
const MANUAL_PREMULTIPLY_REGEX = /[A-Za-z_][A-Za-z0-9_]*\.rgb\s*(?:\*=|=)[^;]*\.a\s*;/;
const ALPHA_HELPERS = [
  "vec4 ex_premultiply(vec4 color) { return vec4(color.rgb * color.a, color.a); }",
  "vec4 ex_unpremultiply(vec4 color) { return color.a > 0.0 ? vec4(color.rgb / color.a, color.a) : color; }",
  "vec4 ex_texture_raw(in sampler2D tex, in vec2 uv) { return texture(tex, uv); }",
  "vec4 ex_texture(in sampler2D tex, in vec2 uv) { return ex_unpremultiply(texture(tex, uv)); }",
  "vec4 ex_texture(in sampler2D tex, in vec2 uv, in float bias) { return ex_unpremultiply(texture(tex, uv, bias)); }",
  "vec4 ex_textureLod(in sampler2D tex, in vec2 uv, in float lod) { return ex_unpremultiply(textureLod(tex, uv, lod)); }",
  "vec4 ex_texelFetch(in sampler2D tex, in ivec2 coord, in int lod) { return ex_unpremultiply(texelFetch(tex, coord, lod)); }"
];
function pixelTextureSource(premultiply) {
  const sample = premultiply ? "ex_unpremultiply(texture(tex, pixel_uv))" : "texture(tex, pixel_uv)";
  return [
    "vec4 pixel_texture(in sampler2D tex, in vec2 uv) {",
    "  vec2 pixel = uv * vec2(textureSize(tex, 0));",
    "  vec2 seam = floor(pixel + .5);",
    "  vec2 dudv = fwidth(pixel);",
    "  pixel = seam + clamp((pixel - seam) / dudv, -.5, .5);",
    "  vec2 pixel_uv = pixel / vec2(textureSize(tex, 0));",
    `  return ${sample};`,
    "}"
  ];
}
function glsl(strings, ...values) {
  let source = strings.reduce((acc, str, i) => {
    return acc + str + (values[i] !== void 0 ? values[i] : "");
  }, "");
  if (source.includes(PROCESSED_MARKER)) {
    return source;
  }
  source = source.replace(VERSION_REGEX, "");
  if (/\bgl_Position\b/.test(source)) {
    return `#version 300 es
${PROCESSED_MARKER}
` + source;
  }
  const premultiply = !NO_PREMULTIPLY_PRAGMA_REGEX.test(source);
  source = source.replace(NO_PREMULTIPLY_PRAGMA_REGEX, "");
  const usesPixelTexture = source.includes("pixel_texture(");
  const floatPrecision = FLOAT_PRECISION_REGEX.exec(source)?.[1] ?? "mediump";
  if (premultiply) {
    if (MANUAL_PREMULTIPLY_REGEX.test(source)) {
      Logger.getInstance().warnOnce(
        `A shader authored with the glsl tagged template literal looks like it premultiplies alpha by hand (for example "fragColor.rgb *= fragColor.a;").
The glsl tag already premultiplies your color output for you, so this will premultiply twice and darken antialiased edges. Remove the manual premultiply, or opt out of the automatic one with "#pragma excalibur premultiply(off)".`
      );
    }
    source = source.replace(CALL_REGEX, (match, name) => {
      const rename = SAMPLER_RENAMES[name];
      return rename ? `${rename}(` : match;
    });
    source = premultiplyOutput(source);
  }
  const preamble = ["#version 300 es", PROCESSED_MARKER, `precision ${floatPrecision} float;`];
  if (usesPixelTexture && !/\buniform\s+vec2\s+u_graphic_resolution\s*;/.test(source)) {
    preamble.push("uniform vec2 u_graphic_resolution;");
  }
  if (premultiply) {
    preamble.push(...ALPHA_HELPERS);
  }
  if (usesPixelTexture) {
    preamble.push(...pixelTextureSource(premultiply));
  }
  return preamble.join("\n") + "\n" + source;
}
function premultiplyOutput(source) {
  if (/\bvoid\s+ex_main\s*\(/.test(source)) {
    return source;
  }
  const outName = FRAGMENT_OUT_REGEX.exec(source)?.[1];
  if (!outName || !MAIN_REGEX.test(source)) {
    return source;
  }
  return source.replace(MAIN_REGEX, "void ex_main(") + `
void main() {
  ex_main();
  ${outName} = ex_premultiply(${outName});
}
`;
}
export {
  glsl
};
