class Future {
  constructor() {
    this._isComplete = false;
    this.promise = new Promise((resolve, reject) => {
      this._resolver = resolve;
      this._rejecter = reject;
    });
  }
  get isComplete() {
    return this._isComplete;
  }
  resolve(value) {
    if (this._isComplete) {
      return;
    }
    this._isComplete = true;
    this._resolver(value);
  }
  reject(error) {
    if (this._isComplete) {
      return;
    }
    this._isComplete = true;
    this._rejecter(error);
  }
}
export {
  Future
};
