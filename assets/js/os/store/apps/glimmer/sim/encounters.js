// Glimmertal: Wächter. Kampf in Runden (Korrektur W2) und friedliche Antwort mit gemeinsamer Handlung (G10). Vertrag: technik.md 16.8.
//
// Rein: kein DOM, kein Zufall, keine Wanduhr. Der ganze Stand liegt im Kapiteldatensatz, das System merkt sich nichts: Laden und
// Gastgeberwechsel gehen mitten in jeder Phase genauso weiter.
//
// Datensatz story[kapitel].encounter = { hits, last, phase?, at?, dur?, target?, schale?, zones?, struck?, wrong?, calm? }
//   hits     gewonnene Runden. encounter.hits im Kapitel ist die nötige Zahl. Ein Stand aus 1.1 mit hits: 1 zählt als eine Runde
//   last     Figur des letzten Treffers · at  Uhr des Phasenbeginns oder des letzten Treffers in „offen“ (start: Beginn der Phase).
//            goHome in sim/creatures.js sperrt damit den Heimweg, deshalb schreibt jeder Schlag und jede Phase es
//   phase    'wartet' (oder ohne Angabe) bis beide stehen und da sind → 'ruhe' → 'warn' (Fläche steht fest) → Einschlag → 'offen' → 'ruhe' …
//   start, dur  Beginn und Dauer der laufenden Phase in Ticks · target Figur, die er ansieht · schale  Schaden, der diese Runde noch fehlt
//   zones    Gefahrenflächen: { kind: 'kreis', at: [x,y,z], r } | { kind: 'bahn', at, dir: [dx,dz], b, l }. Bleiben bis zur nächsten Ruhe stehen, damit
//            das Bild den Einschlag zeigen kann. Gefährlich sind sie nur im Augenblick des Einschlags
//   struck   wer in dieser offenen Phase getroffen hat, nur in der letzten Runde eines Wächters mit fight.beide
//   wrong    { choice, n }  letzte gemeinsame falsche Antwort, n zählt alle · calm  { n, from?, at? }  richtige Antwort, n von CALM_STEPS der
//            Handlung, from: Uhr, ab der sie zählt (CALM_WAIT nach Antwort oder Szene, damit man die Aufforderung liest), at: Uhr der Verneigung
//
// createGuardianSystem({ chapters, anchor }) → { id: 'guardian', run(ctx) }   nur bei der Gastgeberin, vor createCreatureSystem. Schreibt nur bei einem
//   Phasenwechsel, bei der Handlung alle CALM_EVERY Ticks, solange sie gelingt. Ruht, solange eine Szene läuft
// strikeRule(ctx, { actorId, weapon, encounter, progress, mark }) → { progress, won, records } oder { reject }   Schlag für story.strike:
//   invalid (unbekannte Waffe) · locked (gefallen) · no_tool · not_ready (nicht offen, er sieht die Figur an, oder vor dem Takt der Waffe) ·
//   out_of_reach (Auge bis Oberfläche der Figur) · no_sight. Reicht die Kraft nicht, zählt der Schlag als Hand und kostet nichts
// answered(progress, encounter, choice) → progress nach einer gemeinsamen Antwort
// switched(progress, peaceful) → progress nach dem Umschalten von „Friedlich“
// calmHolds(kind, { figures, records, mark }) → boolean   tun beide, was sie geantwortet haben? figures = [{ id, pos, yaw }] (genau zwei)
// encounterView(encounter, progress) → Sicht für HUD und Tagebuch · encounterText({ encounter, progress, votes, actorId, partner, peaceful }) → Satz oder ''
// guardianProps(chapters, records, anchor, tick) → [{ kind: 'guardian', id, chapterId, stepId, pos, hits, requiredHits, last, peaceful, look,
//     phase, start, dur, target, zones, both, struck, calm, wrong, age }…]   Wächterfiguren für Darstellung und Zielen
//     age: Sekunden seit Beginn der Phase oder der Verneigung zur Uhr tick · wrong: Zahl der gemeinsamen falschen Antworten
//     Ein Eintrag je spielbarem Kapitel, dessen aktueller Schritt agree: 'encounter' trägt und dessen Marke aufgelöst ist.
//     pos = Mitte der Markenzelle am Boden. Nach dem Sieg (oder der Handlung) entfällt er. both: Diesmal müssen beide treffen
// canStrike(guardian, actorId) → boolean · guardianLine(guardian, { actorId, partner, figures, down }) → Satz im Spielbild oder ''
// guardianFocus(guardian, figures) → [x,z] oder null   wohin er schaut: im Kampf zur Zielfigur, sonst zwischen beide
// guardianAt({ eye, dir, limit, guardians }) → Eintrag oder null    erste Wächterfigur im Blickstrahl (dir normiert). In „offen“ breiter (OPEN_RADIUS)
// inReach(guardian, eye, weapon) → boolean     ein Schlag reicht vom Auge bis zu seiner Oberfläche, wie in story.strike. Angewählt ist er schon ab 5 Blöcken
// inView(guardian, eye, ray) → boolean           nichts steht zwischen Auge und Oberfläche, wie in story.strike. ray(eye, way, far) → Treffer oder null
// strikeOf(guardian, weapon) → { kind: 'story.strike', payload } oder null („Friedlich“: Rätsel im Tagebuch)

import { GUARDIANS, weaponDef } from '../content/creatures.js';
import { lightsCell } from '../content/thread.js';
import { spend, energyOf } from './clock.js';
import { countOf, inventoryOf } from './inventory.js';
import { eyeOf, forwardOf } from './movement.js';
import { fightOf, isDown, mutOf } from './creatures.js';
import { canPlay, completeStep, isPeaceful, resolved, TEXT_MAX } from './story.js';

export const GUARDIAN_NEAR = 10;         // so nah an der Marke müssen beide sein
export const REST_TICKS = 24;            // Ruhe zwischen zwei Schlägen (1,2 s)
export const ZONE_EDGE = 0.15;           // so weit innerhalb der Fläche muss die Körpermitte liegen
export const CALM_EVERY = 10;
export const CALM_WAIT = 40;             // so lange zählt sie nach der Antwort oder ihrer Szene noch nicht (2 s)
export const CALM_STEPS = 6;             // drei Sekunden
export const CALM_BOW = 40;              // die Verneigung, danach folgt der nächste Schritt
export const GUARDIAN_RADIUS = 0.8;
export const OPEN_RADIUS = 1.2;
const TICKS_PER_SECOND = 20;
const DROP = 2.05;                       // tiefer unter der Marke steht niemand mehr am Platz: im Wasser am Steg oder von der Insel gefallen
const LEVEL = 3;                         // Höhe, bis zu der eine Fläche trifft

const id = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9_.-]{0,63}$/.test(value);
const isPos = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const isCell3 = (c) => Array.isArray(c) && c.length === 3 && c.every(Number.isSafeInteger);
const r2 = (v) => Math.round(v * 100) / 100 + 0;
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const footOf = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const PLAIN = GUARDIANS.steinwaechter;
export const guardianDef = (encounterId) => (Object.hasOwn(GUARDIANS, encounterId) ? GUARDIANS[encounterId] : PLAIN);
export const guardianHeight = (encounterId) => GUARDIANS[encounterId]?.height ?? 2.8;

export function checkEncounter(encounter) {
  if (!encounter || typeof encounter !== 'object' || Array.isArray(encounter)
    || Object.keys(encounter).some((key) => !['id', 'hits', 'choices', 'answer', 'fight'].includes(key))) return false;
  const { hits, choices, answer, fight } = encounter;
  return id(encounter.id) && Number.isSafeInteger(hits) && hits >= 2 && hits <= 100
    && Array.isArray(choices) && choices.length >= 2 && choices.length <= 8 && choices.every(id)
    && new Set(choices).size === choices.length && choices.includes(answer)
    && (fight === undefined || (typeof fight === 'string' && !!fight.trim() && fight.length <= TEXT_MAX));
}

// ---------------------------------------------------------------------------
// Kampf
// ---------------------------------------------------------------------------
/** Letzte Runde eines Wächters, den beide zugleich treffen müssen. */
const together = (encounter, hits) => guardianDef(encounter.id).fight.beide && hits + 1 >= encounter.hits;
const without = (progress, ...keys) => { const out = { ...progress }; for (const k of keys) delete out[k]; return out; };
const base = (progress) => ({ last: null, ...progress, hits: progress?.hits ?? 0 });
const other = (ids, actorId) => ids.find((x) => x !== actorId) ?? null;
const turnTo = (progress, phase, tick, dur = 0) => ({ ...without(progress, 'struck'), phase, start: tick, at: tick, dur });

/** Fläche der Runde: steht fest, sobald er ausholt. */
export function zonesOf(zone, mark, target, figures) {
  const at = (p) => p.map(r2), m = footOf(mark), circle = (p) => ({ kind: 'kreis', at: at([p[0], m[1], p[2]]), r: zone.r });     // am Boden, auch wenn jemand springt
  if (zone.kind === 'ring') return [circle(m)];
  if (zone.kind === 'kreise') return figures.map(({ pos }) => circle(pos));
  const { pos } = figures.find((f) => f.id === target);
  if (zone.kind === 'kreis') return [circle(pos)];
  const d = flat(pos, m), dir = d > 1e-3 ? [(pos[0] - m[0]) / d, (pos[2] - m[2]) / d] : [0, -1];
  return [{ kind: 'bahn', at: at(m), dir: dir.map((v) => Math.round(v * 1e4) / 1e4 + 0), b: zone.b, l: zone.l }];
}
/** Steht die Körpermitte tiefer als ZONE_EDGE in einer der Flächen? Springen hilft nicht. */
export const inZones = (zones, pos) => (zones ?? []).some((z) => {
  if (Math.abs(pos[1] - z.at[1]) > LEVEL) return false;
  if (z.kind === 'kreis') return flat(pos, z.at) < z.r - ZONE_EDGE;
  const dx = pos[0] - z.at[0], dz = pos[2] - z.at[2], along = dx * z.dir[0] + dz * z.dir[1];
  return along > ZONE_EDGE && along < z.l - ZONE_EDGE && Math.abs(dx * z.dir[1] - dz * z.dir[0]) < z.b - ZONE_EDGE;
});
const atPlace = (pos, mark) => { const m = footOf(mark); return isPos(pos) && flat(pos, m) <= GUARDIAN_NEAR && pos[1] > m[1] - DROP && pos[1] < m[1] + GUARDIAN_NEAR; };

/** Einschlag: Mut und Kraft jeder Figur in der Fläche. → { records, hit: Set } */
function impact(ctx, def, zones, figures) {
  const { records, clock: { tick } } = ctx.state, out = [], hit = new Set();
  for (const { id: actorId, pos } of figures) {
    if (!inZones(zones, pos)) continue;
    hit.add(actorId);
    const before = fightOf(records, actorId), mut = mutOf(before, tick) - 1, e = energyOf(ctx.state, actorId);
    out.push({ collection: 'fight', id: actorId, value: { ...before, mut: Math.max(0, mut), at: tick, hit: tick, ...(mut <= 0 ? { down: { tick, pos: pos.map(r2) } } : {}) } },
      { collection: 'energy', id: actorId, value: { value: Math.max(0, e.value - def.kraft), max: e.max } });
  }
  return { records: out, hit };
}

/** Eine Phase weiter oder null. */
function fightStep(ctx, encounter, progress, mark, figures) {
  const { records, clock: { tick } } = ctx.state, def = guardianDef(encounter.id).fight, ids = figures.map((f) => f.id);
  const e = base(progress), phase = e.phase ?? 'wartet', done = tick >= (e.start ?? tick) + (e.dur ?? 0);
  const ready = figures.every((f) => !isDown(records, f.id) && atPlace(f.pos, mark));
  const target = ids.includes(e.target) ? e.target : ids.includes(e.last) ? e.last : ids[0];
  const calmDown = (value, who) => ({ ...without(turnTo(value, 'ruhe', tick, REST_TICKS), 'zones'), target: who, schale: value.schale ?? def.schale });
  if (phase === 'wartet') return ready ? { progress: calmDown(e, target) } : null;
  if (!ready) return { progress: without(turnTo(e, 'wartet', tick), 'zones') };
  if (!done) return null;
  if (phase === 'ruhe') return { progress: { ...turnTo(e, 'warn', tick, def.warn), target, zones: zonesOf(def.zone, mark, target, figures) } };
  if (phase === 'warn') {
    const { records: out, hit } = impact(ctx, def, e.zones, figures);
    return { progress: turnTo(e, 'offen', tick, hit.has(target) ? def.kurz : def.offen), records: out };
  }
  return { progress: calmDown(e, other(ids, target)) };
}

/** Nächster Punkt der Figur zum Auge. */
const surface = (eye, m, height) => [0, 1, 2].map((i) => (i === 1 ? Math.max(m[1], Math.min(m[1] + height, eye[1])) : Math.max(m[i] - GUARDIAN_RADIUS, Math.min(m[i] + GUARDIAN_RADIUS, eye[i]))));

export function strikeRule(ctx, { actorId, weapon, encounter, progress, mark }) {
  const w = weaponDef(weapon);
  if (!w) return { reject: 'invalid' };
  const { records, clock: { tick } } = ctx.state, def = guardianDef(encounter.id).fight, e = base(progress);
  if (isDown(records, actorId)) return { reject: 'locked' };
  if (w.id !== null && countOf(inventoryOf(ctx.state, actorId), w.id) < 1) return { reject: 'no_tool' };
  const both = together(encounter, e.hits), before = fightOf(records, actorId) ?? { mut: mutOf(null, tick), at: tick };
  if (e.phase !== 'offen' || (e.target === actorId && !both)) return { reject: 'not_ready' };
  if (Number.isFinite(before.swing) && tick < before.swing + w.tempo) return { reject: 'not_ready' };
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY), to = surface(eye, footOf(mark), guardianHeight(encounter.id)), way = to.map((v, i) => v - eye[i]), d = Math.hypot(...way);
  if (d > w.reach) return { reject: 'out_of_reach' };
  if (typeof ctx.physics.raycast === 'function' && d > 0.1 && ctx.physics.raycast(ctx.world, eye, way, d - 0.05)) return { reject: 'no_sight' };
  const paid = spend(ctx.state, actorId, w.kraft), damage = !paid ? weaponDef(null).damage : w.damage || def.laterne;
  const schale = Math.max(0, (e.schale ?? def.schale) - damage), struck = both ? [...new Set([...(e.struck ?? []), actorId])].sort() : null;
  const out = [...(paid ? [paid] : []), { collection: 'fight', id: actorId, value: { ...before, swing: tick } }];
  if (schale > 0 || (both && struck.length < 2)) return { progress: { ...e, last: actorId, at: tick, schale, ...(struck ? { struck } : {}) }, won: false, records: out };
  const hits = e.hits + 1, ids = Object.keys(ctx.state.actors).sort();
  return { won: hits >= encounter.hits, records: out,
    progress: { ...without(turnTo(e, 'ruhe', tick, REST_TICKS), 'zones'), hits, last: actorId, target: other(ids, e.target), schale: def.schale } };
}

// ---------------------------------------------------------------------------
// Friedlich
// ---------------------------------------------------------------------------
export function answered(progress, encounter, choice) {
  const e = base(progress);
  return choice === encounter.answer ? { ...without(e, 'wrong'), calm: { n: 0 } } : { ...e, wrong: { choice, n: (e.wrong?.n ?? 0) + 1 } };
}
export const switched = (progress, peaceful) => (peaceful ? without(progress, 'phase', 'zones', 'start', 'dur', 'struck') : without(progress, 'calm'));

const level = (pos, m) => Math.abs(pos[1] - m[1]) <= LEVEL;
export function calmHolds(kind, { figures, records = {}, mark }) {
  if (figures.length !== 2 || !isCell3(mark)) return false;
  const m = footOf(mark), near = (r) => figures.every(({ pos }) => flat(pos, m) <= r && level(pos, m));
  const lit = figures.filter(({ id: who, pos }) => lightsCell(records.thread?.[who], pos, mark)).length;
  const [a, b] = figures.map(({ pos }) => [pos[0] - m[0], pos[2] - m[2]]), apart = flat(figures[0].pos, figures[1].pos);
  switch (kind) {
    case 'faden': return lit >= 1 && near(6);
    case 'faeden': return lit === 2;
    // Der Steg am Spiegelsee ist drei Blöcke breit: Von Kante zu Kante liegen zwischen den beiden nur gut zwei
    case 'seiten': return near(6) && apart >= 1.8 && a[0] * b[0] + a[1] * b[1] < -0.3 * Math.hypot(...a) * Math.hypot(...b);
    case 'nah': return near(3) && figures.every(({ yaw }, i) => { const v = [a, b][i], f = forwardOf(yaw), d = Math.hypot(...v); return d < 0.5 || (-v[0] * f[0] - v[1] * f[2]) / d >= 0.7; });
    case 'zusammen': return near(4) && apart <= 1.5;
    default: return false;
  }
}

/** Handlung nach der richtigen Antwort: zählt, verneigt sich, dann folgt der nächste Schritt. */
function calmStep(ctx, { chapter, step, rec, mark, anchor }, figures) {
  const { records, clock: { tick } } = ctx.state, { calm } = rec.encounter;
  if (Number.isFinite(calm.at)) {
    if (tick < calm.at + CALM_BOW || (tick - calm.at) % CALM_EVERY) return null;
    const out = completeStep(ctx, chapter, step, rec, mark, anchor);
    return out.reject ? null : { blocks: out.blocks, records: out.records };
  }
  // Solange die Szene zur Antwort läuft, ruht das System: Der erste Schritt hier liegt gleich dahinter
  if (!Number.isFinite(calm.from)) return { progress: { ...rec.encounter, calm: { ...calm, from: tick + CALM_WAIT } } };
  if (tick < calm.from || tick % CALM_EVERY || !calmHolds(guardianDef(step.encounter.id).riddle.calm.kind, { figures, records, mark })) return null;
  const n = calm.n + 1;
  return { progress: { ...rec.encounter, calm: { ...calm, n, ...(n >= CALM_STEPS ? { at: tick } : {}) } } };
}

// ---------------------------------------------------------------------------
// System
// ---------------------------------------------------------------------------
/** Laufende Begegnungen: [{ chapter, step, rec, mark }]. */
function running(chapters, records, anchor) {
  const list = (Array.isArray(chapters) ? chapters : Object.values(chapters ?? {})).filter((c) => c?.format === 2), byId = new Map(list.map((c) => [c.id, c]));
  return list.flatMap((chapter) => {
    const rec = records.story?.[chapter.id];
    if (!rec || !canPlay(chapter, byId, records)) return [];
    const step = chapter.steps.find((s) => s.id === rec.step);
    const mark = step?.agree === 'encounter' && step.encounter ? resolved(anchor, step.mark) : null;
    return isCell3(mark) ? [{ chapter, step, rec, mark, anchor }] : [];
  });
}

export function createGuardianSystem({ chapters, anchor = () => null }) {
  return Object.freeze({
    id: 'guardian',
    run(ctx) {
      const records = ctx.state.records ?? {};
      if (records.scene?.main) return null;
      const figures = Object.keys(ctx.state.actors).sort().map((who) => ({ id: who, ...ctx.state.actors[who] }));
      if (figures.length !== 2) return null;
      for (const run of running(chapters, records, anchor)) {
        const { chapter, step, rec, mark } = run;
        const next = !isPeaceful(records) ? fightStep(ctx, step.encounter, rec.encounter, mark, figures) : rec.encounter?.calm ? calmStep(ctx, run, figures) : null;
        if (!next) continue;
        if (!next.progress) return next;
        return { records: [{ collection: 'story', id: chapter.id, value: { ...rec, encounter: next.progress } }, ...(next.records ?? [])] };
      }
      return null;
    },
  });
}

// ---------------------------------------------------------------------------
// Anzeige
// ---------------------------------------------------------------------------
export const answerLabel = (encounterId, choice) => GUARDIANS[encounterId]?.riddle.answers[choice] ?? `${choice[0].toUpperCase()}${choice.slice(1)}`;
const replyOf = (encounterId, choice) => GUARDIANS[encounterId]?.riddle.wrong[choice] ?? 'Das war es nicht. Überlegt noch einmal gemeinsam.';

export function encounterView(encounter, progress) {
  if (!encounter) return null;
  const { name, dem } = guardianDef(encounter.id), hits = progress?.hits ?? 0;
  return {
    id: encounter.id, name, ask: `Wie helft ihr ${dem}?`,
    hits, last: progress?.last ?? null, requiredHits: encounter.hits, round: Math.min(hits + 1, encounter.hits),
    choices: [...encounter.choices], labels: Object.fromEntries(encounter.choices.map((c) => [c, answerLabel(encounter.id, c)])),
    wrong: progress?.wrong ? { ...progress.wrong } : null, calm: progress?.calm ? { ...progress.calm } : null,
  };
}

/** Text des Schritts, wo er nicht der des Kapitels ist: im Kampf der eigene, friedlich Handlung, Uneinigkeit oder Antwort des Wächters. */
export function encounterText({ encounter, progress, votes = {}, actorId, partner = '', peaceful = false }) {
  if (!peaceful) return encounter.fight ?? '';
  if (progress?.calm) return GUARDIANS[encounter.id]?.riddle.calm.text ?? '';
  const own = votes[actorId], their = Object.entries(votes).find(([who]) => who !== actorId)?.[1];
  if (own && their && own !== their) return `Ihr seid euch noch nicht einig: ${partner || 'Die andere'} will „${answerLabel(encounter.id, their)}“.`;
  const wrong = own && own === their && own !== encounter.answer ? own : progress?.wrong?.choice;   // Stand aus 1.1: beide gleich falsch
  return wrong ? `${guardianDef(encounter.id).name}: „${replyOf(encounter.id, wrong)}“` : '';
}

export function guardianProps(chapters, records = {}, anchor = () => null, tick = null) {
  const peaceful = isPeaceful(records);
  return running(chapters, records, anchor).map(({ chapter, step, rec, mark }) => {
    const e = rec.encounter ?? {}, hits = e.hits ?? 0, both = !peaceful && together(step.encounter, hits), phase = peaceful ? null : e.phase ?? 'wartet';
    return {
      kind: 'guardian', id: step.encounter.id, chapterId: chapter.id, stepId: step.id, pos: footOf(mark),
      hits, requiredHits: step.encounter.hits, last: e.last ?? null, peaceful, look: GUARDIANS[step.encounter.id] ?? null,
      phase, start: e.start ?? null, dur: e.dur ?? 0, target: phase && phase !== 'wartet' ? e.target ?? null : null, zones: peaceful ? [] : e.zones ?? [],
      both, struck: e.struck ?? [], calm: peaceful && e.calm ? { ...e.calm } : null, wrong: e.wrong?.n ?? 0,
      age: tick === null ? 0 : Math.max(0, tick - ((peaceful ? e.calm?.at : e.start) ?? tick)) / TICKS_PER_SECOND,
    };
  });
}
export const canStrike = (g, actorId) => !!g && g.phase === 'offen' && (g.both || g.target !== actorId);

/** Was jede im Kampf jetzt tun soll. figures = { [actorId]: { pos } }, down = { [actorId]: boolean } */
export function guardianLine(g, { actorId, partner = '', figures = {}, down = {} } = {}) {
  if (!g?.phase || down[actorId] || !figures[actorId] || flat(figures[actorId].pos, g.pos) > GUARDIAN_NEAR + 4) return '';
  const P = partner || 'Die andere', { er } = guardianDef(g.id), mine = g.target === actorId;
  if (g.phase === 'wartet') return `${er} wartet, bis ihr beide ${Object.values(down).some(Boolean) ? 'wieder steht' : 'da seid'}.`;
  if (g.phase === 'warn') return mine ? `${er} sieht dich an. Weg da!` : `${er} sieht ${partner || 'die andere'} an. Mach dich bereit.`;
  if (g.phase !== 'offen') return '';
  if (g.both) return g.struck.includes(actorId) && !g.struck.some((x) => x !== actorId) ? `Getroffen! Jetzt ist ${partner || 'die andere'} dran.` : 'Jetzt! Trefft das Licht beide.';
  return mine ? `${P} ist dran. Bleib in Bewegung.` : 'Jetzt! Triff das Licht.';
}

export function guardianFocus(g, figures = {}) {
  const goal = g.target && figures[g.target] ? [figures[g.target]] : Object.values(figures).filter((f) => flat(f.pos, g.pos) <= 24);
  return goal.length ? [0, 2].map((i) => goal.reduce((n, f) => n + f.pos[i], 0) / goal.length) : null;
}

export function guardianAt({ eye, dir, limit = 5, guardians = [] } = {}) {
  let best = null;
  let bestT = Infinity;
  for (const g of guardians) {
    const h = guardianHeight(g.id), radius = g.phase === 'offen' ? OPEN_RADIUS : GUARDIAN_RADIUS;
    let near = 0, far = limit;
    for (let i = 0; i < 3 && near <= far; i++) {
      const lo = g.pos[i] - (i === 1 ? 0 : radius);
      const hi = g.pos[i] + (i === 1 ? h : radius);
      if (Math.abs(dir[i]) < 1e-9) { if (eye[i] < lo || eye[i] > hi) far = -1; continue; }
      const a = (lo - eye[i]) / dir[i], b = (hi - eye[i]) / dir[i];
      near = Math.max(near, Math.min(a, b));
      far = Math.min(far, Math.max(a, b));
    }
    if (near <= far && near < bestT) { best = g; bestT = near; }
  }
  return best;
}

/** Reicht ein Schlag mit dieser Waffe vom Auge bis zu ihm? Dieselbe Strecke, nach der strikeRule entscheidet. */
export const inReach = (g, eye, weapon = null) => { const p = surface(eye, g.pos, guardianHeight(g.id)); return Math.hypot(...p.map((v, i) => v - eye[i])) <= weaponDef(weapon).reach; };

export const inView = (g, eye, ray) => { const way = surface(eye, g.pos, guardianHeight(g.id)).map((v, i) => v - eye[i]), d = Math.hypot(...way); return !(d > 0.1 && ray(eye, way, d - 0.05)); };

export const strikeOf = (g, weapon = null) => (g && !g.peaceful ? { kind: 'story.strike', payload: { chapterId: g.chapterId, stepId: g.stepId, weapon } } : null);
