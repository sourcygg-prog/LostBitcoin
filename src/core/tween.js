import { easeInOutCubic } from './utils.js';

// Minimaler Tween-Manager für Animationen (Türen, Schubladen, Kamera …)
class TweenManager {
  constructor() { this.list = []; }
  to(target, props, duration = 0.6, { ease = easeInOutCubic, onUpdate, onDone, delay = 0 } = {}) {
    // laufende Tweens auf dieselben Eigenschaften abbrechen
    this.list = this.list.filter((t) => !(t.target === target && Object.keys(props).some((k) => k in t.to)));
    const from = {};
    for (const k in props) from[k] = target[k];
    const tw = { target, from, to: props, duration: Math.max(0.0001, duration), t: -delay, ease, onUpdate, onDone };
    if (duration <= 0 && delay <= 0) {
      for (const k in props) target[k] = props[k];
      onUpdate && onUpdate(1);
      onDone && onDone();
      return tw;
    }
    this.list.push(tw);
    return tw;
  }
  update(dt) {
    if (!this.list.length) return;
    const done = [];
    for (const tw of this.list) {
      tw.t += dt;
      if (tw.t < 0) continue;
      const p = Math.min(1, tw.t / tw.duration);
      const e = tw.ease(p);
      for (const k in tw.to) tw.target[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
      tw.onUpdate && tw.onUpdate(e);
      if (p >= 1) done.push(tw);
    }
    if (done.length) {
      this.list = this.list.filter((t) => !done.includes(t));
      for (const tw of done) tw.onDone && tw.onDone();
    }
  }
}
export const tweens = new TweenManager();
