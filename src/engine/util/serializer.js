import { Entity } from "../entity-component-system/entity.js";
import { Actor } from "../actor.js";
import { MotionComponent, TransformComponent } from "../entity-component-system/index.js";
import { PointerComponent } from "../input/pointer-component.js";
import { GraphicsComponent } from "../graphics/graphics-component.js";
import { ActionsComponent } from "../actions/actions-component.js";
import { BodyComponent } from "../collision/body-component.js";
import { ColliderComponent } from "../collision/collider-component.js";
import { PauseComponent } from "../entity-component-system/components/pause-component.js";
import { Logger } from "./log.js";
class Serializer {
  static {
    // ============================================================================
    // Private Members
    // ============================================================================
    this._LOGGER = Logger.getInstance();
  }
  static {
    // Component type registry
    this._COMPONENTREGISTRY = /* @__PURE__ */ new Map();
  }
  static {
    // Graphics registry for reference-based serialization
    this._GRAPHICSREGISTRY = /* @__PURE__ */ new Map();
  }
  static {
    // Actor class registry for custom actor types
    this._ACTORREGISTRY = /* @__PURE__ */ new Map();
  }
  static {
    // Custom serializers for complex types
    this._CUSTOMSERIALIZERS = /* @__PURE__ */ new Map();
  }
  static {
    this._INITIALIZED = false;
  }
  // ============================================================================
  // Initialization
  // ============================================================================
  static init(autoRegisterComponents = true) {
    if (Serializer._INITIALIZED) {
      Serializer._LOGGER.warn("Serializer already initialized. Call reset() before re-initializing.");
      return;
    }
    Serializer._REGISTERBUILTINSERIALIZERS();
    if (autoRegisterComponents) {
      Serializer._REGISTERCOMMONCOMPONENTS();
    }
    Serializer._INITIALIZED = true;
  }
  static get isInitialized() {
    return Serializer._INITIALIZED;
  }
  // ============================================================================
  // Component Registry
  // ============================================================================
  // #region compRegistry
  static registerComponent(ctor) {
    const typeName = ctor.name;
    if (Serializer._COMPONENTREGISTRY.has(typeName)) {
      Serializer._LOGGER.warn(`Component ${typeName} is already registered`);
      return;
    }
    Serializer._COMPONENTREGISTRY.set(typeName, ctor);
  }
  static _REGISTERCOMMONCOMPONENTS() {
    const commonComponents = [
      TransformComponent,
      MotionComponent,
      GraphicsComponent,
      PointerComponent,
      ActionsComponent,
      BodyComponent,
      ColliderComponent,
      PauseComponent
    ];
    Serializer.registerComponents(commonComponents);
  }
  static registerComponents(ctors) {
    for (const ctor of ctors) {
      Serializer.registerComponent(ctor);
    }
  }
  /**
   * Check if a component type is registered
   */
  static isComponentRegistered(typeName) {
    return Serializer._COMPONENTREGISTRY.has(typeName);
  }
  /**
   * Get all registered component types
   */
  static getRegisteredComponents() {
    return Array.from(Serializer._COMPONENTREGISTRY.keys());
  }
  /**
   * Unregister a component type
   */
  static unregisterComponent(typeName) {
    if (!Serializer._INITIALIZED) {
      Serializer._LOGGER.warn("Serializer not initialized. Call init() before registering components.");
      return false;
    }
    return Serializer._COMPONENTREGISTRY.delete(typeName);
  }
  /**
   * Clear all registered components
   */
  static clearComponents() {
    Serializer._COMPONENTREGISTRY.clear();
  }
  // #endregion compRegistry
  // ============================================================================
  // Custom Actor Class Registry
  // ============================================================================
  // #region customActorRegistry
  static registerCustomActor(ctor) {
    const typeName = ctor.name;
    if (Serializer._ACTORREGISTRY.has(typeName)) {
      Serializer._LOGGER.warn(`Custom Actor ${typeName} is already registered`);
      return;
    }
    Serializer._ACTORREGISTRY.set(typeName, ctor);
  }
  static registerCustomActors(ctors) {
    for (const ctor of ctors) {
      Serializer.registerCustomActor(ctor);
    }
  }
  static isCustomActorRegistered(typeName) {
    if (Serializer._ACTORREGISTRY.has(typeName)) {
      return true;
    }
    return false;
  }
  static getRegisteredCustomActors() {
    if (Serializer._ACTORREGISTRY.size > 0) {
      return Array.from(Serializer._ACTORREGISTRY.keys());
    }
    return [];
  }
  static getCustomActor(typeName) {
    if (Serializer._ACTORREGISTRY.has(typeName)) {
      return Serializer._ACTORREGISTRY.get(typeName);
    }
    return null;
  }
  static unregisterCustomActor(typeName) {
    if (Serializer._ACTORREGISTRY.has(typeName)) {
      return Serializer._ACTORREGISTRY.delete(typeName);
    }
    return false;
  }
  static clearCustomActors() {
    Serializer._ACTORREGISTRY.clear();
  }
  // #endregion customActorRegistry
  // ============================================================================
  // Graphics Registry
  // ============================================================================
  // #region graphicsRegistry
  static registerGraphic(id, graphic) {
    if (Serializer._GRAPHICSREGISTRY.has(id)) {
      Serializer._LOGGER.warn(`Graphic ${id} is already registered`);
      return;
    }
    Serializer._GRAPHICSREGISTRY.set(id, graphic);
  }
  static registerGraphics(graphics) {
    for (const [id, graphic] of Object.entries(graphics)) {
      Serializer.registerGraphic(id, graphic);
    }
  }
  static getGraphic(id) {
    return Serializer._GRAPHICSREGISTRY.get(id);
  }
  /**
   * Check if a graphic is registered
   */
  static isGraphicRegistered(id) {
    return Serializer._GRAPHICSREGISTRY.has(id);
  }
  /**
   * Get all registered graphic IDs
   */
  static getRegisteredGraphics() {
    return Array.from(Serializer._GRAPHICSREGISTRY.keys());
  }
  /**
   * Unregister a graphic
   */
  static unregisterGraphic(id) {
    return Serializer._GRAPHICSREGISTRY.delete(id);
  }
  /**
   * Clear all registered graphics
   */
  static clearGraphics() {
    Serializer._GRAPHICSREGISTRY.clear();
  }
  // #endregion graphicsRegistry
  // ============================================================================
  // Component Serialization
  // ============================================================================
  // #region componentSerialization
  /**
   * Serialize a component
   */
  static serializeComponent(component) {
    if (!Serializer._INITIALIZED) {
      Serializer._LOGGER.warn("Serializer not initialized. Call init() before registering components.");
      return null;
    }
    if (!component.serialize) {
      Serializer._LOGGER.warn(`Component ${component.constructor.name} does not have a serialize method`);
      return null;
    }
    try {
      const data = component.serialize();
      return {
        type: component.constructor.name,
        ...data
      };
    } catch (error) {
      Serializer._LOGGER.error(`Error serializing component ${component.constructor.name}:`, error);
      return null;
    }
  }
  /**
   * Deserialize a component
   */
  static deserializeComponent(data) {
    if (!Serializer._INITIALIZED) {
      Serializer._LOGGER.warn("Serializer not initialized. Call init() before registering components.");
      return null;
    }
    if (!data.type) {
      Serializer._LOGGER.error("Component data missing type field");
      return null;
    }
    const attachGraphic = data.type === "GraphicsComponent";
    const Ctor = Serializer._COMPONENTREGISTRY.get(data.type);
    if (!Ctor) {
      Serializer._LOGGER.warn(`Component type ${data.type} is not registered`);
      return null;
    }
    try {
      const component = new Ctor();
      if (component.deserialize) {
        component.deserialize(data);
        if (attachGraphic) {
          const currentGfx = data.current;
          const registeredGfx = Serializer.getGraphic(currentGfx);
          if (registeredGfx) {
            const graphics = component;
            graphics.add(currentGfx, registeredGfx.clone());
            graphics.use(currentGfx);
          } else {
            Serializer._LOGGER.warn(`Graphic ${currentGfx} is not registered with Serializer.registerGraphic(...) cannot be deserialized!`);
          }
          if (data.tint) {
            component.current.tint = Serializer._CUSTOMSERIALIZERS.get("Color").deserialize(data.tint);
          }
        }
      }
      return component;
    } catch (error) {
      Serializer._LOGGER.error(`Error deserializing component ${data.type}:`, error);
      return null;
    }
  }
  // #endregion componentSerialization
  // ============================================================================
  // Entity Serialization
  // ============================================================================
  // #region entitySerialization
  static serializeEntity(entity) {
    const components = [];
    const tags = [];
    for (const tag of entity.tags) {
      tags.push(tag);
    }
    for (const component of entity.getComponents()) {
      const componentData = Serializer.serializeComponent(component);
      if (componentData) {
        components.push(componentData);
      }
    }
    const children = [];
    for (const child of entity.children) {
      children.push(Serializer.serializeEntity(child));
    }
    return {
      type: "Entity",
      name: entity.name,
      tags,
      components,
      children
    };
  }
  static deserializeEntity(data) {
    try {
      const entity = new Entity();
      entity.name = data.name;
      for (const componentData of data.components) {
        const component = Serializer.deserializeComponent(componentData);
        if (component) {
          entity.addComponent(component);
        }
      }
      for (const childData of data.children) {
        const child = Serializer.deserializeEntity(childData);
        if (child) {
          entity.addChild(child);
        }
      }
      return entity;
    } catch (error) {
      Serializer._LOGGER.error("Error deserializing entity:", error);
      return null;
    }
  }
  // #endregion entitySerialization
  // ============================================================================
  // Actor Serialization
  // ============================================================================
  // #region actorSerialization
  static serializeActor(actor) {
    const components = [];
    let customInstance = null;
    for (const [key, ctor] of Serializer._ACTORREGISTRY.entries()) {
      if (actor instanceof ctor) {
        customInstance = key;
        break;
      }
    }
    const tags = [];
    for (const tag of actor.tags) {
      tags.push(tag);
    }
    for (const component of actor.getComponents()) {
      const componentData = Serializer.serializeComponent(component);
      if (componentData) {
        components.push(componentData);
      }
    }
    const children = [];
    for (const child of actor.children) {
      children.push(Serializer.serializeEntity(child));
    }
    return {
      type: "Actor",
      name: actor.name,
      tags,
      components,
      children,
      customInstance
    };
  }
  static deserializeActor(data) {
    try {
      let entity;
      if (data.customInstance) {
        const ctor = Serializer._ACTORREGISTRY.get(data.customInstance);
        if (ctor) {
          entity = new ctor();
        }
      } else {
        entity = new Actor();
      }
      entity.name = data.name;
      for (const component of entity.getComponents()) {
        entity.removeComponent(component, true);
      }
      for (const componentData of data.components) {
        const component = Serializer.deserializeComponent(componentData);
        if (component) {
          entity.addComponent(component);
        }
      }
      if (entity.get(TransformComponent)) {
        entity.transform = entity.get(TransformComponent);
      }
      if (entity.get(PointerComponent)) {
        entity.pointer = entity.get(PointerComponent);
      }
      if (entity.get(GraphicsComponent)) {
        entity.graphics = entity.get(GraphicsComponent);
      }
      if (entity.get(MotionComponent)) {
        entity.motion = entity.get(MotionComponent);
      }
      if (entity.get(ActionsComponent)) {
        entity.actions = entity.get(ActionsComponent);
      }
      if (entity.get(BodyComponent)) {
        entity.body = entity.get(BodyComponent);
      }
      if (entity.get(ColliderComponent)) {
        entity.collider = entity.get(ColliderComponent);
      }
      if (entity.get(PauseComponent)) {
        entity.pauseComponent = entity.get(PauseComponent);
      }
      for (const childData of data.children) {
        const child = Serializer.deserializeEntity(childData);
        if (child) {
          entity.addChild(child);
        }
      }
      return entity;
    } catch (error) {
      Serializer._LOGGER.error("Error deserializing entity:", error);
      return null;
    }
  }
  // #endregion actorSerialization
  // ============================================================================
  // JSON Conversion
  // ============================================================================
  // #region JSONConversion
  /**
   * Serialize entity to JSON string
   */
  static entityToJSON(entity, pretty = false) {
    const data = Serializer.serializeEntity(entity);
    return JSON.stringify(data, null, pretty ? 2 : 0);
  }
  /**
   * Deserialize entity from JSON string
   */
  static entityFromJSON(json) {
    try {
      const data = JSON.parse(json);
      return Serializer.deserializeEntity(data);
    } catch (error) {
      Serializer._LOGGER.error("Error parsing entity JSON:", error);
      return null;
    }
  }
  static actorToJSON(actor, pretty = false) {
    const data = Serializer.serializeActor(actor);
    return JSON.stringify(data, null, pretty ? 2 : 0);
  }
  static actorFromJSON(json) {
    try {
      const data = JSON.parse(json);
      return Serializer.deserializeActor(data);
    } catch (error) {
      Serializer._LOGGER.error("Error parsing actor JSON:", error);
      return null;
    }
  }
  // #endregion JSONConversion
  // ============================================================================
  // Validation
  // ============================================================================
  // #region validation
  /**
   * Validate entity data structure
   */
  static validateEntityData(data) {
    if (!data || typeof data !== "object") {
      return false;
    }
    if (data.type !== "Entity") {
      return false;
    }
    if (typeof data.name !== "string") {
      return false;
    }
    if (!Array.isArray(data.components)) {
      return false;
    }
    if (!Array.isArray(data.children)) {
      return false;
    }
    for (const comp of data.components) {
      if (!comp.type || typeof comp.type !== "string") {
        return false;
      }
    }
    for (const child of data.children) {
      if (!Serializer.validateEntityData(child)) {
        return false;
      }
    }
    return true;
  }
  // #endregion validation
  // ============================================================================
  // Utilities
  // ============================================================================
  // #region Utilities
  /**
   * Reset all registrations (useful for testing)
   */
  static reset() {
    Serializer._COMPONENTREGISTRY.clear();
    Serializer._CUSTOMSERIALIZERS.clear();
    Serializer._GRAPHICSREGISTRY.clear();
    Serializer._ACTORREGISTRY.clear();
    Serializer._INITIALIZED = false;
  }
  // ============================================================================
  // Custom Type Serializers
  // ============================================================================
  static _REGISTERBUILTINSERIALIZERS() {
    Serializer.registerCustomSerializer(
      "Vector",
      (vec) => ({ x: vec.x, y: vec.y }),
      (data) => ({ x: data.x, y: data.y })
    );
    Serializer.registerCustomSerializer(
      "Color",
      (color) => ({ r: color.r, g: color.g, b: color.b, a: color.a }),
      (data) => ({ r: data.r, g: data.g, b: data.b, a: data.a })
    );
    Serializer.registerCustomSerializer(
      "BoundingBox",
      (bb) => ({ left: bb.left, top: bb.top, right: bb.right, bottom: bb.bottom }),
      (data) => ({ left: data.left, top: data.top, right: data.right, bottom: data.bottom })
    );
  }
  /**
   * Register a custom serializer for a specific type
   * Useful for types like Vector, Color, BoundingBox, etc.
   */
  static registerCustomSerializer(typeName, serialize, deserialize) {
    Serializer._CUSTOMSERIALIZERS.set(typeName, { serialize, deserialize });
  }
  static getCustomSerializer(typeName) {
    return Serializer._CUSTOMSERIALIZERS.get(typeName);
  }
  static getRegistry(registry) {
    switch (registry) {
      case "graphics":
        return Serializer._GRAPHICSREGISTRY;
      case "actors":
        return Serializer._ACTORREGISTRY;
      case "components":
        return Serializer._COMPONENTREGISTRY;
    }
  }
  // #endregion Utilities
}
export {
  Serializer
};
