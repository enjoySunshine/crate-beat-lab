import { Transform } from "../math/transform.js";
function blendTransform(oldTx, newTx, blend, target) {
  if (oldTx.parent !== newTx.parent) {
    const oldTxWithNewParent = oldTx.clone();
    const oldGlobalPos = oldTx.globalPos.clone();
    const oldGlobalScale = oldTx.globalScale.clone();
    const oldGlobalRotation = oldTx.globalRotation;
    oldTxWithNewParent.parent = newTx.parent;
    oldTxWithNewParent.globalPos = oldGlobalPos;
    oldTxWithNewParent.globalScale = oldGlobalScale;
    oldTxWithNewParent.globalRotation = oldGlobalRotation;
    oldTx = oldTxWithNewParent;
  }
  let interpolatedPos = newTx.pos;
  let interpolatedScale = newTx.scale;
  let interpolatedRotation = newTx.rotation;
  interpolatedPos = newTx.pos.scale(blend).add(oldTx.pos.scale(1 - blend));
  interpolatedScale = newTx.scale.scale(blend).add(oldTx.scale.scale(1 - blend));
  const cosine = (1 - blend) * Math.cos(oldTx.rotation) + blend * Math.cos(newTx.rotation);
  const sine = (1 - blend) * Math.sin(oldTx.rotation) + blend * Math.sin(newTx.rotation);
  interpolatedRotation = Math.atan2(sine, cosine);
  const tx = target ?? new Transform();
  tx.setTransform(interpolatedPos, interpolatedRotation, interpolatedScale);
  return tx;
}
function blendGlobalTransform(oldTx, newTx, blend, target) {
  let interpolatedPos = newTx.globalPos;
  let interpolatedScale = newTx.globalScale;
  let interpolatedRotation = newTx.globalRotation;
  interpolatedPos = newTx.globalPos.scale(blend).add(oldTx.globalPos.scale(1 - blend));
  interpolatedScale = newTx.globalScale.scale(blend).add(oldTx.globalScale.scale(1 - blend));
  const cosine = (1 - blend) * Math.cos(oldTx.globalRotation) + blend * Math.cos(newTx.globalRotation);
  const sine = (1 - blend) * Math.sin(oldTx.globalRotation) + blend * Math.sin(newTx.globalRotation);
  interpolatedRotation = Math.atan2(sine, cosine);
  const tx = target ?? new Transform();
  tx.setTransform(interpolatedPos, interpolatedRotation, interpolatedScale);
  return tx;
}
export {
  blendGlobalTransform,
  blendTransform
};
