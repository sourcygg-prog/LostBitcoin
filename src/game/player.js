import * as THREE from 'three';
import { clamp, damp } from '../core/utils.js';
import { audio } from '../core/audio.js';
import { WORLD_RADIUS } from '../world/layout.js';

const RADIUS = 0.3;
const STEP = 0.5;

export class Player {
  constructor(camera, world, input, settings) {
    this.camera = camera; this.world = world; this.input = input; this.settings = settings;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.eye = 1.65; this.eyeCur = 1.65;
    this.camY = 0;
    this.grounded = true;
    this.bobPhase = 0; this.bobAmp = 0; this.lastStep = 0;
    this.roll = 0;
    this.surface = 'snow';
    this.frozen = false;
    this.fovKick = 0;
    this.landDip = 0;
    this.lookSway = 0;
    this.time = 0;
    this.boundaryWarn = 0;
    this.onBoundary = null;
    this.moving = false;

    // Taschenlampe
    this.flash = new THREE.SpotLight(0xe9f0ff, 0, 32, 0.46, 0.55, 1.4);
    this.flash.castShadow = true;
    this.flash.userData.shadowTier = 1;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.bias = -0.0008;
    this.flash.shadow.camera.near = 0.2;
    this.flash.userData.shadowScale = 0.5;
    this.flashTarget = new THREE.Object3D();
    this.flash.target = this.flashTarget;
    this.flashOn = false;
    this.flashDir = new THREE.Vector3(0, 0, -1);
    this.flashFlicker = 0;
  }

  addToScene(scene) { scene.add(this.flash); scene.add(this.flashTarget); }

  teleport(x, y, z, yaw = this.yaw, pitch = 0) {
    this.pos.set(x, y, z);
    this.camY = y;
    this.yaw = yaw; this.pitch = pitch;
    this.vel.set(0, 0, 0);
    this.forward(this.flashDir);
  }

  forward(out = new THREE.Vector3()) {
    return out.set(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch));
  }

  setFlashlight(on, silent = false) {
    this.flashOn = on;
    if (!silent) audio.flashlight(on);
  }

  _collide(p) {
    const footY = p.y;
    for (let iter = 0; iter < 3; iter++) {
      let any = false;
      for (const c of this.world.colliders) {
        if (!c.enabled) continue;
        if (c.maxY <= footY + 0.42 || c.minY >= footY + 1.75) continue;
        const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
        let dx = p.x - cx, dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= RADIUS * RADIUS) continue;
        any = true;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2);
          p.x = cx + (dx / d) * RADIUS; p.z = cz + (dz / d) * RADIUS;
        } else {
          // Mittelpunkt in der Box: über die kürzeste Seite hinausschieben
          const l = p.x - c.minX, r = c.maxX - p.x, b = p.z - c.minZ, f = c.maxZ - p.z;
          const m = Math.min(l, r, b, f);
          if (m === l) p.x = c.minX - RADIUS; else if (m === r) p.x = c.maxX + RADIUS; else if (m === b) p.z = c.minZ - RADIUS; else p.z = c.maxZ + RADIUS;
        }
      }
      if (!any) break;
    }
  }

  _step(dt, mx, mz, speed) {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wx = (mx * cy + mz * sy) * speed, wz = (-mx * sy + mz * cy) * speed;
    const acc = this.grounded ? 11 : 2.5;
    this.vel.x = damp(this.vel.x, wx, acc, dt);
    this.vel.z = damp(this.vel.z, wz, acc, dt);

    // horizontale Bewegung mit Stufenprüfung
    const next = this.pos.clone();
    next.x += this.vel.x * dt;
    next.z += this.vel.z * dt;
    this._collide(next);
    const fl = this.world.floorAt(next.x, next.z, this.pos.y);
    if (fl.y - this.pos.y > STEP && this.grounded) {
      // zu steil – nur die Achse übernehmen, die nicht blockiert
      const nx = this.pos.clone(); nx.x = next.x; this._collide(nx);
      const nz = this.pos.clone(); nz.z = next.z; this._collide(nz);
      if (this.world.floorAt(nx.x, nx.z, this.pos.y).y - this.pos.y <= STEP) next.copy(nx).setY(this.pos.y);
      else if (this.world.floorAt(nz.x, nz.z, this.pos.y).y - this.pos.y <= STEP) next.copy(nz).setY(this.pos.y);
      else next.copy(this.pos);
    }
    // Weltgrenze
    const r = Math.hypot(next.x, next.z);
    if (r > WORLD_RADIUS) {
      next.x *= WORLD_RADIUS / r; next.z *= WORLD_RADIUS / r;
      this.boundaryWarn += dt;
      if (this.boundaryWarn > 0.4 && this.onBoundary) { this.onBoundary(); this.boundaryWarn = -6; }
    } else if (this.boundaryWarn > 0) this.boundaryWarn = 0;
    this.pos.x = next.x; this.pos.z = next.z;

    // Vertikal
    const floor = this.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    this.surface = floor.surface;
    this.vel.y -= 18 * dt;
    this.pos.y += this.vel.y * dt;
    if (this.pos.y <= floor.y) {
      if (!this.grounded && this.vel.y < -3.5) { this.landDip = Math.min(0.12, -this.vel.y * 0.018); audio.footstep(this.surface, 1.4); }
      this.pos.y = floor.y; this.vel.y = 0; this.grounded = true;
    } else if (this.pos.y - floor.y < 0.25 && this.vel.y <= 0) {
      // Bodenhaftung bergab
      this.pos.y = floor.y; this.vel.y = 0; this.grounded = true;
    } else this.grounded = false;

  }

  update(dt, active) {
    this.time += dt;
    const inp = this.input, s = this.settings;
    let mx = 0, mz = 0, sprint = false, crouch = false;
    if (active && !this.frozen) {
      const [dx, dy] = inp.consumeMouse();
      const sens = 0.0021 * s.sensitivity;
      this.yaw -= dx * sens;
      this.pitch -= dy * sens * (s.invertY ? -1 : 1);
      this.pitch = clamp(this.pitch, -1.45, 1.45);
      if (inp.down('KeyW') || inp.down('ArrowUp')) mz -= 1;
      if (inp.down('KeyS') || inp.down('ArrowDown')) mz += 1;
      if (inp.down('KeyA') || inp.down('ArrowLeft')) mx -= 1;
      if (inp.down('KeyD') || inp.down('ArrowRight')) mx += 1;
      mx += inp.stickX || 0; mz += inp.stickY || 0;
      sprint = inp.down('ShiftLeft') || inp.down('ShiftRight');
      crouch = inp.down('ControlLeft') || inp.down('KeyC');
      if (inp.hit('Space') && this.grounded) { this.vel.y = 4.6; this.grounded = false; }
      if (inp.hit('KeyF')) this.setFlashlight(!this.flashOn);
    } else inp.consumeMouse();

    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    // Stick ganz nach vorne gedrückt = automatisch rennen (Touch)
    if (inp.stickSprint) sprint = true;
    const speed = (crouch ? 1.5 : sprint && mz < 0 ? 4.7 : 2.7) * (this.coldSlow || 1);
    // Physik in Unterschritten (stabil auch bei niedriger Bildrate)
    const n = Math.max(1, Math.ceil(dt / 0.025));
    for (let i = 0; i < n; i++) this._step(dt / n, mx, mz, speed);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);

    // Kamera
    this.camY = damp(this.camY, this.pos.y, Math.abs(this.camY - this.pos.y) > 0.02 ? 14 : 30, dt);
    if (Math.abs(this.camY - this.pos.y) > 1) this.camY = this.pos.y;
    this.eyeCur = damp(this.eyeCur, crouch ? 1.05 : this.eye, 10, dt);
    const hs = Math.hypot(this.vel.x, this.vel.z);
    this.moving = hs > 0.3 && this.grounded;
    this.bobAmp = damp(this.bobAmp, this.moving ? Math.min(1, hs / 3) : 0, 8, dt);
    if (this.moving) this.bobPhase += dt * hs * 2.25;
    const stepIdx = Math.floor(this.bobPhase / Math.PI);
    if (stepIdx !== this.lastStep) {
      this.lastStep = stepIdx;
      if (this.moving) { audio.footstep(this.surface, (crouch ? 0.45 : sprint ? 1.25 : 0.9)); this.onStep && this.onStep(this.surface); }
    }
    this.landDip = damp(this.landDip, 0, 6, dt);
    const bobOn = s.headBob ? 1 : 0.25;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * 0.055 * this.bobAmp * bobOn - 0.025 * this.bobAmp * bobOn;
    const bobX = Math.cos(this.bobPhase) * 0.03 * this.bobAmp * bobOn;
    const breathe = Math.sin(this.time * 1.4) * 0.006;
    this.roll = damp(this.roll, -mx * 0.018 * bobOn, 6, dt);

    const cam = this.camera;
    cam.position.set(this.pos.x, this.camY + this.eyeCur + bobY + breathe - this.landDip, this.pos.z);
    cam.position.x += cy * bobX; cam.position.z -= sy * bobX;
    const swayYaw = Math.sin(this.time * 0.5) * 0.003, swayPitch = Math.sin(this.time * 0.7) * 0.003;
    cam.rotation.set(0, 0, 0);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + swayYaw;
    cam.rotation.x = this.pitch + swayPitch;
    cam.rotation.z = this.roll + Math.cos(this.bobPhase) * 0.004 * this.bobAmp * bobOn;
    this.fovKick = damp(this.fovKick, sprint && hs > 3.5 ? 5 : 0, 4, dt);
    const fov = s.fov + this.fovKick;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }

    // Taschenlampe folgt mit leichter Verzögerung
    const fwd = this.forward(new THREE.Vector3());
    this.flashDir.lerp(fwd, 1 - Math.exp(-dt * 16)).normalize();
    const right = new THREE.Vector3(cy, 0, -sy);
    this.flash.position.copy(cam.position).addScaledVector(right, 0.18).add(new THREE.Vector3(0, -0.2, 0));
    this.flashTarget.position.copy(this.flash.position).addScaledVector(this.flashDir, 5);
    this.flashFlicker -= dt;
    let fi = this.flashOn ? 26 : 0;
    if (this.flashOn && Math.random() < 0.0015) this.flashFlicker = 0.12;
    if (this.flashFlicker > 0) fi *= 0.4 + Math.random() * 0.5;
    this.flash.intensity = damp(this.flash.intensity, fi, 25, dt);
    // Schatten nur berechnen, solange die Lampe leuchtet
    this.flash.shadow.autoUpdate = this.flash.intensity > 0.02;
  }
}
