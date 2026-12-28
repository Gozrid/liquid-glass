// clock.js — Glimmertal: Uhr, Kalender, Energie, Ruhe und Tagesabrechnung, dazu die Regeln für Zustände einer Figur
// (Aussehen, Gesten). Eigentümer: S. Vertrag: technik.md 9.4, 9.5, 9.6 und 11.2.
//
// Rein: importiert Nachbarn aus sim/ und die Datentabellen content/gestures.js und content/looks.js. Läuft in Node.
// Keine Zufallszahlen, keine Wanduhr. Die Uhr zählt Simulationsschritte (clock.tick im Zwischenstand). Sie läuft nur in
// simulation.step, eine Pause hält sie an. simulation.setClock(tick) stellt sie vor, ebenso clock im Ergebnis einer Regel
// oder eines Systems (sim/actions.js).
//
// Uhr (technik.md 9.4)
//   TICKS_PER_MINUTE = 14 · DAY_START = 360 (06:00) · DAY_MINUTES = 1200 (bis 02:00) · DAY_TICKS = 16800   (Tageslänge 14)
//   timeOf(tick, dayLength = 14) → { day, minute, hour, min, label, phase }
//     day ab 1 · minute 360…1559 seit Mitternacht des Tagesbeginns (01:59 ist 1559) · hour 0…23 · min 0…59
//     label 'HH:MM' · phase 0…1 Anteil des Spieltags. Tick 0 ist Tag 1 um 06:00, nach 01:59 folgt 06:00 des nächsten Tags.
//   tickAt(day, hour, min = 0, dayLength = 14) → tick      Umkehrung; 00:00 bis 01:59 gehören zum Spieltag davor, 02:00 ist
//                                          sein Ende und derselbe Schritt wie 06:00 des nächsten Tags. 02:01 bis 05:59 und
//                                          andere ungültige Angaben werfen RangeError.
//
// Tageslänge (technik.md 16.6, 7N)
//   DAY_LENGTHS = [10, 14, 20] · DEFAULT_DAY_LENGTH = 14   Minuten echter Zeit je Spieltag bei 20 Schritten je Sekunde
//   Die Simulation läuft immer mit 20 Schritten je Sekunde (WORLD.config.tickRate). Die Tageslänge ändert nur, wie viele
//   Schritte eine Spielminute dauert: ticksPerMinute = dayLength (10, 14 oder 20), dayTicks = 1200 · dayLength. Bewegung der
//   Figuren bleibt je Schritt gleich schnell. Wachstum (Tage), Tageswege und Feste (Spielzeit) folgen der Spieluhr.
//   dayLengthOf(source) → 10 | 14 | 20     source = Zwischenstand oder Datensätze. Liest records.world.info.dayLength;
//                                          fehlt der Wert oder ist er unbekannt (ältere Welt), gilt 14.
//   clockFor(dayLength) → { dayLength, ticksPerMinute, dayTicks, timeOf(tick), tickAt(day, hour, min), minuteAt(tick, part) }
//                                          eingefroren. minuteAt(tick, part = 0) → Uhrzeit in Spielminuten seit Mitternacht für
//                                          den Himmel (skyAt): DAY_START + ((tick % dayTicks) + part) / ticksPerMinute, part 0…1
//                                          ist der Anteil bis zum nächsten Schritt (wie bisher in play.js).
//   applyDayLength(checkpoint, dayLength) → checkpoint   für eine neue Welt: schreibt records.world.info.dayLength, außer
//                                          bei 14 (dann bleibt die Welt Byte für Byte wie bisher). Unbekannte Werte: RangeError.
//   Festlegung: Die Tageslänge gilt für die ganze Welt und ändert sich nach dem Anlegen nicht. Datensätze halten Schritte
//   (rest.tick, field.tilled, villageTalk.tick …), und der Spieltag folgt aus dem Schritt. Eine spätere Änderung würde den
//   Kalender springen lassen (Schritt 100 000 ist bei 14 Tag 6, bei 10 Tag 9, bei 20 Tag 5), Feste und Bestellungen
//   überspringen und vergangene Ruhezeiten neu deuten. Soll sie doch einmal wechselbar werden, kann der Datensatz
//   rückwärtsverträglich um einen Startschritt des neuen Takts wachsen.
//
// Kalender und Energie (technik.md 11.2)
//   SEASONS · SEASON_DAYS = 14 · YEAR_DAYS = 56 · calendarOf(day) → { year, season, seasonIndex, dayOfSeason, dayOfYear }
//   dayOf(state) → Spieltag der laufenden Uhr (mit der Tageslänge des Stands)
//   ENERGY_MAX = 100 · BED_FROM = 720 · SLEEP_FROM = 1080 · LATE_FROM = 1440
//   energyOf(state, actorId) → { value, max } · spend(state, actorId, n) → Datensatz oder null · restore(state, actorId, n) → Datensatz
//
// Ruhe und Tagesabrechnung (technik.md 11.2)
//   records.rest[actorId] = { bed: [x,y,z], tick } · records.calendar.main = { day } · records.energy[actorId] = { value, max }
//   restRules = { 'rest.start', 'rest.stop' }   (eingefroren, in baseRules)
//     rest.start { pos }   Prüfreihenfolge: invalid (Nutzdaten nicht genau { pos } mit ganzzahliger Zelle) · out_of_bounds,
//                          out_of_reach (checkTarget) · nothing_there (kein block.bed) · too_early (Uhr vor 12:00, BED_FROM)
//                          · occupied (eine andere Figur ruht in diesem Bett)
//                          → rest[actorId] = { bed, tick: Uhr } mit flush: true. Liegt sie schon in diesem Bett, bleibt tick.
//                          Ruhen danach alle Figuren, stellt dieselbe Revision die Uhr auf 06:00 des nächsten Tags (clock).
//     rest.stop {}         invalid (Nutzdaten nicht {}) · entfernt rest[actorId]; ohne Datensatz angenommen ohne Änderung
//   daySystem = { id: 'day', run(ctx) }   (eingefroren)
//     null, solange dayOf(state) nicht größer als calendar.main.day ist. Sonst eine Gruppe: calendar.main = { day: heute },
//     energy jeder Figur nach morningEnergy, alle rest-Datensätze entfernt, Inventare unberührt. Fehlt calendar.main (ältere
//     Welt) oder trägt es keinen ganzzahligen Tag, schreibt es nur calendar.main = { day: heute }.
//   MORNING = { early: 100, late: 90, awake: 60, empty: 50 }
//   morningEnergy(state, actorId) → { value, max }   Energie am Morgen: early, wer vor 00:00 (LATE_FROM) ins Bett ging,
//                          late, wer danach ging, awake, wer beim Tageswechsel nicht im Bett lag. War die Energie am Tagesende 0:
//                          höchstens empty. Nie mehr als max.
//
// Regeln (technik.md 9.5, 9.6): figureRules = { 'look.set', 'gesture.show', 'gesture.stop' }
//   look.set { look }               validateLook (sonst invalid), schreibt look[actorId]. Name und Zubehör gehören zum Aussehen.
//                                   Kleiderschrank (7N, content/looks.js): nutzt das Aussehen Teile, die die Welt noch nicht
//                                   geöffnet hat (lockedKeys), muss die handelnde Figur je Stück den Gegenstand piece.item im
//                                   Inventar haben, sonst locked. Dieselbe Revision nimmt je Stück einen heraus und schreibt
//                                   wardrobe.main = { open } für beide Figuren. Ohne gesperrte Teile wie bisher nur look.
//   gesture.show { kind, target? }  schreibt gesture[actorId] = { kind, tick, pos, target?, with? } mit Uhr und Fußpunkt des
//                                   laufenden Stands. target nur bei Gesten mit target: true, höchstens TARGET_RANGE vom Auge.
//                                   Umarmen: zeigt die andere Figur seit höchstens HUG_WINDOW Schritten ebenfalls die Geste und
//                                   stehen beide höchstens HUG_DISTANCE auseinander, erhalten beide Datensätze with und denselben
//                                   tick. Die Regel liefert flush: true, damit dieselbe Revision Uhr und Figurenstände trägt.
//   gesture.stop {}                 entfernt gesture[actorId]; ohne Geste angenommen ohne Änderung
//   TARGET_RANGE = 64

import { gestureDef, HUG_WINDOW, HUG_DISTANCE } from '../content/gestures.js';
import { validateLook, LookError, lockedKeys, pieceOf, openRecord } from '../content/looks.js';
import { inventoryOf, inventoryRecord, take } from './inventory.js';
import { eyeOf } from './movement.js';
import { hasFields, isCell, checkTarget } from './building.js';

export const TICKS_PER_MINUTE = 14;
export const DAY_START = 360;
export const DAY_MINUTES = 1200;
export const DAY_TICKS = DAY_MINUTES * TICKS_PER_MINUTE;
export const TARGET_RANGE = 64;

export const DAY_LENGTHS = Object.freeze([10, 14, 20]);
export const DEFAULT_DAY_LENGTH = 14;

const MIDNIGHT = 1440;
const pad = (n) => String(n).padStart(2, '0');
const lengthOk = (n) => DAY_LENGTHS.includes(n);
function ticksPerMinute(dayLength) {
  if (!lengthOk(dayLength)) throw new RangeError(`Unbekannte Tageslänge ${dayLength} (bekannt: ${DAY_LENGTHS.join(', ')})`);
  return dayLength;
}

export function timeOf(tick, dayLength = DEFAULT_DAY_LENGTH) {
  if (!Number.isFinite(tick) || tick < 0) throw new RangeError(`timeOf: ungültiger Schritt ${tick}`);
  const perMinute = ticksPerMinute(dayLength);
  const dayTicks = DAY_MINUTES * perMinute;
  const day = Math.floor(tick / dayTicks) + 1;
  const within = tick - (day - 1) * dayTicks;
  const minute = DAY_START + Math.floor(within / perMinute);
  const hour = Math.floor(minute / 60) % 24;
  const min = minute % 60;
  return { day, minute, hour, min, label: `${pad(hour)}:${pad(min)}`, phase: within / dayTicks };
}

export function tickAt(day, hour, min = 0, dayLength = DEFAULT_DAY_LENGTH) {
  const perMinute = ticksPerMinute(dayLength);
  const ok = Number.isSafeInteger(day) && day >= 1 && Number.isInteger(hour) && hour >= 0 && hour < 24
    && Number.isInteger(min) && min >= 0 && min < 60;
  let minute = hour * 60 + min;
  if (minute < DAY_START) minute += MIDNIGHT;
  if (!ok || minute > DAY_START + DAY_MINUTES) throw new RangeError(`tickAt: keine Spielzeit Tag ${day} ${hour}:${min}`);
  return (day - 1) * DAY_MINUTES * perMinute + (minute - DAY_START) * perMinute;
}

/** Tageslänge einer Welt aus dem Zwischenstand oder seinen Datensätzen. Ältere Welten und unbekannte Werte: 14. */
export function dayLengthOf(source) {
  const records = source && typeof source === 'object' && source.records && typeof source.records === 'object' ? source.records : source;
  const n = records?.world?.info?.dayLength;
  return lengthOk(n) ? n : DEFAULT_DAY_LENGTH;
}

const CLOCKS = new Map(DAY_LENGTHS.map((dayLength) => {
  const perMinute = dayLength;
  const dayTicks = DAY_MINUTES * perMinute;
  return [dayLength, Object.freeze({
    dayLength, ticksPerMinute: perMinute, dayTicks,
    timeOf: (tick) => timeOf(tick, dayLength),
    tickAt: (day, hour, min = 0) => tickAt(day, hour, min, dayLength),
    minuteAt: (tick, part = 0) => DAY_START + ((tick % dayTicks) + part) / perMinute,
  })];
}));

/** Uhr einer Tageslänge. Unbekannte Werte werfen RangeError. */
export function clockFor(dayLength = DEFAULT_DAY_LENGTH) {
  ticksPerMinute(dayLength);
  return CLOCKS.get(dayLength);
}

/** Neue Welt: Tageslänge in records.world.info. Bei 14 bleibt der Stand unverändert. */
export function applyDayLength(checkpoint, dayLength = DEFAULT_DAY_LENGTH) {
  ticksPerMinute(dayLength);
  if (dayLength === DEFAULT_DAY_LENGTH) return checkpoint;
  const records = (checkpoint.records ??= {});
  const world = (records.world ??= {});
  world.info = { name: 'Glimmertal', ...(world.info ?? {}), dayLength };
  return checkpoint;
}

// ---------------------------------------------------------------------------
// Kalender und Energie (technik.md 11.2). Die Integration hat diese reinen Hilfen mit dem Basis-Commit der Phase 2 angelegt,
// damit F und K von Anfang an dagegen bauen. S ergänzt Ruhe (rest.start, rest.stop) und die Tagesabrechnung (daySystem).
// ---------------------------------------------------------------------------

export const SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
export const SEASON_DAYS = 14;
export const YEAR_DAYS = SEASONS.length * SEASON_DAYS;

/** Kalender zu einem Spieltag (ab 1): Tag 1 ist der 1. Frühling im Jahr 1. */
export function calendarOf(day) {
  if (!Number.isSafeInteger(day) || day < 1) throw new RangeError(`calendarOf: ungültiger Tag ${day}`);
  const n = day - 1;
  const dayOfYear = (n % YEAR_DAYS) + 1;
  const seasonIndex = Math.floor((dayOfYear - 1) / SEASON_DAYS);
  return { year: Math.floor(n / YEAR_DAYS) + 1, season: SEASONS[seasonIndex], seasonIndex, dayOfSeason: ((dayOfYear - 1) % SEASON_DAYS) + 1, dayOfYear };
}

/** Der Spieltag des Stands (laufende Uhr). */
export const dayOf = (state) => timeOf(state?.clock?.tick ?? 0, dayLengthOf(state)).day;

export const ENERGY_MAX = 100;
export const BED_FROM = 720;       // 12:00, ab dann nimmt das Bett eine Figur auf
export const SLEEP_FROM = 1080;    // 18:00, ab dann heißt es am Bett „Schlafen“ statt „Bis morgen ausruhen“
export const LATE_FROM = 1440;     // 00:00, wer danach ins Bett geht, startet mit weniger Energie

/** Energie einer Figur. Ohne Datensatz ist sie voll. */
export function energyOf(state, actorId) {
  const e = state?.records?.energy?.[actorId];
  const max = Number.isFinite(e?.max) && e.max > 0 ? e.max : ENERGY_MAX;
  const value = Number.isFinite(e?.value) ? Math.max(0, Math.min(max, e.value)) : max;
  return { value, max };
}
const energyRecord = (actorId, value, max) => ({ collection: 'energy', id: actorId, value: { value, max } });

/** Kraft abziehen: → Datensatz für dieselbe Gruppe oder null, wenn die Energie nicht reicht (Regel lehnt mit no_energy ab). */
export function spend(state, actorId, n) {
  const e = energyOf(state, actorId);
  if (!(n >= 0) || e.value < n) return null;
  return energyRecord(actorId, e.value - n, e.max);
}

/** Energie auffüllen, höchstens bis max. → Datensatz */
export function restore(state, actorId, n) {
  const e = energyOf(state, actorId);
  return energyRecord(actorId, Math.min(e.max, e.value + Math.max(0, Number(n) || 0)), e.max);
}

// ---------------------------------------------------------------------------
// Ruhe und Tagesabrechnung (technik.md 11.2)
// ---------------------------------------------------------------------------
export const MORNING = Object.freeze({ early: 100, late: 90, awake: 60, empty: 50 });
const BED = 'block.bed';
const restRecord = (id, value) => ({ collection: 'rest', id, value });
const sameCell = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 3 && a.every((v, i) => v === b[i]);

/** Energie einer Figur am Morgen nach der Nacht, die gerade endet (liest rest und energy des Stands vor der Abrechnung). */
export function morningEnergy(state, actorId) {
  const { value, max } = energyOf(state, actorId);
  const rest = state?.records?.rest?.[actorId];
  let next = MORNING.awake;
  if (rest) next = Number.isSafeInteger(rest.tick) && rest.tick >= 0 && timeOf(rest.tick, dayLengthOf(state)).minute < LATE_FROM ? MORNING.early : MORNING.late;
  if (value === 0) next = Math.min(next, MORNING.empty);
  return { value: Math.min(max, next), max };
}

export const restRules = Object.freeze({
  'rest.start'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return { reject: 'invalid' };
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...pos) !== BED) return { reject: 'nothing_there' };
    const now = ctx.state.clock.tick;
    const dayLength = dayLengthOf(ctx.state);
    const time = timeOf(now, dayLength);
    if (time.minute < BED_FROM) return { reject: 'too_early' };
    const rest = ctx.state.records.rest ?? {};
    const ids = Object.keys(ctx.state.actors).sort();
    if (ids.some((id) => id !== actorId && sameCell(rest[id]?.bed, pos))) return { reject: 'occupied' };

    const own = rest[actorId];
    const value = { bed: [...pos], tick: own && sameCell(own.bed, pos) && Number.isSafeInteger(own.tick) ? own.tick : now };
    const out = { records: [restRecord(actorId, value)], flush: true };
    // Ruhen danach alle: Tagesende in derselben Revision, 06:00 des nächsten Tags (derselbe Schritt wie 02:00).
    if (ids.every((id) => id === actorId || Object.hasOwn(rest, id))) out.clock = time.day * clockFor(dayLength).dayTicks;
    return out;
  },
  'rest.stop'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [])) return { reject: 'invalid' };
    return Object.hasOwn(ctx.state.records.rest ?? {}, actorId) ? { records: [restRecord(actorId, null)] } : {};
  },
});

/** Tagesabrechnung am Morgen: Kalender, Energie, Ruhe. Prüft billig am Datensatz calendar.main. */
export const daySystem = Object.freeze({
  id: 'day',
  run(ctx) {
    const state = ctx.state;
    const today = dayOf(state);
    const last = state.records?.calendar?.main?.day;
    const known = Number.isSafeInteger(last);
    if (known && today <= last) return null;
    const records = [{ collection: 'calendar', id: 'main', value: { day: today } }];
    if (!known) return { records };
    for (const id of Object.keys(state.actors).sort()) {
      const e = morningEnergy(state, id);
      records.push(energyRecord(id, e.value, e.max));
    }
    for (const id of Object.keys(state.records.rest ?? {}).sort()) records.push(restRecord(id, null));
    return { records };
  },
});

// ---------------------------------------------------------------------------
// Regeln für Aussehen und Gesten
// ---------------------------------------------------------------------------
const INVALID = { reject: 'invalid' };
const isPoint = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const gestureRecord = (id, value) => ({ collection: 'gesture', id, value });

/** Partnerin für eine gemeinsame Geste: zeigt dieselbe Art seit höchstens HUG_WINDOW Schritten und steht nah genug. */
function partnerOf(ctx, actorId, kind) {
  const { actors, clock, records } = ctx.state;
  for (const id of Object.keys(actors).sort()) {
    const g = records.gesture?.[id];
    if (id === actorId || g?.kind !== kind) continue;
    const age = clock.tick - g.tick;
    if (age >= 0 && age <= HUG_WINDOW && dist(actors[id].pos, ctx.actor.pos) <= HUG_DISTANCE) return id;
  }
  return null;
}

export const figureRules = Object.freeze({
  'look.set'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['look'])) return INVALID;
    let look;
    try {
      look = validateLook(payload.look);
    } catch (err) {
      if (err instanceof LookError) return INVALID;
      throw err;
    }
    const records = ctx.state.records;
    const missing = lockedKeys(look, records);
    const out = [{ collection: 'look', id: actorId, value: look }];
    if (!missing.length) return { records: out };
    // Gesperrte Teile: das Stück aus dem Inventar öffnet sie für die ganze Welt.
    let inventory = inventoryOf(ctx.state, actorId);
    const used = new Set();
    for (const key of missing) {
      const piece = pieceOf(key);
      if (!piece?.item) return { reject: 'locked' };
      if (used.has(piece)) continue;
      inventory = take(inventory, piece.item, 1);
      if (!inventory) return { reject: 'locked' };
      used.add(piece);
    }
    out.push(inventoryRecord(actorId, inventory), openRecord(records, [...used].flatMap((p) => p.unlocks)));
    return { records: out };
  },
  'gesture.show'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['kind'], ['target'])) return INVALID;
    const def = typeof payload.kind === 'string' ? gestureDef(payload.kind) : null;
    const aimed = Object.hasOwn(payload, 'target');
    if (!def || (aimed && (!def.target || !isPoint(payload.target)))) return INVALID;
    const me = ctx.actor;
    if (aimed && dist(eyeOf(me.pos, ctx.physics.BODY), payload.target) > TARGET_RANGE) return { reject: 'out_of_reach' };

    const tick = ctx.state.clock.tick;
    const value = { kind: def.id, tick, pos: [...me.pos], ...(aimed ? { target: [...payload.target] } : {}) };
    const other = def.pair ? partnerOf(ctx, actorId, def.id) : null;
    if (!other) return { records: [gestureRecord(actorId, value)], flush: true };
    return {
      records: [
        gestureRecord(actorId, { ...value, with: other }),
        gestureRecord(other, { kind: def.id, tick, pos: [...ctx.state.actors[other].pos], with: actorId }),
      ].sort((a, b) => (a.id < b.id ? -1 : 1)),
      flush: true,
    };
  },
  'gesture.stop'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [])) return INVALID;
    return Object.hasOwn(ctx.state.records.gesture ?? {}, actorId) ? { records: [gestureRecord(actorId, null)] } : {};
  },
});
