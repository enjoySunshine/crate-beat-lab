import { Vector } from "../math/vector.js";
import { Graphic } from "./graphic.js";
import { Animation } from "./animation.js";
import { BoundingBox } from "../collision/index.js";
import { Logger } from "../util/log.js";
class GraphicsGroup extends Graphic {
  constructor(options) {
    super(options);
    this._logger = Logger.getInstance();
    this.useAnchor = true;
    this.shouldAlwaysTick = false;
    this.members = [];
    this.members = options.members;
    this.useAnchor = options.useAnchor ?? this.useAnchor;
    this.shouldAlwaysTick = options.shouldAlwaysTick ?? this.shouldAlwaysTick;
    this._updateDimensions();
  }
  clone() {
    return new GraphicsGroup({
      members: [...this.members],
      shouldAlwaysTick: this.shouldAlwaysTick,
      useAnchor: this.useAnchor,
      ...this.cloneGraphicOptions()
    });
  }
  _updateDimensions() {
    const bb = this.localBounds;
    this.width = bb.width;
    this.height = bb.height;
    return bb;
  }
  get localBounds() {
    const bb = new BoundingBox();
    for (const member of this.members) {
      if (member instanceof Graphic) {
        member.localBounds.combine(bb, bb);
      } else {
        const { graphic, offset: pos, useBounds } = member;
        const shouldUseBounds = useBounds === void 0 ? true : useBounds;
        if (graphic) {
          if (shouldUseBounds) {
            graphic.localBounds.translate(pos).combine(bb, bb);
          }
        } else {
          this._logger.warnOnce(`Graphics group member has an null or undefined graphic, member definition: ${JSON.stringify(member)}.`);
        }
      }
    }
    return bb;
  }
  _isAnimationOrGroup(graphic) {
    return graphic instanceof Animation || graphic instanceof GraphicsGroup;
  }
  tick(elapsed, idempotencyToken) {
    for (const member of this.members) {
      let graphic;
      if (member instanceof Graphic) {
        graphic = member;
      } else {
        graphic = member.graphic;
      }
      if (this._isAnimationOrGroup(graphic)) {
        graphic.tick(elapsed, idempotencyToken);
      }
    }
  }
  reset() {
    for (const member of this.members) {
      let graphic;
      if (member instanceof Graphic) {
        graphic = member;
      } else {
        graphic = member.graphic;
      }
      if (this._isAnimationOrGroup(graphic)) {
        graphic.reset();
      }
    }
  }
  _preDraw(ex, x, y) {
    this._updateDimensions();
    super._preDraw(ex, this.useAnchor ? x : 0, this.useAnchor ? y : 0);
  }
  _drawImage(ex, x, y) {
    const pos = Vector.Zero;
    for (const member of this.members) {
      let graphic;
      if (member instanceof Graphic) {
        graphic = member;
      } else {
        graphic = member.graphic;
        member.offset.clone(pos);
      }
      if (!graphic) {
        continue;
      }
      ex.save();
      ex.translate(x, y);
      graphic.draw(ex, pos.x, pos.y);
      if (this.showDebug) {
        ex.debug.drawRect(0, 0, this.width, this.height);
      }
      ex.restore();
    }
  }
}
export {
  GraphicsGroup
};
