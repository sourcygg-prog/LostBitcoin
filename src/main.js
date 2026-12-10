import * as THREE from 'three';
import { Renderer } from './core/renderer.js';
import { Input } from './core/input.js';
import { TouchControls, isTouchDevice } from './core/touch.js';
import { audio } from './core/audio.js';
import { tweens } from './core/tween.js';
import { wait, damp, mulberry32 } from './core/utils.js';
import { drawTexture } from './core/textures.js';
import { World, buildWall } from './world/world.js';
import { buildTerrain, buildSky, buildForest, buildSnowfall } from './world/terrain.js';
import { buildCabin } from './world/cabin.js';
import { buildOutdoor } from './world/outdoor.js';
import { materials } from './world/materials.js';
import { updateSparkles } from './world/props.js';
import { buildExtras } from './world/extras.js';
import { Atmosphere } from './world/atmosphere.js';
import { START, CABIN, SHED } from './world/layout.js';
import { Player } from './game/player.js';
import { Interaction } from './game/interaction.js';
import { setupStory } from './game/story.js';
import { Inspector } from './game/inspect.js';
import { Progress } from './game/progress.js';
import { state, settings, loadSettings, saveSettings, saveGame, loadGame, hasSave, deleteSave, resetState, wordsFound, loadAchievements, achievements } from './game/state.js';
import { INTRO_LINES, TIPS, ACHIEVEMENTS, MEMORIES } from './game/content.js';
import { UI } from './ui/ui.js';
import { PC, drawScreen } from './ui/pc.js';
import { formatTime } from './core/utils.js';

const $ = (s) => document.querySelector(s);
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const params = new URLSearchParams(location.search);

class Game {
  constructor() {
    this.mode = 'loading';
    this.clock = new THREE.Clock();
    this.time = 0;
    this.isTouch = isTouchDevice() || params.has('touch');
    this.noLock = params.has('nolock') || this.isTouch;
    this.fpsAcc = 0; this.fpsFrames = 0;
  }

  async boot() {
    const ui = (this.ui = new UI());
    loadSettings();
    loadAchievements();
    if (this.isTouch) {
      let stored = null;
      try { stored = localStorage.getItem('zwoelfwoerter.settings.v1'); } catch (e) { /* ignoriert */ }
      if (!stored) settings.quality = 'medium';
    }
    ui.setTip(TIPS[Math.floor(Math.random() * TIPS.length)]);
    if (!this._webglOK()) { ui.show('#unsupported'); ui.hide('#loading'); return; }

    const R = (this.renderer = new Renderer($('#app')));
    R.setQuality(settings.quality);
    const scene = (this.scene = new THREE.Scene());
    const camera = (this.camera = new THREE.PerspectiveCamera(settings.fov, innerWidth / innerHeight, 0.05, 700));
    camera.rotation.order = 'YXZ';
    const fogColor = new THREE.Color(0x141c2b);
    scene.fog = new THREE.FogExp2(fogColor, 0.024);
    scene.background = fogColor;

    const step = async (p, label, fn) => { ui.setLoading(p, label); await nextFrame(); await fn(); };

    await step(0.04, 'Lade Schriften …', async () => {
      try { await Promise.race([document.fonts.ready, wait(2500)]); await Promise.race([document.fonts.load('700 40px Caveat'), wait(1500)]); } catch (e) { /* Fallback-Schrift */ }
    });
    const world = (this.world = new World(scene));
    world.helpers = { buildWall };
    await step(0.12, 'Erzeuge Materialien …', () => materials());
    await step(0.25, 'Forme das Gelände …', () => buildTerrain(world, scene));
    await step(0.34, 'Himmel & Licht …', () => this._lights());
    await step(0.45, 'Pflanze den Wald …', () => buildForest(world, scene, R.quality.trees));
    await step(0.6, 'Baue die Hütte …', () => buildCabin(world, scene));
    await step(0.72, 'Schuppen, See & Straße …', () => buildOutdoor(world, scene));
    await step(0.76, 'Erinnerungen …', () => buildExtras(world, scene));
    await step(0.8, 'Schneefall …', () => {
      this.snow = buildSnowfall(scene, 8000, [[CABIN.minX - 0.4, CABIN.maxX + 0.4, CABIN.minZ - 0.9, 7.6], [SHED.minX - 0.1, SHED.maxX + 0.1, SHED.minZ - 0.1, SHED.maxZ + 0.1]]);
      this._smoke();
      this.atmo = new Atmosphere(this);
    });
    await step(0.86, 'Spiellogik …', () => this._setupGame());
    await step(0.88, 'Optimiere die Szene …', () => {
      const keep = Object.values(materials());
      for (const n of ['cabin', 'outdoor']) { const r = scene.getObjectByName(n); if (r) world.mergeStatic(r, keep); }
    });
    await step(0.9, 'Kompiliere Shader …', async () => {
      R.setup(scene, camera);
      R.applyShadowTiers();
      this.applySettings();
      this._menuCamera(0);
      try { if (R.renderer.compileAsync) await Promise.race([R.renderer.compileAsync(scene, camera), wait(8000)]); } catch (e) { /* weiter */ }
      R.render(0.016);
    });
    ui.setLoading(1, 'Bereit');
    this._loop();
    ui.loadingDone(() => this.enterMenu());
  }

  _webglOK() {
    try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
  }

  _lights() {
    const scene = this.scene;
    this.sky = buildSky(scene, scene.fog.color);
    const hemi = (this.hemi = new THREE.HemisphereLight(0x3a4d72, 0x10131a, 1.1));
    scene.add(hemi);
    const moon = (this.moon = new THREE.DirectionalLight(0xa9bcff, 1.25));
    const md = this.sky.material.uniforms.uMoonDir.value;
    this.moonDir = md.clone();
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    const sc = moon.shadow.camera;
    sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 160;
    moon.shadow.bias = -0.0006;
    moon.shadow.normalBias = 0.04;
    scene.add(moon); scene.add(moon.target);
  }

  _smoke() {
    const tex = drawTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(200,200,210,0.55)'); g.addColorStop(1, 'rgba(200,200,210,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
    });
    this.smoke = [];
    this.smokeOn = false;
    const rnd = mulberry32(5);
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, color: 0x9aa3b5 }));
      sp.userData.t = rnd() * 6;
      sp.raycast = () => {};
      this.scene.add(sp);
      this.smoke.push(sp);
    }
  }
  setSmoke(on) { this.smokeOn = on; }
  _updateSmoke(dt) {
    for (const sp of this.smoke) {
      sp.userData.t += dt;
      const life = 6, t = sp.userData.t % life, k = t / life;
      sp.position.set(-6.45 + k * 3.2 + Math.sin(t + sp.userData.t * 0.1) * 0.2, 6.6 + k * 5, 2.5 + k * 1.2);
      sp.scale.setScalar(0.6 + k * 3.2);
      const target = this.smokeOn ? Math.sin(k * Math.PI) * 0.34 : 0;
      sp.material.opacity = damp(sp.material.opacity, target, 2, dt);
      sp.visible = sp.material.opacity > 0.01;
    }
  }

  _setupGame() {
    const { world, camera, ui } = this;
    const input = (this.input = new Input(this.renderer ? this.renderer.renderer.domElement : document.body));
    const player = (this.player = new Player(camera, world, input, settings));
    player.addToScene(this.scene);
    player.onBoundary = () => ui.subtitle('Der Sturm wird hier draußen zu stark. Ich sollte bei der Hütte bleiben.', 4);
    this.interaction = new Interaction(camera, world, input);
    this.interaction.onChange = (def, prompt) => { ui.setPrompt(prompt); if (this.touch) this.touch.setPrompt(!!prompt); };
    player.onStep = () => this.atmo && this.atmo.step();
    this.interaction.onUse = () => { this._shadowBurst = 1.8; };
    this.progress = new Progress(this);
    this.inspector = new Inspector(this);
    ui.progress = this.progress;
    ui.onMemory = (m) => { ui.closeTop(); this.story.showMemory(m, false); };
    this.story = setupStory(this);
    this.pc = new PC(this);
    ui.openPC = () => this.openPC();
    ui.onPush = () => { if (this.mode === 'play') this.input.unlock(); };
    this.updatePCScreen();

    input.onLockChange = (locked) => {
      if (this.mode !== 'play') return;
      if (locked) { ui.hide('#clicklock'); return; }
      if (!ui.hasModal) this.openPause();
    };
    $('#clicklock').addEventListener('click', () => { ui.hide('#clicklock'); this.lock(); });
    // Kein Pointer-Lock möglich (z. B. iPad): auf Touch-Steuerung umschalten statt endlos „Klicken“ anzuzeigen
    input.onLockError = () => { if (navigator.maxTouchPoints > 0 && !this.touch) { this.enableTouch(); ui.hide('#clicklock'); } };
    if (this.isTouch) this.enableTouch();

    // Globale Tasten (nach Input registriert, damit hier „verbrauchte“ Tasten gelöscht werden können)
    window.addEventListener('keydown', (e) => this._onKey(e));
    // Menü
    $('#menu-list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this._menuAction(b.dataset.action); });
    $('#pause-list').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) this._pauseAction(b.dataset.action); });
    ui.onSettingsChange = () => this.applySettings();
    $('#journal .close-x').addEventListener('click', () => {});
    this._setupDevice();
  }

  // ---------- Tablet & Browser ----------
  _setupDevice() {
    const ui = this.ui;
    // App im Hintergrund (Home-Taste, App-Wechsel): sofort pausieren und speichern
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) { this.clock.getDelta(); return; }
      if (this.mode === 'play') { saveGame(this.player); if (!ui.hasModal) this.openPause(); }
    });
    window.addEventListener('pagehide', () => { if (this.mode === 'play') saveGame(this.player); });
    // iPadOS verwirft bei Speichermangel gelegentlich den WebGL-Kontext
    const canvas = this.renderer.renderer.domElement;
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (this.mode === 'play') saveGame(this.player);
      ui.show('#ctxlost');
    });
    canvas.addEventListener('webglcontextrestored', () => location.reload());
    $('#ctx-reload').addEventListener('click', () => location.reload());
    // Vollbild (iPad-Safari unterstützt es für Elemente, iPhone nicht)
    const de = document.documentElement;
    const canFs = !!(de.requestFullscreen || de.webkitRequestFullscreen) && !window.navigator.standalone;
    if (canFs) document.body.classList.add('can-fs');
    $('#fs-btn').addEventListener('click', () => this.toggleFullscreen());
    // Hochformat-Hinweis auf Touch-Geräten
    this._rotateIgnored = false;
    $('#rotate-ignore').addEventListener('click', () => { this._rotateIgnored = true; this._checkOrientation(); });
    const check = () => this._checkOrientation();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', () => setTimeout(check, 250));
    check();
  }
  toggleFullscreen() {
    const d = document, de = d.documentElement;
    const fsEl = d.fullscreenElement || d.webkitFullscreenElement;
    try {
      if (fsEl) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
      else (de.requestFullscreen || de.webkitRequestFullscreen).call(de, { navigationUI: 'hide' });
    } catch (e) { /* nicht unterstützt */ }
  }
  _checkOrientation() {
    const portrait = innerHeight > innerWidth * 1.05;
    const show = this.isTouch && portrait && !this._rotateIgnored;
    $('#rotate').classList.toggle('visible', show);
    document.body.classList.toggle('portrait', portrait);
  }

  _onKey(e) {
    const ui = this.ui;
    if (this.mode === 'intro' && (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter')) { this._skipIntro = true; return; }
    if (this.mode === 'menu' && e.code === 'Escape') { ui.closeTop(); return; }
    if (this.mode !== 'play') return;
    const top = ui.topId();
    if (e.code === 'Escape') {
      if (top === '#pc' && this.pc._restoring) return;
      if (top) { ui.closeTop(); this._afterModal(); }
      else this.openPause();
      return;
    }
    if ((top === '#note' || top === '#inspect') && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) {
      e.preventDefault(); ui.closeTop(); this.input.pressed.clear(); this._afterModal(); return;
    }
    if ((e.code === 'Tab' || e.code === 'KeyJ') && (top === '#journal' || !top)) {
      e.preventDefault();
      if (top === '#journal') { ui.closeTop(); this._afterModal(); }
      else { this.input.unlock(); ui.openJournal(this.story); }
    }
  }

  _afterModal() {
    if (this.mode !== 'play' || this.ui.hasModal) return;
    this.input.pressed.clear();
    this.lock();
  }

  enableTouch() {
    this.isTouch = true;
    this.noLock = true;
    if (!this.touch) this.touch = new TouchControls(this.input, () => { if (this.mode === 'intro') this._skipIntro = true; });
  }

  lock() {
    if (this.noLock) return;
    this.input.lock();
    setTimeout(() => {
      if (this.mode === 'play' && !this.input.locked && !this.ui.hasModal) this.ui.show('#clicklock');
    }, 350);
  }

  applySettings() {
    audio.setVolumes({ master: settings.master, music: settings.music, sfx: settings.sfx });
    const q = this.renderer.quality;
    const key = settings.quality;
    if (!this._appliedQuality || this._appliedQuality !== key) {
      this._appliedQuality = key;
      this.renderer.setQuality(key);
      const Q = this.renderer.quality;
      if (this.moon) this.moon.shadow.mapSize.set(Q.shadowSize, Q.shadowSize);
      if (this.snow) this.snow.geometry.setDrawRange(0, Q.snow);
    }
    this.ui.setFps(settings.showFps ? '…' : null);
  }

  // ---------- Bildschirm des PCs ----------
  updatePCScreen(mode) {
    const pc = this.world.refs.pc;
    const F = state.flags;
    const m = !F.power ? 'off' : !F.pcLogin ? 'login' : mode || (F.restored ? 'restore' : 'desktop');
    drawScreen(pc.canvas, m);
    pc.tex.needsUpdate = true;
    pc.mat.emissiveIntensity = F.power ? 1.1 : 0;
  }
  openPC() {
    this.input.unlock();
    this.ui.setPrompt(null);
    this.pc.open();
  }

  autosave() {
    if (this.mode !== 'play' && this.mode !== 'intro') return;
    saveGame(this.player);
    this.ui.saving();
  }

  flash(v) {
    const g = this.renderer.grade.uniforms.uFlash;
    g.value = v;
    tweens.to(g, { value: 0 }, 0.8);
  }

  // ---------- Menü ----------
  enterMenu() {
    audio.init();
    this.applySettings();
    audio.startWind();
    audio.setMusic('menu');
    this.mode = 'menu';
    this.ui.hide('#loading');
    this.ui.show('#menu');
    this.story.menuPreview(true);
    this.ui.setAchievementSub();
    const can = hasSave();
    const cb = $('#btn-continue');
    cb.disabled = !can;
    if (can) {
      try {
        const d = JSON.parse(localStorage.getItem('zwoelfwoerter.save.v1'));
        $('#continue-sub').textContent = `${d.words.filter(Boolean).length}/12 Wörter · ${formatTime(d.time || 0)} Spielzeit`;
      } catch (e) { $('#continue-sub').textContent = ''; }
    }
    setTimeout(() => (can ? cb : $('#menu-list button[data-action="new"]')).focus(), 1200);
  }

  async _menuAction(a) {
    const ui = this.ui;
    if (a === 'continue') { if (loadGame()) this.startGame(true); }
    else if (a === 'new') {
      if (hasSave() && !(await ui.confirm('Neues Spiel?', 'Dein bisheriger Spielstand wird überschrieben.'))) return;
      deleteSave(); resetState(); this.startGame(false);
    } else if (a === 'settings') ui.openSettings();
    else if (a === 'achievements') ui.openAchievements();
    else if (a === 'controls') ui.push('#controls');
    else if (a === 'credits') ui.push('#credits');
  }

  async startGame(fromSave) {
    const ui = this.ui;
    this.mode = 'transition';
    await ui.fade(true, 900);
    ui.closeAll();
    ui.hide('#menu');
    this.story.menuPreview(false);
    this.story.resetObjective();
    const p = this.player;
    if (fromSave && state.player) {
      p.teleport(state.player.x, state.player.y, state.player.z, state.player.yaw, state.player.pitch);
      p.setFlashlight(!!state.player.flash, true);
    } else {
      p.teleport(START.x, this.world.floorAt(START.x, START.z).y, START.z, START.yaw, -0.04);
      p.setFlashlight(false, true);
    }
    this.story.applyState();
    p.update(0.016, false);
    this.updatePCScreen();
    audio.setMusic('none');

    if (!fromSave) {
      this.mode = 'intro';
      await this._intro();
    }
    this.mode = 'play';
    $('#fs-btn').classList.remove('menu-only');
    ui.showHUD(true);
    audio.setMusic(state.flags.power ? 'explore2' : 'explore');
    this.story.refresh(true);
    ui.fade(false, fromSave ? 1200 : 2600);
    if (!fromSave) {
      audio.carDoor();
      setTimeout(() => ui.subtitle('Da oben ist die Hütte. Elias hat gesagt, der Briefkasten steht an der Einfahrt.', 5), 1800);
      const tut = this.isTouch
        ? [['Links ziehen', 'Bewegen'], ['Rechts wischen', 'Umsehen'], ['E', 'Interagieren (halten)'], ['◐', 'Taschenlampe'], ['☰', 'Notizbuch']]
        : [['W A S D', 'Bewegen'], ['Maus', 'Umsehen'], ['E', 'Interagieren'], ['F', 'Taschenlampe'], ['Tab', 'Notizbuch']];
      setTimeout(() => ui.tutorial(tut), 2500);
      saveGame(p);
    } else ui.subtitle('Weiter geht’s.', 2.5);
    this.lock();
  }

  async _intro() {
    const ui = this.ui;
    this._skipIntro = false;
    ui.show('#intro');
    ui.fade(false, 10);
    const box = $('#intro-lines');
    box.innerHTML = '';
    for (const l of INTRO_LINES) {
      if (this._skipIntro) break;
      const d = document.createElement('div');
      d.textContent = l.t;
      box.appendChild(d);
      const t0 = performance.now();
      while (performance.now() - t0 < l.d && !this._skipIntro) await wait(50);
    }
    Array.from(box.children).forEach((c) => c.classList.add('out'));
    await wait(this._skipIntro ? 300 : 1200);
    await ui.fade(true, 10);
    ui.hide('#intro');
  }

  // ---------- Pause ----------
  openPause() {
    if (this.mode !== 'play' || this.ui.hasModal) return;
    this.ui.setPauseMeta();
    this.ui.hide('#clicklock');
    this.input.unlock();
    audio.duck(true);
    this.ui.push('#pause', () => { audio.duck(false); this._afterModal(); });
    setTimeout(() => $('#pause-list button').focus(), 50);
  }

  async _pauseAction(a) {
    const ui = this.ui;
    if (a === 'resume') { ui.closeTop(); }
    else if (a === 'journal') ui.openJournal(this.story);
    else if (a === 'hint') { ui._journalTab = 'ziele'; ui.openJournal(this.story); setTimeout(() => { const h = document.querySelector('#journal-body .hint-row'); if (h) h.scrollIntoView({ block: 'center' }); }, 30); }
    else if (a === 'save') { saveGame(this.player); ui.saving(); ui.toast('Spiel gespeichert', 'save'); }
    else if (a === 'settings') ui.openSettings();
    else if (a === 'controls') ui.push('#controls');
    else if (a === 'quit') {
      if (!(await ui.confirm('Zum Hauptmenü?', 'Dein Fortschritt wird automatisch gespeichert.'))) return;
      saveGame(this.player);
      await ui.fade(true, 800);
      location.reload();
    }
  }

  // ---------- Finale ----------
  onRestored() {
    this.progress.unlock('finish');
    this.story.refresh();
    this.autosave();
    audio.setMusic('finale');
    const F = state.flags;
    setTimeout(() => this.ui.subtitle(F.messageHeard
      ? 'Es ist geschafft. „Geh raus vor die Hütte und schau nach oben“, hat er gesagt. Also gut, Elias.'
      : 'Es ist geschafft. Ich … brauche frische Luft. Raus vor die Hütte.', 6), 600);
    this._afterModal();
  }

  _checkFinale() {
    if (this._finale || !state.flags.restored || this.ui.hasModal) return;
    const p = this.player.pos;
    if (p.z > 8.6 && Math.abs(p.x) < 8 && p.z < 20 && !this.world.zoneAt(p.x, p.z)) this.startFinale();
  }

  async startFinale() {
    const ui = this.ui;
    this._finale = true;
    this.mode = 'finale';
    ui.closeAll(); ui.setPrompt(null);
    document.body.classList.add('cinematic');
    this.setSmoke(false);
    this.input.unlock();
    if (this.touch) this.touch.sync(false);
    // Filmische Kamerafahrt: ein paar Schritte zurück in den Vorgarten, dann der Blick nach oben
    const cam = this.camera;
    const z1 = 17.5, y1 = this.world.floorAt(0, z1).y + 1.7;
    this._finaleCam = {
      t: 0,
      p0: cam.position.clone(), p1: new THREE.Vector3(0.2, y1, z1),
      q0: cam.quaternion.clone(),
    };
    audio.setMusic('finale');
    audio.shimmer();
    tweens.to(this.sky.material.uniforms.uAurora, { value: 1 }, 14);
    tweens.to(this.hemi.color, { r: 0.2, g: 0.36, b: 0.36 }, 14);
    tweens.to(this.hemi, { intensity: 1.45 }, 14);
    const lines = [
      [2.0, 'Elias …', 3],
      [6.5, 'Nordlicht. Hier oben, über der Alm. Das hat er gemeint.', 5],
      [12.5, 'Jeden Winter hat er davon erzählt. Und ich war nie da, um es zu sehen.', 5.5],
      [19, 'Diesmal bin ich da. Danke, alter Freund.', 5],
    ];
    for (const [t, text, d] of lines) setTimeout(() => ui.subtitle(text, d), t * 1000);
    setTimeout(() => { audio.shimmer(); this.progress.unlock('aurora'); }, 7000);
    await wait(25500);
    if (state.hintCount === 0) this.progress.unlock('nohints');
    if (state.time < 25 * 60) this.progress.unlock('speed');
    await wait(1500);
    this.startEnding();
  }

  _updateFinale(dt) {
    const c = this._finaleCam;
    if (!c) return;
    c.t += dt;
    const cam = this.camera;
    const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    const k = sm(c.t / 7);
    cam.position.lerpVectors(c.p0, c.p1, k);
    cam.position.z += sm((c.t - 7) / 18) * 1.5;
    cam.position.y += Math.sin(c.t * 0.9) * 0.01;
    // Blickziel wandert von der Haustür in den Himmel über dem Dach
    const look = new THREE.Vector3(0, 2.2 + sm((c.t - 3) / 9) * 13, -8);
    const m = new THREE.Matrix4().lookAt(cam.position, look, new THREE.Vector3(0, 1, 0));
    const q1 = new THREE.Quaternion().setFromRotationMatrix(m);
    cam.quaternion.slerpQuaternions(c.q0, q1, sm(c.t / 3.5));
    cam.rotation.setFromQuaternion(cam.quaternion, 'YXZ');
    if (Math.abs(cam.fov - 62) > 0.05) { cam.fov += (62 - cam.fov) * Math.min(1, dt * 0.5); cam.updateProjectionMatrix(); }
    if (this.atmo) {
      this.atmo.cold = Math.max(0, this.atmo.cold - dt * 0.15);
      c.breath = (c.breath || 1.5) - dt;
      if (c.breath <= 0) { c.breath = 3.6; this.atmo._emitBreath(); }
    }
    // Schneefall klingt aus
    if (this.snow) {
      const n = Math.floor(this.renderer.quality.snow * Math.max(0.05, 1 - c.t / 12));
      this.snow.geometry.setDrawRange(0, n);
    }
  }

  // ---------- Ende ----------
  async startEnding() {
    const ui = this.ui;
    this.mode = 'ending';
    this.input.unlock();
    ui.showHUD(false);
    document.body.classList.remove('cinematic');
    ui.setPrompt(null);
    await ui.fade(true, 2500);
    ui.show('#ending');
    ui.fade(false, 10);
    const stage = $('#ending-stage');
    const time = state.time;
    deleteSave();
    const block = async (html, ms) => {
      stage.innerHTML = `<div class="end-block">${html}</div>`;
      await wait(ms);
      stage.firstChild.classList.add('out');
      await wait(1400);
    };
    await block('<div class="end-text">Elias hat dir 2.500 Bitcoin hinterlassen.</div>', 4200);
    await block('<div class="end-text">Am nächsten Morgen hörte es auf zu schneien.<br/>Du hast das Feuer brennen lassen und den Brief noch einmal gelesen.</div>', 6000);
    await block('<div class="end-text">Ein paar Wochen später kam in einem Kinderhospiz in Innsbruck eine Spende an.<br/>Ohne Absender. Nur mit einem Zettel:<br/><br/><span style="font-family:var(--hand);font-size:1.9em;color:var(--accent-2)">„Für Elias. Und für Byte.“</span></div>', 8000);
    const notes = state.notes.length;
    const achN = ACHIEVEMENTS.filter((a) => achievements[a.id]).length;
    stage.innerHTML = `<div class="end-block"><div class="end-title">ZWÖLF WÖRTER</div>
      <div class="end-stats"><div><div class="v">${formatTime(time)}</div><div class="l">Spielzeit</div></div>
      <div><div class="v">12 / 12</div><div class="l">Seed-Wörter</div></div>
      <div><div class="v">${notes} / 6</div><div class="l">Notizen gelesen</div></div>
      <div><div class="v">${state.memories.length} / ${MEMORIES.length}</div><div class="l">Erinnerungen</div></div>
      <div><div class="v">${state.hintCount}</div><div class="l">Hinweise</div></div>
      <div><div class="v">${achN} / ${ACHIEVEMENTS.length}</div><div class="l">Erfolge</div></div></div>
      <div class="end-text">Danke fürs Spielen.</div>
      <div style="margin-top:2.4rem"><button class="btn-primary" id="end-menu">Zum Hauptmenü</button></div></div>`;
    $('#end-menu').addEventListener('click', async () => { await ui.fade(true, 900); location.reload(); });
    setTimeout(() => $('#end-menu') && $('#end-menu').focus(), 500);
  }

  // ---------- Hauptschleife ----------
  _menuCamera(t) {
    const c = this.camera;
    const k = (Math.sin(t * 0.045) + 1) / 2;
    c.position.set(5.5 - k * 11, 2.4 + Math.sin(t * 0.07) * 0.3, 20 - Math.sin(k * Math.PI) * 3);
    c.lookAt(-k * 1.5 + 0.5, 2.6, 0);
    c.fov = 50;
    c.updateProjectionMatrix();
  }

  _loop() {
    const frame = () => {
      requestAnimationFrame(frame);
      const dt = Math.min(0.1, this.clock.getDelta());
      this.frame = (this.frame || 0) + 1;
      this.time += dt;
      try { this._update(dt); } catch (e) { console.error(e); this.input.endFrame(); }
    };
    requestAnimationFrame(frame);
  }

  _update(dt) {
    const { ui, player, world, camera } = this;
    tweens.update(dt);
    const playing = this.mode === 'play';
    const active = playing && !ui.hasModal && (this.input.locked || this.noLock);

    if (this.mode === 'menu' || this.mode === 'loading') this._menuCamera(this.time);
    else if (playing || this.mode === 'intro' || this.mode === 'transition' || this.mode === 'finale') {
      if (this.mode === 'finale') this._updateFinale(dt);
      else {
        player.update(dt, active);
        this.interaction.update(dt, active);
      }
      ui.setHold(this.interaction.progress || 0);
      if (playing) {
        if (!ui.hasModal) state.time += dt;
        this.story.update(player.pos);
        this.progress.update(dt, !ui.hasModal);
        this._checkFinale();
        const o = ui.objective;
        const mk = o && o.marker && settings.markers ? o.marker : null;
        ui.updateMarker(camera, mk, player.pos);
        let bearing = null;
        if (mk) bearing = ((Math.atan2(mk.x - player.pos.x, -(mk.z - player.pos.z)) * 180) / Math.PI + 360) % 360;
        ui.updateCompass(player.yaw, bearing);
      }
    }
    if (this.touch) this.touch.sync(playing && !ui.hasModal);
    world.update(dt, this.time);
    this.story.updateMachine(this.time);
    if (this.atmo) this.atmo.update(dt, this.time, playing && !ui.hasModal);
    this.inspector.update(dt);
    updateSparkles(this.time, camera.position);
    this._updateSmoke(dt);

    // Mond-Schatten: die Welt ist fast vollständig statisch, deshalb wird die Schattenkarte nur neu
    // gezeichnet, wenn sich die Kamera weit genug bewegt hat oder gerade etwas animiert wird.
    if (this.moon) {
      const c = camera.position;
      const ms = this.moon.shadow;
      ms.autoUpdate = false;
      const last = this._moonCenter || (this._moonCenter = new THREE.Vector3(1e9, 0, 0));
      const far = Math.hypot(c.x - last.x, c.z - last.z) > 4;
      if (far || this._shadowBurst > 0 || this.frame % 45 === 0) {
        const snap = 64 / 2048;
        const tx = Math.round(c.x / snap) * snap, tz = Math.round(c.z / snap) * snap;
        this.moon.target.position.set(tx, 0, tz);
        this.moon.position.set(tx + this.moonDir.x * 60, this.moonDir.y * 60, tz + this.moonDir.z * 60);
        this.moon.target.updateMatrixWorld();
        last.set(tx, 0, tz);
        ms.needsUpdate = true;
      }
    }
    // Schnee
    if (this.snow) {
      const u = this.snow.material.uniforms;
      u.uTime.value = this.time;
      u.uCam.value.copy(camera.position);
      u.uPixel.value = this.renderer.renderer.getPixelRatio() * (innerHeight / 1000);
    }
    this.sky.material.uniforms.uTime.value = this.time;
    this.sky.position.copy(camera.position);

    // Audio
    if (audio.ready) {
      const zone = playing || this.mode === 'transition' ? world.zoneAt(player.pos.x, player.pos.z) : null;
      this._indoor = damp(this._indoor || 0, zone ? 1 : 0, 3, dt);
      audio.setIndoor(this._indoor);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
      audio.setListener(camera.position, fwd, up);
      audio.update(dt);
    }
    // Generator vibriert
    if (state.flags.power && world.refs.generator) {
      const b = world.refs.generator.body;
      b.position.x = Math.sin(this.time * 90) * 0.003;
      b.position.y = Math.abs(Math.sin(this.time * 45)) * 0.003;
    }

    if (this.frame % 30 === 0 || this._shadowBurst > 0) this.renderer.refreshStaticShadows();
    if (this._shadowBurst > 0) this._shadowBurst -= dt;
    if (this.mode !== 'ending') {
      this.renderer.render(dt);
      this.inspector.render(this.renderer.renderer);
    }

    this._dynamicResolution(dt);
    if (settings.showFps) {
      this.fpsAcc += dt; this.fpsFrames++;
      if (this.fpsAcc > 0.5) { ui.setFps(Math.round(this.fpsFrames / this.fpsAcc)); this.fpsAcc = 0; this.fpsFrames = 0; }
    }
    this.input.endFrame();
  }
}

// Dynamische Auflösung: misst die Bildrate über kurze Fenster und passt die Renderauflösung in
// kleinen Schritten an (mit Hysterese, damit es nicht ständig hin- und herspringt).
Game.prototype._dynamicResolution = function (dt) {
  const R = this.renderer;
  if (!settings.dynamicRes || document.hidden || (this.mode !== 'play' && this.mode !== 'menu' && this.mode !== 'finale')) {
    if (!settings.dynamicRes && R.dynScale && R.dynScale !== 1) R.setDynamicScale(1);
    this._drAcc = 0; this._drN = 0;
    return;
  }
  this._drAcc = (this._drAcc || 0) + dt; this._drN = (this._drN || 0) + 1;
  this._drCool = Math.max(0, (this._drCool || 0) - dt);
  if (this._drAcc < 1.5) return;
  const fps = this._drN / this._drAcc;
  this._drAcc = 0; this._drN = 0;
  if (this._drCool > 0) return;
  const s = R.dynScale || 1;
  if (fps < 42 && s > 0.56) { R.setDynamicScale(s - 0.12); this._drCool = 2.5; }
  else if (fps > 57 && s < 1) { R.setDynamicScale(s + 0.06); this._drCool = 5; }
};

const game = new Game();
window.__game = game;
game.boot().catch((e) => {
  console.error(e);
  const s = document.querySelector('.loading-status');
  if (s) s.textContent = 'Fehler beim Laden: ' + e.message;
});
