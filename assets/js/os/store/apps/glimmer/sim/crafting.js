// crafting.js — Glimmertal: Herstellen an Stationen und von Hand, Fass mit Wartezeit, Essen. Eigentümer: Herstellen und
// Verkaufen (K). Vertrag: technik.md 11.5, dazu 8.4 (Regelform) und 11.2 (Energie, Tag).
//
// Rein: importiert nur aus sim/ und content/, kennt weder Sitzung noch Darstellung, nutzt weder Zufall noch Wanduhr.
// Jede Regel prüft vollständig in der Reihenfolge des Vertrags, bevor sie etwas liefert, und liefert genau eine Gruppe
// ({ records }) für eine Revision oder { reject: grund }. Sie schreibt nie actors, clock oder lastActions.
// „Heute“ ist dayOf(ctx.state) aus sim/clock.js, die Uhr ist ctx.state.clock.tick (laufender Stand der Gastgeberin).
// Die Integration setzt zusammen: { ...baseRules, ...farmRules, ...craftRules, ...tradeRules } (11.11).
//
// Datensätze
//   records.inventory[actorId]    Zutaten weg, Ergebnisse dazu (give, toBar)
//   records.station['x,y,z']      = { pos, recipeId, ready: Tag }        Auftrag am Fass
//   records.energy[actorId]       = { value, max }                       über restore aus sim/clock.js
//   records.meal[actorId]         = { tick, day, shared?: Tag }          letzte Mahlzeit, shared: Tag des gemeinsamen Bonus
//
// craftRules = { 'craft.make', 'craft.start', 'craft.collect', 'food.eat' }   eingefroren
//   craft.make { recipeId, pos?, count = 1 }
//     invalid (Felder, recipeId kein String, pos keine ganze Zelle, count keine ganze Zahl 1…20)
//     · unknown_recipe (kein Rezept oder Rezept mit days) · recipe_locked (Bauplan oder Rezept fehlt noch) · no_station (Rezept braucht eine Station: pos fehlt,
//       checkTarget scheitert oder dort steht nicht ihr Block) · no_material (eine Zutat reicht nicht für count)
//     → inventory: alles aus in weg, alles aus out dazu, je mal count. Ein Rezept von Hand übergeht pos.
//   craft.start { pos, recipeId }      nur Rezepte mit days
//     invalid · unknown_recipe (kein Rezept oder Rezept ohne days) · recipe_locked · no_station (checkTarget oder nicht ihr Block)
//     · occupied (records.station[pos] besteht) · no_material
//     → station[pos] = { pos, recipeId, ready: heute + days }, inventory
//   craft.collect { pos }
//     invalid · no_station (checkTarget scheitert oder dort steht keine Station aus STATIONS)
//     · nothing_there (kein Auftrag, oder der Auftrag gehört zu einer anderen Station) · not_ready (heute < ready)
//     → inventory (out des Rezepts), station[pos] entfällt
//   food.eat { itemId, pos? }
//     invalid (Felder, kein Gegenstand der Art 'food' mit energy, pos keine ganze Zelle) · no_material
//     · full (Energie ist voll und das Gericht hat keine Stärke; 7G: ein Gericht mit Stärke darf man auch satt essen.
//       H22: am Tisch, den pos nennt, auch dann, wenn die andere höchstens SHARED_DISTANCE Blöcke von ihm steht oder dort gerade gegessen hat)
//     → energy (restore um energy des Gerichts), inventory, meal[actorId] = { tick, day, table? }.
//       7G · Tisch: pos darf einen block.table in Reichweite nennen. Sonst gilt der nächste Tisch in Reichweite
//       (checkTarget, Abstand zum Auge, bei Gleichstand y, z, x). meal.table = 'x,y,z' dieses Tischs, ohne Tisch fehlt es.
//       Gemeinsames Essen (7G, technik.md 16.5): hat die andere Figur vor höchstens SHARED_WINDOW Schritten am selben
//       Tisch gegessen (meal.tick, meal.table) und hat keine der beiden heute schon den Bonus erhalten, erhalten beide
//       SHARED_BONUS Energie dazu und meal.shared = heute. Ohne Tisch gibt es das Gericht ohne Bonus.
//       7G · Stärke: trägt das Gericht buff { kind, ticks }, gilt buff[actorId] = { kind, until: Uhr + ticks }. Eine Stärke
//       je Figur, die neuere ersetzt die ältere. Ein Gericht ohne Stärke lässt den Datensatz stehen.
//       Datensätze nach Sammlung, dann Figur sortiert.
//
// SHARED_WINDOW = 600 · SHARED_DISTANCE = 4 (Blöcke zwischen Tischmitte und der anderen) · SHARED_BONUS = 5 · MAX_COUNT = 20
// TABLE = 'block.table'
// buffOf(records, actorId, tick) → { kind, until } oder null   (aus content/recipes.js weitergereicht)
// BUFF_LIGHT = { radius, strength }   Punktlicht einer Figur mit Stärke 'light' für die Darstellung (play.js, OWN_GLOW-Form)
// buffLight(records, actorId, tick) → BUFF_LIGHT oder null
// sharedMeal(delta) → Tag oder null     Diese Revision hat beiden den gemeinsamen Bonus gebracht (Satz, Herz und Klang, H22)
// tableOf(ctx, pos?) → 'x,y,z' des Tischs, an dem die handelnde Figur isst, oder null

import { checkTarget, hasFields, isCell } from './actions.js';
import { inventoryOf, take, give, toBar, inventoryRecord } from './inventory.js';
import { dayOf, energyOf, restore } from './clock.js';
import { recipeLock, recipeOf, stationOf, stationBlock, buffOf } from '../content/recipes.js';
import { itemDef } from '../content/items.js';
import { eyeOf } from './movement.js';
import { friendRecipeLock } from './village.js';   // 7M: Rezepte, die erst die Freundschaft öffnet

export { buffOf };
export const SHARED_WINDOW = 600;
export const SHARED_DISTANCE = 4;
export const SHARED_BONUS = 5;
export const MAX_COUNT = 20;
export const TABLE = 'block.table';
export const BUFF_LIGHT = Object.freeze({ radius: 12, strength: 0.9 });

/** Punktlicht für eine Figur mit der Stärke 'light' (Darstellung, beide Geräte), sonst null. */
export const buffLight = (records, actorId, tick) => (buffOf(records, actorId, tick)?.kind === 'light' ? BUFF_LIGHT : null);

/** Steht jemand höchstens SHARED_DISTANCE Blöcke von der Mitte des Tischs 'x,y,z'? */
const nearTable = (pos, table) => !!table && Math.hypot(...table.split(',').map((v, i) => Number(v) + (i === 1 ? 0 : 0.5) - pos[i])) <= SHARED_DISTANCE;
/** Nur die Revision des gemeinsamen Essens schreibt zwei Mahlzeiten, beide mit dem Tag des Bonus. */
export function sharedMeal(delta) {
  const meals = (delta?.records ?? []).filter((r) => r.collection === 'meal' && r.value);
  return meals.length > 1 && meals.every((r) => Number.isSafeInteger(r.value.shared) && r.value.shared === meals[0].value.shared) ? meals[0].value.shared : null;
}

/** Der Tisch, an dem die handelnde Figur isst: pos, wenn dort ein Tisch in Reichweite steht, sonst der nächste in Reichweite. */
export function tableOf(ctx, pos = null) {
  const isTable = (p) => !checkTarget(ctx, p) && ctx.world.getBlock(...p) === TABLE;
  if (isCell(pos) && isTable(pos)) return key(pos);
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
  const r = Math.ceil(ctx.config.reach);
  const [ex, ey, ez] = eye.map(Math.floor);
  let best = null, bestD = Infinity;
  for (let y = ey - r; y <= ey + r; y++) {
    for (let z = ez - r; z <= ez + r; z++) {
      for (let x = ex - r; x <= ex + r; x++) {
        const p = [x, y, z];
        if (!isTable(p)) continue;
        const d = Math.hypot(x + 0.5 - eye[0], y + 0.5 - eye[1], z + 0.5 - eye[2]);
        if (d < bestD) { best = p; bestD = d; }
      }
    }
  }
  return best ? key(best) : null;
}

const INVALID = Object.freeze({ reject: 'invalid' });
const key = (pos) => pos.join(',');
const stationRecord = (pos, value) => ({ collection: 'station', id: key(pos), value });
const byRecord = (a, b) => (a.collection < b.collection ? -1 : a.collection > b.collection ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Zutaten n-mal abziehen. null, wenn eine nicht reicht. */
function takeAll(inv, input, n) {
  let out = inv;
  for (const id of Object.keys(input).sort()) {
    out = take(out, id, input[id] * n);
    if (!out) return null;
  }
  return out;
}

/** Ergebnisse n-mal gutschreiben, neue Posten auf die Leiste. */
function giveAll(inv, output, n) {
  let out = inv;
  for (const id of Object.keys(output).sort()) out = toBar(give(out, id, output[id] * n), id);
  return out;
}

/** Steht an pos der Block der Station des Rezepts (in Grenzen und Reichweite)? */
const atStation = (ctx, pos, stationId) => isCell(pos) && !checkTarget(ctx, pos) && ctx.world.getBlock(...pos) === stationBlock(stationId);

export const craftRules = Object.freeze({
  /** Sofort herstellen, von Hand oder an der Station des Rezepts, count Mal auf einmal. */
  'craft.make'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['recipeId'], ['pos', 'count']) || typeof payload.recipeId !== 'string') return INVALID;
    const aimed = Object.hasOwn(payload, 'pos');
    if (aimed && !isCell(payload.pos)) return INVALID;
    const count = Object.hasOwn(payload, 'count') ? payload.count : 1;
    if (!Number.isSafeInteger(count) || count < 1 || count > MAX_COUNT) return INVALID;
    const recipe = recipeOf(payload.recipeId);
    if (!recipe || recipe.days) return { reject: 'unknown_recipe' };
    if (recipeLock(recipe.id, ctx.state.records) || friendRecipeLock(recipe.id, ctx.state.records)) return { reject: 'recipe_locked' };
    if (recipe.station !== null && !(aimed && atStation(ctx, payload.pos, recipe.station))) return { reject: 'no_station' };
    const left = takeAll(inventoryOf(ctx.state, actorId), recipe.in, count);
    if (!left) return { reject: 'no_material' };
    return { records: [inventoryRecord(actorId, giveAll(left, recipe.out, count))] };
  },

  /** Einen Auftrag mit Wartezeit beginnen (Fass). Die Zutaten gehen sofort weg. */
  'craft.start'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos', 'recipeId']) || !isCell(payload.pos) || typeof payload.recipeId !== 'string') return INVALID;
    const { pos } = payload;
    const recipe = recipeOf(payload.recipeId);
    if (!recipe || !recipe.days) return { reject: 'unknown_recipe' };
    if (friendRecipeLock(recipe.id, ctx.state.records)) return { reject: 'recipe_locked' };
    if (!atStation(ctx, pos, recipe.station)) return { reject: 'no_station' };
    if (ctx.state.records?.station?.[key(pos)]) return { reject: 'occupied' };
    const left = takeAll(inventoryOf(ctx.state, actorId), recipe.in, 1);
    if (!left) return { reject: 'no_material' };
    return {
      records: [
        inventoryRecord(actorId, left),
        stationRecord(pos, { pos: [...pos], recipeId: recipe.id, ready: dayOf(ctx.state) + recipe.days }),
      ],
    };
  },

  /** Einen fertigen Auftrag abholen: Ergebnis ins Inventar der Abholenden, der Auftrag entfällt. */
  'craft.collect'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return INVALID;
    const { pos } = payload;
    const station = checkTarget(ctx, pos) ? null : stationOf(ctx.world.getBlock(...pos));
    if (!station) return { reject: 'no_station' };
    const job = ctx.state.records?.station?.[key(pos)] ?? null;
    const recipe = job ? recipeOf(job.recipeId) : null;
    if (!recipe || recipe.station !== station.id) return { reject: 'nothing_there' };
    if (dayOf(ctx.state) < job.ready) return { reject: 'not_ready' };
    return {
      records: [
        inventoryRecord(actorId, giveAll(inventoryOf(ctx.state, actorId), recipe.out, 1)),
        stationRecord(pos, null),
      ],
    };
  },

  /** Ein Gericht essen. Zusammen essen gibt beiden einmal am Tag etwas mehr. */
  'food.eat'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['itemId'], ['pos'])) return INVALID;
    if (Object.hasOwn(payload, 'pos') && !isCell(payload.pos)) return INVALID;
    const def = typeof payload.itemId === 'string' ? itemDef(payload.itemId) : null;
    if (def?.kind !== 'food' || !(def.energy > 0)) return INVALID;
    const left = take(inventoryOf(ctx.state, actorId), def.id, 1);
    if (!left) return { reject: 'no_material' };
    const { value, max } = energyOf(ctx.state, actorId);
    const buff = def.buff && Number.isSafeInteger(def.buff.ticks) && def.buff.ticks > 0 ? def.buff : null;
    const tick = ctx.state.clock.tick;
    const today = dayOf(ctx.state);
    const meals = ctx.state.records?.meal ?? {};
    const mine = meals[actorId] ?? null;
    const table = tableOf(ctx, payload.pos ?? null);
    const justAte = (id) => { const m = meals[id], age = tick - m?.tick; return !!table && m?.table === table && age >= 0 && age <= SHARED_WINDOW; };
    // Satt nur an dem Tisch, den die Aktion nennt: Wer bloß in der Nähe steht, verschwendet nichts aus Versehen
    const together = () => isCell(payload.pos) && table === key(payload.pos)
      && Object.keys(ctx.state.actors).some((id) => id !== actorId && (justAte(id) || nearTable(ctx.state.actors[id].pos, table)));
    if (value >= max && !buff && !together()) return { reject: 'full' };
    const partner = !table || mine?.shared === today ? null : Object.keys(ctx.state.actors).sort().find((id) => id !== actorId && justAte(id) && meals[id].shared !== today) ?? null;

    const keep = Number.isSafeInteger(mine?.shared) ? { shared: mine.shared } : {};
    const records = [
      restore(ctx.state, actorId, def.energy + (partner ? SHARED_BONUS : 0)),
      inventoryRecord(actorId, left),
      { collection: 'meal', id: actorId, value: { tick, day: today, ...(table ? { table } : {}), ...keep, ...(partner ? { shared: today } : {}) } },
    ];
    if (buff) records.push({ collection: 'buff', id: actorId, value: { kind: buff.kind, until: tick + buff.ticks } });
    if (partner) {
      records.push(restore(ctx.state, partner, SHARED_BONUS));
      records.push({ collection: 'meal', id: partner, value: { ...meals[partner], shared: today } });
    }
    return { records: records.sort(byRecord) };
  },
});
