import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Weltkontext: Kollision, Böden, Interaktionen, Referenzen auf animierbare Objekte
export class World {
  constructor(scene) {
    this.scene = scene;
    this.colliders = [];
    this.floors = [];
    this.interactables = [];
    this.occluders = [];
    this.indoorZones = [];
    this.refs = {};
    this.updaters = [];
    this.heightFn = () => 0;
  }

  addCollider(minX, maxX, minZ, maxZ, minY = -50, maxY = 50, tag = '') {
    const c = { minX: Math.min(minX, maxX), maxX: Math.max(minX, maxX), minZ: Math.min(minZ, maxZ), maxZ: Math.max(minZ, maxZ), minY, maxY, enabled: true, tag };
    this.colliders.push(c);
    return c;
  }

  // Box-Kollider aus einem Mesh (Weltkoordinaten)
  colliderFromObject(obj, pad = 0, tag = '') {
    obj.updateWorldMatrix(true, true);
    const b = new THREE.Box3().setFromObject(obj);
    return this.addCollider(b.min.x - pad, b.max.x + pad, b.min.z - pad, b.max.z + pad, b.min.y, b.max.y, tag);
  }

  addFloor(minX, maxX, minZ, maxZ, y, surface = 'wood', priority = 0) {
    this.floors.push({ minX, maxX, minZ, maxZ, y, surface, priority });
    this.floors.sort((a, b) => b.priority - a.priority);
  }

  floorAt(x, z, footY = Infinity) {
    let best = null;
    for (const f of this.floors) {
      if (x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ) {
        if (f.y > footY + 0.5) continue; // Boden über dem Spieler (z. B. Decke) ignorieren
        if (!best || f.priority > best.priority || (f.priority === best.priority && f.y > best.y)) best = f;
      }
    }
    const t = this.heightFn(x, z);
    if (best && best.y >= t - 0.05) return { y: best.y, surface: best.surface };
    return { y: t, surface: this.surfaceFn ? this.surfaceFn(x, z) : 'snow' };
  }

  addIndoorZone(minX, maxX, minZ, maxZ, name) { this.indoorZones.push({ minX, maxX, minZ, maxZ, name }); }
  zoneAt(x, z) {
    for (const r of this.indoorZones) if (x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) return r.name;
    return null;
  }

  // def: { id, prompt(): string|null, use(), hold?: seconds, range? }
  interactive(obj, def) {
    obj.traverse((o) => { o.userData.interact = def; });
    def.object = obj;
    this.interactables.push(obj);
    return def;
  }

  onUpdate(fn) { this.updaters.push(fn); }
  update(dt, t) { for (const fn of this.updaters) fn(dt, t); }

  // Fasst unbewegliche Meshes mit gleichem Material zu wenigen großen Meshes zusammen.
  // „Anker“ sind alle Objekte, die in refs stehen oder interaktiv sind – sie können sich bewegen
  // oder ausgeblendet werden. Meshes werden nur mit Geschwistern desselben Ankers zusammengelegt
  // (im lokalen Raum des Ankers), statische Welt-Meshes zusätzlich pro Raster-Zelle.
  mergeStatic(root, protectedMats = [], cell = 14) {
    const anchors = new Set();
    const keepMats = new Set(protectedMats);
    const seen = new Set();
    const scan = (v, depth) => {
      if (!v || typeof v !== 'object' || depth > 4 || seen.has(v)) return;
      seen.add(v);
      if (v.isObject3D) { anchors.add(v); return; }
      if (v.isMaterial) { keepMats.add(v); return; }
      if (v.isTexture || v.isBufferGeometry || v instanceof HTMLCanvasElement) return;
      for (const k of Object.keys(v)) scan(v[k], depth + 1);
    };
    scan(this.refs, 0);
    for (const o of this.interactables) anchors.add(o);
    root.traverse((o) => { if (o.isMesh && anchors.has(o)) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => keepMats.add(m)); });

    // 1) Identische Materialien vereinheitlichen
    const sig = (m) => [m.type, m.color && m.color.getHex(), m.roughness, m.metalness, m.emissive && m.emissive.getHex(), m.emissiveIntensity,
      m.map && m.map.uuid, m.normalMap && m.normalMap.uuid, m.roughnessMap && m.roughnessMap.uuid, m.side, m.transparent, m.opacity,
      m.depthWrite, m.flatShading, m.vertexColors, m.alphaTest, m.normalScale && m.normalScale.x, m.visible, m.colorWrite, m.toneMapped, m.fog].join('|');
    const canon = new Map();
    root.traverse((o) => {
      if (!o.isMesh || anchors.has(o) || Array.isArray(o.material) || keepMats.has(o.material) || o.material.isShaderMaterial) return;
      const k = sig(o.material);
      if (!canon.has(k)) canon.set(k, o.material);
      else o.material = canon.get(k);
    });

    // 2) Meshes gruppieren
    root.updateMatrixWorld(true);
    const groups = new Map();
    const occl = new Set(this.occluders);
    const tmp = new THREE.Vector3();
    const inv = new THREE.Matrix4();
    root.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.children.length || anchors.has(m)) return;
      if (m.userData.noMerge || Array.isArray(m.material) || m.material.isShaderMaterial) return;
      if (m.raycast !== THREE.Mesh.prototype.raycast && !occl.has(m)) return;
      if (!m.visible || m.matrixWorld.determinant() < 0) return;
      const g = m.geometry;
      if (g.morphAttributes && Object.keys(g.morphAttributes).length) return;
      // nächster Anker oberhalb (oder die Wurzel); unsichtbare Zwischenebenen ausschließen
      let a = m.parent, hidden = false;
      while (a && a !== root && !anchors.has(a)) { if (!a.visible) hidden = true; a = a.parent; }
      if (hidden || !a) return;
      const attrs = Object.keys(g.attributes).sort().join(',');
      let cellKey = '';
      if (a === root) { m.getWorldPosition(tmp); cellKey = Math.floor(tmp.x / cell) + ',' + Math.floor(tmp.z / cell); }
      const key = [a.uuid, m.material.uuid, attrs, g.index ? 'i' : 'n', m.castShadow, m.receiveShadow, m.renderOrder, m.userData.interact ? m.userData.interact.id : '', cellKey].join('|');
      if (!groups.has(key)) groups.set(key, { anchor: a, list: [] });
      groups.get(key).list.push(m);
    });

    // 3) Zusammenführen
    let removed = 0, created = 0;
    const gone = new Set();
    for (const { anchor, list } of groups.values()) {
      if (list.length < 2) continue;
      inv.copy(anchor.matrixWorld).invert();
      const geos = list.map((m) => {
        const g = m.geometry.clone();
        g.clearGroups();
        g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
        return g;
      });
      const merged = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const first = list[0];
      const mesh = new THREE.Mesh(merged, first.material);
      mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow;
      mesh.renderOrder = first.renderOrder;
      if (first.userData.interact) mesh.userData.interact = first.userData.interact;
      mesh.name = 'merged';
      anchor.add(mesh);
      mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
      created++;
      let wasOccluder = false;
      for (const m of list) {
        if (occl.has(m)) wasOccluder = true;
        m.parent.remove(m);
        gone.add(m);
        removed++;
      }
      if (wasOccluder) this.occluders.push(mesh);
    }
    this.occluders = this.occluders.filter((o) => !gone.has(o));
    // Unbewegliche Objekte brauchen keine Matrix-Neuberechnung pro Frame
    root.traverse((o) => {
      if (o === root || anchors.has(o) || o.isLight || o.isCamera) return;
      if (o.isMesh || o.isGroup) { o.updateMatrix(); o.matrixAutoUpdate = false; }
    });
    return { removed, created };
  }
}

// ---------- Geometrie-Helfer ----------
const _matCache = new Map();
export function stdMat(key, params) {
  if (!_matCache.has(key)) _matCache.set(key, new THREE.MeshStandardMaterial(params));
  return _matCache.get(key);
}

// Box mit welt-skalierten UVs (Texturen kacheln unabhängig von der Größe)
export function boxGeo(w, h, d, uvScale = 1) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uvScale) {
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) {
      for (let v = 0; v < 4; v++) {
        const i = f * 4 + v;
        uv.setXY(i, uv.getX(i) * dims[f][0] / uvScale, uv.getY(i) * dims[f][1] / uvScale);
      }
    }
  }
  return g;
}

export function box(parent, w, h, d, mat, x, y, z, { ry = 0, rx = 0, rz = 0, cast = true, receive = true, uv = 1, name } = {}) {
  const m = new THREE.Mesh(boxGeo(w, h, d, uv), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast; m.receiveShadow = receive;
  if (name) m.name = name;
  parent.add(m);
  return m;
}

export function cyl(parent, rt, rb, h, mat, x, y, z, { seg = 16, rx = 0, ry = 0, rz = 0, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
}

// Wand entlang einer Achse mit Öffnungen (Türen/Fenster).
// axis 'x': Wand verläuft entlang x bei z = c, von a bis b. axis 'z': entlang z bei x = c.
export function buildWall(world, parent, { axis, c, a, b, y0, height, thickness, mats, openings = [], uv = 1.2, collide = true }) {
  const len = b - a;
  const ops = openings.map((o) => ({ ...o, s: o.at - o.width / 2 - a, e: o.at + o.width / 2 - a })).sort((p, q) => p.s - q.s);
  const segs = [];
  let cur = 0;
  for (const o of ops) {
    if (o.s > cur) segs.push({ s: cur, e: o.s, bottom: 0, top: height });
    if (o.bottom > 0) segs.push({ s: o.s, e: o.e, bottom: 0, top: o.bottom });
    if (o.top < height) segs.push({ s: o.s, e: o.e, bottom: o.top, top: height });
    cur = o.e;
  }
  if (cur < len) segs.push({ s: cur, e: len, bottom: 0, top: height });

  const layers = mats.length === 2 ? [{ m: mats[0], off: -thickness / 4, t: thickness / 2 }, { m: mats[1], off: thickness / 4, t: thickness / 2 }] : [{ m: mats[0], off: 0, t: thickness }];
  const meshes = [];
  for (const sgm of segs) {
    const l = sgm.e - sgm.s, h = sgm.top - sgm.bottom;
    if (l <= 0.001 || h <= 0.001) continue;
    const mid = a + (sgm.s + sgm.e) / 2, ym = y0 + (sgm.bottom + sgm.top) / 2;
    for (const L of layers) {
      const m = axis === 'x'
        ? box(parent, l, h, L.t, L.m, mid, ym, c + L.off, { uv })
        : box(parent, L.t, h, l, L.m, c + L.off, ym, mid, { uv });
      meshes.push(m);
      world.occluders.push(m);
    }
  }
  if (collide) {
    // Kollider: alles außer Türöffnungen
    let s = 0;
    const doors = ops.filter((o) => o.bottom <= 0.01);
    const ranges = [];
    for (const d of doors) { ranges.push([s, d.s]); s = d.e; }
    ranges.push([s, len]);
    for (const [r0, r1] of ranges) {
      if (r1 - r0 < 0.01) continue;
      const t = thickness / 2 + 0.02;
      if (axis === 'x') world.addCollider(a + r0, a + r1, c - t, c + t, y0 - 0.5, y0 + height);
      else world.addCollider(c - t, c + t, a + r0, a + r1, y0 - 0.5, y0 + height);
    }
  }
  return meshes;
}
