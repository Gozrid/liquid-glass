// scenes.js — Glimmertal: Auslöser, Zustimmungen und Gedächtnis der Szenen. Vertrag: technik.md 17.8.
//
// Rein: kein DOM, kein Zufall, keine Wanduhr. Die Gastgeberin fragt due nach jeder Revision und sendet die Aktionen. Alles Weitere sind
// Regeln wie jede andere Aktion: eine Revision, ein Eintrag im Journal, derselbe Stand auf beiden Geräten. Deshalb übersteht eine laufende
// Szene Neuladen, Verbindungsabbruch und den Wechsel der Gastgeberin. Szenen ändern weder Blöcke noch Inventar noch Kapitel. Einzige Wirkung
// auf den Spielstand ist der Ortswechsel vor der Szene (Ergebnisfeld move).
//
// Datensätze
//   scene.meta = { run, known: [id…] }      laufende Nummer der letzten Szene · Szenen, die diese Welt schon kennt
//   scene.main = { id, run, beat, who: [actorId…], far, moved, open, dark, there, next, skip: [actorId…] }   die laufende Szene; fehlt sonst
//   sceneSeen[id] = { day, how }            how: 'gespielt' | 'uebersprungen' | 'alt' | 'aus' | 'fehler'
//   Fehlen sie (Welt vor Fassung 1.1), vermerkt scene.sync jede Szene, deren Auslöser schon gilt, als 'alt'. Sie steht im Tagebuch und
//   spielt nie von selbst. Dasselbe gilt für Szenen, die eine spätere Fassung mitbringt.
//
// Aktionen (Ablehnungen: invalid, locked, not_needed, not_ready, no_room, nothing_there)
//   scene.sync { off? }                     neue Szenen kennenlernen; off: true vermerkt auch die gerade fälligen als 'aus'
//   scene.start { sceneId, who, probe? }    beginnt eine fällige Szene; who: wer zustimmen muss (allein: nur eine). probe: ohne Auslöser
//   scene.resume { who }                    nach Neuladen oder Rückkehr: Anfang des laufenden Abschnitts, alle Meldungen neu
//   scene.ready { run, stage }              'dunkel': mein Bild ist schwarz (nur bei far, danach versetzt die Regel die Entfernten) ·
//                                           'da': die Umgebung ist geladen. Haben alle gemeldet, gilt open
//   scene.next { run, beat }                Abschnitt gesehen. Abschnitte ohne Text rücken mit der ersten Meldung vor, Text mit der letzten,
//                                           eine Entscheidung, sobald ihr Kapitelschritt erledigt ist. Nach dem letzten endet die Szene
//   scene.skip { run, on }                  Zustimmung zum Überspringen setzen oder zurücknehmen; mit allen endet die Szene
//   scene.fail { run }                      die Szene ist fehlerhaft und endet
//
// createSceneRules({ scenes, anchor, places }) → { rules, due(state, village), ahead(state, village), holds(scene, state, village), scene(id) }
//   scenes  aufgelöste Liste (scene/format.js · sceneList) · anchor(placeId, id) → Zelle oder null · places [{ origin, place }…]
//   due → id oder null    die nächste fällige Szene; null, solange eine läuft oder eine Figur schläft oder gefallen ist
//   ahead → boolean       eine Szene läuft oder ist fällig: Der Abspann wartet. due allein genügt dafür nicht, zwischen zwei Szenen zeigt ein
//                         Gerät für ein Bild keine, obwohl die nächste schon läuft

import { hasFields } from './building.js';
import { clockFor, dayLengthOf } from './clock.js';
import { travelCells } from './story.js';
import { villageFestival } from './village.js';
import { mapGrid, seenOf, isSeen } from './map.js';
import { PLAYERS, beatHolds, isStop, nextBeat, whenHolds } from '../scene/format.js';
import { SIDE_END } from '../content/people/index.js';

export const FAR = 24;                    // Blöcke zum Szenenort, ab denen eine Figur versetzt wird
export const CLOSE = 2.5;                 // dasselbe für Szenen mit Entscheidung
export const FRESH = 1200;                // Schritte (eine Minute), in denen eine Welt als neu gilt
export const HUG_REST = 24;               // Schritte nach dem gemeinsamen Umarmen, bis dessen Szene beginnt
const FEST_NEAR = 9;
const BUILD_FROM = 18 * 60;               // G25: Szene eines Baus am Abend, am Ort der Szene
const deny = (reason) => ({ reject: reason });
const put = (collection, id, value) => ({ collection, id, value });
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const plus = (list, id) => [...new Set([...(list ?? []), id])].sort();

export function createSceneRules({ scenes, anchor, places }) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  const boxOf = (id) => places.find(({ place }) => place.id === id) ?? null;
  const inside = (pos, box, pad = 0) => pos.every((v, i) => v >= box.origin[i] - pad && v < box.origin[i] + box.place.size[i] + pad);
  const dayOf = (state) => clockFor(dayLengthOf(state.records)).timeOf(state.clock?.tick ?? 0).day;
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  /** Gemeinsame Umarmung, seit wenigstens HUG_REST Schritten: ihr Schritt, sonst null. */
  function hugOf(state) {
    const list = Object.entries(state.records.gesture ?? {}).filter(([, g]) => g?.kind === 'hug' && g.with);
    const pair = list.find(([id, g]) => state.records.gesture[g.with]?.with === id);
    const since = pair ? (state.clock?.tick ?? 0) - pair[1].tick : -1;
    return since >= HUG_REST && since < HUG_REST + 60 ? pair[1].tick : null;
  }
  /** Gilt der Auslöser gerade? village = { marketAt() } oder null */
  function holds(scene, state, village = null) {
    const a = scene.after, r = state.records;
    if (!whenHolds(scene.when, r)) return false;
    if (a.chapter) return !!r.story?.[a.chapter]?.done?.includes(a.step);
    if (a.scene) return !!r.sceneSeen?.[a.scene];
    if (a.side) return r.sideStory?.[a.side]?.step === SIDE_END;
    if (a.world) return !!r.story?.prolog && !r.story.prolog.done?.length && (state.clock?.tick ?? 0) < FRESH;
    if (a.hug) return hugOf(state) !== null;
    const actors = Object.values(state.actors ?? {});
    if (a.region) { const box = boxOf(a.region); return !!box && actors.some((x) => inside(x.pos, box)); }
    if (a.festival) {
      // mit dem gemeinsamen Moment (G21), nicht schon beim Betreten des Platzes
      const fest = villageFestival(state.clock?.tick ?? 0, r), saved = r.villageFestival?.[fest?.id], market = village?.marketAt?.();
      return !!fest?.after?.visited && fest.season === a.festival && Number.isSafeInteger(saved?.shared) && saved.day === dayOf(state) && !!market && actors.some((x) => dist(x.pos, market) <= FEST_NEAR);
    }
    if (a.build) {
      const spot = r.villageBuild?.[a.build] && spotOf(scene);
      return !!spot && clockFor(dayLengthOf(r)).timeOf(state.clock?.tick ?? 0).minute >= BUILD_FROM && actors.some((x) => dist(x.pos, spot) <= FEST_NEAR);
    }
    return false;
  }
  /** Lag der Auslöser schon hinter dieser Welt, bevor sie die Szene kannte? */
  function past(scene, state, seen) {
    const a = scene.after, r = state.records;
    if (a.hug || a.world) return a.world ? !(holds(scene, state)) : false;
    if (a.scene) return !!seen[a.scene];
    if (a.build) return !!r.villageBuild?.[a.build];
    if (a.festival) return !!r.story?.folgejahr?.done?.includes(`fest.${a.festival}`) || Object.values(r.villageFestival ?? {}).some((f) => f?.season === a.festival && f.after);
    if (a.region) {
      const chapter = a.region === 'himmelsinseln' ? 'finale' : a.region, box = boxOf(a.region);
      if (r.story?.[chapter]?.done?.some((step) => step !== 'auftakt')) return true;   // der Auftakt spielt in Lindhain (G4)
      if (!box || !state.bounds || !r.mapSeen?.main || r.mapSeen.main.places) return false;
      const grid = mapGrid(state.bounds), bits = seenOf(r, grid);
      return isSeen(a.region === 'himmelsinseln' ? bits.sky : bits.ground, grid, box.origin[0] + box.place.size[0] / 2, box.origin[2] + box.place.size[2] / 2);
    }
    // frei: Das Kapitel endete, bevor es diesen Schritt gab. Dann steht seine Szene im Tagebuch, statt nachträglich zu spielen.
    return a.chapter ? !!r.story?.[a.chapter]?.done?.includes(a.step) || r.story?.[a.chapter]?.step === 'frei' : holds(scene, state);
  }
  const fresh = (scene, state) => { const seen = state.records.sceneSeen?.[scene.id]; return !seen || (scene.repeat === 'tag' && seen.how !== 'alt' && seen.day !== dayOf(state)); };
  function due(state, village = null) {
    const r = state.records;
    if (r.scene?.main || !r.scene?.meta) return null;
    if (Object.keys(r.rest ?? {}).length || Object.values(r.fight ?? {}).some((f) => f?.down)) return null;
    return scenes.find((s) => r.scene.meta.known.includes(s.id) && fresh(s, state) && holds(s, state, village))?.id ?? null;
  }
  const ahead = (state, village = null) => !!state.records.scene?.main || due(state, village) !== null;

  // ---------- Regeln ----------
  const main = (ctx) => ctx.state.records.scene?.main ?? null;
  const finish = (ctx, m, how) => ({ records: [put('scene', 'main', null), put('sceneSeen', m.id, { day: dayOf(ctx.state), how })] });
  /** Zelle, zu der entfernte Figuren kommen: der Platz der Spielfiguren, sonst der erste Anker in cast. */
  function spotOf(scene) {
    const cell = (v) => {
      if (typeof v === 'string') { if (Object.hasOwn(scene.cast, v)) return null; const [p, id] = v.includes('/') ? v.split('/') : [scene.place, v]; return anchor(p, id); }
      if (Array.isArray(v) && Array.isArray(v[1])) { const c = cell(v[0]); return c && c.map((n, i) => n + Math.round(v[1][i])); }
      return null;
    };
    const order = [...PLAYERS.filter((id) => scene.cast[id]), ...Object.keys(scene.cast)];
    for (const id of order) { const c = scene.cast[id].at !== undefined ? cell(scene.cast[id].at) : null; if (c) return c; }
    return null;
  }
  // Eine Entscheidung sendet eine echte Kapitelaktion, dafür stehen beide wirklich am Ziel ihres Schritts
  const reachOf = (scene, records) => (scene.beats.some((b) => b.choice && beatHolds(b, records)) ? CLOSE : FAR);
  const farFrom = (scene, state, who) => { const c = spotOf(scene), limit = reachOf(scene, state.records); return c ? who.filter((id) => dist(state.actors[id].pos, [c[0] + 0.5, c[1], c[2] + 0.5]) > limit) : []; };
  const whoOk = (ctx, who) => Array.isArray(who) && who.length >= 1 && who.length <= 2 && new Set(who).size === who.length && who.every((id) => Object.hasOwn(ctx.state.actors, id));
  const begin = (ctx, scene, run, beat, who) => ({ id: scene.id, run, beat, who: [...who].sort(), far: farFrom(scene, ctx.state, who).length > 0, moved: false, open: false, dark: [], there: [], next: [], skip: [] });
  /** Prüft Szene, Nummer und Teilnahme. → { m, scene } oder { reject } */
  function running(ctx, { actorId, payload }) {
    const m = main(ctx);
    if (!m || payload.run !== m.run) return deny('not_needed');
    if (!m.who.includes(actorId)) return deny('locked');
    return { m, scene: byId.get(m.id) ?? null };
  }

  const rules = {
    'scene.sync'(ctx, { payload }) {
      if (!hasFields(payload, 'off' in payload ? ['off'] : [])) return deny('invalid');
      const r = ctx.state.records, meta = r.scene?.meta ?? null, known = new Set(meta?.known ?? []), records = [], seen = { ...(r.sceneSeen ?? {}) }, day = dayOf(ctx.state);
      for (const s of scenes) {
        const mark = (how) => { seen[s.id] = { day, how }; records.push(put('sceneSeen', s.id, seen[s.id])); };
        if (!known.has(s.id)) { known.add(s.id); if (!seen[s.id] && past(s, ctx.state, seen)) mark('alt'); }
        if (payload.off === true && !r.scene?.main && fresh(s, ctx.state) && !seen[s.id] && holds(s, ctx.state, ctx.config.village)) mark('aus');
      }
      const list = [...known].sort();
      if (!meta || list.length !== meta.known.length) records.unshift(put('scene', 'meta', { run: meta?.run ?? 0, known: list }));
      return records.length ? { records } : deny('not_needed');
    },
    'scene.start'(ctx, { payload }) {
      if (!hasFields(payload, 'probe' in payload ? ['sceneId', 'who', 'probe'] : ['sceneId', 'who']) || !whoOk(ctx, payload.who)) return deny('invalid');
      const scene = byId.get(payload.sceneId), meta = ctx.state.records.scene?.meta;
      if (!scene) return deny('nothing_there');
      if (main(ctx)) return deny('not_ready');
      if (payload.probe !== true && (!meta || !fresh(scene, ctx.state) || !holds(scene, ctx.state, ctx.config.village))) return deny('not_needed');
      const beat = nextBeat(scene, 0, ctx.state.records), run = (meta?.run ?? 0) + 1;
      if (beat >= scene.beats.length) return { records: [put('sceneSeen', scene.id, { day: dayOf(ctx.state), how: 'aus' })] };
      return { records: [put('scene', 'meta', { run, known: meta?.known ?? [] }), put('scene', 'main', begin(ctx, scene, run, beat, payload.who))], flush: true };
    },
    'scene.resume'(ctx, { payload }) {
      if (!hasFields(payload, ['who']) || !whoOk(ctx, payload.who)) return deny('invalid');
      const m = main(ctx), scene = m && byId.get(m.id);
      if (!m) return deny('not_needed');
      if (!scene) return finish(ctx, m, 'fehler');
      const beat = nextBeat(scene, m.beat, ctx.state.records), run = m.run + 1;
      if (beat >= scene.beats.length) return finish(ctx, m, 'gespielt');
      return { records: [put('scene', 'meta', { run, known: ctx.state.records.scene.meta?.known ?? [] }), put('scene', 'main', begin(ctx, scene, run, beat, payload.who))] };
    },
    'scene.ready'(ctx, action) {
      if (!hasFields(action.payload, ['run', 'stage']) || !['dunkel', 'da'].includes(action.payload.stage)) return deny('invalid');
      const { reject, m, scene } = running(ctx, action);
      if (reject) return deny(reject);
      if (m.open) return deny('not_needed');
      if (action.payload.stage === 'dunkel') {
        if (!m.far || m.moved) return deny('not_needed');
        const dark = plus(m.dark, action.actorId);
        if (dark.length < m.who.length) return { records: [put('scene', 'main', { ...m, dark })] };
        const far = farFrom(scene, ctx.state, m.who), all = Object.keys(ctx.state.actors);
        const taken = all.filter((id) => !far.includes(id)).map((id) => ctx.state.actors[id].pos.map(Math.floor));
        const cells = travelCells((p) => ctx.world.getBlock(...p), ctx.blocks, spotOf(scene), far.length + taken.length)
          ?? travelCells((p) => ctx.world.getBlock(...p), ctx.blocks, spotOf(scene), far.length) ?? [];
        const free = cells.filter((c) => !taken.some((t) => t[0] === c[0] && t[2] === c[2]));
        const use = free.length >= far.length ? free : cells;
        // Kein Platz am Szenenort (zugebaut): Die Szene läuft trotzdem, nur die Figuren bleiben, wo sie sind
        const move = use.length >= far.length && far.length ? Object.fromEntries(far.map((id, i) => [id, [use[i][0] + 0.5, use[i][1], use[i][2] + 0.5]])) : null;
        return { records: [put('scene', 'main', { ...m, dark, moved: true })], ...(move ? { move } : {}) };
      }
      if (m.far && !m.moved) return deny('not_ready');
      const there = plus(m.there, action.actorId);
      return { records: [put('scene', 'main', { ...m, there, open: there.length >= m.who.length })] };
    },
    'scene.next'(ctx, action) {
      if (!hasFields(action.payload, ['run', 'beat'])) return deny('invalid');
      const { reject, m, scene } = running(ctx, action);
      if (reject) return deny(reject);
      if (!scene) return finish(ctx, m, 'fehler');
      if (!m.open) return deny('not_ready');
      if (action.payload.beat !== m.beat) return deny('not_needed');
      const beat = scene.beats[m.beat], skipBeat = nextBeat(scene, m.beat, ctx.state.records) !== m.beat;
      const next = plus(m.next, action.actorId);
      if (beat.choice && !skipBeat) return deny('not_ready');
      if (isStop(beat, scene) && !skipBeat && next.length < m.who.length) return { records: [put('scene', 'main', { ...m, next })] };
      const to = nextBeat(scene, m.beat + 1, ctx.state.records);
      return to >= scene.beats.length ? finish(ctx, m, 'gespielt') : { records: [put('scene', 'main', { ...m, beat: to, next: [] })] };
    },
    'scene.skip'(ctx, action) {
      if (!hasFields(action.payload, ['run', 'on']) || typeof action.payload.on !== 'boolean') return deny('invalid');
      const { reject, m, scene } = running(ctx, action);
      if (reject) return deny(reject);
      const skip = action.payload.on ? plus(m.skip, action.actorId) : m.skip.filter((id) => id !== action.actorId);
      if (skip.length >= m.who.length || (action.payload.on && scene?.agree === false)) return finish(ctx, m, 'uebersprungen');
      return { records: [put('scene', 'main', { ...m, skip })] };
    },
    'scene.fail'(ctx, action) {
      if (!hasFields(action.payload, ['run'])) return deny('invalid');
      const { reject, m } = running(ctx, action);
      return reject ? deny(reject) : finish(ctx, m, 'fehler');
    },
  };
  return { rules: Object.freeze(rules), due, ahead, holds, past, scene: (id) => byId.get(id) ?? null };
}
/** Laufende Szene aus den Datensätzen (oder null), für Darstellung und Prüfungen. */
export const sceneState = (records) => (isObj(records?.scene?.main) ? records.scene.main : null);
