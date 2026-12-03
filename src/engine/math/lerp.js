import { RotationType } from "./rotation-type.js";
import { TwoPI } from "./util.js";
function lerp(a, b, time) {
  return (1 - time) * a + b * time;
}
function lerpAngle(startAngle, endAngle, rotationType, time) {
  const shortestPathIsPositive = (startAngle - endAngle + TwoPI) % TwoPI >= Math.PI;
  const distance1 = Math.abs(endAngle - startAngle);
  const distance2 = TwoPI - distance1;
  let shortDistance = 0;
  let longDistance = 0;
  if (distance1 > distance2) {
    shortDistance = distance2;
    longDistance = distance1;
  } else {
    shortDistance = distance1;
    longDistance = distance2;
  }
  let distance = 0;
  let direction = 1;
  switch (rotationType) {
    case RotationType.ShortestPath:
      distance = shortDistance;
      direction = shortestPathIsPositive ? 1 : -1;
      break;
    case RotationType.LongestPath:
      distance = longDistance;
      direction = shortestPathIsPositive ? -1 : 1;
      break;
    case RotationType.Clockwise:
      direction = 1;
      distance = shortestPathIsPositive ? shortDistance : longDistance;
      break;
    case RotationType.CounterClockwise:
      direction = -1;
      distance = shortestPathIsPositive ? longDistance : shortDistance;
      break;
  }
  return startAngle + direction * (distance * time);
}
function lerpVector(a, b, time) {
  return a.scale(1 - time).add(b.scale(time));
}
function inverseLerp(a, b, value) {
  return (value - a) / (b - a);
}
function inverseLerpVector(a, b, value) {
  const numerator = value.sub(a);
  const denominator = b.sub(a);
  if (denominator.x === 0) {
    return numerator.y / denominator.y;
  }
  if (denominator.y === 0) {
    return numerator.x / denominator.x;
  }
  const x = numerator.x / denominator.x;
  const y = numerator.y / denominator.y;
  return Math.min(x, y);
}
function remap(minSource, maxSource, minDestination, maxDestination, value) {
  const time = inverseLerp(minSource, maxSource, value);
  return lerp(minDestination, maxDestination, time);
}
function remapVector(minSource, maxSource, minDestination, maxDestination, value) {
  const time = inverseLerpVector(minSource, maxSource, value);
  return lerpVector(minDestination, maxDestination, time);
}
export {
  inverseLerp,
  inverseLerpVector,
  lerp,
  lerpAngle,
  lerpVector,
  remap,
  remapVector
};
