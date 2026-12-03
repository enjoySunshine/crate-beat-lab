class Plugin {
  /**
   * Unique name of the plugin, pick something unique (official excalibur plugins use the reserved prefix "ex.").
   * Used for deduplication — attempting to add a plugin
   * with a name that is already installed will produce a warning and be skipped.
   * @param name
   */
  constructor(name) {
    this.name = name;
    /**
     * Plugin priority determines the order hooks are run across all installed plugins.
     *
     * Lower numbers run first, higher numbers run last. Default is `0`.
     * Plugins that need to configure things before others (e.g. registering a base
     * renderer that other plugins extend) should use a lower priority.
     */
    this.priority = 0;
  }
}
export {
  Plugin
};
