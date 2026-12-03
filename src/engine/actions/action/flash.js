import { GraphicsComponent } from "../../graphics/graphics-component.js";
import { nextActionId } from "../action.js";
class Flash {
  constructor(entity, color, duration = 1e3) {
    this.id = nextActionId();
    this._stopped = false;
    this._started = false;
    this._previousMaterial = null;
    this._isApplied = false;
    this._total = 0;
    this._currentDuration = 0;
    this._graphics = entity.get(GraphicsComponent);
    this._duration = duration;
    this._material = entity.scene?.engine.graphicsContext.createMaterial({
      name: "flash-material",
      color,
      fragmentSource: `#version 300 es
    
        precision mediump float;
        uniform float u_blend;
        uniform sampler2D u_graphic;
        uniform vec4 u_color;
    
        in vec2 v_uv; 
        out vec4 color;
    
        void main() { 
            vec4 textureColor = texture(u_graphic, v_uv); 
            color = mix(textureColor, u_color, u_blend * textureColor.a);
            color.rgb = color.rgb * color.a;
        }`
    });
    this._total = duration;
  }
  update(elapsed) {
    if (!this._started) {
      this._started = true;
      this._total = this._duration;
      this._currentDuration = this._duration;
      if (this._graphics) {
        this._previousMaterial = this._graphics.material;
        this._graphics.material = this._material ?? null;
        this._isApplied = true;
      }
    }
    if (!this._graphics) {
      return;
    }
    this._currentDuration -= elapsed;
    if (this._graphics) {
      this._material?.update((context) => {
        context.uniforms.u_blend = this._currentDuration / this._total;
      });
    }
    if (this.isComplete()) {
      this._restoreMaterial();
    }
  }
  _restoreMaterial() {
    if (this._isApplied && this._graphics) {
      if (this._graphics.material === this._material) {
        this._graphics.material = this._previousMaterial;
      }
    }
    this._isApplied = false;
    this._previousMaterial = null;
  }
  isComplete() {
    return this._stopped || this._currentDuration <= 0;
  }
  stop() {
    if (this._graphics) {
      this._graphics.isVisible = true;
    }
    this._restoreMaterial();
    this._stopped = true;
    this._started = false;
  }
  reset() {
    this._started = false;
    this._stopped = false;
  }
}
export {
  Flash
};
