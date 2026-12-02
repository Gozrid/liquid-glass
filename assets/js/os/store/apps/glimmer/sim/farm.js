// farm.js — Glimmertal: Saatgut holen, Beet hacken, säen. Eigentümer: Hofleben (F). Vertrag: technik.md 10.2 und 10.3.
//
// Rein: importiert nur aus sim/ und content/, kennt weder Sitzung noch Darstellung, nutzt weder Zufall noch Uhrzeit.
// Jede Regel prüft vollständig in der Reihenfolge aus 10.3, bevor sie etwas liefert, und liefert genau eine Gruppe
// ({ blocks, records }) für eine Revision oder { reject: grund }. Sie schreibt nie actors, clock oder lastActions.
// Die Integration setzt zusammen: withChapter({ ...baseRules, ...farmRules }, fadenprobe) (10.3, Registrierung).
//
// Datensätze
//   records.field['x,y,z']                    = { pos: [x,y,z], tilled: tick, crop?: { id, sown: tick, by: actorId } }
//   records.inventory[actorId].items[itemId]    Saat aus SEED_SOURCES; seed.take gibt, farm.sow nimmt
//   records.ability.farm                        Freischaltung von farm.till und farm.sow (in 1K nur die Hofprobe)
//
// farmRules = { 'seed.take', 'farm.till', 'farm.sow' }   eingefroren
//   seed.take { pos }
//     invalid (pos keine ganze Zelle, Feld fehlt oder zusätzlich) · out_of_bounds, out_of_reach (checkTarget)
//     · nothing_there (Block ist keine Quelle aus SEED_SOURCES) · not_lit (lightersOf leer)
//     · own_thread (lightersOf nennt nur die eigene Figur)
//     → blocks [{ pos, block.air }]; inventory der Nehmenden und der ersten anderen Figur aus lightersOf, je + each Stück
//       über give und toBar, Datensätze nach Figuren-ID sortiert. Keine Freischaltung nötig: ohne Faden kein Licht.
//   farm.till { pos }
//     invalid · locked (kein records.ability.farm) · out_of_bounds, out_of_reach
//     · not_tillable (kein block.grass oder die Zelle darüber ist nicht Luft)
//     → blocks [{ pos, block.soil }]; field[pos] = { pos, tilled: Uhr }
//   farm.sow { pos, itemId }
//     invalid (wie oben, oder itemId ist keine Saat aus CROPS) · locked · out_of_bounds, out_of_reach
//     · not_soil (kein block.soil oder kein field-Datensatz) · no_material (keine Saat im Inventar)
//     → blocks [{ pos, block.soil_sown }]; field[pos] mit crop = { id, sown: Uhr, by }, danach inventory der Säenden
//   Uhr ist ctx.state.clock.tick, der laufende Stand der Gastgeberin.

import { AIR, isCell, checkTarget, hasFields } from './actions.js';
import { inventoryOf, take, give, toBar, inventoryRecord } from './inventory.js';
import { lightersOf } from '../content/thread.js';
import { cropOfSeed, SEED_SOURCES } from '../content/farm.js';

const GRASS = 'block.grass', SOIL = 'block.soil', SOWN = 'block.soil_sown';
const INVALID = Object.freeze({ reject: 'invalid' });

const fieldKey = (pos) => pos.join(',');
const fieldOf = (ctx, pos) => ctx.state.records?.field?.[fieldKey(pos)] ?? null;
const unlocked = (ctx) => !!ctx.state.records?.ability?.farm;
const validPos = (payload, more = []) => hasFields(payload, ['pos', ...more]) && isCell(payload.pos);   // genau diese Felder
const fieldRecord = (pos, value) => ({ collection: 'field', id: fieldKey(pos), value });

export const farmRules = Object.freeze({
  /** Saatgut aus einem beleuchteten Bündel holen: Nehmende und Halterin erhalten je each Samen, das Bündel wird Luft. */
  'seed.take'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const blockId = ctx.world.getBlock(...pos);
    const source = Object.hasOwn(SEED_SOURCES, blockId) ? SEED_SOURCES[blockId] : null;
    if (!source) return { reject: 'nothing_there' };
    const lighters = lightersOf(ctx.state.records, ctx.state.actors, pos);
    if (!lighters.length) return { reject: 'not_lit' };
    const holder = lighters.find((id) => id !== actorId);
    if (!holder) return { reject: 'own_thread' };
    const receivers = [actorId, holder].sort();
    return {
      blocks: [{ pos: [...pos], blockId: AIR }],
      records: receivers.map((id) => inventoryRecord(id, toBar(give(inventoryOf(ctx.state, id), source.itemId, source.each), source.itemId))),
    };
  },

  /** Gras mit Luft darüber wird Ackerboden, das Feld merkt sich den Zeitpunkt. */
  'farm.till'(ctx, { payload }) {
    if (!validPos(payload)) return INVALID;
    if (!unlocked(ctx)) return { reject: 'locked' };
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (ctx.world.getBlock(...pos) !== GRASS || ctx.world.getBlock(pos[0], pos[1] + 1, pos[2]) !== AIR) return { reject: 'not_tillable' };
    return {
      blocks: [{ pos: [...pos], blockId: SOIL }],
      records: [fieldRecord(pos, { pos: [...pos], tilled: ctx.state.clock.tick })],
    };
  },

  /** Säen: Block, Feld und Inventar der Säenden in einer Revision. */
  'farm.sow'(ctx, { actorId, payload }) {
    if (!validPos(payload, ['itemId'])) return INVALID;
    const crop = cropOfSeed(payload.itemId);
    if (!crop) return INVALID;
    if (!unlocked(ctx)) return { reject: 'locked' };
    const { pos, itemId } = payload;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (ctx.world.getBlock(...pos) !== SOIL || !field) return { reject: 'not_soil' };
    const left = take(inventoryOf(ctx.state, actorId), itemId, 1);
    if (!left) return { reject: 'no_material' };
    return {
      blocks: [{ pos: [...pos], blockId: SOWN }],
      records: [
        fieldRecord(pos, { ...field, pos: [...pos], crop: { id: crop.id, sown: ctx.state.clock.tick, by: actorId } }),
        inventoryRecord(actorId, left),
      ],
    };
  },
});
