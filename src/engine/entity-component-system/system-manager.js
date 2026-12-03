import { System } from "./system.js";
import { removeItemFromArray } from "../util/util.js";
function isSystemConstructor(x) {
  return !!x?.prototype && !!x?.prototype?.constructor?.name;
}
class SystemManager {
  constructor(_world) {
    this._world = _world;
    /**
     * List of systems, to add a new system call {@apilink SystemManager.addSystem}
     */
    this.systems = [];
    this.isInitialized = false;
  }
  /**
   * Get a system registered in the manager by type
   * @param systemType
   */
  get(systemType) {
    return this.systems.find((s) => s instanceof systemType);
  }
  /**
   * Adds a system to the manager, it will now be updated every frame
   * @param systemOrCtor
   */
  addSystem(systemOrCtor) {
    let system;
    if (systemOrCtor instanceof System) {
      system = systemOrCtor;
    } else {
      system = new systemOrCtor(this._world);
    }
    this.systems.push(system);
    this.systems.sort((a, b) => a.constructor.priority - b.constructor.priority);
    if (this.isInitialized && system.onInitialize) {
      system.onInitialize(this._world, this._world.scene);
    }
  }
  /**
   * Removes a system from the manager, it will no longer be updated
   * @param system
   */
  removeSystem(system) {
    const removed = removeItemFromArray(system, this.systems);
    if (removed && this.isInitialized && system.dispose) {
      system.dispose(this._world, this._world.scene);
    }
  }
  /**
   * Initialize all systems in the manager
   *
   * Systems added after initialize() will be initialized on add
   */
  initialize() {
    if (!this.isInitialized) {
      this.isInitialized = true;
      for (const s of this.systems) {
        if (s.onInitialize) {
          s.onInitialize(this._world, this._world.scene);
        }
      }
    }
  }
  /**
   * Updates all systems
   * @param type whether this is an update or draw system
   * @param scene context reference
   * @param elapsed time in milliseconds
   */
  updateSystems(type, scene, elapsed) {
    const systems = this.systems.filter((s) => s.systemType === type);
    const stats = scene?.engine?.stats?.currFrame ?? { systemDuration: {} };
    let startTime;
    let endTime;
    const systemsLength = systems.length;
    for (let i = 0; i < systemsLength; i++) {
      if (systems[i].onPreUpdate) {
        startTime = performance.now();
        systems[i].onPreUpdate(scene, elapsed);
        endTime = performance.now();
        stats.systemDuration[`${type}:${systems[i].constructor.name}.preupdate`] = endTime - startTime;
      }
    }
    for (let i = 0; i < systemsLength; i++) {
      startTime = performance.now();
      systems[i].onUpdate(elapsed);
      endTime = performance.now();
      stats.systemDuration[`${type}:${systems[i].constructor.name}.update`] = endTime - startTime;
    }
    for (let i = 0; i < systemsLength; i++) {
      if (systems[i].onPostUpdate) {
        startTime = performance.now();
        systems[i].onPostUpdate(scene, elapsed);
        endTime = performance.now();
        stats.systemDuration[`${type}:${systems[i].constructor.name}.postupdate`] = endTime - startTime;
      }
    }
  }
  clear() {
    for (let i = this.systems.length - 1; i >= 0; i--) {
      this.removeSystem(this.systems[i]);
    }
  }
}
export {
  SystemManager,
  isSystemConstructor
};
