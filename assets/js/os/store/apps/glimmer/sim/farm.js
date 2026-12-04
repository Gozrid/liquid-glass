// farm.js — Glimmertal: Hofleben. Saatgut holen, Beete, Gießen, Ernten, Tiere, Bienen und die Tagesabrechnung des Hofs.
// Eigentümer: Hofleben (F). Vertrag: technik.md 10.3 (seed.take), 11.2 (Systeme, Energie) und 11.3.
//
// Rein: importiert nur aus sim/ und content/, kennt weder Sitzung noch Darstellung, nutzt weder Zufall noch Uhrzeit.
// Jede Regel prüft vollständig in der Reihenfolge aus 11.3, bevor sie etwas liefert, und liefert genau eine Gruppe
// ({ blocks, records }) für eine Revision oder { reject: grund }. Sie schreibt nie actors, clock oder lastActions.
// „heute“ ist dayOf(ctx.state), die laufende Uhr. Kraft kostet über spend (sim/clock.js), der Energiedatensatz steht in
// derselben Gruppe. ctx.water (sim/water.js, 11.4) darf fehlen oder null sein: dann gibt es kein abgeleitetes Wasser.
// Die Integration setzt zusammen: Regeln { ...baseRules, ...farmRules, … }, Systeme [daySystem, farmSystem, tradeSystem].
//
// Datensätze (11.3)
//   records.field['x,y,z']  = { pos, tilled: tick, wet?: day, crop?: { id, sown: tick, by, days?: Zahl, ripe?: true, dead?: true } }
//                             days fehlt nach dem Säen (gilt als 0, wie in Welten der Hofprobe), farmSystem schreibt es beim
//                             ersten Wachstumstag.
//   records.can[actorId]    = { water: 0…Füllmenge }
//   records.animal[id]      = { id, kind, home: [x,y,z], born: day, fed?: day, since, mood: 0…5, ready?: true, petted?: day }
//   records.trough['x,y,z'] = { pos, feed }
//   records.hive['x,y,z']   = { pos, since, ready?: true }
//   records.farmday.main    = { day }
//
// farmRules (eingefroren), Prüfreihenfolge je Regel:
//   seed.take { pos }            invalid · out_of_bounds, out_of_reach · nothing_there · not_lit · own_thread          (10.3)
//   farm.till { pos }            invalid · checkTarget · not_tillable (kein block.grass/block.dirt oder darüber keine Luft)
//                                · no_energy (Hacke: toolOf(inv,'hoe').energy, ohne 5) → block.soil, field, energy
//   farm.sow { pos, itemId }     invalid (keine Saat aus CROPS) · checkTarget · not_soil (kein block.soil oder kein Feld)
//                                · wrong_season · no_material → block.soil_sown, field.crop = { id, sown, by }, inventory
//   farm.water { pos }           invalid · checkTarget · not_soil (kein Feld auf block.soil/soil_sown) · no_tool · no_water
//                                · not_needed (wet ist heute) · no_energy (Kanne: energy 1) → field.wet = heute, can − 1, energy
//   can.fill { pos }             invalid · checkTarget · no_tool · no_water (weder block.water noch ctx.water.levelAt > 0)
//                                → can.water = Füllmenge der besten Kanne
//   farm.harvest { pos }         invalid · checkTarget · not_soil (kein Feld mit Pflanze auf block.soil_sown)
//                                · not_ripe · no_energy (1). Tot oder unbekannte Pflanze: ohne Ernte und Kraft weg, block.soil.
//                                Reif: Ernte (give, toBar), mit regrow days = crop.days − regrow ohne ripe, sonst weg, block.soil.
//   farm.clear { pos }           invalid · checkTarget · not_soil (kein Feld auf block.soil, oder mit Pflanze) → Feld weg, block.grass
//   animal.place { pos, itemId } invalid (kein Tier) · checkTarget · nothing_there (kein block.trough) · no_material
//                                · no_room (TROUGH_ANIMALS Tiere mit home pos) → animal['a' + (rev + 1)], inventory
//   animal.feed { pos }          invalid · checkTarget · nothing_there · no_material (kein Futter) · full (Trog voll)
//                                → trough.feed + min(vorhanden, Platz), inventory
//   animal.pet { id }            invalid · nothing_there · out_of_reach (Auge bis animalPose(…).pos > reach) · not_needed
//                                → mood + 1 (höchstens MOOD_MAX), petted = heute
//   animal.collect { id }        invalid · nothing_there · out_of_reach · not_ready → Produkt (Laune 5: zwei), ready weg, since 0
//   hive.collect { pos }         invalid · checkTarget · nothing_there (kein block.hive) · not_ready (kein Datensatz oder nicht
//                                ready) → item.honey, ready weg, since 0
//
// farmSystem = { id: 'farm', run(ctx) → { records } oder null }   (11.2, 11.3)
//   heute = calendar.main.day. Fehlt farmday.main: nur farmday = heute (ohne calendar: dayOf). Sonst bei farmday < heute genau
//   ein Tag d = farmday + 1 in einer Revision, Vortag d − 1. Reihenfolge der Datensätze: field, animal, trough, hive (je nach
//   Kennung), dann farmday. Räumt Felder, Tröge und Stöcke ohne passenden Block ab. Bienenstöcke findet es in world.edits().
//   Ändert keine Blöcke und nie die Uhr.

import { AIR, isCell, checkTarget, hasFields } from './actions.js';
import { inventoryOf, countOf, take, give, toBar, inventoryRecord } from './inventory.js';
import { spend, dayOf, calendarOf } from './clock.js';
import { eyeOf } from './movement.js';
import { lightersOf } from '../content/thread.js';
import { toolOf } from '../content/recipes.js';
import {
  cropOfSeed, cropById, stageOf, SEED_SOURCES, animalById, animalOfItem, weatherOf, wetsFields, animalPose,
  FEED, HONEY, TROUGH_MAX, TROUGH_ANIMALS, HIVE_EVERY, HIVE_FLOWERS, HIVE_RADIUS, MOOD_MAX, MOOD_START,
} from '../content/farm.js';

const GRASS = 'block.grass', DIRT = 'block.dirt', SOIL = 'block.soil', SOWN = 'block.soil_sown';
const WATER = 'block.water', TROUGH = 'block.trough', HIVE = 'block.hive';
const HAND_ENERGY = 5;              // Hacken ohne Hacke (11.3)
const PICK_ENERGY = 1;              // Ernten
const WATER_NEAR = 3;
const INVALID = Object.freeze({ reject: 'invalid' });

const cellKey = (pos) => pos.join(',');
const recordsOf = (ctx, collection) => ctx.state.records?.[collection] ?? {};
const fieldOf = (ctx, pos) => recordsOf(ctx, 'field')[cellKey(pos)] ?? null;
const validPos = (payload, more = []) => hasFields(payload, ['pos', ...more]) && isCell(payload.pos);   // genau diese Felder
const validId = (payload) => hasFields(payload, ['id']) && typeof payload.id === 'string' && payload.id.length > 0;
const rec = (collection, id, value) => ({ collection, id, value });
const fieldRecord = (pos, value) => rec('field', cellKey(pos), value);
const blockAt = (ctx, pos) => ctx.world.getBlock(...pos);
const today = (ctx) => dayOf(ctx.state);
const seasonOf = (day) => calendarOf(day).season;
const waterOf = (ctx) => ctx.water ?? null;
const sortedKeys = (map) => Object.keys(map).sort();

/** Pflanze ohne Reife- und Todesmarke, mit neuen Feldern. */
function cropWith(crop, change) {
  const out = { ...crop, ...change };
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return out;
}

/** Feld ohne Pflanze, alle übrigen Angaben (tilled, wet) bleiben. */
function withoutCrop(field) {
  const { crop, ...rest } = field;
  return rest;
}

/** Abstand Auge der handelnden Figur bis zum Tier im Bild. */
function reachesAnimal(ctx, animal) {
  const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
  const { pos } = animalPose(animal, ctx.state.clock.tick);
  return Math.hypot(pos[0] - eye[0], pos[1] - eye[1], pos[2] - eye[2]) <= ctx.config.reach;
}

export const farmRules = Object.freeze({
  /** Saatgut aus einem beleuchteten Bündel holen: Nehmende und Halterin erhalten je each Samen, das Bündel wird Luft. */
  'seed.take'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const blockId = blockAt(ctx, pos);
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

  /** Gras oder Erde mit Luft darüber wird Ackerboden. Kraft nach der besten Hacke, von Hand HAND_ENERGY. */
  'farm.till'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const ground = blockAt(ctx, pos);
    if ((ground !== GRASS && ground !== DIRT) || ctx.world.getBlock(pos[0], pos[1] + 1, pos[2]) !== AIR) return { reject: 'not_tillable' };
    const energy = spend(ctx.state, actorId, toolOf(inventoryOf(ctx.state, actorId), 'hoe')?.energy ?? HAND_ENERGY);
    if (!energy) return { reject: 'no_energy' };
    return {
      blocks: [{ pos: [...pos], blockId: SOIL }],
      records: [fieldRecord(pos, { pos: [...pos], tilled: ctx.state.clock.tick }), energy],
    };
  },

  /** Säen: Block, Feld und Inventar der Säenden in einer Revision. Nur in einer Jahreszeit der Pflanze. */
  'farm.sow'(ctx, { actorId, payload }) {
    if (!validPos(payload, ['itemId'])) return INVALID;
    const crop = cropOfSeed(payload.itemId);
    if (!crop) return INVALID;
    const { pos, itemId } = payload;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (blockAt(ctx, pos) !== SOIL || !field) return { reject: 'not_soil' };
    if (!crop.seasons.includes(seasonOf(today(ctx)))) return { reject: 'wrong_season' };
    const left = take(inventoryOf(ctx.state, actorId), itemId, 1);
    if (!left) return { reject: 'no_material' };
    return {
      blocks: [{ pos: [...pos], blockId: SOWN }],
      records: [
        fieldRecord(pos, { ...withoutCrop(field), pos: [...pos], crop: { id: crop.id, sown: ctx.state.clock.tick, by: actorId } }),
        inventoryRecord(actorId, left),
      ],
    };
  },

  /** Gießen mit der Kanne: das Feld ist heute nass, die Kanne verliert eine Füllung. */
  'farm.water'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    const ground = blockAt(ctx, pos);
    if (!field || (ground !== SOIL && ground !== SOWN)) return { reject: 'not_soil' };
    const can = toolOf(inventoryOf(ctx.state, actorId), 'can');
    if (!can) return { reject: 'no_tool' };
    const day = today(ctx);
    if (wetsFields(weatherOf(ctx.state.seed, day))) return { reject: 'not_needed' };
    const water = recordsOf(ctx, 'can')[actorId]?.water ?? 0;
    if (!(water >= 1)) return { reject: 'no_water' };
    if (field.wet === day) return { reject: 'not_needed' };
    const energy = spend(ctx.state, actorId, can.energy);
    if (!energy) return { reject: 'no_energy' };
    return { records: [fieldRecord(pos, { ...field, wet: day }), rec('can', actorId, { water: water - 1 }), energy] };
  },

  /** Kanne füllen an einer Quelle (block.water) oder an abgeleitetem Wasser (ctx.water). */
  'can.fill'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const can = toolOf(inventoryOf(ctx.state, actorId), 'can');
    if (!can) return { reject: 'no_tool' };
    const water = waterOf(ctx);
    if (blockAt(ctx, pos) !== WATER && !(water && water.levelAt(...pos) > 0)) return { reject: 'no_water' };
    return { records: [rec('can', actorId, { water: can.power })] };
  },

  /** Ernten: reife Pflanze ins Inventar, tote ohne Ernte weg. */
  'farm.harvest'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (!field?.crop || blockAt(ctx, pos) !== SOWN) return { reject: 'not_soil' };
    const def = cropById(field.crop.id);
    const cleared = { blocks: [{ pos: [...pos], blockId: SOIL }], records: [fieldRecord(pos, { ...withoutCrop(field), pos: [...pos] })] };
    if (field.crop.dead || !def) return cleared;
    if (!field.crop.ripe) return { reject: 'not_ripe' };
    const energy = spend(ctx.state, actorId, PICK_ENERGY);
    if (!energy) return { reject: 'no_energy' };
    const inventory = inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), def.produce, def.yield), def.produce));
    if (def.regrow) {
      const crop = cropWith(field.crop, { days: def.days - def.regrow, ripe: undefined });
      return { records: [fieldRecord(pos, { ...field, crop }), inventory, energy] };
    }
    return { blocks: cleared.blocks, records: [...cleared.records, inventory, energy] };
  },

  /** Leeres Feld zurück zu Gras (Abbauen auf Ackerboden). */
  'farm.clear'(ctx, { payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (!field || field.crop || blockAt(ctx, pos) !== SOIL) return { reject: 'not_soil' };
    return { blocks: [{ pos: [...pos], blockId: GRASS }], records: [fieldRecord(pos, null)] };
  },

  /** Ein Tier aus dem Inventar an einen Trog setzen. */
  'animal.place'(ctx, { actorId, payload }) {
    if (!validPos(payload, ['itemId'])) return INVALID;
    const def = animalOfItem(payload.itemId);
    if (!def) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (blockAt(ctx, pos) !== TROUGH) return { reject: 'nothing_there' };
    const left = take(inventoryOf(ctx.state, actorId), def.item, 1);
    if (!left) return { reject: 'no_material' };
    const key = cellKey(pos);
    const there = Object.values(recordsOf(ctx, 'animal')).filter((a) => Array.isArray(a?.home) && cellKey(a.home) === key).length;
    if (there >= TROUGH_ANIMALS) return { reject: 'no_room' };
    const id = `a${ctx.state.rev + 1}`;
    return {
      records: [
        rec('animal', id, { id, kind: def.id, home: [...pos], born: today(ctx), since: 0, mood: MOOD_START }),
        inventoryRecord(actorId, left),
      ],
    };
  },

  /** Futter in den Trog: so viel, wie passt und vorhanden ist. */
  'animal.feed'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (blockAt(ctx, pos) !== TROUGH) return { reject: 'nothing_there' };
    const inv = inventoryOf(ctx.state, actorId);
    const have = countOf(inv, FEED);
    if (!have) return { reject: 'no_material' };
    const feed = recordsOf(ctx, 'trough')[cellKey(pos)]?.feed ?? 0;
    const n = Math.min(have, TROUGH_MAX - feed);
    if (n <= 0) return { reject: 'full' };
    return {
      records: [rec('trough', cellKey(pos), { pos: [...pos], feed: feed + n }), inventoryRecord(actorId, take(inv, FEED, n))],
    };
  },

  /** Ein Tier streicheln: einmal am Tag, hebt die Laune. */
  'animal.pet'(ctx, { payload }) {
    if (!validId(payload)) return INVALID;
    const animal = recordsOf(ctx, 'animal')[payload.id];
    if (!animal) return { reject: 'nothing_there' };
    if (!reachesAnimal(ctx, animal)) return { reject: 'out_of_reach' };
    const day = today(ctx);
    if (animal.petted === day) return { reject: 'not_needed' };
    return { records: [rec('animal', payload.id, { ...animal, mood: Math.min(MOOD_MAX, (animal.mood ?? MOOD_START) + 1), petted: day })] };
  },

  /** Das Produkt eines Tiers nehmen. Bei bester Laune zwei Stück. */
  'animal.collect'(ctx, { actorId, payload }) {
    if (!validId(payload)) return INVALID;
    const animal = recordsOf(ctx, 'animal')[payload.id];
    if (!animal) return { reject: 'nothing_there' };
    if (!reachesAnimal(ctx, animal)) return { reject: 'out_of_reach' };
    const def = animalById(animal.kind);
    if (!animal.ready || !def) return { reject: 'not_ready' };
    const n = animal.mood >= MOOD_MAX ? 2 : 1;
    const { ready, ...rest } = animal;
    return {
      records: [
        rec('animal', payload.id, { ...rest, since: 0 }),
        inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), def.product, n), def.product)),
      ],
    };
  },

  /** Honig aus einem vollen Bienenstock. */
  'hive.collect'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (blockAt(ctx, pos) !== HIVE) return { reject: 'nothing_there' };
    const hive = recordsOf(ctx, 'hive')[cellKey(pos)];
    if (!hive?.ready) return { reject: 'not_ready' };
    const { ready, ...rest } = hive;
    return {
      records: [
        rec('hive', cellKey(pos), { ...rest, pos: [...pos], since: 0 }),
        inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), HONEY, 1), HONEY)),
      ],
    };
  },
});

// ---------------------------------------------------------------------------
// Tagesabrechnung des Hofs
// ---------------------------------------------------------------------------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Blumen ab Stufe 2 im Würfel HIVE_RADIUS um pos (|dx|, |dy|, |dz| ≤ HIVE_RADIUS), lebend. */
function flowersNear(fields, pos) {
  let n = 0;
  for (const f of fields) {
    const def = cropById(f.crop?.id);
    if (!def || def.kind !== 'flower' || f.crop.dead || !Array.isArray(f.pos)) continue;
    if (f.pos.some((v, i) => Math.abs(v - pos[i]) > HIVE_RADIUS)) continue;
    if (stageOf(def, f.crop.days) >= 2) n++;
  }
  return n;
}

/** Weltzellen der Bienenstöcke aus den Ortsvorlagen, einmal beim Laden ermittelt. */
export function hiveSites(places) {
  const sites = [];
  for (const { origin, place } of places) {
    const hive = place.palette.indexOf(HIVE);
    if (hive === -1) continue;
    for (const [x, y, z, block] of place.cells) {
      if (block === hive) sites.push([origin[0] + x, origin[1] + y, origin[2] + z]);
    }
  }
  return sites;
}

// Lichtsaat wirkt bis zu drei Blöcke weit, auch jenseits der Teilstückgrenze.
export function lightSeedNear(world, [x, y, z]) {
  for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
    if (dx * dx + dz * dz > 9) continue;
    for (let dy = -1; dy <= 1; dy++) {
      if (world.getBlock(x + dx, y + dy, z + dz) === 'block.lichtsaat') return true;
    }
  }
  return false;
}

/** Morgen von Tag d: Felder, Tiere, Tröge, Bienen. → Datensätze ohne farmday */
function settleDay(ctx, d) {
  const out = [];
  const records = ctx.state.records ?? {};
  const before = d - 1;
  const weather = before >= 1 ? weatherOf(ctx.state.seed, before) : 'sun';
  const rained = wetsFields(weather);
  const season = seasonOf(d);
  const prevSeason = before >= 1 ? seasonOf(before) : season;
  const water = waterOf(ctx);
  let settled = false;
  const nearWater = (pos) => {
    if (!water) return false;
    if (!settled) { water.settle?.(); settled = true; }
    return !!water.near(pos, WATER_NEAR);
  };

  // Felder
  const fields = records.field ?? {};
  const flowersBefore = [];
  for (const key of sortedKeys(fields)) {
    const field = fields[key];
    const ground = Array.isArray(field?.pos) ? ctx.world.getBlock(...field.pos) : null;
    if (ground !== SOIL && ground !== SOWN) { out.push(rec('field', key, null)); continue; }
    flowersBefore.push(field);
    const crop = field.crop;
    const def = cropById(crop?.id);
    if (!def || crop.dead) continue;
    let next;
    if (!def.seasons.includes(season)) next = cropWith(crop, { dead: true, ripe: undefined });
    else if (!crop.ripe && (field.wet === before || rained || nearWater(field.pos))) {
      const growth = lightSeedNear(ctx.world, field.pos) ? 2 : 1;
      const days = Math.min(def.days, (Number.isFinite(crop.days) ? crop.days : 0) + growth);
      next = cropWith(crop, { days, ripe: days >= def.days ? true : undefined });
    }
    if (next && !same(next, crop)) out.push(rec('field', key, { ...field, crop: next }));
  }

  // Tiere und Tröge
  const animals = records.animal ?? {};
  const troughs = records.trough ?? {};
  const feed = {};                 // Futter je Trog nach dem Fressen
  for (const key of sortedKeys(troughs)) {
    const t = troughs[key];
    if (!Array.isArray(t?.pos) || ctx.world.getBlock(...t.pos) !== TROUGH) { out.push(rec('trough', key, null)); continue; }
    feed[key] = t.feed ?? 0;
  }
  for (const id of sortedKeys(animals)) {
    const a = animals[id];
    const def = animalById(a?.kind);
    if (!def || !Array.isArray(a.home)) continue;
    const key = cellKey(a.home);
    let next;
    if (Object.hasOwn(feed, key) && feed[key] >= def.eats) {
      feed[key] -= def.eats;
      const since = (a.since ?? 0) + 1;
      next = { ...a, fed: d, since, ...(since >= def.every ? { ready: true } : {}) };
    } else {
      next = { ...a, mood: Math.max(0, (a.mood ?? MOOD_START) - 1) };
    }
    if (!same(next, a)) out.push(rec('animal', id, next));
  }
  for (const key of Object.keys(feed).sort()) {
    if (feed[key] !== (troughs[key].feed ?? 0)) out.push(rec('trough', key, { ...troughs[key], feed: feed[key] }));
  }

  // Auch Stöcke aus Ortsbauplänen (z. B. Anselms Stand) arbeiten nach denselben Blütenregeln.
  const hives = records.hive ?? {};
  const placed = new Map();
  for (const pos of ctx.config?.hives ?? []) placed.set(cellKey(pos), pos);
  for (const e of ctx.world.edits?.() ?? []) if (e.blockId === HIVE) placed.set(cellKey(e.pos), [...e.pos]);
  const keys = [...new Set([...Object.keys(hives), ...placed.keys()])].sort();
  const busy = prevSeason !== 'winter' && weather !== 'storm';
  for (const key of keys) {
    const h = hives[key] ?? { pos: placed.get(key), since: 0 };
    if (!Array.isArray(h.pos) || ctx.world.getBlock(...h.pos) !== HIVE) {
      if (hives[key]) out.push(rec('hive', key, null));
      continue;
    }
    let next = h;
    if (busy && flowersNear(flowersBefore, h.pos) >= HIVE_FLOWERS) {
      const since = (h.since ?? 0) + 1;
      next = { ...h, since, ...(since >= HIVE_EVERY ? { ready: true } : {}) };
    }
    if (!hives[key] || !same(next, h)) out.push(rec('hive', key, next));
  }

  const order = { field: 0, animal: 1, trough: 2, hive: 3 };
  return out.sort((a, b) => order[a.collection] - order[b.collection] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export const farmSystem = Object.freeze({
  id: 'farm',
  run(ctx) {
    const records = ctx.state.records ?? {};
    const done = records.farmday?.main?.day;
    const calendarDay = records.calendar?.main?.day;
    if (!Number.isSafeInteger(done)) {
      const day = Number.isSafeInteger(calendarDay) ? calendarDay : dayOf(ctx.state);
      return { records: [rec('farmday', 'main', { day })] };
    }
    if (!Number.isSafeInteger(calendarDay) || done >= calendarDay) return null;
    const d = done + 1;
    return { records: [...settleDay(ctx, d), rec('farmday', 'main', { day: d })] };
  },
});
