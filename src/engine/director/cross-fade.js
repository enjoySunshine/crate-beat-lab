import { ImageSource } from "../graphics/index.js";
import { Transition } from "./transition.js";
import { vec } from "../math/vector.js";
class CrossFade extends Transition {
  constructor(options) {
    super({ direction: "in", ...options });
    this.name = `CrossFade#${this.id}`;
  }
  async onPreviousSceneDeactivate(scene) {
    this.image = await scene.engine.screenshot(true);
    await this.image.decode();
  }
  onInitialize(engine) {
    this.engine = engine;
    this.transform.pos = engine.screen.unsafeArea.topLeft;
    this.screenCover = ImageSource.fromHtmlImageElement(this.image).toSprite();
    this.graphics.add(this.screenCover);
    this.transform.scale = vec(1 / engine.screen.pixelRatio, 1 / engine.screen.pixelRatio);
    this.graphics.opacity = this.progress;
  }
  onStart(_progress) {
    this.graphics.opacity = this.progress;
  }
  onReset() {
    this.graphics.opacity = this.progress;
  }
  onEnd(progress) {
    this.graphics.opacity = progress;
  }
  onUpdate(progress) {
    this.graphics.opacity = progress;
  }
}
export {
  CrossFade
};
