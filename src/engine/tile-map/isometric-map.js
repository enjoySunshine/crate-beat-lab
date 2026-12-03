import { BodyComponent } from "../collision/body-component.js";
import { BoundingBox } from "../collision/bounding-box.js";
import { ColliderComponent } from "../collision/collider-component.js";
import { CollisionType } from "../collision/collision-type.js";
import { CompositeCollider } from "../collision/colliders/composite-collider.js";
import { vec, Vector } from "../math/vector.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { Entity } from "../entity-component-system/entity.js";
import { DebugGraphicsComponent, GraphicsComponent } from "../graphics/index.js";
import { IsometricEntityComponent } from "./isometric-entity-component.js";
import { PointerComponent } from "../input/pointer-component.js";
import { EventEmitter } from "../event-emitter.js";
import { PointerEventsToObjectDispatcher } from "../input/pointer-events-to-object-dispatcher.js";
import { CoordPlane } from "../math/index.js";
class IsometricTile extends Entity {
  /**
   * Construct a new IsometricTile
   * @param x tile coordinate in x (not world position)
   * @param y tile coordinate in y (not world position)
   * @param graphicsOffset offset that tile should be shifted by (default (0, 0))
   * @param map reference to owning IsometricMap
   */
  constructor(x, y, graphicsOffset, map) {
    super([
      new TransformComponent(),
      new GraphicsComponent({
        offset: graphicsOffset ?? Vector.Zero,
        onPostDraw: (gfx, elapsed) => this.draw(gfx, elapsed)
      }),
      new IsometricEntityComponent(map)
    ]);
    /**
     * Indicates whether this tile is solid
     */
    this.isSolid = false;
    this.events = new EventEmitter();
    this._tileBounds = new BoundingBox();
    this._graphics = [];
    /**
     * Tile colliders
     */
    this._colliders = [];
    /**
     * Arbitrary data storage per tile, useful for any game specific data
     */
    this.data = /* @__PURE__ */ new Map();
    this.x = x;
    this.y = y;
    this.map = map;
    this._transform = this.get(TransformComponent);
    this._isometricEntityComponent = this.get(IsometricEntityComponent);
    const halfTileWidth = this.map.tileWidth / 2;
    const halfTileHeight = this.map.tileHeight / 2;
    const xPos = (this.x - this.y) * halfTileWidth;
    const yPos = (this.x + this.y) * halfTileHeight;
    this._transform.pos = vec(xPos, yPos);
    this._isometricEntityComponent.elevation = map.elevation;
    this._gfx = this.get(GraphicsComponent);
    this._gfx.isVisible = false;
    const totalWidth = this.map.tileWidth;
    const totalHeight = this.map.tileHeight;
    const offset = vec(0, this.map.renderFromTopOfGraphic ? totalHeight : 0);
    this._gfx.localBounds = this._tileBounds = new BoundingBox({
      left: -totalWidth / 2,
      top: -totalHeight,
      right: totalWidth / 2,
      bottom: totalHeight
    }).translate(offset);
  }
  getGraphics() {
    return this._graphics;
  }
  /**
   * Tile graphics
   */
  addGraphic(graphic, options) {
    this._graphics.push(graphic);
    this._gfx.isVisible = this.map.isVisible;
    this._gfx.opacity = this.map.opacity;
    if (options?.offset) {
      this._gfx.offset = options.offset;
    }
    this._gfx.localBounds = this._recalculateBounds();
  }
  _recalculateBounds() {
    let bounds = this._tileBounds.clone();
    for (const graphic of this._graphics) {
      const offset = vec(
        this.map.graphicsOffset.x - this.map.tileWidth / 2,
        this.map.graphicsOffset.y - (this.map.renderFromTopOfGraphic ? 0 : graphic.height - this.map.tileHeight)
      );
      bounds = bounds.combine(graphic.localBounds.translate(offset));
    }
    return bounds;
  }
  removeGraphic(graphic) {
    const index = this._graphics.indexOf(graphic);
    if (index > -1) {
      this._graphics.splice(index, 1);
    }
    this._gfx.localBounds = this._recalculateBounds();
  }
  clearGraphics() {
    this._graphics.length = 0;
    this._gfx.isVisible = false;
    this._gfx.localBounds = this._recalculateBounds();
  }
  getColliders() {
    return this._colliders;
  }
  /**
   * Adds a collider to the IsometricTile
   *
   * **Note!** the {@apilink Tile.isSolid} must be set to true for it to act as a "fixed" collider
   * @param collider
   */
  addCollider(collider) {
    this._colliders.push(collider);
    this.map.flagCollidersDirty();
  }
  /**
   * Removes a collider from the IsometricTile
   * @param collider
   */
  removeCollider(collider) {
    const index = this._colliders.indexOf(collider);
    if (index > -1) {
      this._colliders.splice(index, 1);
    }
    this.map.flagCollidersDirty();
  }
  /**
   * Clears all colliders from the IsometricTile
   */
  clearColliders() {
    this._colliders.length = 0;
    this.map.flagCollidersDirty();
  }
  /**
   * Returns the top left corner of the {@apilink IsometricTile} in world space
   */
  get pos() {
    return this.map.tileToWorld(vec(this.x, this.y));
  }
  /**
   * Returns the center of the {@apilink IsometricTile}
   */
  get center() {
    return this.pos.add(vec(0, this.map.tileHeight / 2));
  }
  draw(gfx, _elapsed) {
    const halfTileWidth = this.map.tileWidth / 2;
    gfx.save();
    gfx.translate(-halfTileWidth, 0);
    for (const graphic of this._graphics) {
      graphic.draw(
        gfx,
        this.map.graphicsOffset.x,
        this.map.graphicsOffset.y - (this.map.renderFromTopOfGraphic ? 0 : graphic.height - this.map.tileHeight)
      );
    }
    gfx.restore();
  }
}
class IsometricMap extends Entity {
  constructor(options) {
    super(
      [
        new TransformComponent(),
        new BodyComponent({
          type: CollisionType.Fixed
        }),
        new ColliderComponent(),
        new PointerComponent(),
        new DebugGraphicsComponent((ctx, debugFlags) => this.debug(ctx, debugFlags), false)
      ],
      options.name
    );
    this.elevation = 0;
    /**
     * Whether tiles should be visible
     */
    this.isVisible = true;
    /**
     * Opacity of tiles
     */
    this.opacity = 1;
    /**
     * Render the tile graphic from the top instead of the bottom
     *
     * default is `false` meaning rendering from the bottom
     */
    this.renderFromTopOfGraphic = false;
    this.graphicsOffset = vec(0, 0);
    this._collidersDirty = false;
    this._originalOffsets = /* @__PURE__ */ new WeakMap();
    const { pos, tileWidth, tileHeight, columns: width, rows: height, renderFromTopOfGraphic, graphicsOffset, elevation } = options;
    this.transform = this.get(TransformComponent);
    if (pos) {
      this.transform.pos = pos;
    }
    this.collider = this.get(ColliderComponent);
    if (this.collider) {
      this.collider.use(this._composite = new CompositeCollider([]));
    }
    this.pointer = this.get(PointerComponent);
    this.renderFromTopOfGraphic = renderFromTopOfGraphic ?? this.renderFromTopOfGraphic;
    this.graphicsOffset = graphicsOffset ?? this.graphicsOffset;
    this.elevation = elevation ?? this.elevation;
    this.tileWidth = tileWidth;
    this.tileHeight = tileHeight;
    this.columns = width;
    this.rows = height;
    this._pointerEventDispatcher = new PointerEventsToObjectDispatcher();
    this.tiles = new Array(width * height);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const tile = new IsometricTile(x, y, this.graphicsOffset, this);
        this.tiles[x + y * width] = tile;
        this.addChild(tile);
        this._pointerEventDispatcher.addObject(
          tile,
          (p) => this.getTileByPoint(p.worldPos) === tile,
          () => true
        );
      }
    }
    this.pointer.localBounds = BoundingBox.fromDimension(
      tileWidth * width * this.transform.scale.x,
      tileHeight * height * this.transform.scale.y,
      vec(0.5, 0)
    );
  }
  /**
   * @internal
   */
  _processPointerToObject(receiver) {
    const pointers = Array.from(receiver.currentFramePointerCoords.entries());
    for (const [pointerId, pos] of pointers) {
      const tile = this.getTileByPoint(this.transform.coordPlane === CoordPlane.World ? pos.worldPos : pos.screenPos);
      if (tile) {
        this._pointerEventDispatcher.addPointerToObject(tile, pointerId);
      }
    }
  }
  /**
   * @internal
   */
  _dispatchPointerEvents(receiver) {
    this._pointerEventDispatcher.dispatchEvents(receiver, this.tiles);
  }
  update() {
    if (this._collidersDirty) {
      this.updateColliders();
      this._collidersDirty = false;
    }
    this._pointerEventDispatcher.clear();
  }
  flagCollidersDirty() {
    this._collidersDirty = true;
  }
  _getOrSetColliderOriginalOffset(collider) {
    if (!this._originalOffsets.has(collider)) {
      const originalOffset = collider.offset;
      this._originalOffsets.set(collider, originalOffset);
      return originalOffset;
    } else {
      return this._originalOffsets.get(collider) ?? Vector.Zero;
    }
  }
  updateColliders() {
    this._composite.clearColliders();
    const pos = this.get(TransformComponent).pos;
    for (const tile of this.tiles) {
      if (tile.isSolid) {
        for (const collider of tile.getColliders()) {
          const originalOffset = this._getOrSetColliderOriginalOffset(collider);
          collider.offset = this.tileToWorld(vec(tile.x, tile.y)).sub(pos).add(originalOffset).sub(vec(this.tileWidth / 2, this.tileHeight));
          collider.owner = this;
          this._composite.addCollider(collider);
        }
      }
    }
    this.collider.update();
  }
  /**
   * Convert world space coordinates to the tile x, y coordinate
   * @param worldCoordinate
   */
  worldToTile(worldCoordinate) {
    worldCoordinate = worldCoordinate.sub(this.transform.globalPos);
    const halfTileWidth = this.tileWidth / 2;
    const halfTileHeight = this.tileHeight / 2;
    return vec(
      ~~((worldCoordinate.x / halfTileWidth + worldCoordinate.y / halfTileHeight) / 2),
      ~~((worldCoordinate.y / halfTileHeight - worldCoordinate.x / halfTileWidth) / 2)
    );
  }
  /**
   * Given a tile coordinate, return the top left corner in world space
   * @param tileCoordinate
   */
  tileToWorld(tileCoordinate) {
    const halfTileWidth = this.tileWidth / 2;
    const halfTileHeight = this.tileHeight / 2;
    const xPos = (tileCoordinate.x - tileCoordinate.y) * halfTileWidth;
    const yPos = (tileCoordinate.x + tileCoordinate.y) * halfTileHeight;
    return vec(xPos, yPos).add(this.transform.pos);
  }
  /**
   * Returns the {@apilink IsometricTile} by its x and y coordinates
   */
  getTile(x, y) {
    if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) {
      return null;
    }
    return this.tiles[x + y * this.columns];
  }
  /**
   * Returns the {@apilink IsometricTile} by testing a point in world coordinates,
   * returns `null` if no Tile was found.
   */
  getTileByPoint(point) {
    const tileCoord = this.worldToTile(point);
    const tile = this.getTile(tileCoord.x, tileCoord.y);
    return tile;
  }
  _getMaxZIndex() {
    let maxZ = Number.NEGATIVE_INFINITY;
    for (const tile of this.tiles) {
      const currentZ = tile.get(TransformComponent).z;
      if (currentZ > maxZ) {
        maxZ = currentZ;
      }
    }
    return maxZ;
  }
  /**
   * Debug draw for IsometricMap, called internally by excalibur when debug mode is toggled on
   * @param gfx
   */
  debug(gfx, debugFlags) {
    const { showAll, showPosition, positionColor, positionSize, showGrid, gridColor, gridWidth, showColliderGeometry } = debugFlags.isometric;
    const { geometryColor, geometryLineWidth, geometryPointSize } = debugFlags.collider;
    gfx.save();
    gfx.z = this._getMaxZIndex() + 0.5;
    if (showAll || showGrid) {
      for (let y = 0; y < this.rows + 1; y++) {
        const left = this.tileToWorld(vec(0, y));
        const right = this.tileToWorld(vec(this.columns, y));
        gfx.debug.drawLine(left, right, { color: gridColor, lineWidth: gridWidth });
      }
      for (let x = 0; x < this.columns + 1; x++) {
        const top = this.tileToWorld(vec(x, 0));
        const bottom = this.tileToWorld(vec(x, this.rows));
        gfx.debug.drawLine(top, bottom, { color: gridColor, lineWidth: gridWidth });
      }
    }
    if (showAll || showPosition) {
      for (const tile of this.tiles) {
        gfx.debug.drawCircle(this.tileToWorld(vec(tile.x, tile.y)), positionSize, positionColor);
      }
    }
    if (showAll || showColliderGeometry) {
      for (const tile of this.tiles) {
        if (tile.isSolid) {
          for (const collider of tile.getColliders()) {
            collider.debug(gfx, geometryColor, { lineWidth: geometryLineWidth, pointSize: geometryPointSize });
          }
        }
      }
    }
    gfx.restore();
  }
}
export {
  IsometricMap,
  IsometricTile
};
