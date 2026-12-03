import { System, TransformComponent, SystemType, SystemPriority } from "../entity-component-system/index.js";
import { GraphicsComponent } from "../graphics/graphics-component.js";
import { PointerComponent } from "./pointer-component.js";
import { CoordPlane } from "../math/coord-plane.js";
import { SparseHashGrid } from "../collision/detection/sparse-hash-grid.js";
import { PointerEventsToObjectDispatcher } from "./pointer-events-to-object-dispatcher.js";
class PointerSystem extends System {
  constructor(world) {
    super();
    this.world = world;
    this.systemType = SystemType.Update;
    this._graphicsHashGrid = new SparseHashGrid({ size: 100 });
    this._graphics = [];
    this._entityToPointer = /* @__PURE__ */ new Map();
    this._pointerEventDispatcher = new PointerEventsToObjectDispatcher();
    /**
     * Optionally override component configuration for all entities
     */
    this.overrideUseColliderShape = false;
    /**
     * Optionally override component configuration for all entities
     */
    this.overrideUseGraphicsBounds = false;
    this._sortedTransforms = [];
    this._sortedEntities = [];
    this._zHasChanged = false;
    this._zIndexUpdate = () => {
      this._zHasChanged = true;
    };
    this.query = this.world.query([TransformComponent, PointerComponent]);
    this.query.entityAdded$.subscribe((e) => {
      const tx = e.get(TransformComponent);
      const pointer = e.get(PointerComponent);
      this._pointerEventDispatcher.addObject(
        e,
        (pos) => {
          if (pointer && pointer.localBounds) {
            const pointerBounds = pointer.localBounds.transform(tx.get().matrix);
            return pointerBounds.contains(tx.coordPlane === CoordPlane.World ? pos.worldPos : pos.screenPos);
          }
          return false;
        },
        () => e.isActive
      );
      this._entityToPointer.set(e, pointer);
      const maybeGfx = e.get(GraphicsComponent);
      if (maybeGfx) {
        this._graphics.push(maybeGfx);
        this._graphicsHashGrid.track(maybeGfx);
      }
      this._sortedTransforms.push(tx);
      this._sortedEntities.push(tx.owner);
      tx.zIndexChanged$.subscribe(this._zIndexUpdate);
      this._zHasChanged = true;
    });
    this.query.entityRemoved$.subscribe((e) => {
      this._pointerEventDispatcher.removeObject(e);
      const tx = e.get(TransformComponent);
      this._entityToPointer.delete(e);
      const maybeGfx = e.get(GraphicsComponent);
      if (maybeGfx) {
        const index2 = this._graphics.indexOf(maybeGfx);
        if (index2 > -1) {
          this._graphics.splice(index2, 1);
        }
        this._graphicsHashGrid.untrack(maybeGfx);
      }
      tx.zIndexChanged$.unsubscribe(this._zIndexUpdate);
      const index = this._sortedTransforms.indexOf(tx);
      if (index > -1) {
        this._sortedTransforms.splice(index, 1);
        this._sortedEntities.splice(index, 1);
      }
    });
  }
  static {
    this.priority = SystemPriority.Higher;
  }
  onInitialize(world, scene) {
    this._engine = scene.engine;
    this._scene = scene;
  }
  onPreUpdate() {
    if (this._scene.camera.hasChanged) {
      this._scene.camera.updateTransform(this._scene.camera.pos);
    }
    this._receivers = [this._engine.input.pointers, this._scene.input.pointers];
    this._engineReceiver = this._engine.input.pointers;
    if (this._zHasChanged) {
      this._sortedTransforms.sort((a, b) => {
        return b.z - a.z;
      });
      this._sortedEntities = this._sortedTransforms.map((t) => t.owner);
      this._zHasChanged = false;
    }
  }
  onUpdate() {
    this._graphicsHashGrid.update(this._graphics);
    for (const [pointerId, pos] of this._engineReceiver.currentFramePointerCoords.entries()) {
      const colliders = this._scene.physics.query(pos.worldPos);
      for (let i = 0; i < colliders.length; i++) {
        const collider = colliders[i];
        const maybePointer = this._entityToPointer.get(collider.owner);
        if (maybePointer && (maybePointer.useColliderShape || this.overrideUseColliderShape)) {
          if (collider.contains(pos.worldPos)) {
            this._pointerEventDispatcher.addPointerToObject(collider.owner, pointerId);
          }
        }
      }
      const graphics = this._graphicsHashGrid.query(pos.worldPos);
      for (let i = 0; i < graphics.length; i++) {
        const graphic = graphics[i];
        const maybePointer = this._entityToPointer.get(graphic.owner);
        if (maybePointer && (maybePointer.useGraphicsBounds || this.overrideUseGraphicsBounds)) {
          this._pointerEventDispatcher.addPointerToObject(graphic.owner, pointerId);
        }
      }
    }
    this._pointerEventDispatcher.processPointerToObject(this._engineReceiver, this._sortedEntities);
    this._pointerEventDispatcher.dispatchEvents(this._engineReceiver, this._sortedEntities);
    this._receivers.forEach((r) => r.update());
    this._pointerEventDispatcher.clear();
    this._receivers.forEach((r) => {
      r.clear();
      r._processedThisFrame = true;
    });
  }
}
export {
  PointerSystem
};
