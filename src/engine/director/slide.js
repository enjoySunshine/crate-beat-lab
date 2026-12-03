import { ImageSource } from "../graphics/index.js";
import { Transition } from "./transition.js";
import { Vector } from "../math/vector.js";
import { vec } from "../math/vector.js";
import { CoordPlane } from "../math/coord-plane.js";
import { lerp } from "../math/lerp.js";
class Slide extends Transition {
  constructor(options) {
    super({ direction: "in", ...options });
    this._start = Vector.Zero;
    this._end = Vector.Zero;
    this.name = `Slide#${this.id}`;
    this.slideDirection = options.slideDirection;
    this.transform.coordPlane = CoordPlane.Screen;
    this.graphics.forceOnScreen = true;
  }
  async onPreviousSceneDeactivate(scene) {
    this._image = await scene.engine.screenshot(true);
    await this._image.decode();
    this._screenCover = ImageSource.fromHtmlImageElement(this._image).toSprite();
  }
  onInitialize(engine) {
    this._engine = engine;
    let bounds = engine.screen.unsafeArea;
    if (bounds.hasZeroDimensions) {
      bounds = engine.screen.contentArea;
    }
    switch (this.slideDirection) {
      case "up": {
        this._directionOffset = vec(0, -bounds.height);
        break;
      }
      case "down": {
        this._directionOffset = vec(0, bounds.height);
        break;
      }
      case "left": {
        this._directionOffset = vec(-bounds.width, 0);
        break;
      }
      case "right": {
        this._directionOffset = vec(bounds.width, 0);
        break;
      }
    }
    this._camera = this._engine.currentScene.camera;
    this._destinationCameraPosition = this._camera.pos.clone();
    this._camera.pos = this._camera.pos.add(this._directionOffset);
    this.transform.pos = this.transform.pos.add(this._directionOffset);
    this._startCameraPosition = this._camera.pos.clone();
    this._start = bounds.topLeft;
    this._end = this._start.add(this._directionOffset);
    this.transform.pos = this._start;
    this.graphics.use(this._screenCover);
    this.transform.scale = vec(1 / engine.screen.pixelRatio, 1 / engine.screen.pixelRatio);
  }
  onStart(progress) {
    const time = this.easing(this.distance);
    this.transform.pos.x = lerp(this._start.x, this._end.x, time);
    this.transform.pos.y = lerp(this._start.y, this._end.y, time);
    this._camera.pos.x = lerp(this._startCameraPosition.x, this._destinationCameraPosition.x, time);
    this._camera.pos.y = lerp(this._startCameraPosition.y, this._destinationCameraPosition.y, time);
  }
  onUpdate(progress) {
    const time = this.easing(this.distance);
    this.transform.pos.x = lerp(this._start.x, this._end.x, time);
    this.transform.pos.y = lerp(this._start.y, this._end.y, time);
    this._camera.pos.x = lerp(this._startCameraPosition.x, this._destinationCameraPosition.x, time);
    this._camera.pos.y = lerp(this._startCameraPosition.y, this._destinationCameraPosition.y, time);
  }
}
export {
  Slide
};
