import * as THREE from 'three';
import { tweens } from '../core/tween.js';
import { easeOutCubic, damp, clamp } from '../core/utils.js';
import { audio } from '../core/audio.js';

const $ = (s) => document.querySelector(s);

// Rein visuelle Kopie (ohne userData – die enthält bei interaktiven Objekten Zirkelbezüge,
// an denen Object3D.clone() scheitert). Trefferzonen und Funkel-Sprites fallen weg.
function cloneVisual(o, root = true) {
  if (o.isSprite || o.isLight || o.isPoints) return null;
  if (o.isMesh && (!o.material || o.material.visible === false)) return null;
  const c = o.isMesh ? new THREE.Mesh(o.geometry, o.material) : new THREE.Group();
  if (o.matrixAutoUpdate) { c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); }
  else o.matrix.decompose(c.position, c.quaternion, c.scale);
  c.visible = root ? true : o.visible;
  for (const ch of o.children) { const cc = cloneVisual(ch, false); if (cc) c.add(cc); }
  return c;
}

// Detailansicht: ein Objekt wird vor dem abgedunkelten Spiel in die Hand genommen
// und lässt sich mit Maus oder Finger drehen. Gerendert wird in einer eigenen kleinen
// Szene direkt nach dem Hauptbild (gleicher Renderer, kein zweiter WebGL-Kontext).
export class Inspector {
  constructor(game) {
    this.game = game;
    this.active = false;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.01, 20);
    this.camera.position.set(0, 0, 2.2);
    this.scene.add(new THREE.HemisphereLight(0xfff4e6, 0x30384a, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(1.5, 2, 2.5); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb36b, 1.6); rim.position.set(-2.5, 0.8, -1.5); this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0x8fb0ff, 0.6); fill.position.set(-1, -1, 2); this.scene.add(fill);
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);
    this.rot = { x: 0, y: 0 }; this.vel = { x: 0, y: 0 };
    this.zoom = 1; this.zoomTarget = 1;
    this.dragging = false;

    const el = (this.el = $('#inspect'));
    let lastX = 0, lastY = 0, moved = 0, pid = null;
    const pinch = new Map();
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      pinch.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch.size > 1) return;
      pid = e.pointerId; this.dragging = true; moved = 0;
      lastX = e.clientX; lastY = e.clientY;
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (pinch.has(e.pointerId)) {
        const prev = pinch.get(e.pointerId);
        if (pinch.size === 2) {
          const [a, b] = [...pinch.values()];
          const d0 = Math.hypot(a.x - b.x, a.y - b.y);
          prev.x = e.clientX; prev.y = e.clientY;
          const [c, d] = [...pinch.values()];
          const d1 = Math.hypot(c.x - d.x, c.y - d.y);
          if (d0 > 0) this.zoomTarget = clamp(this.zoomTarget * (d1 / d0), 0.7, 2.2);
          return;
        }
        prev.x = e.clientX; prev.y = e.clientY;
      }
      if (!this.dragging || e.pointerId !== pid) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      this.vel.y = dx * 0.012; this.vel.x = dy * 0.012;
      this.rot.y += this.vel.y; this.rot.x = clamp(this.rot.x + this.vel.x, -1.3, 1.3);
    });
    const up = (e) => {
      pinch.delete(e.pointerId);
      if (e.pointerId !== pid) return;
      this.dragging = false; pid = null;
      // Kurzes Tippen ohne Ziehen = weiter
      if (moved < 6 && e.type === 'pointerup' && this.active && !e.target.closest('.inspect-panel')) this.close();
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomTarget = clamp(this.zoomTarget * (e.deltaY > 0 ? 0.9 : 1.1), 0.7, 2.2); }, { passive: false });
    $('#inspect-close').addEventListener('click', () => this.close());
  }

  // obj: Object3D, das geklont wird (oder fresh: true für ein extra gebautes Objekt)
  open(obj, { title = '', text = '', kicker = 'Gegenstand', fresh = false, size = 1, tilt = 0, onClose } = {}) {
    if (this.active) return;
    const ui = this.game.ui;
    const item = fresh ? obj : cloneVisual(obj);
    item.position.set(0, 0, 0); item.rotation.set(0, 0, 0); item.scale.set(1, 1, 1);
    item.updateMatrixWorld(true);
    // Mittelpunkt und Größe bestimmen (unsichtbare Trefferzonen ignorieren)
    const box = new THREE.Box3();
    item.traverse((o) => { if (o.isMesh && o.visible) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    const size3 = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const holder = new THREE.Group();
    item.position.sub(center);
    holder.add(item);
    holder.scale.setScalar((0.62 * size) / Math.max(size3.x, size3.y, size3.z, 0.001));
    this.pivot.clear();
    this.pivot.add(holder);
    // Flach liegende Dinge (Schlüssel, Wallet) mit der Oberseite zur Kamera kippen
    const flat = size3.y < 0.4 * Math.max(size3.x, size3.z);
    this.rot.x = (flat ? 1.05 : 0.25) + tilt; this.rot.y = flat ? -0.35 : -0.6; this.vel.x = 0; this.vel.y = 0.02;
    this.zoom = 0.6; this.zoomTarget = 1;
    this.intro = 0;
    this.onClose = onClose;
    $('#inspect-kicker').textContent = kicker;
    $('#inspect-title').textContent = title;
    $('#inspect-text').textContent = text;
    $('#inspect-text').style.display = text ? '' : 'none';
    this.active = true;
    document.body.classList.add('inspecting');
    audio.pickup();
    const g = this.game.renderer.grade.uniforms.uFade;
    tweens.to(g, { value: 0.72 }, 0.35);
    ui.setPrompt(null);
    ui.push('#inspect', () => this._closed());
  }

  close() { if (this.active && this.game.ui.topId() === '#inspect') { this.game.ui.closeTop(); this.game._afterModal && this.game._afterModal(); } }

  _closed() {
    this.active = false;
    document.body.classList.remove('inspecting');
    const g = this.game.renderer.grade.uniforms.uFade;
    tweens.to(g, { value: 0 }, 0.3);
    audio.paper();
    const cb = this.onClose; this.onClose = null;
    setTimeout(() => this.pivot.clear(), 50);
    cb && cb();
  }

  update(dt) {
    if (!this.active) return;
    if (!this.dragging) {
      this.rot.y += this.vel.y; this.rot.x = clamp(this.rot.x + this.vel.x, -1.3, 1.3);
      this.vel.y = damp(this.vel.y, 0.0035, 2.5, dt);
      this.vel.x = damp(this.vel.x, 0, 4, dt);
    }
    this.intro = Math.min(1, this.intro + dt * 2.2);
    this.zoom = damp(this.zoom, this.zoomTarget, 8, dt);
    const e = easeOutCubic(this.intro);
    const aspect = innerWidth / innerHeight;
    const side = aspect > 1.3; // Querformat: Objekt links, Text rechts
    this.camera.aspect = aspect;
    this.camera.fov = side ? 32 : aspect < 0.9 ? 52 : 40;
    this.camera.updateProjectionMatrix();
    const halfH = Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.position.z;
    const halfW = halfH * aspect;
    this.pivot.rotation.set(this.rot.x, this.rot.y, 0);
    this.pivot.position.set(side ? -halfW * 0.36 : 0, (side ? 0.02 : halfH * 0.3) + (1 - e) * -0.3, 0);
    this.pivot.scale.setScalar(this.zoom * (side ? 1 : 0.85));
  }

  render(renderer) {
    if (!this.active) return;
    const ac = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    renderer.clearDepth();
    renderer.render(this.scene, this.camera);
    renderer.autoClear = ac;
  }
}
