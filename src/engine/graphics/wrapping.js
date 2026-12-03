var ImageWrapping = /* @__PURE__ */ ((ImageWrapping2) => {
  ImageWrapping2["Clamp"] = "Clamp";
  ImageWrapping2["Repeat"] = "Repeat";
  ImageWrapping2["Mirror"] = "Mirror";
  return ImageWrapping2;
})(ImageWrapping || {});
function parseImageWrapping(val) {
  switch (val) {
    case "Clamp" /* Clamp */:
      return "Clamp" /* Clamp */;
    case "Repeat" /* Repeat */:
      return "Repeat" /* Repeat */;
    case "Mirror" /* Mirror */:
      return "Mirror" /* Mirror */;
    default:
      return "Clamp" /* Clamp */;
  }
}
export {
  ImageWrapping,
  parseImageWrapping
};
