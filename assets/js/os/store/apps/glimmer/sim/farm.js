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
//     wide: true                 (H11, wahlfrei) hackt mit derselben Kraft das Muster der besten Hacke (tillCells), das Ziel zuerst.
//                                Nur das Ziel muss die Prüfungen bestehen, weitere Felder fallen sonst einfach weg
//   farm.sow { pos, itemId }     invalid (keine Saat aus CROPS) · checkTarget · not_soil (kein block.soil oder kein Feld)
//                                · wrong_season · no_material → block.soil_sown, field.crop = { id, sown, by }, inventory
//   farm.water { pos }           invalid · checkTarget · not_soil (kein Feld auf block.soil/soil_sown) · no_tool
//                                · not_needed (Regen, oder der Pflanze hilft kein Wasser mehr: needsWater, H12) · no_water
//                                · not_needed (wet ist heute) · no_energy (Kanne: energy 1) → field.wet = heute, can − 1, energy
//   can.fill { pos }             invalid · checkTarget · no_tool · no_water (weder block.water noch ctx.water.levelAt > 0)
//                                → can.water = Füllmenge der besten Kanne
//   farm.harvest { pos }         invalid · checkTarget · not_soil (kein Feld mit Pflanze auf block.soil_sown)
//                                · not_ripe · no_energy (1). Tot oder unbekannte Pflanze: ohne Ernte und Kraft weg, block.soil.
//                                Reif: Ernte (give, toBar), mit regrow days = crop.days − regrow ohne ripe, sonst weg, block.soil.
//   farm.clear { pos, uproot? }  invalid · checkTarget · not_soil (kein Feld auf block.soil, oder mit Pflanze) → Feld weg, block.grass
//                                uproot: true gräbt aus (H8): not_soil (kein Feld mit Pflanze auf block.soil_sown) · not_needed (reif,
//                                verdorrt oder unbekannt: farm.harvest) → block.soil, tilled und wet bleiben. Ein Baum gibt seinen Setzling
//   animal.place { pos, itemId } invalid (kein Tier) · checkTarget · nothing_there (kein block.trough) · no_material
//                                · no_room (TROUGH_ANIMALS Tiere mit home pos) → animal['a' + (rev + 1)], inventory
//   animal.feed { pos }          invalid · checkTarget · nothing_there · no_material (kein Futter) · full (Trog voll)
//                                → trough.feed + min(vorhanden, Platz, FEED_STEP), inventory
//   animal.pet { id }            invalid · nothing_there · out_of_reach (Auge bis animalPose(…).pos > reach) · not_needed
//                                → mood + 1 (höchstens MOOD_MAX), petted = heute
//   animal.collect { id }        invalid · nothing_there · out_of_reach · not_ready → Produkt (Laune 5: zwei), ready weg, since 0
//   hive.collect { pos }         invalid · checkTarget · nothing_there (kein block.hive) · not_ready (kein Datensatz oder nicht
//                                ready) → item.honey, ready weg, since 0
//
// 7F · Pflanzen und Glimmerwesen (technik.md 16.4). farm.sow und farm.harvest in farmRules erweitert, neue Regeln in
// farmExtraRules (eingefroren, eigene Ausfuhr wie blueprintRules; die Partie setzt { ...farmRules, ...farmExtraRules }):
//   records.field[…].crop  + fertilized?: true (gedüngt bis zur nächsten Ernte) · picked?: day (Baum: Tag der letzten Ernte)
//   records.pet[actorId]   = { kind: 'pet.<art>', mood: 1…5, since: day, petted?: day, gift?: { itemId, count } }   höchstens eines
//   farm.sow                   … · not_soil · locked (Glimmerpflanze vor dem Finale) · wrong_season (sowSeasons: Bäume plant) · …
//   farm.harvest               Baum: Ernte, ripe und fertilized weg, picked = heute, der Baum bleibt stehen.
//   farm.fertilize { pos }     invalid · checkTarget · not_soil (kein Feld mit Pflanze auf block.soil_sown) · not_needed (tot,
//                              reif, schon gedüngt, Baum ausgewachsen) · no_material (kein item.fertilizer)
//                              → crop.fertilized = true, inventory − 1
//   pet.adopt { pos }          invalid · checkTarget · locked (Finale offen) · not_now (vor 21:00) · nothing_there (an pos keine
//                              reife Glimmerpflanze) · not_needed (Figur hat schon ein Wesen) · no_material (keine Glimmerbeere)
//                              → pet[actorId] = { kind: petOfCrop(Pflanze), mood: 3, since: heute }, inventory − 1
//   pet.pet { owner }          invalid · nothing_there (owner ohne Wesen oder Figur) · out_of_reach (fremdes Wesen: Auge weiter
//                              als reach + PET_REACH von der Figur owner) · not_needed (heute schon) → mood + 1 (≤ 5), petted
//   pet.collect {}             invalid · nothing_there (kein eigenes Wesen) · not_ready (kein Mitbringsel) → gift ins Inventar
// farmSystem zusätzlich: Bäume wachsen nur gegossen und nicht im Winter (Lichtsaat +1, Dünger +1, höchstens bis days), tragen
//   ausgewachsen in der Erntezeit (ripe am Morgen, nach der Ernte wieder ab picked + regrow), verlieren ripe außerhalb; sie
//   sterben nie. Einjährige mit Dünger wachsen +1 (mit Lichtsaat +2), nie über days. Wesen: ohne Streicheln am Vortag mood − 1
//   (nicht unter 1, nicht am Tag nach dem Gewinnen), ohne liegendes Mitbringsel petGift(seed, d, actorId, pet). Reihenfolge:
//   field, animal, trough, hive, pet.
// Hilfen für die Integration (rein): isNight(tick) · petProps({ records, actors, tick }) · wildPetProps({ records, tick })
//   · petAt({ eye, dir, limit, pets }) · farmUseOf({ target, pet, held, records, actorId, tick }) (Kopfkommentare unten).
//
// Ankündigungen (Korrekturen H19, technik.md 11.8, rein, stehen am Ende der Datei)
//   dayNotes(day, records, { actorId, berries, village, shadows }) → [Satz…]   höchstens NOTES_MAX Einträge für die Morgenkarte. village: Es gibt
//                                              Lindhain, dann kündigt sie das Fest an (G11): zwei Tage vorher und am Tag selbst. berries: Dieses Gerät
//                                              hat noch nicht erfahren, dass reife Glimmerpflanzen Besuch anlocken (H16). shadows:
//                                              Es hat eine Nacht mit Schatten gesehen und weiß noch nichts vom Faden (G16)
//   seeksPet(records, actorId) → Boolean       Finale vorbei, die Figur hat noch kein eigenes Glimmerwesen
//   eveningNote({ day, minute }, records) → { id, text } oder null     was am Abend und in der Nacht gerade zu sagen ist
//
// farmSystem = { id: 'farm', run(ctx) → { records } oder null }   (11.2, 11.3)
//   heute = calendar.main.day. Fehlt farmday.main: nur farmday = heute (ohne calendar: dayOf). Sonst bei farmday < heute genau
//   ein Tag d = farmday + 1 in einer Revision, Vortag d − 1. Reihenfolge der Datensätze: field, animal, trough, hive (je nach
//   Kennung), dann farmday. Räumt Felder, Tröge und Stöcke ohne passenden Block ab. Bienenstöcke findet es in world.edits().
//   Eine Blume versorgt an einem Morgen höchstens HIVES_PER_FLOWER Stöcke (hivesFed, H9).
//   Tiere ohne Trog an home ziehen vor dem Fressen zum nächsten Trog mit freiem Platz um (nextTrough, Korrekturen H7).
//   Ändert keine Blöcke und nie die Uhr.

import { AIR, isCell, checkTarget, hasFields } from './actions.js';
import { festGiftNote, nextFestival, paceNote, wishNote } from './village.js';
import { inventoryOf, countOf, take, give, toBar, inventoryRecord } from './inventory.js';
import { spend, dayOf, calendarOf, timeOf, dayLengthOf, SEASON_DAYS } from './clock.js';
import { eyeOf } from './movement.js';
import { findNote } from './finds.js';
import { lightersOf } from '../content/thread.js';
import { toolOf, effort, buffOf } from '../content/recipes.js';
import { itemDef } from '../content/items.js';
import { SEASON_TEXT } from '../content/blocks.js';
import {
  cropOfSeed, cropById, needsWater, stageOf, SEED_SOURCES, animalById, animalOfItem, weatherOf, wetsFields, animalPose,
  FEED, FEED_STEP, HONEY, TROUGH_MAX, TROUGH_ANIMALS, HIVE_EVERY, HIVE_FLOWERS, HIVES_PER_FLOWER, HIVE_RADIUS, MOOD_MAX, MOOD_START,
  sowSeasons, finaleDone, FERTILIZER, GLIMMER_FRUIT, PETS_AT_NIGHT, petById, petOfCrop, petPose, wildPose, petGift, PET_MOOD_START, PET_MOOD_MIN,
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
/** 7G: Stärke „Ausdauer“ halbiert die Kraft fürs Hacken und Gießen (effort, auf Viertel abgerundet). */
const stamina = (ctx, actorId) => buffOf(ctx.state.records, actorId, ctx.state.clock.tick)?.kind === 'stamina';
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

const tillable = (ctx, [x, y, z]) => [GRASS, DIRT].includes(ctx.world.getBlock(x, y, z)) && ctx.world.getBlock(x, y + 1, z) === AIR;
/**
 * H11: Felder eines Schlags von from (Fußpunkt der Figur) auf target. power 3: eine Reihe aus drei Feldern von der Figur weg, power 9:
 * drei mal drei mit dem Ziel in der vorderen Mitte, sonst nur das Ziel. Weg heißt: entlang der größeren waagrechten Richtung, bei
 * Gleichstand entlang x.
 */
export function tillCells(from, target, power) {
  const [x, y, z] = target, dx = x + 0.5 - from[0], dz = z + 0.5 - from[2];
  const [ax, az] = Math.abs(dx) >= Math.abs(dz) ? [dx < 0 ? -1 : 1, 0] : [0, dz < 0 ? -1 : 1];
  const cells = [[x, y, z]];
  for (let far = 0; far < (power >= 3 ? 3 : 1); far++) for (const side of power >= 9 ? [0, -1, 1] : [0]) {
    if (far || side) cells.push([x + ax * far + az * side, y, z + az * far + ax * side]);
  }
  return cells;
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
    const wide = payload?.wide === true;
    if (!validPos(payload, wide ? ['wide'] : [])) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (!tillable(ctx, pos)) return { reject: 'not_tillable' };
    const hoe = toolOf(inventoryOf(ctx.state, actorId), 'hoe');
    const energy = spend(ctx.state, actorId, effort(hoe?.energy ?? HAND_ENERGY, stamina(ctx, actorId)));
    if (!energy) return { reject: 'no_energy' };
    const cells = tillCells(ctx.actor.pos, pos, wide ? hoe?.power ?? 1 : 1).filter((c) => ctx.world.inBounds(...c) && tillable(ctx, c));
    return {
      blocks: cells.map((c) => ({ pos: c, blockId: SOIL })),
      records: [...cells.map((c) => fieldRecord(c, { pos: [...c], tilled: ctx.state.clock.tick })), energy],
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
    if (crop.glimmer && !finaleDone(ctx.state.records)) return { reject: 'locked' };           // 7F
    if (!sowSeasons(crop).includes(seasonOf(today(ctx)))) return { reject: 'wrong_season' };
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
    if (wetsFields(weatherOf(ctx.state.seed, day)) || (field.crop && !needsWater(field.crop))) return { reject: 'not_needed' };
    const water = recordsOf(ctx, 'can')[actorId]?.water ?? 0;
    if (!(water >= 1)) return { reject: 'no_water' };
    if (field.wet === day) return { reject: 'not_needed' };
    const energy = spend(ctx.state, actorId, effort(can.energy, stamina(ctx, actorId)));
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
    if (def.tree) {                                    // 7F: der Baum bleibt stehen und trägt nach regrow Tagen wieder
      const crop = cropWith(field.crop, { ripe: undefined, fertilized: undefined, picked: today(ctx) });
      return { records: [fieldRecord(pos, { ...field, crop }), inventory, energy] };
    }
    if (def.regrow) {
      const crop = cropWith(field.crop, { days: def.days - def.regrow, ripe: undefined, fertilized: undefined });
      return { records: [fieldRecord(pos, { ...field, crop }), inventory, energy] };
    }
    return { blocks: cleared.blocks, records: [...cleared.records, inventory, energy] };
  },

  /** Abbauen auf Ackerboden: leeres Feld zurück zu Gras, mit uproot die Pflanze heraus. */
  'farm.clear'(ctx, { actorId, payload }) {
    const uproot = payload?.uproot === true;
    if (!validPos(payload, uproot ? ['uproot'] : [])) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (uproot) {                                      // H8: Pflanze ausgraben, das Beet bleibt
      if (!field?.crop || blockAt(ctx, pos) !== SOWN) return { reject: 'not_soil' };
      const def = cropById(field.crop.id);
      if (!def || field.crop.dead || field.crop.ripe) return { reject: 'not_needed' };
      const back = def.tree ? [inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), def.seed, 1), def.seed))] : [];
      return { blocks: [{ pos: [...pos], blockId: SOIL }], records: [fieldRecord(pos, { ...withoutCrop(field), pos: [...pos] }), ...back] };
    }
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

  /** Futter in den Trog: höchstens FEED_STEP, so viel, wie passt und vorhanden ist. */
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
    const n = Math.min(have, TROUGH_MAX - feed, FEED_STEP);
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

/** 7F · Dünger und Glimmerwesen. Die Partie ergänzt sie neben farmRules: { ...farmRules, ...farmExtraRules }. */
export const farmExtraRules = Object.freeze({

  /** Düngen: die wachsende Pflanze wächst bis zur nächsten Ernte an jedem Wachstumsmorgen einen Tag mehr. */
  'farm.fertilize'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    const field = fieldOf(ctx, pos);
    if (!field?.crop || blockAt(ctx, pos) !== SOWN) return { reject: 'not_soil' };
    if (!fertilizable(field.crop)) return { reject: 'not_needed' };
    const left = take(inventoryOf(ctx.state, actorId), FERTILIZER, 1);
    if (!left) return { reject: 'no_material' };
    return { records: [fieldRecord(pos, { ...field, crop: { ...field.crop, fertilized: true } }), inventoryRecord(actorId, left)] };
  },

  /** Ein Glimmerwesen gewinnen: nachts an seiner reifen Glimmerpflanze eine Glimmerbeere anbieten. Höchstens eines je Figur. */
  'pet.adopt'(ctx, { actorId, payload }) {
    if (!validPos(payload)) return INVALID;
    const pos = payload.pos;
    const why = checkTarget(ctx, pos);
    if (why) return { reject: why };
    if (!finaleDone(ctx.state.records)) return { reject: 'locked' };
    if (!isNight(ctx.state.clock.tick, dayLengthOf(ctx.state))) return { reject: 'not_now' };
    const kind = wildKindAt(fieldOf(ctx, pos), blockAt(ctx, pos));
    if (!kind) return { reject: 'nothing_there' };
    if (recordsOf(ctx, 'pet')[actorId]) return { reject: 'not_needed' };
    const left = take(inventoryOf(ctx.state, actorId), GLIMMER_FRUIT, 1);
    if (!left) return { reject: 'no_material' };
    return {
      records: [rec('pet', actorId, { kind: kind.id, mood: PET_MOOD_START, since: today(ctx) }), inventoryRecord(actorId, left)],
    };
  },

  /** Ein Glimmerwesen streicheln (das eigene oder das der anderen): einmal am Tag, hebt die Laune. */
  'pet.pet'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['owner']) || typeof payload.owner !== 'string' || !payload.owner) return INVALID;
    const pet = recordsOf(ctx, 'pet')[payload.owner];
    const owner = ctx.state.actors?.[payload.owner];
    if (!pet || !petById(pet.kind) || !owner) return { reject: 'nothing_there' };
    if (payload.owner !== actorId) {
      const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
      const [x, y, z] = owner.pos;
      if (Math.hypot(x - eye[0], y + 0.5 - eye[1], z - eye[2]) > ctx.config.reach + PET_REACH) return { reject: 'out_of_reach' };
    }
    const day = today(ctx);
    if (pet.petted === day) return { reject: 'not_needed' };
    return { records: [rec('pet', payload.owner, { ...pet, mood: Math.min(MOOD_MAX, (pet.mood ?? PET_MOOD_START) + 1), petted: day })] };
  },

  /** Das Mitbringsel des eigenen Glimmerwesens nehmen. */
  'pet.collect'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [])) return INVALID;
    const pet = recordsOf(ctx, 'pet')[actorId];
    if (!pet || !petById(pet.kind)) return { reject: 'nothing_there' };
    const gift = pet.gift;
    if (!gift || typeof gift.itemId !== 'string' || !Number.isSafeInteger(gift.count) || gift.count < 1) return { reject: 'not_ready' };
    const { gift: _, ...rest } = pet;
    return {
      records: [
        rec('pet', actorId, rest),
        inventoryRecord(actorId, toBar(give(inventoryOf(ctx.state, actorId), gift.itemId, gift.count), gift.itemId)),
      ],
    };
  },
});

// ---------------------------------------------------------------------------
// 7F · Hilfen für Regeln, Abrechnung und Ansicht (rein)
// ---------------------------------------------------------------------------
export const NIGHT_FROM = 21 * 60;     // 21:00 bis zum Tagesende (02:00), wie die Schatten (14)
export const PET_REACH = 1.2;          // so weit steht das Wesen höchstens neben seiner Figur
export const WILD_MAX = 6;             // höchstens so viele wilde Glimmerwesen im Bild
export const PET_RADIUS = 0.55;        // Trefferkugel für den Blick (petAt)

/** Nacht im Sinne der Glimmerwesen: ab 21:00 bis zum Ende des Spieltags. dayLength: Tageslänge der Welt (7N, Vorgabe 14). */
export const isNight = (tick, dayLength) => Number.isFinite(tick) && tick >= 0 && timeOf(tick, dayLength).minute >= NIGHT_FROM;

/** Lässt sich die Pflanze düngen? Lebend, nicht reif, noch ohne Dünger, ein Baum nur solange er wächst. */
function fertilizable(crop) {
  const def = cropById(crop?.id);
  if (!def || crop.dead || crop.ripe || crop.fertilized) return false;
  return !(def.tree && (crop.days ?? 0) >= def.days);
}

/** Art des wilden Wesens über einem Feld: reife, lebende Glimmerpflanze auf block.soil_sown, sonst null. */
function wildKindAt(field, ground) {
  if (ground !== SOWN || !field?.crop?.ripe || field.crop.dead) return null;
  return petOfCrop(field.crop.id);
}

/** Morgen eines Baums: wächst (nicht im Winter, nur gegossen), trägt ausgewachsen in seiner Erntezeit. */
function treeMorning(crop, def, d, season, watered, light) {
  let c = crop;
  const days = Number.isFinite(c.days) ? c.days : 0;
  if (days < def.days && season !== 'winter' && watered()) {
    const grown = Math.min(def.days, days + 1 + (light() ? 1 : 0) + (c.fertilized ? 1 : 0));
    c = cropWith(c, { days: grown, fertilized: grown >= def.days ? undefined : c.fertilized });
  }
  if ((c.days ?? 0) < def.days) return c;
  const inSeason = def.seasons.includes(season);
  if (inSeason && !c.ripe && (!Number.isSafeInteger(c.picked) || d - c.picked >= def.regrow)) return cropWith(c, { ripe: true });
  if (!inSeason && c.ripe) return cropWith(c, { ripe: undefined });
  return c;
}

const sameKey = (pos) => (Array.isArray(pos) ? pos.join(',') : '');
const actorList = (actors) => (Array.isArray(actors) ? actors : Object.values(actors ?? {}));

/**
 * Glimmerwesen der Figuren als Darstellungsobjekte: { kind: 'pet', id: 'pet.<art>', key, owner, pos, yaw, mood, gift, sleep, night }.
 * actors = Figuren im Bild ({ id, pos, yaw, rest? }, Liste oder Abbildung), tick = Uhr. Ruht die Figur im Bett, schläft das
 * Wesen am Fußende. Gleiche Eingaben, gleiche Liste.
 */
export function petProps({ records = {}, actors = [], tick = 0 } = {}) {
  const list = actorList(actors);
  const props = [];
  for (const id of sortedKeys(records.pet ?? {})) {
    const p = records.pet[id];
    const def = petById(p?.kind);
    const owner = list.find((a) => a?.id === id);
    if (!def || !Array.isArray(owner?.pos)) continue;
    const bed = owner.rest?.bed;
    const pose = Array.isArray(bed) && bed.length === 3
      ? { pos: [bed[0] + 0.5, bed[1] + (def.fly ? 1.1 : 0.56), bed[2] + 0.8], yaw: Math.PI }
      : petPose(owner, tick, def.id);
    props.push({ kind: 'pet', id: def.id, key: id, owner: id, pos: pose.pos, yaw: pose.yaw,
      mood: Number.isFinite(p.mood) ? p.mood : PET_MOOD_START, gift: !!p.gift, sleep: Array.isArray(bed), night: isNight(tick, dayLengthOf(records)) });
  }
  return props;
}

/** Wilde Glimmerwesen nachts nach dem Finale über reifen Glimmerpflanzen (Schlüsselreihenfolge, höchstens WILD_MAX). */
export function wildPetProps({ records = {}, tick = 0 } = {}) {
  if (!finaleDone(records) || !isNight(tick, dayLengthOf(records))) return [];
  const out = [];
  for (const k of sortedKeys(records.field ?? {})) {
    const f = records.field[k];
    if (!Array.isArray(f?.pos)) continue;
    const def = wildKindAt(f, SOWN);
    if (!def) continue;
    const pose = wildPose(f.pos, tick, def.id);
    out.push({ kind: 'pet', id: def.id, key: `wild:${k}`, wild: true, field: [...f.pos], pos: pose.pos, yaw: pose.yaw, mood: 5, gift: false, night: true });
    if (out.length >= WILD_MAX) break;
  }
  return out;
}

/** Wesen im Blick: das nächste, dessen Trefferkugel (PET_RADIUS) der Blickstrahl (dir normiert) innerhalb von limit trifft. */
export function petAt({ eye, dir, limit, pets = [] } = {}) {
  let best = null, bestT = Infinity;
  for (const p of pets) {
    if (!Array.isArray(p?.pos)) continue;
    const lift = petById(p.id)?.fly ? 0.1 : 0.3;
    const c = [p.pos[0] - eye[0], p.pos[1] + lift - eye[1], p.pos[2] - eye[2]];
    const t = c[0] * dir[0] + c[1] * dir[1] + c[2] * dir[2];
    if (t <= 0 || t > limit + PET_RADIUS || t >= bestT) continue;
    if (c[0] * c[0] + c[1] * c[1] + c[2] * c[2] - t * t > PET_RADIUS * PET_RADIUS) continue;
    best = p;
    bestT = t;
  }
  return best;
}

const nameOf = (id) => itemDef(id)?.name ?? '';

const TAKE_FRUIT = 'Nimm eine Glimmerbeere in die Hand.';
/** Sucht die Figur noch ihr Glimmerwesen? Erst nach dem Finale, höchstens eines je Figur. */
export const seeksPet = (records, actorId) => !!actorId && finaleDone(records) && !records.pet?.[actorId];

/**
 * Was „Benutzen“ an Glimmerwesen und mit Dünger tut, bevor hof.js · useOf greift. → Use ({ kind, payload, verb, what? }),
 * { none: true } (heute schon gestreichelt) oder null (useOf entscheidet). pet = Ergebnis von petAt, held = Kennung in der Hand,
 * tick = Uhr. Reihenfolge: eigenes Wesen (Mitbringsel, Streicheln), fremdes Wesen (Streicheln), wildes Wesen (Glimmerbeere
 * anbieten), Feld mit Dünger in der Hand (Düngen), Feld mit reifer Glimmerpflanze und Glimmerbeere in der Hand (Anbieten).
 * Wer nach dem Finale noch kein Wesen hat, erfährt hier davon (H16): Mit der Beere in der Hand bleibt die Pflanze am Tag stehen
 * ({ none, hint }), sonst trägt das Ernten eine zweite Zeile note. Ob vor der Pflanze oder hinter dem
 * wilden Wesen etwas anderes dran ist, weiß hof.js · handUse.
 */
export function farmUseOf({ target = null, pet = null, held = null, records = {}, actorId = null, tick = 0 } = {}) {
  const day = timeOf(Number.isFinite(tick) && tick >= 0 ? tick : 0, dayLengthOf(records)).day;
  const seeking = seeksPet(records, actorId);
  const adopt = (pos, kind) => (seeking && isNight(tick, dayLengthOf(records)) && held === GLIMMER_FRUIT && kind
    ? { kind: 'pet.adopt', payload: { pos: [...pos] }, verb: 'Anbieten', what: `${nameOf(GLIMMER_FRUIT)} für ${kind.name}` } : null);
  if (pet && !pet.wild) {
    const own = records.pet?.[pet.owner];
    if (!own) return null;
    if (pet.owner === actorId && own.gift) return { kind: 'pet.collect', payload: {}, verb: 'Mitbringsel nehmen', what: nameOf(own.gift.itemId) };
    if (own.petted === day) return { none: true };
    return { kind: 'pet.pet', payload: { owner: pet.owner }, verb: 'Streicheln', what: petById(own.kind)?.name ?? '' };
  }
  if (pet?.wild && Array.isArray(pet.field)) {
    const use = adopt(pet.field, petById(pet.id));
    if (use) return use;
  }
  if (target?.blockId === SOWN && Array.isArray(target.hit)) {
    const field = records.field?.[sameKey(target.hit)];
    if (held === FERTILIZER && fertilizable(field?.crop)) {
      return { kind: 'farm.fertilize', payload: { pos: [...target.hit] }, verb: 'Düngen', what: cropById(field.crop.id).name };
    }
    const kind = wildKindAt(field, SOWN), use = adopt(target.hit, kind);
    if (use) return use;
    if (kind && seeking) {
      const night = isNight(tick, dayLengthOf(records));
      if (!night && held === GLIMMER_FRUIT) return { none: true, hint: PETS_AT_NIGHT };
      return { kind: 'farm.harvest', payload: { pos: [...target.hit] }, verb: 'Ernten', what: nameOf(cropById(field.crop.id).produce), note: night ? TAKE_FRUIT : 'ab 21 Uhr kommt Besuch' };
    }
  }
  return pet?.wild && seeking && isNight(tick, dayLengthOf(records)) ? { none: true, hint: TAKE_FRUIT } : null;
}

// ---------------------------------------------------------------------------
// Tagesabrechnung des Hofs
// ---------------------------------------------------------------------------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Findet der Stock an pos HIVE_FLOWERS lebende Blumen ab Stufe 2 im Würfel HIVE_RADIUS (|dx|, |dy|, |dz| ≤ HIVE_RADIUS), die noch keine
 * HIVES_PER_FLOWER Stöcke versorgen (H9)? Dann belegt er die ersten davon in used (Zellschlüssel der Blume → Stöcke).
 */
function flowersNear(fields, pos, used) {
  const free = [];
  for (const f of fields) {
    const def = cropById(f.crop?.id);
    if (!def || def.kind !== 'flower' || f.crop.dead || !Array.isArray(f.pos)) continue;
    if (f.pos.some((v, i) => Math.abs(v - pos[i]) > HIVE_RADIUS)) continue;
    const flower = cellKey(f.pos);
    if (stageOf(def, f.crop.days) < 2 || (used.get(flower) ?? 0) >= HIVES_PER_FLOWER) continue;
    free.push(flower);
    if (free.length < HIVE_FLOWERS) continue;
    for (const k of free) used.set(k, (used.get(k) ?? 0) + 1);
    return true;
  }
  return false;
}

/**
 * Alle stehenden Bienenstöcke in Schlüsselreihenfolge: Zellschlüssel → { pos, fed }. fed = genug Blumen (flowersNear), über alle Stöcke
 * zusammen gezählt. Gesucht wird in sites (hiveSites), den Änderungen der Welt und den Datensätzen. Auch die Partie fragt danach, wenn
 * ein Stock leer ist.
 */
export function hivesFed({ world, sites = [], records = {} }, fields = sortedKeys(records.field ?? {}).map((k) => records.field[k])) {
  const at = new Map();
  const add = (pos) => { if (Array.isArray(pos) && world.getBlock(...pos) === HIVE) at.set(cellKey(pos), [...pos]); };
  sites.forEach(add);
  for (const e of world.edits?.() ?? []) if (e.blockId === HIVE) add(e.pos);
  for (const h of Object.values(records.hive ?? {})) add(h?.pos);
  const used = new Map();
  return new Map([...at.keys()].sort().map((k) => [k, { pos: at.get(k), fed: flowersNear(fields, at.get(k), used) }]));
}

/** Weltzellen eines Blocks aus den Ortsvorlagen, einmal beim Laden ermittelt: Bienenstöcke, Tröge. */
export const hiveSites = (places) => sitesOf(places, HIVE);
export const troughSites = (places) => sitesOf(places, TROUGH);
function sitesOf(places, blockId) {
  const sites = [];
  for (const { origin, place } of places) {
    const want = place.palette.indexOf(blockId);
    if (want === -1) continue;
    for (const [x, y, z, block] of place.cells) {
      if (block === want) sites.push([origin[0] + x, origin[1] + y, origin[2] + z]);
    }
  }
  return sites;
}

/** Alle Tröge, die jetzt stehen, als [[x,y,z]…] nach Zellschlüssel: aus sites (troughSites), den Änderungen der Welt und den Datensätzen. */
export function troughsOf({ world, sites = [], records = {} }) {
  const found = new Map();
  const add = (pos) => { if (Array.isArray(pos) && world.getBlock(...pos) === TROUGH) found.set(cellKey(pos), [...pos]); };
  sites.forEach(add);
  for (const e of world.edits?.() ?? []) if (e.blockId === TROUGH) add(e.pos);
  for (const t of Object.values(records.trough ?? {})) add(t?.pos);
  return sortedKeys(Object.fromEntries(found)).map((key) => found.get(key));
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

/** H7: der nächste Trog für ein Tier ohne Trog: höchstens MOVE_FAR waagrecht und MOVE_HIGH senkrecht entfernt, mit freiem Platz.
 *  taken = Zellschlüssel → Tiere. Bei gleichem Abstand gilt der kleinere Schlüssel (Reihenfolge von troughs), sonst null. */
const MOVE_FAR = 16, MOVE_HIGH = 4;
function nextTrough(home, troughs, taken) {
  let best = null, bestD = Infinity;
  for (const pos of troughs) {
    const [dx, dy, dz] = pos.map((v, i) => v - home[i]);
    const flat = dx * dx + dz * dz, d = flat + dy * dy;
    if (flat > MOVE_FAR * MOVE_FAR || Math.abs(dy) > MOVE_HIGH || d >= bestD || (taken[cellKey(pos)] ?? 0) >= TROUGH_ANIMALS) continue;
    best = pos;
    bestD = d;
  }
  return best;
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
    const watered = () => field.wet === before || rained || nearWater(field.pos);
    if (def.tree) next = treeMorning(crop, def, d, season, watered, () => lightSeedNear(ctx.world, field.pos));     // 7F
    else if (!def.seasons.includes(season)) next = cropWith(crop, { dead: true, ripe: undefined });
    else if (!crop.ripe && watered()) {
      // Lichtsaat +1, Dünger (7F) +1, zusammen nie über die Reife hinaus
      const growth = 1 + (lightSeedNear(ctx.world, field.pos) ? 1 : 0) + (crop.fertilized ? 1 : 0);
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
  const standing = Object.keys(animals).length ? troughsOf({ world: ctx.world, sites: ctx.config?.troughs, records }) : [];
  const taken = {};                // Tiere je stehendem Trog, Umzüge dieses Morgens eingerechnet
  for (const pos of standing) taken[cellKey(pos)] = 0;
  const housed = (a) => Array.isArray(a?.home) && Object.hasOwn(taken, cellKey(a.home));
  for (const a of Object.values(animals)) if (housed(a)) taken[cellKey(a.home)]++;
  for (const id of sortedKeys(animals)) {
    let a = animals[id];
    const def = animalById(a?.kind);
    if (!def || !Array.isArray(a.home)) continue;
    if (!housed(a)) {              // H7: Ohne Trog zieht das Tier um und frisst dort gleich mit
      const home = nextTrough(a.home, standing, taken);
      if (home) { a = { ...a, home: [...home] }; taken[cellKey(home)]++; }
    }
    const key = cellKey(a.home);
    let next;
    if (Object.hasOwn(feed, key) && feed[key] >= def.eats) {
      feed[key] -= def.eats;
      const since = (a.since ?? 0) + 1;
      next = { ...a, fed: d, since, ...(since >= def.every ? { ready: true } : {}) };
    } else {
      next = { ...a, mood: Math.max(0, (a.mood ?? MOOD_START) - 1) };
    }
    if (!same(next, animals[id])) out.push(rec('animal', id, next));
  }
  for (const key of Object.keys(feed).sort()) {
    if (feed[key] !== (troughs[key].feed ?? 0)) out.push(rec('trough', key, { ...troughs[key], feed: feed[key] }));
  }

  // Auch Stöcke aus Ortsbauplänen (z. B. Anselms Stand) arbeiten nach denselben Blütenregeln.
  const hives = records.hive ?? {};
  const placed = hivesFed({ world: ctx.world, sites: ctx.config?.hives, records }, flowersBefore);
  const busy = prevSeason !== 'winter' && weather !== 'storm';
  for (const key of Object.keys(hives)) if (!placed.has(key)) out.push(rec('hive', key, null));
  for (const [key, { pos, fed }] of placed) {
    const h = hives[key] ?? { pos, since: 0 };
    let next = h;
    if (busy && fed) {
      const since = (h.since ?? 0) + 1;
      next = { ...h, since, ...(since >= HIVE_EVERY ? { ready: true } : {}) };
    }
    if (!hives[key] || !same(next, h)) out.push(rec('hive', key, next));
  }

  // 7F · Glimmerwesen: Laune sinkt ohne Streicheln am Vortag (nie unter PET_MOOD_MIN), Mitbringsel aus Tag und Startwert
  const pets = records.pet ?? {};
  for (const id of sortedKeys(pets)) {
    const p = pets[id];
    if (!petById(p?.kind)) continue;
    const next = { ...p };
    if (p.petted !== before && Number.isSafeInteger(p.since) && p.since < before) {
      next.mood = Math.max(PET_MOOD_MIN, (Number.isFinite(p.mood) ? p.mood : PET_MOOD_START) - 1);
    }
    if (!p.gift) {
      const gift = petGift(ctx.state.seed, d, id, next);
      if (gift) next.gift = gift;
    }
    if (!same(next, p)) out.push(rec('pet', id, next));
  }

  const order = { field: 0, animal: 1, trough: 2, hive: 3, pet: 4 };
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

// ---------------------------------------------------------------------------
// Ankündigungen für Morgenkarte und Abend (Korrekturen H19)
// ---------------------------------------------------------------------------
export const NOTES_MAX = 3;
const TURN_DAYS = 3;                // so viele Tage vorher kündigt sich die Jahreszeit an
const EVENING = 18 * 60, MIDNIGHT = 24 * 60, LAST_CALL = 25 * 60 + 30;

/** Lebende Pflanzen, die beim nächsten Wechsel der Jahreszeit verdorren (settleDay). Bäume überstehen ihn. */
function doomedBy(season, records) {
  return Object.values(records.field ?? {}).filter((f) => {
    const def = cropById(f?.crop?.id);
    return def && !def.tree && !f.crop.dead && !def.seasons.includes(season);
  });
}
/** Tage bis zum nächsten Wechsel und die Jahreszeit danach. */
function turnOf(day) {
  const left = SEASON_DAYS - calendarOf(day).dayOfSeason + 1;
  return { left, season: seasonOf(day + left) };
}
function seasonNote(day, records) {
  const { left, season } = turnOf(day);
  if (left > TURN_DAYS) return '';
  const name = SEASON_TEXT[season];
  if (left === 3) return `In drei Tagen beginnt der ${name}.`;
  const n = doomedBy(season, records).length;
  if (left === 2) return `Übermorgen beginnt der ${name}.${n ? ` ${n === 1 ? 'Eine eurer Pflanzen verträgt' : `${n} eurer Pflanzen vertragen`} ihn nicht.` : ''}`;
  return `Morgen beginnt der ${name}.${n ? ` Erntet heute, was reif ist: ${n === 1 ? 'Eine Pflanze verdorrt' : `${n} Pflanzen verdorren`} über Nacht.` : ''}`;
}

const THE_ANIMAL = { 'animal.chicken': 'Das Huhn', 'animal.goat': 'Die Ziege', 'animal.cow': 'Die Kuh', 'animal.sheep': 'Das Schaf' };
/** Tiere, die am Morgen des Tags nichts zu fressen fanden (H18). Gilt erst, wenn der Hof diesen Tag abgerechnet hat. */
function hungerNote(day, records) {
  if (records.farmday?.main?.day !== day) return '';
  const hungry = Object.values(records.animal ?? {}).filter((a) => animalById(a?.kind) && a.born < day && a.fed !== day);
  return !hungry.length ? '' : hungry.length > 1 ? `${hungry.length} Tiere fanden nichts im Trog.` : `${THE_ANIMAL[hungry[0].kind] ?? 'Ein Tier'} fand nichts im Trog.`;
}
/** Reife Glimmerpflanzen, solange die Figur noch ihr Wesen sucht (H16). Alle drei Arten locken eines an. */
export function berryNote(records, actorId) {
  const ripe = seeksPet(records, actorId) ? Object.values(records.field ?? {}).filter((f) => wildKindAt(f, SOWN)) : [];
  if (!ripe.length) return '';
  const what = ripe.some((f) => cropById(f.crop.id).produce === GLIMMER_FRUIT) ? 'Glimmerbeeren' : 'Glimmerpflanzen';
  return `Eure ${what} sind reif. Heute Nacht könnte jemand vorbeikommen, der sie mag.`;
}

/** Zwei Tage vor dem Fest und am Festtag (G11). Am Tag davor erinnert Hedda daran. */
function festivalNote(day, records) {
  const { short, inDays, from, to } = nextFestival(day, records);
  if (inDays === 2) return `Übermorgen ist ${short}, ${from} bis ${to} Uhr auf dem Marktplatz.`;
  return inDays ? '' : `Heute ist ${short}! Ab ${from} Uhr auf dem Marktplatz in Lindhain.`;
}

/** Nach der ersten Nacht mit Schatten, sobald es den Glimmerfaden gibt (G16). */
export const SHADOW_NOTE = 'Mira meint, die Schatten folgen dem Faden. Probiert es aus.';

/** Sätze für die Morgenkarte des Tags. Sind es zu viele, warten zuerst die, die wiederkommen: „In drei Tagen …“, dann Faden und Beeren. Neue Anlässe hängen sich in ihre Zeile: Fest, Jahreszeit, Dorf, Hof, Fund. */
export function dayNotes(day, records = {}, { actorId = null, berries = false, village = false, shadows = false } = {}) {
  const fest = [], dorf = [], hof = [], fund = [];
  if (village) fest.push(festivalNote(day, records), festGiftNote(day, records));
  hof.push(hungerNote(day, records));
  if (berries) hof.push(berryNote(records, actorId));
  if (village) dorf.push(wishNote(day, records), paceNote(day, records));   // G25, G22
  if (shadows) dorf.push(SHADOW_NOTE);
  fund.push(findNote(day, records));
  const season = seasonNote(day, records);
  let notes = [...fest, season, ...dorf, ...hof, ...fund].filter(Boolean);
  for (const again of [turnOf(day).left === TURN_DAYS ? season : '', SHADOW_NOTE, berryNote(records, actorId)]) if (notes.length > NOTES_MAX) notes = notes.filter((n) => n !== again);
  return notes.slice(0, NOTES_MAX);
}

/** Meldung, die jetzt fällig ist. Sie bleibt es bis zur nächsten, die Partie zeigt jede je Tag und Gerät einmal. */
export function eveningNote({ day, minute }, records = {}) {
  if (minute >= LAST_CALL) return { id: 'gleich', text: 'Gleich fallen euch die Augen zu.' };
  if (minute >= MIDNIGHT) return { id: 'muede', text: 'Ihr werdet müde. Um zwei Uhr schlaft ihr ein, und morgen fehlt euch Kraft.' };
  const { left, season } = turnOf(day);
  if (minute < EVENING || left > 1 || !doomedBy(season, records).some((f) => f.crop.ripe)) return null;
  return { id: 'ernte', text: 'Auf dem Beet ist noch etwas reif. Morgen ist es zu spät.' };
}
