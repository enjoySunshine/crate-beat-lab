class PointerEvent {
  constructor(type, pointerId, button, pointerType, coordinates, nativeEvent) {
    this.type = type;
    this.pointerId = pointerId;
    this.button = button;
    this.pointerType = pointerType;
    this.coordinates = coordinates;
    this.nativeEvent = nativeEvent;
    this.isActive = true;
  }
  cancel() {
    this.isActive = false;
  }
  get pagePos() {
    return this.coordinates.pagePos;
  }
  get screenPos() {
    return this.coordinates.screenPos;
  }
  get worldPos() {
    return this.coordinates.worldPos;
  }
}
export {
  PointerEvent
};
