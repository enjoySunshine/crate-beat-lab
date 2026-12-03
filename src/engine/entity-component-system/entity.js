import { Component, isComponentCtor } from "./component.js";
import { Observable } from "../util/observable.js";
import { InitializeEvent, PreUpdateEvent, PostUpdateEvent, AddEvent, RemoveEvent } from "../events.js";
import { KillEvent } from "../events.js";
import { EventEmitter } from "../event-emitter.js";
import { removeItemFromArray } from "../util/util.js";
const EntityEvents = {
  Add: "add",
  Remove: "remove",
  Initialize: "initialize",
  PreUpdate: "preupdate",
  PostUpdate: "postupdate",
  Kill: "kill"
};
class Entity {
  constructor(componentsOrOptions, name) {
    /**
     * The unique identifier for the entity
     */
    this.id = Entity._ID++;
    this.name = `Entity#${this.id}`;
    /**
     * Listen to or emit events for an entity
     */
    this.events = new EventEmitter();
    this._tags = /* @__PURE__ */ new Set();
    this.componentAdded$ = new Observable();
    this.componentRemoved$ = new Observable();
    this.tagAdded$ = new Observable();
    this.tagRemoved$ = new Observable();
    /**
     * Current components on the entity
     *
     * **Do not modify**
     *
     * Use addComponent/removeComponent otherwise the ECS will not be notified of changes.
     */
    this.components = /* @__PURE__ */ new Map();
    this.componentValues = [];
    this._componentsToRemove = [];
    /**
     * The current scene that the entity is in, if any
     */
    this.scene = null;
    /**
     * Whether this entity is active, if set to false it will be reclaimed
     */
    this.isActive = true;
    this._parent = null;
    this.childrenAdded$ = new Observable();
    this.childrenRemoved$ = new Observable();
    this._children = [];
    this._isInitialized = false;
    this._isAdded = false;
    let componentsToAdd;
    let nameToAdd;
    if (Array.isArray(componentsOrOptions)) {
      componentsToAdd = componentsOrOptions;
      nameToAdd = name;
    } else if (componentsOrOptions && typeof componentsOrOptions === "object") {
      const { components, name: name2 } = componentsOrOptions;
      componentsToAdd = components ?? [];
      nameToAdd = name2;
    }
    if (nameToAdd) {
      this.name = nameToAdd;
    }
    if (componentsToAdd) {
      for (const component of componentsToAdd) {
        this.addComponent(component);
      }
    }
  }
  static {
    this._ID = 0;
  }
  /**
   * Kill the entity, means it will no longer be updated. Kills are deferred to the end of the update.
   * If parented it will be removed from the parent when killed.
   */
  kill() {
    if (this.isActive) {
      this.isActive = false;
      this.unparent();
    }
    this.emit("kill", new KillEvent(this));
  }
  get isKilled() {
    return !this.isActive;
  }
  /**
   * Specifically get the tags on the entity
   */
  get tags() {
    return this._tags;
  }
  /**
   * Check if a tag exists on the entity
   * @param tag name to check for
   */
  hasTag(tag) {
    return this._tags.has(tag);
  }
  /**
   * Adds a tag to an entity
   * @param tag
   */
  addTag(tag) {
    this._tags.add(tag);
    this.tagAdded$.notifyAll(tag);
    return this;
  }
  /**
   * Removes a tag on the entity
   *
   * Removals are deferred until the end of update
   * @param tag
   */
  removeTag(tag) {
    this._tags.delete(tag);
    this.tagRemoved$.notifyAll(tag);
    return this;
  }
  /**
   * The types of the components on the Entity
   */
  get types() {
    return Array.from(this.components.keys());
  }
  /**
   * Returns all component instances on entity
   */
  getComponents() {
    return Array.from(this.components.values());
  }
  /**
   * Verifies that an entity has all the required types
   * @param requiredTypes
   */
  hasAll(requiredTypes) {
    for (let i = 0; i < requiredTypes.length; i++) {
      if (!this.components.has(requiredTypes[i])) {
        return false;
      }
    }
    return true;
  }
  /**
   * Verifies that an entity has all the required tags
   * @param requiredTags
   */
  hasAllTags(requiredTags) {
    for (let i = 0; i < requiredTags.length; i++) {
      if (!this.tags.has(requiredTags[i])) {
        return false;
      }
    }
    return true;
  }
  get(type) {
    return this.components.get(type);
  }
  get parent() {
    return this._parent;
  }
  /**
   * Get the direct children of this entity
   */
  get children() {
    return this._children;
  }
  /**
   * Unparents this entity, if there is a parent. Otherwise it does nothing.
   */
  unparent() {
    if (this._parent) {
      this._parent.removeChild(this);
      this._parent = null;
    }
  }
  /**
   * Check if a child entity exists on the parent entity
   * @param child entity to check for
   * @param recursive whether to check recursively
   */
  hasChild(child, recursive = false) {
    if (!recursive) {
      return child.parent === this;
    }
    for (const c of this.children) {
      if (c === child) {
        return true;
      }
      if (recursive && c.hasChild(child, true)) {
        return true;
      }
    }
    return false;
  }
  /**
   * Adds an entity to be a child of this entity
   * @param entity
   */
  addChild(entity) {
    if (entity.parent === null) {
      if (this.getAncestors().includes(entity)) {
        throw new Error("Cycle detected, cannot add entity");
      }
      this._children.push(entity);
      entity._parent = this;
      this.childrenAdded$.notifyAll(entity);
    } else {
      throw new Error("Entity already has a parent, cannot add without unparenting");
    }
    return this;
  }
  /**
   * Remove an entity from children if it exists
   * @param entity
   */
  removeChild(entity) {
    if (entity.parent === this) {
      removeItemFromArray(entity, this._children);
      entity._parent = null;
      this.childrenRemoved$.notifyAll(entity);
    }
    return this;
  }
  /**
   * Removes all children from this entity
   */
  removeAllChildren() {
    for (let i = this.children.length - 1; i >= 0; i--) {
      this.removeChild(this.children[i]);
    }
    return this;
  }
  /**
   * Returns a list of parent entities starting with the topmost parent. Includes the current entity.
   */
  getAncestors() {
    const result = [this];
    let current = this.parent;
    while (current) {
      result.push(current);
      current = current.parent;
    }
    return result.reverse();
  }
  /**
   * Returns a list of all the entities that descend from this entity. Includes the current entity.
   */
  getDescendants() {
    let result = [this];
    let queue = [this];
    while (queue.length > 0) {
      const curr = queue.pop();
      if (curr) {
        queue = queue.concat(curr.children);
        result = result.concat(curr.children);
      }
    }
    return result;
  }
  /**
   * Creates a deep copy of the entity and a copy of all its components
   */
  clone() {
    const newEntity = new Entity();
    newEntity.name = this.name;
    for (const tag of this._tags) {
      newEntity.addTag(tag);
    }
    for (const c of this.types) {
      const componentInstance = this.get(c);
      if (componentInstance) {
        newEntity.addComponent(componentInstance.clone());
      }
    }
    for (const child of this.children) {
      newEntity.addChild(child.clone());
    }
    return newEntity;
  }
  /**
   * Adds a copy of all the components from another template entity as a "prefab"
   * @param templateEntity Entity to use as a template
   * @param force Force component replacement if it already exists on the target entity
   */
  addTemplate(templateEntity, force = false) {
    for (const c of templateEntity.getComponents()) {
      this.addComponent(c.clone(), force);
    }
    for (const child of templateEntity.children) {
      this.addChild(child.clone().addTemplate(child));
    }
    return this;
  }
  _getClassHierarchyRoot(componentType) {
    let current = componentType;
    let parent = Object.getPrototypeOf(current.prototype)?.constructor;
    while (parent && parent !== Object && parent !== Component) {
      current = parent;
      parent = Object.getPrototypeOf(current.prototype)?.constructor;
    }
    return current;
  }
  /**
   * Adds a component to the entity
   * @param component Component or Entity to add copy of components from
   * @param force Optionally overwrite any existing components of the same type
   */
  addComponent(component, force = false) {
    if (this.has(component.constructor)) {
      if (force) {
        this.removeComponent(component.constructor, true);
      } else {
        return this;
      }
    }
    if (component.dependencies && component.dependencies.length) {
      for (const ctor of component.dependencies) {
        this.addComponent(new ctor());
      }
    }
    component.owner = this;
    const rootComponent = this._getClassHierarchyRoot(component.constructor);
    this.components.set(rootComponent, component);
    this.components.set(component.constructor, component);
    this.componentValues.push(component);
    if (component.onAdd) {
      component.onAdd(this);
    }
    this.componentAdded$.notifyAll(component);
    return this;
  }
  /**
   * Removes a component from the entity, by default removals are deferred to the end of entity update to avoid consistency issues
   *
   * Components can be force removed with the `force` flag, the removal is not deferred and happens immediately
   * @param typeOrInstance
   * @param force
   */
  removeComponent(typeOrInstance, force = false) {
    let type;
    if (isComponentCtor(typeOrInstance)) {
      type = typeOrInstance;
    } else {
      type = typeOrInstance.constructor;
    }
    if (force) {
      const componentToRemove = this.components.get(type);
      if (componentToRemove) {
        this.componentRemoved$.notifyAll(componentToRemove);
        componentToRemove.owner = null;
        if (componentToRemove.onRemove) {
          componentToRemove.onRemove(this);
        }
        const componentIndex = this.componentValues.indexOf(componentToRemove);
        if (componentIndex > -1) {
          this.componentValues.splice(componentIndex, 1);
        }
      }
      const rootComponent = this._getClassHierarchyRoot(type);
      this.components.delete(rootComponent);
      this.components.delete(type);
    } else {
      this._componentsToRemove.push(type);
    }
    return this;
  }
  clearComponents() {
    const components = this.types;
    for (const c of components) {
      this.removeComponent(c);
    }
  }
  /**
   * @hidden
   * @internal
   */
  processComponentRemoval() {
    for (const type of this._componentsToRemove) {
      this.removeComponent(type, true);
    }
    this._componentsToRemove.length = 0;
  }
  /**
   * Check if a component type exists
   * @param type
   */
  has(type) {
    return this.components.has(type);
  }
  /**
   * Gets whether the actor is Initialized
   */
  get isInitialized() {
    return this._isInitialized;
  }
  get isAdded() {
    return this._isAdded;
  }
  /**
   * Initializes this entity, meant to be called by the Scene before first update not by users of Excalibur.
   *
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   * @internal
   */
  _initialize(engine) {
    if (!this.isInitialized) {
      this.onInitialize(engine);
      this.events.emit("initialize", new InitializeEvent(engine, this));
      this._isInitialized = true;
    }
  }
  /**
   * Adds this Actor, meant to be called by the Scene when Actor is added.
   *
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   * @internal
   */
  _add(engine) {
    if (!this.isAdded && this.isActive) {
      this.onAdd(engine);
      this.events.emit("add", new AddEvent(engine, this));
      this._isAdded = true;
    }
  }
  /**
   * Removes Actor, meant to be called by the Scene when Actor is removed.
   *
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   * @internal
   */
  _remove(engine) {
    if (this.isAdded && !this.isActive) {
      this.onRemove(engine);
      this.events.emit("remove", new RemoveEvent(engine, this));
      this._isAdded = false;
    }
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPreUpdate} lifecycle event
   * @internal
   */
  _preupdate(engine, elapsed) {
    this.events.emit("preupdate", new PreUpdateEvent(engine, elapsed, this));
    this.onPreUpdate(engine, elapsed);
  }
  /**
   * It is not recommended that internal excalibur methods be overridden, do so at your own risk.
   *
   * Internal _preupdate handler for {@apilink onPostUpdate} lifecycle event
   * @internal
   */
  _postupdate(engine, elapsed) {
    this.events.emit("postupdate", new PostUpdateEvent(engine, elapsed, this));
    this.onPostUpdate(engine, elapsed);
  }
  /**
   * `onInitialize` is called before the first update of the entity. This method is meant to be
   * overridden.
   *
   * Synonymous with the event handler `.on('initialize', (evt) => {...})`
   */
  onInitialize(engine) {
  }
  /**
   * `onAdd` is called when Actor is added to scene. This method is meant to be
   * overridden.
   *
   * Synonymous with the event handler `.on('add', (evt) => {...})`
   */
  onAdd(engine) {
  }
  /**
   * `onRemove` is called when Actor is removed from a scene. This method is meant to be
   * overridden.
   *
   * Synonymous with the event handler `.on('remove', (evt) => {...})`
   */
  onRemove(engine) {
  }
  /**
   * Safe to override onPreUpdate lifecycle event handler. Synonymous with `.on('preupdate', (evt) =>{...})`
   *
   * `onPreUpdate` is called directly before an entity is updated.
   */
  onPreUpdate(engine, elapsed) {
  }
  /**
   * Safe to override onPostUpdate lifecycle event handler. Synonymous with `.on('postupdate', (evt) =>{...})`
   *
   * `onPostUpdate` is called directly after an entity is updated.
   */
  onPostUpdate(engine, elapsed) {
  }
  /**
   *
   * Entity update lifecycle, called internally
   * @internal
   * @param engine
   * @param elapsed The elapsed time in milliseconds since the last frame
   */
  update(engine, elapsed) {
    this._initialize(engine);
    this._add(engine);
    this._preupdate(engine, elapsed);
    for (const child of this.children) {
      child.update(engine, elapsed);
    }
    this._postupdate(engine, elapsed);
    this._remove(engine);
  }
  emit(eventName, event) {
    this.events.emit(eventName, event);
  }
  on(eventName, handler) {
    return this.events.on(eventName, handler);
  }
  once(eventName, handler) {
    return this.events.once(eventName, handler);
  }
  off(eventName, handler) {
    if (handler) {
      this.events.off(eventName, handler);
    } else {
      this.events.off(eventName);
    }
  }
}
export {
  Entity,
  EntityEvents
};
