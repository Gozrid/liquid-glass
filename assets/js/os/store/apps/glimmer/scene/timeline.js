// timeline.js — Glimmertal: Zeitleiste einer Szene. Das Bild hängt nur von Abschnitt und Zeit ab. Vertrag: technik.md 17.3.
//
// Rein: kein DOM, keine Uhr, kein Zufall. Vor- und Rückwärtsspulen ergeben dieselben Bilder.
//
// compileScene(szene, env) → fertig        löst Stellen, Laufwege und Dauern auf; wirft bei fehlenden Ankern oder Figuren
//   env = { world (getIndex, blocks, bounds), anchor(placeId, id) → Zelle oder null, raycast?(o, d, max), records, names: { self, other },
//           start(id) → { pos, yaw } oder null    Stand einer Figur vor der Szene (Spielfiguren, Bewohner auf ihrem Tagesweg),
//           height?(id) → Höhe · minute  Uhrzeit des Spiels in Minuten · reduced?  weniger Bewegung }
//   fertig = { scene, env, beats: [{ index, dur, motion, text, stop, choice, events, shots, … }] }
//     dur     Sekunden, bis alles im Abschnitt fertig ist · motion  dasselbe ohne den Text
//     events  [{ t, type: 'sound', name, at?, gain }…] nach Zeit sortiert (Klänge, Schritte, Bauklänge)
// sceneAt(fertig, abschnitt, t, { aspect = 1.6, full = false }) → Bild
//   Bild = { camera: { eye, target, yaw, pitch, fovY }, shot  laufende Nummer der Einstellung (ändert sie sich ohne blend, ist es ein Schnitt),
//     figures: [{ id, kind, pos, yaw, visible, gesture: { kind, age, target?, with?, from? } oder null, held, moving, thread? }…],
//     text: { who, name, text, shown, done } oder null, title: { text, sub, low, alpha } oder null, fade: { black, white },
//     sky: { minute } oder null, weather: { kind, strength } oder null, music: Stück | 'still' | 'ort',
//     blocks: [{ id, cells: [{ pos, show }…], n, from, to }…], props: [{ id, kind, pos, yaw, age, … }…],
//     lights: [{ pos, radius, strength }…], beacon: [x,y,z] oder null, choice, done }
//   full: true zeigt den ganzen Text (einmal getippt)
// blockOverlay(bild) → [[pos, blockId oder null]…]   Zellen, die das Bild anders zeigt als die Welt; null: der echte Block
// sceneFocus(fertig) → [x,y,z]              Mitte der Szene am Anfang: dorthin versetzt die Partie die Spielfiguren

import { addressText } from '../content/people/index.js';
import { voiceOf } from '../content/voices.js';
import { poseDef } from '../content/gestures.js';
import { planOf, shownAt } from '../audio/speech.js';
import { WALK_SPEED, STEP_LENGTH, curveOf, findPath, pathAt, pathOf, pathYaw, smooth, standAt, turn, yawTo } from './cast.js';
import { PLAYERS, isStop, beatHolds } from './format.js';
import { easeOf, mixCamera, shotCamera, shotTime } from './shots.js';

const isVec = (v) => Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === 'number');
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const listOf = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);
const DEG = Math.PI / 180;
const HOLD_FOREVER = 1e6;
const PROP_KEEP = ['kind', 'size', 'mode', 'text', 'glow', 'count', 'radius', 'color', 'riders', 'turn', 'yaw', 'tie'];
/** Sekunden zum Lesen eines Texts in Szenen ohne Zustimmung. */
export const readTime = (text) => Math.max(1.2, text.length * 0.035);

const PARTNER = { ich: 'du', du: 'ich', eins: 'zwei', zwei: 'eins' };
/** Dieselbe Szene mit vertauschten Spielfiguren, in Schlüsseln wie in Werten. */
const mirrored = (v) => (typeof v === 'string' ? PARTNER[v] ?? v : Array.isArray(v) ? v.map(mirrored) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [PARTNER[k] ?? k, mirrored(x)])) : v);

export function compileScene(scene, env) {
  const ids = Object.keys(scene.cast);
  const guardian = (id) => (env.height ? env.height(id) > 2.2 : /waechter/.test(id));
  const heightOf = (id) => env.height?.(id) ?? 1.8;
  const cellOf = (ref) => {
    const [place, id] = ref.includes('/') ? ref.split('/') : [scene.place, ref];
    const c = env.anchor(place, id);
    if (!c) throw new Error(`Szene ${scene.id}: Anker ${place}/${id} fehlt in dieser Welt`);
    return [c[0] + 0.5, c[1], c[2] + 0.5];
  };
  const hasFigure = (v) => (typeof v === 'string' ? Object.hasOwn(scene.cast, v) : Array.isArray(v) && v.some((x) => typeof x === 'string' && Object.hasOwn(scene.cast, x)));

  // ---------- Stellen ----------
  /** Punkt einer Stelle. at(id) liefert den Fußpunkt einer Figur. */
  function point(v, at) {
    if (typeof v === 'string') return Object.hasOwn(scene.cast, v) ? [...at(v)] : cellOf(v);
    if (Array.isArray(v) && isVec(v[1])) { const p = point(v[0], at); return [p[0] + v[1][0], p[1] + v[1][1], p[2] + v[1][2]]; }
    const all = v.map((x) => point(x, at));
    return [0, 1, 2].map((i) => all.reduce((s, p) => s + p[i], 0) / all.length);
  }
  /** Blickpunkt: bei Figuren die Höhe der Brust, bei Ankern einen Block über dem Boden, mit Versatz genau die Stelle. */
  function lookPoint(v, at) {
    if (typeof v === 'string') { const p = point(v, at); return [p[0], p[1] + (Object.hasOwn(scene.cast, v) ? heightOf(v) * 0.76 : 1), p[2]]; }
    if (Array.isArray(v) && !isVec(v[1])) { const all = v.map((x) => lookPoint(x, at)); return [0, 1, 2].map((i) => all.reduce((s, p) => s + p[i], 0) / all.length); }
    return point(v, at);
  }

  // swap: Wer im Spiel am Platz der anderen steht, spielt deren Rolle. Beide Geräte zeigen dann dieselbe Figur an derselben Station
  if (scene.swap) {
    const [a, b] = ids.filter((id) => PLAYERS.includes(id)), pa = a && env.start?.(a)?.pos, pb = b && env.start?.(b)?.pos;
    if (pa && pb && scene.cast[a].at !== undefined && scene.cast[b].at !== undefined) {
      const from = (id) => point(scene.cast[id].at, (x) => env.start(x)?.pos ?? pa), qa = from(a), qb = from(b), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (far(pa, qb) + far(pb, qa) + 0.5 < far(pa, qa) + far(pb, qb)) scene = mirrored(scene);
    }
  }

  // ---------- Anfangsstand ----------
  const start = {};
  for (const id of ids) {
    const c = scene.cast[id], real = env.start?.(id) ?? null;
    if (c.at === undefined && !real) throw new Error(`Szene ${scene.id}: Figur ${id} hat keinen Platz (cast.${id}.at fehlt)`);
    start[id] = { pos: real ? [...real.pos] : null, yaw: real?.yaw ?? 0, visible: c.hidden !== true, held: c.hold ?? null, gesture: null, thread: null, free: c.free === true };
  }
  const place = (id, depth = 0) => {                                   // Plätze, die sich auf andere Figuren beziehen
    const f = start[id], c = scene.cast[id];
    if (f.placed) return f.pos;
    if (depth > ids.length) throw new Error(`Szene ${scene.id}: cast.${id}.at dreht sich im Kreis`);
    if (c.at !== undefined) { const p = point(c.at, (x) => place(x, depth + 1)); f.pos = c.free ? p : standAt(env.world, p); }
    f.placed = true;
    return f.pos;
  };
  ids.forEach((id) => place(id));
  for (const id of ids) {
    const c = scene.cast[id], f = start[id];
    if (typeof c.face === 'number') f.yaw = c.face * DEG;
    else if (c.face !== undefined) f.yaw = yawTo(f.pos, point(c.face, (x) => start[x].pos));
    else if (c.at !== undefined) {                                       // ohne Angabe zur Mitte der anderen
      const rest = ids.filter((x) => x !== id && start[x].visible).map((x) => start[x].pos);
      if (rest.length) { const m = [0, 1, 2].map((i) => rest.reduce((s, p) => s + p[i], 0) / rest.length); if (Math.hypot(m[0] - f.pos[0], m[2] - f.pos[2]) > 0.3) f.yaw = yawTo(f.pos, m); }
    }
    if (c.gesture) { const g = typeof c.gesture === 'string' ? { kind: c.gesture } : c.gesture; f.gesture = { kind: g.kind, age: 60, target: g.target }; }
    delete f.placed;
  }
  const groups = Object.fromEntries(Object.entries(scene.blocks ?? {}).map(([id, g]) => {
    const base = cellOf(g.at), cells = g.cells.map((c) => ({ pos: [Math.floor(base[0]) + c[0], base[1] + c[1], Math.floor(base[2]) + c[2]], show: c[3] ?? g.show ?? null }));
    return [id, { cells: cells.filter((c) => { const { min, max } = env.world.bounds; return c.pos.every((v, i) => v >= min[i] && v < max[i]) && (g.only === undefined || env.world.getBlock(...c.pos) === g.only); }) }];
  }));
  let state = {
    figures: start, camera: null, music: scene.music ?? 'ort', light: [], beacon: null, fade: 0,
    sky: scene.sky ? scene.sky.hour * 60 : null, weather: scene.weather ? (typeof scene.weather === 'string' ? { kind: scene.weather, strength: 1 } : { strength: 1, ...scene.weather }) : null,
    blocks: Object.fromEntries(Object.entries(groups).map(([id, g]) => [id, { from: g.cells.some((c) => c.show) ? 'show' : 'real', to: g.cells.some((c) => c.show) ? 'show' : 'real', n: 0, order: null }])),
    props: {},
  };
  const nameOf = (id) => (env.name ? env.name(id) : id);
  const out = { scene, env, beats: [], groups, point, lookPoint, heightOf, guardian, cache: new Map() };
  let shotNo = 0;

  // Gegenstände der Szene stehen schon vor dem ersten Abschnitt
  const seedProps = {};
  // steht schon eine Weile da: Das Wrack liegt, die Karte ist aufgerollt
  for (const [id, p] of Object.entries(scene.props ?? {})) seedProps[id] = { ...pick(p), at: p.at, age0: p.to === undefined ? 60 : 0, ...(p.to !== undefined ? { motion: motionOf(p) } : {}) };
  state.props = seedProps;

  // Nach einer Entscheidung gilt sie als beantwortet, wie es die Regeln dann auch sehen: Die Handlung folgt erst nach der Szene (G10)
  let known = env.records ?? {};
  scene.beats.forEach((b, index) => {
    const holdsNow = beatHolds(b, known);
    if (holdsNow && b.choice) { const { chapter, step } = b.choice, old = known.story?.[chapter]; known = { ...known, story: { ...known.story, [chapter]: { ...old, step, encounter: { ...old?.encounter, calm: { n: 0 } } } } }; }
    if (!holdsNow) { out.beats.push({ index, off: true, dur: 0, motion: 0, stop: false, events: [], start: state }); return; }
    const beat = { index, raw: b, start: state, off: false, events: [], choice: b.choice ?? null, stop: isStop(b, scene), tracks: {}, builds: {}, props: {}, lights: null, voice: null };
    let motion = b.time ?? 0;
    const until = (t) => { if (t > motion) motion = t; };

    // Gegenstände: neue, bewegte, entfernte
    for (const [id, p] of Object.entries(b.props ?? {})) {
      if (p === null) { beat.props[id] = null; continue; }
      const old = state.props[id];
      const next = { ...(old ?? {}), ...pick(p) };
      if (p.at !== undefined) next.at = p.at;
      if (!old) next.from = p.start ?? 0;
      delete next.motion;
      if (p.to !== undefined) { next.motion = motionOf(p); until((p.start ?? 0) + next.motion.time); }
      if (p.mode !== undefined || !old) { next.age0 = 0; next.since = p.start ?? 0; until((p.start ?? 0) + (p.to === undefined ? p.time ?? 0 : 0)); }
      beat.props[id] = next;
    }
    const nowProps = { ...state.props, ...beat.props };
    for (const id of Object.keys(nowProps)) if (nowProps[id] === null) delete nowProps[id];
    beat.allProps = nowProps;

    // Figuren
    const posStart = (id) => (typeof riderAt(id, 0) === 'object' && riderAt(id, 0) ? riderAt(id, 0) : state.figures[id].pos);
    function riderAt(id, t) {
      for (const p of Object.values(nowProps)) if (listOf(p.riders).includes(id) && !hasFigure(p.at) && !(p.motion && hasFigure(p.motion.to))) {
        const q = propPos(p, t, (x) => state.figures[x].pos), k = listOf(p.riders).indexOf(id), n = listOf(p.riders).length;
        return [q[0] + (n > 1 ? (k - (n - 1) / 2) * 0.7 : 0), q[1] + 0.25, q[2]];
      }
      return null;
    }
    beat.riderAt = riderAt;
    for (const id of ids) {
      const s = state.figures[id], tr = { id, start: s, shows: [], hides: [], moves: [], faces: [], gestures: [] };
      const show = b.show?.[id];
      if (show !== undefined) {
        const o = isObj(show) ? show : { at: show }, t = o.start ?? 0;
        let pos = s.pos;
        if (o.at !== undefined && o.at !== true) { const p = point(o.at, posStart); pos = s.free ? p : standAt(env.world, p); }
        const yaw = typeof o.face === 'number' ? o.face * DEG : o.face !== undefined ? yawTo(pos, point(o.face, posStart)) : s.yaw;
        tr.shows.push({ t, pos, yaw });
        until(t);
      }
      const hide = isObj(b.hide) ? b.hide[id] : listOf(b.hide).includes(id) ? 0 : undefined;
      if (hide !== undefined) { tr.hides.push(hide); until(hide); }
      const mv = b.move?.[id];
      if (mv !== undefined) {
        const o = isObj(mv) ? mv : { to: mv }, from = tr.shows.at(-1)?.pos ?? posStart(id), t0 = Math.max(o.start ?? 0, tr.shows.at(-1)?.t ?? 0);
        const goalOf = (v, near = null) => {
          const p = point(v, posStart), gap = near ?? (typeof v === 'string' && Object.hasOwn(scene.cast, v) ? 1.4 : 0);
          if (!gap) return p;
          const d = Math.hypot(p[0] - from[0], p[2] - from[2]);           // zu einer Figur: Gesprächsabstand davor
          return d < gap ? [...from] : [p[0] + ((from[0] - p[0]) / d) * gap, p[1], p[2] + ((from[2] - p[2]) / d) * gap];
        };
        const stops = [from, ...listOf(o.via).map((v) => goalOf(v)), goalOf(o.to, o.near)];
        let path;
        if (o.free || s.free) path = curveOf(stops);
        else {
          const pts = [];
          for (let i = 1; i < stops.length; i++) {
            const leg = findPath(env.world, stops[i - 1], stops[i]);
            if (!leg) { (out.warnings ??= []).push({ path: `beats[${index}].move.${id}`, message: `kein Weg über den Boden zur Stelle ${i}, die Figur geht geradeaus` }); }
            pts.push(...(leg ?? [stops[i - 1], standAt(env.world, stops[i])]).slice(i > 1 ? 1 : 0));
          }
          path = pathOf(pts);
        }
        const speed = o.speed ?? WALK_SPEED * (guardian(id) ? 0.7 : 1), time = o.time ?? Math.max(0.1, path.length / speed);
        const endYaw = typeof o.face === 'number' ? o.face * DEG : null;
        tr.moves.push({ t0, time, path, ease: o.ease ?? (path.length > 1.5 ? 'gleich' : 'sanft'), endYaw });
        until(t0 + time);
        if (o.face !== undefined && endYaw === null) { tr.faces.push({ t0: t0 + time, time: 0.45, to: o.face }); until(t0 + time + 0.45); }
        if (!(o.free || s.free)) for (let d = STEP_LENGTH * 0.5; d < path.length; d += STEP_LENGTH) beat.events.push({ t: t0 + timeAt(tr.moves.at(-1), d), type: 'sound', name: 'step', at: id, gain: guardian(id) ? 1 : 0.5 });
      }
      const fc = b.face?.[id];
      if (fc !== undefined) {
        const o = isObj(fc) ? fc : { to: fc }, end = tr.moves.length ? tr.moves[0].t0 + tr.moves[0].time : 0;
        const t0 = tr.moves.length && (o.start ?? 0) < end ? end : o.start ?? 0;
        tr.faces.push({ t0, time: o.time ?? 0.45, to: o.to });
        until(t0 + (o.time ?? 0.45));
      }
      const ge = b.gesture?.[id];
      if (ge !== undefined) {
        const g = ge === null ? { kind: null } : typeof ge === 'string' ? { kind: ge } : ge, def = g.kind ? poseDef(g.kind) : null;
        const life = g.time ?? (def?.ticks ? def.ticks / 20 : null);
        tr.gestures.push({ t0: g.start ?? 0, kind: g.kind, target: g.target, life });
        until((g.start ?? 0) + (life ?? def?.settle ?? 0.6));
      }
      tr.held = b.hold && Object.hasOwn(b.hold, id) ? b.hold[id] : s.held;
      tr.thread = b.thread && Object.hasOwn(b.thread, id) ? b.thread[id] : s.thread;
      beat.tracks[id] = tr;
    }
    // Ohne eigene Angabe wendet sich die sprechende Figur den anderen zu und die Spielfiguren ihr
    if (b.say && b.text) {
      const who = beat.tracks[b.say], still = (tr) => !tr.moves.length && !tr.faces.length && !tr.shows.length && tr.start.visible && !poseDef(tr.gestures.at(-1)?.kind ?? tr.start.gesture?.kind)?.hold;
      const near = (id) => Math.hypot(state.figures[id].pos[0] - state.figures[b.say].pos[0], state.figures[id].pos[2] - state.figures[b.say].pos[2]);
      const crowd = ids.filter((id) => PLAYERS.includes(id) && id !== b.say && state.figures[id].visible && near(id) < 16);
      if (who && still(who) && crowd.length) who.faces.push({ t0: 0, time: 0.4, to: crowd.length > 1 ? crowd : crowd[0] });
      for (const id of crowd) if (still(beat.tracks[id])) beat.tracks[id].faces.push({ t0: 0, time: 0.4, to: b.say });
      if (who && !who.gestures.length && !who.start.gesture) who.talk = true;
    }

    // Blockgruppen
    for (const [id, v] of Object.entries(b.build ?? {})) {
      const o = v === true ? {} : v, s = state.blocks[id], time = o.time ?? 0, t0 = o.start ?? 0;
      const order = orderCells(groups[id].cells, o.order ?? 'liste');
      beat.builds[id] = { t0, time: o.order === 'zugleich' ? 0 : time, from: s.to, to: o.to ?? 'real', order };
      until(t0 + time);
      if (o.sound) {
        const n = o.order === 'zugleich' || !time ? 1 : Math.min(order.length, Math.ceil(time / 0.16));
        for (let i = 0; i < n; i++) beat.events.push({ t: t0 + (n > 1 ? (i / n) * time : 0), type: 'sound', name: o.sound, pos: groups[id].cells[order[Math.floor((i / n) * order.length)]]?.pos ?? null, gain: n > 1 ? 0.6 : 1 });
      }
    }

    // Klänge, Himmel, Wetter, Blende, Titel, Licht, Teilchen
    for (const s of listOf(b.sound)) { const o = typeof s === 'string' ? { name: s } : s; beat.events.push({ t: o.start ?? 0, type: 'sound', name: o.name, at: o.at, gain: o.gain ?? 1 }); until((o.start ?? 0) + 0.2); }
    if (b.sky !== undefined) { beat.sky = b.sky === null ? null : { from: state.sky ?? env.minute ?? 720, to: b.sky.hour * 60, time: b.sky.time ?? 0 }; until(b.sky?.time ?? 0); }
    if (b.weather !== undefined) {
      const w = b.weather === null ? null : typeof b.weather === 'string' ? { kind: b.weather } : b.weather;
      beat.weather = w && { kind: w.kind, strength: w.strength ?? 1, time: w.time ?? 0, from: state.weather?.kind === w.kind ? state.weather.strength : 0 };
      until(w?.time ?? 0);
    }
    if (b.fade !== undefined) { const o = isObj(b.fade) ? b.fade : { to: b.fade }; beat.fade = { to: o.to, t0: o.start ?? 0, time: o.time ?? (o.to === 'weiss' ? 1 : 0.6) }; until(beat.fade.t0 + beat.fade.time); }
    if (b.title !== undefined) { const o = isObj(b.title) ? b.title : { text: b.title }; beat.title = { text: o.text, sub: o.sub ?? '', low: o.low === true, t0: o.start ?? 0.4, time: o.time ?? 3.4 }; until(beat.title.t0 + beat.title.time); }
    beat.light = b.light === undefined ? state.light.map((l) => ({ ...l, fresh: false })) : listOf(b.light).map((l) => ({ ...l, fresh: true }));
    if (b.light !== undefined) for (const l of listOf(b.light)) until((l.start ?? 0) + (l.time ?? 0));
    beat.beacon = b.beacon === undefined ? state.beacon : b.beacon;
    beat.particles = listOf(b.particles).map((p, i) => ({ ...p, id: `p${index}.${i}` }));
    for (const p of beat.particles) if (p.time !== undefined) until((p.start ?? 0) + p.time);
    beat.music = b.music ?? state.music;

    // Text und Stimme
    if (b.text) {
      const text = addressText(b.text, env.names ?? {});
      const plan = planOf(text, voiceOf(b.say));
      beat.text = { who: b.say ?? null, name: b.as ?? (b.say ? nameOf(b.say) : ''), unseen: b.as !== undefined, text, plan, voiced: !!b.say && !PLAYERS.includes(b.say) };
    }

    // Kamera: eigene Einstellungen nacheinander, sonst hält die letzte weiter
    const cams = listOf(b.camera);
    beat.shots = [];
    let at = 0;
    cams.forEach((c, i) => {
      const last = i === cams.length - 1, time = shotTime(c, last);
      const s = { shot: { ...c, memo: {} }, begin: at, no: ++shotNo, blend: c.blend ?? 0, origin: index };
      beat.shots.push(s);
      if (time !== null) { at += time; until(at); }
    });
    if (!beat.shots.length && state.camera) beat.shots.push({ ...state.camera, begin: 0, lead: state.camera.lead + state.camera.span, blend: 0, kept: true });
    if (!beat.shots.length) throw new Error(`Szene ${scene.id}: beats[${index}] hat keine Kamera`);

    if (!beat.text && !b.choice && motion < 0.05) motion = 2.5;               // nur ein Standbild
    beat.motion = motion;
    beat.dur = Math.max(motion, beat.text ? beat.text.plan.dur + (beat.stop ? 0 : readTime(beat.text.text)) : 0);
    beat.shots.forEach((s, i) => { s.span = (beat.shots[i + 1]?.begin ?? beat.dur) - s.begin; s.lead ??= 0; s.shot.span ??= s.span; });
    beat.events.sort((x, y) => x.t - y.t);
    beat.warm = {};
    out.beats.push(beat);

    // Endstand des Abschnitts ist der Anfang des nächsten
    const T = beat.dur, end = stateOf(out, beat, T);
    const lastShot = beat.shots.at(-1);
    state = {
      figures: Object.fromEntries(ids.map((id) => {
        const f = end.byId[id], tr = beat.tracks[id];
        return [id, { pos: f.pos, yaw: f.yaw, visible: f.visible, held: tr.held, thread: tr.thread, free: tr.start.free, gesture: f.gesture ? { kind: f.gesture.kind, age: f.gesture.age, target: f.gesture.raw, prev: f.gesture.prev } : null }];
      })),
      camera: { shot: lastShot.shot, no: lastShot.no, span: lastShot.span, lead: lastShot.lead, origin: lastShot.origin },
      music: beat.music, light: beat.light, beacon: beat.beacon,
      fade: end.fade, sky: end.sky, weather: end.weather,
      blocks: Object.fromEntries(Object.entries(state.blocks).map(([id, s]) => [id, beat.builds[id] ? { from: beat.builds[id].to, to: beat.builds[id].to } : s])),
      props: Object.fromEntries(Object.entries(nowProps).map(([id, p]) => {
        const { motion: m, from, since, ...rest } = p;
        if (Array.isArray(rest.glow)) rest.glow = rest.glow[1];
        if (p.kind === 'lichtstrom' && m) return [id, { ...rest, at: p.at, motion: { ...m, t0: m.t0 - T }, age0: (p.age0 ?? 0) + T - (since ?? 0) }];   // die Spur bleibt
        return [id, { ...rest, at: m ? m.to : p.at, age0: (p.age0 ?? 0) + T - (since ?? 0), spin0: (p.spin0 ?? 0) + (p.turn ?? 0) * T }];
      })),
    };
  });

  function pick(p) { return Object.fromEntries(PROP_KEEP.filter((k) => p[k] !== undefined).map((k) => [k, p[k]])); }
  function motionOf(p) { return { to: p.to, via: listOf(p.via), t0: p.start ?? 0, time: p.time ?? 2, ease: p.ease ?? 'sanft' }; }
  function propPos(p, t, at) {
    const a = point(p.at, at);
    if (!p.motion || t <= p.motion.t0) return a;
    const path = propPath(p, at);
    return pathAt(path, path.length * easeOf(p.motion.ease, p.motion.time > 0 ? (t - p.motion.t0) / p.motion.time : 1));
  }
  function propPath(p, at) { return curveOf([point(p.at, at), ...p.motion.via.map((v) => point(v, at)), point(p.motion.to, at)], 12); }
  out.propPos = propPos;
  out.propPath = propPath;
  return out;
}

const timeAt = (m, d) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const k = (lo + hi) / 2; if (easeOf(m.ease, k) * m.path.length < d) lo = k; else hi = k; } return hi * m.time; };
/** glow: [von, bis] gleitet über time des Gegenstands, sonst über den ganzen Abschnitt. */
const glowAt = (beat, id, p, t) => { const o = beat.raw.props?.[id], t0 = o?.start ?? 0; return p.glow[0] + (p.glow[1] - p.glow[0]) * smooth((t - t0) / Math.max(0.01, o?.time ?? beat.motion)); };
function orderCells(cells, order) {
  const list = cells.map((_, i) => i), mid = [0, 1, 2].map((a) => cells.reduce((s, c) => s + c.pos[a], 0) / Math.max(1, cells.length));
  const d = (i) => Math.hypot(...cells[i].pos.map((v, a) => v - mid[a]));
  if (order === 'zurueck') return list.reverse();
  if (order === 'unten') return list.sort((a, b) => cells[a].pos[1] - cells[b].pos[1] || a - b);
  if (order === 'oben') return list.sort((a, b) => cells[b].pos[1] - cells[a].pos[1] || a - b);
  if (order === 'mitte') return list.sort((a, b) => d(a) - d(b) || a - b);
  return list;
}

// ---------- Figuren zu einem Zeitpunkt ----------
function posAt(c, beat, id, t) {
  const rider = beat.riderAt(id, t);
  if (rider) return rider;
  const tr = beat.tracks[id];
  let pos = tr.start.pos;
  for (const s of tr.shows) if (t >= s.t) pos = s.pos;
  for (const m of tr.moves) if (t >= m.t0) pos = pathAt(m.path, m.path.length * easeOf(m.ease, (t - m.t0) / m.time));
  return pos;
}
function yawAt(c, beat, id, t) {
  const tr = beat.tracks[id];
  let yaw = tr.start.yaw;
  for (const s of tr.shows) if (t >= s.t) yaw = s.yaw;
  for (const m of tr.moves) if (t >= m.t0) {
    const s = m.path.length * easeOf(m.ease, (t - m.t0) / m.time), dir = pathYaw(m.path, s) ?? yaw;
    yaw += turn(yaw, dir) * smooth((t - m.t0) / 0.3);
    if (m.endYaw !== null && t > m.t0 + m.time) yaw += turn(yaw, m.endYaw) * smooth((t - m.t0 - m.time) / 0.45);
  }
  for (const f of tr.faces) if (t > f.t0) {
    const goal = typeof f.to === 'number' ? f.to * DEG : (() => { const a = posAt(c, beat, id, t), p = c.point(f.to, (x) => posAt(c, beat, x, t)); return Math.hypot(p[0] - a[0], p[2] - a[2]) > 0.15 ? yawTo(a, p) : yaw; })();
    yaw += turn(yaw, goal) * smooth((t - f.t0) / Math.max(0.01, f.time));
  }
  return yaw;
}
function figureAt(c, beat, id, t) {
  const tr = beat.tracks[id], pos = posAt(c, beat, id, t), yaw = yawAt(c, beat, id, t);
  let visible = tr.start.visible;
  const flips = [...tr.shows.map((s) => [s.t, true]), ...tr.hides.map((h) => [h, false])].sort((a, b) => a[0] - b[0]);
  for (const [at, v] of flips) if (t >= at) visible = v;
  const moving = tr.moves.some((m) => t > m.t0 && t < m.t0 + m.time);
  let g = tr.start.gesture ? { kind: tr.start.gesture.kind, age: tr.start.gesture.age + t, raw: tr.start.gesture.target, prev: tr.start.gesture.prev } : null;
  const alive = (x) => { const def = x && poseDef(x.kind); return !!def && (x.life !== undefined && x.life !== null ? x.age < x.life : def.ticks ? x.age < def.ticks / 20 : true); };
  if (g && !alive(g)) g = null;
  if (g && moving && !poseDef(g.kind)?.walk) g = null;                                // gehen beendet Sitzen und Tanzen, nicht das Tragen
  for (const x of tr.gestures) if (t >= x.t0) { const prev = g?.kind === 'sprechen' ? g.prev : g?.kind ?? null; g = x.kind ? { kind: x.kind, age: t - x.t0, raw: x.target, life: x.life, prev } : null; if (g && !alive(g)) g = null; }
  if (!g && tr.talk && beat.text && t < beat.text.plan.dur) g = { kind: 'talk', age: t };
  if (g?.raw !== undefined) g.target = c.lookPoint(g.raw, (x) => posAt(c, beat, x, t));
  if (g?.kind === 'hug') { const other = Object.keys(beat.tracks).find((x) => x !== id && (beat.tracks[x].gestures.at(-1)?.kind === 'hug' || beat.tracks[x].start.gesture?.kind === 'hug') && Math.hypot(...posAt(c, beat, x, t).map((v, i) => v - pos[i])) < 2.6); if (other) g.with = other; }
  return { id, pos, yaw, visible, moving, gesture: g, held: tr.held, thread: tr.thread ? c.lookPoint(tr.thread, (x) => posAt(c, beat, x, t)) : null, height: c.heightOf(id),
    speaking: beat.text?.who === id && t < beat.text.plan.dur };
}

/** Himmel, Wetter, Blende und Figuren zu einem Zeitpunkt (auch für den Endstand beim Auflösen). */
function stateOf(c, beat, t) {
  const byId = {};
  for (const id of Object.keys(beat.tracks)) byId[id] = figureAt(c, beat, id, t);
  let sky = beat.start.sky;
  if (beat.sky === null) sky = null; else if (beat.sky) sky = beat.sky.time > 0 ? beat.sky.from + (beat.sky.to - beat.sky.from) * smooth(t / beat.sky.time) : beat.sky.to;
  let weather = beat.start.weather;
  if (beat.weather === null) weather = null;
  else if (beat.weather) { const w = beat.weather; weather = { kind: w.kind, strength: w.time > 0 ? w.from + (w.strength - w.from) * smooth(t / w.time) : w.strength }; }
  let fade = beat.start.fade, white = 0;
  if (beat.fade && t >= beat.fade.t0) {
    const k = beat.fade.time > 0 ? (t - beat.fade.t0) / beat.fade.time : 1;
    if (beat.fade.to === 'weiss') white = k < 0.12 ? k / 0.12 : Math.max(0, 1 - smooth((k - 0.12) / 0.88));
    else { const goal = beat.fade.to === 'zu' ? 1 : 0; fade += (goal - fade) * smooth(k); }
  }
  return { byId, sky, weather, fade, white };
}

export function sceneAt(c, index, time, { aspect = 1.6, full = false } = {}) {
  const beat = c.beats[index];
  if (!beat || beat.off) throw new Error(`Szene ${c.scene.id}: Abschnitt ${index} gibt es hier nicht`);
  const t = Math.max(0, time), reduced = c.env.reduced === true;
  const st = stateOf(c, beat, t);

  // Kamera
  const frameOf = (when) => {
    const memo = new Map(), at = (id) => { let p = memo.get(id); if (!p) { p = posAt(c, beat, id, when); memo.set(id, p); } return p; };
    return {
      point: (v) => c.point(v, at), look: (v) => c.lookPoint(v, at),
      fig: (id) => (Object.hasOwn(beat.tracks, id) ? { pos: at(id), yaw: yawAt(c, beat, id, when), height: c.heightOf(id) } : null),
      get figs() { return Object.keys(beat.tracks).filter((id) => figureAt(c, beat, id, when).visible).map((id) => ({ id, pos: at(id), height: c.heightOf(id) })); },
    };
  };
  const { world } = c.env;
  const blocked = (x, y, z) => { const { min, max } = world.bounds; if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2] || y < min[1] || y >= max[1]) return y < min[1]; return world.getIndex(x, y, z) !== 0; };
  const cameraOf = (b, s, when) => {
    // Eine weiterlaufende Einstellung hat ihre Seite und Blickrichtung in ihrem eigenen Abschnitt gewählt. Der rechnet sie zuerst, damit
    // ein Sprung mitten in die Szene dasselbe Bild ergibt wie der Weg dorthin.
    const home = c.beats[s.origin];
    if (s.kept && !home.warm[`${s.no}|${aspect.toFixed(2)}`]) sceneAt(c, s.origin, home.dur, { aspect });
    if (!s.kept) { b.warm[s.no] ??= frameOf(Math.max(b.motion, s.begin + s.span)); b.warm[`${s.no}|${aspect.toFixed(2)}`] = true; }
    return shotCamera(s.shot, s.lead + when - s.begin, { aspect, reduced, raycast: c.env.raycast ?? null, blocked, at: (u) => frameOf(u - s.lead + s.begin), settled: home.warm[s.no] });
  };
  let k = 0;
  while (k < beat.shots.length - 1 && t >= beat.shots[k + 1].begin) k += 1;
  const s = beat.shots[k], u = t - s.begin;
  let camera = cameraOf(beat, s, t);
  let dip = 0;
  if (!s.kept && s.blend > 0 && u < s.blend) {
    // weicher Übergang: aus dem letzten Bild der Einstellung davor
    const before = k > 0 ? cameraOf(beat, beat.shots[k - 1], s.begin) : previousCamera(c, index, aspect);
    if (before) { if (reduced) dip = 1 - smooth(u / 0.4); else camera = mixCamera(before, camera, smooth(u / s.blend)); }
  } else if (reduced && !s.kept && u < 0.4 && (s.no > 1)) dip = 1 - smooth(u / 0.4);

  const figures = Object.values(st.byId);
  const at = (id) => st.byId[id].pos;
  const text = beat.text ? (() => {
    const shown = full ? beat.text.text.length : Math.min(beat.text.text.length, shownAt(beat.text.plan, t));
    return { who: beat.text.who, name: beat.text.name, text: beat.text.text, shown, done: shown >= beat.text.text.length, voiced: beat.text.voiced, unseen: beat.text.unseen };
  })() : null;
  const props = [];
  for (const [id, p] of Object.entries(beat.allProps)) {
    if ((p.from ?? 0) > t) continue;
    const pos = c.propPos(p, t, at), m = p.motion, moving = !!m && t > m.t0 && t < m.t0 + m.time;
    const prev = moving ? c.propPos(p, Math.max(m.t0, t - 0.1), at) : pos;
    props.push({ id, ...Object.fromEntries(Object.entries(p).filter(([key]) => PROP_KEEP.includes(key))), ...(p.tie ? { tie: c.point(p.tie, at) } : {}), ...(Array.isArray(p.glow) ? { glow: glowAt(beat, id, p, t) } : {}), pos, age: (p.age0 ?? 0) + t - (p.since ?? 0), yaw: ((p.yaw ?? 0) + (p.spin0 ?? 0) + (p.turn ?? 0) * t) * DEG, vel: moving ? pos.map((v, i) => (v - prev[i]) / 0.1) : [0, 0, 0],
      ...(p.kind === 'lichtstrom' && m ? { pos: c.point(p.at, at), path: c.propPath(p, at).points, k: easeOf(m.ease, m.time > 0 ? (t - m.t0) / m.time : 1) } : {}) });
  }
  for (const p of beat.particles) {
    const age = t - (p.start ?? 0);
    if (age < 0 || (p.time !== undefined && age > p.time + 1.5)) continue;
    props.push({ id: p.id, kind: 'teilchen', mode: p.kind, pos: c.point(p.at, at), age, life: p.time ?? HOLD_FOREVER, count: p.count, radius: p.radius, color: p.color, size: p.size, yaw: 0, vel: [0, 0, 0] });
  }
  const blocks = Object.entries(c.groups).map(([id, g]) => {
    const b = beat.builds[id], s0 = beat.start.blocks[id];
    if (!b) return { id, cells: g.cells, order: null, n: 0, from: s0.to, to: s0.to };
    const n = t < b.t0 ? 0 : b.time > 0 ? Math.min(b.order.length, Math.ceil(((t - b.t0) / b.time) * b.order.length)) : b.order.length;
    return { id, cells: g.cells, order: b.order, n, from: b.from, to: b.to };
  });
  const title = beat.title && t >= beat.title.t0 && t <= beat.title.t0 + beat.title.time
    ? { text: beat.title.text, sub: beat.title.sub, low: beat.title.low, alpha: Math.min(1, smooth((t - beat.title.t0) / 0.6), smooth((beat.title.t0 + beat.title.time - t) / 0.6)) } : null;
  return {
    index, t, camera, shot: s.no, cut: s.blend > 0 ? false : !s.kept,
    figures, text, title, fade: { black: Math.max(st.fade, dip), white: st.white },
    sky: st.sky === null ? null : { minute: ((st.sky % 1440) + 1440) % 1440 }, weather: st.weather, music: beat.music,
    blocks, props, beacon: beat.beacon ? c.lookPoint(beat.beacon, at) : null,
    lights: beat.light.map((l) => ({ pos: c.point(l.at, at), radius: l.radius ?? 8, strength: (l.strength ?? 0.9) * (l.fresh && l.time ? smooth((t - (l.start ?? 0)) / l.time) : l.fresh && t < (l.start ?? 0) ? 0 : 1) })),
    choice: beat.choice, done: t >= beat.dur, dur: beat.dur, motion: beat.motion, stop: beat.stop,
  };
}
/** Letztes Bild vor dem Abschnitt, für einen weichen Übergang über die Abschnittsgrenze. */
function previousCamera(c, index, aspect) {
  const key = `${index}|${aspect.toFixed(2)}`;
  if (!c.cache.has(key)) {
    let i = index - 1;
    while (i >= 0 && c.beats[i].off) i -= 1;
    c.cache.set(key, i < 0 ? null : sceneAt(c, i, c.beats[i].dur, { aspect }).camera);
  }
  return c.cache.get(key);
}

export function blockOverlay(state) {
  const out = [];
  for (const g of state.blocks) {
    const show = (cell, kind) => (kind === 'show' ? cell.show : kind === 'real' ? null : kind);
    if (!g.order) { for (const cell of g.cells) out.push([cell.pos, show(cell, g.to)]); continue; }
    g.order.forEach((i, k) => out.push([g.cells[i].pos, show(g.cells[i], k < g.n ? g.to : g.from)]));
  }
  return out;
}

export function sceneFocus(c) {
  const beat = c.beats.find((b) => !b.off);
  const ids = Object.keys(c.scene.cast).filter((id) => PLAYERS.includes(id));
  const list = (ids.length ? ids : Object.keys(c.scene.cast)).map((id) => beat.tracks[id].start.pos);
  return [0, 1, 2].map((i) => list.reduce((s, p) => s + p[i], 0) / list.length);
}
