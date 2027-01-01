// hof.js — Glimmertal: was „Benutzen“ am Hof tut und was der Hof im Bild zeigt. Eigentümer: Integration (I).
// Vertrag: technik.md 11.11 (Benutzen nach Ziel), 11.9 (props der Darstellung), 11.8 (Datum und Hinweis im HUD).
//
// Rein: importiert nur aus content/ und sim/, kennt weder DOM noch Sitzung, nutzt weder Zufall noch Wanduhr. play.js ruft
// diese Funktionen je Bild mit dem bestätigten Stand auf. Die Regeln der Gastgeberin bleiben maßgeblich: Hier steht nur,
// welche Aktion die Taste auslöst und was das HUD vorab dazu sagt.
//
//   animalAt({ eye, dir, limit, animals, tick, reach? }) → Tier-Datensatz oder null. Mit reach nur Tiere, deren Fußpunkt höchstens
//                              reach vom Auge entfernt ist: dieselbe Grenze wie die Regeln animal.pet und animal.collect
//                              (sim/farm.js · reachesAnimal). Sonst bot der Hinweis „Streicheln“ an, was die Regel abwies (7A).
//       Tier im Blick: das nächste Tier, dessen Körper der Blickstrahl (dir normiert) innerhalb von limit trifft.
//   waterAt({ eye, dir, limit, world, water }) → Zelle [x,y,z] oder null
//       erstes Wasser im Blickstrahl innerhalb von limit: eine Quelle (block.water) oder abgeleitetes Wasser (water.levelAt).
//   useOf({ target, animal, waterCell, held, seed, inventory, records, actorId, today, weather, stalls }) → Use oder null
//       Was „Benutzen“ jetzt tut, in der Reihenfolge aus 11.11. target = { hit, blockId } oder null, held = Kennung in der
//       Hand, seed = Saat für das nächste Feld (Hand, sonst erste im Bestand), records = bestätigte Datensätze, today = Spieltag.
//       Use = { kind, payload, verb, what? }                 Aktion für request(kind, payload)
//           | { panel: 'crate' | 'chest', pos, verb }        Versandkiste oder Gemeinschaftstruhe öffnen
//           | { panel: 'craft', pos, station, verb }         Herstelltafel an der Station öffnen
//           | { panel: 'clock', pos, verb }                  Uhr ablesen (7B, Anzeige in play.js)
//           | { none: true }                                 hier gibt es heute nichts mehr zu tun (Tier schon gestreichelt)
//           | { none: true, hint }                          tut nichts, sagt aber, warum oder was stattdessen hilft
//       Beim Gießen sagt what, wie oft es noch geht. Mit leerer Kanne steht hint daneben (H21): Der Hinweis nennt den Weg zum
//       Wasser, die Taste löst weiter die Aktion aus, und die Regel antwortet.
//       Mit einem Tier in der Hand (H15) bleibt der Boden heil: Statt Hacken, Säen, Gießen oder nichts kommt der Hinweis auf den
//       Trog. stalls = freie Plätze an allen Trögen (freeStalls), 0: alle sind voll.
//       Ein Tier, das heute nichts fand und dessen Laune auf 0 steht, nennt der Hinweis hungrig, mit homeless (an seinem Platz steht kein
//       Trog mehr) steht dort „Kuh sucht einen Trog“ (H7). Streicheln geht in beiden Fällen.
//       verb und what sind die Worte für den Hinweis am Fadenkreuz („Gießen“, „Säen · Möhrensaat“).
//       null heißt: Die Taste hat hier kein Ziel. play.js öffnet dann das Herstellen von Hand.
//   handUse({ …, pet, tick }) → Use oder null                 useOf samt Glimmerwesen, Dünger und Glimmerpflanzen (sim/farm.js · farmUseOf)
//       Use trägt dort wahlfrei note: zweite Zeile unter dem Hinweis.
//   goalFirst({ goal, …wie handUse }) → Boolean     Geht der Leuchtpunkt im Blick (sim/story.js · storyTargetAt) allem
//       vor, was hier steht (G1)? Nein, wenn ein Ding mit eigener Bedienung (hasOwnUse) direkt im Blick ist und außerhalb des Kastens
//       der Marke steht: Wer auf die Kiste schaut, will die Kiste. Ebenso mit Hacke, Saat oder Kanne in der Hand, wenn sie an der
//       Stelle im Blick etwas zu tun haben. Im Kasten bleibt beides nachrangig (das Fass am Schleusenrad).
//   clearOf(target, records) → { kind, payload, verb, confirm? } | { none: true, hint } oder null     „Abbauen“ auf dem Beet: leerer
//       Ackerboden wird Gras, Verdorrtes kommt weg, eine wachsende Pflanze wird ausgegraben (H8). confirm = Rückfrage beim ersten Mal,
//       none = reif, dann gilt der Satz hint
//   askTwice(asked, clear, now) → { asked, send }     zweites Abbauen (H8): asked = Stand vom letzten Mal oder null, now in ms. send erst,
//       wenn dieselbe Pflanze binnen CONFIRM_MS noch einmal dran ist. Ohne confirm sofort
//   canLevel(inventory, records, actorId) → { water, power } der besten Kanne oder null (Balken in der Leiste)
//   hintOf(use) → String                                     Text für hud.setHint
//   packedText({ before, after, pos, animals }) → String    Meldung nach dem Abbauen (H7): was außer dem Block selbst in die Tasche kam
//       (before und after = eigene Gegenstände vor und nach der Revision), dazu der Satz zu den Tieren am abgebauten Trog. Sonst ''
//   propsOf({ records, today, weather }) → [prop…]                    Felder, Pflanzen und laufende Aufträge für renderer.draw (11.9)
//   troughProps({ records, troughs }) → [{ kind: 'feed', pos, level: 1…3 }…]     Stroh in den Trögen (H18)
//   animalProps({ records, tick }) → [prop…]                 Tiere an ihrem Ort zur Uhr tick (ändert sich je Bild)
//   shadowsAtNight(records, minute) → Boolean                Nacht 21:00–6:00, Bruchlandung erledigt, „Friedlich“ aus
//   wreckProps({ records, anchor, world }) → [{ kind: 'ballon', mode: 'liegen', … }] oder []   Wrack am Landeplatz bis zum Schritt saat (G6)
//   shadowPropsOf({ records, world, hof }) → [{ kind: 'shadow', pos }…]   bis zu SHADOW_MAX Schatten über freien Hofbeeten
//       Reine Darstellung (5F-Schatten): beide Geräte leiten die Liste aus records.field und der Blockwelt ab. Beete in
//       Schlüsselreihenfolge, nur in der Ortsbox hof = { origin, place: { size } }, Boden block.soil oder block.soil_sown mit
//       Luft darüber, ohne Lichtsaat im Wirkradius (lightSeedNear) und mindestens SHADOW_GAP Blöcke vom vorigen Schatten.
//   spillOf({ world, water, old? }) → Zelle [x,y,z] der ersten selbst gesetzten Quelle (Wasserform), die überläuft, oder null (G5): Ihr
//       Auslauf steht über einem Beet, oder er bedeckt auf dem Hof mehr als SPILL_MAX Zellen und läuft dort offen aus: Mehr als SPILL_RIM
//       Ränder sind trocken, und dahinter liegen mehr als SPILL_OPEN freie Zellen auf gleicher Höhe. Loch, Rinne, Teich und Becken
//       bleiben ohne. old = Set 'x,y,z' der Quellen, die schon beim Laden da waren: Für sie gilt nur das Beet.
//   dateOf({ day, seed }) → { day, season, dayOfSeason, year, weather }            für hud.setDate und die Darstellung
//   ANIMAL_RADIUS = 0.7 · ANIMAL_LIFT = 0.45 · RAY_STEP = 0.1 · SHADOW_MAX = 3 · SHADOW_GAP = 3

import { cropOfSeed, needsWater, SEED_SOURCES, CROPS, ANIMALS, FEED, FERTILIZER, TROUGH_MAX, stageOf, animalPose, freeStalls, weatherOf, wetsFields } from './content/farm.js';
import { itemDef } from './content/items.js';
import { CHEST_BLOCK, isClock } from './content/blocks.js';
import { stationOf, toolOf, TOOLS } from './content/recipes.js';
import { calendarOf, SLEEP_FROM } from './sim/clock.js';
import { farmUseOf, lightSeedNear } from './sim/farm.js';
import { sourcesOf } from './sim/water.js';

export const ANIMAL_RADIUS = 0.7;
export const ANIMAL_LIFT = 0.45;
export const RAY_STEP = 0.1;

const key = (c) => `${c[0]},${c[1]},${c[2]}`;
const CROP_BY_ID = new Map(CROPS.map((crop) => [crop.id, crop]));
const ANIMAL_BY_ID = new Map(ANIMALS.map((a) => [a.id, a]));
const nameOf = (id) => itemDef(id)?.name || '';

export function animalAt({ eye, dir, limit, animals, tick, reach = Infinity }) {
  let best = null;
  let bestT = Infinity;
  for (const id of Object.keys(animals || {}).sort()) {
    const a = animals[id];
    let pose;
    try { pose = animalPose(a, tick); } catch { continue; }
    if (!pose?.pos) continue;
    if (Math.hypot(pose.pos[0] - eye[0], pose.pos[1] - eye[1], pose.pos[2] - eye[2]) > reach) continue;   // wie reachesAnimal
    const c = [pose.pos[0] - eye[0], pose.pos[1] + ANIMAL_LIFT - eye[1], pose.pos[2] - eye[2]];
    const t = c[0] * dir[0] + c[1] * dir[1] + c[2] * dir[2];
    if (t <= 0 || t > limit + ANIMAL_RADIUS || t >= bestT) continue;
    const d2 = c[0] * c[0] + c[1] * c[1] + c[2] * c[2] - t * t;
    if (d2 > ANIMAL_RADIUS * ANIMAL_RADIUS) continue;
    best = a;
    bestT = t;
  }
  return best;
}

export const SPILL_MAX = 30;
export const SPILL_RIM = 8;
export const SPILL_OPEN = 256;
const SOIL = new Set(['block.soil', 'block.soil_sown']);
const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const besides = ([x, y, z]) => SIDES.map(([dx, dz]) => [x + dx, y, z + dz]);

/** Liegt hinter den trockenen Rändern freies Gelände? Eine Grube oder ein Becken ist vorher zu Ende. */
function opensOut(rims, dry) {
  const cells = [...new Map(rims.map((c) => [c.join(), c])).values()], seen = new Set(cells.map(String));
  for (let i = 0; i < cells.length && cells.length <= SPILL_OPEN; i++) {
    for (const c of besides(cells[i])) if (!seen.has(String(c)) && dry(c)) { seen.add(String(c)); cells.push(c); }
  }
  return cells.length > SPILL_OPEN;
}

export function spillOf({ world, water, old = null }) {
  const dry = (c) => world.getBlock(...c) === 'block.air' && !(water.levelAt(...c) > 0);
  for (const spring of sourcesOf({ world, edits: world.edits() })) {
    const seen = new Set([spring.join()]), cells = [spring], rims = [];
    let bed = false;
    for (let i = 0; i < cells.length && !bed; i++) {
      const [x, y, z] = cells[i], level = water.levelAt(x, y, z), sides = besides(cells[i]);
      bed = SOIL.has(world.getBlock(x, y - 1, z));
      if (world.getBlock(x, y - 1, z) !== 'block.air') rims.push(...sides.filter(dry));   // fallendes Wasser hat keinen Rand
      // Der Auslauf wird zur Seite schwächer und fällt nach unten: So bleibt das Wasser anderer Quellen außen vor
      const next = [[x, y - 1, z], ...sides.filter((c) => water.levelAt(...c) < level)];
      for (const c of next) {
        if (seen.has(c.join()) || world.getBlock(...c) !== 'block.air' || !(water.levelAt(...c) > 0)) continue;
        seen.add(c.join());
        cells.push(c);
      }
    }
    if (bed) return spring;
    if (cells.length > SPILL_MAX && rims.length > SPILL_RIM && !old?.has(spring.join()) && world.inPlace('weidenhang', ...spring) && opensOut(rims, dry)) return spring;
  }
  return null;
}

export function waterAt({ eye, dir, limit, world, water }) {
  let last = '';
  for (let d = 0; d <= limit; d += RAY_STEP) {
    const c = [Math.floor(eye[0] + dir[0] * d), Math.floor(eye[1] + dir[1] * d), Math.floor(eye[2] + dir[2] * d)];
    const k = key(c);
    if (k === last) continue;
    last = k;
    if (world.getBlock(c[0], c[1], c[2]) === 'block.water' || (water && water.levelAt(c[0], c[1], c[2]) > 0)) return c;
  }
  return null;
}

/** Wasser und Größe der besten Kanne einer Figur (alle ihre Kannen teilen sich das Wasser), oder null ohne Kanne. */
export function canLevel(inventory, records = {}, actorId = null) {
  const can = toolOf(inventory, 'can');
  return can && { water: Math.min(can.power, records.can?.[actorId]?.water ?? 0), power: can.power };
}

/** Fasst die Kanne der Figur noch Wasser? Ohne Kanne nein: dann lohnt der Griff zum Wasser nicht. */
function canTakesWater(inventory, records, actorId) {
  const can = toolOf(inventory, 'can');
  if (!can) return false;
  return canLevel(inventory, records, actorId).water < can.power;
}

const SOIL_WORK = new Set(['farm.till', 'farm.sow', 'farm.water']);
export function useOf(view = {}) {
  const use = plainUse(view);
  if (view.animal || !view.held || itemDef(view.held)?.kind !== 'animal') return use;
  if (use && !use.none && !SOIL_WORK.has(use.kind) || use?.none && use.hint) return use;
  return { none: true, hint: view.stalls === 0 ? 'Alle Tröge sind voll. Stell noch einen auf.' : 'Zum Futtertrog bringen' };
}

/** Füttern mit Füllstand (H18): wie viel im Trog liegt und wie lange es seinen Tieren reicht. Ist er voll oder die Tasche leer, tut die Taste nichts. */
function feedUse(pos, records, inventory) {
  const feed = records.trough?.[key(pos)]?.feed ?? 0, level = `Futter ${feed} von ${TROUGH_MAX}`;
  if (feed >= TROUGH_MAX) return { none: true, hint: level };
  if (inventory && !inventory.items?.[FEED]) return { none: true, hint: `${level} · du hast keins dabei` };
  const eats = Object.values(records.animal || {}).reduce((sum, a) => sum + (Array.isArray(a?.home) && key(a.home) === key(pos) ? ANIMAL_BY_ID.get(a.kind)?.eats ?? 0 : 0), 0);
  const days = eats ? Math.floor(feed / eats) : 0;
  const lasts = !eats || !feed ? '' : days > 1 ? ` · reicht ${days} Tage` : days ? ' · reicht bis morgen' : ' · reicht nicht für alle';
  return { kind: 'animal.feed', payload: { pos }, verb: 'Füttern', what: level + lasts };
}

function plainUse({ target = null, animal = null, waterCell = null, held = null, seed = null, inventory = null, records = {}, actorId = null, today = null, weather = 'sun', minute = null, ahead = '', tip = false, homeless = false }) {
  // 1 · Tier im Blick
  if (animal) {
    const def = ANIMAL_BY_ID.get(animal.kind);
    if (animal.ready) return { kind: 'animal.collect', payload: { id: animal.id }, verb: 'Einsammeln', what: nameOf(def?.product) };
    if (today !== null && animal.petted === today) return { none: true };
    const pet = { kind: 'animal.pet', payload: { id: animal.id }, verb: 'Streicheln', what: def?.name || '' };
    if (!def || today === null || animal.fed === today || animal.mood !== 0) return pet;
    return homeless ? { ...pet, hint: `${def.name} sucht einen Trog` } : { ...pet, what: `${def.name}, hungrig` };
  }
  // 2 · Wasser im Blickstrahl, solange die Kanne noch etwas fasst
  if (waterCell && canTakesWater(inventory, records, actorId)) return { kind: 'can.fill', payload: { pos: [...waterCell] }, verb: 'Kanne füllen' };

  const heldDef = held ? itemDef(held) : null;
  if (target) {
    const pos = [...target.hit];
    const id = target.blockId;
    if (id === 'block.water' && canTakesWater(inventory, records, actorId)) return { kind: 'can.fill', payload: { pos }, verb: 'Kanne füllen' };
    if (id === 'block.bed') {
      const early = minute !== null && minute < SLEEP_FROM;
      return { kind: 'rest.start', payload: { pos }, verb: early ? 'Bis morgen ausruhen' : 'Schlafen', ...(early && ahead ? { what: ahead } : {}) };
    }
    if (id === CHEST_BLOCK) return { panel: 'chest', pos, verb: 'Truhe öffnen' };
    if (id === 'block.crate') return { panel: 'crate', pos, verb: 'Kiste öffnen' };
    if (isClock(id)) return { panel: 'clock', pos, verb: 'Uhr ablesen' };          // 7B: Zeit, Tag und Jahreszeit (play.js · readClock)
    // 7G: mit einem Gericht in der Hand am Tisch essen (die Regel nennt den Tisch, gemeinsames Essen gibt beiden mehr)
    if (id === 'block.table' && heldDef?.kind === 'food') return { kind: 'food.eat', payload: { itemId: held, pos }, verb: 'Essen', what: heldDef.name + (tip ? ' · zu zweit gibt es mehr' : '') };
    const station = stationOf(id);
    if (station) return { panel: 'craft', pos, station, verb: 'Herstellen', what: station.name };
    if (id === 'block.trough') {
      if (heldDef?.kind === 'animal') {
        const free = freeStalls(records, [pos]);
        if (!free) return { none: true, hint: 'Hier ist kein Platz mehr frei. Je Trog leben vier Tiere.' };
        return { kind: 'animal.place', payload: { pos, itemId: held }, verb: 'Einsetzen', what: `${heldDef.name} · noch ${free === 1 ? '1 Platz' : `${free} Plätze`} frei` };
      }
      return feedUse(pos, records, inventory);
    }
    if (id === 'block.hive') return { kind: 'hive.collect', payload: { pos }, verb: 'Honig ernten' };
    if (SEED_SOURCES[id]) return { kind: 'seed.take', payload: { pos }, verb: 'Saat nehmen' };
    if (id === 'block.grass' || id === 'block.dirt') {
      // H11: Nur mit einer Hacke in der Hand gilt das Muster der besten Hacke, sonst gräbt niemand aus Versehen den Rasen um
      const power = toolKind(held) === 'hoe' ? toolOf(inventory, 'hoe')?.power ?? 1 : 1;
      return { kind: 'farm.till', payload: { pos, ...(power > 1 ? { wide: true } : {}) }, verb: 'Hacken', ...(power > 1 ? { what: `${power} Felder` } : {}) };
    }
    if (id === 'block.soil' && seed && cropOfSeed(seed)) {
      return { kind: 'farm.sow', payload: { pos, itemId: seed }, verb: 'Säen', what: nameOf(seed) };
    }
    if (id === 'block.soil_sown') {
      const crop = records.field?.[key(pos)]?.crop;
      if (crop?.dead) return { kind: 'farm.harvest', payload: { pos }, verb: 'Abräumen' };
      if (crop?.ripe) return { kind: 'farm.harvest', payload: { pos }, verb: 'Ernten', what: nameOf(CROP_BY_ID.get(crop.id)?.produce) };
    }
    if (id === 'block.soil' || id === 'block.soil_sown') {
      const bed = records.field?.[key(pos)];
      if (wetsFields(weather) || bed?.wet === today || (bed?.crop && !needsWater(bed.crop))) return { none: true };
      const water = { kind: 'farm.water', payload: { pos }, verb: 'Gießen' }, can = canLevel(inventory, records, actorId);
      if (!can) return water;
      return can.water > 0 ? { ...water, what: `noch ${can.water} Mal` } : { ...water, hint: 'Kanne leer · am Wasser füllen' };
    }
  }
  // 12 · Gericht in der Hand, kein Ziel, an dem die Taste etwas anderes täte
  if (heldDef?.kind === 'food') return { kind: 'food.eat', payload: { itemId: held }, verb: 'Essen', what: heldDef.name };
  return null;
}

/** Kiste, Truhe, Bett, Herstellplatz, Trog, Bienenstock, Uhr und Saatquelle. Für Boden und Beet gilt fieldWork. */
const hasOwnUse = (id) => ['block.bed', 'block.crate', 'block.trough', 'block.hive', CHEST_BLOCK].includes(id) || isClock(id) || !!stationOf(id) || !!SEED_SOURCES[id];
/** Leuchtpunkt oder das Ding im Blick? Siehe Kopfkommentar. */
export function goalFirst({ goal, ...view }) {
  const { target = null, animal = null, pet = null, waterCell = null } = view;
  if (!goal) return false;
  // derselbe Kasten wie in sim/story.js · markDistance: ein Block nach jeder Seite, zwei hoch, dazu der Boden darunter
  const inBox = !!target && goal.pos.every((v, i) => (i === 1 ? target.hit[1] >= v - 1 && target.hit[1] < v + 2 : Math.abs(target.hit[i] - v) <= 1));
  if (goal.none) return inBox;          // schon bereit: Nur an der Marke selbst löst die Taste nichts Fremdes aus
  return inBox || !target || !!(animal || pet || waterCell) || !hasOwnUse(target.blockId) && !fieldWork(view);
}

export function clearOf(target, records = {}) {
  const pos = target && [...target.hit], crop = target && records.field?.[key(pos)]?.crop;
  if (target?.blockId === 'block.soil_sown' && crop) {
    const def = CROP_BY_ID.get(crop.id);
    if (!def || crop.dead) return { kind: 'farm.harvest', payload: { pos }, verb: 'Abräumen' };
    if (crop.ripe) return { none: true, hint: 'Erst ernten.' };
    const verb = def.tree ? 'Ausgraben' : 'Ausreißen';
    return { kind: 'farm.clear', payload: { pos, uproot: true }, verb, confirm: `${def.name} ${verb.toLowerCase()}? Noch einmal abbauen.` };
  }
  if (target?.blockId !== 'block.soil' || crop) return null;
  return { kind: 'farm.clear', payload: { pos: [...target.hit] }, verb: 'Einebnen' };
}

export const CONFIRM_MS = 3000;
export function askTwice(asked, clear, now) {
  if (!clear.confirm) return { asked: null, send: true };
  const what = `${key(clear.payload.pos)} ${clear.confirm}`;
  const send = asked?.what === what && now <= asked.until;
  return { asked: send ? null : { what, until: now + CONFIRM_MS }, send };
}

const BED_WORK = new Set(['farm.till', 'farm.sow', 'farm.water', 'farm.harvest', 'farm.fertilize', 'animal.feed']);
const toolKind = (id) => TOOLS.find((t) => t.id === id)?.kind ?? null;
/** Tut „Benutzen“ mit Hacke, Saat oder Kanne in der Hand an dieser Stelle Feldarbeit? Gras zählt nur mit der Hacke. */
function fieldWork(view) {
  const { held } = view, tool = toolKind(held);
  if (!['hoe', 'can'].includes(tool) && !cropOfSeed(held)) return false;
  const { kind } = handUse(view) ?? {};
  return ['farm.sow', 'farm.water', 'farm.harvest'].includes(kind) || kind === 'farm.till' && tool === 'hoe';
}
/** Hält die Figur etwas fürs Beet oder den Trog in der Hand? */
const tends = (id) => id === FERTILIZER || id === FEED || !!cropOfSeed(id) || ['can', 'hoe'].includes(toolKind(id));
/**
 * Was „Benutzen“ am Hof tut, Glimmerwesen eingeschlossen: erst farmUseOf (sim/farm.js), dann useOf. view wie für useOf, dazu
 * pet = Wesen im Blick (petAt) und tick = Uhr. Mit Saat, Kanne, Hacke, Dünger oder Futter in der Hand geht das Beet dem Tier davor
 * vor (H20), außer es hat etwas zu geben.
 */
export function handUse(view) {
  const { pet, animal, held, records = {}, actorId } = view;
  const waits = animal?.ready || (pet && pet.owner === actorId && records.pet?.[actorId]?.gift);
  if ((pet || animal) && !waits) {
    const work = tends(held) ? usePlain({ ...view, pet: null, animal: null }) : null;
    // Gras ist noch kein Beet: Nur wer die Hacke hält, hackt es durch ein Tier hindurch
    if (BED_WORK.has(work?.kind) && (work.kind !== 'farm.till' || toolKind(held) === 'hoe')) return work;
  }
  return usePlain(view);
}
function usePlain(view) {
  const farm = farmUseOf(view);
  if (!farm) return useOf(view);
  if (farm.kind !== 'farm.harvest' && !farm.hint) return farm;
  const use = useOf(view);
  // Was farmUseOf zur reifen Glimmerpflanze sagt, gilt nur, wenn sonst geerntet würde: Tier und Wasser davor gehen wie überall vor
  const plant = view.pet ? farmUseOf({ ...view, pet: null }) : farm;
  if (plant) return use?.kind === 'farm.harvest' ? plant : use;
  // Der Satz zum wilden Wesen im Blick sperrt nichts: Er kommt nur, wenn die Taste sonst nichts täte (H16)
  return use && !use.none ? use : farm;
}

export const hintOf = (use) => (use?.hint ? use.hint : use && use.verb ? (use.what ? `${use.verb} · ${use.what}` : use.verb) : '');

export function packedText({ before = {}, after = {}, pos, animals = {} }) {
  const gained = (id) => (after[id] ?? 0) - (before[id] ?? 0);
  const items = Object.keys(after).filter((id) => itemDef(id) && gained(id) > 0).sort().map((id) => `${gained(id)} ${nameOf(id)}`);
  const left = gained('block.trough') > 0 && Object.values(animals).some((a) => Array.isArray(a?.home) && key(a.home) === key(pos));
  const sentences = [items.length ? `Eingepackt: ${items.join(' · ')}` : '', left ? 'Die Tiere suchen sich morgen früh den nächsten Trog.' : ''].filter(Boolean);
  return sentences.join('. ');
}

export function propsOf({ records = {}, today = 0, weather = 'sun' } = {}) {
  const props = [];
  for (const k of Object.keys(records.field || {}).sort()) {
    const f = records.field[k];
    if (!Array.isArray(f?.pos)) continue;
    props.push({ kind: 'field', pos: f.pos, wet: f.wet === today || wetsFields(weather) });
    if (!f.crop) continue;
    const def = CROP_BY_ID.get(f.crop.id);
    const stage = def ? stageOf(def, f.crop.days || 0) : f.crop.ripe ? 3 : 1;
    props.push({ kind: 'crop', pos: f.pos, id: f.crop.id, stage: f.crop.ripe ? 3 : Math.min(stage, 3), dead: !!f.crop.dead });
  }
  for (const k of Object.keys(records.station || {}).sort()) {
    const s = records.station[k];
    if (Array.isArray(s?.pos)) props.push({ kind: 'job', pos: s.pos, ready: s.ready <= today });
  }
  return props;
}

/** Futter in den stehenden Trögen (sim/farm.js · troughsOf): Lage 1 bis 7 Stück, 2 bis 14, 3 darüber. Leere Tröge zeigen nur Holz. */
export function troughProps({ records = {}, troughs = [] } = {}) {
  return troughs.map((pos) => ({ pos, feed: records.trough?.[key(pos)]?.feed ?? 0 })).filter((t) => t.feed > 0)
    .map(({ pos, feed }) => ({ kind: 'feed', pos, level: feed > 14 ? 3 : feed > 7 ? 2 : 1 }));
}

export const SHADOW_MAX = 3;
export const SHADOW_GAP = 3;
const NIGHT_FROM = 21 * 60, NIGHT_TO = 6 * 60;

export function shadowsAtNight(records = {}, minute = 0) {
  return (minute >= NIGHT_FROM || minute < NIGHT_TO)
    && !!records.story?.prolog?.done?.includes('bruchlandung')
    && records.storySettings?.main?.peaceful !== true;
}

/** Höchstens SHADOW_MAX auseinanderliegende, freie Hofbeete ohne Lichtsaat im Wirkradius. Gleiche Eingaben, gleiche Liste. */
export function shadowPropsOf({ records = {}, world, hof } = {}) {
  if (!world || !Array.isArray(hof?.origin) || !Array.isArray(hof?.place?.size)) return [];
  const { origin, place: { size } } = hof;
  const shadows = [];
  for (const id of Object.keys(records.field ?? {}).sort()) {
    const pos = records.field[id]?.pos;
    if (!Array.isArray(pos) || pos.length !== 3 || !pos.every((n, i) => Number.isInteger(n) && n >= origin[i] && n < origin[i] + size[i])) continue;
    const [x, y, z] = pos;
    if (shadows.some(({ pos: p }) => Math.hypot(p[0] - x, p[2] - z) < SHADOW_GAP)) continue;
    const ground = world.getBlock(x, y, z);
    if ((ground !== 'block.soil' && ground !== 'block.soil_sown') || world.getBlock(x, y + 1, z) !== 'block.air') continue;
    if (lightSeedNear(world, pos)) continue;
    shadows.push({ kind: 'shadow', pos: [x, y, z] });
    if (shadows.length === SHADOW_MAX) break;
  }
  return shadows;
}

/** Das Wrack neben dem Landeplatz: Lage zum Anker spawn.1, dieselbe wie in den Szenen S04 und S05. */
const WRECK_AT = [5.4, 0, 3.4], WRECK_YAW = 24, WRECK_REACH = 2;

/** Der abgestürzte Ballon (Korrektur G6): liegt am Hof, bis der Prologschritt saat getan ist. Reine Darstellung, man geht hindurch.
 *  Er weicht, wo jemand gebaut oder gehackt hat. age: Die Hülle ist längst zusammengefallen. */
export function wreckProps({ records = {}, anchor = () => null, world } = {}) {
  const prolog = records.story?.prolog, spawn = anchor('weidenhang', 'spawn.1');
  if (!spawn || !world || (prolog?.step !== 'bruchlandung' && prolog?.step !== 'saat')) return [];
  const pos = [spawn[0] + 0.5 + WRECK_AT[0], spawn[1] + WRECK_AT[1], spawn[2] + 0.5 + WRECK_AT[2]];
  const [cx, y, cz] = pos.map(Math.floor);
  for (let x = cx - WRECK_REACH; x <= cx + WRECK_REACH; x++) for (let z = cz - WRECK_REACH; z <= cz + WRECK_REACH; z++) {
    const ground = world.getBlock(x, y - 1, z);
    if (world.getBlock(x, y, z) !== 'block.air' || ground === 'block.air' || ground === 'block.soil' || ground === 'block.soil_sown') return [];
  }
  return [{ kind: 'ballon', id: 'hof.wrack', mode: 'liegen', pos, yaw: (WRECK_YAW * Math.PI) / 180, age: 9 }];
}

export function animalProps({ records = {}, tick = 0 } = {}) {
  const props = [];
  for (const id of Object.keys(records.animal || {}).sort()) {
    const a = records.animal[id];
    let pose;
    try { pose = animalPose(a, tick); } catch { continue; }
    if (!pose?.pos) continue;
    props.push({ kind: 'animal', id: a.kind, key: a.id, pos: pose.pos, yaw: pose.yaw || 0, mood: a.mood ?? 0, ready: !!a.ready });
  }
  return props;
}

export function dateOf({ day, seed }) {
  const { season, dayOfSeason, year } = calendarOf(day);
  return { day, season, dayOfSeason, year, weather: weatherOf(seed, day) };
}
