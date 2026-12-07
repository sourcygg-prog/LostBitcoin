import * as THREE from 'three';
import { fbm, valueNoise, mulberry32, clamp } from './utils.js';

// Prozedurale Texturen – das Spiel lädt keine externen Bilddateien.
let maxAniso = 8;
export function setMaxAnisotropy(a) { maxAniso = a; }

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTex(c, { repeat = [1, 1], srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// Höhenfeld (Float32Array 0..1) -> Normalmap
function heightToNormal(hgt, w, h, strength = 2) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const at = (x, y) => hgt[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTex(c, { srgb: false });
}

// kachelbares Rauschen
function tileNoise(x, y, w, h, scale, oct = 4) {
  // Mischung aus vier verschobenen Samples für nahtloses Kacheln
  const u = x / w, v = y / h;
  const a = fbm(x * scale, y * scale, oct);
  const b = fbm((x - w) * scale, y * scale, oct);
  const c = fbm(x * scale, (y - h) * scale, oct);
  const d = fbm((x - w) * scale, (y - h) * scale, oct);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

const cache = new Map();
function cached(key, fn) {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key);
}

export function snowTextures() {
  return cached('snow', () => {
    const S = 256;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const hgt = new Float32Array(S * S);
    const rnd = mulberry32(7);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = tileNoise(x, y, S, S, 0.05, 5);
      const n2 = tileNoise(x, y, S, S, 0.2, 3);
      const h = n * 0.7 + n2 * 0.3;
      hgt[y * S + x] = h;
      const sparkle = rnd() > 0.996 ? 30 : 0;
      const v = 214 + h * 34 + sparkle;
      const i = (y * S + x) * 4;
      img.data[i] = clamp(v - 6, 0, 255);
      img.data[i + 1] = clamp(v - 2, 0, 255);
      img.data[i + 2] = clamp(v + 8, 0, 255);
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: heightToNormal(hgt, S, S, 3.5) };
  });
}

// Holzdielen (Boden, Innenwände)
export function planksTexture(key, { base = [120, 82, 52], plank = 64, vertical = false, size = 512, gap = 2, variance = 0.22 } = {}) {
  return cached('planks' + key, () => {
    const c = canvas(size, size), ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const hgt = new Float32Array(size * size);
    const rnd = mulberry32(key.length * 97 + base[0]);
    const rows = Math.ceil(size / plank);
    const tints = [], offsets = [];
    for (let r = 0; r < rows; r++) { tints.push(1 - variance / 2 + rnd() * variance); offsets.push(Math.floor(rnd() * size)); }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const px = vertical ? y : x, py = vertical ? x : y;
      const row = Math.floor(py / plank);
      const inRow = py % plank;
      const lx = (px + offsets[row]) % size;
      const seg = Math.floor(lx / (size / 2));
      const grain = Math.sin((lx * 0.02 + valueNoise(lx * 0.01, py * 0.15 + row * 7) * 6) * 3 + py * 0.9) * 0.5 + 0.5;
      const knot = valueNoise(lx * 0.03 + row * 13, py * 0.08) > 0.92 ? 0.7 : 1;
      let t = tints[row] * (0.82 + grain * 0.18) * knot * (seg ? 0.97 : 1);
      let edge = inRow < gap || (lx % (size / 2)) < 1 ? 0.35 : 1;
      t *= edge;
      const i = (y * size + x) * 4;
      img.data[i] = clamp(base[0] * t, 0, 255);
      img.data[i + 1] = clamp(base[1] * t, 0, 255);
      img.data[i + 2] = clamp(base[2] * t, 0, 255);
      img.data[i + 3] = 255;
      hgt[y * size + x] = edge < 1 ? 0 : 0.6 + grain * 0.2;
    }
    ctx.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: heightToNormal(hgt, size, size, 2.2) };
  });
}

// Rundholz-Außenwand
export function logTexture() {
  return cached('logs', () => {
    const W = 512, H = 512, band = 64;
    const c = canvas(W, H), ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const hgt = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const yy = y % band;
      const r = (yy / band) * 2 - 1; // -1..1
      const round = Math.sqrt(Math.max(0, 1 - r * r));
      const grain = valueNoise(x * 0.02, y * 0.6) * 0.25 + valueNoise(x * 0.12, y * 0.2) * 0.1;
      const t = (0.35 + round * 0.65) * (0.8 + grain);
      const i = (y * W + x) * 4;
      img.data[i] = clamp(96 * t, 0, 255);
      img.data[i + 1] = clamp(64 * t, 0, 255);
      img.data[i + 2] = clamp(40 * t, 0, 255);
      img.data[i + 3] = 255;
      hgt[y * W + x] = round * 0.9 + grain * 0.2;
    }
    ctx.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: heightToNormal(hgt, W, H, 4) };
  });
}

export function stoneTexture() {
  return cached('stone', () => {
    const S = 512;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const hgt = new Float32Array(S * S);
    const rnd = mulberry32(42);
    const pts = [];
    for (let i = 0; i < 40; i++) pts.push([rnd() * S, rnd() * S, 0.7 + rnd() * 0.4]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let d1 = 1e9, d2 = 1e9, tint = 1;
      for (const p of pts) {
        for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
          const dx = x - (p[0] + ox * S), dy = y - (p[1] + oy * S);
          const d = dx * dx + dy * dy;
          if (d < d1) { d2 = d1; d1 = d; tint = p[2]; } else if (d < d2) d2 = d;
        }
      }
      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      const mortar = edge < 4;
      const n = tileNoise(x, y, S, S, 0.08, 3);
      const t = mortar ? 0.45 : tint * (0.75 + n * 0.4);
      const i = (y * S + x) * 4;
      img.data[i] = clamp(128 * t, 0, 255);
      img.data[i + 1] = clamp(122 * t, 0, 255);
      img.data[i + 2] = clamp(116 * t, 0, 255);
      img.data[i + 3] = 255;
      hgt[y * S + x] = mortar ? 0 : Math.min(1, edge / 14) * 0.8 + n * 0.2;
    }
    ctx.putImageData(img, 0, 0);
    return { map: toTex(c), normalMap: heightToNormal(hgt, S, S, 3) };
  });
}

export function barkTexture() {
  return cached('bark', () => {
    const S = 256;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = tileNoise(x, y * 0.25, S, S * 0.25, 0.12, 4);
      const t = 0.5 + n * 0.6;
      const i = (y * S + x) * 4;
      img.data[i] = 80 * t; img.data[i + 1] = 58 * t; img.data[i + 2] = 42 * t; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c);
  });
}

export function fabricTexture(key, rgb) {
  return cached('fabric' + key, () => {
    const S = 128;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const weave = ((x % 4 < 2) ^ (y % 4 < 2)) ? 0.92 : 1.05;
      const n = 0.9 + tileNoise(x, y, S, S, 0.2, 2) * 0.2;
      const t = weave * n;
      const i = (y * S + x) * 4;
      img.data[i] = clamp(rgb[0] * t, 0, 255); img.data[i + 1] = clamp(rgb[1] * t, 0, 255); img.data[i + 2] = clamp(rgb[2] * t, 0, 255); img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c, { repeat: [4, 4] });
  });
}

// Teppich mit Muster
export function rugTexture() {
  return cached('rug', () => {
    const S = 512;
    const c = canvas(S, S), ctx = c.getContext('2d');
    ctx.fillStyle = '#5a1f1b'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#c9a25e'; ctx.lineWidth = 10; ctx.strokeRect(24, 24, S - 48, S - 48);
    ctx.strokeStyle = '#2a3a4f'; ctx.lineWidth = 18; ctx.strokeRect(52, 52, S - 104, S - 104);
    ctx.fillStyle = '#c9a25e';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.translate(S / 2, S / 2); ctx.rotate((i / 6) * Math.PI * 2);
      ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(28, -60); ctx.lineTo(0, -20); ctx.lineTo(-28, -60); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(S / 2, S / 2, 22, 0, Math.PI * 2); ctx.fillStyle = '#2a3a4f'; ctx.fill();
    const img = ctx.getImageData(0, 0, S, S);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = 0.85 + Math.random() * 0.2;
      img.data[i] *= n; img.data[i + 1] *= n; img.data[i + 2] *= n;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c);
  });
}

export function metalTexture() {
  return cached('metal', () => {
    const S = 256;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = valueNoise(x * 0.01, y * 2.5) * 0.3 + 0.7;
      const i = (y * S + x) * 4;
      img.data[i] = 150 * n; img.data[i + 1] = 154 * n; img.data[i + 2] = 160 * n; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c);
  });
}

export function roofTexture() {
  return cached('roof', () => {
    const S = 256;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const seam = x % 32 < 3 ? 0.55 : 1;
      const n = 0.8 + valueNoise(x * 0.05, y * 0.05) * 0.3;
      const t = seam * n;
      const i = (y * S + x) * 4;
      img.data[i] = 60 * t; img.data[i + 1] = 48 * t; img.data[i + 2] = 44 * t; img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return toTex(c);
  });
}

export function iceTextures() {
  return cached('ice', () => {
    const S = 512;
    const c = canvas(S, S), ctx = c.getContext('2d');
    const img = ctx.createImageData(S, S);
    const hgt = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = tileNoise(x, y, S, S, 0.02, 5);
      const snowy = Math.max(0, tileNoise(x + 99, y + 33, S, S, 0.015, 4) - 0.5) * 2;
      const i = (y * S + x) * 4;
      const r = 70 + n * 40 + snowy * 150, g = 100 + n * 45 + snowy * 130, b = 125 + n * 50 + snowy * 110;
      img.data[i] = clamp(r, 0, 255); img.data[i + 1] = clamp(g, 0, 255); img.data[i + 2] = clamp(b, 0, 255); img.data[i + 3] = 255;
      hgt[y * S + x] = snowy * 0.6 + n * 0.1;
    }
    ctx.putImageData(img, 0, 0);
    // Risse
    const rnd = mulberry32(3);
    ctx.strokeStyle = 'rgba(220,235,255,0.55)';
    for (let k = 0; k < 18; k++) {
      let x = rnd() * S, y = rnd() * S, a = rnd() * Math.PI * 2;
      ctx.lineWidth = 0.6 + rnd() * 1.2;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 14; s++) { a += (rnd() - 0.5) * 1.1; x += Math.cos(a) * 12; y += Math.sin(a) * 12; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    return { map: toTex(c, { repeat: [3, 3] }), normalMap: (() => { const n = heightToNormal(hgt, S, S, 2); n.repeat.set(3, 3); return n; })() };
  });
}

// Generische Text-/Grafiktextur
export function drawTexture(w, h, draw, { srgb = true } = {}) {
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = toTex(c, { srgb });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

export function paperBackground(ctx, w, h, tone = '#efe6d2') {
  ctx.fillStyle = tone; ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 14;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(90,60,20,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}

export const HAND_FONT = "'Caveat', 'Segoe Print', 'Bradley Hand', cursive";

export function wordCardTexture(n) {
  return drawTexture(256, 170, (ctx, w, h) => {
    paperBackground(ctx, w, h, '#f1ead8');
    ctx.strokeStyle = 'rgba(160,40,30,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(26, h); ctx.stroke();
    ctx.fillStyle = '#1d2a4a';
    ctx.font = `700 64px ${HAND_FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`#${n}`, w / 2 + 10, h / 2 - 6);
    ctx.font = `500 22px ${HAND_FONT}`;
    ctx.fillText('— E.', w - 46, h - 26);
  });
}
