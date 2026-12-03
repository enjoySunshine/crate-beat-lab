import { Framebuffer } from "../framebuffer.js";
import { getSourceDimensions, ShaderPass } from "./shader-pass.js";
function mergePassSources(sources, extra) {
  if (extra) {
    for (const [name, source] of Object.entries(extra)) {
      if (!(name in sources)) {
        sources[name] = source;
      }
    }
  }
  return sources;
}
class ShaderPipeline {
  constructor(options) {
    this._disposed = false;
    const { graphicsContext, name, passes } = options;
    if (!passes || passes.length < 1) {
      throw new Error(`ShaderPipeline "${name ?? "anonymous"}" must be provided at least 1 pass`);
    }
    this._graphicsContext = graphicsContext.asWebGL("ShaderPipeline");
    this.name = name ?? "anonymous pipeline";
    this.passes = passes.map(
      (pass, index) => typeof pass === "string" ? new ShaderPass({ graphicsContext, name: `${this.name} pass ${index}`, fragmentSource: pass }) : pass
    );
    this._intermediates = new Array(this.passes.length).fill(void 0);
  }
  /**
   * Runs every pass in order, rendering the final pass into `destination`
   */
  process(source, destination, options) {
    if (this._disposed) {
      throw new Error(`ShaderPipeline "${this.name}" has been disposed and cannot be used. Create a new pipeline instance.`);
    }
    if (!this._graphicsContext) {
      return;
    }
    const [sourceWidth, sourceHeight] = getSourceDimensions(this._graphicsContext, source);
    const elapsed = options?.elapsed;
    const uniforms = options?.uniforms;
    const extraSources = options?.sources;
    let previous = source;
    for (let i = 0; i < this.passes.length; i++) {
      const pass = this.passes[i];
      const isLast = i === this.passes.length - 1;
      let target;
      if (isLast) {
        target = destination;
      } else {
        const width = Math.max(1, Math.ceil(sourceWidth * pass.scale));
        const height = Math.max(1, Math.ceil(sourceHeight * pass.scale));
        let intermediate = this._intermediates[i];
        if (!intermediate) {
          intermediate = this._intermediates[i] = new Framebuffer({
            graphicsContext: this._graphicsContext,
            width,
            height,
            filtering: pass.filtering
          });
        } else {
          intermediate.resize(width, height);
        }
        target = intermediate;
      }
      pass.draw({
        sources: mergePassSources({ u_image: previous, u_graphic: previous, u_original: source }, extraSources),
        destination: target,
        uniforms,
        elapsed
      });
      previous = target ?? previous;
    }
  }
  /**
   * Every pass's compiled {@apilink Shader}, in pass order
   */
  getShaders() {
    return this.passes.map((pass) => pass.getShader());
  }
  /**
   * Disposes the passes and intermediate framebuffers, the pipeline cannot be used afterwards
   */
  dispose() {
    if (!this._disposed) {
      this._disposed = true;
      for (const pass of this.passes) {
        pass.dispose();
      }
      for (const intermediate of this._intermediates) {
        intermediate?.dispose();
      }
      this._intermediates.length = 0;
    }
  }
}
export {
  ShaderPipeline,
  mergePassSources
};
