// Komplett synthetisierter Sound (WebAudio) – keine Audiodateien nötig.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.ready = false;
    this.vol = { master: 0.8, music: 0.55, sfx: 0.9 };
    this.indoor = 0;
    this.loops = {};
    this.musicMood = null;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // iOS/iPadOS: als Medienwiedergabe kennzeichnen, damit der Ton auch bei Stummschalter läuft
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* ältere Safari-Version */ }
    const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
    // Safari setzt den Kontext beim Wechsel in den Hintergrund aus – beim nächsten Tippen fortsetzen
    const resume = () => { if (ctx.state !== 'running') ctx.resume().catch(() => {}); };
    ['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, resume, { passive: true }));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -14; this.comp.ratio.value = 4;
    this.master = ctx.createGain();
    this.master.connect(this.comp).connect(ctx.destination);
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);
    this.ambBus.connect(this.master);

    // Hall
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(3.2, 2.4);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 1;
    this.reverbSend.connect(this.reverb).connect(this.master);

    // Rauschpuffer
    const len = ctx.sampleRate * 2;
    this.white = ctx.createBuffer(1, len, ctx.sampleRate);
    const w = this.white.getChannelData(0);
    for (let i = 0; i < len; i++) w[i] = Math.random() * 2 - 1;
    this.brown = ctx.createBuffer(1, len, ctx.sampleRate);
    const b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; b[i] = last * 3.5; }

    this.applyVolumes();
    this.ready = true;
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx, rate = ctx.sampleRate, len = rate * seconds;
    const buf = ctx.createBuffer(2, len, rate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  setVolumes(v) { Object.assign(this.vol, v); this.applyVolumes(); }
  applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
    this.musicBus.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.vol.sfx, t, 0.05);
    this.ambBus.gain.setTargetAtTime(this.vol.sfx * 0.9, t, 0.05);
  }

  duck(on) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(on ? this.vol.master * 0.35 : this.vol.master, this.ctx.currentTime, 0.2);
  }

  setListener(pos, fwd, up) {
    if (!this.ctx) return;
    const l = this.ctx.listener, t = this.ctx.currentTime;
    if (l.positionX) {
      l.positionX.setTargetAtTime(pos.x, t, 0.02); l.positionY.setTargetAtTime(pos.y, t, 0.02); l.positionZ.setTargetAtTime(pos.z, t, 0.02);
      l.forwardX.setTargetAtTime(fwd.x, t, 0.02); l.forwardY.setTargetAtTime(fwd.y, t, 0.02); l.forwardZ.setTargetAtTime(fwd.z, t, 0.02);
      l.upX.setTargetAtTime(up.x, t, 0.02); l.upY.setTargetAtTime(up.y, t, 0.02); l.upZ.setTargetAtTime(up.z, t, 0.02);
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z);
    }
  }

  _panner(pos, refDist = 2, rolloff = 1.3) {
    const p = this.ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse';
    p.refDistance = refDist; p.rolloffFactor = rolloff; p.maxDistance = 200;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    return p;
  }

  // Ausgang für einen One-Shot (optional räumlich + Hall)
  _out(pos, reverb = 0.15, bus = this.sfxBus) {
    const g = this.ctx.createGain();
    let node = g;
    if (pos) { const p = this._panner(pos); g.connect(p); node = p; }
    node.connect(bus);
    if (reverb > 0) { const s = this.ctx.createGain(); s.gain.value = reverb; node.connect(s).connect(this.reverbSend); }
    return g;
  }

  noise({ dur = 0.2, type = 'bandpass', freq = 1000, freqEnd, Q = 1, gain = 0.3, attack = 0.005, pos, reverb = 0.1, buffer = 'white', when = 0, rate = 1 }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const src = ctx.createBufferSource();
    src.buffer = buffer === 'brown' ? this.brown : this.white;
    src.playbackRate.value = rate;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = Q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this._out(pos, reverb));
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  tone({ type = 'sine', freq = 440, freqEnd, dur = 0.3, gain = 0.2, attack = 0.005, pos, reverb = 0.2, when = 0, bus, detune = 0 }) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime + when;
    const o = ctx.createOscillator(); o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this._out(pos, reverb, bus || this.sfxBus));
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------- Effekte ----------
  footstep(surface, intensity = 1) {
    if (!this.ready) return;
    const v = intensity * (0.85 + Math.random() * 0.3);
    if (surface === 'snow') {
      this.noise({ dur: 0.16, type: 'bandpass', freq: 1400 + Math.random() * 900, Q: 0.7, gain: 0.22 * v, attack: 0.01, reverb: 0.02 });
      this.noise({ dur: 0.1, type: 'lowpass', freq: 400, gain: 0.25 * v, when: 0.015, reverb: 0 });
      this.noise({ dur: 0.07, type: 'highpass', freq: 3500, gain: 0.06 * v, when: 0.04, reverb: 0 });
    } else if (surface === 'wood') {
      this.tone({ type: 'sine', freq: 120 + Math.random() * 20, freqEnd: 55, dur: 0.14, gain: 0.32 * v, reverb: 0.12 });
      this.noise({ dur: 0.05, type: 'bandpass', freq: 2200, Q: 1.2, gain: 0.08 * v, reverb: 0.1 });
      if (Math.random() < 0.12) this.creak(0.25, 0.04);
    } else if (surface === 'ice') {
      this.noise({ dur: 0.08, type: 'highpass', freq: 2500, gain: 0.12 * v, reverb: 0.05 });
      this.tone({ type: 'sine', freq: 90, freqEnd: 50, dur: 0.12, gain: 0.18 * v, reverb: 0.05 });
    } else {
      this.noise({ dur: 0.1, type: 'bandpass', freq: 900, gain: 0.2 * v, reverb: 0.1 });
    }
  }

  creak(dur = 0.9, gain = 0.12, pos) {
    if (!this.ready) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = 140 + Math.random() * 80;
    o.frequency.setValueAtTime(base, t);
    for (let i = 1; i <= 6; i++) o.frequency.linearRampToValueAtTime(base * (0.7 + Math.random() * 0.8), t + (dur * i) / 6);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.08);
    g.gain.setValueAtTime(gain, t + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this._out(pos, 0.25));
    o.start(t); o.stop(t + dur + 0.05);
  }

  thump(gain = 0.5, pos) {
    this.tone({ type: 'sine', freq: 90, freqEnd: 40, dur: 0.3, gain, pos, reverb: 0.25 });
    this.noise({ dur: 0.12, type: 'lowpass', freq: 700, gain: gain * 0.5, pos, reverb: 0.2 });
  }
  doorOpen(pos) { this.noise({ dur: 0.05, type: 'highpass', freq: 3000, gain: 0.15, pos }); this.creak(0.8 + Math.random() * 0.4, 0.1, pos); }
  doorClose(pos) { this.creak(0.35, 0.06, pos); setTimeout(() => this.thump(0.45, pos), 320); }
  locked(pos) { for (let i = 0; i < 3; i++) this.noise({ dur: 0.05, type: 'bandpass', freq: 2600, Q: 3, gain: 0.25, when: i * 0.09, pos }); this.thump(0.2, pos); }
  unlock() {
    this.tone({ type: 'square', freq: 2400, dur: 0.04, gain: 0.05, reverb: 0.1 });
    this.noise({ dur: 0.06, type: 'bandpass', freq: 3200, Q: 4, gain: 0.3 });
    this.noise({ dur: 0.08, type: 'bandpass', freq: 1800, Q: 4, gain: 0.3, when: 0.18 });
    this.tone({ type: 'sine', freq: 1800, dur: 0.2, gain: 0.05, when: 0.18 });
  }
  drawer(open = true) {
    this.noise({ dur: 0.45, type: 'bandpass', freq: open ? 500 : 900, freqEnd: open ? 900 : 450, Q: 2, gain: 0.18, attack: 0.05 });
    this.thump(0.15);
  }
  paper() {
    for (let i = 0; i < 4; i++) this.noise({ dur: 0.12 + Math.random() * 0.1, type: 'highpass', freq: 2500 + Math.random() * 2000, gain: 0.08, when: i * 0.07, reverb: 0.05 });
  }
  pickup() {
    this.noise({ dur: 0.15, type: 'highpass', freq: 3000, gain: 0.06 });
    this.tone({ type: 'triangle', freq: 660, dur: 0.25, gain: 0.08, reverb: 0.3 });
  }
  wordFound() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, i) => {
      this.tone({ type: 'sine', freq: f, dur: 1.8, gain: 0.09, when: i * 0.09, attack: 0.01, reverb: 0.8, bus: this.musicBus });
      this.tone({ type: 'triangle', freq: f * 2, dur: 0.9, gain: 0.025, when: i * 0.09, reverb: 0.8, bus: this.musicBus });
    });
  }
  stinger(kind = 'objective') {
    if (kind === 'achievement') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone({ type: 'sine', freq: f, dur: 1.4, gain: 0.06, when: i * 0.07, attack: 0.01, reverb: 0.7, bus: this.musicBus }));
      this.tone({ type: 'triangle', freq: 1567.98, dur: 1.8, gain: 0.02, when: 0.3, reverb: 0.9, bus: this.musicBus });
      return;
    }
    if (kind === 'memory') {
      [392, 493.88, 587.33].forEach((f, i) => this.tone({ type: 'sine', freq: f, dur: 2.6, gain: 0.05, when: i * 0.12, attack: 0.05, reverb: 0.9, bus: this.musicBus }));
      return;
    }
    if (kind === 'objective') {
      this.tone({ type: 'sine', freq: 293.66, dur: 2.5, gain: 0.07, attack: 0.4, reverb: 0.8, bus: this.musicBus });
      this.tone({ type: 'sine', freq: 440, dur: 2.5, gain: 0.05, attack: 0.4, reverb: 0.8, when: 0.15, bus: this.musicBus });
    }
  }
  uiHover() { this.tone({ type: 'sine', freq: 1400, dur: 0.05, gain: 0.025, reverb: 0 }); }
  uiClick() { this.tone({ type: 'triangle', freq: 880, freqEnd: 660, dur: 0.08, gain: 0.06, reverb: 0.05 }); }
  uiBack() { this.tone({ type: 'triangle', freq: 520, freqEnd: 380, dur: 0.1, gain: 0.05, reverb: 0.05 }); }
  keyBeep(i = 0) { this.tone({ type: 'square', freq: 1200 + i * 40, dur: 0.07, gain: 0.04, reverb: 0.05 }); }
  keyError() { this.tone({ type: 'square', freq: 220, dur: 0.35, gain: 0.06, reverb: 0.05 }); this.tone({ type: 'square', freq: 180, dur: 0.35, gain: 0.05, when: 0.12, reverb: 0.05 }); }
  keySuccess() { [880, 1108, 1318].forEach((f, i) => this.tone({ type: 'square', freq: f, dur: 0.12, gain: 0.04, when: i * 0.1, reverb: 0.05 })); }
  safeOpen() { this.unlock(); setTimeout(() => { this.thump(0.6); this.creak(1.2, 0.08); }, 400); }
  typeKey() { this.noise({ dur: 0.03, type: 'bandpass', freq: 2500 + Math.random() * 1500, Q: 2, gain: 0.12, reverb: 0.02 }); }
  boot() { this.tone({ type: 'square', freq: 1000, dur: 0.15, gain: 0.05, reverb: 0.1 }); }
  carDoor() { this.thump(0.7); this.noise({ dur: 0.2, type: 'bandpass', freq: 1500, gain: 0.15, reverb: 0.1 }); }
  trunk(open) { this.noise({ dur: 0.5, type: 'bandpass', freq: open ? 700 : 900, freqEnd: open ? 1300 : 500, gain: 0.12 }); if (!open) setTimeout(() => this.thump(0.5), 350); }
  ignite() { this.noise({ dur: 0.25, type: 'highpass', freq: 3000, gain: 0.2 }); this.noise({ dur: 1.4, type: 'lowpass', freq: 300, freqEnd: 1200, gain: 0.3, attack: 0.3, when: 0.15, buffer: 'brown' }); }
  glug() { for (let i = 0; i < 8; i++) this.tone({ type: 'sine', freq: 140 + Math.random() * 90, freqEnd: 260, dur: 0.12, gain: 0.12, when: i * 0.17 + Math.random() * 0.05, reverb: 0.15 }); }
  cordPull(success) {
    this.noise({ dur: 0.45, type: 'bandpass', freq: 600, freqEnd: 2200, Q: 1.5, gain: 0.25, attack: 0.02 });
    const n = success ? 6 : 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      this.tone({ type: 'sawtooth', freq: 60 + Math.random() * 20, freqEnd: 40, dur: 0.12, gain: 0.25, when: 0.35 + i * (0.11 + Math.random() * 0.06), reverb: 0.1 });
      this.noise({ dur: 0.08, type: 'lowpass', freq: 500, gain: 0.3, when: 0.35 + i * 0.13 });
    }
  }
  powerOn() {
    this.thump(0.8);
    this.tone({ type: 'sawtooth', freq: 50, dur: 1.4, gain: 0.06, attack: 0.05 });
    [0, 0.35, 0.55, 0.8].forEach((w) => this.noise({ dur: 0.05, type: 'bandpass', freq: 4000, Q: 3, gain: 0.15, when: w }));
  }
  flashlight(on) { this.noise({ dur: 0.04, type: 'bandpass', freq: on ? 3500 : 2800, Q: 4, gain: 0.25, reverb: 0 }); }
  whoosh() { this.noise({ dur: 0.8, type: 'bandpass', freq: 300, freqEnd: 2000, Q: 0.8, gain: 0.12, attack: 0.3 }); }
  heartbeatChord() {
    // finaler Akkord beim Wiederherstellen
    const ch = [146.83, 220, 293.66, 369.99, 440, 587.33];
    ch.forEach((f, i) => this.tone({ type: 'sine', freq: f, dur: 7, gain: 0.07, attack: 2.5, when: i * 0.05, reverb: 1, bus: this.musicBus }));
  }

  // Anrufbeantworter: Klacken, Bandrauschen, Pieptöne
  machineBeep(long = false) { this.tone({ type: 'sine', freq: long ? 880 : 1000, dur: long ? 0.6 : 0.18, gain: 0.07, reverb: 0.15 }); }
  tape(dur) {
    if (!this.ready) return;
    this.thump(0.25);
    this.noise({ dur, type: 'bandpass', freq: 3500, Q: 0.6, gain: 0.025, attack: 0.1, reverb: 0.05 });
    this.noise({ dur, type: 'lowpass', freq: 180, gain: 0.05, attack: 0.1, buffer: 'brown', reverb: 0 });
  }
  // gedämpfte „Stimme“ aus dem Lautsprecher (unverständliches Murmeln unter den Untertiteln)
  voice(dur) {
    if (!this.ready) return;
    const ctx = this.ctx, t0 = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 6;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 2; f2.frequency.value = 1800;
    const g = ctx.createGain(); g.gain.value = 0;
    const tel = ctx.createBiquadFilter(); tel.type = 'highpass'; tel.frequency.value = 350;
    o.connect(f1).connect(g); o.connect(f2).connect(g);
    g.connect(tel).connect(this.sfxBus);
    let t = t0;
    while (t < t0 + dur) {
      const syl = 0.09 + Math.random() * 0.16;
      o.frequency.setTargetAtTime(105 + Math.random() * 40, t, 0.03);
      f1.frequency.setTargetAtTime(400 + Math.random() * 600, t, 0.02);
      g.gain.setTargetAtTime(Math.random() < 0.12 ? 0 : 0.05 + Math.random() * 0.04, t, 0.02);
      t += syl;
      if (Math.random() < 0.08) { g.gain.setTargetAtTime(0, t, 0.03); t += 0.25; }
    }
    g.gain.setTargetAtTime(0, t0 + dur, 0.05);
    o.start(t0); o.stop(t0 + dur + 0.5);
  }
  breath(gain = 0.04) { this.noise({ dur: 0.9, type: 'bandpass', freq: 900, freqEnd: 500, Q: 0.7, gain, attack: 0.25, reverb: 0.05 }); }
  shimmer() {
    // schwebender Klang für das Nordlicht
    [587.33, 880, 1174.66, 1318.5, 1760].forEach((f, i) => this.tone({ type: 'sine', freq: f, dur: 9, gain: 0.025, attack: 3, when: i * 0.6, reverb: 1, bus: this.musicBus, detune: (Math.random() - 0.5) * 12 }));
  }

  // ---------- Loops ----------
  startWind() {
    if (!this.ready || this.loops.wind) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.brown; src.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4000;
    const g = ctx.createGain(); g.gain.value = 0.0001;
    src.connect(f).connect(lp).connect(g).connect(this.ambBus);
    // Pfeifen
    const src2 = ctx.createBufferSource(); src2.buffer = this.white; src2.loop = true;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 900; f2.Q.value = 18;
    const g2 = ctx.createGain(); g2.gain.value = 0.0001;
    src2.connect(f2).connect(lp); f2.connect(g2).connect(this.ambBus);
    src.start(); src2.start();
    this.loops.wind = { f, lp, g, f2, g2, t: 0 };
  }

  startGenerator(pos) {
    if (!this.ready || this.loops.gen) return;
    const ctx = this.ctx;
    const out = this._panner(pos, 2.5, 1.4);
    const g = ctx.createGain(); g.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 46;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 92.5;
    const am = ctx.createGain(); am.gain.value = 0.5;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 23;
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.4;
    lfo.connect(lfoG).connect(am.gain);
    const n = ctx.createBufferSource(); n.buffer = this.brown; n.loop = true;
    const ng = ctx.createGain(); ng.gain.value = 0.6;
    o1.connect(am); o2.connect(am); n.connect(ng).connect(am);
    am.connect(lp).connect(g).connect(out).connect(this.ambBus);
    [o1, o2, lfo, n].forEach((s) => s.start());
    g.gain.setTargetAtTime(0.22, ctx.currentTime, 0.6);
    this.loops.gen = { g, lp };
  }

  startFire(pos) {
    if (!this.ready || this.loops.fire) return;
    const ctx = this.ctx;
    const out = this._panner(pos, 1.2, 1.6);
    out.connect(this.ambBus);
    const src = ctx.createBufferSource(); src.buffer = this.brown; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.35, ctx.currentTime, 1);
    src.connect(lp).connect(g).connect(out);
    src.start();
    this.loops.fire = { out, pos, next: 0 };
  }

  startHum(pos) {
    if (!this.ready || this.loops.hum) return;
    const ctx = this.ctx;
    const out = this._panner(pos, 3, 1.5); out.connect(this.ambBus);
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.025, ctx.currentTime, 1);
    [50, 100, 150].forEach((f, i) => { const o = ctx.createOscillator(); o.frequency.value = f; const og = ctx.createGain(); og.gain.value = 1 / (i + 1); o.connect(og).connect(g); o.start(); });
    g.connect(out);
    this.loops.hum = { g };
  }

  setIndoor(v) { this.indoor = v; }

  update(dt) {
    if (!this.ready) return;
    const t = this.ctx.currentTime;
    const w = this.loops.wind;
    if (w) {
      w.t += dt;
      const gust = 0.55 + 0.45 * Math.sin(w.t * 0.23) * Math.sin(w.t * 0.071 + 1.3) + Math.sin(w.t * 1.7) * 0.05;
      const ind = this.indoor;
      w.g.gain.setTargetAtTime((0.12 + gust * 0.18) * (1 - ind * 0.65), t, 0.3);
      w.f.frequency.setTargetAtTime(350 + gust * 450, t, 0.3);
      w.lp.frequency.setTargetAtTime(4000 - ind * 3500, t, 0.3);
      w.f2.frequency.setTargetAtTime(700 + gust * 600, t, 0.5);
      w.g2.gain.setTargetAtTime(Math.max(0, gust - 0.6) * 0.05 * (1 - ind * 0.8), t, 0.4);
    }
    const f = this.loops.fire;
    if (f && t > f.next) {
      f.next = t + 0.04 + Math.random() * 0.25;
      const n = 1 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i++) {
        const src = this.ctx.createBufferSource(); src.buffer = this.white;
        const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 4000; bp.Q.value = 2;
        const g = this.ctx.createGain(); const tt = t + i * 0.02;
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.15 + Math.random() * 0.4, tt + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.03 + Math.random() * 0.04);
        src.connect(bp).connect(g).connect(f.out);
        src.start(tt, Math.random(), 0.1);
      }
    }
  }

  // ---------- Musik ----------
  setMusic(mood) {
    if (!this.ready || this.musicMood === mood) return;
    this.musicMood = mood;
    const ctx = this.ctx, t = ctx.currentTime;
    if (this.music) {
      const old = this.music;
      old.g.gain.cancelScheduledValues(t);
      old.g.gain.setTargetAtTime(0, t, 1.5);
      clearInterval(old.timer);
      setTimeout(() => old.voices.forEach((v) => { try { v.stop(); } catch (e) { /* bereits gestoppt */ } }), 6000);
    }
    if (!mood || mood === 'none') { this.music = null; return; }
    const g = ctx.createGain(); g.gain.value = 0;
    g.gain.setTargetAtTime(1, t, 3);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mood === 'finale' ? 2600 : 900; lp.Q.value = 0.5;
    g.connect(lp).connect(this.musicBus);
    const send = ctx.createGain(); send.gain.value = 0.8; lp.connect(send).connect(this.reverbSend);

    const progressions = {
      menu: [[146.83, 174.61, 220, 293.66], [116.54, 146.83, 174.61, 233.08], [87.31, 130.81, 174.61, 220], [130.81, 164.81, 196, 261.63]],
      explore: [[146.83, 220, 261.63, 349.23], [116.54, 174.61, 233.08, 293.66], [130.81, 196, 246.94, 329.63], [110, 164.81, 220, 261.63]],
      tension: [[138.59, 207.65, 261.63, 311.13], [146.83, 207.65, 277.18, 349.23]],
      finale: [[146.83, 220, 293.66, 369.99], [123.47, 185, 246.94, 293.66], [98, 146.83, 196, 246.94], [110, 164.81, 220, 277.18]],
    };
    const prog = progressions[mood] || progressions.explore;
    const voices = [];
    const voiceGains = [];
    for (let i = 0; i < 4; i++) {
      const vg = ctx.createGain(); vg.gain.value = 0.0001; vg.connect(g);
      const pair = [];
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator(); o.type = i === 0 ? 'sine' : 'triangle'; o.detune.value = det; o.frequency.value = prog[0][i];
        o.connect(vg); o.start(); voices.push(o); pair.push(o);
      }
      voiceGains.push({ vg, pair });
    }
    let step = 0;
    const chordLen = mood === 'finale' ? 5 : 9;
    const play = () => {
      const ch = prog[step % prog.length];
      const now = ctx.currentTime;
      voiceGains.forEach(({ vg, pair }, i) => {
        pair.forEach((o) => o.frequency.setTargetAtTime(ch[i], now, 0.8));
        vg.gain.cancelScheduledValues(now);
        vg.gain.setTargetAtTime(i === 0 ? 0.09 : 0.045, now, 1.6);
        vg.gain.setTargetAtTime(i === 0 ? 0.05 : 0.02, now + chordLen * 0.6, 2);
      });
      // vereinzelte Glockentöne
      const scale = ch.map((f) => f * 2).concat(ch.map((f) => f * 4));
      const n = mood === 'tension' ? 1 : 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) {
        const f = scale[Math.floor(Math.random() * scale.length)];
        this.tone({ type: 'sine', freq: f, dur: 3.5, gain: 0.03, attack: 0.01, when: 1 + Math.random() * (chordLen - 2), reverb: 0.9, bus: this.musicBus });
      }
      step++;
    };
    play();
    const timer = setInterval(play, chordLen * 1000);
    this.music = { g, voices, timer };
  }
}

export const audio = new AudioEngine();
