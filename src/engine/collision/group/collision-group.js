import { CollisionGroupManager } from "./collision-group-manager.js";
class CollisionGroup {
  static {
    /**
     * The `All` {@apilink CollisionGroup} is a special group that collides with all other groups including itself,
     * it is the default collision group on colliders.
     */
    this.All = new CollisionGroup("Collide with all groups", -1, -1);
  }
  /**
   * STOP!!** It is preferred that {@apilink CollisionGroupManager.create} is used to create collision groups
   * @param name Name of the collision group
   * @param category 32 bit category for the group, should be a unique power of 2. For example `0b001` or `0b010`
   * @param mask 32 bit mask of category, or `~category` generally. For a category of `0b001`, the mask would be `0b110`
   */
  constructor(name, category, mask) {
    this._name = name;
    this._category = category;
    this._mask = mask;
  }
  /**
   * Get the name of the collision group
   */
  get name() {
    return this._name;
  }
  /**
   * Get the category of the collision group, a 32 bit number which should be a unique power of 2
   */
  get category() {
    return this._category;
  }
  /**
   * Get the mask for this collision group
   */
  get mask() {
    return this._mask;
  }
  /**
   * Evaluates whether 2 collision groups can collide
   *
   * This means the mask has the same bit set the other category and vice versa
   * @param other  CollisionGroup
   */
  canCollide(other) {
    const overlap1 = this.category & other.mask;
    const overlap2 = this.mask & other.category;
    return overlap1 !== 0 && overlap2 !== 0;
  }
  /**
   * Inverts the collision group. For example, if before the group specified "players",
   * inverting would specify all groups except players
   * @returns CollisionGroup
   */
  invert() {
    const group = CollisionGroupManager.create("~(" + this.name + ")", ~this.mask | 0);
    group._category = ~this.category;
    return group;
  }
  /**
   * Combine collision groups with each other. The new group includes all of the previous groups.
   * @param collisionGroups
   */
  static combine(collisionGroups) {
    const combinedName = collisionGroups.map((c) => c.name).join("+");
    const combinedCategory = collisionGroups.reduce((current, g) => g.category | current, 0);
    const combinedMask = ~combinedCategory;
    return CollisionGroupManager.create(combinedName, combinedMask);
  }
  /**
   * Creates a collision group that collides with the listed groups
   * @param collisionGroups
   */
  static collidesWith(collisionGroups) {
    const combinedName = `collidesWith(${collisionGroups.map((c) => c.name).join("+")})`;
    const combinedMask = collisionGroups.reduce((current, g) => g.category | current, 0);
    return CollisionGroupManager.create(combinedName, combinedMask);
  }
  toString() {
    return `
category: ${this.category.toString(2).padStart(32, "0")}
mask:     ${(this.mask >>> 0).toString(2).padStart(32, "0")}
    `;
  }
}
export {
  CollisionGroup
};
