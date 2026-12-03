function isComponentCtor(value) {
  return !!value && !!value.prototype && !!value.prototype.constructor;
}
function hasClone(x) {
  return !!x?.clone;
}
function serializeNumber(value) {
  if (Number.isFinite(value)) {
    return value;
  }
  if (Number.isNaN(value)) {
    return "NaN";
  }
  return value > 0 ? "Infinity" : "-Infinity";
}
function hydrateNumber(data) {
  switch (data) {
    case "Infinity":
      return Infinity;
    case "-Infinity":
      return -Infinity;
    case "NaN":
      return NaN;
    default:
      return data;
  }
}
class Component {
  constructor() {
    /**
     * Current owning {@apilink Entity}, if any, of this component. Null if not added to any {@apilink Entity}
     */
    this.owner = null;
  }
  /**
   * Clones any properties on this component, if that property value has a `clone()` method it will be called
   */
  clone() {
    const newComponent = new this.constructor();
    for (const prop in this) {
      if (this.hasOwnProperty(prop)) {
        const val = this[prop];
        if (hasClone(val) && prop !== "owner" && prop !== "clone") {
          newComponent[prop] = val.clone();
        } else {
          newComponent[prop] = val;
        }
      }
    }
    return newComponent;
  }
  /*
   * Serialization, Deserialization, and toJSONhandled
   */
  toJSON(pretty = false) {
    return JSON.stringify(this.serialize(), null, pretty ? 2 : 0);
  }
  serialize() {
    const data = {
      type: this.constructor.name
    };
    for (const prop in this) {
      if (!this.hasOwnProperty(prop)) {
        continue;
      }
      if (prop === "owner" || prop === "dependencies" || prop.startsWith("_") || typeof this[prop] === "function" || !this._isSerializable(this[prop])) {
        continue;
      }
      data[prop] = this._serializeValue(this[prop]);
    }
    return data;
  }
  deserialize(data) {
    for (const key in data) {
      if (key === "type" || key === "owner" || key === "dependencies") {
        continue;
      }
      if (this.hasOwnProperty(key)) {
        this[key] = this._deserializeValue(data[key], this[key]);
      }
    }
  }
  _serializeValue(value) {
    if (value === null || value === void 0) {
      return value;
    }
    if (typeof value === "number") {
      return serializeNumber(value);
    }
    if (value && typeof value === "object" && "x" in value && "y" in value && typeof value.x === "number" && typeof value.y === "number") {
      return {
        x: serializeNumber(value.x),
        y: serializeNumber(value.y)
      };
    }
    if (Array.isArray(value)) {
      return value.map((v) => this._serializeValue(v));
    }
    if (value && typeof value === "object" && value.constructor === Object) {
      const obj = {};
      for (const k in value) {
        if (value.hasOwnProperty(k)) {
          obj[k] = this._serializeValue(value[k]);
        }
      }
      return obj;
    }
    if (typeof value === "string" || typeof value === "boolean") {
      return value;
    }
    return null;
  }
  _deserializeValue(data, existingValue) {
    if (data === null || data === void 0) {
      return data;
    }
    if (typeof existingValue === "number") {
      return hydrateNumber(data);
    }
    if (existingValue && typeof existingValue === "object" && "x" in existingValue && "y" in existingValue && data && typeof data === "object" && "x" in data && "y" in data) {
      existingValue.x = hydrateNumber(data.x);
      existingValue.y = hydrateNumber(data.y);
      return existingValue;
    }
    return data;
  }
  _isSerializable(value) {
    if (value === null || value === void 0) {
      return true;
    }
    const type = typeof value;
    if (type === "string" || type === "number" || type === "boolean") {
      return true;
    }
    if (type === "object" && value.subscribe) {
      return false;
    }
    if (type === "function") {
      return false;
    }
    return true;
  }
}
export {
  Component,
  isComponentCtor
};
