import * as THREE from 'three';
import { wordCardTexture, drawTexture, paperBackground, HAND_FONT } from '../core/textures.js';

let sparkleTex = null;
function getSparkleTex() {
  if (sparkleTex) return sparkleTex;
  sparkleTex = drawTexture(64, 64, (ctx, w, h) => {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(0.2, 'rgba(255,220,150,0.6)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,250,230,0.9)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(32, 4); ctx.lineTo(32, 60); ctx.moveTo(4, 32); ctx.lineTo(60, 32); ctx.stroke();
  });
  return sparkleTex;
}

const sparkles = [];
export function addSparkle(parent, offset = new THREE.Vector3(0, 0.03, 0), size = 0.12) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: getSparkleTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  sp.position.copy(offset);
  sp.scale.setScalar(size);
  sp.userData.phase = Math.random() * 10;
  sp.userData.base = size;
  sp.raycast = () => {};
  parent.add(sp);
  sparkles.push(sp);
  return sp;
}
const _v = new THREE.Vector3();
export function updateSparkles(t, camPos) {
  for (const sp of sparkles) {
    if (!sp.parent || !sp.parent.visible) continue;
    sp.getWorldPosition(_v);
    const d = _v.distanceTo(camPos);
    const vis = d < 6.5 ? 1 - Math.max(0, (d - 3.5) / 3) : 0;
    const pulse = Math.pow(Math.max(0, Math.sin(t * 2.2 + sp.userData.phase)), 6);
    sp.material.opacity = vis * (0.12 + pulse * 0.75);
    sp.scale.setScalar(sp.userData.base * (0.6 + pulse * 0.6));
    sp.material.rotation = t * 0.3;
  }
}

// Seed-Wort-Karte
export function makeCard(n) {
  const mat = new THREE.MeshStandardMaterial({ map: wordCardTexture(n), roughness: 0.85 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.003, 0.087), [mat, mat, mat, mat, mat, mat]);
  m.castShadow = true;
  m.name = `card${n}`;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.18), new THREE.MeshBasicMaterial({ visible: false }));
  m.add(hit);
  addSparkle(m);
  return m;
}

// Gefalteter Zettel / Brief
export function makeNote(title = '', w = 0.2, d = 0.27, tone = '#efe6d2') {
  const tex = drawTexture(256, 340, (ctx, cw, ch) => {
    paperBackground(ctx, cw, ch, tone);
    ctx.fillStyle = 'rgba(30,40,70,0.75)';
    ctx.font = `600 34px ${HAND_FONT}`;
    ctx.fillText(title, 24, 52);
    ctx.strokeStyle = 'rgba(30,40,70,0.45)'; ctx.lineWidth = 2;
    for (let y = 90; y < ch - 30; y += 26) {
      ctx.beginPath(); ctx.moveTo(24, y);
      let x = 24;
      while (x < cw - 30 - Math.random() * 60) { x += 8; ctx.lineTo(x, y + Math.sin(x * 0.3) * 1.5); }
      ctx.stroke();
    }
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
  const side = new THREE.MeshStandardMaterial({ color: 0xe5dcc5, roughness: 0.9 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, d), [side, side, mat, side, side, side]);
  m.castShadow = true;
  const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.08, d + 0.1), new THREE.MeshBasicMaterial({ visible: false }));
  m.add(hit);
  addSparkle(m, new THREE.Vector3(0, 0.03, 0), 0.1);
  return m;
}

// Unsichtbare Trefferzone für Interaktionen
export function hitBox(parent, w, h, d, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
