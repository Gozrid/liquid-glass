// thread.js — Glimmertal: Regeln des Glimmerfadens (Halten und Loslassen). Eigentümer: S.
//
// Rein: importiert Nachbarn aus sim/ und die Datentabellen content/thread.js und content/items.js. Läuft in Node.
// Welt, Blocktabelle und Blickstrahl kommen über ctx (technik.md 8.4, 10.3): ctx.physics.raycast aus world/collision.js.
// sim/actions.js übernimmt threadRules in baseRules. Maße und Prüffunktionen (THREAD_RANGE, SIGHT_SLACK, threadActive,
// lightersOf …) stehen allein in content/thread.js, damit Sim, Darstellung und Bedienung dieselben fragen.
//
// Datensatz (technik.md 10.2): records.thread[actorId] = { target: [x,y,z], pos: [x,y,z], tick }
//   target  Zielpunkt des Lichts (Gleitkomma) · pos  Fußpunkt der Halterin beim Halten · tick  Uhr beim Halten
//
// threadRules = { 'thread.hold', 'thread.release' }   (eingefroren)
//   thread.hold { target: [x,y,z] }   Prüfreihenfolge:
//     invalid       Nutzdaten kein schlichtes Objekt mit genau target, target kein [x,y,z] endlicher Zahlen
//     locked        kein records.ability.thread
//     out_of_reach  Auge bis target > THREAD_RANGE
//     out_of_bounds Zielzelle außerhalb der Welt
//     no_sight      Abstand d > SIGHT_SLACK und ctx.physics.raycast(world, Auge, target − Auge, d − SIGHT_SLACK) trifft
//     → thread[actorId] = { target, pos: Fußpunkt, tick: Uhr } mit flush: true (dieselbe Revision trägt Uhr und
//       Figurenstände, also stimmen pos und actors[id].pos überein). Ein eigener Faden wird ersetzt.
//     Fehlt ctx.physics.raycast, wirft die Regel (wie eine fehlerhafte Regel, 8.4): die Simulation ändert nichts.
//   thread.release {}   invalid (Nutzdaten nicht {}) · entfernt thread[actorId]; ohne Faden angenommen ohne Datensatz
//
// knownItem(blocks, id)   aus content/items.js weitergereicht: sim/actions.js importiert nur ./x.js (Reinheitsprüfung 0b-s)
//                         und prüft damit die Leiste (inventory.bar, technik.md 10.3).

import { THREAD_RANGE, SIGHT_SLACK } from '../content/thread.js';
import { eyeOf } from './movement.js';
import { hasFields } from './building.js';

export { knownItem } from '../content/items.js';

const INVALID = { reject: 'invalid' };
const isPoint = (p) => Array.isArray(p) && p.length === 3 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2]);
const threadRecord = (id, value) => ({ collection: 'thread', id, value });

export const threadRules = Object.freeze({
  'thread.hold'(ctx, { actorId, payload }) {
    const raycast = ctx.physics?.raycast;
    if (typeof raycast !== 'function') throw new TypeError('thread.hold: physics.raycast fehlt (world/collision.js)');
    if (!hasFields(payload, ['target']) || !isPoint(payload.target)) return INVALID;
    if (!ctx.state.records.ability?.thread) return { reject: 'locked' };

    const target = [...payload.target];
    const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
    const dir = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]];
    const d = Math.hypot(...dir);
    if (d > THREAD_RANGE) return { reject: 'out_of_reach' };
    if (!ctx.world.inBounds(...target.map(Math.floor))) return { reject: 'out_of_bounds' };
    if (d > SIGHT_SLACK && raycast(ctx.world, eye, dir, d - SIGHT_SLACK)) return { reject: 'no_sight' };

    const value = { target, pos: [...ctx.actor.pos], tick: ctx.state.clock.tick };
    return { records: [threadRecord(actorId, value)], flush: true };
  },
  'thread.release'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [])) return INVALID;
    return Object.hasOwn(ctx.state.records.thread ?? {}, actorId) ? { records: [threadRecord(actorId, null)] } : {};
  },
});
