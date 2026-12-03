import { Color } from "../color.js";
class Debug {
  static {
    this._drawCalls = [];
  }
  static {
    this.z = Infinity;
  }
  static {
    this.config = {
      // add some defaults
      settings: {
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
      }
    };
  }
  static registerDebugConfig(config) {
    Debug.config = config;
  }
  static draw(debugDrawCall) {
    this._drawCalls.push(debugDrawCall);
  }
  static drawPoint(point, options) {
    Debug.draw((ctx) => {
      ctx.debug.drawPoint(point, options);
    });
  }
  static drawLine(start, end, options) {
    Debug.draw((ctx) => {
      ctx.debug.drawLine(start, end, options);
    });
  }
  static drawLines(points, options) {
    if (points.length > 1) {
      Debug.draw((ctx) => {
        for (let i = 0; i < points.length - 1; i++) {
          ctx.debug.drawLine(points[i], points[i + 1], options);
        }
      });
    }
  }
  static drawText(text, pos) {
    Debug.draw((ctx) => {
      ctx.debug.drawText(text, pos);
    });
  }
  static drawPolygon(points, options) {
    if (points.length > 1) {
      Debug.draw((ctx) => {
        const firstPoint = points[0];
        const polygon = [...points, firstPoint];
        for (let i = 0; i < polygon.length - 1; i++) {
          ctx.debug.drawLine(polygon[i], polygon[i + 1], options);
        }
      });
    }
  }
  static drawCircle(center, radius, options) {
    const { color, strokeColor, width } = {
      color: Color.Black,
      strokeColor: void 0,
      width: void 0,
      ...options
    };
    Debug.draw((ctx) => {
      ctx.debug.drawCircle(center, radius, color, strokeColor, width);
    });
  }
  static drawBounds(boundingBox, options) {
    Debug.draw((ctx) => {
      ctx.debug.drawRect(boundingBox.left, boundingBox.top, boundingBox.width, boundingBox.height, options);
    });
  }
  static drawRay(ray, options) {
    const { distance, color } = {
      color: Color.Blue,
      distance: 10,
      ...options
    };
    Debug.draw((ctx) => {
      ctx.z = Debug.config.settings.z.ray;
      const start = ray.pos;
      const end = ray.pos.add(ray.dir.scale(distance));
      ctx.debug.drawLine(start, end, { color });
    });
  }
  static flush(ctx) {
    ctx.save();
    ctx.z = Debug.z;
    for (const drawCall of Debug._drawCalls) {
      drawCall(ctx);
    }
    ctx.restore();
    Debug.clear();
  }
  static clear() {
    Debug._drawCalls.length = 0;
  }
}
export {
  Debug
};
