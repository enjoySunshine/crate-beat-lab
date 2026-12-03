import { Color } from "../color.js";
import { Rectangle } from "../graphics/index.js";
import { Transition } from "./transition.js";
class FadeInOut extends Transition {
  constructor(options) {
    super({
      ...options,
      duration: options.duration ?? 2e3
    });
    this.name = `FadeInOut#${this.id}`;
    this.color = options.color ?? Color.Black;
  }
  onInitialize(engine) {
    this.transform.pos = engine.screen.unsafeArea.topLeft;
    this.screenCover = new Rectangle({
      width: engine.screen.resolution.width,
      height: engine.screen.resolution.height,
      color: this.color
    });
    this.graphics.add(this.screenCover);
    this.graphics.opacity = this.progress;
  }
  onReset() {
    this.graphics.opacity = this.progress;
  }
  onStart(progress) {
    this.graphics.opacity = progress;
  }
  onEnd(progress) {
    this.graphics.opacity = progress;
  }
  onUpdate(progress) {
    this.graphics.opacity = progress;
  }
}
export {
  FadeInOut
};
