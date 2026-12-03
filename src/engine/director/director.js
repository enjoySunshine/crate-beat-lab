import { DefaultLoader, isLoaderConstructor } from "./default-loader.js";
import { Scene, isSceneConstructor } from "../scene.js";
import { Loader } from "./loader.js";
import { Logger } from "../util/log.js";
import { ActivateEvent, DeactivateEvent } from "../events.js";
import { EventEmitter } from "../event-emitter.js";
const DirectorEvents = {
  NavigationStart: "navigationstart",
  Navigation: "navigation",
  NavigationEnd: "navigationend"
};
class Director {
  constructor(_engine, scenes) {
    this._engine = _engine;
    this.events = new EventEmitter();
    this._logger = Logger.getInstance();
    this._deferredGoto = null;
    this._deferredTransition = null;
    this._initialized = false;
    /**
     * Current transition if any
     */
    this.currentTransition = null;
    /**
     * All registered scenes in Excalibur
     */
    this.scenes = {};
    /**
     * Holds all instantiated scenes
     */
    this._sceneToInstance = /* @__PURE__ */ new Map();
    this._sceneToLoader = /* @__PURE__ */ new Map();
    this._sceneToTransition = /* @__PURE__ */ new Map();
    /**
     * Used to keep track of scenes that have already been loaded so we don't load multiple times
     */
    this._loadedScenes = /* @__PURE__ */ new Set();
    this._isTransitioning = false;
    this.rootScene = this.currentScene = new Scene();
    this.add("root", this.rootScene);
    this.currentScene = this.rootScene;
    this.currentSceneName = "root";
    for (const sceneKey in scenes) {
      const sceneOrOptions = scenes[sceneKey];
      this.add(sceneKey, sceneOrOptions);
      if (sceneKey === "root") {
        this.rootScene = this.getSceneInstance("root");
        this.currentScene = this.rootScene;
      }
    }
  }
  /**
   * Gets whether the director currently transitioning between scenes
   *
   * Useful if you need to block behavior during transition
   */
  get isTransitioning() {
    return this._isTransitioning;
  }
  /**
   * Initialize the director's internal state
   */
  async onInitialize() {
    if (!this._initialized) {
      this._initialized = true;
      if (this._deferredGoto) {
        const deferredScene = this._deferredGoto;
        this._deferredGoto = null;
        const deferredTransition = this._deferredTransition;
        this._deferredTransition = null;
        const deferredSceneInstance = this.getSceneInstance(deferredScene);
        if (deferredSceneInstance && deferredTransition) {
          deferredTransition._addToTargetScene(this._engine, deferredSceneInstance);
        }
        const inTransition = this._getInTransition(deferredScene);
        const hideLoader = inTransition?.hideLoader;
        this.maybeLoadScene(deferredScene, hideLoader);
        await this.swapScene(deferredScene);
        if (deferredSceneInstance && deferredTransition) {
          await this.playTransition(deferredTransition, deferredSceneInstance);
        }
      } else {
        await this.swapScene("root");
      }
    }
  }
  get isInitialized() {
    return this._initialized;
  }
  /**
   * Configures the start scene, and optionally the transition & loader for the director
   *
   * Typically this is called at the beginning of the game to the start scene and transition and never again.
   * @param startScene
   * @param options
   */
  configureStart(startScene, options) {
    const maybeLoaderOrCtor = options?.loader;
    if (maybeLoaderOrCtor instanceof DefaultLoader) {
      this.mainLoader = maybeLoaderOrCtor;
    } else if (isLoaderConstructor(maybeLoaderOrCtor)) {
      this.mainLoader = new maybeLoaderOrCtor();
    } else {
      this.mainLoader = new Loader();
    }
    let maybeStartTransition = null;
    if (options?.inTransition) {
      const { inTransition } = options;
      maybeStartTransition = inTransition;
    }
    this.startScene = startScene;
    const maybeHideLoader = options?.inTransition?.hideLoader ?? false;
    this.maybeLoadScene(startScene, maybeHideLoader);
    if (maybeStartTransition) {
      const startSceneInstance = this.getSceneInstance(startScene);
      if (startSceneInstance) {
        maybeStartTransition._addToTargetScene(this._engine, startSceneInstance);
        this.swapScene(startScene).then(() => {
          startSceneInstance.onTransition("in");
          return this.playTransition(maybeStartTransition, startSceneInstance);
        });
      }
    } else {
      this.swapScene(startScene);
    }
    this.currentSceneName = this.startScene;
  }
  _getLoader(sceneName) {
    return this._sceneToLoader.get(sceneName);
  }
  _getInTransition(sceneName) {
    const sceneOrRoute = this.scenes[sceneName];
    if (sceneOrRoute instanceof Scene || isSceneConstructor(sceneOrRoute)) {
      return null;
    }
    return sceneOrRoute?.transitions?.in ?? null;
  }
  _getOutTransition(sceneName) {
    const sceneOrRoute = this.scenes[sceneName];
    if (sceneOrRoute instanceof Scene || isSceneConstructor(sceneOrRoute)) {
      return null;
    }
    return sceneOrRoute?.transitions?.out ?? null;
  }
  getDeferredScene() {
    const maybeDeferred = this._deferredGoto ? this.getSceneDefinition(this._deferredGoto) : null;
    if (this._deferredGoto && maybeDeferred) {
      return maybeDeferred;
    }
    return null;
  }
  /**
   * Returns a scene by name if it exists, might be the constructor and not the instance of a scene
   * @param name
   */
  getSceneDefinition(name) {
    const maybeScene = this.scenes[name];
    if (maybeScene instanceof Scene || isSceneConstructor(maybeScene)) {
      return maybeScene;
    } else if (maybeScene) {
      return maybeScene.scene;
    }
    return null;
  }
  /**
   * Returns the name of the registered scene, null if none can be found
   * @param scene
   */
  getSceneName(scene) {
    for (const [name, maybeScene] of Object.entries(this.scenes)) {
      if (maybeScene instanceof Scene) {
        if (scene === maybeScene) {
          return name;
        }
      } else if (!isSceneConstructor(maybeScene)) {
        if (scene === maybeScene.scene) {
          return name;
        }
      }
    }
    for (const [name, maybeScene] of Object.entries(this.scenes)) {
      if (isSceneConstructor(maybeScene)) {
        if (scene.constructor === maybeScene) {
          return name;
        }
      } else if (!(maybeScene instanceof Scene)) {
        if (scene.constructor === maybeScene.scene) {
          return name;
        }
      }
    }
    return null;
  }
  /**
   * Returns the same Director, but asserts a scene DOES exist to the type system
   * @param name
   */
  assertAdded(name) {
    return this;
  }
  /**
   * Returns the same Director, but asserts a scene DOES NOT exist to the type system
   * @param name
   */
  assertRemoved(name) {
    return this;
  }
  /**
   * Adds additional Scenes to the game!
   * @param name
   * @param sceneOrRoute
   */
  add(name, sceneOrRoute) {
    if (!(sceneOrRoute instanceof Scene) && !isSceneConstructor(sceneOrRoute)) {
      const { loader, transitions } = sceneOrRoute;
      const { in: inTransition, out: outTransition } = transitions ?? {};
      this._sceneToTransition.set(name, { in: inTransition, out: outTransition });
      if (isLoaderConstructor(loader)) {
        this._sceneToLoader.set(name, new loader());
      } else if (loader) {
        this._sceneToLoader.set(name, loader);
      }
    }
    if (this.scenes[name]) {
      this._logger.warn("Scene", name, "already exists overwriting");
    }
    this.scenes[name] = sceneOrRoute;
    return this.assertAdded(name);
  }
  remove(nameOrScene) {
    if (nameOrScene instanceof Scene || isSceneConstructor(nameOrScene)) {
      const sceneOrCtor = nameOrScene;
      for (const key in this.scenes) {
        if (this.scenes.hasOwnProperty(key)) {
          const potentialSceneOrOptions = this.scenes[key];
          let scene;
          if (potentialSceneOrOptions instanceof Scene || isSceneConstructor(potentialSceneOrOptions)) {
            scene = potentialSceneOrOptions;
          } else {
            scene = potentialSceneOrOptions.scene;
          }
          if (scene === sceneOrCtor) {
            if (key === this.currentSceneName) {
              throw new Error(`Cannot remove a currently active scene: ${key}`);
            }
            this._sceneToInstance.delete(key);
            this._sceneToTransition.delete(key);
            this._sceneToLoader.delete(key);
            delete this.scenes[key];
          }
        }
      }
    }
    if (typeof nameOrScene === "string") {
      if (nameOrScene === this.currentSceneName) {
        throw new Error(`Cannot remove a currently active scene: ${nameOrScene}`);
      }
      this._sceneToInstance.delete(nameOrScene);
      this._sceneToTransition.delete(nameOrScene);
      this._sceneToLoader.delete(nameOrScene);
      delete this.scenes[nameOrScene];
    }
  }
  /**
   * Go to a specific scene, and optionally override loaders and transitions
   * @param destinationScene
   * @param options
   */
  async goToScene(destinationScene, options) {
    const maybeDest = this.getSceneInstance(destinationScene);
    if (!maybeDest) {
      this._logger.warn(`Scene ${destinationScene} does not exist! Check the name, are you sure you added it?`);
      return;
    }
    const sourceSceneInstance = this.currentScene;
    const sourceScene = this.currentSceneName;
    const engineInputEnabled = this._engine.input?.enabled ?? true;
    this._isTransitioning = true;
    const maybeSourceOut = this.getSceneInstance(sourceScene)?.onTransition("out") ?? null;
    const maybeDestinationIn = maybeDest?.onTransition("in") ?? null;
    options = {
      // Engine configuration then dynamic scene transitions
      ...{ sourceOut: this._getOutTransition(this.currentSceneName) ?? maybeSourceOut },
      ...{ destinationIn: this._getInTransition(destinationScene) ?? maybeDestinationIn },
      // Goto options
      ...options
    };
    const { sourceOut, destinationIn, sceneActivationData } = options;
    const outTransition = sourceOut ?? this._getOutTransition(this.currentSceneName);
    const inTransition = destinationIn ?? this._getInTransition(destinationScene);
    const hideLoader = outTransition?.hideLoader || inTransition?.hideLoader;
    if (hideLoader) {
      this.maybeLoadScene(destinationScene, hideLoader);
    }
    this._emitEvent("navigationstart", sourceScene, destinationScene);
    if (outTransition) {
      await this.playTransition(outTransition, sourceSceneInstance);
    }
    await this.maybeLoadScene(destinationScene, hideLoader);
    if (inTransition) {
      await inTransition.onPreviousSceneDeactivate(this.currentScene);
    }
    if (inTransition) {
      inTransition._addToTargetScene(this._engine, maybeDest);
    }
    await this.swapScene(destinationScene, sceneActivationData);
    this._emitEvent("navigation", sourceScene, destinationScene);
    if (inTransition) {
      await this.playTransition(inTransition, maybeDest);
    }
    this._emitEvent("navigationend", sourceScene, destinationScene);
    this._engine.input?.setEnabled(engineInputEnabled);
    this._isTransitioning = false;
  }
  /**
   * Retrieves a scene instance by key if it's registered.
   *
   * This will call any constructors that were given as a definition
   * @param scene
   */
  getSceneInstance(scene) {
    const sceneDefinition = this.getSceneDefinition(scene);
    if (!sceneDefinition) {
      return null;
    }
    if (this._sceneToInstance.has(scene)) {
      return this._sceneToInstance.get(scene);
    }
    if (sceneDefinition instanceof Scene) {
      this._sceneToInstance.set(scene, sceneDefinition);
      return sceneDefinition;
    }
    const newScene = new sceneDefinition();
    this._sceneToInstance.set(scene, newScene);
    return newScene;
  }
  /**
   * Triggers scene loading if has not already been loaded
   * @param scene
   * @param hideLoader
   */
  async maybeLoadScene(scene, hideLoader = false) {
    const loader = this._getLoader(scene) ?? new DefaultLoader();
    const sceneToLoad = this.getSceneDefinition(scene);
    const sceneToLoadInstance = this.getSceneInstance(scene);
    if (sceneToLoad && sceneToLoadInstance && !this._loadedScenes.has(sceneToLoadInstance)) {
      sceneToLoadInstance.onPreLoad(loader);
      sceneToLoadInstance.events.emit("preload", { loader });
      if (hideLoader) {
        this._engine.load(loader, hideLoader);
      } else {
        await this._engine.load(loader);
      }
      this._loadedScenes.add(sceneToLoadInstance);
    }
  }
  /**
   * Plays a transition in the current scene and does book keeping for input.
   * @param transition
   */
  async playTransition(transition, targetScene) {
    if (!this.isInitialized) {
      this._deferredTransition = transition;
      return;
    }
    if (transition) {
      this.currentTransition = transition;
      const sceneInputEnabled = targetScene.input?.enabled ?? true;
      targetScene.input?.setEnabled(!transition.blockInput);
      this._engine.input?.setEnabled(!transition.blockInput);
      targetScene.events.emit("transitionstart", transition);
      this.currentTransition._addToTargetScene(this._engine, targetScene);
      await this.currentTransition._play();
      targetScene.events.emit("transitionend", transition);
      targetScene.input?.setEnabled(sceneInputEnabled);
    }
    this.currentTransition?.kill();
    this.currentTransition?.reset();
    this.currentTransition = null;
  }
  /**
   * Swaps the current and destination scene after performing required lifecycle events
   *
   * Note: swap scene will wait for any pending loader on the destination scene
   * @param destinationScene
   * @param data
   */
  async swapScene(destinationScene, data) {
    const engine = this._engine;
    if (!this.isInitialized) {
      this._deferredGoto = destinationScene;
      return;
    }
    const maybeDest = this.getSceneInstance(destinationScene);
    if (maybeDest) {
      const previousScene = this.currentScene;
      const nextScene = maybeDest;
      let previousSceneData = null;
      this._logger.debug("Going to scene:", destinationScene);
      if (this.currentScene.isInitialized) {
        const context2 = { engine, previousScene, nextScene };
        previousSceneData = await this.currentScene._deactivate(context2);
        this.currentScene.events.emit("deactivate", new DeactivateEvent(context2, this.currentScene));
        this.currentScene.input.clear();
      }
      const destLoader = this._sceneToLoader.get(destinationScene);
      await destLoader?.areResourcesLoaded();
      this.currentScene = nextScene;
      this.currentSceneName = destinationScene;
      engine.screen.setCurrentCamera(nextScene.camera);
      await this.currentScene._initialize(engine);
      const context = { engine, previousScene, previousSceneData, nextScene, data };
      await this.currentScene._activate(context);
      this.currentScene.events.emit("activate", new ActivateEvent(context, this.currentScene));
    } else {
      this._logger.error("Scene", destinationScene, "does not exist!");
    }
  }
  _emitEvent(eventName, sourceScene, destinationScene) {
    const source = this.getSceneDefinition(sourceScene);
    const dest = this.getSceneDefinition(destinationScene);
    this.events.emit(eventName, {
      sourceScene: source,
      sourceName: sourceScene,
      destinationScene: dest,
      destinationName: destinationScene
    });
  }
  /**
   * Tears down any initialized scene's {@apilink InputHost}, removing native pointer listeners
   * the scene attached to the canvas/window and disabling input. Called by {@apilink Engine.dispose}.
   */
  dispose() {
    for (const scene of this._sceneToInstance.values()) {
      scene.input?.pointers.detach();
      scene.input?.setEnabled(false);
    }
  }
}
export {
  Director,
  DirectorEvents
};
