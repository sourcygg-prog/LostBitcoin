import * as THREE from 'three';
import { audio } from '../core/audio.js';
import { state, settings, defaultSettings, saveSettings, WORDS, wordsFound, SAFE_CODE } from '../game/state.js';
import { NOTES, HINTS, ACHIEVEMENTS, MEMORIES } from '../game/content.js';
import { achievements } from '../game/state.js';
import { memoryCanvas } from '../world/extras.js';
import { QUALITY } from '../core/renderer.js';
import { formatTime } from '../core/utils.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

export class UI {
  constructor() {
    this.stack = [];
    this.subTimer = null;
    this.onSettingsChange = null;
    this.modalOpen = null;
    this._wireHover();
    this._buildCompass();
    this._settingsTab = 'grafik';
    this._journalTab = 'ziele';

    $$('[data-close]').forEach((b) => b.addEventListener('click', () => this.closeTop()));
    $('#settings-close').addEventListener('click', () => this.closeTop());
    $('#settings-reset').addEventListener('click', () => {
      Object.assign(settings, defaultSettings);
      saveSettings(); this.renderSettings(); this.onSettingsChange && this.onSettingsChange();
    });
    $$('#settings-tabs button').forEach((b) => b.addEventListener('click', () => {
      this._settingsTab = b.dataset.tab;
      $$('#settings-tabs button').forEach((x) => x.classList.toggle('active', x === b));
      this.renderSettings();
    }));
    $$('#journal-tabs button').forEach((b) => b.addEventListener('click', () => this._setJournalTab(b.dataset.tab)));
    $('#note').addEventListener('click', () => this.closeTop());
  }

  _wireHover() {
    document.addEventListener('mouseover', (e) => {
      const b = e.target.closest && e.target.closest('button');
      if (b && b !== this._lastHover) { this._lastHover = b; audio.uiHover(); }
    });
    document.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('button')) audio.uiClick();
    });
  }

  show(id) { $(id).classList.add('visible'); }
  hide(id) { $(id).classList.remove('visible'); }
  isOpen(id) { return $(id).classList.contains('visible'); }

  // Modale Fenster als Stapel (Esc schließt das oberste)
  push(id, onClose) {
    this.onPush && this.onPush(id);
    this.show(id);
    this.stack.push({ id, onClose });
  }
  closeTop() {
    const top = this.stack.pop();
    if (!top) return false;
    this.hide(top.id);
    audio.uiBack();
    top.onClose && top.onClose();
    return true;
  }
  closeAll() { while (this.stack.length) this.closeTop(); }
  get hasModal() { return this.stack.length > 0; }
  topId() { return this.stack.length ? this.stack[this.stack.length - 1].id : null; }

  // ---------- Laden ----------
  setLoading(p, status) {
    $('.loading-fill').style.width = `${Math.round(p * 100)}%`;
    if (status) $('.loading-status').textContent = status;
  }
  setTip(t) { $('.loading-tip').textContent = t; }
  loadingDone(onStart) {
    $('.loading-start').classList.remove('hidden');
    const btn = $('#btn-start');
    btn.focus();
    const go = () => { btn.removeEventListener('click', go); onStart(); };
    btn.addEventListener('click', go);
  }

  fade(on, ms = 1200) {
    const f = $('#fade');
    f.style.transitionDuration = `${ms}ms`;
    f.classList.toggle('on', on);
    return new Promise((r) => setTimeout(r, ms));
  }

  confirm(title, text) {
    return new Promise((res) => {
      $('#confirm-title').textContent = title;
      $('#confirm-text').textContent = text;
      const yes = $('#confirm-yes'), no = $('#confirm-no');
      let done = false;
      const finish = (v) => { if (done) return; done = true; yes.onclick = no.onclick = null; res(v); };
      this.push('#confirm', () => finish(false));
      yes.onclick = () => { finish(true); this.closeTop(); };
      no.onclick = () => this.closeTop();
      yes.focus();
    });
  }

  // ---------- Einstellungen ----------
  openSettings() { this.renderSettings(); this.push('#settings'); }
  renderSettings() {
    const body = $('#settings-body');
    body.innerHTML = '';
    const tab = this._settingsTab;
    const change = () => { saveSettings(); this.onSettingsChange && this.onSettingsChange(); };
    const row = (label, desc, control) => {
      const r = document.createElement('div'); r.className = 'setting';
      r.innerHTML = `<label>${label}${desc ? `<span class="desc">${desc}</span>` : ''}</label>`;
      r.appendChild(control); body.appendChild(r);
    };
    const range = (key, min, max, step, fmt = (v) => `${Math.round(v * 100)}%`) => {
      const w = document.createElement('div'); w.className = 'range-wrap';
      const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = settings[key];
      const o = document.createElement('output'); o.textContent = fmt(settings[key]);
      i.addEventListener('input', () => { settings[key] = parseFloat(i.value); o.textContent = fmt(settings[key]); change(); });
      w.append(i, o); return w;
    };
    const toggle = (key) => {
      const t = document.createElement('button'); t.className = 'toggle' + (settings[key] ? ' on' : '');
      t.setAttribute('aria-pressed', settings[key]);
      t.addEventListener('click', () => { settings[key] = !settings[key]; t.classList.toggle('on', settings[key]); change(); });
      return t;
    };
    if (tab === 'grafik') {
      const seg = document.createElement('div'); seg.className = 'seg';
      for (const k of Object.keys(QUALITY)) {
        const b = document.createElement('button'); b.textContent = QUALITY[k].label; b.className = settings.quality === k ? 'on' : '';
        b.addEventListener('click', () => { settings.quality = k; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); change(); });
        seg.appendChild(b);
      }
      row('Grafikqualität', 'Schatten, Bloom, Auflösung, Schneedichte', seg);
      row('Sichtfeld (FOV)', '', range('fov', 55, 100, 1, (v) => `${Math.round(v)}°`));
      row('Dynamische Auflösung', 'Senkt die Auflösung kurzzeitig, wenn die Bildrate einbricht', toggle('dynamicRes'));
      row('FPS anzeigen', '', toggle('showFps'));
    } else if (tab === 'audio') {
      row('Gesamtlautstärke', '', range('master', 0, 1, 0.01));
      row('Musik', '', range('music', 0, 1, 0.01));
      row('Effekte & Atmosphäre', '', range('sfx', 0, 1, 0.01));
    } else if (tab === 'steuerung') {
      row('Mausempfindlichkeit', '', range('sensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2)));
      row('Y-Achse invertieren', '', toggle('invertY'));
      row('Kopfbewegung', 'Wippen der Kamera beim Gehen', toggle('headBob'));
      row('Touch-Empfindlichkeit', 'Umsehen per Wischen (iPad & Smartphone)', range('touchSensitivity', 0.4, 2.5, 0.05, (v) => v.toFixed(2)));
    } else {
      row('Zielmarkierungen', 'Zeigt das aktuelle Ziel im Raum und auf dem Kompass', toggle('markers'));
      row('Untertitel-Hintergrund', 'Bessere Lesbarkeit der Gedanken', toggle('subtitles'));
      row('Denkanstöße', 'Nach längerem Suchen ein sanfter Hinweis als Gedanke', toggle('autoHints'));
    }
  }

  // ---------- HUD ----------
  showHUD(v) { $('#hud').classList.toggle('hidden', !v); }

  setObjective(o, isNew) {
    const el = $('#objective');
    $('#objective-label').textContent = isNew ? 'Neues Ziel' : o.collect ? 'Suche' : 'Aktuelles Ziel';
    $('#objective-text').textContent = o.text;
    this.objective = o;
    el.classList.remove('new'); void el.offsetWidth;
    if (isNew) {
      el.classList.add('new');
      clearTimeout(this._objT);
      this._objT = setTimeout(() => { $('#objective-label').textContent = o.collect ? 'Suche' : 'Aktuelles Ziel'; }, 2600);
    }
  }

  updateWordCounter(n) {
    const el = $('#word-counter');
    if ($('#wc-num').textContent !== String(n)) {
      $('#wc-num').textContent = n;
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    }
  }

  setPrompt(text) {
    const p = $('#prompt');
    if (text) { $('#prompt-text').textContent = text; p.classList.add('show'); $('#crosshair').classList.add('active'); }
    else { p.classList.remove('show'); $('#crosshair').classList.remove('active'); }
  }
  setHold(p) { $('#hold-ring').style.strokeDashoffset = String(88 * (1 - p)); }

  subtitle(text, dur = 4) {
    const s = $('#subtitle');
    s.classList.toggle('no-bg', !settings.subtitles);
    s.textContent = text;
    s.classList.add('show');
    clearTimeout(this.subTimer);
    this.subTimer = setTimeout(() => s.classList.remove('show'), dur * 1000);
  }

  toast(text, kind = 'item') {
    const icons = { item: '◆', key: '⚿', save: '✓', info: 'ℹ' };
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<span class="ti">${icons[kind] || '◆'}</span><span></span>`;
    t.lastChild.textContent = text;
    $('#toasts').appendChild(t);
    setTimeout(() => t.classList.add('out'), 3800);
    setTimeout(() => t.remove(), 4500);
  }

  // ---------- Erfolge ----------
  achievement(def) {
    (this._achQ || (this._achQ = [])).push(def);
    if (!this._achBusy) this._nextAch();
  }
  _nextAch() {
    const def = this._achQ.shift();
    if (!def) { this._achBusy = false; return; }
    this._achBusy = true;
    $('#ach-ic').textContent = def.icon;
    $('#ach-t').textContent = def.title;
    $('#ach-d').textContent = def.desc;
    const t = $('#ach-toast');
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 4200);
    setTimeout(() => this._nextAch(), 4900);
  }
  openAchievements() {
    const list = $('#ach-list');
    list.innerHTML = '';
    let n = 0;
    for (const a of ACHIEVEMENTS) {
      const on = !!achievements[a.id];
      if (on) n++;
      const d = document.createElement('div');
      d.className = 'ach-item' + (on ? ' on' : '');
      d.innerHTML = '<div class="i"></div><div><div class="t"></div><div class="d"></div></div>';
      d.querySelector('.i').textContent = on ? a.icon : '🔒';
      d.querySelector('.t').textContent = a.title;
      d.querySelector('.d').textContent = on || !a.secret ? a.desc : 'Geheim – spiel weiter.';
      list.appendChild(d);
    }
    $('#ach-count').textContent = `${n} von ${ACHIEVEMENTS.length} freigeschaltet`;
    this.push('#achievements');
  }
  setAchievementSub() {
    const n = ACHIEVEMENTS.filter((a) => achievements[a.id]).length;
    const el = $('#ach-sub');
    if (el) el.textContent = n ? `${n}/${ACHIEVEMENTS.length}` : '';
  }

  wordBanner(n, word) {
    const b = $('#word-banner');
    $('#wb-num').textContent = `#${n}  ·  ${wordsFound()} von 12`;
    $('#wb-word').textContent = word;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  tutorial(items) {
    const box = $('#tutorial');
    box.innerHTML = '';
    items.forEach(([k, t], i) => {
      setTimeout(() => {
        const d = document.createElement('div'); d.className = 'tut';
        d.innerHTML = `<kbd>${k}</kbd><span>${t}</span>`;
        box.appendChild(d);
        setTimeout(() => d.classList.add('out'), 9000);
        setTimeout(() => d.remove(), 9700);
      }, i * 700);
    });
  }

  saving() {
    const s = $('#save-indicator');
    s.classList.add('show');
    clearTimeout(this._saveT);
    this._saveT = setTimeout(() => s.classList.remove('show'), 1400);
  }

  setFps(v) { $('#fps').textContent = v == null ? '' : `${v} FPS`; }

  _buildCompass() {
    const strip = $('#compass-strip');
    this.compassPx = 2.2; // Pixel pro Grad
    const labels = { 0: 'N', 45: 'NO', 90: 'O', 135: 'SO', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
    for (let rep = -1; rep <= 1; rep++) {
      for (let d = 0; d < 360; d += 15) {
        const s = document.createElement('span');
        const deg = d + rep * 360;
        if (labels[d]) { s.textContent = labels[d]; s.className = d % 90 === 0 ? 'major' : ''; }
        else s.className = 'tick';
        s.style.left = `${deg * this.compassPx}px`;
        strip.appendChild(s);
      }
    }
    this.compassObj = document.createElement('span');
    this.compassObj.className = 'obj';
    this.compassObj.textContent = '◆';
    strip.appendChild(this.compassObj);
  }

  // yaw: Kamera-Yaw (rad), objBearing: Grad oder null
  updateCompass(yaw, objBearing) {
    const heading = ((-yaw * 180) / Math.PI + 360) % 360; // 0 = Norden (-Z)
    const w = $('#compass').clientWidth;
    $('#compass-strip').style.transform = `translateX(${w / 2 - heading * this.compassPx}px)`;
    if (objBearing == null) this.compassObj.style.display = 'none';
    else {
      let b = objBearing;
      if (b - heading > 180) b -= 360; else if (heading - b > 180) b += 360;
      this.compassObj.style.display = '';
      this.compassObj.style.left = `${b * this.compassPx}px`;
    }
  }

  updateMarker(camera, pos, playerPos) {
    const m = $('#marker');
    if (!pos || !settings.markers) { m.classList.remove('show'); return; }
    const v = pos.clone().project(camera);
    const dist = Math.hypot(pos.x - playerPos.x, pos.z - playerPos.z);
    const behind = v.z > 1;
    if (behind || dist < 2.2 || Math.abs(v.x) > 0.95 || Math.abs(v.y) > 0.9) { m.classList.remove('show'); return; }
    m.style.left = `${(v.x * 0.5 + 0.5) * window.innerWidth}px`;
    m.style.top = `${(-v.y * 0.5 + 0.5) * window.innerHeight}px`;
    $('#marker-dist').textContent = `${Math.round(dist)} m`;
    m.classList.add('show');
  }

  // ---------- Notiz ----------
  showNote(note, onClose) {
    $('#note-date').textContent = note.date || '';
    $('#note-title').textContent = note.title;
    $('#note-body').textContent = note.body;
    $('.paper').scrollTop = 0;
    this.push('#note', onClose);
  }

  // ---------- Notizbuch ----------
  openJournal(story) {
    this._story = story;
    this._setJournalTab(this._journalTab);
    this.push('#journal');
  }
  _setJournalTab(tab) {
    this._journalTab = tab;
    $$('#journal-tabs button').forEach((x) => x.classList.toggle('active', x.dataset.tab === tab));
    const body = $('#journal-body');
    body.innerHTML = '';
    const story = this._story;
    const statsText = () => `Spielzeit ${formatTime(state.time)} · ${state.notes.length} Notizen gelesen · ${state.memories.length}/${MEMORIES.length} Erinnerungen · ${state.hintCount} ${state.hintCount === 1 ? 'Hinweis' : 'Hinweise'} genutzt`;
    if (tab === 'ziele') {
      const o = story.objective();
      const sec = document.createElement('div'); sec.className = 'j-section';
      sec.innerHTML = `<h3>Aktuelles Ziel</h3><div class="j-main"></div>`;
      sec.querySelector('.j-main').textContent = o.text;
      body.appendChild(sec);
      const sec2 = document.createElement('div'); sec2.className = 'j-section';
      sec2.innerHTML = '<h3>Fortschritt</h3><ul class="j-list"></ul>';
      for (const s of story.sideObjectives()) {
        const li = document.createElement('li'); if (s.done) li.className = 'done';
        li.innerHTML = `<span class="j-check">${s.done ? '✓' : ''}</span><span></span>`;
        li.lastChild.textContent = s.text;
        sec2.querySelector('ul').appendChild(li);
      }
      body.appendChild(sec2);
      const prog = this.progress;
      if (prog) {
        const targets = prog.targets();
        if (targets.length) {
          const sh = document.createElement('div'); sh.className = 'j-section';
          sh.innerHTML = '<h3>Hinweise</h3><p class="muted" style="margin-bottom:0.6rem">Steckst du fest? Jeder Hinweis verrät ein bisschen mehr. Der letzte ist die Lösung.</p>';
          for (const t of targets.slice(0, 6)) {
            const lv = prog.level(t.key);
            const r = document.createElement('div'); r.className = 'hint-row';
            r.innerHTML = '<div class="hint-head"><span class="l"></span><button class="hint-btn"></button></div><div class="hint-tiers"></div>';
            r.querySelector('.l').textContent = t.label;
            const btn = r.querySelector('.hint-btn');
            const tiers = r.querySelector('.hint-tiers');
            const paint = () => {
              const l = prog.level(t.key);
              tiers.innerHTML = '';
              t.tiers.slice(0, l).forEach((h, i) => { const d = document.createElement('div'); d.textContent = h; if (i === t.tiers.length - 1) d.className = 'sol'; tiers.appendChild(d); });
              btn.textContent = l >= t.tiers.length ? 'Gelöst' : l === t.tiers.length - 1 ? 'Lösung zeigen' : l ? 'Noch ein Hinweis' : 'Hinweis';
              btn.disabled = l >= t.tiers.length;
            };
            btn.addEventListener('click', () => {
              prog.reveal(t.key); paint(); audio.paper();
              const st = document.getElementById('j-stats'); if (st) st.textContent = statsText();
            });
            paint();
            void lv;
            sh.appendChild(r);
          }
          body.appendChild(sh);
        }
      }
      const sec3 = document.createElement('div'); sec3.className = 'j-section';
      sec3.innerHTML = '<h3>Statistik</h3><div class="muted" id="j-stats"></div>';
      sec3.querySelector('#j-stats').textContent = statsText();
      body.appendChild(sec3);
    } else if (tab === 'woerter') {
      const p = document.createElement('p'); p.className = 'muted'; p.style.marginBottom = '1rem';
      p.textContent = 'Ein Bitcoin-Seed besteht aus zwölf Wörtern in fester Reihenfolge. Elias hat sie in der Hütte und drumherum versteckt.';
      body.appendChild(p);
      const grid = document.createElement('div'); grid.className = 'words-grid';
      WORDS.forEach((w, i) => {
        const f = state.words[i];
        const d = document.createElement('div'); d.className = 'word-slot' + (f ? ' found' : '');
        d.innerHTML = `<div class="n">WORT ${i + 1}</div><div class="w ${f ? '' : 'unknown'}">${f ? w : '· · ·'}</div>${f ? '' : '<div class="h"></div>'}`;
        if (!f) d.querySelector('.h').textContent = i === 0 || state.flags.letter ? HINTS[i] : '';
        grid.appendChild(d);
      });
      body.appendChild(grid);
    } else if (tab === 'items') {
      const items = [];
      if (state.items.key) items.push(['⚿', 'Hüttenschlüssel', 'Ein schwerer, alter Schlüssel. Lag Elias’ Brief bei.']);
      if (state.items.jerry) items.push(['⛽', 'Benzinkanister', '10 Liter Normalbenzin. Genug für den Generator.']);
      if (state.items.smallKey) items.push(['🗝', 'Kleiner Messingschlüssel', 'Aus der Angelkiste am See. Passt in ein kleines Schloss.']);
      if (state.items.hw) items.push(['▣', 'Hardware-Wallet', 'Ein kleines Gerät mit Display. „Seed eingeben“.']);
      items.push(['🔦', 'Smartphone', 'Taschenlampe mit [F]. Akku: erstaunlich ausdauernd.']);
      const grid = document.createElement('div'); grid.className = 'items-grid';
      for (const [ic, t, d] of items) {
        const c = document.createElement('div'); c.className = 'item-card';
        c.innerHTML = `<div class="ic">${ic}</div><div><div class="t"></div><div class="d"></div></div>`;
        c.querySelector('.t').textContent = t; c.querySelector('.d').textContent = d;
        grid.appendChild(c);
      }
      body.appendChild(grid);
    } else if (tab === 'erinnerungen') {
      const p = document.createElement('p'); p.className = 'muted'; p.style.marginBottom = '1rem';
      p.textContent = `Elias hat überall alte Polaroids liegen lassen. ${state.memories.length} von ${MEMORIES.length} gefunden.`;
      body.appendChild(p);
      const grid = document.createElement('div'); grid.className = 'mem-grid';
      for (const m of MEMORIES) {
        const have = state.memories.includes(m.id);
        const c = document.createElement(have ? 'button' : 'div'); c.className = 'mem-card';
        if (have) {
          const img = document.createElement('img'); img.alt = m.title;
          try { const cv = memoryCanvas(m.id); if (cv) img.src = cv.toDataURL('image/jpeg', 0.8); } catch (e) { /* egal */ }
          c.appendChild(img);
          c.addEventListener('click', () => this.onMemory && this.onMemory(m));
        } else {
          const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = '?'; c.appendChild(ph);
        }
        const t = document.createElement('div'); t.className = 't'; t.textContent = have ? m.title : 'Noch nicht gefunden';
        const d = document.createElement('div'); d.className = 'd'; d.textContent = have ? m.where : '';
        c.append(t, d);
        grid.appendChild(c);
      }
      body.appendChild(grid);
    } else {
      if (!state.notes.length) { body.innerHTML = '<p class="empty">Noch keine Notizen gefunden.</p>'; return; }
      const list = document.createElement('div'); list.className = 'note-list';
      for (const id of state.notes) {
        const n = NOTES[id]; if (!n) continue;
        const b = document.createElement('button');
        b.innerHTML = '<div class="t"></div><div class="d"></div>';
        b.querySelector('.t').textContent = n.title; b.querySelector('.d').textContent = n.date;
        b.addEventListener('click', () => this.showNote(n));
        list.appendChild(b);
      }
      body.appendChild(list);
    }
  }

  // ---------- Tastenfeld ----------
  openKeypad(onResult) {
    const grid = $('#keypad-grid'), disp = $('#keypad-display');
    let code = '';
    let locked = false;
    let errT = null;
    const clearErr = () => { if (errT) { clearTimeout(errT); errT = null; disp.className = 'keypad-display'; code = ''; render(); } };
    const render = () => { disp.textContent = (code + '----').slice(0, 4).split('').join(' '); };
    disp.className = 'keypad-display';
    render();
    grid.innerHTML = '';
    const press = (k) => {
      clearErr();
      if (locked) return;
      if (k === 'C') { code = ''; audio.keyBeep(0); render(); return; }
      if (k === 'OK') { check(); return; }
      if (code.length >= 4) return;
      code += k; audio.keyBeep(+k); render();
      if (code.length === 4) setTimeout(check, 250);
    };
    const check = () => {
      if (code.length < 4 || locked) return;
      state.stats.safeTries = (state.stats.safeTries || 0) + 1;
      if (code === SAFE_CODE) {
        locked = true;
        disp.classList.add('ok'); disp.textContent = 'O F F E N';
        audio.keySuccess();
        setTimeout(() => { cleanup(); this.closeTop(); onResult(true); }, 900);
      } else {
        disp.classList.add('err'); disp.textContent = 'F E H L E R';
        audio.keyError();
        const kp = $('.keypad'); kp.classList.remove('shake'); void kp.offsetWidth; kp.classList.add('shake');
        code = '';
        errT = setTimeout(() => { errT = null; disp.className = 'keypad-display'; render(); }, 1100);
      }
    };
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].forEach((k) => {
      const b = document.createElement('button'); b.textContent = k;
      if (k === 'C' || k === 'OK') b.className = 'fn';
      b.addEventListener('click', (e) => { e.stopPropagation(); press(k); });
      grid.appendChild(b);
    });
    const onKey = (e) => {
      if (!this.isOpen('#keypad')) return;
      let k = null;
      if (/^Digit\d$/.test(e.code)) k = e.code.slice(5);
      else if (/^Numpad\d$/.test(e.code)) k = e.code.slice(6);
      else if (e.code === 'Backspace') k = 'C';
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') k = 'OK';
      if (k) {
        press(k);
        const btn = Array.from(grid.children).find((b) => b.textContent === k);
        if (btn) { btn.classList.add('press'); setTimeout(() => btn.classList.remove('press'), 100); }
      }
    };
    const cleanup = () => window.removeEventListener('keydown', onKey);
    window.addEventListener('keydown', onKey);
    this.push('#keypad', () => { cleanup(); });
    this.keypadDebug = { press };
  }

  // ---------- Pausenmenü ----------
  setPauseMeta() {
    $('#pause-meta').textContent = `Spielzeit ${formatTime(state.time)}  ·  ${wordsFound()}/12 Wörter`;
  }
}
