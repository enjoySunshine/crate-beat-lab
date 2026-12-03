import { Random } from "./random.js";
const TwoPI = Math.PI * 2;
function frac(x) {
  if (x >= 0) {
    return x - Math.floor(x);
  } else {
    return x - Math.ceil(x);
  }
}
function sign(val) {
  if (val === 0) {
    return 0;
  }
  return val < 0 ? -1 : 1;
}
function clamp(val, min, max) {
  return Math.min(Math.max(min, val), max);
}
function approximatelyEqual(val1, val2, tolerance) {
  return Math.abs(val1 - val2) < tolerance;
}
function canonicalizeAngle(angle) {
  const TWO_PI = 2 * Math.PI;
  return (angle % TWO_PI + TWO_PI) % TWO_PI;
}
function angleDifference(angle1, angle2) {
  const TWO_PI = 2 * Math.PI;
  const diff = Math.abs(angle1 - angle2);
  return Math.min(diff, TWO_PI - diff);
}
function toDegrees(radians) {
  return 180 / Math.PI * radians;
}
function toRadians(degrees) {
  return degrees / 180 * Math.PI;
}
const range = (from, to) => Array.from(new Array(to - from + 1), (_x, i) => i + from);
function randomInRange(min, max, random = new Random()) {
  return random ? random.floating(min, max) : min + Math.random() * (max - min);
}
function randomIntInRange(min, max, random = new Random()) {
  return random ? random.integer(min, max) : Math.round(randomInRange(min, max));
}
export {
  TwoPI,
  angleDifference,
  approximatelyEqual,
  canonicalizeAngle,
  clamp,
  frac,
  randomInRange,
  randomIntInRange,
  range,
  sign,
  toDegrees,
  toRadians
};
