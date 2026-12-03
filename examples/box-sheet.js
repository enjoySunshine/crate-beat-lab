import { BoundingBox } from '../src/engine/collision/bounding-box.js';

function box(left, top, right, bottom) {
  return new BoundingBox(left, top, right, bottom);
}

function line(name, a, b, vx, vy) {
  if (typeof a.sweepHit !== 'function') return name + ' sweep missing';
  const hit = a.sweepHit(b, vx, vy);
  return name + ' ' + (hit === null || hit === undefined ? 'miss' : String(hit));
}

const rows = [
  ['lap', box(0, 0, 4, 2), box(3, 1, 7, 3), 4, 1],
  ['lane', box(0, 0, 2, 2), box(6, 0, 9, 2), 8, 0],
  ['late', box(0, 0, 2, 2), box(4, 5, 8, 9), 10, 5],
  ['skim', box(0, 0, 2, 2), box(4, 8, 6, 10), 10, 5],
];

for (const [name, a, b, vx, vy] of rows) {
  console.log(line(name, a, b, vx, vy));
}
