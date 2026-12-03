function assert(message, expression) {
  if (true) {
    if (!expression()) {
      throw new Error(message);
    }
  }
}
export {
  assert
};
