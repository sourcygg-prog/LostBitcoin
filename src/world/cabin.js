import * as THREE from 'three';
import { box, cyl, buildWall, boxGeo } from './world.js';
import { materials } from './materials.js';
import { makeCard, makeNote, hitBox, addSparkle } from './props.js';
import { FLOOR_Y as F, CABIN } from './layout.js';
import { drawTexture, rugTexture, paperBackground, HAND_FONT } from '../core/textures.js';
import { mulberry32 } from '../core/utils.js';

const H = CABIN.wallH;
const TOP = F + H;

export function makeDoor(world, parent, { axis, at, c, width = 0.95, height = 2.08, hingeSide = -1, openAngle = Math.PI / 2, mat, name, y0 = F }) {
  const F = y0;
  const M = materials();
  const pivot = new THREE.Group();
  const leafMat = mat || M.darkWood;
  let leaf;
  if (axis === 'x') {
    pivot.position.set(at + hingeSide * width / 2, F, c);
    leaf = box(pivot, width - 0.03, height - 0.02, 0.05, leafMat, -hingeSide * (width / 2), height / 2, 0, { uv: 1 });
    // Kassetten
    for (const s of [-1, 1]) {
      box(leaf, width * 0.6, 0.6, 0.012, leafMat, 0, 0.45, s * 0.03, { uv: 1 });
      box(leaf, width * 0.6, 0.6, 0.012, leafMat, 0, -0.35, s * 0.03, { uv: 1 });
      const h = cyl(leaf, 0.02, 0.02, 0.12, M.brass, hingeSide * (width / 2 - 0.12), -0.05, s * 0.06, { rx: Math.PI / 2, seg: 8 });
      h.castShadow = false;
    }
  } else {
    pivot.position.set(c, F, at + hingeSide * width / 2);
    leaf = box(pivot, 0.05, height - 0.02, width - 0.03, leafMat, 0, height / 2, -hingeSide * (width / 2), { uv: 1 });
    for (const s of [-1, 1]) {
      box(leaf, 0.012, 0.6, width * 0.6, leafMat, s * 0.03, 0.45, 0, { uv: 1 });
      box(leaf, 0.012, 0.6, width * 0.6, leafMat, s * 0.03, -0.35, 0, { uv: 1 });
      cyl(leaf, 0.02, 0.02, 0.12, M.brass, s * 0.06, -0.05, hingeSide * (width / 2 - 0.12), { rz: Math.PI / 2, seg: 8 });
    }
  }
  parent.add(pivot);
  const collider = axis === 'x'
    ? world.addCollider(at - width / 2, at + width / 2, c - 0.08, c + 0.08, F - 0.5, F + height, 'door')
    : world.addCollider(c - 0.08, c + 0.08, at - width / 2, at + width / 2, F - 0.5, F + height, 'door');
  // Zarge
  const M2 = M.darkWood;
  if (axis === 'x') {
    box(parent, 0.08, height + 0.08, 0.3, M2, at - width / 2 - 0.04, F + height / 2, c, { uv: 1 });
    box(parent, 0.08, height + 0.08, 0.3, M2, at + width / 2 + 0.04, F + height / 2, c, { uv: 1 });
    box(parent, width + 0.16, 0.08, 0.3, M2, at, F + height + 0.04, c, { uv: 1 });
  } else {
    box(parent, 0.3, height + 0.08, 0.08, M2, c, F + height / 2, at - width / 2 - 0.04, { uv: 1 });
    box(parent, 0.3, height + 0.08, 0.08, M2, c, F + height / 2, at + width / 2 + 0.04, { uv: 1 });
    box(parent, 0.3, 0.08, width + 0.16, M2, c, F + height + 0.04, at, { uv: 1 });
  }
  const door = { pivot, leaf, collider, open: false, openAngle, name, pos: new THREE.Vector3(axis === 'x' ? at : c, F + 1, axis === 'x' ? c : at) };
  return door;
}

function addWindow(parent, axis, c, at, width, bottom, top) {
  const M = materials();
  const h = top - bottom, y = F + (bottom + top) / 2;
  const f = 0.06;
  if (axis === 'x') {
    box(parent, width, h, 0.02, M.glass, at, y, c, { cast: false, receive: false, uv: 0 });
    box(parent, width + 0.1, f, 0.3, M.darkWood, at, F + bottom - f / 2, c, { uv: 1 });
    box(parent, width + 0.1, f, 0.3, M.darkWood, at, F + top + f / 2, c, { uv: 1 });
    box(parent, f, h, 0.3, M.darkWood, at - width / 2 - f / 2, y, c, { uv: 1 });
    box(parent, f, h, 0.3, M.darkWood, at + width / 2 + f / 2, y, c, { uv: 1 });
    box(parent, 0.04, h, 0.06, M.darkWood, at, y, c, { uv: 1 });
    box(parent, width, 0.04, 0.06, M.darkWood, at, y + 0.1, c, { uv: 1 });
  } else {
    box(parent, 0.02, h, width, M.glass, c, y, at, { cast: false, receive: false, uv: 0 });
    box(parent, 0.3, f, width + 0.1, M.darkWood, c, F + bottom - f / 2, at, { uv: 1 });
    box(parent, 0.3, f, width + 0.1, M.darkWood, c, F + top + f / 2, at, { uv: 1 });
    box(parent, 0.3, h, f, M.darkWood, c, y, at - width / 2 - f / 2, { uv: 1 });
    box(parent, 0.3, h, f, M.darkWood, c, y, at + width / 2 + f / 2, { uv: 1 });
    box(parent, 0.06, h, 0.04, M.darkWood, c, y, at, { uv: 1 });
    box(parent, 0.06, 0.04, width, M.darkWood, c, y + 0.1, at, { uv: 1 });
  }
}

function ceilingLamp(world, parent, x, z, lights) {
  const M = materials();
  cyl(parent, 0.005, 0.005, 0.45, M.black, x, TOP - 0.22, z, { seg: 4, cast: false });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.2, 20, 1, true), M.darkMetal);
  shade.position.set(x, TOP - 0.5, z);
  shade.material.side = THREE.DoubleSide;
  parent.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), M.lampOff);
  bulb.position.set(x, TOP - 0.57, z);
  parent.add(bulb);
  const l = new THREE.PointLight(0xffc98a, 0, 11, 1.6);
  l.position.set(x, TOP - 0.68, z);
  parent.add(l);
  lights.push({ light: l, target: 9 });
  return l;
}

export function buildCabin(world, scene) {
  const M = materials();
  const g = new THREE.Group();
  g.name = 'cabin';
  scene.add(g);
  const refs = world.refs;
  const cabinLights = [];
  refs.cabinLights = cabinLights;
  const occl = (m) => { world.occluders.push(m); return m; };

  // ---------- Fundament, Boden, Decke ----------
  box(g, 12.4, F + 0.5, 10.4, M.stone, 0, (F - 0.5) / 2 - 0.02, 0, { uv: 1.5 });
  occl(box(g, 11.9, 0.04, 9.9, M.floor, 0, F - 0.02, 0, { uv: 2.2, cast: false }));
  occl(box(g, 12, 0.1, 10, M.ceiling, 0, TOP + 0.05, 0, { uv: 2.5 }));
  for (let x = -5.25; x <= 5.3; x += 1.5) box(g, 0.14, 0.18, 9.8, M.darkWood, x, TOP - 0.09, 0, { uv: 1.5 });
  world.addFloor(-6, 6, -5, 5, F, 'wood', 1);

  // ---------- Außenwände ----------
  const T = 0.26;
  buildWall(world, g, { axis: 'x', c: 5, a: -6.13, b: 6.13, y0: F, height: H, thickness: T, mats: [M.wall, M.logs], uv: 2.4,
    openings: [{ at: 0, width: 1.0, bottom: 0, top: 2.1 }, { at: -3.6, width: 1.3, bottom: 0.95, top: 2.05 }, { at: 3.6, width: 1.3, bottom: 0.95, top: 2.05 }] });
  buildWall(world, g, { axis: 'x', c: -5, a: -6.13, b: 6.13, y0: F, height: H, thickness: T, mats: [M.logs, M.wall], uv: 2.4,
    openings: [{ at: -3, width: 1.2, bottom: 0.95, top: 2.05 }, { at: 3, width: 1.2, bottom: 0.95, top: 2.05 }] });
  buildWall(world, g, { axis: 'z', c: -6, a: -5, b: 5, y0: F, height: H, thickness: T, mats: [M.logs, M.wall], uv: 2.4,
    openings: [{ at: -2.5, width: 1.2, bottom: 0.95, top: 2.05 }] });
  buildWall(world, g, { axis: 'z', c: 6, a: -5, b: 5, y0: F, height: H, thickness: T, mats: [M.wall, M.logs], uv: 2.4,
    openings: [{ at: 2.5, width: 1.2, bottom: 0.95, top: 2.05 }, { at: -2.5, width: 1.2, bottom: 0.95, top: 2.05 }] });
  // Innenwände
  buildWall(world, g, { axis: 'x', c: 0, a: -5.87, b: 5.87, y0: F, height: H, thickness: 0.14, mats: [M.wall], uv: 2.4,
    openings: [{ at: -3, width: 0.95, bottom: 0, top: 2.1 }, { at: 3, width: 0.95, bottom: 0, top: 2.1 }] });
  buildWall(world, g, { axis: 'z', c: 0, a: -4.87, b: -0.07, y0: F, height: H, thickness: 0.14, mats: [M.wall], uv: 2.4 });

  // Fenster
  addWindow(g, 'x', 5, -3.6, 1.3, 0.95, 2.05);
  addWindow(g, 'x', 5, 3.6, 1.3, 0.95, 2.05);
  addWindow(g, 'x', -5, -3, 1.2, 0.95, 2.05);
  addWindow(g, 'x', -5, 3, 1.2, 0.95, 2.05);
  addWindow(g, 'z', -6, -2.5, 1.2, 0.95, 2.05);
  addWindow(g, 'z', 6, 2.5, 1.2, 0.95, 2.05);
  addWindow(g, 'z', 6, -2.5, 1.2, 0.95, 2.05);

  // Türen
  refs.frontDoor = makeDoor(world, g, { axis: 'x', at: 0, c: 5, width: 1.0, hingeSide: -1, openAngle: Math.PI / 2 * 0.92, name: 'Haustür' });
  refs.bedroomDoor = makeDoor(world, g, { axis: 'x', at: -3, c: 0, width: 0.95, hingeSide: 1, openAngle: -Math.PI / 2 * 0.95, name: 'Schlafzimmertür' });
  refs.officeDoor = makeDoor(world, g, { axis: 'x', at: 3, c: 0, width: 0.95, hingeSide: -1, openAngle: Math.PI / 2 * 0.95, name: 'Arbeitszimmertür' });

  // ---------- Dach ----------
  const ridgeY = TOP + 2.1, slope = Math.atan2(2.1, 5);
  const eaveZ = 5.85, eaveY = TOP - (eaveZ - 5) * Math.tan(slope);
  const len = Math.hypot(eaveZ, ridgeY - eaveY) + 0.1;
  for (const s of [1, -1]) {
    const cz = (s * eaveZ) / 2, cy = (ridgeY + eaveY) / 2;
    const roof = box(g, 13.4, 0.2, len, M.roof, 0, cy, cz, { rx: s * slope, uv: 2 });
    occl(roof);
    const nY = Math.cos(slope) * 0.16, nZ = Math.sin(slope) * 0.16 * s;
    box(g, 13.5, 0.14, len - 0.05, M.snow, 0, cy + nY + 0.02, cz + nZ, { rx: s * slope, uv: 3 });
    // Traufbrett
    box(g, 13.5, 0.26, 0.08, M.darkWood, 0, eaveY - 0.05, s * (eaveZ + 0.02), { uv: 1 });
    // Eiszapfen
    const rnd = mulberry32(s > 0 ? 5 : 6);
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xcfe6ff, roughness: 0.05, transparent: true, opacity: 0.75 });
    for (let x = -6.5; x < 6.5; x += 0.25 + rnd() * 0.4) {
      if (rnd() < 0.35) continue;
      const l = 0.1 + rnd() * rnd() * 0.6;
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.025, l, 5), iceMat);
      ic.rotation.x = Math.PI;
      ic.position.set(x, eaveY - 0.18 - l / 2, s * (eaveZ + 0.02));
      g.add(ic);
    }
  }
  // Giebel
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-5.13, 0); gableShape.lineTo(5.13, 0); gableShape.lineTo(0, 2.15); gableShape.closePath();
  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.26, bevelEnabled: false });
  const logTex = M.logs.map.clone(); logTex.repeat.set(1 / 2.4, 1 / 2.4); logTex.needsUpdate = true;
  const gableMat = new THREE.MeshStandardMaterial({ map: logTex, roughness: 0.9 });
  for (const s of [1, -1]) {
    const gm = new THREE.Mesh(gableGeo, gableMat);
    gm.rotation.y = Math.PI / 2;
    gm.position.set(s * 6 - 0.13 + (s < 0 ? 0 : 0), TOP, 0);
    gm.position.x = s > 0 ? 5.87 : -6.13;
    gm.castShadow = gm.receiveShadow = true;
    g.add(gm);
  }

  // ---------- Kamin / Feuerstelle ----------
  const fz0 = 1.6, fz1 = 3.4;
  box(g, 0.7, 7, 1.2, M.stone, -6.45, 2.9, 2.5, { uv: 1.2 });
  box(g, 0.8, 0.12, 1.3, M.snow, -6.45, 6.45, 2.5, { uv: 1 });
  box(g, 0.15, H, fz1 - fz0, M.stone, -5.92, F + H / 2, 2.5, { uv: 1.2 });
  box(g, 0.62, H, 0.4, M.stone, -5.55, F + H / 2, fz0 + 0.2, { uv: 1.2 });
  box(g, 0.62, H, 0.4, M.stone, -5.55, F + H / 2, fz1 - 0.2, { uv: 1.2 });
  box(g, 0.62, H - 0.9, 1.0, M.stone, -5.55, F + 0.9 + (H - 0.9) / 2, 2.5, { uv: 1.2 });
  box(g, 0.5, 0.06, 1.0, M.soot, -5.6, F + 0.03, 2.5, { uv: 0 });
  box(g, 0.05, 0.9, 1.0, M.soot, -5.83, F + 0.45, 2.5, { uv: 0 });
  box(g, 0.5, 0.08, 2.1, M.stone, -5.0, F + 0.04, 2.5, { uv: 1.2 });
  const mantel = box(g, 0.32, 0.09, 2.1, M.darkWood, -5.08, F + 1.2, 2.5, { uv: 1 });
  world.addCollider(-6.0, -5.15, fz0 - 0.1, fz1 + 0.1, F - 1, TOP);
  // Holzscheite
  const fireGroup = new THREE.Group();
  fireGroup.position.set(-5.58, F + 0.08, 2.5);
  g.add(fireGroup);
  const logMat = M.bark;
  for (let i = 0; i < 3; i++) {
    const l = cyl(fireGroup, 0.06, 0.07, 0.7, logMat, 0, 0.06 + (i === 2 ? 0.1 : 0), (i - 1) * 0.14 * (i === 2 ? 0 : 1), { rx: Math.PI / 2, rz: i === 2 ? 0.4 : 0, seg: 8 });
    l.rotation.y = i === 2 ? Math.PI / 2 : 0;
  }
  // Flammen (Shader)
  const flameMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform float uTime, uOn; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){
        vec2 uv = vUv;
        float t = uTime;
        float noise = n(vec2(uv.x*5.0, uv.y*4.0 - t*3.0)) * 0.6 + n(vec2(uv.x*11.0, uv.y*8.0 - t*5.0)) * 0.4;
        float shape = (1.0 - abs(uv.x - 0.5) * 2.0 * (0.6 + uv.y * 1.2)) - uv.y * 0.9;
        float f = smoothstep(0.0, 0.5, shape * (0.6 + noise * 0.8) - 0.05);
        vec3 col = mix(vec3(1.0, 0.25, 0.02), vec3(1.0, 0.8, 0.35), f);
        gl_FragColor = vec4(col * f * 2.2 * uOn, f * uOn);
      }`,
  });
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.6), flameMat);
    p.position.set(0.02, 0.36, (i - 1.5) * 0.08);
    p.rotation.y = Math.PI / 2 + (i - 1.5) * 0.5;
    p.raycast = () => {};
    fireGroup.add(p);
    flames.push(p);
  }
  const fireLight = new THREE.PointLight(0xff8a3c, 0, 12, 1.5);
  fireLight.position.set(-5.2, F + 0.55, 2.5);
  fireLight.castShadow = true;
  fireLight.userData.shadowTier = 2;
  fireLight.userData.staticShadow = true;
  fireLight.shadow.mapSize.set(512, 512);
  fireLight.shadow.bias = -0.004;
  fireLight.userData.shadowScale = 0.25;
  g.add(fireLight);
  const fireHit = hitBox(g, 0.6, 0.9, 1.0, -5.45, F + 0.45, 2.5);
  refs.fire = { group: fireGroup, mat: flameMat, light: fireLight, hit: fireHit, lit: false, pos: new THREE.Vector3(-5.4, F + 0.5, 2.5) };
  world.onUpdate((dt, t) => {
    flameMat.uniforms.uTime.value = t;
    if (refs.fire.lit) {
      const fl = 0.85 + Math.sin(t * 13.1) * 0.06 + Math.sin(t * 7.3 + 1.2) * 0.08 + Math.sin(t * 23.7) * 0.04;
      fireLight.intensity = 7.5 * fl * flameMat.uniforms.uOn.value;
    }
  });

  // Bilderrahmen auf dem Kaminsims (dahinter Wort #3)
  const photoTex = drawTexture(256, 200, (ctx, w, h) => {
    const gr = ctx.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#6d7f93'); gr.addColorStop(1, '#c9c2b0');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3d4b3a';
    ctx.beginPath(); ctx.moveTo(0, 120); ctx.lineTo(60, 70); ctx.lineTo(110, 110); ctx.lineTo(170, 50); ctx.lineTo(256, 120); ctx.lineTo(256, 200); ctx.lineTo(0, 200); ctx.fill();
    ctx.fillStyle = '#eef0f2';
    ctx.beginPath(); ctx.moveTo(150, 68); ctx.lineTo(170, 50); ctx.lineTo(190, 70); ctx.fill();
    ctx.fillStyle = '#2a2420';
    const person = (x, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, 112, 11, 0, 7); ctx.fill(); ctx.fillRect(x - 13, 124, 26, 50); };
    person(95, '#3b2f2a'); person(140, '#2c3a52');
    ctx.fillStyle = '#c08a4c'; ctx.beginPath(); ctx.ellipse(185, 168, 18, 10, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(200, 158, 8, 0, 7); ctx.fill();
    const img = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const l = (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 3; img.data[i] = l * 1.1 + 10; img.data[i + 1] = l * 0.98 + 4; img.data[i + 2] = l * 0.8; }
    ctx.putImageData(img, 0, 0);
  });
  const frame = new THREE.Group();
  frame.position.set(-5.12, F + 1.245, 2.15);
  frame.rotation.set(0, Math.PI / 2 - 0.25, 0);
  g.add(frame);
  const frameInner = new THREE.Group();
  frameInner.rotation.x = -0.15;
  frame.add(frameInner);
  box(frameInner, 0.3, 0.24, 0.025, M.darkWood, 0, 0.12, 0, { uv: 0 });
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.19), new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.4 }));
  photo.position.set(0, 0.12, 0.0135);
  frameInner.add(photo);
  refs.frame = { group: frame, moved: false };
  const card3 = makeCard(3);
  card3.position.set(-5.16, F + 1.25, 2.12);
  card3.rotation.y = 0.3;
  g.add(card3);
  refs.card3 = card3;

  // ---------- Wohnzimmer ----------
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.0), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(-3.1, F + 0.004, 2.5); rug.receiveShadow = true;
  g.add(rug);
  // Sofa
  const sofa = new THREE.Group(); g.add(sofa);
  box(sofa, 0.9, 0.42, 2.1, M.sofa, -1.9, F + 0.21, 2.5, { uv: 0.8 });
  box(sofa, 0.25, 0.85, 2.1, M.sofa, -1.42, F + 0.425, 2.5, { uv: 0.8 });
  box(sofa, 0.9, 0.62, 0.22, M.sofa, -1.85, F + 0.31, 1.45, { uv: 0.8 });
  box(sofa, 0.9, 0.62, 0.22, M.sofa, -1.85, F + 0.31, 3.55, { uv: 0.8 });
  box(sofa, 0.62, 0.14, 0.92, M.sofa, -2.0, F + 0.48, 2.0, { uv: 0.8 });
  box(sofa, 0.62, 0.14, 0.92, M.sofa, -2.0, F + 0.48, 3.0, { uv: 0.8 });
  const throwB = box(sofa, 0.6, 0.05, 0.7, M.blanket, -1.75, F + 0.82, 3.0, { rz: 0.4, uv: 0.5 });
  throwB.rotation.y = 0.2;
  world.colliderFromObject(sofa, 0.05);
  // Couchtisch
  const table = new THREE.Group(); g.add(table);
  box(table, 0.7, 0.05, 1.1, M.darkWood, -3.2, F + 0.44, 2.5, { uv: 1 });
  for (const [dx, dz] of [[-0.3, -0.5], [0.3, -0.5], [-0.3, 0.5], [0.3, 0.5]]) box(table, 0.05, 0.42, 0.05, M.darkWood, -3.2 + dx, F + 0.21, 2.5 + dz, { uv: 1 });
  world.colliderFromObject(table, 0.05);
  const mug = cyl(g, 0.04, 0.035, 0.09, M.red, -3.05, F + 0.51, 2.85, { seg: 14 });
  const diary1 = makeNote('14. Mai 2010');
  diary1.position.set(-3.25, F + 0.47, 2.3); diary1.rotation.y = 0.3;
  g.add(diary1);
  refs.diary1 = diary1;
  // Sessel
  const chair = new THREE.Group(); g.add(chair);
  box(chair, 0.8, 0.42, 0.8, M.sofa, -4.3, F + 0.21, 4.2, { uv: 0.8 });
  box(chair, 0.8, 0.8, 0.2, M.sofa, -4.3, F + 0.4, 4.6, { uv: 0.8 });
  box(chair, 0.18, 0.6, 0.8, M.sofa, -4.72, F + 0.3, 4.2, { uv: 0.8 });
  box(chair, 0.18, 0.6, 0.8, M.sofa, -3.88, F + 0.3, 4.2, { uv: 0.8 });
  chair.rotation.y = 0;
  world.colliderFromObject(chair, 0.03);
  // Stehlampe
  cyl(g, 0.15, 0.17, 0.03, M.darkMetal, -1.4, F + 0.015, 4.35, { seg: 16 });
  cyl(g, 0.015, 0.015, 1.5, M.darkMetal, -1.4, F + 0.76, 4.35, { seg: 8 });
  const flShade = cyl(g, 0.14, 0.22, 0.28, M.lampOff, -1.4, F + 1.55, 4.35, { seg: 18 });
  flShade.material = M.lampOff;
  // Garderobe, Stiefel
  cyl(g, 0.02, 0.02, 1.8, M.darkWood, 1.0, F + 0.9, 4.6, { seg: 8 });
  box(g, 0.1, 0.9, 0.5, M.blanket, 1.0, F + 1.25, 4.6, { uv: 0.5 });
  for (const dz of [-0.12, 0.12]) box(g, 0.28, 0.25, 0.1, M.rubber, 1.4, F + 0.125, 4.55 + dz, { uv: 0 });
  ceilingLamp(world, g, -3, 2.5, cabinLights);
  // Bilder an der Wand
  const mapTex = drawTexture(256, 180, (ctx, w, h) => {
    paperBackground(ctx, w, h, '#d9ceb2');
    ctx.strokeStyle = 'rgba(80,60,40,0.7)'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); for (let x = 0; x <= w; x += 8) ctx.lineTo(x, 20 + i * 18 + Math.sin(x * 0.03 + i) * 10); ctx.stroke(); }
    ctx.fillStyle = 'rgba(60,40,30,0.85)'; ctx.font = `600 26px ${HAND_FONT}`; ctx.fillText('Hinterwald-Alm', 60, 160);
    ctx.fillStyle = '#7a1d17'; ctx.beginPath(); ctx.arc(150, 92, 5, 0, 7); ctx.fill();
  });
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.63), new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.8 }));
  pic.position.set(-3, F + 1.65, 0.08); g.add(pic);
  box(g, 0.98, 0.71, 0.03, M.darkWood, -3, F + 1.65, 0.07 - 0.02, { uv: 0 });
  pic.position.z = 0.09;

  // ---------- Küche ----------
  const kitchen = new THREE.Group(); g.add(kitchen);
  box(kitchen, 0.6, 0.86, 3.4, M.darkWood, 5.57, F + 0.43, 2.0, { uv: 1 });
  box(kitchen, 0.66, 0.05, 3.45, M.stone, 5.55, F + 0.885, 2.0, { uv: 1 });
  for (let z = 0.6; z < 3.6; z += 0.56) box(kitchen, 0.02, 0.7, 0.5, M.darkWood, 5.26, F + 0.44, z, { uv: 1 });
  const sink = box(kitchen, 0.42, 0.04, 0.5, M.metal, 5.55, F + 0.9, 2.5, { uv: 0 });
  cyl(kitchen, 0.015, 0.015, 0.3, M.metal, 5.78, F + 1.05, 2.5, { seg: 8 });
  box(kitchen, 0.5, 0.03, 0.55, M.black, 5.55, F + 0.92, 1.0, { uv: 0 });
  for (const [dx, dz] of [[-0.12, -0.13], [0.12, -0.13], [-0.12, 0.13], [0.12, 0.13]]) cyl(kitchen, 0.08, 0.08, 0.01, M.darkMetal, 5.55 + dx, F + 0.94, 1.0 + dz, { seg: 16 });
  const kettle = cyl(kitchen, 0.08, 0.1, 0.18, M.metal, 5.6, F + 1.03, 0.9, { seg: 16 });
  world.addCollider(5.2, 6, 0.25, 3.75, F - 1, F + 0.95);
  // Oberschrank
  box(kitchen, 0.4, 0.7, 1.2, M.darkWood, 5.7, F + 1.95, 0.7, { uv: 1 });
  // Kühlschrank
  const fridge = new THREE.Group(); g.add(fridge);
  const FX0 = 5.25, FX1 = 5.92, FZ0 = 4.05, FZ1 = 4.82, FH = 1.75;
  box(fridge, FX1 - FX0, FH, 0.04, M.white, (FX0 + FX1) / 2, F + FH / 2, FZ1, { uv: 0 });
  box(fridge, FX1 - FX0, FH, 0.04, M.white, (FX0 + FX1) / 2, F + FH / 2, FZ0, { uv: 0 });
  box(fridge, 0.04, FH, FZ1 - FZ0, M.white, FX1, F + FH / 2, (FZ0 + FZ1) / 2, { uv: 0 });
  box(fridge, FX1 - FX0, 0.04, FZ1 - FZ0, M.white, (FX0 + FX1) / 2, F + FH, (FZ0 + FZ1) / 2, { uv: 0 });
  box(fridge, FX1 - FX0, 0.06, FZ1 - FZ0, M.white, (FX0 + FX1) / 2, F + 0.03, (FZ0 + FZ1) / 2, { uv: 0 });
  const fridgeIn = new THREE.MeshStandardMaterial({ color: 0xdfe6ea, roughness: 0.4, emissive: new THREE.Color(0xd8ecff), emissiveIntensity: 0 });
  for (const y of [0.45, 0.85, 1.25]) box(fridge, 0.62, 0.015, 0.72, new THREE.MeshStandardMaterial({ color: 0xbfd8e6, transparent: true, opacity: 0.5, roughness: 0.1 }), 5.6, F + y, 4.43, { uv: 0, cast: false });
  box(fridge, 0.01, FH - 0.1, FZ1 - FZ0 - 0.08, fridgeIn, FX1 - 0.03, F + FH / 2, (FZ0 + FZ1) / 2, { uv: 0, cast: false });
  // Inhalt
  for (let i = 0; i < 3; i++) cyl(fridge, 0.035, 0.035, 0.24, new THREE.MeshStandardMaterial({ color: [0x2e5b2a, 0x5b3a1a, 0x2a3e5b][i], roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85 }), 5.75, F + 0.98, 4.2 + i * 0.1, { seg: 10 });
  box(fridge, 0.2, 0.1, 0.15, new THREE.MeshStandardMaterial({ color: 0xe8d36a, roughness: 0.6 }), 5.6, F + 0.51, 4.6, { uv: 0 });
  box(fridge, 0.15, 0.2, 0.1, new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.6 }), 5.7, F + 0.56, 4.25, { uv: 0 });
  const fridgeLight = new THREE.PointLight(0xdfeeff, 0, 2.5, 2);
  fridgeLight.position.set(5.5, F + 1.4, 4.43);
  fridge.add(fridgeLight);
  const fDoor = new THREE.Group();
  fDoor.position.set(FX0 - 0.02, F, FZ1);
  fridge.add(fDoor);
  const fLeaf = box(fDoor, 0.05, FH - 0.02, FZ1 - FZ0 + 0.02, M.white, 0, FH / 2, -(FZ1 - FZ0) / 2, { uv: 0 });
  box(fDoor, 0.03, 0.5, 0.03, M.metal, -0.04, FH * 0.62, -(FZ1 - FZ0) + 0.08, { uv: 0 });
  // Kühlschrankmagnete & Zettel
  const magnet = box(fDoor, 0.01, 0.06, 0.06, M.red, -0.03, 1.3, -0.4, { uv: 0 });
  world.colliderFromObject(fridge, 0.02);
  const card4 = makeCard(4);
  card4.position.set(5.6, F + 0.86, 4.42);
  card4.rotation.y = 1.2;
  fridge.add(card4);
  refs.fridge = { door: fDoor, leaf: fLeaf, open: false, light: fridgeLight, inner: fridgeIn, pos: new THREE.Vector3(5.5, F + 1, 4.4) };
  refs.card4 = card4;
  // Esstisch
  const dtable = new THREE.Group(); g.add(dtable);
  box(dtable, 1.2, 0.05, 0.85, M.darkWood, 3.4, F + 0.76, 2.4, { uv: 1 });
  for (const [dx, dz] of [[-0.52, -0.35], [0.52, -0.35], [-0.52, 0.35], [0.52, 0.35]]) box(dtable, 0.06, 0.74, 0.06, M.darkWood, 3.4 + dx, F + 0.37, 2.4 + dz, { uv: 1 });
  world.colliderFromObject(dtable, 0.03);
  for (const [x, z, r] of [[3.4, 1.65, 0], [3.4, 3.15, Math.PI]]) {
    const c = new THREE.Group(); g.add(c);
    box(c, 0.45, 0.04, 0.42, M.darkWood, 0, F + 0.46, 0, { uv: 1 });
    box(c, 0.45, 0.5, 0.04, M.darkWood, 0, F + 0.72, -0.2, { uv: 1 });
    for (const [dx, dz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) box(c, 0.04, 0.45, 0.04, M.darkWood, dx, F + 0.225, dz, { uv: 1 });
    c.position.set(x, 0, z); c.rotation.y = r;
    world.colliderFromObject(c, 0);
  }
  const candle = cyl(g, 0.025, 0.025, 0.12, M.white, 3.3, F + 0.84, 2.4, { seg: 10 });
  ceilingLamp(world, g, 3.7, 2.4, cabinLights);
  // Wandkalender
  const calTex = drawTexture(200, 280, (ctx, w, h) => {
    paperBackground(ctx, w, h, '#f2efe6');
    ctx.fillStyle = '#7a1d17'; ctx.fillRect(0, 0, w, 60);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px Inter, Arial'; ctx.fillText('DEZEMBER', 30, 40);
    ctx.fillStyle = '#333'; ctx.font = '16px Inter, Arial';
    for (let d = 1; d <= 31; d++) { const c = (d + 2) % 7, r = Math.floor((d + 2) / 7); ctx.fillText(String(d), 14 + c * 26, 100 + r * 32); }
    ctx.strokeStyle = '#b3261e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(14 + ((23 + 2) % 7) * 26 + 9, 100 + Math.floor((23 + 2) / 7) * 32 - 6, 14, 0, 7); ctx.stroke();
  });
  const cal = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.56), new THREE.MeshStandardMaterial({ map: calTex, roughness: 0.9 }));
  cal.position.set(4.6, F + 1.55, 0.08); g.add(cal);

  // ---------- Schlafzimmer ----------
  const bed = new THREE.Group(); g.add(bed);
  box(bed, 1.5, 0.35, 2.1, M.darkWood, -3.9, F + 0.175, -3.85, { uv: 1 });
  box(bed, 1.4, 0.2, 2.0, M.linen, -3.9, F + 0.45, -3.85, { uv: 0.6 });
  box(bed, 1.46, 0.08, 1.4, M.blanket, -3.9, F + 0.58, -3.4, { uv: 0.6 });
  box(bed, 0.5, 0.12, 0.35, M.linen, -4.25, F + 0.62, -4.6, { uv: 0.6, rx: 0.2 });
  box(bed, 0.5, 0.12, 0.35, M.linen, -3.55, F + 0.62, -4.6, { uv: 0.6, rx: 0.2 });
  box(bed, 1.5, 1.0, 0.08, M.darkWood, -3.9, F + 0.5, -4.87, { uv: 1 });
  world.colliderFromObject(bed, 0.02);
  const diary2 = makeNote('3. Januar 2011');
  diary2.position.set(-3.6, F + 0.63, -3.0); diary2.rotation.y = -0.5;
  g.add(diary2);
  refs.diary2 = diary2;
  // Nachttisch mit Schublade (Wort #5)
  const ns = new THREE.Group(); g.add(ns);
  box(ns, 0.55, 0.04, 0.5, M.darkWood, -5.15, F + 0.56, -4.6, { uv: 1 });
  box(ns, 0.04, 0.54, 0.5, M.darkWood, -5.4, F + 0.27, -4.6, { uv: 1 });
  box(ns, 0.04, 0.54, 0.5, M.darkWood, -4.9, F + 0.27, -4.6, { uv: 1 });
  box(ns, 0.55, 0.54, 0.03, M.darkWood, -5.15, F + 0.27, -4.84, { uv: 1 });
  box(ns, 0.55, 0.03, 0.5, M.darkWood, -5.15, F + 0.02, -4.6, { uv: 1 });
  world.addCollider(-5.45, -4.85, -4.9, -4.33, F - 1, F + 0.6);
  const nsDrawer = new THREE.Group(); nsDrawer.position.set(-5.15, F + 0.42, -4.6); g.add(nsDrawer);
  box(nsDrawer, 0.44, 0.02, 0.42, M.darkWood, 0, -0.08, 0, { uv: 1 });
  box(nsDrawer, 0.44, 0.16, 0.02, M.darkWood, 0, 0, -0.2, { uv: 1 });
  box(nsDrawer, 0.02, 0.16, 0.42, M.darkWood, -0.21, 0, 0, { uv: 1 });
  box(nsDrawer, 0.02, 0.16, 0.42, M.darkWood, 0.21, 0, 0, { uv: 1 });
  const nsFront = box(nsDrawer, 0.5, 0.2, 0.025, M.darkWood, 0, 0, 0.225, { uv: 1 });
  cyl(nsDrawer, 0.015, 0.015, 0.04, M.brass, 0, 0, 0.25, { rx: Math.PI / 2, seg: 8 });
  const card5 = makeCard(5);
  card5.position.set(0.05, -0.065, 0.02); card5.rotation.y = 0.5;
  nsDrawer.add(card5);
  refs.nsDrawer = { group: nsDrawer, open: false, z0: -4.6 };
  refs.card5 = card5;
  // Nachttischlampe
  cyl(g, 0.06, 0.08, 0.03, M.brass, -5.2, F + 0.595, -4.65, { seg: 12 });
  cyl(g, 0.012, 0.012, 0.25, M.brass, -5.2, F + 0.72, -4.65, { seg: 6 });
  cyl(g, 0.08, 0.12, 0.15, M.lampOff, -5.2, F + 0.87, -4.65, { seg: 14 });
  // Kleiderschrank (enthält Safe)
  const WX0 = -5.9, WX1 = -5.3, WZ0 = -1.75, WZ1 = -0.35, WH = 2.0;
  const wardrobe = new THREE.Group(); g.add(wardrobe);
  box(wardrobe, WX1 - WX0, WH, 0.03, M.darkWood, (WX0 + WX1) / 2, F + WH / 2, WZ0, { uv: 1 });
  box(wardrobe, WX1 - WX0, WH, 0.03, M.darkWood, (WX0 + WX1) / 2, F + WH / 2, WZ1, { uv: 1 });
  box(wardrobe, 0.03, WH, WZ1 - WZ0, M.darkWood, WX0, F + WH / 2, (WZ0 + WZ1) / 2, { uv: 1 });
  box(wardrobe, WX1 - WX0, 0.03, WZ1 - WZ0, M.darkWood, (WX0 + WX1) / 2, F + WH, (WZ0 + WZ1) / 2, { uv: 1 });
  box(wardrobe, WX1 - WX0, 0.03, WZ1 - WZ0, M.darkWood, (WX0 + WX1) / 2, F + 0.02, (WZ0 + WZ1) / 2, { uv: 1 });
  cyl(wardrobe, 0.012, 0.012, WZ1 - WZ0, M.metal, -5.6, F + 1.75, (WZ0 + WZ1) / 2, { rx: Math.PI / 2, seg: 6 });
  for (let i = 0; i < 4; i++) box(wardrobe, 0.45, 0.8, 0.05, [M.blanket, M.sofa, M.linen, M.green][i], -5.6, F + 1.32, -1.5 + i * 0.25, { uv: 0.5 });
  world.addCollider(WX0 - 0.05, WX1 + 0.02, WZ0 - 0.02, WZ1 + 0.02, F - 1, F + WH);
  const wDoors = [];
  for (const s of [-1, 1]) {
    const pv = new THREE.Group();
    const hz = s < 0 ? WZ0 : WZ1;
    pv.position.set(WX1 + 0.015, F, hz);
    g.add(pv);
    const w = (WZ1 - WZ0) / 2;
    box(pv, 0.03, WH - 0.04, w - 0.01, M.darkWood, 0, WH / 2, s < 0 ? w / 2 : -w / 2, { uv: 1 });
    cyl(pv, 0.01, 0.01, 0.2, M.brass, 0.03, WH / 2, s < 0 ? w - 0.06 : -w + 0.06, { seg: 6 });
    wDoors.push({ pivot: pv, sign: s });
  }
  const wardrobeHit = hitBox(g, 0.1, WH, WZ1 - WZ0, WX1 + 0.05, F + WH / 2, (WZ0 + WZ1) / 2);
  refs.wardrobe = { doors: wDoors, open: false, hit: wardrobeHit, pos: new THREE.Vector3(WX1, F + 1, (WZ0 + WZ1) / 2) };
  // Safe
  const safe = new THREE.Group(); g.add(safe);
  const SX = -5.6, SZ = -1.05, SY = F + 0.05;
  const safeMat = new THREE.MeshStandardMaterial({ color: 0x2b3036, roughness: 0.35, metalness: 0.8 });
  box(safe, 0.5, 0.55, 0.04, safeMat, SX, SY + 0.275, SZ - 0.26, { uv: 0 });
  box(safe, 0.5, 0.55, 0.04, safeMat, SX, SY + 0.275, SZ + 0.26, { uv: 0 });
  box(safe, 0.04, 0.55, 0.56, safeMat, SX - 0.23, SY + 0.275, SZ, { uv: 0 });
  box(safe, 0.5, 0.04, 0.56, safeMat, SX, SY + 0.53, SZ, { uv: 0 });
  box(safe, 0.5, 0.04, 0.56, safeMat, SX, SY + 0.02, SZ, { uv: 0 });
  box(safe, 0.42, 0.01, 0.46, M.red, SX, SY + 0.045, SZ, { uv: 0, cast: false });
  const safeDoor = new THREE.Group();
  safeDoor.position.set(SX + 0.25, SY, SZ - 0.28);
  safe.add(safeDoor);
  box(safeDoor, 0.05, 0.53, 0.55, safeMat, 0.025, 0.275, 0.275, { uv: 0 });
  const keypadTex = drawTexture(128, 160, (ctx, w, h) => {
    ctx.fillStyle = '#111'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d3b2a'; ctx.fillRect(14, 10, 100, 26);
    ctx.fillStyle = '#5f6' ; ctx.font = 'bold 18px monospace'; ctx.fillText('- - - -', 26, 29);
    ctx.fillStyle = '#ccc'; ctx.font = 'bold 18px Arial';
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
    keys.forEach((k, i) => { const x = 18 + (i % 3) * 34, y = 46 + Math.floor(i / 3) * 28; ctx.fillStyle = '#333'; ctx.fillRect(x, y, 26, 22); ctx.fillStyle = '#ddd'; ctx.fillText(k, x + 7, y + 17); });
  });
  const kp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.175), new THREE.MeshStandardMaterial({ map: keypadTex, roughness: 0.4, emissive: new THREE.Color(0x224422), emissiveIntensity: 0.15, emissiveMap: keypadTex }));
  kp.rotation.y = Math.PI / 2; kp.position.set(0.052, 0.34, 0.2);
  safeDoor.add(kp);
  cyl(safeDoor, 0.05, 0.05, 0.03, M.metal, 0.06, 0.2, 0.42, { rz: Math.PI / 2, seg: 20 });
  const safeHit = hitBox(g, 0.15, 0.55, 0.56, SX + 0.28, SY + 0.275, SZ);
  const card11 = makeCard(11);
  card11.position.set(SX - 0.05, SY + 0.05, SZ - 0.1); card11.rotation.y = 0.4;
  g.add(card11);
  const hw = new THREE.Group();
  box(hw, 0.09, 0.012, 0.05, new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.3, metalness: 0.4 }), 0, 0, 0, { uv: 0 });
  const hwScreen = box(hw, 0.05, 0.002, 0.03, new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(0x3a6fff), emissiveIntensity: 0.4 }), -0.01, 0.007, 0, { uv: 0 });
  box(hw, 0.02, 0.008, 0.012, M.metal, 0.05, 0, 0, { uv: 0 });
  hw.position.set(SX + 0.02, SY + 0.06, SZ + 0.1); hw.rotation.y = -0.3;
  hitBox(hw, 0.18, 0.08, 0.14, 0, 0, 0);
  addSparkle(hw, new THREE.Vector3(0, 0.03, 0), 0.12);
  g.add(hw);
  refs.safe = { door: safeDoor, hit: safeHit, open: false, pos: new THREE.Vector3(SX + 0.3, SY + 0.3, SZ) };
  refs.card11 = card11;
  refs.hwWallet = hw;
  // Bücherregal (Wort #6)
  const shelf = new THREE.Group(); g.add(shelf);
  const BX0 = -0.45, BX1 = -0.08, BZ0 = -4.3, BZ1 = -2.3, BH = 2.0;
  box(shelf, BX1 - BX0, BH, 0.03, M.darkWood, (BX0 + BX1) / 2, F + BH / 2, BZ0, { uv: 1 });
  box(shelf, BX1 - BX0, BH, 0.03, M.darkWood, (BX0 + BX1) / 2, F + BH / 2, BZ1, { uv: 1 });
  box(shelf, 0.02, BH, BZ1 - BZ0, M.darkWood, BX1, F + BH / 2, (BZ0 + BZ1) / 2, { uv: 1 });
  const rnd = mulberry32(99);
  const bookCols = [0x5b2a24, 0x2b3f5c, 0x3d5233, 0x6b5a3a, 0x2a2a2a, 0x7a6a50, 0x40304a];
  let redBook = null;
  for (let s = 0; s < 5; s++) {
    const y = F + 0.03 + s * 0.42;
    box(shelf, BX1 - BX0, 0.025, BZ1 - BZ0, M.darkWood, (BX0 + BX1) / 2, y, (BZ0 + BZ1) / 2, { uv: 1 });
    if (s === 4) continue;
    let z = BZ0 + 0.05;
    while (z < BZ1 - 0.08) {
      const bw = 0.03 + rnd() * 0.04, bh = 0.24 + rnd() * 0.12, bd = 0.2 + rnd() * 0.08;
      if (rnd() < 0.08) { z += 0.1; continue; }
      const isTarget = s === 2 && !redBook && z > -3.4;
      const mat = isTarget ? M.red : new THREE.MeshStandardMaterial({ color: bookCols[Math.floor(rnd() * bookCols.length)], roughness: 0.75 });
      const b = box(shelf, bd, isTarget ? 0.34 : bh, isTarget ? 0.055 : bw, mat, BX1 - 0.02 - bd / 2 - (isTarget ? 0.05 : 0), y + 0.0125 + (isTarget ? 0.34 : bh) / 2, z + bw / 2, { uv: 0, rx: !isTarget && rnd() < 0.1 ? 0.15 : 0 });
      if (isTarget) { redBook = b; b.position.z = z + 0.03; z += 0.06; } else z += bw + 0.003;
    }
  }
  world.addCollider(BX0 - 0.02, BX1, BZ0, BZ1, F - 1, F + BH);
  const card6 = makeCard(6);
  card6.visible = false;
  card6.position.set(redBook.position.x - 0.16, redBook.position.y - 0.155, redBook.position.z);
  card6.rotation.y = 0.3;
  shelf.add(card6);
  refs.book = { mesh: redBook, out: false, x0: redBook.position.x };
  refs.card6 = card6;
  ceilingLamp(world, g, -3, -2.5, cabinLights);
  const bedRug = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
  bedRug.rotation.x = -Math.PI / 2; bedRug.rotation.z = Math.PI / 2; bedRug.position.set(-2.6, F + 0.004, -3.6); g.add(bedRug);

  // ---------- Arbeitszimmer ----------
  const desk = new THREE.Group(); g.add(desk);
  const DX0 = 1.9, DX1 = 4.4, DZ0 = -4.88, DZ1 = -4.15, DY = F + 0.76;
  box(desk, DX1 - DX0, 0.05, DZ1 - DZ0, M.darkWood, (DX0 + DX1) / 2, DY - 0.025, (DZ0 + DZ1) / 2, { uv: 1 });
  box(desk, 0.05, 0.74, DZ1 - DZ0, M.darkWood, DX0 + 0.03, F + 0.37, (DZ0 + DZ1) / 2, { uv: 1 });
  box(desk, 0.5, 0.74, DZ1 - DZ0, M.darkWood, DX1 - 0.25, F + 0.37, (DZ0 + DZ1) / 2 - 0.0, { uv: 1 });
  box(desk, DX1 - DX0, 0.4, 0.03, M.darkWood, (DX0 + DX1) / 2, F + 0.55, DZ0 + 0.02, { uv: 1 });
  world.addCollider(DX0, DX1, DZ0 - 0.1, DZ1 + 0.03, F - 1, DY);
  // abschließbare Schublade (Wort #10)
  const dDrawer = new THREE.Group(); dDrawer.position.set(DX1 - 0.25, DY - 0.14, (DZ0 + DZ1) / 2); g.add(dDrawer);
  box(dDrawer, 0.42, 0.02, 0.6, M.darkWood, 0, -0.07, 0, { uv: 1 });
  box(dDrawer, 0.02, 0.14, 0.6, M.darkWood, -0.2, 0, 0, { uv: 1 });
  box(dDrawer, 0.02, 0.14, 0.6, M.darkWood, 0.2, 0, 0, { uv: 1 });
  box(dDrawer, 0.48, 0.17, 0.025, M.darkWood, 0, 0, 0.375, { uv: 1 });
  cyl(dDrawer, 0.018, 0.018, 0.02, M.brass, 0, 0.03, 0.39, { rx: Math.PI / 2, seg: 10 });
  box(dDrawer, 0.006, 0.02, 0.01, M.black, 0, 0.03, 0.4, { uv: 0 });
  const card10 = makeCard(10);
  card10.position.set(-0.06, -0.055, 0.12); card10.rotation.y = -0.2;
  dDrawer.add(card10);
  const noteSafe = makeNote('Für den Safe', 0.15, 0.2);
  noteSafe.position.set(0.07, -0.056, -0.08); noteSafe.rotation.y = 0.2;
  dDrawer.add(noteSafe);
  refs.deskDrawer = { group: dDrawer, open: false, z0: dDrawer.position.z };
  refs.card10 = card10; refs.noteSafe = noteSafe;
  // Röhrenmonitor
  const monitor = new THREE.Group(); g.add(monitor);
  box(monitor, 0.46, 0.4, 0.42, M.plastic, 3.0, DY + 0.25, -4.62, { uv: 0 });
  box(monitor, 0.3, 0.3, 0.2, M.plastic, 3.0, DY + 0.22, -4.82, { uv: 0 });
  box(monitor, 0.2, 0.04, 0.2, M.plastic, 3.0, DY + 0.02, -4.6, { uv: 0 });
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 320; screenCanvas.height = 240;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshStandardMaterial({ color: 0x050607, emissive: new THREE.Color(0xffffff), emissiveMap: screenTex, emissiveIntensity: 0, roughness: 0.15, metalness: 0.2 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.29), screenMat);
  screen.position.set(3.0, DY + 0.26, -4.405);
  monitor.add(screen);
  const sticky = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshStandardMaterial({ map: drawTexture(64, 64, (ctx) => { ctx.fillStyle = '#f2df5a'; ctx.fillRect(0, 0, 64, 64); ctx.fillStyle = '#333'; ctx.font = `600 13px ${HAND_FONT}`; ctx.fillText('Passwort?', 6, 22); ctx.fillText('→ bester', 6, 38); ctx.fillText('Freund', 6, 54); }), roughness: 0.9 }));
  sticky.position.set(3.24, DY + 0.38, -4.40); sticky.rotation.z = -0.15;
  monitor.add(sticky);
  addSparkle(sticky, new THREE.Vector3(0, 0, 0.02), 0.08);
  box(monitor, 0.45, 0.025, 0.15, M.plastic, 3.0, DY + 0.013, -4.28, { uv: 0 });
  box(monitor, 0.06, 0.02, 0.09, M.plastic, 3.35, DY + 0.01, -4.28, { uv: 0 });
  // PC-Gehäuse
  box(monitor, 0.2, 0.45, 0.48, M.plastic, 2.2, F + 0.225, -4.55, { uv: 0 });
  const pcLed = box(monitor, 0.01, 0.01, 0.01, new THREE.MeshStandardMaterial({ color: 0x002200, emissive: new THREE.Color(0x33ff55), emissiveIntensity: 0 }), 2.25, F + 0.38, -4.305, { uv: 0 });
  const pcHit = hitBox(g, 0.55, 0.5, 0.5, 3.0, DY + 0.25, -4.5);
  refs.pc = { canvas: screenCanvas, tex: screenTex, mat: screenMat, hit: pcHit, led: pcLed, sticky, pos: new THREE.Vector3(3.0, DY + 0.25, -4.4) };
  // Bürostuhl
  const ochair = new THREE.Group(); g.add(ochair);
  box(ochair, 0.48, 0.08, 0.48, M.black, 0, F + 0.48, 0, { uv: 0 });
  box(ochair, 0.46, 0.55, 0.06, M.black, 0, F + 0.82, 0.24, { uv: 0 });
  cyl(ochair, 0.03, 0.03, 0.4, M.metal, 0, F + 0.25, 0, { seg: 8 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; box(ochair, 0.3, 0.03, 0.04, M.metal, Math.cos(a) * 0.15, F + 0.05, Math.sin(a) * 0.15, { ry: -a, uv: 0 }); }
  ochair.position.set(3.0, 0, -3.55); ochair.rotation.y = 0.2;
  world.colliderFromObject(ochair, -0.05);
  // Mining-Rig
  const rig = new THREE.Group(); g.add(rig);
  const rigLeds = [];
  const ledMats = [0x33aaff, 0x33ff66].map((c) => new THREE.MeshStandardMaterial({ color: 0x001100, emissive: new THREE.Color(c), emissiveIntensity: 0 }));
  const gpuMat = new THREE.MeshStandardMaterial({ color: 0x1f2a22, roughness: 0.5 });
  for (const y of [0.02, 0.55, 1.1, 1.6]) box(rig, 0.55, 0.03, 1.3, M.darkMetal, 5.6, F + y, -4.15, { uv: 0 });
  for (const [x, z] of [[5.33, -4.79], [5.87, -4.79], [5.33, -3.51], [5.87, -3.51]]) box(rig, 0.03, 1.62, 0.03, M.darkMetal, x, F + 0.81, z, { uv: 0 });
  for (const y of [0.04, 0.57, 1.12]) {
    for (let k = 0; k < 4; k++) {
      const gz = -4.65 + k * 0.3;
      box(rig, 0.4, 0.12, 0.04, gpuMat, 5.6, F + y + 0.08, gz, { uv: 0 });
      const fan = cyl(rig, 0.045, 0.045, 0.01, M.black, 5.5, F + y + 0.08, gz + 0.025, { rx: Math.PI / 2, seg: 12 });
      const led = box(rig, 0.012, 0.012, 0.012, ledMats[k % 2], 5.78, F + y + 0.11, gz + 0.025, { uv: 0, cast: false });
      if (rigLeds.length < 2) rigLeds.push(led); // ein Vertreter pro Material genügt (Material wird geteilt)
    }
  }
  world.addCollider(5.3, 5.95, -4.85, -3.45, F - 1, F + 1.7);
  refs.rigLeds = rigLeds;
  // Genesis-Poster
  const posterTex = drawTexture(360, 480, (ctx, w, h) => {
    ctx.fillStyle = '#121418'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f7931a'; ctx.lineWidth = 4; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#f7931a'; ctx.font = 'bold 34px Inter, Arial'; ctx.textAlign = 'center';
    ctx.fillText('GENESIS', w / 2, 78);
    ctx.fillText('BLOCK', w / 2, 116);
    ctx.font = '600 20px Inter, Arial'; ctx.fillStyle = '#ddd';
    ctx.fillText('Block #0', w / 2, 160);
    ctx.font = 'bold 44px Inter, Arial'; ctx.fillStyle = '#fff';
    ctx.fillText('03.01.2009', w / 2, 230);
    ctx.font = '14px monospace'; ctx.fillStyle = '#9aa';
    const lines = ['The Times 03/Jan/2009', 'Chancellor on brink of', 'second bailout for banks', '', '000000000019d6689c085ae1', '65831e934ff763ae46a2a6c1', '72b3f1b60a8ce26f'];
    lines.forEach((l, i) => ctx.fillText(l, w / 2, 290 + i * 22));
    ctx.beginPath(); ctx.arc(w / 2, 450, 14, 0, 7); ctx.fillStyle = '#f7931a'; ctx.fill();
    ctx.fillStyle = '#121418'; ctx.font = 'bold 18px Arial'; ctx.fillText('₿', w / 2, 457);
  });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.7 }));
  poster.rotation.y = Math.PI / 2; poster.position.set(0.085, F + 1.6, -2.4);
  g.add(poster);
  refs.poster = poster;
  // Korkwand
  const corkTex = drawTexture(300, 200, (ctx, w, h) => {
    ctx.fillStyle = '#9c7650'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) { ctx.fillStyle = `rgba(${60 + Math.random() * 60},${40 + Math.random() * 40},20,0.4)`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    const notes = [['#f2df5a', 'Hashrate 7 MH/s'], ['#9fd3f0', 'Strom!!'], ['#f2b0b0', '10.000 BTC = 2 Pizza?'], ['#c6f0a0', '21 Mio.']];
    notes.forEach(([c, t], i) => { const x = 16 + (i % 2) * 140, y = 16 + Math.floor(i / 2) * 92; ctx.save(); ctx.translate(x + 60, y + 35); ctx.rotate((Math.random() - 0.5) * 0.2); ctx.fillStyle = c; ctx.fillRect(-60, -35, 120, 70); ctx.fillStyle = '#333'; ctx.font = `600 18px ${HAND_FONT}`; ctx.fillText(t, -52, 5); ctx.restore(); });
  });
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.8), new THREE.MeshStandardMaterial({ map: corkTex, roughness: 0.95 }));
  cork.position.set(3.0, F + 1.75, -4.86); g.add(cork);
  ceilingLamp(world, g, 3, -2.5, cabinLights);
  // Schreibtischlampe
  const dl = new THREE.Group(); g.add(dl);
  cyl(dl, 0.07, 0.08, 0.02, M.darkMetal, 4.1, DY + 0.01, -4.6, { seg: 14 });
  cyl(dl, 0.01, 0.01, 0.4, M.darkMetal, 4.1, DY + 0.2, -4.6, { seg: 6, rz: 0.3 });
  cyl(dl, 0.04, 0.09, 0.12, M.lampOff, 4.0, DY + 0.38, -4.55, { seg: 14, rz: 0.6 });
  const deskLight = new THREE.PointLight(0xffd7a0, 0, 3, 2);
  deskLight.position.set(3.95, DY + 0.3, -4.5); g.add(deskLight);
  cabinLights.push({ light: deskLight, target: 2.5 });

  // ---------- Veranda ----------
  box(g, 12.4, 0.1, 2.4, M.deck, 0, F - 0.05, 6.2, { uv: 2 });
  box(g, 3, 0.18, 0.5, M.deck, 0, 0.09, 7.55, { uv: 1 });
  world.addFloor(-6.2, 6.2, 5, 7.35, F, 'wood', 1);
  world.addFloor(-1.5, 1.5, 7.3, 7.85, 0.18, 'wood', 1);
  // Verandadach
  const pr = box(g, 13, 0.14, 2.7, M.roof, 0, F + 2.55, 6.35, { rx: 0.14, uv: 2 });
  box(g, 13.1, 0.12, 2.7, M.snow, 0, F + 2.68, 6.35, { rx: 0.14, uv: 3 });
  for (const x of [-5.9, -2, 2, 5.9]) {
    cyl(g, 0.08, 0.09, 2.4, M.darkWood, x, F + 1.2, 7.25, { seg: 10 });
    world.addCollider(x - 0.1, x + 0.1, 7.15, 7.35, -1, 3);
  }
  // Geländer
  for (const [x0, x1] of [[-6.1, -1.5], [1.5, 6.1]]) {
    box(g, x1 - x0, 0.08, 0.08, M.darkWood, (x0 + x1) / 2, F + 0.95, 7.25, { uv: 1 });
    box(g, x1 - x0, 0.06, 0.12, M.snow, (x0 + x1) / 2, F + 1.0, 7.25, { uv: 1 });
    for (let x = x0 + 0.2; x < x1; x += 0.35) box(g, 0.04, 0.9, 0.04, M.darkWood, x, F + 0.45, 7.25, { uv: 1 });
    world.addCollider(x0, x1, 7.15, 7.35, -1, F + 1);
  }
  for (const s of [-1, 1]) {
    box(g, 0.08, 0.08, 2.2, M.darkWood, s * 6.1, F + 0.95, 6.15, { uv: 1 });
    world.addCollider(s * 6.1 - 0.1, s * 6.1 + 0.1, 5.1, 7.3, -1, F + 1);
  }
  // Fußmatte, Bank, Laterne
  box(g, 0.9, 0.02, 0.55, new THREE.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 1 }), 0, F + 0.01, 5.6, { uv: 0 });
  const bench = new THREE.Group(); g.add(bench);
  box(bench, 1.6, 0.06, 0.4, M.darkWood, -3.8, F + 0.45, 5.45, { uv: 1 });
  box(bench, 1.6, 0.4, 0.05, M.darkWood, -3.8, F + 0.75, 5.2, { uv: 1 });
  for (const dx of [-0.7, 0.7]) box(bench, 0.06, 0.45, 0.38, M.darkWood, -3.8 + dx, F + 0.22, 5.45, { uv: 1 });
  world.colliderFromObject(bench);
  const lantern = new THREE.Group(); g.add(lantern);
  box(lantern, 0.16, 0.24, 0.16, M.darkMetal, 0.85, F + 2.0, 5.2, { uv: 0 });
  const lanternGlass = box(lantern, 0.12, 0.18, 0.12, M.lampOff, 0.85, F + 2.0, 5.2, { uv: 0 });
  const porchLight = new THREE.PointLight(0xffb870, 0, 9, 1.6);
  porchLight.position.set(0.85, F + 1.85, 5.45);
  porchLight.castShadow = true;
  porchLight.userData.shadowTier = 3;
  porchLight.userData.staticShadow = true;
  porchLight.shadow.mapSize.set(512, 512);
  porchLight.shadow.bias = -0.005;
  porchLight.userData.shadowScale = 0.25;
  g.add(porchLight);
  cabinLights.push({ light: porchLight, target: 6 });

  // Zonen (Innen = gedämpfter Wind, kein Schnee)
  world.addIndoorZone(-6, 6, -5, 5, 'cabin');
  return g;
}
