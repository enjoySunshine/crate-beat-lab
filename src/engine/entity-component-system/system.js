import { SystemPriority } from "./priority.js";
var SystemType = /* @__PURE__ */ ((SystemType2) => {
  SystemType2["Update"] = "update";
  SystemType2["Draw"] = "draw";
  return SystemType2;
})(SystemType || {});
class System {
  static {
    /**
     * System can execute in priority order, by default all systems are priority 0. Lower values indicated higher priority.
     * For a system to execute before all other a lower priority value (-1 for example) must be set.
     * For a system to execute after all other a higher priority value (10 for example) must be set.
     */
    this.priority = SystemPriority.Average;
  }
}
export {
  System,
  SystemType
};
