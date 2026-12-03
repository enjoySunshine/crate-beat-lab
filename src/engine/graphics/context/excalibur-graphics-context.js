import { ImageFiltering } from "../filtering.js";
const DefaultAntialiasOptions = {
  pixelArtSampler: false,
  nativeContextAntialiasing: false,
  multiSampleAntialiasing: true,
  filtering: ImageFiltering.Blended,
  canvasImageRendering: "auto"
};
const DefaultPixelArtOptions = {
  pixelArtSampler: true,
  nativeContextAntialiasing: false,
  multiSampleAntialiasing: true,
  filtering: ImageFiltering.Blended,
  canvasImageRendering: "auto"
};
export {
  DefaultAntialiasOptions,
  DefaultPixelArtOptions
};
