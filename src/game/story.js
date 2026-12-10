import * as THREE from 'three';
import { tweens } from '../core/tween.js';
import { audio } from '../core/audio.js';
import { easeOutBack, easeOutCubic } from '../core/utils.js';
import { state, WORDS, wordsFound } from './state.js';
import { NOTES, ANSWERING_MACHINE, MEMORIES } from './content.js';
import { polaroidDisplay } from '../world/extras.js';
import { LAKE, DOGHOUSE, SHED, CABIN } from '../world/layout.js';
import { materials } from '../world/materials.js';

// Verknüpft Weltobjekte mit Spiellogik
export function setupStory(game) {
  const { world, ui } = game;
  const R = world.refs;
  const F = state.flags;
  const M = materials();
  const story = {};

  const say = (t, d) => ui.subtitle(t, d);
  const flag = (k, v = true) => { F[k] = v; };
  const def = (obj, d) => world.interactive(obj, d);

  function giveWord(n) {
    if (state.words[n - 1]) return;
    state.words[n - 1] = true;
    const card = R[`card${n}`];
    if (card) card.visible = false;
    audio.wordFound();
    ui.wordBanner(n, WORDS[n - 1]);
    ui.updateWordCounter(wordsFound());
    story.refresh();
    game.autosave();
    if (wordsFound() === 12) setTimeout(() => say('Das war das letzte Wort. Alle zwölf. Jetzt nur noch der Computer.', 5), 2600);
  }
  story.giveWord = giveWord;

  function giveItem(id, label) {
    state.items[id] = true;
    audio.pickup();
    ui.toast(label, 'item');
    story.refresh();
  }
  // Gegenstand in die Hand nehmen und von allen Seiten betrachten
  const inspect = (obj, opts) => game.inspector.open(obj, opts);

  function readNote(id, onClose) {
    audio.paper();
    if (!state.notes.includes(id)) state.notes.push(id);
    ui.showNote(NOTES[id], onClose);
    game.progress.checkNotes();
  }
  story.readNote = readNote;

  // ---------- Türen ----------
  function setDoor(door, open, instant = false) {
    door.open = open;
    door.collider.enabled = !open;
    tweens.to(door.pivot.rotation, { y: open ? door.openAngle : 0 }, instant ? 0 : open ? 1.0 : 0.7);
    if (!instant) open ? audio.doorOpen(door.pos) : audio.doorClose(door.pos);
  }
  function shake(obj) {
    const y0 = obj.rotation.y;
    tweens.to(obj.rotation, { y: y0 + 0.025 }, 0.06, { onDone: () => tweens.to(obj.rotation, { y: y0 - 0.02 }, 0.06, { onDone: () => tweens.to(obj.rotation, { y: y0 }, 0.08) }) });
  }

  def(R.frontDoor.leaf, {
    id: 'frontDoor',
    prompt: () => (R.frontDoor.open ? 'Tür schließen' : F.frontUnlocked || state.items.key ? (F.frontUnlocked ? 'Tür öffnen' : 'Tür aufschließen') : 'Tür öffnen'),
    use: () => {
      const d = R.frontDoor;
      if (!d.open && !F.frontUnlocked) {
        if (!state.items.key) {
          audio.locked(d.pos); shake(d.pivot);
          say(F.letter ? 'Abgeschlossen.' : 'Abgeschlossen. Elias hat bestimmt irgendwo einen Schlüssel hinterlegt … vielleicht im Briefkasten?', 4);
          return;
        }
        flag('frontUnlocked'); audio.unlock();
        setTimeout(() => { setDoor(d, true); flag('frontDoorOpen', true); game.autosave(); }, 450);
        return;
      }
      setDoor(d, !d.open); flag('frontDoorOpen', d.open);
    },
  });
  for (const [key, door] of [['bedroomDoor', R.bedroomDoor], ['officeDoor', R.officeDoor], ['shedDoor', R.shedDoor]]) {
    def(door.leaf, {
      id: key,
      prompt: () => (door.open ? `${door.name} schließen` : `${door.name} öffnen`),
      use: () => { setDoor(door, !door.open); flag(key + 'Open', door.open); },
    });
  }

  // ---------- Briefkasten ----------
  def(R.mailbox.hit, {
    id: 'mailbox',
    prompt: () => (!F.mailboxOpen ? 'Briefkasten öffnen' : null),
    use: () => {
      flag('mailboxOpen');
      audio.creak(0.5, 0.08, R.mailbox.pos);
      tweens.to(R.mailbox.lid.rotation, { z: 1.9 }, 0.7, { ease: easeOutCubic });
    },
  });
  def(R.mailbox.letter, {
    id: 'letter', priority: 2,
    prompt: () => (F.mailboxOpen && !F.letter ? 'Brief nehmen' : null),
    use: () => {
      flag('letter');
      R.mailbox.letter.visible = false;
      readNote('letter', () => {
        state.items.key = true;
        audio.pickup();
        ui.toast('Hüttenschlüssel erhalten', 'key');
        setTimeout(() => giveWord(1), 700);
        setTimeout(() => say('Elias … du verrückter Kerl. Na gut. Erst mal rein ins Warme.', 4.5), 3800);
        story.refresh();
      });
    },
  });

  // ---------- Vogelhaus ----------
  def(R.birdhouse.hit, {
    id: 'birdhouse',
    prompt: () => (!F.birdOpen ? 'Vogelhaus öffnen' : null),
    use: () => {
      flag('birdOpen');
      audio.creak(0.4, 0.07, R.birdhouse.pos);
      tweens.to(R.birdhouse.roof.rotation, { x: -1.4 }, 0.8, { ease: easeOutCubic });
      R.card2.visible = !state.words[1];
      tweens.to(R.card2.position, { y: 1.99 }, 0.9, { ease: easeOutBack, delay: 0.3 });
    },
  });
  const cardDef = (n, cond, label = 'Seed-Wort aufheben') => def(R[`card${n}`], {
    id: `card${n}`, priority: 2,
    prompt: () => (!state.words[n - 1] && cond() ? label : null),
    use: () => giveWord(n),
  });
  cardDef(2, () => F.birdOpen);

  // ---------- Kamin ----------
  def(R.fire.hit, {
    id: 'fire', hold: 1.2,
    prompt: () => (!F.fire ? 'Kamin anzünden (halten)' : null),
    use: () => { lightFire(false); say('Wärme. Endlich. Elias hat immer gesagt, ein Feuer macht aus einer Hütte ein Zuhause.', 5); game.progress.unlock('fire'); game.autosave(); },
  });
  function lightFire(instant) {
    flag('fire');
    R.fire.lit = true;
    if (!instant) audio.ignite();
    audio.startFire(R.fire.pos);
    tweens.to(R.fire.mat.uniforms.uOn, { value: 1 }, instant ? 0 : 2.5);
    game.setSmoke(true);
  }
  // Bilderrahmen
  R.card3.visible = false;
  def(R.frame.group, {
    id: 'frame',
    prompt: () => (!F.frameMoved ? 'Foto ansehen' : null),
    use: () => {
      inspect(R.frame.group, {
        kicker: 'Foto', title: 'Sommer 2009', tilt: -0.2,
        text: 'Elias, ich … und Byte, der wie immer nicht stillhalten wollte. Auf dem Rahmen klebt etwas Tesafilm – als hätte jemand etwas dahinter befestigt.',
        onClose: () => {
          flag('frameMoved');
          moveFrame(false);
          say('Moment – da steckt was hinter dem Rahmen.', 4);
        },
      });
    },
  });
  function moveFrame(instant) {
    R.card3.visible = !state.words[2];
    tweens.to(R.frame.group.position, { z: 2.55, x: -5.1 }, instant ? 0 : 0.6);
    tweens.to(R.frame.group.rotation, { y: Math.PI / 2 + 0.35 }, instant ? 0 : 0.6);
  }
  cardDef(3, () => F.frameMoved);

  // ---------- Kühlschrank ----------
  def(R.fridge.leaf, {
    id: 'fridge',
    prompt: () => (R.fridge.open ? 'Kühlschrank schließen' : 'Kühlschrank öffnen'),
    use: () => setFridge(!R.fridge.open),
  });
  function setFridge(open, instant = false) {
    R.fridge.open = open; flag('fridgeOpen', open);
    tweens.to(R.fridge.door.rotation, { y: open ? 1.6 : 0 }, instant ? 0 : 0.7);
    if (!instant) { audio.noise({ dur: 0.3, type: 'lowpass', freq: 600, gain: 0.15 }); if (!open) setTimeout(() => audio.thump(0.25), 500); }
    updateFridgeLight();
  }
  function updateFridgeLight() {
    const on = R.fridge.open && F.power;
    R.fridge.light.intensity = on ? 0.5 : 0;
    R.fridge.inner.emissiveIntensity = on ? 0.2 : 0;
  }
  cardDef(4, () => R.fridge.open);

  // ---------- Nachttisch ----------
  def(R.nsDrawer.group, {
    id: 'nightstand',
    prompt: () => (R.nsDrawer.open ? 'Schublade schließen' : 'Schublade öffnen'),
    use: () => setDrawer(R.nsDrawer, !R.nsDrawer.open, 'nsOpen'),
  });
  function setDrawer(d, open, key, instant = false) {
    d.open = open; flag(key, open);
    tweens.to(d.group.position, { z: d.z0 + (open ? 0.3 : 0) }, instant ? 0 : 0.5);
    if (!instant) audio.drawer(open);
  }
  cardDef(5, () => R.nsDrawer.open);

  // ---------- Buch ----------
  R.card6.visible = false;
  def(R.book.mesh, {
    id: 'book',
    prompt: () => (!F.bookOut ? 'Rotes Buch herausziehen' : null),
    use: () => {
      flag('bookOut'); pullBook(false);
      audio.paper();
      say('„Bitcoin: A Peer-to-Peer Electronic Cash System“ – ausgedruckt und gebunden. Typisch Elias.', 5);
    },
  });
  function pullBook(instant) {
    tweens.to(R.book.mesh.position, { x: R.book.x0 - 0.16 }, instant ? 0 : 0.5);
    tweens.to(R.book.mesh.rotation, { z: 0.12 }, instant ? 0 : 0.5);
    R.card6.visible = !state.words[5];
  }
  cardDef(6, () => F.bookOut);

  // ---------- Schuppen ----------
  cardDef(7, () => true);
  def(R.noteGen, { id: 'noteGen', priority: 2, prompt: () => (!F.noteGen ? 'Zettel lesen' : 'Zettel erneut lesen'), use: () => { flag('noteGen'); readNote('noteGen'); } });

  // ---------- Hundehütte ----------
  def(R.doghouse.hit, {
    id: 'doghouse', hold: 1.0,
    prompt: () => (!state.words[7] ? 'Hundehütte durchsuchen (halten)' : null),
    use: () => {
      audio.noise({ dur: 0.6, type: 'bandpass', freq: 800, gain: 0.15 });
      say('Eine alte Decke, die noch nach Hund riecht … und darunter ein Zettel. Gut aufgepasst, Byte.', 5);
      setTimeout(() => giveWord(8), 600);
    },
  });

  // ---------- Angelkiste ----------
  def(R.tackle.hit, {
    id: 'tackle',
    prompt: () => (!F.tackleOpen ? 'Angelkiste öffnen' : null),
    use: () => { flag('tackleOpen'); openTackle(false); },
  });
  function openTackle(instant) {
    if (!instant) audio.creak(0.5, 0.06, R.tackle.pos);
    tweens.to(R.tackle.lid.rotation, { x: -1.9 }, instant ? 0 : 0.8, { ease: easeOutCubic });
  }
  cardDef(9, () => F.tackleOpen);
  def(R.smallKey, {
    id: 'smallKey', priority: 2,
    prompt: () => (F.tackleOpen && !state.items.smallKey ? 'Kleinen Schlüssel nehmen' : null),
    use: () => {
      inspect(R.smallKey, { kicker: 'Gegenstand', title: 'Kleiner Messingschlüssel', size: 0.9, text: 'Zu klein für eine Tür … eher für eine Schublade. In den Griff ist ein „E“ geritzt.' });
      R.smallKey.visible = false;
      giveItem('smallKey', 'Kleiner Messingschlüssel erhalten');
      game.autosave();
    },
  });

  // ---------- Schreibtisch ----------
  def(R.deskDrawer.group, {
    id: 'deskDrawer',
    prompt: () => (R.deskDrawer.open ? 'Schublade schließen' : F.deskUnlocked ? 'Schublade öffnen' : state.items.smallKey ? 'Schublade aufschließen' : 'Schublade öffnen'),
    use: () => {
      if (!F.deskUnlocked) {
        if (!state.items.smallKey) {
          audio.locked(); say('Abgeschlossen. Ein kleines Schloss – dafür braucht es einen kleinen Schlüssel.', 4);
          return;
        }
        flag('deskUnlocked'); audio.unlock();
        setTimeout(() => setDrawer(R.deskDrawer, true, 'deskOpen'), 350);
        return;
      }
      setDrawer(R.deskDrawer, !R.deskDrawer.open, 'deskOpen');
    },
  });
  cardDef(10, () => R.deskDrawer.open);
  def(R.noteSafe, {
    id: 'noteSafe', priority: 2,
    prompt: () => (R.deskDrawer.open ? (F.noteSafe ? 'Notiz erneut lesen' : 'Notiz lesen') : null),
    use: () => { flag('noteSafe'); readNote('noteSafe'); },
  });

  // ---------- Kleiderschrank & Safe ----------
  def(R.wardrobe.hit, {
    id: 'wardrobe',
    prompt: () => (R.wardrobe.open ? 'Kleiderschrank schließen' : 'Kleiderschrank öffnen'),
    use: () => setWardrobe(!R.wardrobe.open),
  });
  function setWardrobe(open, instant = false) {
    R.wardrobe.open = open; flag('wardrobeOpen', open);
    R.wardrobe.doors.forEach((d) => tweens.to(d.pivot.rotation, { y: open ? -d.sign * 1.5 : 0 }, instant ? 0 : 0.8));
    if (!instant) { open ? audio.doorOpen(R.wardrobe.pos) : audio.doorClose(R.wardrobe.pos); }
    if (open && !instant && !F.safeSeen) { flag('safeSeen'); setTimeout(() => say('Ein Safe. Mit Zahlenfeld. Natürlich.', 3.5), 900); }
  }
  def(R.safe.hit, {
    id: 'safe', priority: 1,
    prompt: () => (R.wardrobe.open && !F.safeOpen ? 'Zahlenfeld benutzen' : null),
    use: () => ui.openKeypad((ok) => {
      if (!ok) return;
      flag('safeOpen'); openSafe(false);
      if ((state.stats.safeTries || 0) <= 1) game.progress.unlock('safe1');
      game.autosave();
    }),
  });
  function openSafe(instant) {
    if (!instant) { audio.safeOpen(); setTimeout(() => say('Offen! Der Tag, an dem alles begann – natürlich.', 4), 900); }
    tweens.to(R.safe.door.rotation, { y: 1.75 }, instant ? 0 : 1.6, { delay: instant ? 0 : 0.4 });
  }
  cardDef(11, () => F.safeOpen && R.wardrobe.open);
  def(R.hwWallet, {
    id: 'hw', priority: 2,
    prompt: () => (F.safeOpen && R.wardrobe.open && !state.items.hw ? 'Hardware-Wallet nehmen' : null),
    use: () => {
      inspect(R.hwWallet, { kicker: 'Gegenstand', title: 'Hardware-Wallet', text: 'Ein kleines Gerät, kaum größer als ein Feuerzeug. Das Display zeigt nur: „Seed eingeben (12 Wörter)“. Hier drin liegt Elias’ Vermögen – oder zumindest der Schlüssel dazu.' });
      R.hwWallet.visible = false;
      giveItem('hw', 'Hardware-Wallet erhalten');
      game.autosave();
    },
  });

  // ---------- Lesbares ----------
  def(R.diary1, { id: 'diary1', priority: 2, prompt: () => 'Tagebuchseite lesen', use: () => { R.diary1.visible = false; flag('diary1'); readNote('diary1'); game.autosave(); } });
  def(R.diary2, { id: 'diary2', priority: 2, prompt: () => 'Tagebuchseite lesen', use: () => { R.diary2.visible = false; flag('diary2'); readNote('diary2'); game.autosave(); } });
  def(R.poster, { id: 'poster', range: 3, prompt: () => 'Poster ansehen', use: () => { flag('posterSeen'); say('„GENESIS BLOCK – 03.01.2009.“ Der erste Block der Bitcoin-Blockchain. Der Tag, an dem alles begann.', 5.5); } });
  def(R.pc.sticky, { id: 'sticky', priority: 2, prompt: () => 'Notizzettel lesen', use: () => { flag('stickySeen'); say('„Passwort? → bester Freund.“ Und Elias' + "'" + ' bester Freund hatte vier Pfoten.', 5); } });

  // ---------- Computer ----------
  def(R.pc.hit, {
    id: 'pc',
    prompt: () => (F.power ? 'Computer benutzen' : 'Computer einschalten'),
    use: () => {
      if (!F.power) { audio.tone({ type: 'square', freq: 180, dur: 0.05, gain: 0.03 }); say('Nichts. Kein Strom. Ohne den Generator läuft hier gar nichts.', 4); return; }
      game.openPC();
    },
  });

  // ---------- Generator ----------
  const gen = R.generator;
  def(gen.hit, {
    id: 'generator',
    get hold() { return state.items.jerry && !F.fueled ? 1.6 : F.fueled && !F.power ? 0.55 : 0; },
    prompt: () => {
      if (F.power) return null;
      if (!F.genChecked) return 'Generator untersuchen';
      if (!F.fueled && !state.items.jerry) return 'Generator untersuchen (Tank leer)';
      if (!F.fueled) return 'Generator betanken (halten)';
      return 'Am Seilzug ziehen (halten)';
    },
    use: () => {
      if (!F.fueled && !state.items.jerry) {
        flag('genChecked');
        audio.noise({ dur: 0.2, type: 'bandpass', freq: 1200, gain: 0.1 });
        say(F.letter ? 'Knochentrocken, wie Elias gesagt hat. Zum Glück liegt in meinem Kofferraum ein Reservekanister.' : 'Der Tank ist leer. In meinem Kofferraum liegt ein Reservekanister.', 5);
        story.refresh(); game.autosave();
        return;
      }
      if (!F.fueled) {
        audio.glug();
        state.items.jerry = false;
        flag('fueled'); flag('genChecked');
        ui.toast('Benzinkanister benutzt', 'item');
        say('Voll. Jetzt den Choke ziehen … und am Seil.', 4);
        story.refresh(); game.autosave();
        return;
      }
      F.genAttempts = (F.genAttempts || 0) + 1;
      const shakeGen = () => { const b = gen.body; let t = 0; const iv = setInterval(() => { b.position.x = (Math.random() - 0.5) * 0.02; b.position.z = (Math.random() - 0.5) * 0.02; if ((t += 1) > 14) { clearInterval(iv); b.position.set(0, 0, 0); } }, 40); };
      if (F.genAttempts < 3) {
        audio.cordPull(false); shakeGen();
        say(['Er stottert … komm schon.', 'Fast! Noch einmal …'][F.genAttempts - 1], 3);
      } else {
        audio.cordPull(true); shakeGen();
        setTimeout(() => powerOn(false), 900);
      }
    },
  });

  function powerOn(instant) {
    flag('power');
    audio.startGenerator(gen.pos);
    audio.startHum(new THREE.Vector3(0, 2, 0));
    if (!instant) {
      audio.powerOn();
      game.flash(0.15);
      say('Licht! Er läuft. Jetzt zum Computer im Arbeitszimmer.', 4.5);
      audio.setMusic('explore2');
      game.progress.unlock('power');
      setTimeout(() => { if (!F.messageHeard) say('Da blinkt etwas im Wohnzimmer … der Anrufbeantworter?', 4); }, 9000);
    }
    setPowerVisuals(true, instant);
    updateFridgeLight();
    game.updatePCScreen();
    story.refresh();
    if (!instant) game.autosave();
  }
  story.powerOn = powerOn;

  function setPowerVisuals(on, instant) {
    R.cabinLights.forEach(({ light, target }, i) => {
      if (!on) { light.intensity = 0; return; }
      if (instant) { light.intensity = target; return; }
      // Flackern beim Einschalten
      const seq = [0.4, 0, 0.8, 0.1, 1];
      seq.forEach((v, k) => setTimeout(() => { light.intensity = target * v; }, 150 + i * 120 + k * 90));
    });
    const apply = (v) => { M.lampOff.emissiveIntensity = v * 2.2; M.glass.emissiveIntensity = v * 0.1; };
    if (instant || !on) apply(on ? 1 : 0); else setTimeout(() => apply(1), 600);
    R.rigLeds.forEach((l) => { l.material.emissiveIntensity = on ? 3 : 0; });
    R.pc.led.material.emissiveIntensity = on ? 3 : 0;
    gen.led.material.emissiveIntensity = on ? 3 : 0;
  }
  story.setPowerVisuals = setPowerVisuals;

  // ---------- Auto ----------
  def(R.car.trunkHit, {
    id: 'trunk',
    prompt: () => (R.car.open ? 'Kofferraum schließen' : 'Kofferraum öffnen'),
    use: () => setTrunk(!R.car.open),
  });
  function setTrunk(open, instant = false) {
    R.car.open = open; flag('trunkOpen', open);
    tweens.to(R.car.trunk.rotation, { z: open ? 1.25 : 0 }, instant ? 0 : 0.9, { ease: easeOutCubic });
    if (!instant) audio.trunk(open);
  }
  def(R.car.jerry, {
    id: 'jerry', priority: 2,
    prompt: () => (R.car.open && !state.items.jerry && !F.fueled && !F.jerryTaken ? 'Benzinkanister nehmen' : null),
    use: () => {
      flag('jerryTaken');
      R.car.jerry.visible = false;
      giveItem('jerry', 'Benzinkanister (10 l) erhalten');
      say(F.genChecked ? 'Hab ihn. Zurück zum Schuppen.' : 'Mein Reservekanister. Könnte hier oben nützlich sein.', 4);
      game.autosave();
    },
  });
  def(R.car.doorHit, {
    id: 'headlights',
    prompt: () => (R.car.lightsOn ? 'Scheinwerfer ausschalten' : 'Scheinwerfer einschalten'),
    use: () => { setHeadlights(!R.car.lightsOn); audio.carDoor(); },
  });
  function setHeadlights(on) {
    R.car.lightsOn = on; flag('lightsOff', !on);
    R.car.headlights.forEach((l) => (l.intensity = on ? 40 : 0));
    R.car.headMat.emissiveIntensity = on ? 4 : 0.05;
  }

  // ---------- Anrufbeantworter ----------
  const AM = R.answering;
  let playingMsg = false;
  def(AM.hit, {
    id: 'answering', range: 3,
    prompt: () => (playingMsg ? null : !F.power ? 'Anrufbeantworter' : F.messageHeard ? 'Nachricht erneut abspielen' : 'Neue Nachricht abspielen'),
    use: () => {
      if (!F.power) { audio.tone({ type: 'square', freq: 160, dur: 0.05, gain: 0.03 }); say('Das Display ist dunkel. Ohne Strom keine Nachrichten.', 3.5); return; }
      playMessage();
    },
  });
  function playMessage() {
    playingMsg = true;
    audio.thump(0.2);
    setTimeout(() => audio.machineBeep(), 250);
    let t = 0.9;
    const total = ANSWERING_MACHINE.reduce((a, l) => a + l.d, 0) + 0.5;
    setTimeout(() => audio.tape(total), 700);
    ANSWERING_MACHINE.forEach((l) => {
      const at = t;
      setTimeout(() => { say(l.t, l.d + 0.3); if (!l.sys) audio.voice(l.d * 0.82); }, at * 1000);
      t += l.d;
    });
    setTimeout(() => {
      audio.machineBeep(true);
      playingMsg = false;
      if (!F.messageHeard) {
        flag('messageHeard');
        game.progress.unlock('message');
        game.autosave();
      }
    }, (t + 0.3) * 1000);
  }
  story.updateMachine = (time) => {
    const blink = F.power && !F.messageHeard && !playingMsg ? (Math.sin(time * 6) > 0 ? 3 : 0) : F.power ? (playingMsg ? 3 : 0.6) : 0;
    AM.ledMat.emissiveIntensity = blink;
  };

  // ---------- Polaroids ----------
  for (const p of R.polaroids) {
    def(p.mesh, {
      id: 'polaroid_' + p.id, priority: 1,
      prompt: () => (!state.memories.includes(p.id) ? 'Polaroid ansehen' : null),
      use: () => showMemory(p.memory, true),
    });
  }
  function showMemory(m, fresh) {
    inspect(polaroidDisplay(m), {
      fresh: true, kicker: fresh ? `Erinnerung · ${state.memories.length + 1} von ${MEMORIES.length}` : 'Erinnerung',
      title: m.title, text: m.text, tilt: -0.25, size: 1.05,
      onClose: () => {
        if (!fresh || state.memories.includes(m.id)) return;
        state.memories.push(m.id);
        const p = R.polaroids.find((x) => x.id === m.id);
        if (p) p.mesh.visible = false;
        audio.stinger('memory');
        ui.toast(`Erinnerung gefunden: ${m.title}`, 'item');
        game.progress.checkMemories();
        game.autosave();
      },
    });
  }
  story.showMemory = showMemory;

  // ---------- Ziele ----------
  story.objective = () => {
    if (!F.letter) return { key: 'mail', text: 'Sieh im Briefkasten an der Einfahrt nach', marker: R.mailbox.pos };
    if (!F.enteredCabin) return { key: 'enter', text: 'Betritt Elias’ Hütte', marker: R.frontDoor.pos };
    if (!F.power) {
      if (!F.genChecked) return { key: 'power', text: 'Bring den Strom zurück – der Generator steht im Schuppen', marker: gen.pos };
      if (!F.fueled && !state.items.jerry) return { key: 'jerry', text: 'Hol den Reservekanister aus deinem Kofferraum', marker: R.car.pos };
      if (!F.fueled) return { key: 'fuel', text: 'Betanke den Generator im Schuppen', marker: gen.pos };
      return { key: 'start', text: 'Starte den Generator', marker: gen.pos };
    }
    if (!F.pcLogin) return { key: 'login', text: 'Melde dich am Computer im Arbeitszimmer an', marker: R.pc.pos };
    const n = wordsFound();
    if (n < 12 || !state.items.hw) {
      const parts = [];
      if (n < 12) parts.push(`Finde alle Seed-Wörter (${n}/12)`);
      if (!state.items.hw) parts.push('Finde die Hardware-Wallet');
      return { key: 'collect' + n + (state.items.hw ? 'h' : ''), text: parts.join(' · '), marker: null, collect: true };
    }
    if (!F.restored) return { key: 'restore', text: 'Stelle die Wallet am Computer wieder her', marker: R.pc.pos };
    return { key: 'porch', text: 'Geh vor die Hütte und sieh nach oben', marker: story.porchPos };
  };
  story.porchPos = new THREE.Vector3(0, 1.6, 12);
  story.sideObjectives = () => [
    { text: `Seed-Wörter gefunden: ${wordsFound()}/12`, done: wordsFound() === 12 },
    { text: 'Hardware-Wallet finden', done: !!state.items.hw },
    { text: 'Optional: Kamin anzünden', done: !!F.fire },
    { text: 'Optional: Alle Tagebuchseiten lesen', done: !!(F.diary1 && F.diary2) },
    { text: 'Optional: Die Nachricht auf dem Anrufbeantworter anhören', done: !!F.messageHeard },
    { text: `Optional: Polaroids finden (${state.memories.length}/${MEMORIES.length})`, done: state.memories.length === MEMORIES.length },
  ];

  let lastKey = null;
  story.refresh = (silent = false) => {
    const o = story.objective();
    const isNew = o.key !== lastKey && !(lastKey && lastKey.startsWith('collect') && o.key.startsWith('collect'));
    if (o.key !== lastKey) {
      ui.setObjective(o, isNew && !silent && lastKey !== null);
      if (isNew && !silent && lastKey !== null) audio.stinger('objective');
      lastKey = o.key;
    }
    ui.updateWordCounter(wordsFound());
  };
  story.resetObjective = () => { lastKey = null; };

  // ---------- Zonen & Gedanken ----------
  const thoughts = [
    { key: 't_cabin', test: (p) => world.zoneAt(p.x, p.z) === 'cabin', run: () => { flag('enteredCabin'); story.refresh(); say(F.power ? 'Zuhause.' : 'Stockdunkel. Es riecht nach kaltem Rauch und altem Holz. Ohne Strom komme ich hier nicht weit.', 5); game.autosave(); } },
    { key: 't_shed', test: (p) => world.zoneAt(p.x, p.z) === 'shed', run: () => say('Elias’ Werkstatt. Hier hat er ganze Nächte verbracht.', 4) },
    { key: 't_lake', test: (p) => Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < LAKE.r + 4, run: () => say('Der See ist komplett zugefroren. Hier haben wir früher Eisstock geschossen.', 5) },
    { key: 't_dog', test: (p) => Math.hypot(p.x - DOGHOUSE.x, p.z - DOGHOUSE.z) < 3.2, run: () => say('Bytes Hütte. Sie steht immer noch.', 3.5) },
    { key: 't_lakeMid', test: (p) => Math.hypot(p.x - LAKE.x, p.z - LAKE.z) < LAKE.r * 0.22, run: () => { say('Mitten auf dem See. Das Eis knackt … aber es hält. Elias wäre stolz. Oder entsetzt.', 5); audio.noise({ dur: 0.5, type: 'bandpass', freq: 300, freqEnd: 120, gain: 0.25 }); game.progress.unlock('lake'); } },
  ];
  story.update = (p) => {
    for (const t of thoughts) if (!F[t.key] && t.test(p)) { F[t.key] = true; t.run(); }
  };

  // ---------- Zustand auf die Welt anwenden (nach Laden) ----------
  story.applyState = () => {
    const P = (d, k) => { if (F[k]) setDoor(d, true, true); };
    P(R.frontDoor, 'frontDoorOpen'); P(R.bedroomDoor, 'bedroomDoorOpen'); P(R.officeDoor, 'officeDoorOpen'); P(R.shedDoor, 'shedDoorOpen');
    if (F.mailboxOpen) tweens.to(R.mailbox.lid.rotation, { z: 1.9 }, 0);
    if (F.letter) R.mailbox.letter.visible = false;
    if (F.birdOpen) { tweens.to(R.birdhouse.roof.rotation, { x: -1.4 }, 0); R.card2.position.y = 1.99; }
    if (F.fire) lightFire(true);
    if (F.frameMoved) moveFrame(true);
    if (F.fridgeOpen) setFridge(true, true);
    if (F.nsOpen) setDrawer(R.nsDrawer, true, 'nsOpen', true);
    if (F.bookOut) pullBook(true);
    if (F.tackleOpen) openTackle(true);
    if (state.items.smallKey) R.smallKey.visible = false;
    if (F.deskOpen) setDrawer(R.deskDrawer, true, 'deskOpen', true);
    if (F.wardrobeOpen) setWardrobe(true, true);
    if (F.safeOpen) openSafe(true);
    if (state.items.hw) R.hwWallet.visible = false;
    if (F.diary1) R.diary1.visible = false;
    if (F.diary2) R.diary2.visible = false;
    if (F.trunkOpen) setTrunk(true, true);
    if (F.jerryTaken || F.fueled) R.car.jerry.visible = false;
    if (F.lightsOff) setHeadlights(false);
    for (let n = 1; n <= 12; n++) if (state.words[n - 1] && R[`card${n}`]) R[`card${n}`].visible = false;
    for (const p of R.polaroids) p.mesh.visible = !state.memories.includes(p.id);
    if (F.power) powerOn(true);
    story.refresh(true);
  };

  // Für das Hauptmenü: Hütte hell erleuchtet darstellen
  story.menuPreview = (on) => {
    setPowerVisuals(on, true);
    R.fire.lit = on;
    R.fire.mat.uniforms.uOn.value = on ? 1 : 0;
    if (!on) R.fire.light.intensity = 0;
    game.setSmoke(on);
  };

  return story;
}
