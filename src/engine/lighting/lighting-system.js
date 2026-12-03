import { System, SystemType } from "../entity-component-system/system.js";
import { SystemPriority } from "../entity-component-system/priority.js";
import { TransformComponent } from "../entity-component-system/components/transform-component.js";
import { Vector } from "../math/vector.js";
import { CoordPlane } from "../math/coord-plane.js";
import { canonicalizeAngle } from "../math/util.js";
import { Color } from "../color.js";
import { ScreenElement } from "../screen-element.js";
import { Canvas } from "../graphics/canvas.js";
import { Logger } from "../util/log.js";
import { BoundingBox } from "../collision/bounding-box.js";
import { DarknessComponent } from "./darkness-component.js";
import { PointLightComponent } from "./point-light-component.js";
import { ConeLightComponent } from "./cone-light-component.js";
import { LightOccluderComponent } from "./light-occluder-component.js";
const SHADOW_MID_STOP = 0.4;
function findRoomClip(camInverse, screenPos, roomClips) {
  const worldPos = camInverse.multiply(screenPos);
  return roomClips.find((clip) => clip.worldBounds.contains(worldPos));
}
function pathRoomQuad(ctx, corners) {
  ctx.moveTo(corners[0].x, corners[0].y);
  ctx.lineTo(corners[1].x, corners[1].y);
  ctx.lineTo(corners[2].x, corners[2].y);
  ctx.lineTo(corners[3].x, corners[3].y);
  ctx.closePath();
}
function projectAway(v, source, reach) {
  const dx = v.x - source.x;
  const dy = v.y - source.y;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  return new Vector(v.x + dx / len * reach, v.y + dy / len * reach);
}
function shadowPolygon(lightSource, occluderScreenVerts, reach) {
  let nearestDistSq = Infinity;
  let minAngle = Infinity;
  let maxAngle = -Infinity;
  let minAngleIdx = 0;
  let maxAngleIdx = 0;
  let nearestIdx = 0;
  const refAngle = Math.atan2(occluderScreenVerts[0].y - lightSource.y, occluderScreenVerts[0].x - lightSource.x);
  for (let i = 0; i < occluderScreenVerts.length; i++) {
    const rawAngle = Math.atan2(occluderScreenVerts[i].y - lightSource.y, occluderScreenVerts[i].x - lightSource.x);
    let delta = canonicalizeAngle(rawAngle - refAngle);
    if (delta > Math.PI) {
      delta -= 2 * Math.PI;
    }
    const angle = refAngle + delta;
    if (angle < minAngle) {
      minAngle = angle;
      minAngleIdx = i;
    }
    if (angle > maxAngle) {
      maxAngle = angle;
      maxAngleIdx = i;
    }
    const sqDist = lightSource.squareDistance(occluderScreenVerts[i]);
    if (sqDist < nearestDistSq) {
      nearestDistSq = sqDist;
      nearestIdx = i;
    }
  }
  const farMin = projectAway(occluderScreenVerts[minAngleIdx], lightSource, reach);
  const farMax = projectAway(occluderScreenVerts[maxAngleIdx], lightSource, reach);
  return [occluderScreenVerts[nearestIdx], occluderScreenVerts[minAngleIdx], farMin, farMax, occluderScreenVerts[maxAngleIdx]];
}
function drawShadowCircle(ctx, lightScreen, center, screenRadius, reach, grad) {
  const dx = center.x - lightScreen.x;
  const dy = center.y - lightScreen.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist <= screenRadius) {
    return;
  }
  const angleToCenter = Math.atan2(dy, dx);
  const halfAngle = Math.asin(Math.min(1, screenRadius / dist));
  const t1 = angleToCenter - halfAngle;
  const t2 = angleToCenter + halfAngle;
  const tp1 = new Vector(center.x + Math.cos(t1 - Math.PI / 2) * screenRadius, center.y + Math.sin(t1 - Math.PI / 2) * screenRadius);
  const tp2 = new Vector(center.x + Math.cos(t2 + Math.PI / 2) * screenRadius, center.y + Math.sin(t2 + Math.PI / 2) * screenRadius);
  const far1 = projectAway(tp1, lightScreen, reach);
  const far2 = projectAway(tp2, lightScreen, reach);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(tp1.x, tp1.y);
  ctx.lineTo(far1.x, far1.y);
  ctx.lineTo(far2.x, far2.y);
  ctx.lineTo(tp2.x, tp2.y);
  ctx.arc(center.x, center.y, screenRadius, t2 + Math.PI / 2, t1 - Math.PI / 2, true);
  ctx.closePath();
  ctx.fill();
}
class LightingSystem extends System {
  constructor(options) {
    super();
    this.systemType = SystemType.Draw;
    this._offscreen = null;
    this._offscreenCtx = null;
    this._darknessEntries = [];
    this._pointLights = [];
    this._coneLights = [];
    this._occluderEntries = [];
    this._ambientScratch = { intensity: 0, color: null };
    this._subscriptions = [];
    this._options = options ?? {};
  }
  static {
    this.priority = SystemPriority.Highest;
  }
  onInitialize(world, scene) {
    this._scene = scene;
    this._engine = scene.engine;
    this._initDarkness(world);
    this._initPointLights(world);
    this._initConeLights(world);
    this._initOccluders(world);
    this._initCanvas(scene);
  }
  /**
   * Releases everything `initialize` provisioned: unsubscribes the component tracking queries,
   * removes the lighting overlay ScreenElement (when this system created it), and drops the
   * offscreen scratch canvas. Called by the {@apilink SystemManager} when the system is removed,
   * e.g. when `engine.lighting.enabled` is turned off at runtime.
   */
  dispose(_world, scene) {
    for (const sub of this._subscriptions) {
      sub.observable.unsubscribe(sub.fn);
    }
    this._subscriptions.length = 0;
    this._darknessEntries.length = 0;
    this._pointLights.length = 0;
    this._coneLights.length = 0;
    this._occluderEntries.length = 0;
    if (this._lightingEntity) {
      if (this._options.screenElement) {
        this._lightingEntity.graphics.hide();
      } else {
        scene.remove(this._lightingEntity);
      }
    }
    this._offscreen = null;
    this._offscreenCtx = null;
  }
  /**
   * Queries `world` for entities with `ctor` + a TransformComponent, seeds `entries` from the
   * initial matches, and wires the query's entityAdded$/entityRemoved$ to keep `entries` in sync
   * as matching entities are added/removed. Shared by all four light-like component trackers below.
   */
  _wireQuery(world, ctor, entries, makeEntry, getComp) {
    const query = world.query([ctor, TransformComponent]);
    const add = (e) => entries.push(makeEntry(e.get(ctor), e.get(TransformComponent)));
    const remove = (e) => {
      const comp = e.get(ctor);
      const index = entries.findIndex((entry) => getComp(entry) === comp);
      if (index > -1) {
        entries.splice(index, 1);
      }
    };
    for (let i = 0; i < query.entities.length; i++) {
      add(query.entities[i]);
    }
    query.entityAdded$.subscribe(add);
    query.entityRemoved$.subscribe(remove);
    this._subscriptions.push({ observable: query.entityAdded$, fn: add }, { observable: query.entityRemoved$, fn: remove });
  }
  _initDarkness(world) {
    this._wireQuery(
      world,
      DarknessComponent,
      this._darknessEntries,
      (comp, transform) => ({
        comp,
        transform,
        cached: null,
        lastCenterX: null,
        lastCenterY: null,
        lastCameraMatrix: null,
        lastWidth: null,
        lastHeight: null
      }),
      (entry) => entry.comp
    );
  }
  _initPointLights(world) {
    this._wireQuery(
      world,
      PointLightComponent,
      this._pointLights,
      (light, transform) => ({ light, transform, screenPos: new Vector(0, 0), screenRadius: 0, visible: false }),
      (entry) => entry.light
    );
  }
  _initConeLights(world) {
    this._wireQuery(
      world,
      ConeLightComponent,
      this._coneLights,
      (light, transform) => ({ light, transform, screenPos: new Vector(0, 0), screenRadius: 0, visible: false }),
      (entry) => entry.light
    );
  }
  _initOccluders(world) {
    this._wireQuery(
      world,
      LightOccluderComponent,
      this._occluderEntries,
      (comp, transform) => ({
        comp,
        transform,
        cached: null,
        cachedLocalVerts: null,
        lastX: null,
        lastY: null,
        lastRotation: null,
        lastScaleX: null,
        lastScaleY: null
      }),
      (entry) => entry.comp
    );
  }
  _initCanvas(scene) {
    this._offscreen = document.createElement("canvas");
    this._offscreenCtx = this._offscreen.getContext("2d");
    const initialWidth = this._options.size?.width ?? this._engine.screen.resolution.width;
    const initialHeight = this._options.size?.height ?? this._engine.screen.resolution.height;
    this._offscreen.width = initialWidth;
    this._offscreen.height = initialHeight;
    this._lightingCanvas = new Canvas({
      width: initialWidth,
      height: initialHeight,
      draw: (ctx) => this._renderLightingCanvas(ctx)
    });
    if (this._options.screenElement) {
      if (true) {
        Logger.getInstance().debug("LightingSystem is using a provided ScreenElement, its position and size will not be managed");
      }
      this._lightingEntity = this._options.screenElement;
    } else {
      this._lightingEntity = new ScreenElement({
        name: "lighting",
        pos: this._options.pos ?? Vector.Zero,
        width: initialWidth,
        height: initialHeight,
        z: this._options.zIndex ?? this._engine.lighting.zIndex,
        coordPlane: CoordPlane.Screen,
        color: Color.Transparent
      });
      scene.add(this._lightingEntity);
    }
    this._lightingEntity.graphics.use(this._lightingCanvas);
  }
  onUpdate(elapsed) {
    const screen = this._engine.screen;
    this._lightingEntity.transform.coordPlane = CoordPlane.Screen;
    this._scene.camera._finalizeDrawTransform(this._engine.graphicsContext);
    if (!this._options.pos && !this._options.screenElement) {
      this._lightingEntity.pos = screen.unsafeArea.topLeft;
    }
    if (!this._options.size) {
      if (this._lightingCanvas.width !== screen.resolution.width || this._lightingCanvas.height !== screen.resolution.height) {
        const w = screen.resolution.width;
        const h = screen.resolution.height;
        this._lightingCanvas.width = w;
        this._lightingCanvas.height = h;
        if (this._lightingEntity.graphics.current) {
          this._lightingEntity.graphics.current.width = w;
          this._lightingEntity.graphics.current.height = h;
        }
        if (this._offscreen) {
          this._offscreen.width = w;
          this._offscreen.height = h;
        }
      }
    }
    this._lightingCanvas.rasterize();
  }
  /**
   * Writes the scene's effective ambient intensity/color into `dest` (avoids allocating a fresh
   * object every frame).
   */
  _computeAmbient(dest) {
    dest.intensity = this._options.ambientIntensity ?? this._engine.lighting.ambientIntensity;
    dest.color = this._options.ambientColor ?? this._engine.lighting.ambientColor;
  }
  _darknessFill(d, ambientIntensity, ambientColor) {
    const effectiveAlpha = Math.max(0, d.intensity - ambientIntensity);
    let color = d.color;
    if (ambientColor) {
      color = new Color(
        d.color.r + (ambientColor.r - d.color.r) * ambientIntensity,
        d.color.g + (ambientColor.g - d.color.g) * ambientIntensity,
        d.color.b + (ambientColor.b - d.color.b) * ambientIntensity
      );
    }
    return Color.fromRGB(color.r, color.g, color.b, effectiveAlpha).toRGBA();
  }
  _drawDarknessVeil(ctx, w, h, camera, ambientIntensity, ambientColor) {
    const roomClips = [];
    for (let i = 0; i < this._darknessEntries.length; i++) {
      const entry = this._darknessEntries[i];
      const d = entry.comp;
      if (d.width === Infinity || d.height === Infinity) {
        ctx.fillStyle = this._darknessFill(d, ambientIntensity, ambientColor);
        ctx.fillRect(0, 0, w, h);
        continue;
      }
      const clip = this._computeRoomClip(entry, camera);
      roomClips.push(clip);
      ctx.fillStyle = this._darknessFill(d, ambientIntensity, ambientColor);
      ctx.beginPath();
      pathRoomQuad(ctx, clip.screenCorners);
      ctx.fill();
    }
    return roomClips;
  }
  /**
   * Computes (and caches) a room darkness rect's world bounds and camera-rotated screen quad. Only
   * rebuilds when the room's world position/dimensions or the camera's finalized transform changed
   * since last frame - the screen quad depends on the camera's full transform (which also moves with
   * camera shake and fixed-update interpolation, not just pos/zoom/rotation), so the transform's
   * matrix components are the cache key.
   */
  _computeRoomClip(entry, camera) {
    const d = entry.comp;
    const pos = entry.transform.globalPos;
    const m = camera.transform.data;
    const lastM = entry.lastCameraMatrix;
    const unchanged = entry.cached && entry.lastCenterX === pos.x && entry.lastCenterY === pos.y && lastM !== null && lastM[0] === m[0] && lastM[1] === m[1] && lastM[2] === m[2] && lastM[3] === m[3] && lastM[4] === m[4] && lastM[5] === m[5] && entry.lastWidth === d.width && entry.lastHeight === d.height;
    if (unchanged) {
      return entry.cached;
    }
    const hw = d.width / 2;
    const hh = d.height / 2;
    const worldBounds = BoundingBox.fromDimension(d.width, d.height, Vector.Half, pos);
    const screenCorners = [
      camera.transform.multiply(new Vector(pos.x - hw, pos.y - hh)),
      camera.transform.multiply(new Vector(pos.x + hw, pos.y - hh)),
      camera.transform.multiply(new Vector(pos.x + hw, pos.y + hh)),
      camera.transform.multiply(new Vector(pos.x - hw, pos.y + hh))
    ];
    entry.cached = { worldBounds, screenCorners };
    entry.lastCenterX = pos.x;
    entry.lastCenterY = pos.y;
    if (!entry.lastCameraMatrix) {
      entry.lastCameraMatrix = new Float64Array(6);
    }
    entry.lastCameraMatrix.set(m);
    entry.lastWidth = d.width;
    entry.lastHeight = d.height;
    return entry.cached;
  }
  _inCameraView(cullBounds, worldPos, radius) {
    return cullBounds.left < worldPos.x + radius && worldPos.x - radius < cullBounds.right && cullBounds.top < worldPos.y + radius && worldPos.y - radius < cullBounds.bottom;
  }
  /**
   * Computes (once per frame, shared by the erase and tint passes) whether each light in `entries` is
   * enabled and within `cullBounds`, and its screen-space position/radius. Writes into each entry's
   * persistent `screenPos` in place rather than allocating a new Vector.
   */
  _updateLightVisibility(entries, cullBounds, camera) {
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const light = entry.light;
      if (!light.enabled || !this._inCameraView(cullBounds, entry.transform.globalPos, light.radius)) {
        entry.visible = false;
        continue;
      }
      entry.visible = true;
      camera.transform.multiply(entry.transform.globalPos, entry.screenPos);
      entry.screenRadius = light.radius * camera.zoom;
    }
  }
  /**
   * Computes (and caches) an occluder's world-space shadow geometry. Only re-projects through the
   * entity's transform when its position/rotation/scale or the component's shape/offset changed
   * since last frame — avoids rebuilding shadow geometry for static occluders every frame.
   */
  _computeOccluderGeometry(entry) {
    const xf = entry.transform.get();
    const pos = xf.globalPos;
    const rotation = xf.globalRotation;
    const scale = xf.globalScale;
    const localVerts = entry.comp.localVertices();
    const unchanged = entry.cached && entry.cachedLocalVerts === localVerts && entry.lastX === pos.x && entry.lastY === pos.y && entry.lastRotation === rotation && entry.lastScaleX === scale.x && entry.lastScaleY === scale.y;
    if (unchanged) {
      return entry.cached;
    }
    entry.cachedLocalVerts = localVerts;
    entry.lastX = pos.x;
    entry.lastY = pos.y;
    entry.lastRotation = rotation;
    entry.lastScaleX = scale.x;
    entry.lastScaleY = scale.y;
    if (entry.comp.shape.kind === "circle") {
      entry.cached = {
        kind: "circle",
        center: xf.apply(entry.comp.offset),
        radius: entry.comp.shape.radius * Math.min(Math.abs(scale.x), Math.abs(scale.y))
      };
    } else {
      entry.cached = {
        kind: "poly",
        verts: localVerts.map((v) => xf.apply(v))
      };
    }
    return entry.cached;
  }
  /**
   * True when the occluder's world geometry overlaps `bounds` expanded by `expand` on every side.
   * Shadows only matter for occluders within a light's radius, and visible light centers lie within
   * the cull bounds expanded by their own radius - so `expand` of twice the largest visible light
   * radius is conservative.
   */
  _occluderInRange(occ, bounds, expand) {
    if (occ.kind === "circle") {
      return bounds.left - expand < occ.center.x + occ.radius && occ.center.x - occ.radius < bounds.right + expand && bounds.top - expand < occ.center.y + occ.radius && occ.center.y - occ.radius < bounds.bottom + expand;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < occ.verts.length; i++) {
      const v = occ.verts[i];
      minX = Math.min(minX, v.x);
      minY = Math.min(minY, v.y);
      maxX = Math.max(maxX, v.x);
      maxY = Math.max(maxY, v.y);
    }
    return bounds.left - expand < maxX && minX < bounds.right + expand && bounds.top - expand < maxY && minY < bounds.bottom + expand;
  }
  _collectOccluders(cullBounds, maxLightRadius) {
    const occluders = [];
    for (let i = 0; i < this._occluderEntries.length; i++) {
      const entry = this._occluderEntries[i];
      if (!entry.comp.castShadows) {
        continue;
      }
      const occ = this._computeOccluderGeometry(entry);
      if (!this._occluderInRange(occ, cullBounds, 2 * maxLightRadius)) {
        continue;
      }
      occluders.push(occ);
    }
    return occluders;
  }
  /**
   * Transforms every occluder's (cached, world-space) geometry to screen space once for this frame,
   * so `_drawOccluderShadows` can reuse the same screen-space geometry for every light instead of
   * re-transforming it once per (light, occluder) pair. Also computes a screen-space bounding circle
   * per occluder so the shadow pass can cheaply skip (light, occluder) pairs that are out of range.
   */
  _collectScreenOccluders(camera, cullBounds, maxLightRadius) {
    const occluders = this._collectOccluders(cullBounds, maxLightRadius);
    const screenOccluders = [];
    for (let i = 0; i < occluders.length; i++) {
      const occ = occluders[i];
      if (occ.kind === "circle") {
        screenOccluders.push({
          kind: "circle",
          screenCenter: camera.transform.multiply(occ.center),
          screenRadius: occ.radius * camera.zoom
        });
      } else {
        const screenVerts = occ.verts.map((v) => camera.transform.multiply(v));
        const boundCenter = new Vector(0, 0);
        for (let j = 0; j < screenVerts.length; j++) {
          boundCenter.x += screenVerts[j].x;
          boundCenter.y += screenVerts[j].y;
        }
        boundCenter.x /= screenVerts.length;
        boundCenter.y /= screenVerts.length;
        let boundRadius = 0;
        for (let j = 0; j < screenVerts.length; j++) {
          boundRadius = Math.max(boundRadius, Vector.distance(boundCenter, screenVerts[j]));
        }
        screenOccluders.push({ kind: "poly", screenVerts, boundCenter, boundRadius });
      }
    }
    return screenOccluders;
  }
  _drawOccluderShadows(ctx, lightScreen, lightScreenRadius, occluders, reach) {
    const shadowNearOpacity = this._engine.lighting.shadowNearOpacity;
    const shadowMidOpacity = this._engine.lighting.shadowMidOpacity;
    for (let i = 0; i < occluders.length; i++) {
      const occ = occluders[i];
      if (occ.kind === "circle") {
        const dx = occ.screenCenter.x - lightScreen.x;
        const dy = occ.screenCenter.y - lightScreen.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const nearDist = Math.max(0, dist - occ.screenRadius);
        if (nearDist > lightScreenRadius) {
          continue;
        }
        const grad = ctx.createRadialGradient(lightScreen.x, lightScreen.y, nearDist, lightScreen.x, lightScreen.y, reach);
        grad.addColorStop(0, `rgba(0,0,0,${shadowNearOpacity})`);
        grad.addColorStop(SHADOW_MID_STOP, `rgba(0,0,0,${shadowMidOpacity})`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        drawShadowCircle(ctx, lightScreen, occ.screenCenter, occ.screenRadius, reach, grad);
      } else {
        const bdx = occ.boundCenter.x - lightScreen.x;
        const bdy = occ.boundCenter.y - lightScreen.y;
        if (Math.sqrt(bdx * bdx + bdy * bdy) - occ.boundRadius > lightScreenRadius) {
          continue;
        }
        const poly = shadowPolygon(lightScreen, occ.screenVerts, reach);
        if (poly.length < 3) {
          continue;
        }
        const nearDist = Vector.distance(poly[0], lightScreen);
        const grad = ctx.createRadialGradient(lightScreen.x, lightScreen.y, nearDist, lightScreen.x, lightScreen.y, reach);
        grad.addColorStop(0, `rgba(0,0,0,${shadowNearOpacity})`);
        grad.addColorStop(SHADOW_MID_STOP, `rgba(0,0,0,${shadowMidOpacity})`);
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(poly[0].x, poly[0].y);
        for (let j = 1; j < poly.length; j++) {
          ctx.lineTo(poly[j].x, poly[j].y);
        }
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  _paintPointGradient(c, screenPos, screenRadius, alpha) {
    const grad = c.createRadialGradient(screenPos.x, screenPos.y, 0, screenPos.x, screenPos.y, screenRadius);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(0.6, `rgba(255,255,255,${alpha * 0.6})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.arc(screenPos.x, screenPos.y, screenRadius, 0, Math.PI * 2);
    c.fill();
  }
  _paintConeGradient(c, screenPos, screenRadius, alpha, cone) {
    const softEdgeStart = Math.max(0, 1 - cone.softness);
    const grad = c.createRadialGradient(screenPos.x, screenPos.y, 0, screenPos.x, screenPos.y, screenRadius);
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`);
    grad.addColorStop(softEdgeStart * 0.7, `rgba(255,255,255,${alpha * 0.5})`);
    grad.addColorStop(softEdgeStart, `rgba(255,255,255,${alpha * 0.2})`);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(screenPos.x, screenPos.y);
    c.arc(screenPos.x, screenPos.y, screenRadius, cone.startAngle, cone.endAngle);
    c.closePath();
    c.fill();
  }
  /**
   * Draws a single light's shape into the offscreen scratch canvas, punches its occluder shadows
   * out of it (destination-out), then punches the scratch out of the darkness veil (lights erase
   * darkness).
   */
  _drawLight(ctx, screenPos, screenRadius, alpha, occluders, roomClips, w, h, camera, cone) {
    if (!this._offscreenCtx || !this._offscreen) {
      return;
    }
    this._offscreenCtx.clearRect(0, 0, w, h);
    const activeClip = findRoomClip(camera.inverse, screenPos, roomClips);
    if (activeClip) {
      this._offscreenCtx.save();
      this._offscreenCtx.beginPath();
      pathRoomQuad(this._offscreenCtx, activeClip.screenCorners);
      this._offscreenCtx.clip();
    }
    const shadowReach = activeClip ? Vector.distance(activeClip.screenCorners[0], activeClip.screenCorners[2]) : Math.sqrt(w ** 2 + h ** 2);
    this._offscreenCtx.globalCompositeOperation = "source-over";
    if (cone) {
      this._paintConeGradient(this._offscreenCtx, screenPos, screenRadius, alpha, cone);
    } else {
      this._paintPointGradient(this._offscreenCtx, screenPos, screenRadius, alpha);
    }
    this._offscreenCtx.globalCompositeOperation = "destination-out";
    this._drawOccluderShadows(this._offscreenCtx, screenPos, screenRadius, occluders, shadowReach);
    if (activeClip) {
      this._offscreenCtx.restore();
    }
    ctx.save();
    if (activeClip) {
      ctx.beginPath();
      pathRoomQuad(ctx, activeClip.screenCorners);
      ctx.clip();
    }
    ctx.globalCompositeOperation = "destination-out";
    ctx.drawImage(this._offscreen, 0, 0);
    ctx.restore();
  }
  /**
   * Paints the additive colored tint for a non-white light, clipped to its containing room rect
   */
  _drawColorTint(ctx, light, screenPos, camera, roomClips, wedge) {
    const activeClip = findRoomClip(camera.inverse, screenPos, roomClips);
    ctx.save();
    if (activeClip) {
      ctx.beginPath();
      pathRoomQuad(ctx, activeClip.screenCorners);
      ctx.clip();
    }
    ctx.globalCompositeOperation = "source-over";
    const screenRadius = light.radius * camera.zoom;
    const tintAlpha = light.currentIntensity * this._engine.lighting.tintAlphaFactor;
    const grad = ctx.createRadialGradient(screenPos.x, screenPos.y, 0, screenPos.x, screenPos.y, screenRadius);
    grad.addColorStop(0, Color.fromRGB(light.color.r, light.color.g, light.color.b, tintAlpha).toRGBA());
    grad.addColorStop(0.5, Color.fromRGB(light.color.r, light.color.g, light.color.b, tintAlpha * 0.4).toRGBA());
    grad.addColorStop(1, Color.fromRGB(light.color.r, light.color.g, light.color.b, 0).toRGBA());
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (wedge) {
      ctx.moveTo(screenPos.x, screenPos.y);
      ctx.arc(screenPos.x, screenPos.y, screenRadius, wedge.start, wedge.end);
      ctx.closePath();
    } else {
      ctx.arc(screenPos.x, screenPos.y, screenRadius, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.restore();
  }
  _drawPointLights(ctx, occluders, roomClips, w, h, camera) {
    for (let i = 0; i < this._pointLights.length; i++) {
      const entry = this._pointLights[i];
      if (!entry.visible) {
        continue;
      }
      this._drawLight(ctx, entry.screenPos, entry.screenRadius, entry.light.currentIntensity, occluders, roomClips, w, h, camera);
    }
  }
  _drawConeLights(ctx, occluders, roomClips, w, h, camera) {
    for (let i = 0; i < this._coneLights.length; i++) {
      const entry = this._coneLights[i];
      if (!entry.visible) {
        continue;
      }
      const light = entry.light;
      const halfAngle = light.angle / 2;
      const screenDirection = light.direction + entry.transform.globalRotation + camera.rotation;
      this._drawLight(ctx, entry.screenPos, entry.screenRadius, light.currentIntensity, occluders, roomClips, w, h, camera, {
        startAngle: screenDirection - halfAngle,
        endAngle: screenDirection + halfAngle,
        softness: light.softness
      });
    }
  }
  _drawColorTints(ctx, roomClips, camera) {
    for (let i = 0; i < this._pointLights.length; i++) {
      const entry = this._pointLights[i];
      if (!entry.visible || entry.light.color.equals(Color.White)) {
        continue;
      }
      this._drawColorTint(ctx, entry.light, entry.screenPos, camera, roomClips);
    }
    for (let i = 0; i < this._coneLights.length; i++) {
      const entry = this._coneLights[i];
      if (!entry.visible || entry.light.color.equals(Color.White)) {
        continue;
      }
      const light = entry.light;
      const halfAngle = light.angle / 2;
      const screenDirection = light.direction + entry.transform.globalRotation + camera.rotation;
      this._drawColorTint(ctx, light, entry.screenPos, camera, roomClips, {
        start: screenDirection - halfAngle,
        end: screenDirection + halfAngle
      });
    }
  }
  _renderLightingCanvas(ctx) {
    const camera = this._scene.camera;
    const w = this._lightingCanvas.width;
    const h = this._lightingCanvas.height;
    ctx.clearRect(0, 0, w, h);
    this._computeAmbient(this._ambientScratch);
    const roomClips = this._drawDarknessVeil(ctx, w, h, camera, this._ambientScratch.intensity, this._ambientScratch.color);
    const cullPadding = this._engine.lighting.cullPadding;
    const vp = this._engine.screen.getWorldBounds();
    const cullBounds = new BoundingBox(vp.left - cullPadding, vp.top - cullPadding, vp.right + cullPadding, vp.bottom + cullPadding);
    this._updateLightVisibility(this._pointLights, cullBounds, camera);
    this._updateLightVisibility(this._coneLights, cullBounds, camera);
    let maxLightRadius = 0;
    for (let i = 0; i < this._pointLights.length; i++) {
      if (this._pointLights[i].visible) {
        maxLightRadius = Math.max(maxLightRadius, this._pointLights[i].light.radius);
      }
    }
    for (let i = 0; i < this._coneLights.length; i++) {
      if (this._coneLights[i].visible) {
        maxLightRadius = Math.max(maxLightRadius, this._coneLights[i].light.radius);
      }
    }
    const occluders = this._collectScreenOccluders(camera, cullBounds, maxLightRadius);
    this._drawPointLights(ctx, occluders, roomClips, w, h, camera);
    this._drawConeLights(ctx, occluders, roomClips, w, h, camera);
    this._drawColorTints(ctx, roomClips, camera);
  }
}
export {
  LightingSystem
};
