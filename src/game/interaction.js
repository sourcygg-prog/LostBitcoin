import * as THREE from 'three';

// Fadenkreuz-Raycast auf interaktive Objekte
export class Interaction {
  constructor(camera, world, input) {
    this.camera = camera; this.world = world; this.input = input;
    this.ray = new THREE.Raycaster();
    this.ray.far = 3;
    this.target = null;
    this.holdT = 0;
    this.holdDef = null;
    this.onChange = null;
    this._center = new THREE.Vector2(0, 0);
  }

  // Ein Fehler in einer einzelnen Interaktion darf nie das ganze Spiel blockieren
  _use(def) {
    try { def.use(); } catch (e) { console.error('Interaktion fehlgeschlagen:', def.id, e); }
    this.onUse && this.onUse(def);
  }

  _visible(o) {
    while (o) { if (!o.visible) return false; o = o.parent; }
    return true;
  }

  update(dt, active) {
    let found = null, prompt = null;
    if (active) {
      this.ray.setFromCamera(this._center, this.camera);
      const hits = this.ray.intersectObjects([...this.world.interactables, ...this.world.occluders], true);
      // Kandidaten bis zum ersten Hindernis sammeln; Fundstücke (priority) schlagen Behälter
      let firstDist = null;
      const seen = new Set();
      for (const h of hits) {
        if (!this._visible(h.object)) continue;
        const def = h.object.userData.interact;
        if (!def) {
          if (h.object.material && h.object.material.transparent) continue; // durch Glas schauen
          break;
        }
        if (h.distance > (def.range || 2.4)) break;
        if (seen.has(def)) continue;
        seen.add(def);
        const p = def.prompt();
        if (!p) continue;
        if (firstDist === null) firstDist = h.distance;
        else if (h.distance - firstDist > 0.9) break;
        if (!found || (def.priority || 0) > (found.priority || 0)) { found = def; prompt = p; }
      }
    }
    if (found !== this.target || prompt !== this._lastPrompt) {
      this.target = found; this._lastPrompt = prompt;
      this.onChange && this.onChange(found, prompt);
    }
    // Ausführen
    let progress = 0;
    if (found && active) {
      const pressed = this.input.hit('KeyE');
      if (found.hold) {
        if (this.input.down('KeyE')) {
          if (this.holdDef !== found) { this.holdDef = found; this.holdT = 0; }
          this.holdT += dt;
          progress = Math.min(1, this.holdT / found.hold);
          if (this.holdT >= found.hold) { this.holdT = -1e9; this._use(found); }
        } else { this.holdT = 0; this.holdDef = null; }
      } else if (pressed) this._use(found);
    } else { this.holdT = 0; this.holdDef = null; }
    this.progress = Math.max(0, progress);
  }
}
