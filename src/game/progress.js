import { state, settings, achievements, saveAchievements, wordsFound } from './state.js';
import { ACHIEVEMENTS, OBJECTIVE_HINTS, WORD_HINTS, NOTES, MEMORIES } from './content.js';
import { audio } from '../core/audio.js';

// Erfolge, gestufte Hinweise und automatische Denkanstöße
export class Progress {
  constructor(game) {
    this.game = game;
    this.idle = 0;          // Sekunden ohne Fortschritt
    this.lastKey = null;
    this.nudges = 0;
  }

  // ---------- Erfolge ----------
  unlock(id) {
    if (achievements[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    achievements[id] = Date.now();
    saveAchievements();
    audio.stinger && audio.stinger('achievement');
    this.game.ui.achievement(def);
    return true;
  }
  unlockedCount() { return ACHIEVEMENTS.filter((a) => achievements[a.id]).length; }

  checkNotes() {
    const all = Object.keys(NOTES);
    if (all.every((id) => state.notes.includes(id))) this.unlock('notes');
  }
  checkMemories() {
    if (MEMORIES.every((m) => state.memories.includes(m.id))) this.unlock('memories');
  }

  // ---------- Hinweise ----------
  // Liefert die Dinge, zu denen es gerade Hinweise gibt
  targets() {
    const o = this.game.story.objective();
    if (!o.collect) {
      const tiers = OBJECTIVE_HINTS[o.key];
      return tiers ? [{ key: 'obj:' + o.key, label: o.text, tiers }] : [];
    }
    const list = [];
    if (!state.items.hw) list.push({ key: 'hw', label: 'Hardware-Wallet', tiers: WORD_HINTS[10] });
    state.words.forEach((f, i) => {
      if (f) return;
      if (i === 11 && !state.flags.pcLogin) return;
      if (i === 10 && !state.items.hw) return; // gleicher Ort wie die Wallet
      list.push({ key: 'word:' + i, label: `Wort ${i + 1}`, tiers: WORD_HINTS[i] });
    });
    return list;
  }
  level(key) { return state.hints[key] || 0; }
  reveal(key) {
    const t = this.targets().find((x) => x.key === key);
    if (!t) return null;
    const lv = Math.min(t.tiers.length, this.level(key) + 1);
    if (lv > this.level(key)) { state.hints[key] = lv; state.hintCount++; }
    this.idle = 0;
    return t.tiers[lv - 1];
  }

  // Fortschritt (neues Ziel oder Wort) setzt den Leerlauf-Zähler zurück
  progressed() { this.idle = 0; this.nudges = 0; }

  update(dt, playing) {
    if (!playing || !settings.autoHints) return;
    const o = this.game.story.objective();
    const key = o.key + ':' + wordsFound() + ':' + (state.items.hw ? 1 : 0);
    if (key !== this.lastKey) { this.lastKey = key; this.progressed(); }
    this.idle += dt;
    // Nach einigen Minuten ohne Fortschritt ein sanfter Gedanke (Stufe 1, zählt nicht als Hinweis)
    const limit = 240 + this.nudges * 180;
    if (this.idle > limit && this.nudges < 3) {
      const t = this.targets()[0];
      if (t) this.game.ui.subtitle('Hm … ' + t.tiers[0], 6);
      this.nudges++;
    }
  }
}
