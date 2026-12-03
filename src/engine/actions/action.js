let _ACTION_ID = 0;
function nextActionId() {
  return _ACTION_ID++;
}
export {
  nextActionId
};
