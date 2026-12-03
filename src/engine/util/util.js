import { Vector, vec } from "../math/vector.js";
import { Future } from "./future.js";
function getMinIndex(array) {
  if (array.length === 0) {
    throw new Error("Cannot find minIndex of array.length == 0");
  }
  let min = array[0];
  let minIndex = 0;
  for (let i = 1; i < array.length; i++) {
    if (array[i] < min) {
      min = array[i];
      minIndex = i;
    }
  }
  return minIndex;
}
function getPosition(el) {
  if (el && el.getBoundingClientRect) {
    const rect = el.getBoundingClientRect();
    return vec(rect.x + window.scrollX, rect.y + window.scrollY);
  }
  return Vector.Zero;
}
function removeItemFromArray(item, array) {
  let index = -1;
  if ((index = array.indexOf(item)) > -1) {
    array.splice(index, 1);
    return true;
  }
  return false;
}
function contains(array, obj) {
  for (let i = 0; i < array.length; i++) {
    if (array[i] === obj) {
      return true;
    }
  }
  return false;
}
function fail(message) {
  throw new Error(message);
}
function delay(milliseconds, clock) {
  const future = new Future();
  const schedule = clock?.schedule.bind(clock) ?? setTimeout;
  schedule(() => {
    future.resolve();
  }, milliseconds);
  return future.promise;
}
function omit(object, keys) {
  const newObj = {};
  for (const key in object) {
    if (!keys.includes(key)) {
      newObj[key] = object[key];
    }
  }
  return newObj;
}
function isObject(item) {
  return item && typeof item === "object" && !Array.isArray(item);
}
function mergeDeep(target, ...sources) {
  if (!sources.length) {
    return target;
  }
  const source = sources.shift();
  if (isObject(target) && isObject(source)) {
    for (const key in source) {
      if (isObject(source[key])) {
        if (!target[key]) {
          Object.assign(target, { [key]: {} });
        }
        mergeDeep(target[key], source[key]);
      } else {
        Object.assign(target, { [key]: source[key] });
      }
    }
  }
  return mergeDeep(target, ...sources);
}
export {
  contains,
  delay,
  fail,
  getMinIndex,
  getPosition,
  isObject,
  mergeDeep,
  omit,
  removeItemFromArray
};
