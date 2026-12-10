import * as THREE from 'three';
import { drawTexture } from '../core/textures.js';
import { damp, mulberry32 } from '../core/utils.js';
import { audio } from '../core/audio.js';
import { state } from '../game/state.js';
import { CABIN, FLOOR_Y } from './layout.js';

const F_Y = FLOOR_Y;

// Kleine Dinge, die die Kälte spürbar machen: Atemwolken, Fußspuren im Schnee,
// Frost am Bildrand, Staub im Lampenlicht – und das Nordlicht am Schluss.
export class Atmosphere {
  constructor(game) {
    this.game = game;
    this.cold = 0;
    this.coldWarned = false;
    this.breathT = 2;
    this._buildBreath();
    this._buildFootprints();
    this._buildDust();
  }

  // ---------- Atemwolken ----------
  _buildBreath() {
    const tex = drawTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(235,240,250,0.55)'); g.addColorStop(0.6, 'rgba(225,232,245,0.18)'); g.addColorStop(1, 'rgba(220,228,240,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    this.puffs = [];
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: 0xc8d2e2, fog: false }));
      sp.visible = false; sp.raycast = () => {};
      sp.userData = { life: 0, max: 1, vel: new THREE.Vector3() };
      this.game.scene.add(sp);
      this.puffs.push(sp);
    }
    this._puffIdx = 0;
  }
  _emitBreath() {
    const cam = this.game.camera;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion);
    for (let k = 0; k < 2; k++) {
      const sp = this.puffs[this._puffIdx++ % this.puffs.length];
      sp.position.copy(cam.position).addScaledVector(fwd, 0.32 + k * 0.05).add(new THREE.Vector3(0, -0.14, 0));
      sp.userData.life = -k * 0.12; sp.userData.max = 1.6 + Math.random() * 0.4;
      sp.userData.vel.copy(fwd).multiplyScalar(0.35).add(new THREE.Vector3((Math.random() - 0.5) * 0.08, 0.12, (Math.random() - 0.5) * 0.08));
      sp.visible = true;
    }
  }
  _updateBreath(dt) {
    for (const sp of this.puffs) {
      if (!sp.visible) continue;
      const u = sp.userData;
      u.life += dt;
      if (u.life < 0) { sp.material.opacity = 0; continue; }
      const k = u.life / u.max;
      if (k >= 1) { sp.visible = false; continue; }
      sp.position.addScaledVector(u.vel, dt);
      u.vel.multiplyScalar(1 - dt * 0.9);
      sp.scale.setScalar(0.12 + k * 0.55);
      sp.material.opacity = Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * (1 - k) * 0.42;
    }
  }

  // ---------- Fußspuren ----------
  _buildFootprints() {
    // alphaMap liest den Grünkanal: weiß = sichtbar
    const tex = drawTexture(64, 128, (ctx) => {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 64, 128);
      const sole = (cx, cy, rx, ry, a) => { ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fill(); };
      ctx.filter = 'blur(2px)';
      sole(32, 40, 18, 29, 0.95); // Ballen
      sole(32, 98, 14, 19, 0.9); // Ferse
      ctx.filter = 'none';
      // Profilrillen
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let y = 18; y < 120; y += 9) ctx.fillRect(12, y, 40, 3);
    });
    const N = (this.fpCount = 220);
    const geo = new THREE.PlaneGeometry(0.17, 0.36);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x34405a, alphaMap: tex, transparent: true, opacity: 0.78, depthWrite: false,
      roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    });
    const mesh = (this.footprints = new THREE.InstancedMesh(geo, mat, N));
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < N; i++) mesh.setMatrixAt(i, zero);
    mesh.count = N;
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    mesh.raycast = () => {};
    this.game.scene.add(mesh);
    this._fpIdx = 0; this._fpSide = 1;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1);
    this._p = new THREE.Vector3();
  }
  step() {
    // Atem passt sich dem Gehen an
    if (this.outdoor && this.cold > 0.15) this.breathT -= 0.25;
  }
  _placeFootprint() {
    const p = this.game.player;
    const yaw = p.yaw;
    this._fpSide *= -1;
    const side = this._fpSide * 0.11;
    const x = p.pos.x + Math.cos(yaw) * side, z = p.pos.z - Math.sin(yaw) * side;
    const y = this.game.world.floorAt(x, z).y + 0.07; // Gelände-Mesh weicht an Hängen leicht ab
    this._p.set(x, y, z);
    this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + (Math.random() - 0.5) * 0.12);
    const sc = p.surface === 'ice' ? 0.85 : 1;
    this._s.set(sc, 1, sc);
    this._m.compose(this._p, this._q, this._s);
    this.footprints.setMatrixAt(this._fpIdx, this._m);
    this.footprints.instanceMatrix.needsUpdate = true;
    this._fpIdx = (this._fpIdx + 1) % this.fpCount;
  }

  // ---------- Staub im Licht ----------
  _buildDust() {
    const N = 420;
    const rnd = mulberry32(77);
    const pos = new Float32Array(N * 3), r = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = CABIN.minX + 0.3 + rnd() * (CABIN.maxX - CABIN.minX - 0.6);
      pos[i * 3 + 1] = F_Y + 0.2 + rnd() * 2.3;
      pos[i * 3 + 2] = CABIN.minZ + 0.3 + rnd() * (CABIN.maxZ - CABIN.minZ - 0.6);
      r[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aRnd', new THREE.BufferAttribute(r, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.8, 0), 9);
    this.dustMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uBright: { value: 0 }, uPixel: { value: 1 }, uWarm: { value: new THREE.Color(1.0, 0.82, 0.6) } },
      vertexShader: /* glsl */ `
        attribute float aRnd; uniform float uTime, uPixel; varying float vA;
        void main(){
          vec3 p = position;
          float t = uTime * (0.05 + aRnd * 0.06);
          p.x += sin(t * 3.0 + aRnd * 30.0) * 0.25;
          p.y += sin(t * 2.0 + aRnd * 12.0) * 0.18;
          p.z += cos(t * 2.6 + aRnd * 20.0) * 0.25;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float d = -mv.z;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (0.010 + aRnd * 0.012) * 700.0 * uPixel / max(d, 0.2);
          vA = smoothstep(0.25, 0.9, d) * (1.0 - smoothstep(3.5, 6.5, d)) * (0.4 + 0.6 * sin(uTime * (0.6 + aRnd) + aRnd * 9.0) * 0.5 + 0.3);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uBright; uniform vec3 uWarm; varying float vA;
        void main(){
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * vA * uBright;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uWarm * a, a);
        }`,
    });
    this.dust = new THREE.Points(geo, this.dustMat);
    this.dust.raycast = () => {};
    this.game.scene.add(this.dust);
  }

  // ---------- Nordlicht ----------
  setAurora(v) { this.game.sky.material.uniforms.uAurora.value = v; }

  update(dt, time, playing) {
    const g = this.game;
    const p = g.player;
    const F = state.flags;
    const zone = g.world.zoneAt(p.pos.x, p.pos.z);
    this.outdoor = !zone;
    // Kälte: draußen langsam auskühlen, drinnen (und erst recht am Kamin) aufwärmen
    if (playing) {
      if (this.outdoor) this.cold = Math.min(1, this.cold + dt / 300);
      else {
        let warm = zone === 'shed' ? 1 / 200 : 1 / 70;
        if (F.fire && zone === 'cabin') {
          const fp = g.world.refs.fire.pos;
          const d = Math.hypot(p.pos.x - fp.x, p.pos.z - fp.z);
          warm = d < 3 ? 1 / 10 : 1 / 30;
        }
        this.cold = Math.max(0, this.cold - dt * warm);
      }
      if (this.cold > 0.6 && !this.coldWarned) {
        this.coldWarned = true;
        g.ui.subtitle(F.fire ? 'Meine Finger werden taub. Zurück ans Feuer, nur ein paar Minuten.' : 'Verdammt, ist das kalt. Ich sollte mich drinnen aufwärmen – vielleicht den Kamin anmachen.', 5);
      }
      if (this.cold < 0.3) this.coldWarned = false;
      if (this.cold > 0.97) g.progress.unlock('frozen');
      // Atemwolken
      const breathy = this.outdoor || (zone === 'cabin' && !F.fire && !F.power) || this.cold > 0.5;
      this.breathT -= dt;
      if (breathy && this.breathT <= 0) {
        this.breathT = 3.2 + Math.random() * 1.2 - this.cold * 1.2;
        this._emitBreath();
        if (this.cold > 0.55) audio.breath(0.02 + this.cold * 0.03);
      }
    }
    this._updateBreath(dt);
    // Fußspuren nach zurückgelegter Strecke (Schrittlänge ca. 0,75 m)
    const surf = p.surface;
    if (p.grounded && (surf === 'snow' || surf === 'ice') && this.outdoor) {
      const lf = this._lastFp || (this._lastFp = new THREE.Vector3(1e9, 0, 0));
      const d = Math.hypot(p.pos.x - lf.x, p.pos.z - lf.z);
      if (d > 5) lf.set(p.pos.x, 0, p.pos.z);
      else if (d > 0.74) { this._placeFootprint(); lf.set(p.pos.x, 0, p.pos.z); }
    }
    g.renderer.frost = damp(g.renderer.frost || 0, Math.max(0, (this.cold - 0.35) / 0.65) * 0.85, 1.5, dt);
    p.coldSlow = this.cold > 0.8 ? 1 - (this.cold - 0.8) * 0.75 : 1;
    // Staub leuchtet nur, wenn es drinnen Licht gibt
    const near = Math.abs(p.pos.x) < 9 && Math.abs(p.pos.z) < 8;
    this.dust.visible = near;
    if (near) {
      const target = (F.power ? 0.55 : 0) + (F.fire ? 0.3 : 0) + (p.flashOn ? 0.25 : 0);
      this.dustMat.uniforms.uBright.value = damp(this.dustMat.uniforms.uBright.value, target, 2, dt);
      this.dustMat.uniforms.uTime.value = time;
      this.dustMat.uniforms.uPixel.value = g.renderer.renderer.getPixelRatio() * (innerHeight / 1000);
    }
  }
}
