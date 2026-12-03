import { Vector } from "../math/vector.js";
import { TransformComponent } from "../entity-component-system/index.js";
import { Component } from "../entity-component-system/component.js";
import { CollisionEndEvent, CollisionStartEvent, PostCollisionEvent, PreCollisionEvent } from "../events.js";
import { Observable } from "../util/observable.js";
import { BoundingBox } from "./bounding-box.js";
import { CircleCollider } from "./colliders/circle-collider.js";
import { CompositeCollider } from "./colliders/composite-collider.js";
import { PolygonCollider } from "./colliders/polygon-collider.js";
import { EdgeCollider } from "./colliders/edge-collider.js";
import { Colliders } from "./colliders/colliders.js";
import { EventEmitter } from "../event-emitter.js";
import { Actor } from "../actor.js";
import { Logger } from "../util/index.js";
class ColliderComponent extends Component {
  constructor(collider) {
    super();
    this._logger = Logger.getInstance();
    this.events = new EventEmitter();
    /**
     * Observable that notifies when a collider is added to the body
     */
    this.$colliderAdded = new Observable();
    /**
     * Observable that notifies when a collider is removed from the body
     */
    this.$colliderRemoved = new Observable();
    this._collider = null;
    this._collidersToRemove = [];
    this._collidersToFinalize = [];
    this.use(collider);
  }
  static {
    // @ts-ignore
    this._NAME = "ColliderComponent";
  }
  /**
   * Get the current collider geometry
   */
  get() {
    return this._collider;
  }
  /**
   * Use specific collider geometry
   * @param collider
   * @returns the collider you set
   */
  use(collider) {
    this.clear();
    if (collider) {
      this._collider = collider;
      this._collider.owner = this.owner;
      collider.events.pipe(this.events);
      this.$colliderAdded.notifyAll(collider);
      this.update();
      return collider;
    }
    if (this.owner) {
      this._logger.warnOnce(
        `Actor.collider.use(...) - provided collider is null on entity name [${this.owner.name}] id [${this.owner.id}]`
      );
    }
    return null;
  }
  /**
   * Remove collider geometry from collider component
   */
  clear() {
    if (this._collider) {
      this._collidersToRemove.push(this._collider);
      this._collider = null;
    }
  }
  /**
   * Removal happens in two phases: colliders removed this frame are untracked from collision detection right away, but
   * stay wired to this component for one more frame so the `collisionend` of any contact they were in still reaches the
   * owner. The next call finalizes them.
   */
  processColliderRemoval() {
    if (this._collidersToFinalize.length === 0 && this._collidersToRemove.length === 0) {
      return;
    }
    for (const collider of this._collidersToFinalize) {
      collider.events.unpipe(this.events);
      collider.owner = null;
    }
    this._collidersToFinalize.length = 0;
    for (const collider of this._collidersToRemove) {
      this.$colliderRemoved.notifyAll(collider);
      this._collidersToFinalize.push(collider);
    }
    this._collidersToRemove.length = 0;
  }
  clone() {
    const clone = new ColliderComponent(this._collider?.clone());
    return clone;
  }
  /**
   * Return world space bounds
   */
  get bounds() {
    return this._collider?.bounds ?? new BoundingBox();
  }
  /**
   * Return local space bounds
   */
  get localBounds() {
    return this._collider?.localBounds ?? new BoundingBox();
  }
  /**
   * Update the collider's transformed geometry
   */
  update() {
    const tx = this.owner?.get(TransformComponent);
    if (this._collider) {
      this._collider.owner = this.owner;
      if (tx) {
        this._collider.update(tx.get());
      }
    }
  }
  /**
   * Collide component with another
   * @param other
   */
  collide(other) {
    let colliderA = this._collider;
    let colliderB = other._collider;
    if (!colliderA || !colliderB) {
      return [];
    }
    let flipped = false;
    if (colliderB instanceof CompositeCollider) {
      colliderA = colliderB;
      colliderB = this._collider;
      flipped = true;
    }
    if (this._collider) {
      const contacts = colliderA.collide(colliderB);
      if (contacts) {
        if (flipped) {
          contacts.forEach((contact) => {
            contact.mtv = contact.mtv.negate();
            contact.normal = contact.normal.negate();
            contact.tangent = contact.normal.perpendicular();
            contact.colliderA = this._collider;
            contact.colliderB = other._collider;
          });
        }
        return contacts;
      }
      return [];
    }
    return [];
  }
  onAdd(entity) {
    if (this._collider) {
      this.update();
    }
    this.events.on("precollision", (evt) => {
      const precollision = evt;
      entity.events.emit(
        "precollision",
        new PreCollisionEvent(precollision.self, precollision.other, precollision.side, precollision.intersection, precollision.contact)
      );
      if (entity instanceof Actor) {
        entity.onPreCollisionResolve(precollision.self, precollision.other, precollision.side, precollision.contact);
      }
    });
    this.events.on("postcollision", (evt) => {
      const postcollision = evt;
      entity.events.emit(
        "postcollision",
        new PostCollisionEvent(
          postcollision.self,
          postcollision.other,
          postcollision.side,
          postcollision.intersection,
          postcollision.contact
        )
      );
      if (entity instanceof Actor) {
        entity.onPostCollisionResolve(postcollision.self, postcollision.other, postcollision.side, postcollision.contact);
      }
    });
    this.events.on("collisionstart", (evt) => {
      const start = evt;
      entity.events.emit("collisionstart", new CollisionStartEvent(start.self, start.other, start.side, start.contact));
      if (entity instanceof Actor) {
        entity.onCollisionStart(start.self, start.other, start.side, start.contact);
      }
    });
    this.events.on("collisionend", (evt) => {
      const end = evt;
      entity.events.emit("collisionend", new CollisionEndEvent(end.self, end.other, end.side, end.lastContact));
      if (entity instanceof Actor) {
        entity.onCollisionEnd(end.self, end.other, end.side, end.lastContact);
      }
    });
  }
  onRemove() {
    this.events.clear();
    this.$colliderRemoved.notifyAll(this._collider);
  }
  /**
   * Sets up a box geometry based on the current bounds of the associated actor of this physics body.
   *
   * If no width/height are specified the body will attempt to use the associated actor's width/height.
   *
   * By default, the box is center is at (0, 0) which means it is centered around the actors anchor.
   */
  useBoxCollider(width, height, anchor = Vector.Half, center = Vector.Zero) {
    const collider = Colliders.Box(width, height, anchor, center);
    return this.use(collider);
  }
  /**
   * Sets up a {@apilink PolygonCollider | `polygon`} collision geometry based on a list of of points relative
   *  to the anchor of the associated actor
   * of this physics body.
   *
   * Only [convex polygon](https://en.wikipedia.org/wiki/Convex_polygon) definitions are supported.
   *
   * By default, the box is center is at (0, 0) which means it is centered around the actors anchor.
   */
  usePolygonCollider(points, center = Vector.Zero) {
    const poly = Colliders.Polygon(points, center);
    return this.use(poly);
  }
  /**
   * Sets up a {@apilink Circle | `circle collision geometry`} as the only collider with a specified radius in pixels.
   *
   * By default, the box is center is at (0, 0) which means it is centered around the actors anchor.
   */
  useCircleCollider(radius, center = Vector.Zero) {
    const collider = Colliders.Circle(radius, center);
    return this.use(collider);
  }
  /**
   * Sets up an {@apilink Edge | `edge collision geometry`} with a start point and an end point relative to the anchor of the associated actor
   * of this physics body.
   *
   * By default, the box is center is at (0, 0) which means it is centered around the actors anchor.
   */
  useEdgeCollider(begin, end) {
    const collider = Colliders.Edge(begin, end);
    return this.use(collider);
  }
  /**
   * Setups up a {@apilink CompositeCollider} which can define any arbitrary set of excalibur colliders
   * @param colliders
   */
  useCompositeCollider(colliders) {
    return this.use(new CompositeCollider(colliders));
  }
  serialize() {
    const type = this.constructor.name;
    const collider = this._collider;
    const returnData = {
      type,
      colliderType: null,
      colliderData: null
    };
    if (collider instanceof PolygonCollider) {
      returnData.colliderType = "polygon";
      const points = collider.points;
      returnData.colliderData = {
        points: points.map((pt) => ({ x: pt.x, y: pt.y })),
        offset: { x: collider.offset.x, y: collider.offset.y }
      };
    } else if (collider instanceof CircleCollider) {
      returnData.colliderType = "circle";
      returnData.colliderData = {
        radius: collider.radius,
        offset: { x: collider.offset.x, y: collider.offset.y }
      };
    } else if (collider instanceof EdgeCollider) {
      returnData.colliderType = "edge";
      returnData.colliderData = {
        start: { x: collider.begin.x, y: collider.begin.y },
        end: { x: collider.end.x, y: collider.end.y }
      };
    } else if (collider instanceof CompositeCollider) {
      returnData.colliderType = "composite";
      const partsData = [];
      for (const part of collider.getColliders()) {
        const partComponent = new ColliderComponent(part);
        const serializedPart = partComponent.serialize();
        partsData.push(serializedPart.colliderData);
      }
      returnData.colliderData = { parts: partsData };
    }
    return returnData;
  }
  deserialize(data) {
    if (data.colliderType === "polygon") {
      const polyData = data.colliderData;
      const points = polyData.points.map((pt) => new Vector(pt.x, pt.y));
      this.usePolygonCollider(points, Vector.Zero).offset = new Vector(polyData.offset?.x ?? 0, polyData.offset?.y ?? 0);
    } else if (data.colliderType === "circle") {
      const circleData = data.colliderData;
      this.useCircleCollider(circleData.radius, Vector.Zero).offset = new Vector(circleData.offset?.x ?? 0, circleData.offset?.y ?? 0);
    } else if (data.colliderType === "edge") {
      const edgeData = data.colliderData;
      this.useEdgeCollider(new Vector(edgeData.start.x, edgeData.start.y), new Vector(edgeData.end.x, edgeData.end.y));
    } else if (data.colliderType === "composite") {
      const compositeData = data.colliderData;
      const parts = [];
      for (const part of compositeData.parts) {
        const newCollider = this._createColliderFromData(part);
        parts.push(newCollider);
      }
      this.useCompositeCollider(parts);
    }
  }
  _createColliderFromData(data) {
    if (data.width !== void 0 && data.height !== void 0) {
      const boxData = data;
      return Colliders.Box(
        boxData.width,
        boxData.height,
        new Vector(boxData.anchor?.x ?? 0.5, boxData.anchor?.y ?? 0.5),
        new Vector(boxData.offset?.x ?? 0, boxData.offset?.y ?? 0)
      );
    } else if (data.radius !== void 0) {
      const circleData = data;
      return Colliders.Circle(circleData.radius, new Vector(circleData.offset?.x ?? 0, circleData.offset?.y ?? 0));
    } else if (data.points !== void 0) {
      const polyData = data;
      const points = polyData.points.map((pt) => new Vector(pt.x, pt.y));
      return Colliders.Polygon(points, new Vector(polyData.offset?.x ?? 0, polyData.offset?.y ?? 0));
    } else if (data.start !== void 0 && data.end !== void 0) {
      const edgeData = data;
      return Colliders.Edge(new Vector(edgeData.start.x, edgeData.start.y), new Vector(edgeData.end.x, edgeData.end.y));
    } else if (data.parts !== void 0) {
      const compositeData = data;
      const parts = [];
      for (const part of compositeData.parts) {
        const newCollider = this._createColliderFromData(part);
        parts.push(newCollider);
      }
      return new CompositeCollider(parts);
    }
    throw new Error("Unable to deserialize collider from data");
  }
}
export {
  ColliderComponent
};
