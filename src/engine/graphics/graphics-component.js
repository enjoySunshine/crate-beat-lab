import { Vector, vec } from "../math/vector.js";
import { Graphic } from "./graphic.js";
import { BoundingBox } from "../collision/index.js";
import { Component } from "../entity-component-system/component.js";
import { Logger } from "../util/log.js";
import { WatchVector } from "../math/watch-vector.js";
import { TransformComponent } from "../entity-component-system/index.js";
import { GraphicsGroup } from "../graphics/graphics-group.js";
import { Color } from "../color.js";
import { Raster } from "./raster.js";
import { Text } from "./text.js";
import { CoordPlane } from "../math/index.js";
function hasGraphicsTick(graphic) {
  return !!graphic.tick;
}
class GraphicsComponent extends Component {
  constructor(options) {
    super();
    this._logger = Logger.getInstance();
    this._current = "default";
    this._graphics = {};
    this._options = {};
    this.material = null;
    /**
     * Draws after the entity transform has been applied, and after graphics component graphics has been drawn
     */
    this.onPostDraw = null;
    /**
     * Sets or gets wether any drawing should be visible in this component
     */
    this.isVisible = true;
    /**
     * Optionally force the graphic onscreen, default false. Not recommend to use for perf reasons, only if you known what you're doing.
     */
    this.forceOnScreen = false;
    /**
     * Optionally tick graphics even when offscreen, default false. When true, the current graphic will tick every frame
     * regardless of whether the owning entity is offscreen. This is useful for keeping animations synchronized
     * across your game scene.
     *
     * Can also be set per-graphic via {@apilink Animation.shouldAlwaysTick} or {@apilink GraphicsGroup.shouldAlwaysTick}.
     */
    this.shouldAlwaysTick = false;
    /**
     * Sets or gets wither all drawings should have an opacity applied
     */
    this.opacity = 1;
    this._offset = new WatchVector(Vector.Zero, () => this.recalculateBounds());
    this._anchor = new WatchVector(Vector.Half, () => this.recalculateBounds());
    /**
     * Flip all graphics horizontally along the y-axis
     */
    this.flipHorizontal = false;
    /**
     * Flip all graphics vertically along the x-axis
     */
    this.flipVertical = false;
    /**
     * If set to true graphics added to the component will be copied. This can effect performance, but is useful if you don't want
     * changes to a graphic to effect all the places it is used.
     */
    this.copyGraphics = false;
    this._scratchWorldBounds = new BoundingBox();
    options = {
      isVisible: this.isVisible,
      graphics: {},
      ...options
    };
    const {
      current,
      anchor,
      color,
      opacity,
      isVisible,
      graphics,
      offset,
      copyGraphics,
      material,
      onPreDraw,
      onPostDraw,
      onPreTransformDraw,
      onPostTransformDraw,
      shouldAlwaysTick
    } = options;
    for (const [key, graphicOrOptions] of Object.entries(graphics)) {
      if (graphicOrOptions instanceof Graphic) {
        this._graphics[key] = graphicOrOptions;
      } else {
        this._graphics[key] = graphicOrOptions.graphic;
        this._options[key] = graphicOrOptions.options ?? null;
      }
    }
    this.offset = offset ?? this.offset;
    this.opacity = opacity ?? this.opacity;
    this.anchor = anchor ?? this.anchor;
    this.color = color ?? this.color;
    this.copyGraphics = copyGraphics ?? this.copyGraphics;
    this.material = material ?? this.material;
    this.onPreDraw = onPreDraw ?? this.onPreDraw;
    this.onPostDraw = onPostDraw ?? this.onPostDraw;
    this.onPreTransformDraw = onPreTransformDraw ?? this.onPreTransformDraw;
    this.onPostTransformDraw = onPostTransformDraw ?? this.onPostTransformDraw;
    this.isVisible = !!isVisible;
    this.shouldAlwaysTick = !!shouldAlwaysTick;
    this._current = current ?? this._current;
    if (current && this._graphics[current]) {
      this.use(current);
    }
  }
  static {
    // @ts-ignore
    this._NAME = "GraphicsComponent";
  }
  /**
   * Offset to apply to graphics by default
   */
  get offset() {
    return this._offset;
  }
  set offset(value) {
    this._offset = new WatchVector(value, () => this.recalculateBounds());
    this.recalculateBounds();
  }
  /**
   * Anchor to apply to graphics by default
   */
  get anchor() {
    return this._anchor;
  }
  set anchor(value) {
    this._anchor = new WatchVector(value, () => this.recalculateBounds());
    this.recalculateBounds();
  }
  /**
   * Sets the color of the actor's current graphic
   */
  get color() {
    return this._color;
  }
  set color(v) {
    if (v) {
      this._color = v.clone();
      const currentGraphic = this.current;
      if (currentGraphic instanceof Raster || currentGraphic instanceof Text) {
        currentGraphic.color = this._color;
      }
    }
  }
  getGraphic(name) {
    return this._graphics[name];
  }
  getOptions(name) {
    return this._options[name];
  }
  /**
   * Get registered graphics names
   */
  getNames() {
    return Object.keys(this._graphics);
  }
  /**
   * Returns the currently displayed graphic
   */
  get current() {
    return this._graphics[this._current];
  }
  /**
   * Returns the currently displayed graphic offsets
   */
  get currentOptions() {
    return this._options[this._current];
  }
  /**
   * Returns all graphics associated with this component
   */
  get graphics() {
    return this._graphics;
  }
  /**
   * Returns all graphics options associated with this component
   */
  get options() {
    return this._options;
  }
  add(nameOrGraphic, graphicOrOptions, options) {
    let name = "default";
    let graphicToSet = null;
    let optionsToSet = null;
    if (typeof nameOrGraphic === "string" && graphicOrOptions instanceof Graphic) {
      name = nameOrGraphic;
      graphicToSet = graphicOrOptions;
      optionsToSet = options ?? null;
    }
    if (nameOrGraphic instanceof Graphic && !(graphicOrOptions instanceof Graphic)) {
      graphicToSet = nameOrGraphic;
      optionsToSet = graphicOrOptions ?? null;
    }
    if (!graphicToSet) {
      throw new Error("Need to provide a graphic or valid graphic string");
    }
    this._graphics[name] = this.copyGraphics ? graphicToSet.clone() : graphicToSet;
    this._options[name] = this.copyGraphics ? { ...optionsToSet } : optionsToSet;
    if (name === "default") {
      this.use("default");
    }
    return graphicToSet;
  }
  /**
   * Removes a registered graphic, if the removed graphic is the current it will switch to the default
   * @param name
   */
  remove(name) {
    delete this._graphics[name];
    delete this._options[name];
    if (this._current === name) {
      this._current = "default";
      this.recalculateBounds();
    }
  }
  /**
   * Use a graphic only, will set the default graphic. Returns the new {@apilink Graphic}
   *
   * Optionally override the stored options
   * @param nameOrGraphic
   * @param options
   */
  use(nameOrGraphic, options) {
    if (nameOrGraphic instanceof Graphic) {
      let graphic = nameOrGraphic;
      if (this.copyGraphics) {
        graphic = nameOrGraphic.clone();
      }
      this._current = "default";
      this._graphics[this._current] = graphic;
      this._options[this._current] = options ?? null;
    } else {
      this._current = nameOrGraphic;
      this._options[this._current] = options ?? null;
      if (!(this._current in this._graphics)) {
        this._logger.warn(
          `Graphic ${this._current} is not registered with the graphics component owned by ${this.owner?.name}. Nothing will be drawn.`
        );
      }
    }
    this.recalculateBounds();
    return this.current;
  }
  /**
   * Hide currently shown graphic
   */
  hide() {
    this._current = "ex.none";
  }
  set localBounds(bounds) {
    this._localBounds = bounds;
  }
  recalculateBounds() {
    let bb = new BoundingBox();
    const graphic = this._graphics[this._current];
    const options = this._options[this._current];
    if (!graphic) {
      this._localBounds = bb;
      return;
    }
    let anchor = this.anchor;
    let offset = this.offset;
    if (options?.anchor) {
      anchor = options.anchor;
    }
    if (options?.offset) {
      offset = options.offset;
    }
    const bounds = graphic.localBounds;
    const offsetX = -bounds.width * anchor.x + offset.x;
    const offsetY = -bounds.height * anchor.y + offset.y;
    if (graphic instanceof GraphicsGroup && !graphic.useAnchor) {
      bb = graphic?.localBounds.combine(bb);
    } else {
      bb = graphic?.localBounds.translate(vec(offsetX, offsetY)).combine(bb);
    }
    this._localBounds = bb;
  }
  /**
   * Get local bounds of graphics component
   */
  get localBounds() {
    if (!this._localBounds || this._localBounds.hasZeroDimensions) {
      this.recalculateBounds();
    }
    return this._localBounds;
  }
  /**
   * Get world bounds of graphics component
   */
  get bounds() {
    const bounds = this.localBounds.clone(this._scratchWorldBounds);
    if (this.owner) {
      const tx = this.owner.get(TransformComponent);
      if (tx) {
        bounds.transform(tx.get().matrix, bounds);
      }
      const isScreenSpace = tx.coordPlane === CoordPlane.Screen;
      if (isScreenSpace) {
        const camera = this.owner.scene?.camera;
        const screen = this.owner.scene?.engine?.screen;
        if (camera && screen) {
          const topLeft = screen.contentAreaOffset;
          const inv = camera.inverse;
          const oldX = inv.data[4];
          const oldY = inv.data[5];
          inv.data[4] += inv.data[0] * topLeft.x + inv.data[2] * topLeft.y;
          inv.data[5] += inv.data[1] * topLeft.x + inv.data[3] * topLeft.y;
          bounds.transform(inv, bounds);
          inv.data[4] = oldX;
          inv.data[5] = oldY;
        }
        return bounds;
      }
    }
    return bounds;
  }
  /**
   * Update underlying graphics if necessary, called internally
   * @param elapsed The elapsed time in milliseconds since the last frame
   * @internal
   */
  update(elapsed, idempotencyToken = 0) {
    const graphic = this.current;
    if (graphic && hasGraphicsTick(graphic)) {
      graphic.tick(elapsed, idempotencyToken);
    }
  }
  /**
   * Update underlying graphics when offscreen, only ticks if opted in via shouldAlwaysTick on the component or current graphic.
   * Called internally by GraphicsSystem.
   * @param elapsed The elapsed time in milliseconds since the last frame
   * @internal
   */
  updateOffscreen(elapsed, idempotencyToken = 0) {
    const graphic = this.current;
    if (graphic && hasGraphicsTick(graphic)) {
      if (this.shouldAlwaysTick || !!graphic.shouldAlwaysTick) {
        graphic.tick(elapsed, idempotencyToken);
      }
    }
  }
  clone() {
    const graphics = new GraphicsComponent();
    graphics._graphics = { ...this._graphics };
    graphics._options = { ...this._options };
    graphics.offset = this.offset.clone();
    if (this.color) {
      graphics.color = this.color.clone();
    }
    graphics._current = this._current;
    graphics.flipHorizontal = this.flipHorizontal;
    graphics.flipVertical = this.flipVertical;
    graphics.opacity = this.opacity;
    graphics.anchor = this.anchor.clone();
    graphics.copyGraphics = this.copyGraphics;
    graphics.material = this.material;
    graphics.forceOnScreen = this.forceOnScreen;
    graphics.onPreDraw = this.onPreDraw;
    graphics.onPostDraw = this.onPostDraw;
    graphics.isVisible = this.isVisible;
    graphics.shouldAlwaysTick = this.shouldAlwaysTick;
    graphics.onPreTransformDraw = this.onPreTransformDraw;
    graphics.onPostTransformDraw = this.onPostTransformDraw;
    return graphics;
  }
  /**
   * Custom serialization - stores graphic references instead of graphic data
   */
  serialize() {
    const type = this.constructor.name;
    const data = {
      type,
      current: this._current,
      graphicRefs: [],
      options: {},
      isVisible: this.isVisible,
      opacity: this.opacity,
      offset: { x: this._offset.x, y: this._offset.y },
      anchor: { x: this._anchor.x, y: this._anchor.y },
      flipHorizontal: this.flipHorizontal,
      flipVertical: this.flipVertical,
      copyGraphics: this.copyGraphics,
      forceOnScreen: this.forceOnScreen,
      shouldAlwaysTick: this.shouldAlwaysTick,
      tint: void 0
    };
    data.graphicRefs = Object.keys(this._graphics);
    for (const [name, option] of Object.entries(this._options)) {
      if (option) {
        data.options[name] = {
          offset: option.offset ? { x: option.offset.x, y: option.offset.y } : void 0,
          anchor: option.anchor ? { x: option.anchor.x, y: option.anchor.y } : void 0
        };
      } else {
        data.options[name] = null;
      }
    }
    if (this._color) {
      data.color = {
        r: this._color.r,
        g: this._color.g,
        b: this._color.b,
        a: this._color.a
      };
    }
    if (this.current?.tint) {
      data.tint = {
        r: this.current.tint.r,
        g: this.current.tint.g,
        b: this.current.tint.b,
        a: this.current.tint.a
      };
    }
    return data;
  }
  /**
   * Custom deserialization
   * NOTE - This only restores the component's settings, it does NOT restore the graphics themselves.
   */
  deserialize(data) {
    this._current = data.current ?? "default";
    this.isVisible = data.isVisible ?? true;
    this.opacity = data.opacity ?? 1;
    this.flipHorizontal = data.flipHorizontal ?? false;
    this.flipVertical = data.flipVertical ?? false;
    this.copyGraphics = data.copyGraphics ?? false;
    this.forceOnScreen = data.forceOnScreen ?? false;
    this.shouldAlwaysTick = data.shouldAlwaysTick ?? false;
    this.offset = vec(data.offset.x, data.offset.y);
    this.anchor = vec(data.anchor.x, data.anchor.y);
    if (data.color) {
      this._color = Color.fromRGB(data.color.r, data.color.g, data.color.b, data.color.a);
    }
    this._options = {};
    for (const [name, option] of Object.entries(data.options)) {
      if (option) {
        this._options[name] = {
          offset: option.offset ? { x: option.offset.x, y: option.offset.y } : void 0,
          anchor: option.anchor ? { x: option.anchor.x, y: option.anchor.y } : void 0
        };
      } else {
        this._options[name] = null;
      }
    }
  }
}
export {
  GraphicsComponent,
  hasGraphicsTick
};
