import { CollisionType } from "./index.js";
class Island {
  constructor(config) {
    this.config = config;
    this.bodies = [];
    this.contacts = [];
    this.isSleeping = false;
  }
  wake() {
    this.isSleeping = false;
    for (const body of this.bodies) {
      body.wake();
    }
  }
  sleep() {
    this.isSleeping = true;
    for (const body of this.bodies) {
      body.sleep();
    }
  }
  updateSleepState(elapsed) {
    let islandHasMotion = false;
    let allBodiesCanSleep = true;
    let anyAwake = false;
    let anySleeping = false;
    for (const body of this.bodies) {
      body.updateMotion(elapsed);
      if (!body.canFallAsleep) {
        allBodiesCanSleep &&= false;
      }
      if (body.canWakeUp) {
        islandHasMotion ||= true;
      }
      if (body.isSleeping) {
        anySleeping = true;
      } else {
        anyAwake = true;
      }
    }
    if (islandHasMotion || anyAwake && anySleeping) {
      this.wake();
    } else if (allBodiesCanSleep) {
      let minSleepTime = Infinity;
      for (const body of this.bodies) {
        minSleepTime = Math.min(minSleepTime, body.sleepTime);
      }
      if (minSleepTime > this.config.sleepTimeThreshold) {
        this.sleep();
      }
    }
  }
}
function buildContactIslands(config, bodies, contacts) {
  const parent = /* @__PURE__ */ new Map();
  function find(body) {
    if (!parent.has(body)) {
      parent.set(body, body);
    }
    if (parent.get(body) !== body) {
      parent.set(body, find(parent.get(body)));
    }
    return parent.get(body);
  }
  function union(bodyA, bodyB) {
    const rootA = find(bodyA);
    const rootB = find(bodyB);
    if (rootA !== rootB) {
      parent.set(rootA, rootB);
    }
  }
  const bodyToContacts = /* @__PURE__ */ new Map();
  for (const contact of contacts) {
    if (contact?.bodyA?.collisionType === CollisionType.Active && contact?.bodyB?.collisionType === CollisionType.Active) {
      union(contact.bodyA, contact.bodyB);
    }
    if (!bodyToContacts.has(contact.bodyA)) {
      bodyToContacts.set(contact.bodyA, []);
    }
    if (!bodyToContacts.has(contact.bodyB)) {
      bodyToContacts.set(contact.bodyB, []);
    }
    if (contact?.bodyA?.collisionType === CollisionType.Active) {
      bodyToContacts.get(contact.bodyA).push(contact);
    }
    if (contact?.bodyB?.collisionType === CollisionType.Active) {
      bodyToContacts.get(contact.bodyB).push(contact);
    }
  }
  const islandMap = /* @__PURE__ */ new Map();
  for (const body of bodies) {
    if (body.collisionType !== CollisionType.Active) {
      continue;
    }
    const root = find(body);
    if (!islandMap.has(root)) {
      islandMap.set(root, []);
    }
    islandMap.get(root).push(body);
  }
  return Array.from(islandMap.values()).map((bodies2) => {
    const island = new Island(config);
    island.bodies = bodies2;
    bodies2.forEach((b) => b.island = island);
    island.contacts = Array.from(new Set(bodies2.flatMap((b) => bodyToContacts.get(b))));
    return island;
  });
}
export {
  Island,
  buildContactIslands
};
