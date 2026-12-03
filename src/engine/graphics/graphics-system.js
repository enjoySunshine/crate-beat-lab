import { GraphicsComponent } from "./graphics-component.js";
import { vec, Vector } from "../math/vector.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { System, SystemPriority, SystemType } from "../entity-component-system/index.js";
import { GraphicsGroup } from "./graphics-group.js";
import { ParallaxComponent } from "./parallax-component.js";
import { CoordPlane } from "../math/coord-plane.js";
import { BodyComponent } from "../collision/body-component.js";
import { FontCache } from "./font-cache.js";
import { PostDrawEvent, PostTransformDrawEvent, PreDrawEvent, PreTransformDrawEvent } from "../events.js";
import { Transform } from "../math/transform.js";
import { blendTransform } from "./transform-interpolation.js";
import { Graphic } from "./graphic.js";
class GraphicsSystem extends System {
  constructor(world) {
    super();
    this.world = world;
    this.systemType = SystemType.Draw;
    this._token = 0;
    this._sortedTransforms = [];
    this._zHasChanged = false;
    this._zIndexUpdate = () => {
      this._zHasChanged = true;
    };
    this._targetInterpolationTransform = new Transform();
    this.query = this.world.query([TransformComponent, GraphicsComponent]);
    this.query.entityAdded$.subscribe((e) => {
      const tx = e.get(TransformComponent);
      this._sortedTransforms.push(tx);
      tx.zIndexChanged$.subscribe(this._zIndexUpdate);
      this._zHasChanged = true;
    });
    this.query.entityRemoved$.subscribe((e) => {
      const tx = e.get(TransformComponent);
      tx.zIndexChanged$.unsubscribe(this._zIndexUpdate);
      const index = this._sortedTransforms.indexOf(tx);
      if (index > -1) {
        this._sortedTransforms.splice(index, 1);
      }
    });
  }
  static {
    this.priority = SystemPriority.Average;
  }
  get sortedTransforms() {
    return this._sortedTransforms;
  }
  onInitialize(world, scene) {
    this._camera = scene.camera;
    this._engine = scene.engine;
  }
  onPreUpdate() {
    this._graphicsContext = this._engine.graphicsContext;
    if (this._zHasChanged) {
      this._sortedTransforms.sort((a, b) => {
        return a.globalZ - b.globalZ;
      });
      this._zHasChanged = false;
    }
  }
  onUpdate(elapsed) {
    this._token++;
    let entity;
    let graphics;
    let transform;
    FontCache.checkAndClearCache();
    this._graphicsContext.save();
    if (this._camera) {
      this._camera.draw(this._graphicsContext);
    }
    for (let transformIndex = 0; transformIndex < this._sortedTransforms.length; transformIndex++) {
      transform = this._sortedTransforms[transformIndex];
      entity = transform.owner;
      graphics = entity.get(GraphicsComponent);
      const offscreen = entity.hasTag("ex.offscreen");
      if (offscreen) {
        graphics.updateOffscreen(elapsed, this._token);
        continue;
      }
      if (!graphics.isVisible) {
        continue;
      }
      if (graphics.onPreTransformDraw) {
        graphics.onPreTransformDraw(this._graphicsContext, elapsed);
      }
      entity.events.emit("pretransformdraw", new PreTransformDrawEvent(this._graphicsContext, elapsed, entity));
      if (transform.coordPlane === CoordPlane.Screen) {
        this._graphicsContext.restore();
      }
      this._graphicsContext.save();
      if (transform.coordPlane === CoordPlane.Screen) {
        this._graphicsContext.translate(this._engine.screen.contentAreaOffset.x, this._engine.screen.contentAreaOffset.y);
      }
      const parallax = entity.get(ParallaxComponent);
      if (parallax) {
        const oneMinusFactor = Vector.One.sub(parallax.parallaxFactor);
        const parallaxOffset = this._camera.drawPos.scale(oneMinusFactor);
        this._graphicsContext.translate(parallaxOffset.x, parallaxOffset.y);
      }
      this._applyTransform(entity);
      if (graphics.material) {
        this._graphicsContext.material = graphics.material;
      }
      graphics.update(elapsed, this._token);
      if (graphics.onPreDraw) {
        graphics.onPreDraw(this._graphicsContext, elapsed);
      }
      entity.events.emit("predraw", new PreDrawEvent(this._graphicsContext, elapsed, entity));
      this._applyOpacity(entity);
      this._drawGraphicsComponent(graphics, transform);
      if (graphics.onPostDraw) {
        graphics.onPostDraw(this._graphicsContext, elapsed);
      }
      entity.events.emit("postdraw", new PostDrawEvent(this._graphicsContext, elapsed, entity));
      this._graphicsContext.restore();
      if (transform.coordPlane === CoordPlane.Screen) {
        this._graphicsContext.save();
        if (this._camera) {
          this._camera.draw(this._graphicsContext);
        }
      }
      if (graphics.onPostTransformDraw) {
        graphics.onPostTransformDraw(this._graphicsContext, elapsed);
      }
      entity.events.emit("posttransformdraw", new PostTransformDrawEvent(this._graphicsContext, elapsed, entity));
    }
    this._graphicsContext.restore();
  }
  _drawGraphicsComponent(graphicsComponent, transformComponent) {
    if (graphicsComponent.isVisible) {
      const flipHorizontal = graphicsComponent.flipHorizontal;
      const flipVertical = graphicsComponent.flipVertical;
      const graphic = graphicsComponent.current;
      const options = graphicsComponent.currentOptions ?? {};
      if (graphic) {
        let anchor = graphicsComponent.anchor;
        let offset = graphicsComponent.offset;
        let scaleX = 1;
        let scaleY = 1;
        if (options?.anchor) {
          anchor = options.anchor;
        }
        if (options?.offset) {
          offset = options.offset;
        }
        const globalScale = transformComponent.globalScale;
        scaleX *= graphic.scale.x * globalScale.x;
        scaleY *= graphic.scale.y * globalScale.y;
        const offsetX = -graphic.width * anchor.x + offset.x * scaleX;
        const offsetY = -graphic.height * anchor.y + offset.y * scaleY;
        const oldFlipHorizontal = graphic.flipHorizontal;
        const oldFlipVertical = graphic.flipVertical;
        if (flipHorizontal || flipVertical) {
          graphic.flipHorizontal = flipHorizontal ? !oldFlipHorizontal : oldFlipHorizontal;
          graphic.flipVertical = flipVertical ? !oldFlipVertical : oldFlipVertical;
        }
        graphic?.draw(this._graphicsContext, offsetX, offsetY);
        if (flipHorizontal || flipVertical) {
          graphic.flipHorizontal = oldFlipHorizontal;
          graphic.flipVertical = oldFlipVertical;
        }
        if (this._engine?.isDebug && this._engine.debug.graphics.showBounds) {
          this._graphicsContext.save();
          const offset2 = vec(offsetX, offsetY);
          if (graphic instanceof GraphicsGroup) {
            for (const member of graphic.members) {
              let g;
              let pos = Vector.Zero;
              if (member instanceof Graphic) {
                g = member;
              } else {
                g = member.graphic;
                pos = member.offset;
              }
              if (graphic.useAnchor) {
                g?.localBounds.translate(offset2.add(pos)).debug(this._graphicsContext, { color: this._engine.debug.graphics.boundsColor, dashed: true });
              } else {
                g?.localBounds.translate(pos).debug(this._graphicsContext, { color: this._engine.debug.graphics.boundsColor, dashed: true });
              }
            }
          } else {
            graphic?.localBounds.translate(offset2).debug(this._graphicsContext, { color: this._engine.debug.graphics.boundsColor, dashed: true });
          }
          this._graphicsContext.restore();
        }
      }
    }
  }
  /**
   * This applies the current entity transform to the graphics context
   * @param entity
   */
  _applyTransform(entity) {
    const ancestors = entity.getAncestors();
    for (let i = 0; i < ancestors.length; i++) {
      const ancestor = ancestors[i];
      const transform = ancestor?.get(TransformComponent);
      const optionalBody = ancestor?.get(BodyComponent);
      if (transform) {
        let tx = transform.get();
        if (optionalBody && !optionalBody.isSleeping) {
          if (this._engine.fixedUpdateTimestep && optionalBody.__oldTransformCaptured && optionalBody.enableFixedUpdateInterpolate) {
            const blend = this._engine.currentFrameLag / this._engine.fixedUpdateTimestep;
            tx = blendTransform(optionalBody.oldTransform, transform.get(), blend, this._targetInterpolationTransform);
          }
        }
        this._graphicsContext.z = transform.globalZ;
        this._graphicsContext.translate(tx.pos.x, tx.pos.y);
        this._graphicsContext.scale(tx.scale.x, tx.scale.y);
        this._graphicsContext.rotate(tx.rotation);
      }
    }
  }
  _applyOpacity(entity) {
    const ancestors = entity.getAncestors();
    for (let i = 0; i < ancestors.length; i++) {
      const ancestor = ancestors[i];
      const maybeGraphics = ancestor?.get(GraphicsComponent);
      this._graphicsContext.opacity *= maybeGraphics?.opacity ?? 1;
    }
  }
}
export {
  GraphicsSystem
};
