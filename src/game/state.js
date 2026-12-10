// Spielstand, Einstellungen, Speichern/Laden
export const WORDS = ['winter', 'candle', 'orbit', 'silent', 'forest', 'lemon', 'rocket', 'velvet', 'anchor', 'mirror', 'tunnel', 'echo'];
export const PC_PASSWORD = 'byte';
export const SAFE_CODE = '0301';

const SAVE_KEY = 'zwoelfwoerter.save.v1';
const SETTINGS_KEY = 'zwoelfwoerter.settings.v1';

export function newState() {
  return {
    version: 1,
    flags: {},
    words: Array(12).fill(false),
    items: {},
    notes: [],
    hints: {},          // Hinweis-Schlüssel → aufgedeckte Stufe
    hintCount: 0,
    memories: [],       // gefundene Polaroids
    stats: { safeTries: 0, passTries: 0 },
    player: null,
    time: 0,
    savedAt: null,
  };
}

export const state = newState();

// Objekt-Identität bleibt erhalten (andere Module halten Referenzen auf flags/items/words)
function assignState(src) {
  const clear = (o) => { for (const k of Object.keys(o)) delete o[k]; };
  clear(state.flags); Object.assign(state.flags, src.flags || {});
  clear(state.items); Object.assign(state.items, src.items || {});
  state.words.length = 0;
  const w = Array.isArray(src.words) && src.words.length === 12 ? src.words : Array(12).fill(false);
  w.forEach((v) => state.words.push(!!v));
  state.notes.length = 0;
  (Array.isArray(src.notes) ? src.notes : []).forEach((n) => state.notes.push(n));
  clear(state.hints); Object.assign(state.hints, src.hints || {});
  state.hintCount = src.hintCount || 0;
  state.memories.length = 0;
  (Array.isArray(src.memories) ? src.memories : []).forEach((m) => state.memories.push(m));
  clear(state.stats); Object.assign(state.stats, { safeTries: 0, passTries: 0 }, src.stats || {});
  state.player = src.player || null;
  state.time = src.time || 0;
  state.savedAt = src.savedAt || null;
  state.version = 1;
}

export function resetState() { assignState(newState()); }

export function wordsFound() { return state.words.filter(Boolean).length; }

function safeStorage(fn, fallback = null) {
  try { return fn(); } catch (e) { return fallback; }
}

export function saveGame(player) {
  if (player) state.player = { x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw, pitch: player.pitch, flash: player.flashOn };
  state.savedAt = Date.now();
  return safeStorage(() => { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; }, false);
}

export function hasSave() {
  return !!safeStorage(() => localStorage.getItem(SAVE_KEY));
}

export function loadGame() {
  const raw = safeStorage(() => localStorage.getItem(SAVE_KEY));
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return false;
    assignState(data);
    return true;
  } catch (e) { return false; }
}

export function deleteSave() { safeStorage(() => localStorage.removeItem(SAVE_KEY)); }

export const defaultSettings = {
  quality: 'high',
  master: 0.8, music: 0.55, sfx: 0.9,
  sensitivity: 1.0, invertY: false, fov: 72,
  headBob: true, markers: true, showFps: false, subtitles: true,
  autoHints: true, touchSensitivity: 1.0, dynamicRes: true,
};
export const settings = { ...defaultSettings };

export function loadSettings() {
  const raw = safeStorage(() => localStorage.getItem(SETTINGS_KEY));
  if (raw) { try { Object.assign(settings, JSON.parse(raw)); } catch (e) { /* ignoriert */ } }
  return settings;
}
// ---------- Erfolge (spielstandübergreifend) ----------
const ACH_KEY = 'zwoelfwoerter.achievements.v1';
export const achievements = {};
export function loadAchievements() {
  const raw = safeStorage(() => localStorage.getItem(ACH_KEY));
  if (raw) { try { Object.assign(achievements, JSON.parse(raw)); } catch (e) { /* ignoriert */ } }
  return achievements;
}
export function saveAchievements() { safeStorage(() => localStorage.setItem(ACH_KEY, JSON.stringify(achievements))); }

export function saveSettings() { safeStorage(() => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))); }
