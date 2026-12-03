import { PolygonCollider } from "./polygon-collider.js";
import { CircleCollider } from "./circle-collider.js";
import { EdgeCollider } from "./edge-collider.js";
import { BoundingBox } from "../bounding-box.js";
import { vec, Vector } from "../../math/vector.js";
import { CompositeCollider } from "./composite-collider.js";
import { Logger } from "../../index.js";
class Colliders {
  /**
   * Creates a box collider, under the hood defines a {@apilink PolygonCollider} collider
   * @param width Width of the box
   * @param height Height of the box
   * @param anchor Anchor of the box (default (.5, .5)) which positions the box relative to the center of the collider's position
   * @param offset Optional offset relative to the collider in local coordinates
   */
  static Box(width, height, anchor = Vector.Half, offset = Vector.Zero) {
    return new PolygonCollider({
      points: new BoundingBox(-width * anchor.x, -height * anchor.y, width - width * anchor.x, height - height * anchor.y).getPoints().slice(),
      offset
    });
  }
  /**
   * Creates a new {@apilink PolygonCollider | `arbitrary polygon`} collider
   *
   * PolygonColliders are useful for creating convex polygon shapes
   * @param points Points specified in counter clockwise
   * @param offset Optional offset relative to the collider in local coordinates
   */
  static Polygon(points, offset = Vector.Zero, suppressConvexWarning = false) {
    return new PolygonCollider({
      points,
      offset,
      suppressConvexWarning
    });
  }
  /**
   * Creates a new {@apilink CircleCollider | `circle`} collider
   *
   * Circle colliders are useful for balls, or to make collisions more forgiving on sharp edges
   * @param radius Radius of the circle collider
   * @param offset Optional offset relative to the collider in local coordinates
   */
  static Circle(radius, offset = Vector.Zero) {
    return new CircleCollider({
      radius,
      offset
    });
  }
  /**
   * Creates a new {@apilink EdgeCollider | `edge`} collider
   *
   * Edge colliders are useful for  floors, walls, and other barriers
   * @param begin Beginning of the edge in local coordinates to the collider
   * @param end Ending of the edge in local coordinates to the collider
   */
  static Edge(begin, end) {
    return new EdgeCollider({
      begin,
      end
    });
  }
  /**
   * Creates a new capsule shaped {@apilink CompositeCollider} using 2 circles and a box
   *
   * Capsule colliders are useful for platformers with incline or jagged floors to have a smooth
   * player experience.
   * @param width
   * @param height
   * @param offset Optional offset
   */
  static Capsule(width, height, offset = Vector.Zero) {
    const logger = Logger.getInstance();
    if (width === height) {
      logger.warn("A capsule collider with equal width and height is a circle, consider using a ex.Colliders.Circle or ex.CircleCollider");
    }
    const vertical = height >= width;
    if (vertical) {
      const capsule = new CompositeCollider([
        Colliders.Circle(width / 2, vec(0, -height / 2 + width / 2).add(offset)),
        Colliders.Box(width, height - width, Vector.Half, offset),
        Colliders.Circle(width / 2, vec(0, height / 2 - width / 2).add(offset))
      ]);
      capsule.compositeStrategy = "together";
      return capsule;
    } else {
      const capsule = new CompositeCollider([
        Colliders.Circle(height / 2, vec(-width / 2 + height / 2, 0).add(offset)),
        Colliders.Box(width - height, height, Vector.Half, offset),
        Colliders.Circle(height / 2, vec(width / 2 - height / 2, 0).add(offset))
      ]);
      capsule.compositeStrategy = "together";
      return capsule;
    }
  }
}
export {
  Colliders
};
