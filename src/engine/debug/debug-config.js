import { ColorBlindFlags } from "./debug-flags.js";
import { Color } from "../color.js";
import { Debug } from "../graphics/debug.js";
class DebugConfig {
  constructor(engine) {
    /**
     * Performance statistics
     */
    this.stats = {
      /**
       * Current frame statistics. Engine reuses this instance, use {@apilink FrameStats.clone} to copy frame stats.
       * Best accessed on {@apilink postframe} event. See {@apilink FrameStats}
       */
      currFrame: new FrameStats(),
      /**
       * Previous frame statistics. Engine reuses this instance, use {@apilink FrameStats.clone} to copy frame stats.
       * Best accessed on {@apilink preframe} event. Best inspected on engine event `preframe`. See {@apilink FrameStats}
       */
      prevFrame: new FrameStats()
    };
    this.settings = {
      text: {
        foreground: Color.Black,
        background: Color.Transparent,
        border: Color.Transparent
      },
      z: {
        text: Number.POSITIVE_INFINITY,
        point: Number.MAX_SAFE_INTEGER - 1,
        ray: Number.MAX_SAFE_INTEGER - 1,
        dashed: Number.MAX_SAFE_INTEGER - 2,
        solid: Number.MAX_SAFE_INTEGER - 3
      }
    };
    /**
     * Filter debug context to named entities or entity ids
     */
    this.filter = {
      /**
       * Toggle filter on or off (default off) must be on for DebugDraw to use filters
       */
      useFilter: false,
      /**
       * Query for entities by name, if the entity name contains `nameQuery` it will be included
       */
      nameQuery: "",
      /**
       * Query for Entity ids, if the id matches it will be included
       */
      ids: []
    };
    /**
     * Entity debug settings
     */
    this.entity = {
      showAll: false,
      showId: false,
      showName: false
    };
    /**
     * Transform component debug settings
     */
    this.transform = {
      showAll: false,
      showPosition: false,
      showPositionLabel: false,
      positionColor: Color.Yellow,
      showZIndex: false,
      showScale: false,
      scaleColor: Color.Green,
      showRotation: false,
      rotationColor: Color.Blue
    };
    /**
     * Graphics component debug settings
     */
    this.graphics = {
      showAll: false,
      showBounds: false,
      boundsColor: Color.Yellow
    };
    /**
     * Collider component debug settings
     */
    this.collider = {
      showAll: false,
      showBounds: false,
      boundsColor: Color.Blue,
      showOwner: false,
      showGeometry: true,
      geometryColor: Color.Green,
      geometryLineWidth: 2,
      geometryPointSize: 2
    };
    /**
     * Physics simulation debug settings
     */
    this.physics = {
      showAll: false,
      showBroadphaseSpacePartitionDebug: false,
      showCollisionNormals: false,
      collisionNormalColor: Color.Cyan,
      showCollisionContacts: true,
      contactSize: 10,
      collisionContactColor: Color.Red
    };
    /**
     * Motion component debug settings
     */
    this.motion = {
      showAll: false,
      showVelocity: false,
      velocityColor: Color.Yellow,
      showAcceleration: false,
      accelerationColor: Color.Red
    };
    /**
     * Body component debug settings
     */
    this.body = {
      showAll: false,
      showCollisionGroup: false,
      showCollisionType: false,
      showSleeping: false,
      showMotion: false,
      showMass: false
    };
    /**
     * Camera debug settings
     */
    this.camera = {
      showAll: false,
      showFocus: false,
      focusColor: Color.Red,
      showZoom: false
    };
    this.tilemap = {
      showAll: false,
      showGrid: false,
      gridColor: Color.Red,
      gridWidth: 0.5,
      showSolidBounds: false,
      solidBoundsColor: Color.fromHex("#8080807F"),
      // grayish
      showColliderGeometry: true
    };
    this.isometric = {
      showAll: false,
      showPosition: false,
      positionColor: Color.Yellow,
      positionSize: 1,
      showGrid: false,
      gridColor: Color.Red,
      gridWidth: 1,
      showColliderGeometry: true
    };
    /**
     * Screen debug settings
     *
     * Visualizes the screen-space coordinate plan, including the safe {@apilink Screen.contentArea}
     * and the full {@apilink Screen.unsafeArea} (which may be partially offscreen under the
     * *AndFill display modes).
     */
    this.screen = {
      showAll: false,
      showContentArea: true,
      contentAreaColor: Color.Green,
      showUnsafeArea: true,
      unsafeAreaColor: Color.Red,
      showLegend: true,
      legendColor: Color.White
    };
    this._engine = engine;
    this.colorBlindMode = new ColorBlindFlags(this._engine);
    Debug.registerDebugConfig(this);
  }
  /**
   * Switch the current excalibur clock with the {@apilink TestClock} and return
   * it in the same running state.
   *
   * This is useful when you need to debug frame by frame.
   */
  useTestClock() {
    const clock = this._engine.clock;
    const wasRunning = clock.isRunning;
    clock.stop();
    const testClock = clock.toTestClock();
    if (wasRunning) {
      testClock.start();
    }
    this._engine.clock = testClock;
    return testClock;
  }
  /**
   * Switch the current excalibur clock with the {@apilink StandardClock} and
   * return it in the same running state.
   *
   * This is useful when you need to switch back to normal mode after
   * debugging.
   */
  useStandardClock() {
    const currentClock = this._engine.clock;
    const wasRunning = currentClock.isRunning;
    currentClock.stop();
    const standardClock = currentClock.toStandardClock();
    if (wasRunning) {
      standardClock.start();
    }
    this._engine.clock = standardClock;
    return standardClock;
  }
}
class FrameStats {
  constructor() {
    this._id = 0;
    this._elapsedMs = 0;
    this._fps = 0;
    this._actorStats = {
      alive: 0,
      killed: 0,
      ui: 0,
      get remaining() {
        return this.alive - this.killed;
      },
      get total() {
        return this.remaining + this.ui;
      }
    };
    this._durationStats = {
      update: 0,
      draw: 0,
      get total() {
        return this.update + this.draw;
      }
    };
    this._physicsStats = new PhysicsStats();
    this._graphicsStats = {
      drawCalls: 0,
      drawnImages: 0,
      rendererSwaps: 0
    };
    /**
     * Duration in milliseconds each system took this frame, keyed by system name
     */
    this.systemDuration = {};
  }
  /**
   * Zero out values or clone other IFrameStat stats. Allows instance reuse.
   * @param [otherStats] Optional stats to clone
   */
  reset(otherStats) {
    if (otherStats) {
      this.id = otherStats.id;
      this.elapsed = otherStats.elapsed;
      this.fps = otherStats.fps;
      this.actors.alive = otherStats.actors.alive;
      this.actors.killed = otherStats.actors.killed;
      this.actors.ui = otherStats.actors.ui;
      this.duration.update = otherStats.duration.update;
      this.duration.draw = otherStats.duration.draw;
      for (const key in otherStats.systemDuration) {
        this.systemDuration[key] = otherStats.systemDuration[key];
      }
      this._physicsStats.reset(otherStats.physics);
      this.graphics.drawCalls = otherStats.graphics.drawCalls;
      this.graphics.drawnImages = otherStats.graphics.drawnImages;
      this.graphics.rendererSwaps = otherStats.graphics.rendererSwaps;
    } else {
      this.id = this.elapsed = this.fps = 0;
      this.actors.alive = this.actors.killed = this.actors.ui = 0;
      this.duration.update = this.duration.draw = 0;
      this._physicsStats.reset();
      this.graphics.drawnImages = this.graphics.drawCalls = this.graphics.rendererSwaps = 0;
      for (const key in this.systemDuration) {
        this.systemDuration[key] = 0;
      }
    }
  }
  /**
   * Provides a clone of this instance.
   */
  clone() {
    const fs = new FrameStats();
    fs.reset(this);
    return fs;
  }
  /**
   * Gets the frame's id
   */
  get id() {
    return this._id;
  }
  /**
   * Sets the frame's id
   */
  set id(value) {
    this._id = value;
  }
  /**
   * Gets the frame's delta (time since last frame) in milliseconds
   */
  get elapsed() {
    return this._elapsedMs;
  }
  /**
   * Sets the frame's delta (time since last frame). Internal use only.
   * @internal
   */
  set elapsed(value) {
    this._elapsedMs = value;
  }
  /**
   * Gets the frame's frames-per-second (FPS)
   */
  get fps() {
    return this._fps;
  }
  /**
   * Sets the frame's frames-per-second (FPS). Internal use only.
   * @internal
   */
  set fps(value) {
    this._fps = value;
  }
  /**
   * Gets the frame's actor statistics
   */
  get actors() {
    return this._actorStats;
  }
  /**
   * Gets the frame's duration statistics, all durations are in milliseconds
   */
  get duration() {
    return this._durationStats;
  }
  /**
   * Gets the frame's physics statistics
   */
  get physics() {
    return this._physicsStats;
  }
  /**
   * Gets the frame's graphics statistics
   */
  get graphics() {
    return this._graphicsStats;
  }
}
class PhysicsStats {
  constructor() {
    this._pairs = 0;
    this._collisions = 0;
    this._contacts = /* @__PURE__ */ new Map();
    this._fastBodies = 0;
    this._fastBodyCollisions = 0;
    this._broadphase = 0;
    this._narrowphase = 0;
  }
  /**
   * Zero out values or clone other IPhysicsStats stats. Allows instance reuse.
   * @param [otherStats] Optional stats to clone
   */
  reset(otherStats) {
    if (otherStats) {
      this.pairs = otherStats.pairs;
      this.collisions = otherStats.collisions;
      this.contacts = otherStats.contacts;
      this.fastBodies = otherStats.fastBodies;
      this.fastBodyCollisions = otherStats.fastBodyCollisions;
      this.broadphase = otherStats.broadphase;
      this.narrowphase = otherStats.narrowphase;
    } else {
      this.pairs = this.collisions = this.fastBodies = 0;
      this.fastBodyCollisions = this.broadphase = this.narrowphase = 0;
      this.contacts.clear();
    }
  }
  /**
   * Provides a clone of this instance.
   */
  clone() {
    const ps = new PhysicsStats();
    ps.reset(this);
    return ps;
  }
  get pairs() {
    return this._pairs;
  }
  set pairs(value) {
    this._pairs = value;
  }
  get collisions() {
    return this._collisions;
  }
  set collisions(value) {
    this._collisions = value;
  }
  get contacts() {
    return this._contacts;
  }
  set contacts(contacts) {
    this._contacts = contacts;
  }
  get fastBodies() {
    return this._fastBodies;
  }
  set fastBodies(value) {
    this._fastBodies = value;
  }
  get fastBodyCollisions() {
    return this._fastBodyCollisions;
  }
  set fastBodyCollisions(value) {
    this._fastBodyCollisions = value;
  }
  get broadphase() {
    return this._broadphase;
  }
  set broadphase(value) {
    this._broadphase = value;
  }
  get narrowphase() {
    return this._narrowphase;
  }
  set narrowphase(value) {
    this._narrowphase = value;
  }
}
export {
  DebugConfig,
  FrameStats,
  PhysicsStats
};
