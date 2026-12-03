import { BoundingBox } from "../collision/bounding-box.js";
import { Vector, vec } from "../math/vector.js";
import { Logger } from "../util/log.js";
import { Entity } from "../entity-component-system/entity.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { BodyComponent } from "../collision/body-component.js";
import { CollisionType } from "../collision/collision-type.js";
import { Colliders } from "../collision/colliders/colliders.js";
import { GraphicsComponent, hasGraphicsTick, ParallaxComponent } from "../graphics/index.js";
import { MotionComponent } from "../entity-component-system/components/motion-component.js";
import { ColliderComponent } from "../collision/collider-component.js";
import { DebugGraphicsComponent } from "../graphics/debug-graphics-component.js";
import { PostDrawEvent, PostUpdateEvent, PreDrawEvent, PreUpdateEvent } from "../events.js";
import { EventEmitter } from "../event-emitter.js";
import { CoordPlane } from "../math/coord-plane.js";
import { clamp } from "../math/util.js";
import { PointerComponent } from "../input/pointer-component.js";
import { PointerEventsToObjectDispatcher } from "../input/pointer-events-to-object-dispatcher.js";
const TileMapEvents = {
  PreUpdate: "preupdate",
  PostUpdate: "postupdate",
  PreDraw: "predraw",
  PostDraw: "postdraw",
  PointerEnter: "pointerenter",
  PointerLeave: "pointerleave",
  PointerUp: "pointerup",
  PointerDown: "pointerdown",
  PointerMove: "pointermove",
  PointerCancel: "pointercancel"
};
class TileMap extends Entity {
  /**
   * @param options
   */
  constructor(options) {
    super([], options.name);
    this.events = new EventEmitter();
    this._token = 0;
    this.logger = Logger.getInstance();
    this.tiles = [];
    this._rows = [];
    this._cols = [];
    this.renderFromTopOfGraphic = false;
    this.meshingLookBehind = 10;
    this._collidersDirty = true;
    this._strategy = "separate";
    this._oldRotation = 0;
    this._originalOffsets = /* @__PURE__ */ new WeakMap();
    this.meshingLookBehind = options.meshingLookBehind ?? this.meshingLookBehind;
    this.addComponent(new TransformComponent());
    this.addComponent(new MotionComponent());
    this.addComponent(
      new BodyComponent({
        type: CollisionType.Fixed
      })
    );
    this.addComponent(
      new GraphicsComponent({
        onPostDraw: (ctx, elapsed) => this.draw(ctx, elapsed)
      })
    );
    this.addComponent(new DebugGraphicsComponent((ctx, debugFlags) => this.debug(ctx, debugFlags), false));
    this.addComponent(new ColliderComponent());
    this.addComponent(new PointerComponent());
    this.pointer = this.get(PointerComponent);
    this._graphics = this.get(GraphicsComponent);
    this.transform = this.get(TransformComponent);
    this._motion = this.get(MotionComponent);
    this.collider = this.get(ColliderComponent);
    this._composite = this.collider.useCompositeCollider([]);
    this._strategy = options.compositeStrategy ?? this._strategy;
    this._composite.compositeStrategy = this._strategy;
    this.transform.pos = options.pos ?? Vector.Zero;
    this._oldPos = this.transform.pos.clone();
    this._oldScale = this.transform.scale.clone();
    this.renderFromTopOfGraphic = options.renderFromTopOfGraphic ?? this.renderFromTopOfGraphic;
    this.tileWidth = options.tileWidth;
    this.tileHeight = options.tileHeight;
    this.rows = options.rows;
    this.columns = options.columns;
    this._pointerEventDispatcher = new PointerEventsToObjectDispatcher();
    this.tiles = new Array(this.rows * this.columns);
    this._rows = new Array(this.rows);
    this._cols = new Array(this.columns);
    let currentCol = [];
    for (let i = 0; i < this.columns; i++) {
      for (let j = 0; j < this.rows; j++) {
        const tile = new Tile({
          x: i,
          y: j,
          map: this
        });
        tile.map = this;
        this.tiles[i + j * this.columns] = tile;
        this._pointerEventDispatcher.addObject(
          tile,
          (vec2) => {
            return tile.bounds.contains(vec2.worldPos);
          },
          () => true
        );
        currentCol.push(tile);
        if (!this._rows[j]) {
          this._rows[j] = [];
        }
        this._rows[j].push(tile);
      }
      this._cols[i] = currentCol;
      currentCol = [];
    }
    this._graphics.localBounds = new BoundingBox({
      left: 0,
      top: 0,
      right: this.columns * this.tileWidth * this.scale.x,
      bottom: this.rows * this.tileHeight * this.scale.y
    });
  }
  flagCollidersDirty() {
    this._collidersDirty = true;
  }
  flagTilesDirty() {
    for (let i = 0; i < this.tiles.length; i++) {
      if (this.tiles[i]) {
        this.tiles[i].flagDirty();
      }
    }
  }
  get x() {
    return this.transform.pos.x ?? 0;
  }
  set x(val) {
    if (this.transform?.pos) {
      this.get(TransformComponent).pos = vec(val, this.y);
    }
  }
  get y() {
    return this.transform?.pos.y ?? 0;
  }
  set y(val) {
    if (this.transform?.pos) {
      this.transform.pos = vec(this.x, val);
    }
  }
  get z() {
    return this.transform.z ?? 0;
  }
  set z(val) {
    if (this.transform) {
      this.transform.z = val;
    }
  }
  get rotation() {
    return this.transform?.rotation ?? 0;
  }
  set rotation(val) {
    if (this.transform) {
      if (val !== this.transform.rotation) {
        this.flagCollidersDirty();
        this.flagTilesDirty();
      }
      this.transform.rotation = val;
    }
  }
  get scale() {
    return this.transform?.scale ?? Vector.One;
  }
  set scale(val) {
    if (this.transform) {
      if (!val?.equals(this.transform.scale)) {
        this.flagCollidersDirty();
        this.flagTilesDirty();
      }
      this.transform.scale = val;
    }
  }
  get pos() {
    return this.transform.pos;
  }
  set pos(val) {
    if (this.transform) {
      if (!val?.equals(this.transform.pos)) {
        this.flagCollidersDirty();
        this.flagTilesDirty();
      }
      this.transform.pos = val;
    }
  }
  get vel() {
    return this._motion.vel;
  }
  set vel(val) {
    this._motion.vel = val;
  }
  /**
   * Width of the whole tile map in pixels
   */
  get width() {
    return this.tileWidth * this.columns * this.scale.x;
  }
  /**
   * Height of the whole tilemap in pixels
   */
  get height() {
    return this.tileHeight * this.rows * this.scale.y;
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    this.events.off(eventName, handler);
  }
  _initialize(engine) {
    super._initialize(engine);
    this._engine = engine;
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
  /**
   * Tiles colliders based on the solid tiles in the tilemap.
   */
  _updateColliders() {
    this.collider.$colliderRemoved.notifyAll(this._composite);
    this._composite.clearColliders();
    const colliders = [];
    this._composite = this.collider.useCompositeCollider([]);
    this._composite.compositeStrategy = this._strategy;
    let current = null;
    const shareEdges = (prev, next) => {
      if (prev && next) {
        return prev.top === next.top && prev.bottom === next.bottom && // Shared right/left edge
        prev.right === next.left;
      }
      return false;
    };
    const checkAndCombine = (current2, colliders2, maxLookBack = this.meshingLookBehind) => {
      if (!current2) {
        return false;
      }
      for (let i = colliders2.length - 1; i >= 0; i--) {
        if (maxLookBack-- < 0) {
          return false;
        }
        const prev = colliders2[i];
        if (shareEdges(prev, current2)) {
          colliders2[i] = prev.combine(current2);
          return true;
        }
      }
      return false;
    };
    for (let i = 0; i < this.columns; i++) {
      for (let j = 0; j < this.rows; j++) {
        const tile = this.tiles[i + j * this.columns];
        if (tile.isSolid) {
          if (tile.getColliders().length > 0) {
            for (const collider of tile.getColliders()) {
              const originalOffset = this._getOrSetColliderOriginalOffset(collider);
              collider.offset = vec(tile.x * this.tileWidth * this.scale.x, tile.y * this.tileHeight * this.scale.y).add(originalOffset);
              collider.owner = this;
              this._composite.addCollider(collider);
            }
            if (current && !checkAndCombine(current, colliders)) {
              colliders.push(current);
            }
            current = null;
          } else {
            if (!current) {
              current = tile.defaultGeometry;
            } else {
              current = current.combine(tile.defaultGeometry);
            }
          }
        } else {
          if (current && !checkAndCombine(current, colliders)) {
            colliders.push(current);
          }
          current = null;
        }
      }
      if (current && !checkAndCombine(current, colliders)) {
        colliders.push(current);
      }
      current = null;
    }
    for (const c of colliders) {
      const collider = Colliders.Box(c.width, c.height, Vector.Zero, vec(c.left - this.pos.x, c.top - this.pos.y));
      collider.owner = this;
      this._composite.addCollider(collider);
    }
    this.collider.update();
    this.collider.$colliderAdded.notifyAll(this._composite);
  }
  /**
   * Returns the {@apilink CompositeCollider}
   */
  getCompositeCollider() {
    return this._composite;
  }
  /**
   * Returns the {@apilink Tile} by index (row major order)
   *
   * Returns null if out of bounds
   */
  getTileByIndex(index) {
    return this.tiles[index] ?? null;
  }
  /**
   * Returns the {@apilink Tile} by its x and y integer coordinates
   *
   * Returns null if out of bounds
   *
   * For example, if I want the tile in fifth column (x), and second row (y):
   * `getTile(4, 1)` 0 based, so 0 is the first in row/column
   */
  getTile(x, y) {
    if (x < 0 || y < 0 || x >= this.columns || y >= this.rows) {
      return null;
    }
    return this.tiles[x + y * this.columns];
  }
  /**
   * Returns the {@apilink Tile} by testing a point in world coordinates,
   * returns `null` if no Tile was found.
   */
  getTileByPoint(point) {
    const { x, y } = this._getTileCoordinates(point);
    const tile = this.getTile(x, y);
    if (x >= 0 && y >= 0 && x < this.columns && y < this.rows && tile) {
      return tile;
    }
    return null;
  }
  _getTileCoordinates(point) {
    point = this.transform.applyInverse(point);
    const x = Math.floor(point.x / this.tileWidth);
    const y = Math.floor(point.y / this.tileHeight);
    return { x, y };
  }
  getRows() {
    return this._rows;
  }
  getColumns() {
    return this._cols;
  }
  /**
   * Returns the on screen tiles for a tilemap, this will overshoot by a small amount because of the internal quad tree data structure.
   *
   * Useful if you need to perform specific logic on onscreen tiles
   */
  getOnScreenTiles() {
    const worldBounds = this._engine.screen.getWorldBounds();
    let parallaxOffset = vec(0, 0);
    let bounds = this.transform.coordPlane === CoordPlane.Screen ? this._engine.screen.getScreenBounds() : worldBounds;
    const maybeParallax = this.get(ParallaxComponent);
    if (maybeParallax && this.isInitialized) {
      const oneMinusFactor = Vector.One.sub(maybeParallax.parallaxFactor);
      parallaxOffset = this._engine.currentScene.camera.pos.scale(oneMinusFactor);
      bounds = bounds.translate(parallaxOffset.negate());
    }
    const topLeft = this._getTileCoordinates(bounds.topLeft);
    const topRight = this._getTileCoordinates(bounds.topRight);
    const bottomRight = this._getTileCoordinates(bounds.bottomRight);
    const bottomLeft = this._getTileCoordinates(bounds.bottomLeft);
    const tileStartX = Math.min(clamp(topLeft.x, 0, this.columns - 1), clamp(topRight.x, 0, this.columns - 1));
    const tileStartY = Math.min(clamp(topLeft.y, 0, this.rows - 1), clamp(topRight.y, 0, this.rows - 1));
    const tileEndX = Math.max(clamp(bottomRight.x, 0, this.columns - 1), clamp(bottomLeft.x, 0, this.columns - 1));
    const tileEndY = Math.max(clamp(bottomRight.y, 0, this.rows - 1), clamp(bottomLeft.y, 0, this.rows - 1));
    const tiles = [];
    for (let x = tileStartX; x <= tileEndX; x++) {
      for (let y = tileStartY; y <= tileEndY; y++) {
        tiles.push(this.getTile(x, y));
      }
    }
    return tiles;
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
    this._pointerEventDispatcher.dispatchEvents(receiver);
  }
  update(engine, elapsed) {
    this._initialize(engine);
    this.onPreUpdate(engine, elapsed);
    this.emit("preupdate", new PreUpdateEvent(engine, elapsed, this));
    if (!this._oldPos.equals(this.pos) || this._oldRotation !== this.rotation || !this._oldScale.equals(this.scale)) {
      this.flagCollidersDirty();
      this.flagTilesDirty();
    }
    if (this._collidersDirty) {
      this._collidersDirty = false;
      this._updateColliders();
    }
    this._pointerEventDispatcher.clear();
    this._token++;
    this.pos.clone(this._oldPos);
    this._oldRotation = this.rotation;
    this.scale.clone(this._oldScale);
    this.transform.pos = this.pos;
    this.onPostUpdate(engine, elapsed);
    this.emit("postupdate", new PostUpdateEvent(engine, elapsed, this));
  }
  /**
   * Draws the tile map to the screen. Called by the {@apilink Scene}.
   * @param ctx ExcaliburGraphicsContext
   * @param elapsed  The number of milliseconds since the last draw
   */
  draw(ctx, elapsed) {
    if (!this.isInitialized) {
      return;
    }
    this.emit("predraw", new PreDrawEvent(ctx, elapsed, this));
    let graphics, graphicsIndex, graphicsLen;
    const tiles = this.getOnScreenTiles();
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const offsets = tile.getGraphicsOffsets();
      graphics = tile.getGraphics();
      for (graphicsIndex = 0, graphicsLen = graphics.length; graphicsIndex < graphicsLen; graphicsIndex++) {
        const graphic = graphics[graphicsIndex];
        const offset = offsets[graphicsIndex];
        if (graphic) {
          if (hasGraphicsTick(graphic)) {
            graphic?.tick(elapsed, this._token);
          }
          const offsetY = this.renderFromTopOfGraphic ? 0 : graphic.height - this.tileHeight;
          graphic.draw(ctx, tile.x * this.tileWidth + offset.x, tile.y * this.tileHeight - offsetY + offset.y);
        }
      }
    }
    this.emit("postdraw", new PostDrawEvent(ctx, elapsed, this));
  }
  debug(gfx, debugFlags) {
    const {
      showAll,
      showGrid,
      gridColor,
      gridWidth,
      showSolidBounds: showColliderBounds,
      solidBoundsColor: colliderBoundsColor,
      showColliderGeometry
    } = debugFlags.tilemap;
    const { geometryColor, geometryLineWidth, geometryPointSize } = debugFlags.collider;
    const width = this.tileWidth * this.columns * this.scale.x;
    const height = this.tileHeight * this.rows * this.scale.y;
    const pos = this.pos;
    if (showGrid || showAll) {
      for (let r = 0; r < this.rows + 1; r++) {
        const yOffset = vec(0, r * this.tileHeight * this.scale.y);
        gfx.debug.drawLine(pos.add(yOffset), pos.add(vec(width, yOffset.y)), { color: gridColor, lineWidth: gridWidth });
      }
      for (let c = 0; c < this.columns + 1; c++) {
        const xOffset = vec(c * this.tileWidth * this.scale.x, 0);
        gfx.debug.drawLine(pos.add(xOffset), pos.add(vec(xOffset.x, height)), { color: gridColor, lineWidth: gridWidth });
      }
    }
    if (showAll || showColliderBounds || showColliderGeometry) {
      const colliders = this._composite.getColliders();
      gfx.save();
      gfx.translate(this.pos.x, this.pos.y);
      gfx.scale(this.scale.x, this.scale.y);
      for (const collider of colliders) {
        const bounds = collider.localBounds;
        const pos2 = collider.worldPos.sub(this.pos);
        if (showColliderBounds) {
          gfx.debug.drawRect(pos2.x, pos2.y, bounds.width, bounds.height, { color: colliderBoundsColor });
        }
      }
      gfx.restore();
      if (showColliderGeometry) {
        for (const collider of colliders) {
          collider.debug(gfx, geometryColor, { lineWidth: geometryLineWidth, pointSize: geometryPointSize });
        }
      }
    }
    if (showAll || showColliderBounds) {
      gfx.save();
      gfx.z = 999;
      if (showColliderBounds) {
        for (let i = 0; i < this.tiles.length; i++) {
          this.tiles[i].bounds.debug(gfx);
        }
      }
      gfx.restore();
    }
  }
}
class Tile {
  constructor(options) {
    this._posDirty = false;
    this.events = new EventEmitter();
    this._solid = false;
    this._graphics = [];
    this._offsets = [];
    /**
     * Current list of colliders for this tile
     */
    this._colliders = [];
    /**
     * Arbitrary data storage per tile, useful for any game specific data
     */
    this.data = /* @__PURE__ */ new Map();
    this.x = options.x;
    this.y = options.y;
    this.map = options.map;
    this._width = options.map.tileWidth * this.map.scale.x;
    this._height = options.map.tileHeight * this.map.scale.y;
    this.isSolid = options.isSolid ?? this.isSolid;
    this._graphics = options.graphics ?? [];
    this._recalculate();
  }
  /**
   * Return the world position of the top left corner of the tile
   */
  get pos() {
    if (this._posDirty) {
      this._recalculate();
      this._posDirty = false;
    }
    return this._pos;
  }
  /**
   * Width of the tile in pixels
   */
  get width() {
    return this._width;
  }
  /**
   * Height of the tile in pixels
   */
  get height() {
    return this._height;
  }
  /**
   * Wether this tile should be treated as solid by the tilemap
   */
  get isSolid() {
    return this._solid;
  }
  /**
   * Wether this tile should be treated as solid by the tilemap
   */
  set isSolid(val) {
    this.map?.flagCollidersDirty();
    this._solid = val;
  }
  /**
   * Current list of graphics for this tile
   */
  getGraphics() {
    return this._graphics;
  }
  /**
   * Current list of offsets for this tile's graphics
   */
  getGraphicsOffsets() {
    return this._offsets;
  }
  /**
   * Add another {@apilink Graphic} to this TileMap tile
   * @param graphic
   */
  addGraphic(graphic, options) {
    this._graphics.push(graphic);
    if (options?.offset) {
      this._offsets.push(options.offset);
    } else {
      this._offsets.push(Vector.Zero);
    }
  }
  /**
   * Remove an instance of a {@apilink Graphic} from this tile
   */
  removeGraphic(graphic) {
    const index = this._graphics.indexOf(graphic);
    if (index > -1) {
      this._graphics.splice(index, 1);
      this._offsets.splice(index, 1);
    }
  }
  /**
   * Clear all graphics from this tile
   */
  clearGraphics() {
    this._graphics.length = 0;
    this._offsets.length = 0;
  }
  /**
   * Returns the list of colliders
   */
  getColliders() {
    return this._colliders;
  }
  /**
   * Adds a custom collider to the {@apilink Tile} to use instead of it's bounds
   *
   * If no collider is set but {@apilink Tile.isSolid} is set, the tile bounds are used as a collider.
   *
   * **Note!** the {@apilink Tile.isSolid} must be set to true for it to act as a "fixed" collider
   * @param collider
   */
  addCollider(collider) {
    this._colliders.push(collider);
    this.map.flagCollidersDirty();
  }
  /**
   * Removes a collider from the {@apilink Tile}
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
   * Clears all colliders from the {@apilink Tile}
   */
  clearColliders() {
    this._colliders.length = 0;
    this.map.flagCollidersDirty();
  }
  flagDirty() {
    this._posDirty = true;
  }
  _recalculate() {
    const geometryPos = this.map.pos.add(vec(this.x * this.map.tileWidth, this.y * this.map.tileHeight));
    this._geometry = new BoundingBox(geometryPos.x, geometryPos.y, geometryPos.x + this.map.tileWidth, geometryPos.y + this.map.tileHeight);
    this._width = this.map.tileWidth * this.map.scale.x;
    this._height = this.map.tileHeight * this.map.scale.y;
    this._pos = this.map.pos.add(vec(this.x * this._width, this.y * this._height));
    this._bounds = new BoundingBox(this._pos.x, this._pos.y, this._pos.x + this._width, this._pos.y + this._height);
    if (this.map.rotation) {
      this._bounds = this._bounds.rotate(this.map.rotation, this.map.pos);
    }
    this._posDirty = false;
  }
  /**
   * Tile bounds in world space
   */
  get bounds() {
    if (this._posDirty) {
      this._recalculate();
    }
    return this._bounds;
  }
  get defaultGeometry() {
    if (this._posDirty) {
      this._recalculate();
      this._posDirty = false;
    }
    return this._geometry;
  }
  /**
   * Tile position in world space
   */
  get center() {
    if (this._posDirty) {
      this._recalculate();
    }
    return new Vector(this._pos.x + this._width / 2, this._pos.y + this._height / 2);
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    if (handler) {
      this.events.off(eventName, handler);
    } else {
      this.events.off(eventName);
    }
  }
}
export {
  Tile,
  TileMap,
  TileMapEvents
};
