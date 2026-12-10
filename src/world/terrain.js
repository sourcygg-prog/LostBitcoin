import * as THREE from 'three';
import { fbm, smoothstep, mulberry32, clamp } from '../core/utils.js';
import { snowTextures, barkTexture } from '../core/textures.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CABIN, SHED, ROAD_Z, LAKE, LAKE_PATH, CABIN_PATH, SHED_PATH, CAR } from './layout.js';

function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function distPath(px, pz, path) {
  let d = 1e9;
  for (let i = 0; i < path.length - 1; i++) d = Math.min(d, distSeg(px, pz, path[i][0], path[i][1], path[i + 1][0], path[i + 1][1]));
  return d;
}
function distRect(px, pz, minX, maxX, minZ, maxZ) {
  const dx = Math.max(minX - px, 0, px - maxX), dz = Math.max(minZ - pz, 0, pz - maxZ);
  return Math.hypot(dx, dz);
}

// Wie "frei" ist ein Ort (1 = Lichtung/Weg)
export function clearing(x, z) {
  let w = 0;
  w = Math.max(w, 1 - smoothstep(3, 11, distRect(x, z, CABIN.minX - 1, CABIN.maxX + 1, CABIN.minZ - 1, CABIN.maxZ + 3)));
  w = Math.max(w, 1 - smoothstep(2, 6, distRect(x, z, SHED.minX - 1, SHED.maxX + 1, SHED.minZ - 1, SHED.maxZ + 1)));
  w = Math.max(w, 1 - smoothstep(4.5, 8, Math.abs(z - ROAD_Z)));
  w = Math.max(w, 1 - smoothstep(1.6, 4.5, distPath(x, z, CABIN_PATH)));
  w = Math.max(w, 1 - smoothstep(6, 11, Math.hypot(x - 4, z - 33)));
  w = Math.max(w, 1 - smoothstep(1.4, 4, distPath(x, z, LAKE_PATH)));
  w = Math.max(w, 1 - smoothstep(1.4, 4, distPath(x, z, SHED_PATH)));
  return w;
}
export function onPath(x, z) {
  return Math.min(distPath(x, z, CABIN_PATH), distPath(x, z, LAKE_PATH), distPath(x, z, SHED_PATH));
}
export function lakeDist(x, z) { return Math.hypot(x - LAKE.x, z - LAKE.z); }

export function terrainHeight(x, z) {
  let h = (fbm(x * 0.022 + 10, z * 0.022 + 5, 4) - 0.5) * 6;
  h += (fbm(x * 0.09, z * 0.09, 2) - 0.5) * 0.6;
  const d = Math.hypot(x * 0.9, z);
  h += smoothstep(45, 110, d) * 26 * (0.55 + fbm(x * 0.03, z * 0.03, 3) * 0.9);
  // Straße läuft durch ein flaches Tal
  const road = (1 - smoothstep(4.5, 9, Math.abs(z - ROAD_Z))) * (1 - smoothstep(55, 80, Math.abs(x)));
  const flat = Math.max(
    1 - smoothstep(2, 12, distRect(x, z, CABIN.minX, CABIN.maxX, CABIN.minZ, CABIN.maxZ + 2.5)),
    1 - smoothstep(2, 7, distRect(x, z, SHED.minX, SHED.maxX, SHED.minZ, SHED.maxZ)),
    road,
    (1 - smoothstep(1, 5, distPath(x, z, CABIN_PATH))) * 0.85,
    (1 - smoothstep(1, 5, distPath(x, z, SHED_PATH))) * 0.85,
  );
  h = h * (1 - flat);
  const ld = lakeDist(x, z);
  const lakeW = 1 - smoothstep(LAKE.r - 2, LAKE.r + 4, ld);
  h = h * (1 - lakeW) + -1.5 * lakeW;
  return h;
}

export function surfaceAt(x, z) {
  if (lakeDist(x, z) < LAKE.r - 0.5) return 'ice';
  return 'snow';
}

export function buildTerrain(world, scene) {
  const SIZE = 300, SEG = 220;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = terrainHeight(x, z);
    pos.setY(i, y);
    // Wege: leicht festgetretener, dunklerer Schnee; Straße mit Spuren
    const p = onPath(x, z);
    const pathW = 1 - smoothstep(0.4, 1.6, p);
    const roadW = (1 - smoothstep(2.6, 3.6, Math.abs(z - ROAD_Z))) * (1 - smoothstep(70, 90, Math.abs(x)));
    let c = 1 - pathW * 0.12 - roadW * 0.12;
    const track = roadW * (Math.abs(Math.abs(z - ROAD_Z) - 0.8) < 0.28 ? 0.1 : 0);
    c -= track;
    const n = fbm(x * 0.3, z * 0.3, 2) * 0.06;
    colors[i * 3] = c - n; colors[i * 3 + 1] = c - n * 0.8; colors[i * 3 + 2] = c + 0.02;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const { map, normalMap } = snowTextures();
  map.repeat.set(SIZE / 4, SIZE / 4);
  normalMap.repeat.set(SIZE / 4, SIZE / 4);
  const mat = new THREE.MeshStandardMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.82, metalness: 0, vertexColors: true, color: 0xe8eef8 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  scene.add(mesh);
  world.heightFn = terrainHeight;
  world.surfaceFn = surfaceAt;
  return mesh;
}

// ---------- Himmel ----------
export function buildSky(scene, fogColor) {
  const uniforms = {
    uTime: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0.42, 0.5, 0.76).normalize() },
    uHorizon: { value: fogColor.clone() },
    uZenith: { value: new THREE.Color(0x03060d) },
    uAurora: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAurora; uniform vec3 uMoonDir, uHorizon, uZenith;
      varying vec3 vDir;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=noise(p)*a; p*=2.02; a*=0.5;} return s; }
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uZenith, pow(h, 0.45));
        // Sterne
        vec3 sp = d * 260.0;
        vec3 cell = floor(sp);
        float st = hash(cell);
        float star = step(0.9965, st) * smoothstep(0.6, 0.0, length(fract(sp) - 0.5)) * (0.6 + 0.4 * sin(uTime * (1.0 + st * 4.0) + st * 50.0));
        // Wolken
        vec3 cp = vec3(d.xz / (d.y + 0.15) * 1.6, 0.0) + vec3(uTime * 0.012, uTime * 0.004, uTime * 0.01);
        float cl = smoothstep(0.38, 0.78, fbm(cp)) * (1.0 - uAurora * 0.9);
        col += star * vec3(0.9, 0.95, 1.0) * smoothstep(0.05, 0.3, h) * (1.0 - cl);
        // Mond
        float md = max(dot(d, uMoonDir), 0.0);
        float disc = smoothstep(0.9993, 0.99955, md);
        float glow = pow(md, 60.0) * 0.35 + pow(md, 8.0) * 0.08;
        vec3 moonCol = vec3(0.85, 0.9, 1.0);
        col += moonCol * disc * 2.6 * (1.0 - cl * 0.8);
        col += moonCol * glow * (1.0 - cl * 0.3);
        vec3 cloudCol = mix(vec3(0.07, 0.09, 0.13), vec3(0.32, 0.36, 0.44), pow(md, 6.0));
        col = mix(col, cloudCol, cl * 0.85 * smoothstep(-0.05, 0.25, h));
        // Nordlicht: Vorhänge im Norden (-Z), langsam wogend, mit feinen senkrechten Strahlen
        if (uAurora > 0.002 && d.y > -0.02) {
          float az = atan(d.x, -d.z);
          float el = asin(clamp(d.y, -1.0, 1.0));
          float front = smoothstep(2.2, 0.4, abs(az));
          vec3 aur = vec3(0.0);
          for (int k = 0; k < 3; k++) {
            float fk = float(k);
            float base = 0.36 + fk * 0.15 + 0.09 * sin(az * 2.1 + fk * 1.7 + uTime * 0.05) + 0.05 * sin(az * 5.3 - uTime * 0.09 + fk * 2.3);
            float rel = el - base;
            float lower = smoothstep(-0.02, 0.03, rel);
            float upper = exp(-max(rel, 0.0) * (3.6 + fk * 1.8));
            float rays = 0.45 + 0.55 * noise(vec3(az * 26.0 + fk * 13.0, uTime * 0.22, fk));
            rays *= 0.55 + 0.45 * noise(vec3(az * 6.0 - uTime * 0.1, fk * 3.0, 1.0));
            vec3 c = mix(vec3(0.12, 1.0, 0.5), vec3(0.62, 0.28, 0.95), smoothstep(0.02, 0.3, rel));
            aur += c * lower * upper * rays * (1.0 - fk * 0.25);
          }
          col += aur * uAurora * front * 1.0 * smoothstep(-0.02, 0.08, d.y);
          col += vec3(0.02, 0.07, 0.04) * uAurora * front * smoothstep(0.5, 0.0, h);
        }
        col = mix(col, uHorizon, smoothstep(0.18, 0.0, h) * (1.0 - uAurora * 0.5));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 48, 24), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  scene.add(sky);
  return sky;
}

// ---------- Bäume ----------
function pineGeometry(seed) {
  const rnd = mulberry32(seed);
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.24, 2.6, 8);
  trunk.translate(0, 1.3, 0);
  paint(trunk, [0.2, 0.13, 0.08], [0.2, 0.13, 0.08]);
  parts.push(trunk.toNonIndexed());
  const tiers = 7;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 2.0 * Math.pow(1 - t * 0.85, 1.1) * (0.9 + rnd() * 0.2) + 0.15;
    const h = 1.9 * (1 - t * 0.4);
    const seg = 14;
    const g = new THREE.ConeGeometry(r, h, seg, 2, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k);
      if (y > h / 2 - 0.01) continue;
      const ang = Math.atan2(p.getZ(k), p.getX(k));
      const idx = Math.round(((ang + Math.PI) / (Math.PI * 2)) * seg);
      // gezackte Astspitzen
      const spike = y < -h / 2 + 0.01 ? (idx % 2 ? 1.0 : 0.72) * (0.92 + rnd() * 0.16) : 0.93 + rnd() * 0.1;
      p.setX(k, p.getX(k) * spike); p.setZ(k, p.getZ(k) * spike);
      if (y < -h / 2 + 0.01) p.setY(k, y - (idx % 2 ? 0.28 : 0.05) - rnd() * 0.15);
    }
    g.computeVertexNormals();
    g.rotateY(rnd() * Math.PI);
    g.translate(0, 1.9 + i * 1.05 + h / 2, 0);
    paint(g, [0.035, 0.085, 0.06], [0.8, 0.85, 0.92], 0.62);
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts);
}
function paint(g, base, snow, thr = 0.35) {
  const n = g.attributes.normal, cnt = g.attributes.position.count;
  const col = new Float32Array(cnt * 3);
  for (let i = 0; i < cnt; i++) {
    const up = n.getY(i);
    const s = smoothstep(thr, thr + 0.3, up) * (0.75 + Math.random() * 0.25);
    const v = 0.85 + Math.random() * 0.25;
    col[i * 3] = (base[0] + (snow[0] - base[0]) * s) * v;
    col[i * 3 + 1] = (base[1] + (snow[1] - base[1]) * s) * v;
    col[i * 3 + 2] = (base[2] + (snow[2] - base[2]) * s) * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
}

// Vereinfachter Baum für die Ferne (≈ 1/8 der Dreiecke)
function pineGeometryLow(seed) {
  const rnd = mulberry32(seed + 100);
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.1, 0.24, 2.6, 5, 1, true);
  trunk.translate(0, 1.3, 0);
  paint(trunk, [0.2, 0.13, 0.08], [0.2, 0.13, 0.08]);
  parts.push(trunk.toNonIndexed());
  const tiers = 3;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const r = 2.1 * Math.pow(1 - t * 0.8, 1.1) + 0.15;
    const h = 3.4 * (1 - t * 0.3);
    const g = new THREE.ConeGeometry(r, h, 7, 1, true);
    g.rotateY(rnd() * Math.PI);
    g.translate(0, 1.9 + i * 2.35 + h / 2, 0);
    paint(g, [0.035, 0.085, 0.06], [0.8, 0.85, 0.92], 0.62);
    parts.push(g.toNonIndexed());
  }
  return mergeGeometries(parts);
}

export function buildForest(world, scene, density = 1) {
  const rnd = mulberry32(1337);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide });
  const hi = [pineGeometry(1), pineGeometry(2), pineGeometry(3)];
  const lo = [pineGeometryLow(1), pineGeometryLow(2), pineGeometryLow(3)];
  const total = Math.floor(1400 * density);
  // Bäume in Raster-Zellen einsortieren: jede Zelle wird einzeln weggeschnitten (Frustum)
  // und wechselt je nach Entfernung zwischen detailliert, einfach und unsichtbar (im Nebel).
  const CH = 26;
  const chunks = new Map();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let placed = 0, tries = 0;
  while (placed < total && tries < total * 12) {
    tries++;
    const r = 8 + Math.sqrt(rnd()) * 115;
    const a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const cw = clearing(x, z);
    if (cw > 0.05 && rnd() < cw * 1.6) continue;
    if (lakeDist(x, z) < LAKE.r + 2.5) continue;
    if (Math.hypot(x - CAR.x, z - CAR.z) < 6) continue;
    const y = terrainHeight(x, z);
    const sc = 0.75 + rnd() * 0.75 + (r > 50 ? 0.3 : 0);
    const rot = rnd() * Math.PI * 2;
    const sx = sc * (0.9 + rnd() * 0.2), sz = sc * (0.9 + rnd() * 0.2);
    const v = Math.floor(rnd() * 3);
    const ci = Math.floor(x / CH), cj = Math.floor(z / CH), key = ci + ',' + cj;
    if (!chunks.has(key)) chunks.set(key, { cx: (ci + 0.5) * CH, cz: (cj + 0.5) * CH, lists: [[], [], []] });
    const c = chunks.get(key);
    p.set(x - c.cx, y - 0.2, z - c.cz);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
    s.set(sx, sc, sz);
    m.compose(p, q, s);
    c.lists[v].push(m.clone());
    placed++;
    // Stamm-Kollision für nahe Bäume
    if (r < 70) world.addCollider(x - 0.3 * sc, x + 0.3 * sc, z - 0.3 * sc, z + 0.3 * sc, y - 1, y + 6, 'tree');
  }
  const forest = new THREE.Group();
  forest.name = 'forest';
  const mk = (geo, list, cast) => {
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((mm, k) => inst.setMatrixAt(k, mm));
    inst.castShadow = cast; inst.receiveShadow = true;
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    inst.matrixAutoUpdate = false;
    return inst;
  };
  for (const c of chunks.values()) {
    const lod = new THREE.LOD();
    lod.position.set(c.cx, terrainHeight(c.cx, c.cz), c.cz);
    const gHi = new THREE.Group(), gLo = new THREE.Group();
    c.lists.forEach((list, v) => {
      if (!list.length) return;
      gHi.add(mk(hi[v], list, true));
      gLo.add(mk(lo[v], list, true));
    });
    lod.addLevel(gHi, 0);
    lod.addLevel(gLo, 40);
    lod.addLevel(new THREE.Group(), 100);
    lod.updateMatrix();
    lod.matrixAutoUpdate = false;
    forest.add(lod);
  }
  scene.add(forest);

  // Felsen
  const rockGeo = new THREE.DodecahedronGeometry(1, 1);
  const rp = rockGeo.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(rp, i);
    v.multiplyScalar(0.8 + fbm(v.x * 2 + 5, v.z * 2 + v.y, 2) * 0.5);
    rp.setXYZ(i, v.x, v.y * 0.7, v.z);
  }
  rockGeo.computeVertexNormals();
  paint(rockGeo, [0.22, 0.22, 0.24], [0.85, 0.88, 0.93]);
  const rocks = [];
  for (let i = 0; i < 160; i++) {
    const r = 9 + rnd() * 90, a = rnd() * Math.PI * 2;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (clearing(x, z) > 0.3 || lakeDist(x, z) < LAKE.r + 1) continue;
    const sc = 0.3 + rnd() * rnd() * 2.2;
    m.compose(new THREE.Vector3(x, terrainHeight(x, z) - sc * 0.2, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 0.4, rnd() * 6, rnd() * 0.4)), new THREE.Vector3(sc, sc, sc));
    rocks.push(m.clone());
    if (sc > 0.6 && r < 70) world.addCollider(x - sc * 0.8, x + sc * 0.8, z - sc * 0.8, z + sc * 0.8, -50, terrainHeight(x, z) + sc * 0.5, 'rock');
  }
  const rockMesh = new THREE.InstancedMesh(rockGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), rocks.length);
  rocks.forEach((mm, k) => rockMesh.setMatrixAt(k, mm));
  rockMesh.castShadow = rockMesh.receiveShadow = true;
  rockMesh.computeBoundingSphere();
  scene.add(rockMesh);
}

// ---------- Schneefall ----------
export function buildSnowfall(scene, count, excludeBoxes) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count);
  const BOX = new THREE.Vector3(44, 24, 44);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.random() * BOX.x; pos[i * 3 + 1] = Math.random() * BOX.y; pos[i * 3 + 2] = Math.random() * BOX.z;
    rnd[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
  const boxes = excludeBoxes.map((b) => new THREE.Vector4(b[0], b[1], b[2], b[3]));
  while (boxes.length < 4) boxes.push(new THREE.Vector4(1e5, 1e5, 1e5, 1e5));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() }, uBox: { value: BOX },
      uWind: { value: new THREE.Vector2(1.6, 0.6) }, uExcl: { value: boxes }, uPixel: { value: 1 },
      uFogDensity: { value: 0.03 },
    },
    vertexShader: /* glsl */ `
      attribute float aRnd;
      uniform float uTime, uPixel; uniform vec3 uCam, uBox; uniform vec2 uWind; uniform vec4 uExcl[4];
      varying float vAlpha;
      void main(){
        vec3 p = position;
        float fall = 1.1 + aRnd * 0.9;
        p.y -= uTime * fall;
        p.x += uTime * uWind.x * (0.7 + aRnd * 0.6) + sin(uTime * (0.8 + aRnd) + aRnd * 40.0) * 0.6;
        p.z += uTime * uWind.y + cos(uTime * (0.6 + aRnd) + aRnd * 20.0) * 0.6;
        // um die Kamera herum wiederholen
        p = mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5 + uCam;
        float inside = 0.0;
        for(int i=0;i<4;i++){ vec4 b = uExcl[i]; if(p.x>b.x && p.x<b.y && p.z>b.z && p.z<b.w && p.y < 6.5) inside = 1.0; }
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.06 + aRnd * 0.05) * 600.0 * uPixel / max(dist, 0.1);
        vAlpha = (1.0 - inside) * smoothstep(0.3, 1.5, dist) * (1.0 - smoothstep(14.0, 22.0, dist)) * (0.35 + aRnd * 0.45);
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.75, 0.8, 0.9) * a, a);
      }
    `,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  return pts;
}

export { barkTexture };
