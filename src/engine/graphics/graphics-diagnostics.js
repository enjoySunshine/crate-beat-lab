class GraphicsDiagnostics {
  static {
    this.DrawCallCount = 0;
  }
  static {
    this.DrawnImagesCount = 0;
  }
  static {
    this.RendererSwaps = 0;
  }
  static clear() {
    GraphicsDiagnostics.DrawCallCount = 0;
    GraphicsDiagnostics.DrawnImagesCount = 0;
    GraphicsDiagnostics.RendererSwaps = 0;
  }
}
export {
  GraphicsDiagnostics
};
