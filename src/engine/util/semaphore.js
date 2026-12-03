import { Future } from "./future.js";
class AsyncWaitQueue {
  constructor() {
    this._queue = [];
  }
  get length() {
    return this._queue.length;
  }
  enqueue() {
    const future = new Future();
    this._queue.push(future);
    return future.promise;
  }
  dequeue(value) {
    const future = this._queue.shift();
    if (future) {
      future.resolve(value);
    }
  }
}
class Semaphore {
  constructor(_count) {
    this._count = _count;
    this._waitQueue = new AsyncWaitQueue();
  }
  get count() {
    return this._count;
  }
  get waiting() {
    return this._waitQueue.length;
  }
  // eslint-disable-next-line require-await
  async enter() {
    if (this._count !== 0) {
      this._count--;
      return Promise.resolve();
    }
    return this._waitQueue.enqueue();
  }
  exit(count = 1) {
    if (count === 0) {
      return;
    }
    while (count !== 0 && this._waitQueue.length !== 0) {
      this._waitQueue.dequeue(null);
      count--;
    }
    this._count += count;
  }
}
export {
  Semaphore
};
