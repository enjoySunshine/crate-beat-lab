var ImageFiltering = /* @__PURE__ */ ((ImageFiltering2) => {
  ImageFiltering2["Pixel"] = "Pixel";
  ImageFiltering2["Blended"] = "Blended";
  return ImageFiltering2;
})(ImageFiltering || {});
function parseImageFiltering(val) {
  switch (val) {
    case "Pixel" /* Pixel */:
      return "Pixel" /* Pixel */;
    case "Blended" /* Blended */:
      return "Blended" /* Blended */;
    default:
      return null;
  }
}
export {
  ImageFiltering,
  parseImageFiltering
};
