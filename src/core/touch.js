import { settings } from '../game/state.js';

// Touch-Steuerung für Tablets und Handys (z. B. iPad, auf dem es keinen Pointer-Lock gibt):
// linke Bildschirmhälfte = virtueller Stick, rechte Hälfte = Umsehen, Knöpfe für die Aktionen.

export function isTouchDevice() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const noLock = !('requestPointerLock' in Element.prototype);
  return !!(coarse || (noLock && navigator.maxTouchPoints > 0));
}

// Echte Tastendrücke nachahmen, damit Spiel-Logik und Menüs genau wie bei Tastatur reagieren
function key(type, code) {
  window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
}

export class TouchControls {
  constructor(input, onIntroTap) {
    this.input = input;
    this.visible = false;
    this.toggles = { ShiftLeft: false, KeyC: false };
    this.stick = null; // { id, x0, y0 }
    this.looks = new Map(); // pointerId -> {x, y}
    document.body.classList.add('touch');

    const root = (this.root = document.createElement('div'));
    root.id = 'touch';
    root.innerHTML = `
      <div class="t-look" id="t-look"></div>
      <div class="t-stick" id="t-stick"><div class="t-knob" id="t-knob"></div></div>
      <div class="t-top">
        <button class="t-sm" data-tap="Tab" aria-label="Notizbuch">☰</button>
        <button class="t-sm" data-tap="Escape" aria-label="Pause">❚❚</button>
      </div>
      <div class="t-btns">
        <button class="t-btn t-use" data-hold="KeyE">E</button>
        <button class="t-btn" data-tap="Space" aria-label="Springen">⤒</button>
        <button class="t-btn" data-tap="KeyF" aria-label="Taschenlampe">◐</button>
        <button class="t-btn" data-toggle="KeyC" aria-label="Ducken">⤓</button>
        <button class="t-btn" data-toggle="ShiftLeft" aria-label="Sprinten">»</button>
      </div>`;
    document.body.appendChild(root);
    this.knob = root.querySelector('#t-knob');
    this.stickEl = root.querySelector('#t-stick');

    // Knöpfe
    root.querySelectorAll('button').forEach((b) => {
      const tap = b.dataset.tap, hold = b.dataset.hold, tog = b.dataset.toggle;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        b.classList.add('down');
        if (hold) { key('keydown', hold); try { b.setPointerCapture(e.pointerId); } catch (_) { /* egal */ } }
        else if (tap) { key('keydown', tap); key('keyup', tap); }
        else if (tog) this._setToggle(tog, !this.toggles[tog]);
      });
      const up = () => { if (!tog) b.classList.remove('down'); if (hold) key('keyup', hold); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    // Stick + Umsehen
    const look = root.querySelector('#t-look');
    look.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { look.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
      if (!this.stick && e.clientX < window.innerWidth * 0.45) {
        this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
        this.stickEl.style.left = `${e.clientX}px`;
        this.stickEl.style.top = `${e.clientY}px`;
        this.stickEl.classList.add('active');
        this._moveStick(e.clientX, e.clientY);
      } else this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    });
    look.addEventListener('pointermove', (e) => {
      if (this.stick && e.pointerId === this.stick.id) { this._moveStick(e.clientX, e.clientY); return; }
      const l = this.looks.get(e.pointerId);
      if (!l) return;
      const k = 1.7 * (settings.touchSensitivity || 1);
      input.mouseDX += (e.clientX - l.x) * k;
      input.mouseDY += (e.clientY - l.y) * k;
      l.x = e.clientX; l.y = e.clientY;
    });
    const end = (e) => {
      if (this.stick && e.pointerId === this.stick.id) this._releaseStick();
      const l = this.looks.get(e.pointerId);
      // Kurzes Antippen der Welt = interagieren (wenn gerade etwas anvisiert ist)
      if (l && e.type === 'pointerup' && this.promptActive && performance.now() - l.t0 < 320 && Math.hypot(e.clientX - l.x0, e.clientY - l.y0) < 14) {
        key('keydown', 'KeyE'); setTimeout(() => key('keyup', 'KeyE'), 60);
      }
      this.looks.delete(e.pointerId);
    };
    look.addEventListener('pointerup', end);
    look.addEventListener('pointercancel', end);

    // Intro per Tippen überspringen, Tastenfeld/Computer per Tippen auf den Hinweis verlassen
    document.getElementById('intro').addEventListener('pointerdown', () => onIntroTap && onIntroTap());
    for (const sel of ['#keypad .keypad-hint', '#pc .pc-hint']) {
      const el = document.querySelector(sel);
      if (el) el.addEventListener('click', () => { key('keydown', 'Escape'); key('keyup', 'Escape'); });
    }
    // Pinch-Zoom und Doppeltipp-Zoom von Safari unterbinden
    document.addEventListener('gesturestart', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault());
  }

  _setToggle(code, on) {
    this.toggles[code] = on;
    key(on ? 'keydown' : 'keyup', code);
    const b = this.root.querySelector(`[data-toggle="${code}"]`);
    if (b) b.classList.toggle('down', on);
    // Sprinten und Ducken schließen sich aus
    if (on) {
      const other = code === 'KeyC' ? 'ShiftLeft' : 'KeyC';
      if (this.toggles[other]) this._setToggle(other, false);
    }
  }

  _moveStick(x, y) {
    const R = 56;
    let dx = x - this.stick.x0, dy = y - this.stick.y0;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = 0.12;
    let sx = dx / R, sy = dy / R;
    const m = Math.hypot(sx, sy);
    if (m < dead) { sx = 0; sy = 0; } else { const f = (m - dead) / (1 - dead) / m; sx *= f; sy *= f; }
    this.input.stickX = sx; this.input.stickY = sy;
    // Stick ganz nach vorne = rennen
    const sprint = Math.hypot(sx, sy) > 0.96 && sy < -0.8 && !this.toggles.KeyC;
    if (sprint !== !!this.input.stickSprint) { this.input.stickSprint = sprint; this.stickEl.classList.toggle('sprint', sprint); }
  }

  // Interaktionsknopf hervorheben, solange etwas anvisiert ist
  setPrompt(on) {
    this.promptActive = !!on;
    const b = this.root.querySelector('.t-use');
    if (b) b.classList.toggle('ready', !!on);
  }

  _releaseStick() {
    this.stick = null;
    this.input.stickX = 0; this.input.stickY = 0;
    this.input.stickSprint = false;
    this.stickEl.classList.remove('sprint');
    this.knob.style.transform = '';
    this.stickEl.classList.remove('active');
  }

  // Jeden Frame aufgerufen: nur im laufenden Spiel ohne offenes Fenster einblenden
  sync(show) {
    if (show === this.visible) return;
    this.visible = show;
    this.root.classList.toggle('on', show);
    if (show) { for (const c in this.toggles) if (this.toggles[c]) key('keydown', c); }
    else {
      this._releaseStick();
      this.looks.clear();
      key('keyup', 'KeyE');
      this.root.querySelectorAll('[data-hold].down').forEach((b) => b.classList.remove('down'));
    }
  }
}
