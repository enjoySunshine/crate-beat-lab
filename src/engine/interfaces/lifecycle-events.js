function has_initialize(a) {
  return !!a._initialize;
}
function has_add(a) {
  return !!a.onAdd;
}
function has_remove(a) {
  return !!a.onRemove;
}
function hasOnInitialize(a) {
  return !!a.onInitialize;
}
function has_preupdate(a) {
  return !!a._preupdate;
}
function hasOnPreUpdate(a) {
  return !!a.onPreUpdate;
}
function has_postupdate(a) {
  return !!a._postupdate;
}
function hasOnPostUpdate(a) {
  return !!a.onPostUpdate;
}
function hasOnAdd(a) {
  return !!a.onAdd;
}
function hasOnRemove(a) {
  return !!a.onRemove;
}
function hasPreDraw(a) {
  return !!a.onPreDraw;
}
function hasPostDraw(a) {
  return !!a.onPostDraw;
}
export {
  hasOnAdd,
  hasOnInitialize,
  hasOnPostUpdate,
  hasOnPreUpdate,
  hasOnRemove,
  hasPostDraw,
  hasPreDraw,
  has_add,
  has_initialize,
  has_postupdate,
  has_preupdate,
  has_remove
};
