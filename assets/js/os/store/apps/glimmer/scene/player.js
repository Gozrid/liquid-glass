// player.js — Glimmertal: spielt Szenen ab, gemeinsam in der Partie oder allein (Wiedersehen, Werkstatt). Vertrag: technik.md 17.8.
//
// createPlayer({ scenes, stage, ui, sounds, voice, music, links }) → {
//   frame(dt, { running }) → Film oder null   je Bild vor stage.look. null: keine Szene, das Spiel zeichnet wie immer
//     Film = { state  Bild aus sceneAt oder null (nur Blende, das Spielbild bleibt), camera(spielkamera) → Kamera, k  0…1 Anteil des Szenenbilds
//              beim Hinein- und Hinausgleiten }
//   view(id) → boolean      Wiedersehen: nur auf diesem Gerät, ohne Datensätze
//   busy() · halted()       läuft etwas · steht deshalb die Spieluhr (nur gemeinsame Szenen)
//   closing()               die gemeinsame Szene ist vorbei, ihre Blende deckt noch: Was danach das Bild füllt (Abspann), öffnet sich hier, ohne dass das Spiel aufblitzt
//   next() · skip() · choose(antwort)         Bedienung (ui/scene.js)
//   wide()                  Szene mit weitem Blick (wide: true): 0…1, wie weit ihr Dunst schon statt dem des Geräts gilt. null: Sichtweite des Geräts.
//                           Hinter der Blende wechselt es auf einmal, beim weichen Hinein- und Hinausgleiten mit der Kamera
//   stop()                  bricht ein Wiedersehen ab · debug() → Stand für Prüfungen · dispose() }
//
// links (aus play.js)
//   main() → Datensatz scene.main oder null · how(id) → sceneSeen[id].how · records() · actorId · other() → Name der anderen
//   send(kind, payload) → boolean   sendet, wenn gerade keine Aktion offen ist · ask(kind, payload) → boolean   ein Druck der Spielerin,
//   wartet notfalls hinter der offenen Aktion · compile(scene) → fertige Szene (scene/timeline.js)
//   real(castId) → { pos, yaw } oder null    wirklicher Stand einer Figur (Spielfigur, Bewohner, Wächter), null: nicht da · face(castId) → { look } | { guardian } | {}
//   onBegin(scene, view) · onEnd(scene) · notify(text) · onMenu()
//
// Gemeinsamer Ablauf: Der Datensatz scene.main (sim/scenes.js) nennt Szene, Abschnitt und Zustimmungen. Jedes Gerät spielt Abschnitte ohne Text
// sofort weiter und meldet sie nach. An einem Text warten beide. Deshalb zeigen beide Geräte dasselbe, ohne auf jedes Bild zu warten.
// Weit weg: beide Bilder werden schwarz (dunkel), die Regel versetzt die Figuren, beide laden die Umgebung (da), dann geht die Blende auf.

import { beatHolds, wrongReply } from './format.js';
import { sceneAt, blockOverlay } from './timeline.js';
import { inFrame, mixCamera, roomOf } from './shots.js';
import { smooth } from './cast.js';
import { voiceOf } from '../content/voices.js';

const FADE = 0.38;                // Sekunden einer Blende am Anfang und Ende
const GLIDE = 0.95;               // Sekunden zwischen Spielkamera und Szenenkamera
const PATIENCE = 10;              // so lange wartet ein Gerät höchstens auf seine Umgebung
const RUSH = 4;                   // Tempo, mit dem eine angefangene Bewegung nach der Zustimmung zu Ende läuft
const NEAR = 2.6;                 // so nah stehen Spielstand und Szene, wenn die Kamera weich hinein- und hinausgleitet
const RETRY = 0.35;               // Sekunden zwischen zwei gleichen Meldungen
const DUCK = 0.35;
const HELD = 2;                   // so lange beendet Tippen eine Szene ohne Zustimmung nicht: Wer springend ankommt, drückt noch die Leertaste
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function createPlayer({ scenes, stage, ui, sounds, voice, music, links }) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
  let live = null, failed = null, dead = false, sentKey = '', sentAt = -1e9, clock = 0, count = 0, last = null;
  /** Platz für das Bild in Abschnitt i: Auf dem Handy quer steht der Text daneben (scene/shots.js · roomOf). Alle Einstellungen rechnen für den freien Teil. */
  const room = (l, i) => roomOf({ width: stage.el.clientWidth, height: stage.el.clientHeight, ...ui.insets?.() }, !!l.compiled.beats[i]?.choice);
  const aspect = (l, i) => room(l, i).aspect;

  /** Meldung an die Gastgeberin. Gleiches wiederholt sich erst nach einer kurzen Frist. */
  function tell(kind, payload) {
    const key = JSON.stringify([kind, payload]);
    if (key === sentKey && clock - sentAt < RETRY) return;
    if (links.send(kind, payload)) { sentKey = key; sentAt = clock; }
  }

  // ---------- Anfang ----------
  function begin(scene, { view, main = null, from = 0, black = 0 }) {
    live = { scene, view, run: main?.run ?? 0, from, b: -1, t: 0, phase: 'laden', black, goal: 0, wait: 0, full: false, mine: false, rush: false, over: false, compiled: null, k: 0, glide: false,
      far: !!main?.far, quiet: scene.agree === false, overlay: '', held: 0, shift: 0, shot: null, begun: false, state: null, moved: false };
    sentKey = '';
    links.onBegin(scene, view);
    if (view || live.far) { live.phase = 'zu'; live.goal = 1; }
    else {
      live.compiled = links.compile(scene);
      const st = sceneAt(live.compiled, first(live), 0, { aspect: aspect(live, first(live)) });
      const close = close2(st), eye = stage.own()?.eye ?? null;
      const soft = scene.start ? scene.start === 'weich' : close && (!eye || dist(eye, st.camera.eye) < 16);
      live.glide = soft && from === 0 && black === 0 && !calm.matches;
      if (!live.glide) { live.phase = 'zu'; live.goal = 1; }
    }
  }
  const first = (l) => { let i = l.from; while (i < l.compiled.beats.length && l.compiled.beats[i].off) i += 1; return i; };
  /** Stehen alle sichtbaren Figuren der Szene nah an ihrem wirklichen Platz? Wer dort nicht ist, würde sonst im Bild auftauchen. */
  function close2(st) {
    return st.figures.every((f) => { const real = links.real(f.id); return !f.visible || (!!real && dist(real.pos, f.pos) < NEAR); });
  }

  // ---------- Umgebung ----------
  const pointsOf = (l, i) => {
    l.points ??= new Map();
    if (!l.points.has(i)) {
      const out = [], beat = l.compiled.beats[i];
      if (!beat.off) for (const s of beat.shots) for (const t of [s.begin + 0.001, s.begin + Math.max(0.002, s.span)]) { const { camera } = sceneAt(l.compiled, i, t, { aspect: aspect(l, i) }); out.push([camera.eye, 3], [camera.target, 1]); }
      l.points.set(i, out);
    }
    return l.points.get(i);
  };
  const loaded = (l, i) => pointsOf(l, i).every(([p, r]) => stage.ready(p, r));
  /** Den laufenden und alle weiteren Abschnitte vorab laden, dazu den Platz, an dem das Spiel danach weitergeht. */
  function fetchAhead(l) {
    const list = [];
    for (let i = Math.max(l.b, first(l)); i < l.compiled.beats.length; i += 1) list.push(...pointsOf(l, i).map(([p]) => p));
    const home = links.real('ich');
    if (home) list.push(home.pos);
    const seen = new Set();
    stage.preload(list.filter((p) => { const k = p.map((v) => Math.floor(v / 32)).join(); if (seen.has(k)) return false; seen.add(k); return true; }));
  }

  // ---------- Abschnitte ----------
  function enter(l, i) {
    l.b = i; l.t = 0; l.full = false; l.mine = false; l.rush = false; l.held = 0;
    voice.stop();
    fetchAhead(l);
    const beat = l.compiled.beats[i];
    for (const e of beat.events) if (e.t <= 0) play(l, e);
    if (beat.text?.voiced) { voice.say(beat.text.text, voiceOf(beat.text.who), { key: `${l.scene.id}|${l.run}|${i}|${++count}` }); l.speech = beat.text.plan.dur; } else l.speech = 0;
    const ahead = l.compiled.beats.slice(i + 1).find((b) => !b.off && b.text?.voiced);
    if (ahead) voice.prepare(ahead.text.text, voiceOf(ahead.text.who));
  }
  /** Klang der Szene: aus der Richtung des Orts, aber auch bei weiten Einstellungen noch hörbar. */
  function play(l, e) {
    const cam = l.state?.camera, at = e.pos ? e.pos.map((v) => v + 0.5) : e.at === undefined ? null : l.compiled.lookPoint(e.at, (id) => l.state?.figures.find((f) => f.id === id)?.pos ?? l.compiled.beats[Math.max(0, l.b)].tracks[id].start.pos);
    if (!at || !cam) { sounds.play(e.name, { gain: e.gain }); return; }
    const d = dist(at, cam.eye), k = d > 7 ? 7 / d : 1;
    sounds.play(e.name, { gain: e.gain, pos: at.map((v, i) => cam.eye[i] + (v - cam.eye[i]) * k) });
  }
  function advance(l) {
    let i = l.b + 1;
    while (i < l.compiled.beats.length && l.compiled.beats[i].off) i += 1;
    if (i >= l.compiled.beats.length) { l.b = i; leave(l); return; }
    if (!loaded(l, i) && l.held < PATIENCE) { l.goal = l.held > 0.25 ? 1 : 0; l.waiting = true; return; }        // Umgebung fehlt noch: Blende zu
    l.waiting = false;
    l.goal = 0;
    enter(l, i);
  }
  function leave(l, { hard = false } = {}) {
    if (l.phase === 'raus' || l.phase === 'zurueck' || l.phase === 'heim' || l.phase === 'auf') return;
    voice.stop();
    const st = l.state, own = stage.own()?.eye ?? null;
    const soft = !hard && st && st.fade.black < 0.05 && !calm.matches && (l.scene.end ? l.scene.end === 'weich' : close2(st) && (!own || dist(own, st.camera.eye) < 16) && st.sky === null && st.weather === null);
    l.wait = 0;
    if (soft) { l.phase = 'zurueck'; l.k = 1; } else { l.phase = 'raus'; l.goal = 1; l.black = Math.max(l.black, st?.fade.black ?? 0); }      // schließt an die Blende der Szene an
  }
  function done(l) {
    stage.overlay(null);
    stage.preload(null);
    stage.boost(0);
    voice.stop();
    music.duck(1);
    ui.set(null);
    live = null;
    last = { id: l.scene.id, view: l.view, run: l.run };
    links.onEnd(l.scene, l.view);
  }
  function fail(err, l) {
    console.error(`[glimmer] Szene ${l?.scene.id ?? '?'} abgebrochen`, err);
    if (l && !l.view) failed = { run: l.run };
    try { if (l) done(l); } catch (e) { console.error('[glimmer] Szene', e); live = null; }
    links.notify('Eine Szene ließ sich nicht zeigen. Das Spiel geht weiter.');
  }

  // ---------- Je Bild ----------
  function sync() {
    const m = links.main();
    if (failed) {                                                            // eine fehlerhafte Szene beendet sich für beide
      if (m && m.run === failed.run) { tell('scene.fail', { run: m.run }); return; }
      failed = null;
    }
    if (live && !live.view && m && m.id === live.scene.id && m.run !== live.run) {     // Rückkehr: neu ab dem laufenden Abschnitt
      const scene = live.scene;
      stage.overlay(null);
      begin(scene, { view: false, main: m, from: m.beat, black: Math.max(live.black, 0.001) });
      return;
    }
    if (live && !live.view && (!m || m.run !== live.run) && !live.over) {
      live.over = true;
      if (links.how(live.scene.id) !== 'gespielt') leave(live, { hard: true });
    }
    if (m && (!live || live.view)) {
      if (live) done(live);
      const scene = byId.get(m.id);
      if (!scene) { failed = { run: m.run }; return; }
      begin(scene, { view: false, main: m, from: m.beat, black: 0 });
    }
  }

  function step(l, dt, running) {
    const m = l.view ? null : links.main(), mine = m && m.run === l.run ? m : null;
    // Blende
    const goal = l.goal;
    l.black = goal > l.black ? Math.min(goal, l.black + dt / FADE) : Math.max(goal, l.black - dt / FADE);
    l.wait += dt;
    stage.boost(l.black > 0.98 ? 40 : 0);

    if (l.phase === 'zu') {
      if (l.black >= 1) { l.phase = l.far ? 'dunkel' : 'laden'; l.wait = 0; }
      return;
    }
    if (l.phase === 'dunkel') {
      if (!mine) { if (l.over) leave(l, { hard: true }); return; }
      if (!mine.moved) { if (running) tell('scene.ready', { run: l.run, stage: 'dunkel' }); return; }
      l.phase = 'laden'; l.wait = 0;
    }
    if (l.phase === 'laden') {
      if (!l.compiled) l.compiled = links.compile(l.scene);
      if (!l.begun) {
        l.begun = true;
        if (first(l) >= l.compiled.beats.length) { if (l.view) leave(l, { hard: true }); else throw new Error('kein Abschnitt gilt in dieser Welt'); return; }
        fetchAhead(l);
        const st = sceneAt(l.compiled, first(l), 0, { aspect: aspect(l, first(l)) });
        stage.overlay(blockOverlay(st));
      }
      const ok = loaded(l, first(l)) || l.wait > PATIENCE;
      if (l.view) { if (!ok) return; }
      else {
        if (!mine) { if (l.over) leave(l, { hard: true }); return; }
        if (!mine.open) { if (ok && running) tell('scene.ready', { run: l.run, stage: 'da' }); return; }
      }
      l.phase = 'spielt'; l.goal = 0; l.k = l.glide ? 0 : 1;
      enter(l, first(l));
    }
    if (l.phase === 'spielt') {
      if (!running && !l.view) return;                                       // Partie angehalten: das Bild steht
      if (l.k < 1) l.k = Math.min(1, l.k + dt / GLIDE);
      const beat = l.compiled.beats[l.b], before = l.t, stop = beat.stop;
      const passed = l.over || (mine && mine.beat > l.b);
      if (stop && beat.choice && !beatHolds(beat.raw, links.records())) l.mine = true;                 // gemeinsam beantwortet
      const agreed = stop && (passed || (l.view && l.mine));
      const fast = l.rush || agreed || (mine && mine.beat > l.b + 1);
      if (!l.waiting) l.t += dt * (fast && l.t < beat.motion ? RUSH : 1); else l.held += dt;
      for (const e of beat.events) if (e.t > before && e.t <= l.t && !(fast && e.name === 'step')) play(l, e);
      // Nachmelden: hängt der Datensatz hinterher oder habe ich zugestimmt, sagt dieses Gerät Bescheid
      if (mine && running && (mine.beat < l.b || (mine.beat === l.b && l.mine && !mine.next.includes(links.actorId)))) tell('scene.next', { run: l.run, beat: mine.beat });
      if (stop ? agreed && l.t >= beat.motion : l.t >= beat.dur) {
        if (mine && mine.beat === l.b && running) tell('scene.next', { run: l.run, beat: l.b });
        advance(l);
      }
      return;
    }
    // Schluss: noch eine offene Meldung des letzten Abschnitts nachreichen
    if (mine && running && l.phase !== 'zurueck' && mine.beat < l.b) tell('scene.next', { run: l.run, beat: mine.beat });
    if (l.phase === 'zurueck') {
      if (mine && running) tell('scene.next', { run: l.run, beat: mine.beat });
      l.k = Math.max(0, l.k - dt / GLIDE);
      if (l.k <= 0) done(l);
      return;
    }
    if (l.phase === 'raus' && l.black >= 1) {
      l.phase = 'heim'; l.wait = 0; l.state = null;
      stage.overlay(null);
      const home = links.real('ich');
      stage.preload(home ? [home.pos] : null);
    }
    if (l.phase === 'heim') {
      const home = links.real('ich');
      if ((!home || stage.ready(home.pos, 3) || l.wait > PATIENCE) && !(mine && l.wait < PATIENCE)) { l.phase = 'auf'; l.goal = 0; }
      return;
    }
    if (l.phase === 'auf' && l.black <= 0) done(l);
  }

  /** Rückt die Bildmitte neben den Text: mit einem Schnitt sofort, sonst gleitend. */
  function aside(l, i, dt) {
    const st = l.state, goal = st.text || st.choice ? room(l, i).shift : 0, cut = l.shot !== st.shot && st.cut;
    l.shift = cut || calm.matches || Math.abs(goal - l.shift) < 0.002 ? goal : l.shift + (goal - l.shift) * (1 - Math.exp(-dt * 7));
    l.shot = st.shot;
    st.camera = { ...st.camera, shift: l.shift };
  }

  function paint(l) {
    const m = l.view ? null : links.main(), mine = m && m.run === l.run ? m : null, other = links.other();
    const playing = l.phase === 'spielt', st = l.state, beat = playing ? l.compiled.beats[l.b] : null;
    const speaking = playing && l.t < l.speech && !l.full;
    music.duck(speaking ? DUCK : 1);
    const agreed = !!beat && (l.view ? l.mine : l.mine || !!mine?.next.includes(links.actorId));
    let choice = null;
    if (beat?.choice && st?.text?.done !== false) {
      const rec = links.records().story?.[beat.choice.chapter], votes = rec?.votes?.riddle ?? {}, own = votes[links.actorId], their = Object.entries(votes).find(([id]) => id !== links.actorId)?.[1];
      choice = { options: Object.entries(beat.choice.options).map(([id, label]) => ({ id, label, mine: own === id, theirs: their === id })),
        note: l.note || (own && their ? (own === their ? wrongReply(beat.choice, own) : 'Ihr seid euch noch nicht einig.') : !own && rec?.encounter?.wrong ? wrongReply(beat.choice, rec.encounter.wrong.choice) : '') };
    }
    const t = playing ? st?.text ?? null : null;
    ui.set({
      bars: l.scene.bars !== false && ['spielt', 'laden', 'zu', 'dunkel'].includes(l.phase) && !(l.phase === 'zurueck'),
      black: Math.max(l.black, playing ? st?.fade.black ?? 0 : 0), white: playing ? st?.fade.white ?? 0 : 0, quiet: l.quiet,
      title: playing ? st?.title ?? null : null,
      text: t && { ...t, ...(t.who && !t.unseen ? links.face(t.who) : {}) },
      next: !beat || l.quiet || beat.choice ? null : beat.stop && agreed && !l.view ? 'wartet' : beat.stop ? 'weiter' : null,
      side: playing ? room(l, l.b).side : null, asks: !!beat?.choice,
      choice, skip: l.quiet || !playing ? null : { mine: !!mine?.skip.includes(links.actorId), theirs: !!mine?.skip.some((id) => id !== links.actorId) }, other,
    });
  }

  /** Prüfhaken: Scheitel und Kinn der sprechenden Figur in Bildhöhen (0 oben, 1 unten), x von 0 bis 1. */
  function headOf(st) {
    const f = st?.text?.who && st.figures.find((x) => x.id === st.text.who);
    if (!f?.visible) return null;
    const at = (part) => inFrame(st.camera, stage.el.clientWidth / Math.max(1, stage.el.clientHeight), [f.pos[0], f.pos[1] + f.height * part, f.pos[2]]), a = at(1), b = at(0.76);
    return a.depth > 0 ? { x: (a.x + 1) / 2, top: (1 - a.y) / 2, chin: (1 - b.y) / 2 } : null;
  }

  function frame(dt, { running = true } = {}) {
    if (dead) return null;
    clock += dt;
    const l0 = live;
    try {
      sync();
      if (!live) return null;
      const l = live;
      step(l, dt, running);
      if (!live) return null;
      if (l.compiled && l.b >= 0 && ['spielt', 'raus', 'zurueck'].includes(l.phase)) {
        const i = Math.min(l.b, l.compiled.beats.length - 1), beat = l.compiled.beats[i];
        if (!beat.off) {
          l.state = sceneAt(l.compiled, i, l.b >= l.compiled.beats.length ? l.compiled.beats[i].dur : Math.min(l.t, beat.stop && !l.over ? 1e6 : Math.max(beat.dur, l.t)), { aspect: aspect(l, i), full: l.full });
          aside(l, i, dt);
          const key = l.state.blocks.map((g) => `${g.id}:${g.n}:${g.from}:${g.to}`).join('|');
          if (key !== l.overlay) { l.overlay = key; stage.overlay(blockOverlay(l.state)); }
        }
      }
      paint(l);
      const { state } = l, k = smooth(l.k);
      return { state, k, scene: l.scene, camera: state ? (own) => (k >= 1 ? state.camera : mixCamera({ ...own, target: state.camera.target }, state.camera, k)) : null };
    } catch (err) { fail(err, live ?? l0); return null; }
  }

  return {
    frame,
    busy: () => !!live,
    wide: () => (live?.scene.wide && live.begun && live.phase !== 'heim' && live.phase !== 'auf' ? smooth(live.k) : null),
    closing: () => !!live && !live.view && !links.main() && (live.phase === 'heim' || live.phase === 'auf'),
    halted: () => !!links.main() || (!!live && !live.view),
    view(id) {
      const scene = byId.get(id);
      if (!scene || live || links.main()) return false;
      try { begin(scene, { view: true }); return true; } catch (err) { fail(err, live); return false; }
    },
    next() {
      const l = live;
      if (!l || l.phase !== 'spielt' || l.t < 0.12) return;
      if (l.quiet) { if (l.view || l.t >= HELD) this.skip(); return; }
      const beat = l.compiled.beats[l.b];
      if (beat.text && !l.full && !l.state?.text?.done) { l.full = true; voice.stop(); sounds.play('ui.tap', { gain: 0.6 }); return; }
      if (beat.choice) return;
      if (beat.stop) { if (!l.mine) { l.mine = true; sounds.play('ui.tap', { gain: 0.6 }); } } else l.rush = true;
    },
    skip() {
      const l = live;
      if (!l) return;
      if (l.view) { leave(l, { hard: true }); return; }
      const m = links.main();
      if (l.phase !== 'spielt' || !m || m.run !== l.run) return;
      links.ask('scene.skip', { run: l.run, on: !m.skip.includes(links.actorId) });
    },
    choose(answer) {
      const l = live, beat = l?.phase === 'spielt' ? l.compiled.beats[l.b] : null;
      if (!beat?.choice || !Object.hasOwn(beat.choice.options, answer)) return;
      l.note = '';
      links.ask('story.agree', { chapterId: beat.choice.chapter, stepId: beat.choice.step, purpose: 'riddle', choice: answer });
    },
    /** Eine abgelehnte Antwort: der Grund steht unter der Auswahl, damit niemand vor einer stummen Fläche sitzt. */
    refused(text) { if (live) live.note = text; },
    stop() { if (live?.view) done(live); },
    debug: () => (live ? { id: live.scene.id, view: live.view, run: live.run, beat: live.b, t: live.t, phase: live.phase, black: live.black, full: live.full || !!live.state?.text?.done, mine: live.mine, dur: live.compiled?.beats[live.b]?.dur ?? null,
      stop: !!live.compiled?.beats[live.b]?.stop, beats: live.compiled?.beats.map((b) => ({ off: !!b.off, stop: !!b.stop, dur: b.dur, choice: !!b.choice, text: !!b.text })) ?? null, warnings: live.compiled?.warnings ?? [], shot: live.state?.shot ?? null, head: headOf(live.state) } : null),
    last: () => last,
    compiled: () => live?.compiled ?? null,
    dispose() { if (dead) return; if (live) { try { done(live); } catch { /* egal */ } } dead = true; ui.dispose(); },
  };
}
