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
// reviveRules = { 'thread.revive' }   (eingefroren, 7K · technik.md 16.8) Wiederbeleben mit dem Faden. Nicht in baseRules:
//   die Partie ergänzt sie wie combatRules aus sim/creatures.js.
//   thread.revive { actorId }   actorId = die gefallene Partnerin. Prüfreihenfolge:
//     invalid       Nutzdaten nicht genau { actorId }, unbekannte Figur oder die eigene
//     locked        kein records.ability.thread, die handelnde Figur ist selbst gefallen oder die Frist
//                   COMBAT.REVIVE_WINDOW nach dem Fallen ist um (dann bleibt nur combat.wake)
//     not_needed    die Partnerin ist nicht gefallen
//     out_of_reach  Auge bis Körpermitte der Partnerin > THREAD_RANGE
//     no_sight      wie bei thread.hold
//     → fight[actorId] ohne down, Mut COMBAT.REVIVE_MUT ab jetzt, revived = { by, tick }; flush: true. Kraft und Gegenstände
//       bleiben, die Figur steht an ihrem Ort wieder auf.
//
// knownItem(blocks, id)   aus content/items.js weitergereicht: sim/actions.js importiert nur ./x.js (Reinheitsprüfung 0b-s)
//                         und prüft damit die Leiste (inventory.bar, technik.md 10.3).

import { THREAD_RANGE, SIGHT_SLACK } from '../content/thread.js';
import { eyeOf } from './movement.js';
import { hasFields } from './building.js';
import { COMBAT, fightOf } from './creatures.js';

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

// 7K · Wiederbeleben mit dem Faden (technik.md 16.8)
const HEART = 0.9;
export const reviveRules = Object.freeze({
  'thread.revive'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['actorId']) || typeof payload.actorId !== 'string') return INVALID;
    const other = payload.actorId;
    if (other === actorId || !Object.hasOwn(ctx.state.actors, other)) return INVALID;
    const records = ctx.state.records ?? {};
    const own = fightOf(records, actorId);
    const fallen = fightOf(records, other);
    const tick = ctx.state.clock.tick;
    if (!records.ability?.thread || own?.down) return { reject: 'locked' };
    if (!fallen?.down) return { reject: 'not_needed' };
    if (tick > fallen.down.tick + COMBAT.REVIVE_WINDOW) return { reject: 'locked' };
    const pos = ctx.state.actors[other].pos;
    const target = [pos[0], pos[1] + HEART, pos[2]];
    const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
    const dir = [target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]];
    const d = Math.hypot(...dir);
    if (d > THREAD_RANGE) return { reject: 'out_of_reach' };
    const raycast = ctx.physics?.raycast;
    if (typeof raycast === 'function' && d > SIGHT_SLACK && raycast(ctx.world, eye, dir, d - SIGHT_SLACK)) return { reject: 'no_sight' };
    const { down, hit, ...rest } = fallen;
    const value = { ...rest, mut: COMBAT.REVIVE_MUT, at: tick, revived: { by: actorId, tick } };
    return { flush: true, records: [{ collection: 'fight', id: other, value }] };
  },
});
