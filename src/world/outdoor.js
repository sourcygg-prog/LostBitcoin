import * as THREE from 'three';
import { box, cyl, buildWall } from './world.js';
import { materials } from './materials.js';
import { makeCard, makeNote, hitBox, addSparkle } from './props.js';
import { makeDoor } from './cabin.js';
import { terrainHeight } from './terrain.js';
import { CAR, MAILBOX, SHED, LAKE, PIER, DOGHOUSE, BIRDHOUSE, WOODPILE, CABIN_PATH, LAKE_PATH, SHED_PATH, ROAD_Z, FLOOR_Y } from './layout.js';
import { drawTexture, HAND_FONT, iceTextures } from '../core/textures.js';
import { mulberry32 } from '../core/utils.js';

const glowTex = () => drawTexture(64, 64, (ctx) => {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,190,110,0.9)'); g.addColorStop(0.4, 'rgba(255,160,80,0.25)'); g.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
});

function lerpPath(path, step) {
  const pts = [];
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.floor(len / step));
    for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, Math.atan2(bx - ax, bz - az)]);
  }
  return pts;
}

export function buildOutdoor(world, scene) {
  const M = materials();
  const g = new THREE.Group();
  g.name = 'outdoor';
  scene.add(g);
  const refs = world.refs;
  const H = terrainHeight;

  // ---------- Wegleuchten ----------
  const gTex = glowTex();
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: new THREE.Color(0xffa64d), emissiveIntensity: 2.2 });
  const glowMat = new THREE.MeshBasicMaterial({ map: gTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const addLantern = (x, z, side) => {
    const ox = x + Math.cos(side) * 1.1, oz = z + Math.sin(side) * 1.1;
    const y = H(ox, oz);
    cyl(g, 0.03, 0.035, 0.55, M.darkMetal, ox, y + 0.27, oz, { seg: 6 });
    cyl(g, 0.06, 0.05, 0.1, lanternMat, ox, y + 0.58, oz, { seg: 8, cast: false });
    cyl(g, 0.075, 0.075, 0.025, M.darkMetal, ox, y + 0.645, oz, { seg: 8 });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), glowMat);
    glow.rotation.x = -Math.PI / 2; glow.position.set(ox, y + 0.03, oz);
    glow.raycast = () => {};
    g.add(glow);
  };
  lerpPath(CABIN_PATH, 5.5).forEach(([x, z, a], i) => i > 0 && addLantern(x, z, i % 2 ? 0 : Math.PI));
  lerpPath(LAKE_PATH, 6).forEach(([x, z, a], i) => i > 0 && addLantern(x, z, a + (i % 2 ? Math.PI / 2 : -Math.PI / 2)));

  // ---------- Straße: Leitpfosten ----------
  const reflMat = new THREE.MeshStandardMaterial({ color: 0x331100, emissive: new THREE.Color(0xff7a1a), emissiveIntensity: 0.6 });
  for (let x = -60; x <= 60; x += 14) {
    for (const s of [-1, 1]) {
      const z = ROAD_Z + s * 3.6;
      const y = H(x, z);
      box(g, 0.1, 1.0, 0.1, M.white, x, y + 0.5, z, { uv: 0 });
      box(g, 0.11, 0.18, 0.04, M.black, x, y + 0.85, z, { uv: 0 });
      box(g, 0.05, 0.1, 0.045, reflMat, x, y + 0.85, z, { uv: 0, cast: false });
    }
  }
  // Wegweiser
  const signTex = drawTexture(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#5b3d24'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#efe3c8'; ctx.font = `700 36px ${HAND_FONT}`; ctx.fillText('Brandner  ➜', 22, 44);
  });
  const signY = H(-1.6, 34.5);
  cyl(g, 0.05, 0.06, 1.7, M.darkWood, -1.6, signY + 0.85, 34.5, { seg: 8 });
  const sign = box(g, 1.0, 0.25, 0.04, new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.8 }), -1.6, signY + 1.5, 34.5, { uv: 0, ry: Math.PI / 2 });
  sign.rotation.y = 0;

  // ---------- Auto ----------
  const car = new THREE.Group();
  car.position.set(CAR.x, H(CAR.x, CAR.z), CAR.z);
  g.add(car);
  const paint = new THREE.MeshPhysicalMaterial({ color: 0x5a1414, roughness: 0.32, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06 });
  const carGlass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e13, roughness: 0.04, metalness: 0.3, clearcoat: 1 });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xc9ccd1, roughness: 0.15, metalness: 1 });
  // Seitenprofil (x = Länge, Front bei -x)
  const prof = new THREE.Shape();
  prof.moveTo(-2.1, 0.32);
  prof.quadraticCurveTo(-2.24, 0.34, -2.22, 0.58);
  prof.quadraticCurveTo(-2.2, 0.8, -1.95, 0.86);
  prof.lineTo(-0.9, 0.98);
  prof.quadraticCurveTo(-0.6, 1.2, -0.3, 1.4);
  prof.quadraticCurveTo(0.2, 1.47, 0.85, 1.43);
  prof.quadraticCurveTo(1.2, 1.3, 1.5, 1.02);
  prof.lineTo(1.56, 0.68);
  prof.lineTo(2.04, 0.68);
  prof.lineTo(2.06, 0.98);
  prof.quadraticCurveTo(2.2, 0.98, 2.23, 0.8);
  prof.quadraticCurveTo(2.25, 0.4, 2.1, 0.32);
  prof.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(prof, { depth: 1.56, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 4, curveSegments: 10 });
  bodyGeo.translate(0, 0, -0.78);
  const body = new THREE.Mesh(bodyGeo, paint);
  body.castShadow = body.receiveShadow = true;
  car.add(body);
  // Kofferraum-Seitenwände
  for (const s2 of [-1, 1]) box(car, 0.5, 0.32, 0.06, paint, 1.8, 0.84, s2 * 0.84, { uv: 0 });
  box(car, 0.5, 0.02, 1.62, M.rubber, 1.8, 0.69, 0, { uv: 0 });
  // Scheiben
  const ws = Math.hypot(0.6, 0.42);
  box(car, ws, 0.02, 1.5, carGlass, -0.6, 1.2, 0, { rz: -Math.atan2(0.42, 0.6), uv: 0 });
  box(car, Math.hypot(0.65, 0.41), 0.02, 1.5, carGlass, 1.17, 1.24, 0, { rz: Math.atan2(0.41, 0.65), uv: 0 });
  const side = new THREE.Shape();
  side.moveTo(-0.82, 1.02); side.quadraticCurveTo(-0.55, 1.22, -0.3, 1.36); side.lineTo(0.82, 1.38); side.quadraticCurveTo(1.15, 1.25, 1.42, 1.04); side.closePath();
  const sideGeo = new THREE.ShapeGeometry(side, 8);
  for (const s2 of [-1, 1]) {
    const sw = new THREE.Mesh(sideGeo, carGlass);
    sw.position.z = s2 * 0.885;
    if (s2 < 0) sw.rotation.y = Math.PI, sw.scale.x = -1;
    car.add(sw);
    box(car, 0.03, 0.36, 0.02, M.black, 0.3, 1.2, s2 * 0.886, { uv: 0 });
    box(car, 3.6, 0.03, 0.02, chrome, 0, 0.72, s2 * 0.9, { uv: 0 });
    box(car, 0.18, 0.03, 0.03, chrome, -0.35, 0.92, s2 * 0.9, { uv: 0 });
    box(car, 0.18, 0.03, 0.03, chrome, 0.85, 0.92, s2 * 0.9, { uv: 0 });
    box(car, 0.12, 0.08, 0.1, paint, -0.75, 1.0, s2 * 0.95, { uv: 0 });
  }
  // Schnee auf Dach & Motorhaube
  box(car, 1.05, 0.07, 1.5, M.snow, 0.28, 1.48, 0, { uv: 1 });
  box(car, 0.9, 0.05, 1.5, M.snow, -1.45, 0.93, 0, { rz: 0.11, uv: 1 });
  box(car, 4.45, 0.12, 1.84, M.black, 0, 0.33, 0, { uv: 0 });
  // Räder
  for (const [x, z] of [[-1.35, -0.8], [-1.35, 0.8], [1.35, -0.8], [1.35, 0.8]]) {
    cyl(car, 0.34, 0.34, 0.24, M.rubber, x, 0.34, z, { rx: Math.PI / 2, seg: 24 });
    cyl(car, 0.21, 0.21, 0.25, chrome, x, 0.34, z, { rx: Math.PI / 2, seg: 18 });
    cyl(car, 0.08, 0.08, 0.26, M.darkMetal, x, 0.34, z, { rx: Math.PI / 2, seg: 10 });
  }
  // Grill & Kennzeichen
  box(car, 0.04, 0.16, 0.9, M.black, -2.24, 0.62, 0, { uv: 0 });
  const plateTex = drawTexture(256, 56, (ctx) => { ctx.fillStyle = '#f2f2ee'; ctx.fillRect(0, 0, 256, 56); ctx.fillStyle = '#1d3fa0'; ctx.fillRect(0, 0, 26, 56); ctx.fillStyle = '#111'; ctx.font = 'bold 34px Arial'; ctx.fillText('IL · ZW 12', 40, 41); });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.11), new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.5 }));
  plate.position.set(2.255, 0.52, 0); plate.rotation.y = Math.PI / 2; car.add(plate);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xfff1d6), emissiveIntensity: 4 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: new THREE.Color(0xff1a10), emissiveIntensity: 2.5 });
  const headlights = [];
  for (const z of [-0.6, 0.6]) {
    box(car, 0.06, 0.12, 0.36, headMat, -2.19, 0.72, z, { uv: 0, cast: false, rz: 0.25 });
    box(car, 0.05, 0.1, 0.32, tailMat, 2.22, 0.8, z, { uv: 0, cast: false });
    const sl = new THREE.SpotLight(0xfff0d8, 40, 45, 0.42, 0.55, 1.4);
    sl.position.set(-2.3, 0.72, z);
    sl.target.position.set(-14, -0.4, z * 1.5);
    car.add(sl); car.add(sl.target);
    headlights.push(sl);
  }
  headlights[0].castShadow = true;
  headlights[0].userData.shadowTier = 2;
  headlights[0].userData.staticShadow = true;
  headlights[0].shadow.mapSize.set(1024, 1024);
  headlights[0].shadow.bias = -0.0005;
  headlights[0].userData.shadowScale = 0.5;
  const tailLight = new THREE.PointLight(0xff2010, 0.8, 4, 2);
  tailLight.position.set(2.5, 0.8, 0); car.add(tailLight);
  world.addCollider(CAR.x - 2.3, CAR.x + 2.3, CAR.z - 0.95, CAR.z + 0.95, car.position.y - 1, car.position.y + 1.5);
  // Kofferraumdeckel
  const trunk = new THREE.Group();
  trunk.position.set(1.5, 1.03, 0);
  car.add(trunk);
  box(trunk, 0.74, 0.05, 1.7, paint, 0.37, 0, 0, { uv: 0 });
  box(trunk, 0.66, 0.05, 1.5, M.snow, 0.36, 0.045, 0, { uv: 1 });
  const jerry = new THREE.Group();
  box(jerry, 0.35, 0.42, 0.16, M.jerry, 0, 0.21, 0, { uv: 0 });
  box(jerry, 0.2, 0.06, 0.04, M.jerry, 0.02, 0.46, 0, { uv: 0 });
  cyl(jerry, 0.025, 0.025, 0.08, M.darkMetal, -0.12, 0.45, 0, { seg: 8, rz: 0.5 });
  jerry.position.set(1.8, 0.78, 0.25); jerry.rotation.set(Math.PI / 2, 0, 0.25);
  hitBox(jerry, 0.45, 0.5, 0.3, 0, 0.21, 0);
  addSparkle(jerry, new THREE.Vector3(0, 0.5, 0), 0.14);
  car.add(jerry);
  jerry.visible = true;
  const trunkHit = hitBox(car, 0.5, 0.25, 1.7, 2.05, 1.0, 0);
  const doorHit = hitBox(car, 1.1, 0.8, 0.2, -0.2, 0.9, -0.95);
  refs.car = { group: car, trunk, trunkHit, doorHit, jerry, headlights, headMat, open: false, lightsOn: true, pos: car.position.clone().add(new THREE.Vector3(2.2, 0.8, 0)) };

  // ---------- Briefkasten ----------
  const mb = new THREE.Group();
  const mby = H(MAILBOX.x, MAILBOX.z);
  mb.position.set(MAILBOX.x, mby, MAILBOX.z);
  g.add(mb);
  cyl(mb, 0.05, 0.06, 1.1, M.darkWood, 0, 0.55, 0, { seg: 8 });
  const mbMat = new THREE.MeshStandardMaterial({ color: 0x2d4a3a, roughness: 0.5, metalness: 0.5 });
  box(mb, 0.45, 0.03, 0.26, mbMat, 0, 1.12, 0, { uv: 0 });
  box(mb, 0.45, 0.3, 0.03, mbMat, 0, 1.27, -0.13, { uv: 0 });
  box(mb, 0.45, 0.3, 0.03, mbMat, 0, 1.27, 0.13, { uv: 0 });
  box(mb, 0.03, 0.3, 0.26, mbMat, 0.22, 1.27, 0, { uv: 0 });
  box(mb, 0.47, 0.05, 0.3, mbMat, 0, 1.44, 0, { uv: 0 });
  box(mb, 0.5, 0.08, 0.34, M.snow, 0, 1.5, 0, { uv: 1 });
  const nameTex = drawTexture(128, 32, (ctx) => { ctx.fillStyle = '#ddd'; ctx.fillRect(0, 0, 128, 32); ctx.fillStyle = '#111'; ctx.font = 'bold 18px Arial'; ctx.fillText('E. BRANDNER', 6, 23); });
  const nameTag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.055), new THREE.MeshStandardMaterial({ map: nameTex }));
  nameTag.position.set(0, 1.27, 0.147); mb.add(nameTag);
  const mbLid = new THREE.Group(); mbLid.position.set(-0.225, 1.12, 0); mb.add(mbLid);
  box(mbLid, 0.03, 0.3, 0.26, mbMat, 0, 0.15, 0, { uv: 0 });
  cyl(mbLid, 0.015, 0.015, 0.05, M.brass, -0.03, 0.24, 0, { rz: Math.PI / 2, seg: 8 });
  const letter = makeNote('Für dich.', 0.2, 0.13, '#e8dcc0');
  letter.position.set(0.02, 0.025, 0); letter.rotation.y = Math.PI / 2;
  mbLid.parent.add(letter); letter.position.set(0.02, 1.145, 0);
  const mbHit = hitBox(mb, 0.55, 0.45, 0.4, 0, 1.28, 0);
  mb.rotation.y = 0;
  world.addCollider(MAILBOX.x - 0.25, MAILBOX.x + 0.25, MAILBOX.z - 0.18, MAILBOX.z + 0.18, -5, 5);
  refs.mailbox = { group: mb, lid: mbLid, letter, hit: mbHit, open: false, pos: new THREE.Vector3(MAILBOX.x, mby + 1.3, MAILBOX.z) };

  // ---------- Vogelhaus (Wort #2) ----------
  const bh = new THREE.Group();
  bh.position.set(BIRDHOUSE.x, H(BIRDHOUSE.x, BIRDHOUSE.z), BIRDHOUSE.z);
  g.add(bh);
  cyl(bh, 0.04, 0.05, 1.5, M.darkWood, 0, 0.75, 0, { seg: 8 });
  box(bh, 0.32, 0.3, 0.3, M.deck, 0, 1.65, 0, { uv: 0.5 });
  const hole = cyl(bh, 0.045, 0.045, 0.02, M.soot, 0, 1.7, 0.151, { rx: Math.PI / 2, seg: 12 });
  const bhRoof = new THREE.Group(); bhRoof.position.set(0, 1.8, -0.17); bh.add(bhRoof);
  box(bhRoof, 0.42, 0.03, 0.42, M.darkWood, 0, 0.02, 0.17, { uv: 0.5 });
  box(bhRoof, 0.44, 0.07, 0.44, M.snow, 0, 0.065, 0.17, { uv: 0.5 });
  const card2 = makeCard(2);
  card2.position.set(0, 1.79, 0); card2.visible = false;
  bh.add(card2);
  const bhHit = hitBox(bh, 0.5, 0.5, 0.5, 0, 1.7, 0);
  world.addCollider(BIRDHOUSE.x - 0.12, BIRDHOUSE.x + 0.12, BIRDHOUSE.z - 0.12, BIRDHOUSE.z + 0.12, -5, 5);
  refs.birdhouse = { group: bh, roof: bhRoof, hit: bhHit, open: false, pos: bh.position.clone().setY(bh.position.y + 1.7) };
  refs.card2 = card2;

  // ---------- Hundehütte (Wort #8) ----------
  const dh = new THREE.Group();
  dh.position.set(DOGHOUSE.x, H(DOGHOUSE.x, DOGHOUSE.z), DOGHOUSE.z);
  dh.rotation.y = Math.PI * 0.15;
  g.add(dh);
  box(dh, 1.0, 0.75, 1.2, M.deck, 0, 0.375, 0, { uv: 1 });
  const dRoofShape = new THREE.Shape(); dRoofShape.moveTo(-0.6, 0); dRoofShape.lineTo(0.6, 0); dRoofShape.lineTo(0, 0.45); dRoofShape.closePath();
  for (const s of [-1, 1]) box(dh, 0.75, 0.04, 1.35, M.darkWood, s * 0.27, 0.95, 0, { rz: -s * 0.65, uv: 1 });
  for (const s of [-1, 1]) box(dh, 0.75, 0.06, 1.38, M.snow, s * 0.28, 0.99, 0, { rz: -s * 0.65, uv: 1 });
  box(dh, 0.4, 0.5, 0.02, M.soot, 0, 0.27, 0.605, { uv: 0 });
  const dogSignTex = drawTexture(128, 40, (ctx) => { ctx.fillStyle = '#6b4a2b'; ctx.fillRect(0, 0, 128, 40); ctx.fillStyle = '#f2e6cc'; ctx.font = `700 30px ${HAND_FONT}`; ctx.fillText('BYTE', 30, 30); });
  const dogSign = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.1), new THREE.MeshStandardMaterial({ map: dogSignTex, roughness: 0.8 }));
  dogSign.position.set(0, 0.64, 0.612); dh.add(dogSign);
  // Napf
  const bowl = new THREE.Group();
  bowl.position.set(0.5, 0.0, 1.05);
  dh.add(bowl);
  const bowlMat = new THREE.MeshStandardMaterial({ color: 0x8a1f1a, roughness: 0.4, metalness: 0.5 });
  const bowlMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.08, 20, 1, true), bowlMat);
  bowlMesh.material.side = THREE.DoubleSide; bowlMesh.position.y = 0.04; bowl.add(bowlMesh);
  cyl(bowl, 0.13, 0.13, 0.04, M.snow, 0, 0.05, 0, { seg: 16 });
  const dhHit = hitBox(dh, 0.6, 0.6, 0.2, 0, 0.3, 0.62);
  world.addCollider(DOGHOUSE.x - 0.72, DOGHOUSE.x + 0.72, DOGHOUSE.z - 0.75, DOGHOUSE.z + 0.75, -5, 5);
  refs.doghouse = { group: dh, hit: dhHit, pos: new THREE.Vector3(DOGHOUSE.x, dh.position.y + 0.4, DOGHOUSE.z) };
  dhHit.updateWorldMatrix(true, false);
  refs.doghouse.front = new THREE.Vector3().setFromMatrixPosition(dhHit.matrixWorld);

  // ---------- Holzstapel ----------
  const wp = new THREE.Group();
  wp.position.set(WOODPILE.x, H(WOODPILE.x, WOODPILE.z), WOODPILE.z);
  g.add(wp);
  const rnd = mulberry32(21);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) {
    const l = cyl(wp, 0.11, 0.12, 0.55, M.bark, -1.0 + i * 0.24 + r * 0.12, 0.12 + r * 0.21, 0, { rx: Math.PI / 2, seg: 9 });
    l.rotation.z = (rnd() - 0.5) * 0.1;
  }
  box(wp, 2.3, 0.1, 0.65, M.snow, -0.1, 0.92, 0, { uv: 1 });
  cyl(wp, 0.25, 0.28, 0.45, M.bark, 1.7, 0.22, 0.3, { seg: 12 });
  box(wp, 0.04, 0.5, 0.04, M.darkWood, 1.7, 0.62, 0.3, { rz: 0.3, uv: 0 });
  box(wp, 0.18, 0.08, 0.02, M.metal, 1.63, 0.46, 0.3, { uv: 0 });
  world.colliderFromObject(wp, 0.02);

  // ---------- Schuppen ----------
  buildShed(world, g, refs);

  // ---------- Stromleitung ----------
  const poleTop = [];
  for (const [x, z] of [[10.6, -3.6]]) {
    const y = H(x, z);
    cyl(g, 0.1, 0.13, 5.2, M.darkWood, x, y + 2.6, z, { seg: 8 });
    box(g, 0.9, 0.08, 0.08, M.darkWood, x, y + 4.9, z, { uv: 0, ry: 0.4 });
    poleTop.push(new THREE.Vector3(x, y + 4.95, z));
    world.addCollider(x - 0.15, x + 0.15, z - 0.15, z + 0.15, -5, 10);
  }
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  const sag = (a, b) => {
    const pts = [];
    for (let i = 0; i <= 16; i++) { const t = i / 16; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 0.45; pts.push(p); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.012, 4), wireMat);
    tube.castShadow = true;
    g.add(tube);
  };
  sag(new THREE.Vector3(SHED.minX + 0.6, 2.4, -6.4), poleTop[0]);
  sag(poleTop[0], new THREE.Vector3(6.15, FLOOR_Y + 2.5, -3.5));

  // ---------- See & Steg ----------
  const ice = new THREE.Mesh(new THREE.CircleGeometry(LAKE.r + 1.5, 64), new THREE.MeshStandardMaterial({ ...iceTextures(), roughness: 0.18, metalness: 0.05, color: 0xd6e6f5 }));
  ice.rotation.x = -Math.PI / 2;
  ice.position.set(LAKE.x, LAKE.iceY, LAKE.z);
  ice.receiveShadow = true;
  g.add(ice);
  world.addFloor(LAKE.x - LAKE.r - 2, LAKE.x + LAKE.r + 2, LAKE.z - LAKE.r - 2, LAKE.z + LAKE.r + 2, LAKE.iceY, 'ice', 0);
  world.lake = { x: LAKE.x, z: LAKE.z, r: LAKE.r + 0.5, y: LAKE.iceY };
  const pier = new THREE.Group(); g.add(pier);
  const len = PIER.x0 - PIER.x1, cx = (PIER.x0 + PIER.x1) / 2;
  for (let x = PIER.x1; x < PIER.x0; x += 0.24) box(pier, 0.21, 0.06, PIER.w, M.deck, x + 0.12, PIER.y - 0.03, PIER.z, { uv: 1, ry: (rnd() - 0.5) * 0.02 });
  for (let x = PIER.x1 + 0.2; x < PIER.x0; x += 2.2) for (const s of [-1, 1]) cyl(pier, 0.09, 0.1, 1.6, M.darkWood, x, PIER.y - 0.75, PIER.z + s * (PIER.w / 2 - 0.05), { seg: 8 });
  world.addFloor(PIER.x1, PIER.x0 + 0.3, PIER.z - PIER.w / 2, PIER.z + PIER.w / 2, PIER.y, 'wood', 2);
  // Angelausrüstung, Eisloch
  const hole2 = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), new THREE.MeshStandardMaterial({ color: 0x0a1622, roughness: 0.05, metalness: 0.3 }));
  hole2.rotation.x = -Math.PI / 2; hole2.position.set(PIER.x1 - 1.4, LAKE.iceY + 0.01, PIER.z + 0.9); g.add(hole2);
  const bucket = cyl(g, 0.16, 0.13, 0.3, new THREE.MeshStandardMaterial({ color: 0x3b5d7a, roughness: 0.5 }), PIER.x1 + 0.7, PIER.y + 0.15, PIER.z - 0.55, { seg: 14 });
  const rod = cyl(g, 0.01, 0.015, 2.0, M.black, PIER.x1 + 1.2, PIER.y + 0.6, PIER.z + 0.7, { seg: 6, rz: 0.9 });
  // Angelkiste (Wort #9 + Schlüssel)
  const tb = new THREE.Group();
  tb.position.set(PIER.x1 + 0.5, PIER.y, PIER.z + 0.3);
  tb.rotation.y = Math.PI / 2 + 0.2;
  g.add(tb);
  const tbMat = new THREE.MeshStandardMaterial({ color: 0x2f5a3b, roughness: 0.45, metalness: 0.5 });
  box(tb, 0.5, 0.02, 0.28, tbMat, 0, 0.01, 0, { uv: 0 });
  box(tb, 0.5, 0.2, 0.02, tbMat, 0, 0.1, -0.13, { uv: 0 });
  box(tb, 0.5, 0.2, 0.02, tbMat, 0, 0.1, 0.13, { uv: 0 });
  box(tb, 0.02, 0.2, 0.28, tbMat, -0.24, 0.1, 0, { uv: 0 });
  box(tb, 0.02, 0.2, 0.28, tbMat, 0.24, 0.1, 0, { uv: 0 });
  const tbLid = new THREE.Group(); tbLid.position.set(0, 0.2, -0.14); tb.add(tbLid);
  box(tbLid, 0.52, 0.025, 0.3, tbMat, 0, 0.012, 0.15, { uv: 0 });
  box(tbLid, 0.5, 0.04, 0.28, M.snow, 0, 0.04, 0.15, { uv: 1 });
  cyl(tbLid, 0.012, 0.012, 0.16, M.metal, 0, 0.05, 0.15, { rz: Math.PI / 2, seg: 6 });
  const card9 = makeCard(9);
  card9.position.set(-0.1, 0.03, 0); tb.add(card9);
  const smallKey = new THREE.Group();
  cyl(smallKey, 0.018, 0.018, 0.004, M.brass, 0, 0, 0, { seg: 12 });
  box(smallKey, 0.05, 0.004, 0.008, M.brass, 0.035, 0, 0, { uv: 0 });
  box(smallKey, 0.008, 0.004, 0.012, M.brass, 0.055, 0, 0.008, { uv: 0 });
  smallKey.position.set(0.12, 0.03, 0.02); tb.add(smallKey);
  hitBox(smallKey, 0.12, 0.06, 0.1, 0.03, 0, 0);
  addSparkle(smallKey, new THREE.Vector3(0, 0.03, 0), 0.1);
  const tbHit = hitBox(tb, 0.56, 0.3, 0.34, 0, 0.12, 0);
  world.addCollider(tb.position.x - 0.2, tb.position.x + 0.2, tb.position.z - 0.28, tb.position.z + 0.28, -5, PIER.y + 0.25);
  refs.tackle = { group: tb, lid: tbLid, hit: tbHit, open: false, pos: tb.position.clone().setY(PIER.y + 0.2) };
  refs.card9 = card9; refs.smallKey = smallKey;
  // Laterne am Steg
  const ly = H(PIER.x0 + 0.4, PIER.z - 1.2);
  cyl(g, 0.05, 0.06, 1.8, M.darkWood, PIER.x0 + 0.4, ly + 0.9, PIER.z - 1.2, { seg: 8 });
  cyl(g, 0.09, 0.08, 0.18, lanternMat, PIER.x0 + 0.4, ly + 1.85, PIER.z - 1.2, { seg: 8, cast: false });
  const pierLight = new THREE.PointLight(0xffa64d, 4, 12, 1.8);
  pierLight.position.set(PIER.x0 + 0.4, ly + 1.75, PIER.z - 1.2);
  g.add(pierLight);
  world.addCollider(PIER.x0 + 0.3, PIER.x0 + 0.5, PIER.z - 1.3, PIER.z - 1.1, -5, 5);

  // Grenzpfähle / Zaunreste in der Nähe der Hütte
  for (let i = 0; i < 8; i++) {
    const x = -19 + i * 2.4, z = 11.5 + Math.sin(i) * 0.3;
    const y = H(x, z);
    cyl(g, 0.05, 0.06, 1.1, M.darkWood, x, y + 0.4, z, { seg: 6, rz: (rnd() - 0.5) * 0.2 });
    if (i < 7) box(g, 2.4, 0.06, 0.04, M.darkWood, x + 1.2, y + 0.75, z, { uv: 1, rz: (rnd() - 0.5) * 0.1 });
  }
  return g;
}

function buildShed(world, g, refs) {
  const M = materials();
  const S = SHED;
  const sh = new THREE.Group();
  g.add(sh);
  const y0 = S.floorY;
  const boards = M.deck;
  box(sh, S.maxX - S.minX + 0.2, 0.25, S.maxZ - S.minZ + 0.2, M.stone, S.x, y0 - 0.12, (S.minZ + S.maxZ) / 2, { uv: 1.5 });
  box(sh, S.maxX - S.minX - 0.1, 0.03, S.maxZ - S.minZ - 0.1, M.floor, S.x, y0 + 0.01, (S.minZ + S.maxZ) / 2, { uv: 2 });
  world.addFloor(S.minX, S.maxX, S.minZ, S.maxZ, y0 + 0.02, 'wood', 1);
  const wallH = S.wallH, frontH = wallH, backH = wallH + 0.6;
  // Wände (Nord hoch, Süd niedrig)
  buildWall(world, sh, { axis: 'x', c: S.minZ, a: S.minX - 0.06, b: S.maxX + 0.06, y0, height: backH, thickness: 0.12, mats: [boards], uv: 1.6 });
  buildWall(world, sh, { axis: 'x', c: S.maxZ, a: S.minX - 0.06, b: S.maxX + 0.06, y0, height: frontH, thickness: 0.12, mats: [boards], uv: 1.6,
    openings: [{ at: 16.6, width: 0.7, bottom: 1.0, top: 1.7 }] });
  buildWall(world, sh, { axis: 'z', c: S.maxX, a: S.minZ, b: S.maxZ, y0, height: frontH, thickness: 0.12, mats: [boards], uv: 1.6 });
  buildWall(world, sh, { axis: 'z', c: S.minX, a: S.minZ, b: S.maxZ, y0, height: frontH, thickness: 0.12, mats: [boards], uv: 1.6,
    openings: [{ at: -8.2, width: 1.0, bottom: 0, top: 2.0 }] });
  // Fensterscheibe
  box(sh, 0.7, 0.7, 0.02, M.glass, 16.6, y0 + 1.35, S.maxZ, { uv: 0, cast: false });
  // obere Wanddreiecke als Box-Annäherung
  for (const x of [S.minX, S.maxX]) box(sh, 0.12, 0.6, S.maxZ - S.minZ, boards, x, y0 + frontH + 0.25, (S.minZ + S.maxZ) / 2 - 0.4, { uv: 1.6 });
  // Pultdach
  const rl = Math.hypot(S.maxZ - S.minZ + 0.8, 0.6);
  const ang = Math.atan2(0.6, S.maxZ - S.minZ);
  box(sh, S.maxX - S.minX + 0.6, 0.12, rl, M.roof, S.x, y0 + frontH + 0.36, (S.minZ + S.maxZ) / 2, { rx: ang, uv: 2 });
  box(sh, S.maxX - S.minX + 0.62, 0.12, rl, M.snow, S.x, y0 + frontH + 0.47, (S.minZ + S.maxZ) / 2, { rx: ang, uv: 2 });
  box(sh, S.maxX - S.minX, 0.05, S.maxZ - S.minZ, boards, S.x, y0 + frontH + 0.05, (S.minZ + S.maxZ) / 2, { uv: 1.6 });
  refs.shedDoor = makeDoor(world, sh, { axis: 'z', at: -8.2, c: S.minX, width: 1.0, height: 1.98, hingeSide: -1, openAngle: -Math.PI / 2 * 0.9, mat: boards, name: 'Schuppentür', y0 });
  world.addIndoorZone(S.minX, S.maxX, S.minZ, S.maxZ, 'shed');

  // Werkbank
  const wb = new THREE.Group(); sh.add(wb);
  box(wb, 2.2, 0.06, 0.6, M.darkWood, 16.1, y0 + 0.9, -9.2, { uv: 1 });
  for (const [dx, dz] of [[-1.0, -0.25], [1.0, -0.25], [-1.0, 0.25], [1.0, 0.25]]) box(wb, 0.07, 0.88, 0.07, M.darkWood, 16.1 + dx, y0 + 0.44, -9.2 + dz, { uv: 1 });
  box(wb, 2.1, 0.03, 0.5, M.darkWood, 16.1, y0 + 0.25, -9.2, { uv: 1 });
  world.colliderFromObject(wb, 0.02);
  // Werkzeuge an der Wand
  const toolMat = M.darkMetal;
  box(sh, 0.6, 0.12, 0.02, toolMat, 15.5, y0 + 1.6, -9.52, { uv: 0, rz: 0.1 });
  box(sh, 0.04, 0.35, 0.03, M.darkWood, 16.3, y0 + 1.55, -9.52, { uv: 0 });
  box(sh, 0.14, 0.06, 0.04, toolMat, 16.3, y0 + 1.72, -9.52, { uv: 0 });
  cyl(sh, 0.12, 0.12, 0.03, toolMat, 16.9, y0 + 1.6, -9.52, { rx: Math.PI / 2, seg: 20 });
  // Farbdosen, Schraubstock
  for (let i = 0; i < 3; i++) cyl(sh, 0.08, 0.08, 0.14, [M.red, M.metal, M.green][i], 15.3 + i * 0.2, y0 + 0.33, -9.2, { seg: 12 });
  box(sh, 0.16, 0.12, 0.12, M.darkMetal, 17.0, y0 + 0.99, -9.3, { uv: 0 });
  const card7 = makeCard(7);
  card7.position.set(16.25, y0 + 0.935, -9.1); card7.rotation.y = 0.6;
  sh.add(card7);
  refs.card7 = card7;
  const noteGen = makeNote('Generator', 0.16, 0.22);
  noteGen.position.set(15.7, y0 + 0.935, -9.15); noteGen.rotation.y = -0.2;
  sh.add(noteGen);
  refs.noteGen = noteGen;
  // Generator
  const gen = new THREE.Group();
  gen.position.set(16.75, y0, -7.15);
  sh.add(gen);
  const genBody = new THREE.Group(); gen.add(genBody);
  const yellow = new THREE.MeshStandardMaterial({ color: 0xc99a1c, roughness: 0.4, metalness: 0.3 });
  for (const [x, z] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) cyl(genBody, 0.02, 0.02, 0.6, M.darkMetal, x, 0.3, z, { seg: 6 });
  for (const y of [0.02, 0.6]) for (const z of [-0.25, 0.25]) cyl(genBody, 0.02, 0.02, 0.8, M.darkMetal, 0, y, z, { rz: Math.PI / 2, seg: 6 });
  box(genBody, 0.45, 0.35, 0.38, M.darkMetal, -0.12, 0.25, 0, { uv: 0 });
  box(genBody, 0.3, 0.3, 0.36, yellow, 0.23, 0.26, 0, { uv: 0 });
  box(genBody, 0.6, 0.16, 0.36, yellow, 0, 0.55, 0, { uv: 0 });
  cyl(genBody, 0.04, 0.04, 0.04, M.black, -0.18, 0.65, 0, { seg: 10 });
  cyl(genBody, 0.03, 0.03, 0.3, M.metal, -0.35, 0.35, 0.18, { rz: Math.PI / 2, seg: 8 });
  const genLed = box(genBody, 0.02, 0.02, 0.01, new THREE.MeshStandardMaterial({ color: 0x220000, emissive: new THREE.Color(0x33ff55), emissiveIntensity: 0 }), 0.3, 0.32, 0.185, { uv: 0 });
  const cordHandle = box(genBody, 0.1, 0.025, 0.025, M.black, -0.12, 0.3, 0.21, { uv: 0 });
  const genHit = hitBox(gen, 0.9, 0.75, 0.65, 0, 0.35, 0);
  world.addCollider(16.3, 17.2, -7.45, -6.85, -5, y0 + 0.7);
  // Glühbirne
  cyl(sh, 0.004, 0.004, 0.4, M.black, 16.0, y0 + frontH - 0.0, -8.0, { seg: 4, cast: false });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.lampOff);
  bulb.position.set(16.0, y0 + frontH - 0.22, -8.0); sh.add(bulb);
  const shedLight = new THREE.PointLight(0xffd29a, 0, 7, 1.8);
  shedLight.position.set(16.0, y0 + frontH - 0.3, -8.0); sh.add(shedLight);
  refs.cabinLights.push({ light: shedLight, target: 10 });
  refs.generator = { group: gen, body: genBody, hit: genHit, led: genLed, pos: new THREE.Vector3(16.75, y0 + 0.4, -7.15) };
}
