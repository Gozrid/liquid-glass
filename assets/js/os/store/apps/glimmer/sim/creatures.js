// creatures.js — Glimmertal 7K: Schatten und Wesen entstehen, ziehen, berühren und vergehen; Kampfregeln, Fallen und Aufwachen.
// Eigentümer: Gefahr und Kampf (7K). Vertrag: technik.md 16.8, dazu 11.2 (Energie), 13 und 14 („Friedlich“), 15.1 (move).
//
// Rein: importiert Nachbarn aus sim/ und die Tabelle content/creatures.js. Kein Zufall, keine Wanduhr, kein DOM.
//
// Modell (gemeinsamer Zustand gegen Ableitung)
//   Gemeinsam sind nur Entscheidungen: ein Wesen entsteht, bekommt ein neues Wegstück, berührt, wird getroffen, vergeht.
//   Die Gastgeberin trifft sie im System 'creatures' höchstens einmal je COMBAT.THINK Ticks (2 s) und schreibt sie als eine
//   Revision. Wo ein Wesen zwischen zwei Entscheidungen steht, leitet jedes Gerät aus Datensatz und Uhr ab (creaturePose):
//   ein Wegstück { from, to, at, dur } läuft weich ab, danach wiegt das Wesen ruhig um sein Ziel. Ein Wesen ohne Figur in
//   seiner Nähe ändert nichts, die Nacht ohne Begegnung kostet also keine Revision. Mut kehrt aus der Uhr zurück (mutOf).
//
// Datensätze
//   creature[id] = { kind, home: [x,y,z], born, hp, until, leg?: { from, to, at, dur, arc? }, target?, rest?, wary?, touches?,
//                    hurt?, cave?, lit? }
//     id 'kind.tick.n' · home Ort beim Entstehen (Bau der Läufer) · until Ende der Lust ohne Begegnung · target Figur, der es
//     zuletzt galt · rest bis dahin berührt es nicht · wary Wegstücke am Rand eines Lichtkreises oder vor einer Wand · hurt Uhr des letzten
//     Treffers (Darstellung) · touches Berührungen bisher, nach COMBAT.TOUCHES hat es genug und vergeht mit dem nächsten
//     Wegstück · cave in einer Höhle entstanden (vergeht nicht im Morgengrauen)
//     · lit Überlegungen in Folge, bei denen ein Glimmerfaden auf das Lichtscheue leuchtet, bei COMBAT.LIT findet es heim (G16)
//     leg.yaw Blickrichtung eines Wegstücks auf der Stelle
//   fight[actorId] = { mut, at, swing?, carry?, hit?, down?: { tick, pos }, revived?: { by, tick } }
//     mut Mut zur Uhr at, dazu kehrt je COMBAT.MUT_REGEN Ticks einer zurück · swing letzter Schlag · carry gehaltenes Licht
//     hit Uhr der letzten Berührung (Darstellung, Klang) · down gefallen: Uhr und Fußpunkt · revived Wiederbelebung
//   Pos und Zeiten sind auf 1/100 gerundet, Schlüssel sortiert: beide Geräte schreiben und lesen dieselbe Form.
//
// createCreatureSystem({ marks }) → { id: 'creatures', run(ctx) }     System für die Gastgeberin (technik.md 11.2), nach daySystem
//   marks(records) → [{ pos, radius }…]   ruhige Kreise (storyMarks in sim/story.js, Korrektur W10): Wesen beachten Figuren darin nicht,
//   und keines entsteht dort. Ohne marks gibt es keine
// creatureStep(ctx, quiet = []) → { records } oder null                  reine Entscheidung zur Uhr ctx.state.clock.tick (wie run, ohne
//                                                            die Sperre „einmal je THINK“): Prüfungen und Messungen
// creatureConfig({ places, anchors }) → { home, safe, regions }   Datenteil für config.creatures (play.js)
//   places = [{ origin, place }] wie in play.js · anchors = [{ placeId, id, pos }] (world.anchors())
//   home   { 1: Zelle von weidenhang/spawn.1, 2: …spawn.2 } · safe [{ min, max }] Hofgrenze (kein Entstehen, Figuren darin beachtet kein Wesen, W6)
//   regions [{ id: Orts-ID, min, max }] Ortsboxen der Gegenden aus CREATURES.where
// combatRules = { 'combat.hit', 'combat.carry', 'combat.wake', 'travel.home' }   (eingefroren), die Partie ergänzt sie zu ihren Regeln
//   combat.hit { creatureId, weapon }   weapon Kennung aus WEAPONS oder null (Hand). Prüfreihenfolge:
//     invalid (Nutzdaten, unbekannte Waffe) · locked („Friedlich“, Figur gefallen) · no_tool (Waffe nicht im Bestand)
//     · nothing_there (Wesen fehlt) · not_needed (freundlich, siehe friendlyOf) · not_ready (vor swing + tempo) · out_of_reach (Auge bis Wesenmitte > reach)
//     · no_sight (Blickstrahl, braucht physics.raycast) · no_energy (Kraft je Schlag)
//     → Treffer an diesem Wesen (und bei area an allen im Umkreis, außer freundlichen): hp sinkt, Rückstoß, rest; bei 0 vergeht
//       es und lässt seine Beute (CREATURES.loot) der Figur, die den letzten Schlag setzt. fight.swing, energy, creature und inventory teilen eine Revision (flush).
//   combat.carry { itemId }   itemId aus CARRY_LIGHT oder null. invalid · no_material (nicht im Bestand). Bei „Friedlich“
//     und ohne Änderung angenommen ohne Datensatz. Schreibt fight.carry.
//   travel.home {}   „Zum Hof zurück“ (Korrektur W9), jederzeit und kostenlos: invalid · locked (gefallen, oder eine Szene läuft) · not_ready
//                    (eigene Berührung vor weniger als HOME_CALM Ticks, oder ein Wächterkampf: letzter Treffer vor höchstens GUARDIAN_CALM
//                    Ticks, story[kapitel].encounter.at) · no_room. → move nur der eigenen Figur an ihren Startplatz; wer ruhte, steht auf
//   combat.wake {}   invalid · not_needed (nicht gefallen) · not_ready (Frist läuft, die Partnerin kann noch wiederbeleben)
//     · no_room (kein freier Platz zu Hause). → move auf den Startplatz des eigenen Platzes (travelCells), Kraft −WAKE_COST,
//     fight ohne down mit vollem Mut. Gegenstände bleiben.
// Abfragen für beide Geräte und die Darstellung
//   creaturePose(c, tick) → { pos, yaw, moving }      Fußpunkt (Schweber: unter dem Körper), Gleitkomma-tick erlaubt
//   creatureCenter(c, tick) → [x,y,z]                 Mitte des Trefferkörpers
//   creatureProps({ records, tick }) → [{ kind: 'creature', id, type, pos, yaw, moving, lift, hurt, calm }…]   für props
//   creatureAt({ eye, dir, limit, records, tick }) → { id, distance } oder null   erstes Wesen im Blickstrahl (dir normiert), freundliche übergeht es
//   hitGap(eye, center, reach, ray) → '' | 'out_of_reach' | 'no_sight'   was einen Schlag aufs Wesen hindert: gemessen bis zur Mitte, wie combat.hit
//   mutOf(fight, tick) → 0…MUT_MAX · fightOf(records, actorId) → Datensatz oder null · isDown(records, actorId) → boolean
//   calmOf(def, records) → boolean   sein Wächter ist beruhigt · friendlyOf(def, records) → boolean   berührt nie: ruhig oder von Natur aus ·
//   combatActive(records) → boolean   Bruchlandung erledigt und nicht „Friedlich“

import { COMBAT, CREATURES, creatureDef, weaponDef, CARRY_LIGHT } from '../content/creatures.js';
import { THREAD_GLOW, threadActive } from '../content/thread.js';
import { hasFields } from './building.js';
import { eyeOf } from './movement.js';
import { energyOf, spend, timeOf, dayLengthOf } from './clock.js';
import { countOf, give, inventoryOf, inventoryRecord } from './inventory.js';
import { travelCells } from './story.js';

export { COMBAT };   // für sim/thread.js (Reinheit: sim/ importiert dort nur ./x.js)

const C = COMBAT;
const INVALID = { reject: 'invalid' };
const LOCKED = { reject: 'locked' };
const HEART = 0.9;                                  // Körpermitte einer Figur über dem Fußpunkt
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPos = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const r2 = (v) => Math.round(v * 100) / 100 + 0;
const round = (p) => p.map(r2);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => t * t * (3 - 2 * t);
const within = (p, box) => p[0] >= box.min[0] && p[0] < box.max[0] && p[1] >= box.min[1] && p[1] < box.max[1] && p[2] >= box.min[2] && p[2] < box.max[2];

/** Ganzzahliges Mischen (32 Bit) für Entscheidungen aus Startwert, Uhr und Lage. Gleich auf allen Geräten. */
export function mix32(...ns) {
  let h = 0x2545f491;
  for (const n of ns) {
    h = Math.imul(h ^ (n | 0), 0x9e3779b1);
    h ^= h >>> 15;
    h = Math.imul(h, 0x85ebca77);
    h ^= h >>> 13;
  }
  return h >>> 0;
}
const textHash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return h >>> 0; };

// ---------------------------------------------------------------------------
// Lesen: Mut, Kampfstand, Ruhe der Wesen
// ---------------------------------------------------------------------------
export const fightOf = (records, actorId) => (isObj(records?.fight?.[actorId]) ? records.fight[actorId] : null);
export const isDown = (records, actorId) => !!fightOf(records, actorId)?.down;

export function mutOf(fight, tick) {
  if (!isObj(fight)) return C.MUT_MAX;
  if (fight.down) return 0;
  const mut = Number.isFinite(fight.mut) ? fight.mut : C.MUT_MAX;
  const at = Number.isFinite(fight.at) ? fight.at : tick;
  return clamp(mut + Math.floor(Math.max(0, tick - at) / C.MUT_REGEN), 0, C.MUT_MAX);
}

/** Bruchlandung erledigt und nicht „Friedlich“: erst dann gibt es Schatten und Wesen (wie die Hofschatten in hof.js). */
export const combatActive = (records) => !!records?.story?.prolog?.done?.includes?.('bruchlandung')
  && records?.storySettings?.main?.peaceful !== true;

export function calmOf(def, records) {
  if (!def?.calmAfter) return false;
  const [chapterId, stepId] = def.calmAfter;
  return !!records?.story?.[chapterId]?.done?.includes?.(stepId);
}

export const friendlyOf = (def, records) => !def?.touch || calmOf(def, records);

const fightRecord = (id, value) => ({ collection: 'fight', id, value });
const creatureRecord = (id, value) => ({ collection: 'creature', id, value });
const defaultFight = (tick) => ({ mut: C.MUT_MAX, at: tick });

// ---------------------------------------------------------------------------
// Lage eines Wesens aus Datensatz und Uhr
// ---------------------------------------------------------------------------
const idlePhase = (id) => (textHash(String(id)) % 628) / 100;
const IDLE_RADIUS = { drift: 0.7, follow: 0.35, charge: 0.25, hop: 0.3, swoop: 1.6 };

export function creaturePose(c, tick, id = '') {
  const def = creatureDef(c?.kind);
  const leg = isObj(c?.leg) && isPos(c.leg.from) && isPos(c.leg.to) && c.leg.dur > 0 ? c.leg : null;
  if (leg && tick < leg.at + leg.dur) {
    const t = clamp((tick - leg.at) / leg.dur, 0, 1);
    const e = smooth(t);
    const pos = [0, 1, 2].map((i) => leg.from[i] + (leg.to[i] - leg.from[i]) * e);
    if (leg.arc) pos[1] += Math.sin(Math.PI * t) * leg.arc;
    const dx = leg.to[0] - leg.from[0], dz = leg.to[2] - leg.from[2];
    return { pos, yaw: Math.hypot(dx, dz) > 1e-3 ? Math.atan2(-dx, -dz) : leg.yaw ?? 0, moving: leg.yaw === undefined ? 1 : 0 };
  }
  const base = leg ? leg.to : isPos(c?.home) ? c.home : [0, 0, 0];
  const since = Math.max(0, tick - (leg ? leg.at + leg.dur : Number(c?.born) || 0));
  const amp = Math.min(1, since / 40) * (IDLE_RADIUS[def?.behavior] ?? 0.4);
  const ph = idlePhase(id || c?.kind || '') + since * 0.05;
  const pos = [base[0] + Math.sin(ph) * amp, base[1], base[2] + Math.cos(ph * 0.8) * amp];
  const vx = Math.cos(ph) * amp, vz = -0.8 * Math.sin(ph * 0.8) * amp;
  return { pos, yaw: Math.hypot(vx, vz) > 1e-3 ? Math.atan2(-vx, -vz) : 0, moving: 0 };
}

export function creatureCenter(c, tick, id = '') {
  const def = creatureDef(c?.kind);
  const { pos } = creaturePose(c, tick, id);
  return [pos[0], pos[1] + (def?.lift ?? 0) + (def?.size.h ?? 1) / 2, pos[2]];
}

export function creatureProps({ records = {}, tick = 0 } = {}) {
  const out = [];
  const all = records.creature ?? {};
  for (const id of Object.keys(all).sort()) {
    const c = all[id];
    const def = creatureDef(c?.kind);
    if (!def) continue;
    const { pos, yaw, moving } = creaturePose(c, tick, id);
    out.push({
      kind: 'creature', id, type: c.kind, pos, yaw, moving, lift: def.lift,
      hurt: Number.isFinite(c.hurt) ? Math.max(0, (tick - c.hurt) / 20) : null, calm: calmOf(def, records),
    });
  }
  return out;
}

export function creatureAt({ eye, dir, limit = 5, records = {}, tick = 0 } = {}) {
  let best = null;
  const all = records.creature ?? {};
  for (const id of Object.keys(all).sort()) {
    const def = creatureDef(all[id]?.kind);
    if (!def || friendlyOf(def, records)) continue;
    const c = creatureCenter(all[id], tick, id);
    const v = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]];
    const t = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
    const r = Math.max(def.size.r, def.size.h / 2) + 0.15;
    if (t <= 0 || t - r > limit) continue;
    const d2 = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - t * t;
    if (d2 > r * r) continue;
    const at = Math.max(0, t - Math.sqrt(r * r - d2));
    if (!best || at < best.distance) best = { id, distance: at };
  }
  return best;
}

// ---------------------------------------------------------------------------
// Ortsangaben für das System (Datenteil von config.creatures)
// ---------------------------------------------------------------------------
const WHERE = new Set(CREATURES.map((c) => c.where).filter((w) => w !== 'shadow'));
export function creatureConfig({ places = [], anchors = [] } = {}) {
  const box = ({ origin, place }) => ({ min: [...origin], max: origin.map((v, i) => v + place.size[i]) });
  const farm = places.find(({ place }) => place?.id === 'weidenhang');
  const home = {};
  for (const slot of [1, 2]) {
    const a = anchors.find((x) => x.placeId === 'weidenhang' && x.id === `spawn.${slot}`);
    if (a) home[slot] = [...a.pos];
  }
  return {
    home,
    safe: farm ? [box(farm)] : [],
    regions: places.filter(({ place }) => WHERE.has(place?.id)).map((p) => ({ id: p.place.id, ...box(p) })),
  };
}

// ---------------------------------------------------------------------------
// System 'creatures'
// ---------------------------------------------------------------------------
export function createCreatureSystem({ marks = null } = {}) {
  let lastSlot = null;
  return Object.freeze({
    id: 'creatures',
    run(ctx) {
      const tick = ctx.state.clock?.tick ?? 0;
      const slot = Math.floor(tick / C.THINK);
      // Erste Frage mitten in einem Abschnitt (nach Laden oder Gastgeberwechsel): erst am nächsten Abschnitt überlegen,
      // damit ein geladener Stand dieselben Entscheidungen trifft wie ein durchgespielter.
      if (lastSlot === null && tick % C.THINK !== 0) { lastSlot = slot; return null; }
      if (slot === lastSlot) return null;
      lastSlot = slot;
      return creatureStep(ctx, marks?.(ctx.state.records ?? {}) ?? []);
    },
  });
}

const GAP = 0.5;                                    // so weit vor einer Wand bleibt ein Schwebeweg stehen (Körperradius)
/** Kommt man von der freien Zelle p in die freie Nachbarzelle q, bei schrägem Wechsel über freie Zellen dazwischen? Sonst ist dort eine Kante ohne Breite. */
const opens = (solid, p, q) => p.every((v, k) => v === q[k]) || p.some((v, k) => {
  if (v === q[k]) return false;
  const step = p.map((w, j) => (j === k ? q[k] : w));
  return !solid(...step) && opens(solid, step, q);
});
/** Wie weit es von a nach b frei ist, in Schritten von 0,25: Abstand bis zum letzten freien Punkt, Infinity ohne Hindernis. */
function reachOf(solid, a, b) {
  const far = dist(a, b), n = Math.max(1, Math.ceil(far / 0.25));
  for (let i = 0, last = null; i <= n; i++) {
    const cell = a.map((v, k) => Math.floor(v + (b[k] - v) * i / n));
    if (solid(...cell) || (last && !opens(solid, last, cell))) return far * Math.max(0, i - 1) / n;
    last = cell;
  }
  return Infinity;
}

/** Lesehilfe für eine Überlegung: Licht, Boden, Figuren. Ergebnisse je Zelle zwischengespeichert. */
function senses(ctx) {
  const { world, blocks, state } = ctx;
  const records = state.records ?? {};
  const tick = state.clock?.tick ?? 0;
  const lightCache = new Map();
  const local = (x, y, z) => {
    if (typeof world.lightAt !== 'function') return { sky: 15, local: 0 };
    const k = `${x},${y},${z}`;
    let v = lightCache.get(k);
    if (!v) { v = world.lightAt(x, y, z); lightCache.set(k, v); }
    return v;
  };
  const solid = (x, y, z) => {
    if (!world.inBounds(x, y, z)) return y < (world.bounds?.min?.[1] ?? 0);
    const id = world.getBlock(x, y, z);
    return blocks.list[blocks.index[id]]?.solid === true;
  };
  const ids = Object.keys(state.actors ?? {}).sort();
  const actors = ids.map((id, n) => {
    const a = state.actors[id];
    const f = fightOf(records, id);
    const inv = inventoryOf(state, id);
    const carry = f?.carry && countOf(inv, f.carry) > 0 ? (CARRY_LIGHT[f.carry] ?? weaponDef(f.carry)?.light ?? 0) : 0;
    return { id, n, slot: a.slot, pos: a.pos, heart: [a.pos[0], a.pos[1] + HEART, a.pos[2]], down: !!f?.down, carry };
  });
  /** Licht an einem Punkt: gehaltene Lichtkreise (für Lichtscheue) oder lokales Licht der Welt. */
  const litByCarry = (p) => actors.some((a) => !a.down && a.carry > 0 && flat(a.pos, p) < a.carry && Math.abs(a.pos[1] - p[1]) < 4);
  const litByWorld = (p) => local(Math.floor(p[0]), Math.floor(p[1] + 0.5), Math.floor(p[2])).local >= C.LIGHT_SAFE;
  /** Wer mit einem aktiven Faden auf den Punkt leuchtet: von zweien, wer ihn länger hält. Sonst null. */
  const guideOf = (p) => actors.filter((a) => {
    const t = records.thread?.[a.id];
    return !a.down && threadActive(t, a.pos) && dist(t.target, p) <= THREAD_GLOW;
  }).sort((a, b) => records.thread[a.id].tick - records.thread[b.id].tick || a.n - b.n)[0]?.id ?? null;
  /** Höhle: feste Decke über dem Kopf und wenig Himmelslicht. */
  const cave = (p) => {
    const x = Math.floor(p[0]), y = Math.floor(p[1]), z = Math.floor(p[2]);
    const top = world.skyTop?.(x, z);
    if (top === null || top === undefined || top <= y + 1) return false;
    return local(x, y + 1, z).sky <= C.CAVE_SKY;
  };
  /** Standhöhe nahe y0: Zelle und Kopf frei, fester Boden darunter. Sucht von oben nach unten, sonst null. */
  const ground = (x, z, y0, up = 3, down = 5) => {
    const fx = Math.floor(x), fz = Math.floor(z), fy = Math.floor(y0);
    for (let y = fy + up; y >= fy - down; y--) {
      if (!world.inBounds(fx, y, fz)) continue;
      if (!solid(fx, y, fz) && !solid(fx, y + 1, fz) && solid(fx, y - 1, fz)) return y;
    }
    return null;
  };
  /** Freie Sicht von a nach b, in Schritten von 0,25. */
  const sees = (a, b) => reachOf(solid, a, b) === Infinity;
  /** Schwebeweg der Körpermitte (lift über dem Fußpunkt): bis ans Ziel, sonst einen oder zwei Blöcke höher über das Hindernis, sonst bis
   *  kurz davor (GAP). → { to, blocked } blocked: Er endet vor einem festen Block */
  const glide = (from, to, lift) => {
    const mid = (p) => [p[0], p[1] + lift, p[2]];
    let best = null;
    for (const up of [0, 1, 2]) {
      const goal = [to[0], to[1] + up, to[2]], far = dist(from, goal), free = reachOf(solid, mid(from), mid(goal));
      if (free === Infinity) return { to: goal, blocked: false };
      const go = Math.max(0, free - GAP) / (far || 1);
      if (!best || go * far > dist(from, best)) best = from.map((v, i) => v + (goal[i] - v) * go);
    }
    return { to: best, blocked: true };
  };
  const minute = timeOf(tick, dayLengthOf(records)).minute;
  return { records, tick, actors, sees, glide, local, solid, litByCarry, litByWorld, guideOf, cave, ground, night: minute >= C.NIGHT_FROM };
}

/** Bestand mit der Beute eines Wesens. Ohne Beute derselbe Bestand. */
const withLoot = (inv, def) => Object.entries(def.loot ?? {}).reduce((stock, [id, n]) => give(stock, id, n), inv);

/** Eine Überlegung der Gastgeberin (reine Funktion von Zustand, Uhr und Welt). */
export function creatureStep(ctx, quiet = []) {
  const { state, world } = ctx;
  const records = state.records ?? {};
  const tick = state.clock?.tick ?? 0;
  const all = records.creature ?? {};
  const fights = records.fight ?? {};
  const out = [];

  // „Friedlich“ oder noch keine Bruchlandung: alles vergeht, Gefallene stehen an Ort und Stelle wieder auf.
  if (!combatActive(records)) {
    for (const id of Object.keys(all).sort()) out.push(creatureRecord(id, null));
    for (const id of Object.keys(fights).sort()) {
      const f = fights[id];
      if (f?.down || mutOf(f, tick) < C.MUT_MAX) {
        const { down, hit, revived, ...rest } = f;
        out.push(fightRecord(id, { ...rest, mut: C.MUT_MAX, at: tick }));
      }
    }
    return out.length ? { records: out } : null;
  }

  const S = senses(ctx);
  const areas = ctx.config?.creatures ?? {};
  const safe = Array.isArray(areas.safe) ? areas.safe : [];
  const regions = Array.isArray(areas.regions) ? areas.regions : [];
  const standing = S.actors.filter((a) => !a.down);
  const onFarm = (p) => safe.some((box) => within(p, box));
  /** Im ruhigen Kreis um ein Ziel der Geschichte: für Wesen ist dort niemand */
  const inQuiet = (p) => quiet.some(({ pos, radius }) => flat(p, pos) <= radius && Math.abs(p[1] - pos[1]) <= radius);
  const changedFight = new Map();
  const energy = new Map();
  const stocks = new Map();                   // Bestand der Figuren, die einem Schatten heimgeleuchtet haben
  const fightNow = (id) => changedFight.get(id) ?? fights[id] ?? null;
  const kept = new Map();                     // id → Datensatz nach dieser Überlegung (null = vergeht)

  // ---- bestehende Wesen, in dieser Reihenfolge ----
  // (1) vergehen · (2) im Faden stehen bleiben oder heimfinden (G16) · (3) Ziel wählen, niemand auf dem Hof (W6) oder im ruhigen Kreis (W10)
  // · (4) berühren, nur bei freier Sicht (W6) und nach der Pause (W5) · (5) neues Wegstück mit Wandprüfung (W6) · danach (6) Entstehen
  for (const id of Object.keys(all).sort()) {
    let c = all[id];
    const def = creatureDef(c?.kind);
    if (!def || !isPos(c.home)) { kept.set(id, null); continue; }
    const { pos, yaw } = creaturePose(c, tick, id);
    const body = def.lift + def.size.h / 2;      // Körpermitte über dem Fußpunkt
    const center = [pos[0], pos[1] + body, pos[2]];
    const ended = !c.leg || tick >= c.leg.at + c.leg.dur;
    const near = S.actors.some((a) => dist(a.pos, pos) <= C.NEAR);
    const region = def.where === 'shadow' ? null : regions.find((r) => r.id === def.where);
    const wrongTime = (def.time === 'night' && !S.night && !c.cave) || (def.time === 'day' && S.night);
    if (!near || wrongTime || (ended && tick > (c.until ?? 0)) || (c.wary ?? 0) >= C.WARY || S.litByWorld(pos)
        || (region && !within(pos, { min: region.min.map((v) => v - 8), max: region.max.map((v) => v + 8) }))) {
      kept.set(id, null);
      continue;
    }
    const guide = def.shy ? S.guideOf(center) : null;
    if (guide) {
      const lit = (c.lit ?? 0) + 1;
      if (lit >= C.LIT) {
        kept.set(id, null);
        stocks.set(guide, withLoot(stocks.get(guide) ?? inventoryOf(state, guide), def));
      } else kept.set(id, { ...c, lit, leg: { from: round(pos), to: round(pos), at: tick, dur: C.LEG, yaw: r2(yaw) }, until: tick + C.LIFE });
      continue;
    }
    if (c.lit) { const { lit, ...dark } = c; c = dark; kept.set(id, c); }     // der Faden ist weg, es zählt von vorn
    if (!ended) continue;                     // läuft noch: nichts zu entscheiden

    const calm = calmOf(def, records);
    const behavior = calm ? 'follow' : def.behavior;
    const anchor = behavior === 'charge' ? c.home : pos;
    const target = standing
      .filter((a) => !onFarm(a.pos) && !inQuiet(a.pos))
      .map((a) => ({ a, d: dist(a.pos, anchor) }))
      .filter(({ d }) => d <= def.notice)
      .sort((x, y) => x.d - y.d || (x.a.id < y.a.id ? -1 : 1))[0]?.a ?? null;
    const resting = Number.isFinite(c.rest) && tick < c.rest;
    let next = null;
    const leg = (to, dur, arc = 0) => ({ from: round(pos), to: round(to), at: tick, dur: Math.max(1, Math.round(dur)), ...(arc ? { arc } : {}) });
    const away = (from, n) => {
      const d = flat(pos, from) || 1;
      return [pos[0] + (pos[0] - from[0]) / d * n, pos[1], pos[2] + (pos[2] - from[2]) / d * n];
    };

    // Berührung am Ende eines Wegstücks
    if (target && def.touch && !calm && !resting && dist(center, target.heart) <= C.TOUCH && S.sees(center, target.heart) && !(def.shy && S.litByCarry(pos))) {
      const before = fightNow(target.id) ?? defaultFight(tick);
      const mut = mutOf(before, tick) - def.touch.mut;
      const e = energy.get(target.id) ?? energyOf(state, target.id);
      energy.set(target.id, { value: Math.max(0, e.value - def.touch.kraft), max: e.max });
      const { down, ...rest } = before;
      const fallen = mut <= 0 || e.value - def.touch.kraft <= 0;
      changedFight.set(target.id, { ...rest, mut: Math.max(0, mut), at: tick, hit: tick, ...(fallen ? { down: { tick, pos: round(target.pos) } } : {}) });
      if (fallen) { target.down = true; standing.splice(standing.indexOf(target), 1); }
      const back = away(target.pos, behavior === 'swoop' ? 2 : 3.5);
      if (behavior === 'swoop') back[1] = c.home[1];
      const last = behavior === 'drift' ? S.glide(pos, back, body).to : fixY(S, def, back, pos);
      const touches = (c.touches ?? 0) + 1;
      kept.set(id, {
        ...c, leg: leg(last, C.LEG), rest: tick + C.REST, target: target.id, until: tick + C.LIFE, touches,
        ...(touches >= C.TOUCHES ? { wary: C.WARY } : {}),
      });
      continue;
    }

    const step = def.speed * C.LEG / 20;
    if (behavior === 'drift' && target) {
      const d = dist(pos, target.pos) || 1;
      const go = Math.min(step, Math.max(0, d - 0.7));
      const way = S.glide(pos, [0, 1, 2].map((i) => pos[i] + (target.pos[i] - pos[i]) / d * go), body);
      const back = (n) => S.glide(pos, away(target.pos, n), body).to;
      let to = way.to;
      // die Wand hält es auf. Auch ein freier Ausweichweg kann dort enden, wo es schon schwebt (über einem Dach),
      // und ganz nah an der Figur kann eine Kante die Sicht verdecken: Dann will es nicht weiter und berührt doch nicht
      let waits = (way.blocked || go >= C.STUCK || !S.sees(center, target.heart)) && dist(pos, to) < C.STUCK;
      if (def.shy && (S.litByCarry(to) || S.litByWorld(to))) {
        // am Rand des Lichts innehalten: der letzte dunkle Punkt auf dem Weg, sonst zurückweichen
        let best = null;
        for (let k = 4; k >= 1; k--) {
          const p = pos.map((v, i) => v + (to[i] - v) * k / 5);
          if (!S.litByCarry(p) && !S.litByWorld(p)) { best = p; break; }
        }
        to = best ?? back(2);
        waits = true;
      }
      if (def.shy && S.litByCarry(pos)) to = back(3);
      const wary = (c.wary ?? 0) + (waits ? 1 : 0);
      next = { ...c, leg: leg(to, C.LEG), target: target.id, until: tick + C.LIFE, ...(wary ? { wary } : {}) };
    } else if (behavior === 'follow' && target) {
      const d = flat(pos, target.pos);
      if (d > 3) {
        const go = Math.min(step, d - 2.5);
        const to = fixY(S, def, [pos[0] + (target.pos[0] - pos[0]) / d * go, pos[1], pos[2] + (target.pos[2] - pos[2]) / d * go], pos);
        next = { ...c, leg: leg(to, C.LEG), target: target.id, until: tick + C.LIFE };
      }
    } else if (behavior === 'charge') {
      if (target && !resting) {
        const d = flat(pos, target.pos);
        const go = Math.max(0, d - 0.6);
        const to = fixY(S, def, [pos[0] + (target.pos[0] - pos[0]) / (d || 1) * go, pos[1], pos[2] + (target.pos[2] - pos[2]) / (d || 1) * go], pos);
        next = { ...c, leg: leg(to, Math.max(10, go / def.speed * 20)), target: target.id, until: tick + C.LIFE };
      } else if (flat(pos, c.home) > 1) {
        next = { ...c, leg: leg(c.home, flat(pos, c.home) / (def.speed / 2) * 20) };
      }
    } else if (behavior === 'hop' && target && !resting) {
      const d = flat(pos, target.pos);
      const go = Math.min(2.5, Math.max(0, d - 0.6));
      if (go > 0.2) {
        const to = fixY(S, def, [pos[0] + (target.pos[0] - pos[0]) / d * go, pos[1], pos[2] + (target.pos[2] - pos[2]) / d * go], pos);
        next = { ...c, leg: leg(to, 20, 0.8), target: target.id, until: tick + C.LIFE };
      }
    } else if (behavior === 'swoop') {
      if (target && !resting) {
        const to = [target.pos[0], target.pos[1] + 1.2 - def.lift - def.size.h / 2, target.pos[2]];
        next = { ...c, leg: leg(to, Math.max(12, dist(pos, to) / def.speed * 20)), target: target.id, until: tick + C.LIFE };
      } else if (dist(pos, c.home) > 1) {
        next = { ...c, leg: leg(c.home, C.LEG) };
      }
    }
    if (next) kept.set(id, next);
  }

  // ---- Entstehen: je Figur höchstens ein Wesen je Überlegung ----
  const alive = () => Object.keys(all).filter((id) => kept.get(id) !== null).length + [...kept.entries()].filter(([id, v]) => v && !all[id]).length;
  const countKind = (kind) => Object.keys(all).filter((id) => kept.get(id) !== null && all[id]?.kind === kind).length
    + [...kept.entries()].filter(([id, v]) => v && !all[id] && v.kind === kind).length;
  const slot = Math.floor(tick / C.THINK);
  const seed = Number.isSafeInteger(state.seed) ? state.seed : 0;
  const moorCalm = !!records.story?.daemmermoor?.done?.includes?.('waechterin');
  for (const a of standing) {
    if (alive() >= C.MAX) break;
    const inSafe = onFarm(a.pos);
    const inCave = S.cave(a.pos);
    const options = [];
    for (let k = 0; k < CREATURES.length; k++) {
      const def = CREATURES[k];
      if (def.where === 'shadow') {
        if (!(inCave || (S.night && !inSafe))) continue;
      } else {
        const region = regions.find((r) => r.id === def.where);
        if (!region || !within(a.pos, region)) continue;
        if ((def.time === 'night' && !S.night) || (def.time === 'day' && S.night)) continue;
      }
      if (countKind(def.id) >= def.max) continue;
      const every = def.every * (def.where === 'shadow' && moorCalm ? C.SHADOW_CALM : 1);
      if (mix32(seed, slot, a.n, k) % every !== 0) continue;
      options.push({ def, k });
    }
    for (const { def, k } of options) {
      const spot = spawnSpot(S, world, def, a, { seed, slot, k, safe, regions, inQuiet, cave: def.where === 'shadow' && inCave });
      if (!spot) continue;
      const id = `${def.id}.${tick}.${a.n}`;
      kept.set(id, {
        kind: def.id, home: round(spot), born: tick, hp: def.hp, until: tick + C.LIFE,
        ...(def.where === 'shadow' && inCave ? { cave: true } : {}),
      });
      break;
    }
  }

  for (const [id, value] of [...kept.entries()].sort(([x], [y]) => (x < y ? -1 : 1))) {
    if (value === null && !all[id]) continue;
    out.push(creatureRecord(id, value));
  }
  for (const id of [...changedFight.keys()].sort()) out.push(fightRecord(id, changedFight.get(id)));
  for (const id of [...energy.keys()].sort()) out.push({ collection: 'energy', id, value: energy.get(id) });
  for (const id of [...stocks.keys()].sort()) out.push(inventoryRecord(id, stocks.get(id)));
  return out.length ? { records: out } : null;
}

/** Läufer setzen auf den Boden nahe dem Ziel; Schweber behalten die Höhe. */
function fixY(S, def, to, from) {
  if (def.lift > 0 || def.behavior === 'drift') return to;
  const y = S.ground(to[0], to[2], from[1], 2, 3);
  return y === null ? [...from] : [to[0], y, to[2]];
}

/** Entstehungsort: Abstand SPAWN_MIN bis SPAWN_MAX von der Figur, frei, dunkel, außerhalb der Hofgrenze, in der Gegend. */
function spawnSpot(S, world, def, a, { seed, slot, k, safe, regions, inQuiet, cave }) {
  const region = def.where === 'shadow' ? null : regions.find((r) => r.id === def.where);
  for (let tryN = 0; tryN < 3; tryN++) {
    const h = mix32(seed, slot, a.n, k, 7 + tryN);
    const angle = (h % 3600) / 3600 * Math.PI * 2;
    const r = C.SPAWN_MIN + ((h >>> 12) % 100) / 100 * (C.SPAWN_MAX - C.SPAWN_MIN);
    const x = a.pos[0] + Math.cos(angle) * r, z = a.pos[2] + Math.sin(angle) * r;
    const y = S.ground(x, z, a.pos[1], cave ? 2 : 4, cave ? 2 : 6);
    if (y === null) continue;
    const p = [Math.floor(x) + 0.5, y, Math.floor(z) + 0.5];
    if (!world.inBounds(Math.floor(p[0]), y, Math.floor(p[2]))) continue;
    if (safe.some((box) => within(p, box)) || inQuiet(p)) continue;
    if (region && !within(p, region)) continue;
    if (S.actors.some((b) => dist(b.pos, p) < C.SPAWN_MIN)) continue;
    if (S.litByWorld(p) || (def.shy && S.litByCarry(p))) continue;
    if (cave && !S.cave(p)) continue;
    if (def.lift > 0 && def.behavior === 'swoop') p[1] = y;
    return p;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Regeln
// ---------------------------------------------------------------------------
export function hitGap(eye, center, reach, ray) {
  const d = dist(eye, center);
  return d > reach ? 'out_of_reach' : d > 0.6 && ray(eye, center.map((v, i) => v - eye[i]), d - 0.6) ? 'no_sight' : '';
}
function hit(ctx, { actorId, payload }) {
  if (!hasFields(payload, ['creatureId', 'weapon']) || typeof payload.creatureId !== 'string') return INVALID;
  const w = weaponDef(payload.weapon);
  if (!w) return INVALID;
  const records = ctx.state.records ?? {};
  if (!combatActive(records) || isDown(records, actorId)) return LOCKED;
  const inv = inventoryOf(ctx.state, actorId);
  if (w.id !== null && countOf(inv, w.id) < 1) return { reject: 'no_tool' };
  const all = records.creature ?? {};
  const c = all[payload.creatureId];
  if (!isObj(c) || !creatureDef(c.kind)) return { reject: 'nothing_there' };
  if (friendlyOf(creatureDef(c.kind), records)) return { reject: 'not_needed' };
  const tick = ctx.state.clock.tick;
  const before = fightOf(records, actorId) ?? defaultFight(tick);
  if (Number.isFinite(before.swing) && tick < before.swing + w.tempo) return { reject: 'not_ready' };
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
  const center = creatureCenter(c, tick, payload.creatureId);
  const raycast = ctx.physics?.raycast;
  const gap = hitGap(eye, center, w.reach, typeof raycast === 'function' ? (from, way, far) => raycast(ctx.world, from, way, far) : () => null);
  if (gap) return { reject: gap };
  const paid = spend(ctx.state, actorId, w.kraft);
  if (!paid) return { reject: 'no_energy' };

  const victims = [payload.creatureId];
  if (w.area) {
    const heart = [ctx.actor.pos[0], ctx.actor.pos[1] + HEART, ctx.actor.pos[2]];
    for (const id of Object.keys(all).sort()) {
      const def = creatureDef(all[id]?.kind);
      if (id !== payload.creatureId && def && !friendlyOf(def, records) && dist(creatureCenter(all[id], tick, id), heart) <= w.area) victims.push(id);
    }
  }
  const out = [];
  let stock = inv;
  for (const id of victims) {
    const v = all[id];
    const def = creatureDef(v.kind);
    const damage = def.shy ? w.shy : w.damage;
    const hp = v.hp - damage;
    if (hp <= 0) {
      out.push(creatureRecord(id, null));
      stock = withLoot(stock, def);
      continue;
    }
    const { pos } = creaturePose(v, tick, id);
    const len = flat(pos, ctx.actor.pos) || 1;
    let to = [pos[0] + (pos[0] - ctx.actor.pos[0]) / len * w.push, pos[1], pos[2] + (pos[2] - ctx.actor.pos[2]) / len * w.push];
    const cell = to.map((n, i) => Math.floor(n + (i === 1 ? 0.5 : 0))), body = def.lift + def.size.h / 2;
    // Der Rückstoß endet an Wänden: Sonst stünde ein Schatten danach auf der anderen Seite (W6)
    const solid = (...p) => ctx.world.inBounds(...p) && ctx.blocks.list[ctx.blocks.index[ctx.world.getBlock(...p)]]?.solid === true;
    if (!ctx.world.inBounds(...cell) || solid(...cell) || reachOf(solid, [pos[0], pos[1] + body, pos[2]], [to[0], to[1] + body, to[2]]) < Infinity) to = pos;
    out.push(creatureRecord(id, {
      ...v, hp, hurt: tick, rest: Math.max(v.rest ?? 0, tick + C.REST_HIT), target: actorId, until: tick + C.LIFE,
      leg: { from: round(pos), to: round(to), at: tick, dur: C.KNOCK },
    }));
  }
  if (stock !== inv) out.push(inventoryRecord(actorId, stock));
  out.push(paid, fightRecord(actorId, { ...before, swing: tick }));
  return { flush: true, records: out };
}

function carry(ctx, { actorId, payload }) {
  if (!hasFields(payload, ['itemId'])) return INVALID;
  const itemId = payload.itemId;
  if (itemId !== null && !(typeof itemId === 'string' && Object.hasOwn(CARRY_LIGHT, itemId))) return INVALID;
  const records = ctx.state.records ?? {};
  if (itemId !== null && countOf(inventoryOf(ctx.state, actorId), itemId) < 1) return { reject: 'no_material' };
  if (records.storySettings?.main?.peaceful === true) return {};
  const before = fightOf(records, actorId);
  if ((before?.carry ?? null) === itemId) return {};
  const { carry: _, ...rest } = before ?? defaultFight(ctx.state.clock.tick);
  return { records: [fightRecord(actorId, itemId === null ? rest : { ...rest, carry: itemId })] };
}

/** Freier Standplatz zu Hause für eine Figur: Startplatz ihres Platzes, sonst der andere, sonst null. */
export function homeOf(ctx, actorId) {
  const home = ctx.config?.creatures?.home ?? {};
  const slot = ctx.state.actors[actorId]?.slot;
  const cells = [home[slot], home[slot === 1 ? 2 : 1]].filter((cell) => Array.isArray(cell) && cell.length === 3);
  const others = Object.keys(ctx.state.actors).filter((id) => id !== actorId).map((id) => ctx.state.actors[id].pos);
  for (const cell of cells) {
    const free = travelCells((p) => ctx.world.getBlock(...p), ctx.blocks, cell, 6);
    const spot = free?.find((p) => others.every((o) => flat(o, [p[0] + 0.5, p[1], p[2] + 0.5]) > 0.7));
    if (spot) return [spot[0] + 0.5, spot[1], spot[2] + 0.5];
  }
  return null;
}

function wake(ctx, { actorId, payload }) {
  if (!hasFields(payload, [])) return INVALID;
  const records = ctx.state.records ?? {};
  const f = fightOf(records, actorId);
  if (!f?.down) return { reject: 'not_needed' };
  const tick = ctx.state.clock.tick;
  const other = Object.keys(ctx.state.actors).sort().find((id) => id !== actorId);
  const partnerCan = other && !isDown(records, other) && !!records.ability?.thread;
  if (partnerCan && tick < f.down.tick + C.REVIVE_WINDOW) return { reject: 'not_ready' };
  const foot = homeOf(ctx, actorId);
  if (!foot) return { reject: 'no_room' };
  const e = energyOf(ctx.state, actorId);
  const { down, hit: _, revived, ...rest } = f;
  return {
    flush: true,
    move: { [actorId]: foot },
    records: [
      fightRecord(actorId, { ...rest, mut: C.MUT_MAX, at: tick }),
      { collection: 'energy', id: actorId, value: { value: Math.max(0, e.value - C.WAKE_COST), max: e.max } },
    ],
  };
}

const HOME_CALM = 100;          // 5 s nach einer Berührung
const GUARDIAN_CALM = 600;      // 30 s nach dem letzten Treffer am Wächter
/** „Zum Hof zurück“ (W9). Siehe Kopfkommentar. */
function goHome(ctx, { actorId, payload }) {
  if (!hasFields(payload, [])) return INVALID;
  const records = ctx.state.records ?? {}, { tick } = ctx.state.clock;
  if (isDown(records, actorId) || records.scene?.main) return LOCKED;
  const since = (at, ticks) => Number.isFinite(at) && tick - at < ticks;
  if (since(fightOf(records, actorId)?.hit, HOME_CALM) || Object.values(records.story ?? {}).some((s) => since(s?.encounter?.at, GUARDIAN_CALM))) return { reject: 'not_ready' };
  const foot = homeOf(ctx, actorId);
  if (!foot) return { reject: 'no_room' };
  return { flush: true, move: { [actorId]: foot }, records: records.rest?.[actorId] ? [{ collection: 'rest', id: actorId, value: null }] : [] };
}

export const combatRules = Object.freeze({ 'combat.hit': hit, 'combat.carry': carry, 'combat.wake': wake, 'travel.home': goHome });
