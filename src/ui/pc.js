import { audio } from '../core/audio.js';
import { state, WORDS, PC_PASSWORD, wordsFound } from '../game/state.js';
import { NOTES } from '../game/content.js';

const $ = (s) => document.querySelector(s);

const MINING_LOG = `bitcoind 0.3.10 – generate=1
-----------------------------------------
2010-04-02 03:14:07  hashmeter  7012 khash/s
2010-04-11 22:41:55  proof-of-work found!  block 50213
                     generated 50.00 BTC
2010-05-14 18:02:31  proof-of-work found!  block 57043
                     generated 50.00 BTC
2010-05-22 19:17:00  (Pizza-Tag. Lol.)
2010-07-03 01:55:12  proof-of-work found!  block 66871
                     generated 50.00 BTC
2010-08-19 04:20:44  hashmeter  9433 khash/s  (neue Grafikkarten!)
2010-10-30 23:59:01  proof-of-work found!  block 88412
                     generated 50.00 BTC
...
2011-06-01 12:00:00  generate=0
                     Schwierigkeit zu hoch. Danke für alles, alter Rechner.

Summe:  50 Blöcke  ·  2.500,00000000 BTC`;

export class PC {
  constructor(game) {
    this.game = game;
    this.root = $('#pc-screen');
    this.wrong = 0;
  }

  open() {
    this.game.ui.push('#pc', () => this.onClose());
    audio.boot();
    this.render();
  }

  onClose() {
    this.game.updatePCScreen();
    if (this._restoring) return;
  }

  render() {
    if (!state.flags.pcLogin) this.renderLogin();
    else this.renderDesktop();
  }

  renderLogin() {
    this.root.innerHTML = `
      <div class="os-login">
        <div class="os-logo">Elias<span>OS</span></div>
        <div class="os-user">E</div>
        <div class="os-name">elias</div>
        <form class="os-input" id="os-form" autocomplete="off">
          <input id="os-pass" type="password" placeholder="Passwort" spellcheck="false" />
          <button type="submit">→</button>
        </form>
        <div class="os-msg" id="os-msg"></div>
        <div class="os-hint" id="os-hint"></div>
      </div>`;
    const input = $('#os-pass');
    setTimeout(() => input.focus(), 50);
    input.addEventListener('keydown', (e) => { if (e.key.length === 1 || e.key === 'Backspace') audio.typeKey(); });
    $('#os-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim().toLowerCase();
      if (v === PC_PASSWORD) {
        state.flags.pcLogin = true;
        audio.keySuccess();
        if (this.wrong === 0) this.game.progress.unlock('pass1');
        this.game.story.refresh();
        this.game.autosave();
        this.game.updatePCScreen();
        this.root.innerHTML = '<div class="os-login"><div class="os-logo">Willkommen<span>.</span></div></div>';
        setTimeout(() => this.renderDesktop(), 900);
      } else {
        this.wrong++;
        audio.keyError();
        $('#os-msg').textContent = 'Falsches Passwort.';
        input.value = '';
        if (this.wrong >= 2 || state.flags.stickySeen) $('#os-hint').textContent = 'Passworthinweis: „mein bester Freund“';
      }
    });
  }

  renderDesktop() {
    this.root.innerHTML = `
      <div class="os-desktop">
        <div class="os-icons">
          <button class="os-icon exe" data-open="restore"><span class="glyph">₿</span>wallet_restore.exe</button>
          <button class="os-icon" data-open="diary"><span class="glyph">📄</span>tagebuch.txt</button>
          <button class="os-icon" data-open="log"><span class="glyph">📄</span>mining_log.txt</button>
          <button class="os-icon" data-open="trash"><span class="glyph">🗑</span>Papierkorb</button>
        </div>
        <div class="os-taskbar"><span class="os-start">◆ Start</span><span id="os-clock">23:58</span></div>
        <div id="os-win"></div>
      </div>`;
    this.root.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => this.openApp(b.dataset.open)));
  }

  window(title, html) {
    const w = $('#os-win');
    w.innerHTML = `<div class="os-window"><div class="os-titlebar"><span></span><button aria-label="Schließen">✕</button></div><div class="os-content"></div></div>`;
    w.querySelector('.os-titlebar span').textContent = title;
    w.querySelector('.os-titlebar button').addEventListener('click', () => { if (!this._restoring) w.innerHTML = ''; });
    const c = w.querySelector('.os-content');
    if (html != null) c.innerHTML = html;
    return c;
  }

  openApp(app) {
    if (this._restoring) return;
    if (app === 'diary') {
      const c = this.window('tagebuch.txt – Editor', null);
      c.textContent = NOTES.pcDiary.body;
      if (!state.notes.includes('pcDiary')) { state.notes.push('pcDiary'); this.game.progress.checkNotes(); this.game.autosave(); }
    } else if (app === 'log') {
      const c = this.window('mining_log.txt – Editor', null);
      c.textContent = MINING_LOG;
    } else if (app === 'trash') {
      const c = this.window('Papierkorb', '');
      const b = document.createElement('button');
      b.className = 'os-file';
      b.innerHTML = '📄 <span>wort_12.txt</span> <span style="color:#6f8796;margin-left:auto">gelöscht am 02.09.</span>';
      b.addEventListener('click', () => {
        const cc = this.window('wort_12.txt – Editor', null);
        cc.textContent = `Nummer 12. Das letzte.\nWer bis hierher gekommen ist, kennt mich gut genug.\n\n12: ${WORDS[11]}\n\n(Gelöscht ist nicht weg. Merk dir das.)`;
        if (!state.words[11]) setTimeout(() => this.game.story.giveWord(12), 500);
      });
      c.appendChild(b);
    } else if (app === 'restore') {
      this.openRestore();
    }
  }

  openRestore() {
    const c = this.window('wallet_restore.exe', '');
    c.classList.add('restore');
    if (!state.items.hw) {
      c.innerHTML = `<h3>Kein Gerät erkannt</h3><p>Bitte schließe die Hardware-Wallet an, um den Seed wiederherzustellen.</p><p>Status: <span style="color:#e55">getrennt</span></p>`;
      audio.keyError();
      if (!state.flags.hwHint) { state.flags.hwHint = true; this.game.ui.subtitle('Ich brauche die Hardware-Wallet. Elias hat sie bestimmt weggesperrt.', 4.5); }
      return;
    }
    const slots = Array(12).fill(null);
    let active = 0;
    const found = WORDS.map((w, i) => ({ w, i })).filter((x) => state.words[x.i]);
    const chips = found.map((x) => x.w).sort();
    c.innerHTML = `
      <h3>Seed wiederherstellen</h3>
      <p>Gerät verbunden ✓ — Wähle die zwölf Wörter in der richtigen Reihenfolge. Klicke auf ein Feld, um es zu leeren.</p>
      <div class="restore-slots" id="r-slots"></div>
      <div class="chips" id="r-chips"></div>
      <div class="restore-actions">
        <button class="os-btn" id="r-go" disabled>Wiederherstellen</button>
        <button class="os-btn ghost" id="r-auto">Aus Notizbuch übernehmen</button>
        <span class="restore-msg" id="r-msg"></span>
      </div>`;
    const draw = () => {
      const sEl = $('#r-slots'); sEl.innerHTML = '';
      slots.forEach((w, i) => {
        const d = document.createElement('div');
        d.className = 'rslot' + (w ? ' filled' : '') + (i === active ? ' active' : '');
        d.innerHTML = `<span class="rn">${i + 1}.</span><span></span>`;
        d.lastChild.textContent = w || '';
        d.addEventListener('click', () => { if (slots[i]) slots[i] = null; active = i; audio.typeKey(); draw(); });
        sEl.appendChild(d);
      });
      const cEl = $('#r-chips'); cEl.innerHTML = '';
      chips.forEach((w) => {
        const b = document.createElement('button');
        b.className = 'chip' + (slots.includes(w) ? ' used' : '');
        b.textContent = w;
        b.addEventListener('click', () => {
          slots[active] = w; audio.typeKey();
          const next = slots.findIndex((s) => !s);
          active = next === -1 ? active : next;
          draw();
        });
        cEl.appendChild(b);
      });
      $('#r-go').disabled = slots.some((s) => !s);
      const missing = 12 - wordsFound();
      $('#r-msg').textContent = missing > 0 ? `Es fehlen noch ${missing} Wörter.` : '';
    };
    draw();
    $('#r-auto').addEventListener('click', () => {
      WORDS.forEach((w, i) => { slots[i] = state.words[i] ? w : null; });
      const next = slots.findIndex((s) => !s); active = next === -1 ? 11 : next;
      audio.typeKey(); draw();
    });
    $('#r-go').addEventListener('click', () => {
      const ok = slots.every((w, i) => w === WORDS[i]);
      if (!ok) {
        audio.keyError();
        $('#r-msg').textContent = 'Prüfsumme ungültig – die Reihenfolge stimmt nicht.';
        const els = document.querySelectorAll('.rslot');
        slots.forEach((w, i) => { if (w !== WORDS[i]) els[i].classList.add('wrong'); });
        return;
      }
      this.runRestore(c);
    });
  }

  runRestore(c) {
    this._restoring = true;
    audio.keySuccess();
    audio.setMusic('finale');
    this.game.updatePCScreen('restore');
    c.innerHTML = `<h3>Synchronisiere mit der Blockchain …</h3><p>Seed gültig ✓ · Schlüssel werden abgeleitet</p>
      <div class="progress"><div id="r-bar"></div></div><div class="sync-log" id="r-log"></div>`;
    const log = $('#r-log'), bar = $('#r-bar');
    const lines = ['m/44\'/0\'/0\'/0/0 → 1Brandn…kX9', 'Lade Block-Header 0 – 120.000', 'Durchsuche Coinbase-Ausgaben 2010–2011', 'Gefunden: Block 50213 · 50 BTC', 'Gefunden: Block 57043 · 50 BTC', 'Gefunden: Block 66871 · 50 BTC', 'Gefunden: Block 88412 · 50 BTC', '… 46 weitere Blöcke', 'UTXO-Set verifiziert', 'Wallet wiederhergestellt.'];
    let p = 0, li = 0;
    const iv = setInterval(() => {
      p = Math.min(100, p + 1.6 + Math.random() * 2.2);
      bar.style.width = `${p}%`;
      if (p > (li + 1) * 9.5 && li < lines.length) { const d = document.createElement('div'); d.textContent = '› ' + lines[li++]; log.appendChild(d); log.scrollTop = 1e6; audio.typeKey(); }
      if (p >= 100) {
        clearInterval(iv);
        while (li < lines.length) { const d = document.createElement('div'); d.textContent = '› ' + lines[li++]; log.appendChild(d); }
        setTimeout(() => this.showBalance(c), 700);
      }
    }, 90);
  }

  showBalance(c) {
    audio.heartbeatChord();
    c.innerHTML = `<div class="balance"><div class="lbl">Verfügbares Guthaben</div><div class="amt" id="r-amt">0,00000000 BTC</div>
      <p style="margin-top:1.6rem">Elias hat dir alles hinterlassen.</p>
      <button class="os-btn" id="r-end" style="margin-top:1rem;opacity:0">Computer ausschalten</button></div>`;
    const amt = $('#r-amt');
    const target = 2500;
    const t0 = performance.now();
    const tick = () => {
      const t = Math.min(1, (performance.now() - t0) / 4200);
      const e = 1 - Math.pow(1 - t, 4);
      amt.textContent = `${(target * e).toLocaleString('de-DE', { minimumFractionDigits: 8, maximumFractionDigits: 8 })} BTC`;
      if (t < 1) requestAnimationFrame(tick);
      else { const b = $('#r-end'); b.style.transition = 'opacity 1s'; b.style.opacity = 1; b.focus(); }
    };
    tick();
    $('#r-end').addEventListener('click', () => {
      this._restoring = false;
      state.flags.restored = true;
      this.game.ui.closeAll();
      this.game.onRestored();
    });
  }
}

// Bildschirminhalt des 3D-Monitors
export function drawScreen(canvas, mode) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  if (mode === 'off') { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); return; }
  if (mode === 'login') {
    const g = ctx.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h / 2, w * 0.7);
    g.addColorStop(0, '#1d4f7a'); g.addColorStop(1, '#0a1a2b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px Arial'; ctx.textAlign = 'center';
    ctx.fillText('Elias', w / 2 - 22, 70); ctx.fillStyle = '#f7931a'; ctx.fillText('OS', w / 2 + 34, 70);
    ctx.fillStyle = '#c08a4c'; ctx.beginPath(); ctx.arc(w / 2, 120, 24, 0, 7); ctx.fill();
    ctx.fillStyle = '#eee'; ctx.fillRect(w / 2 - 70, 160, 140, 22);
    ctx.fillStyle = '#999'; ctx.font = '13px monospace'; ctx.fillText('Passwort', w / 2, 176);
  } else {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#0f3b2e'); g.addColorStop(1, '#081521');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(247,147,26,0.12)'; ctx.font = 'bold 120px Arial'; ctx.textAlign = 'center'; ctx.fillText('₿', w * 0.72, h * 0.75);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i === 0 ? '#f7931a' : 'rgba(255,255,255,0.25)'; ctx.fillRect(18, 16 + i * 46, 30, 30); }
    ctx.fillStyle = '#05090d'; ctx.fillRect(0, h - 20, w, 20);
    if (mode === 'restore') {
      ctx.fillStyle = '#0e151c'; ctx.fillRect(70, 40, 220, 150);
      ctx.fillStyle = '#f7931a'; ctx.font = 'bold 22px monospace'; ctx.fillText('2.500 BTC', 180, 125);
    }
  }
  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1);
}
