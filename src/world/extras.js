import * as THREE from 'three';
import { drawTexture, HAND_FONT } from '../core/textures.js';
import { box, cyl } from './world.js';
import { materials } from './materials.js';
import { addSparkle, hitBox } from './props.js';
import { FLOOR_Y as F, SHED, PIER } from './layout.js';
import { MEMORIES } from '../game/content.js';

// ---------- Polaroid-Fotos (prozedural gemalt) ----------
const memCanvases = {};
export function memoryCanvas(id) { return memCanvases[id]; }

function paintScene(ctx, x, y, w, h, scene) {
  const sky = (a, b) => { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); };
  const snowGround = (top, col = '#e9eef2') => { ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + h * top); for (let i = 0; i <= 10; i++) ctx.lineTo(x + (w * i) / 10, y + h * top + Math.sin(i * 1.7) * 4); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.fill(); };
  const pine = (px, py, s, c = '#23382c') => { ctx.fillStyle = c; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.moveTo(px, py - s * (1.1 - k * 0.3)); ctx.lineTo(px - s * (0.35 + k * 0.12), py - s * (0.4 - k * 0.3)); ctx.lineTo(px + s * (0.35 + k * 0.12), py - s * (0.4 - k * 0.3)); ctx.fill(); } };
  const person = (px, py, s, coat, hat) => {
    ctx.fillStyle = coat; ctx.beginPath(); ctx.ellipse(px, py, s * 0.32, s * 0.55, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2b993'; ctx.beginPath(); ctx.arc(px, py - s * 0.72, s * 0.2, 0, 7); ctx.fill();
    if (hat) { ctx.fillStyle = hat; ctx.beginPath(); ctx.arc(px, py - s * 0.78, s * 0.21, Math.PI, 0); ctx.fill(); }
  };
  const dog = (px, py, s) => {
    ctx.fillStyle = '#c08a4c';
    ctx.beginPath(); ctx.ellipse(px, py, s * 0.5, s * 0.28, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(px + s * 0.45, py - s * 0.25, s * 0.22, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a5a2c'; ctx.beginPath(); ctx.ellipse(px + s * 0.38, py - s * 0.38, s * 0.07, s * 0.14, -0.4, 0, 7); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(px + s * 0.6, py - s * 0.24, s * 0.035, 0, 7); ctx.fill();
    ctx.fillStyle = '#c08a4c'; for (const dx of [-0.32, -0.12, 0.15, 0.32]) ctx.fillRect(px + dx * s - s * 0.04, py + s * 0.12, s * 0.08, s * 0.2);
  };
  if (scene === 'sparkler') {
    sky('#0b1020', '#1c2238');
    for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`; ctx.fillRect(x + Math.random() * w, y + Math.random() * h * 0.5, 1.5, 1.5); }
    ctx.fillStyle = '#4a3324'; ctx.fillRect(x, y + h * 0.7, w, h * 0.3);
    person(x + w * 0.36, y + h * 0.66, h * 0.32, '#3b2f2a', '#7a1d17');
    person(x + w * 0.62, y + h * 0.66, h * 0.32, '#2c3a52');
    for (const [sx, sy] of [[0.47, 0.42], [0.73, 0.4]]) {
      const cx = x + w * sx, cy = y + h * sy;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, h * 0.16); g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, h * 0.16, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255,235,170,0.9)'; ctx.lineWidth = 1.2;
      for (let k = 0; k < 14; k++) { const a = Math.random() * 7, r = h * (0.04 + Math.random() * 0.1); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke(); }
    }
    dog(x + w * 0.18, y + h * 0.84, h * 0.22);
  } else if (scene === 'puppy') {
    sky('#9fb3c8', '#dfe7ee');
    snowGround(0.55);
    pine(x + w * 0.15, y + h * 0.56, h * 0.4); pine(x + w * 0.85, y + h * 0.58, h * 0.48);
    dog(x + w * 0.48, y + h * 0.74, h * 0.34);
    ctx.fillStyle = '#7a1d17'; ctx.fillRect(x + w * 0.58, y + h * 0.66, w * 0.18, h * 0.05);
  } else if (scene === 'desk') {
    sky('#2a1f18', '#140f0c');
    ctx.fillStyle = '#5a3d27'; ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
    ctx.fillStyle = '#cfc6b1'; ctx.fillRect(x + w * 0.52, y + h * 0.36, w * 0.36, h * 0.32);
    ctx.fillStyle = '#1f6a52'; ctx.fillRect(x + w * 0.55, y + h * 0.39, w * 0.3, h * 0.23);
    ctx.fillStyle = '#f7931a'; ctx.font = `bold ${Math.round(h * 0.09)}px Arial`; ctx.fillText('50 BTC', x + w * 0.57, y + h * 0.53);
    person(x + w * 0.3, y + h * 0.7, h * 0.4, '#4b5a3a');
    const g = ctx.createRadialGradient(x + w * 0.3, y + h * 0.36, 0, x + w * 0.3, y + h * 0.36, h * 0.14);
    g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(1, 'rgba(255,255,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x + w * 0.3, y + h * 0.36, h * 0.14, 0, 7); ctx.fill();
    ctx.fillStyle = '#e2b993'; ctx.fillRect(x + w * 0.39, y + h * 0.42, w * 0.05, h * 0.09);
  } else if (scene === 'generator') {
    sky('#3a3530', '#1e1b18');
    ctx.fillStyle = '#4a3a2a'; ctx.fillRect(x, y + h * 0.7, w, h * 0.3);
    ctx.fillStyle = '#c99a1c'; ctx.fillRect(x + w * 0.25, y + h * 0.42, w * 0.5, h * 0.3);
    ctx.fillStyle = '#24272b'; ctx.fillRect(x + w * 0.28, y + h * 0.5, w * 0.2, h * 0.2);
    ctx.strokeStyle = '#24272b'; ctx.lineWidth = 3; ctx.strokeRect(x + w * 0.22, y + h * 0.4, w * 0.56, h * 0.34);
    ctx.fillStyle = 'rgba(30,20,10,0.6)'; ctx.beginPath();
    const hx = x + w * 0.5, hy = y + h * 0.86, hs = h * 0.06;
    ctx.moveTo(hx, hy + hs); ctx.bezierCurveTo(hx - hs * 2, hy - hs * 0.5, hx - hs * 0.6, hy - hs * 1.6, hx, hy - hs * 0.4);
    ctx.bezierCurveTo(hx + hs * 0.6, hy - hs * 1.6, hx + hs * 2, hy - hs * 0.5, hx, hy + hs); ctx.fill();
  } else if (scene === 'lake') {
    sky('#b9c9d8', '#e9eff4');
    pine(x + w * 0.1, y + h * 0.45, h * 0.3); pine(x + w * 0.24, y + h * 0.46, h * 0.36); pine(x + w * 0.9, y + h * 0.45, h * 0.34);
    ctx.fillStyle = '#d6e6f5'; ctx.fillRect(x, y + h * 0.45, w, h * 0.55);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + Math.random() * w, y + h * (0.5 + Math.random() * 0.4)); ctx.lineTo(x + Math.random() * w, y + h * (0.5 + Math.random() * 0.4)); ctx.stroke(); }
    person(x + w * 0.35, y + h * 0.72, h * 0.3, '#3b2f2a', '#7a1d17');
    person(x + w * 0.68, y + h * 0.74, h * 0.3, '#2c3a52', '#2a5a3a');
    ctx.fillStyle = '#7a1d17'; ctx.beginPath(); ctx.ellipse(x + w * 0.52, y + h * 0.86, w * 0.05, h * 0.025, 0, 0, 7); ctx.fill();
  } else {
    sky('#8fb6d8', '#d9e8f2');
    ctx.fillStyle = '#5f8a4a'; ctx.fillRect(x, y + h * 0.72, w, h * 0.28);
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(x + w * 0.47, y + h * 0.5, w * 0.06, h * 0.25);
    ctx.save(); ctx.translate(x + w * 0.5, y + h * 0.42); ctx.rotate(-0.18);
    ctx.fillStyle = '#9a6b3e'; ctx.fillRect(-w * 0.13, -h * 0.08, w * 0.26, h * 0.18);
    ctx.fillStyle = '#7a1d17'; ctx.beginPath(); ctx.moveTo(-w * 0.17, -h * 0.07); ctx.lineTo(0, -h * 0.2); ctx.lineTo(w * 0.17, -h * 0.07); ctx.fill();
    ctx.fillStyle = '#2a1a10'; ctx.beginPath(); ctx.arc(0, 0, h * 0.035, 0, 7); ctx.fill();
    ctx.restore();
    person(x + w * 0.24, y + h * 0.78, h * 0.34, '#3b2f2a');
    ctx.fillStyle = '#e2b993'; ctx.fillRect(x + w * 0.3, y + h * 0.62, w * 0.08, h * 0.04);
  }
}

function polaroidTexture(m) {
  const W = 240, H = 290;
  let canvasRef = null;
  const tex = drawTexture(W, H, (ctx) => {
    canvasRef = ctx.canvas;
    ctx.fillStyle = '#f4f1e8'; ctx.fillRect(0, 0, W, H);
    const px = 16, py = 16, pw = W - 32, ph = 204;
    ctx.save(); ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
    paintScene(ctx, px, py, pw, ph, m.scene);
    // Vergilbung, Vignette, Korn – wie ein altes Sofortbild
    const img = ctx.getImageData(px, py, pw, ph);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * 18;
      img.data[i] = Math.min(255, img.data[i] * 1.04 + 14 + n);
      img.data[i + 1] = Math.min(255, img.data[i + 1] * 0.98 + 6 + n);
      img.data[i + 2] = img.data[i + 2] * 0.82 + n;
    }
    ctx.putImageData(img, px, py);
    const v = ctx.createRadialGradient(px + pw / 2, py + ph / 2, ph * 0.2, px + pw / 2, py + ph / 2, ph * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,20,0,0.45)');
    ctx.fillStyle = v; ctx.fillRect(px, py, pw, ph);
    ctx.restore();
    ctx.fillStyle = 'rgba(40,45,70,0.85)';
    ctx.font = `600 26px ${HAND_FONT}`; ctx.textAlign = 'center';
    ctx.fillText(m.title, W / 2, 256);
  });
  memCanvases[m.id] = canvasRef;
  return tex;
}

export function makePolaroid(m, standing = false) {
  const tex = polaroidTexture(m);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
  const geo = new THREE.BoxGeometry(0.088, 0.106, 0.0025);
  // ein Material für alle Seiten = ein Draw Call (Rückseite ist im Spiel nie zu sehen)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  if (!standing) mesh.rotation.x = -Math.PI / 2;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 0.08), new THREE.MeshBasicMaterial({ visible: false }));
  mesh.add(hit);
  addSparkle(mesh, new THREE.Vector3(0, 0, 0.03), 0.1);
  mesh.userData.memory = m;
  return mesh;
}

// Darstellung für die Detailansicht: großes Foto mit leichter Wölbung
export function polaroidDisplay(m) {
  const g = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: polaroidTexture(m), roughness: 0.5 });
  const back = new THREE.MeshStandardMaterial({ color: 0xe8e3d6, roughness: 0.8 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.06, 0.012), [back, back, back, back, front, back]));
  return g;
}

export function buildExtras(world, scene) {
  const M = materials();
  const refs = world.refs;
  const cabin = scene.getObjectByName('cabin');
  const outdoor = scene.getObjectByName('outdoor');

  // ---------- Beistelltisch mit Anrufbeantworter ----------
  const tx = -5.45, tz = 4.45;
  box(cabin, 0.46, 0.04, 0.46, M.darkWood, tx, F + 0.6, tz, { uv: 1 });
  for (const [dx, dz] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) box(cabin, 0.04, 0.58, 0.04, M.darkWood, tx + dx, F + 0.29, tz + dz, { uv: 1 });
  world.addCollider(tx - 0.25, tx + 0.25, tz - 0.25, tz + 0.25, F - 1, F + 0.62);
  const am = new THREE.Group();
  am.position.set(tx + 0.02, F + 0.62, tz - 0.02);
  am.rotation.y = 0.5;
  cabin.add(am);
  const amMat = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.45, metalness: 0.2 });
  box(am, 0.24, 0.055, 0.17, amMat, 0, 0.028, 0, { uv: 0 });
  box(am, 0.1, 0.012, 0.06, new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.15, metalness: 0.4 }), -0.04, 0.058, -0.02, { uv: 0 });
  for (let i = 0; i < 4; i++) box(am, 0.022, 0.01, 0.018, M.plastic, 0.035 + i * 0.026, 0.06, 0.045, { uv: 0 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: new THREE.Color(0xff2a1a), emissiveIntensity: 0 });
  const led = box(am, 0.012, 0.008, 0.012, ledMat, 0.09, 0.06, -0.05, { uv: 0, cast: false });
  // Hörer
  box(am, 0.07, 0.03, 0.2, amMat, -0.15, 0.04, 0, { uv: 0 });
  const amHit = hitBox(am, 0.34, 0.14, 0.26, -0.03, 0.05, 0);
  // Kabel zur Wand
  cyl(cabin, 0.004, 0.004, 0.5, M.black, tx - 0.25, F + 0.35, tz + 0.15, { seg: 4, rz: 0.9, cast: false });
  refs.answering = { group: am, led, ledMat, hit: amHit, pos: new THREE.Vector3(tx, F + 0.7, tz) };

  // ---------- Polaroids ----------
  const shedY = SHED.floorY;
  const place = {
    m1: { parent: cabin, pos: [3.62, F + 0.787, 2.62], rot: [0, 0.5, 0] },
    m2: { parent: cabin, pos: [-3.7, F + 0.625, -3.95], rot: [0, -0.7, 0] },
    m3: { parent: cabin, pos: [3.47, F + 1.55, -4.845], rot: [0, 0, -0.12], standing: true },
    m4: { parent: outdoor, pos: [15.05, shedY + 1.42, -9.525], rot: [0, 0, 0.08], standing: true },
    m5: { parent: outdoor, pos: [PIER.x0 - 1.6, PIER.y + 0.003, PIER.z - 0.45], rot: [0, 2.2, 0] },
    m6: { parent: cabin, pos: [-3.45, F + 0.482, 5.5], rot: [0, -0.3, 0] },
  };
  refs.polaroids = MEMORIES.map((m) => {
    const p = place[m.id];
    const mesh = makePolaroid(m, p.standing);
    mesh.position.set(...p.pos);
    if (p.standing) mesh.rotation.set(...p.rot);
    else mesh.rotation.set(-Math.PI / 2, 0, p.rot[1]);
    p.parent.add(mesh);
    return { id: m.id, mesh, memory: m };
  });
}
