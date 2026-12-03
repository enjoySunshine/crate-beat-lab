var Side = /* @__PURE__ */ ((Side2) => {
  Side2["None"] = "None";
  Side2["Top"] = "Top";
  Side2["Bottom"] = "Bottom";
  Side2["Left"] = "Left";
  Side2["Right"] = "Right";
  return Side2;
})(Side || {});
((Side2) => {
  function getOpposite(side) {
    if (side === "Top" /* Top */) {
      return "Bottom" /* Bottom */;
    }
    if (side === "Bottom" /* Bottom */) {
      return "Top" /* Top */;
    }
    if (side === "Left" /* Left */) {
      return "Right" /* Right */;
    }
    if (side === "Right" /* Right */) {
      return "Left" /* Left */;
    }
    return "None" /* None */;
  }
  Side2.getOpposite = getOpposite;
  function fromDirection(direction) {
    if (Math.abs(direction.x) >= Math.abs(direction.y)) {
      if (direction.x <= 0) {
        return "Left" /* Left */;
      }
      return "Right" /* Right */;
    }
    if (direction.y <= 0) {
      return "Top" /* Top */;
    }
    return "Bottom" /* Bottom */;
  }
  Side2.fromDirection = fromDirection;
})(Side || (Side = {}));
export {
  Side
};
