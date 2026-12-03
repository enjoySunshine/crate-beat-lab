import { ShaderPipeline } from "../context/shader-pipeline/shader-pipeline.js";
class ShaderPipelinePostProcessor {
  constructor(options) {
    this._pipeline = null;
    this._elapsed = 0;
    if (!options.passes || Array.isArray(options.passes) && !options.passes.length) {
      throw new Error(`ShaderPipelinePostProcessor "${options.name ?? "anonymous"}" must be provided passes`);
    }
    this.name = options.name ?? "anonymous pipeline post processor";
    this._passes = options.passes;
  }
  /**
   * The pipeline run over the screen, available after the post processor is added to the context
   */
  get pipeline() {
    if (!this._pipeline) {
      throw new Error(
        `ShaderPipelinePostProcessor "${this.name}" is not initialized yet, add it with ExcaliburGraphicsContext.addPostProcessor() first`
      );
    }
    return this._pipeline;
  }
  initialize(graphicsContext) {
    if (this._pipeline) {
      return;
    }
    if (Array.isArray(this._passes)) {
      this._pipeline = new ShaderPipeline({
        graphicsContext,
        name: this.name,
        passes: this._passes
      });
    } else {
      this._pipeline = this._passes;
    }
  }
  onUpdate(elapsed) {
    this._elapsed = elapsed;
  }
  process(source, destination) {
    this.pipeline.process(source, destination, { elapsed: this._elapsed });
  }
  dispose() {
    this._pipeline?.dispose?.();
    this._pipeline = null;
  }
}
export {
  ShaderPipelinePostProcessor
};
