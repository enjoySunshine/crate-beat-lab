import { Color } from "../color.js";
function line(ctx, color = Color.Red, x1, y1, x2, y2, thickness = 1, cap = "butt") {
  ctx.save();
  ctx.beginPath();
  ctx.lineWidth = thickness;
  ctx.lineCap = cap;
  ctx.strokeStyle = color.toString();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}
function point(ctx, color = Color.Red, point2) {
  ctx.beginPath();
  ctx.strokeStyle = color.toString();
  ctx.arc(point2.x, point2.y, 5, 0, Math.PI * 2);
  ctx.closePath();
  ctx.stroke();
}
function vector(ctx, color, origin, vector2, scale = 1) {
  const c = color ? color.toString() : "blue";
  const v = vector2.scale(scale);
  ctx.beginPath();
  ctx.strokeStyle = c;
  ctx.moveTo(origin.x, origin.y);
  ctx.lineTo(origin.x + v.x, origin.y + v.y);
  ctx.closePath();
  ctx.stroke();
}
function roundRect(ctx, x, y, width, height, radius = 5, stroke = Color.White, fill = null) {
  let br = { tl: 0, tr: 0, br: 0, bl: 0 };
  if (typeof radius === "number") {
    br = { tl: radius, tr: radius, br: radius, bl: radius };
  } else {
    const defaultRadius = { tl: 0, tr: 0, br: 0, bl: 0 };
    for (const prop in defaultRadius) {
      if (defaultRadius.hasOwnProperty(prop)) {
        const side = prop;
        br[side] = radius[side] || defaultRadius[side];
      }
    }
  }
  ctx.beginPath();
  ctx.moveTo(x + br.tl, y);
  ctx.lineTo(x + width - br.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + br.tr);
  ctx.lineTo(x + width, y + height - br.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - br.br, y + height);
  ctx.lineTo(x + br.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - br.bl);
  ctx.lineTo(x, y + br.tl);
  ctx.quadraticCurveTo(x, y, x + br.tl, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill.toString();
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke.toString();
    ctx.stroke();
  }
}
function circle(ctx, x, y, radius, stroke = Color.White, fill) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill.toString();
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke.toString();
    ctx.stroke();
  }
}
export {
  circle,
  line,
  point,
  roundRect,
  vector
};
