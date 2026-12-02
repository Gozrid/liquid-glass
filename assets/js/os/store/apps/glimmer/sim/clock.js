// clock.js — Glimmertal: Uhr und Kalender, dazu die Regeln für Zustände einer Figur (Aussehen, Gesten). Eigentümer: S.
//
// Rein: importiert Nachbarn aus sim/ und die Datentabellen content/gestures.js und content/looks.js. Läuft in Node.
// Die Uhr zählt Simulationsschritte (clock.tick im Zwischenstand). Sie läuft nur in simulation.step, eine Pause hält sie an.
// simulation.setClock(tick) stellt sie vor (sim/actions.js). Phase 2 ergänzt hier Schlaf und Energie.
//
// Uhr (technik.md 9.4)
//   TICKS_PER_MINUTE = 14 · DAY_START = 360 (06:00) · DAY_MINUTES = 1200 (bis 02:00) · DAY_TICKS = 16800
//   timeOf(tick) → { day, minute, hour, min, label, phase }
//     day ab 1 · minute 360…1559 seit Mitternacht des Tagesbeginns (01:59 ist 1559) · hour 0…23 · min 0…59
//     label 'HH:MM' · phase 0…1 Anteil des Spieltags. Tick 0 ist Tag 1 um 06:00, nach 01:59 folgt 06:00 des nächsten Tags.
//   tickAt(day, hour, min = 0) → tick      Umkehrung; 00:00 bis 01:59 gehören zum Spieltag davor, 02:00 ist sein Ende und
//                                          derselbe Schritt wie 06:00 des nächsten Tags. 02:01 bis 05:59 und andere
//                                          ungültige Angaben werfen RangeError.
//
// Regeln (technik.md 9.5, 9.6): figureRules = { 'look.set', 'gesture.show', 'gesture.stop' }
//   look.set { look }               validateLook, schreibt look[actorId]
//   gesture.show { kind, target? }  schreibt gesture[actorId] = { kind, tick, pos, target?, with? } mit Uhr und Fußpunkt des
//                                   laufenden Stands. target nur bei Gesten mit target: true, höchstens TARGET_RANGE vom Auge.
//                                   Umarmen: zeigt die andere Figur seit höchstens HUG_WINDOW Schritten ebenfalls die Geste und
//                                   stehen beide höchstens HUG_DISTANCE auseinander, erhalten beide Datensätze with und denselben
//                                   tick. Die Regel liefert flush: true, damit dieselbe Revision Uhr und Figurenstände trägt.
//   gesture.stop {}                 entfernt gesture[actorId]; ohne Geste angenommen ohne Änderung
//   TARGET_RANGE = 64

import { gestureDef, HUG_WINDOW, HUG_DISTANCE } from '../content/gestures.js';
import { validateLook, LookError } from '../content/looks.js';
import { eyeOf } from './movement.js';
import { hasFields } from './building.js';

export const TICKS_PER_MINUTE = 14;
export const DAY_START = 360;
export const DAY_MINUTES = 1200;
export const DAY_TICKS = DAY_MINUTES * TICKS_PER_MINUTE;
export const TARGET_RANGE = 64;

const MIDNIGHT = 1440;
const pad = (n) => String(n).padStart(2, '0');

export function timeOf(tick) {
  if (!Number.isFinite(tick) || tick < 0) throw new RangeError(`timeOf: ungültiger Schritt ${tick}`);
  const day = Math.floor(tick / DAY_TICKS) + 1;
  const within = tick - (day - 1) * DAY_TICKS;
  const minute = DAY_START + Math.floor(within / TICKS_PER_MINUTE);
  const hour = Math.floor(minute / 60) % 24;
  const min = minute % 60;
  return { day, minute, hour, min, label: `${pad(hour)}:${pad(min)}`, phase: within / DAY_TICKS };
}

export function tickAt(day, hour, min = 0) {
  const ok = Number.isSafeInteger(day) && day >= 1 && Number.isInteger(hour) && hour >= 0 && hour < 24
    && Number.isInteger(min) && min >= 0 && min < 60;
  let minute = hour * 60 + min;
  if (minute < DAY_START) minute += MIDNIGHT;
  if (!ok || minute > DAY_START + DAY_MINUTES) throw new RangeError(`tickAt: keine Spielzeit Tag ${day} ${hour}:${min}`);
  return (day - 1) * DAY_TICKS + (minute - DAY_START) * TICKS_PER_MINUTE;
}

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
    try {
      return { records: [{ collection: 'look', id: actorId, value: validateLook(payload.look) }] };
    } catch (err) {
      if (err instanceof LookError) return INVALID;
      throw err;
    }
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
