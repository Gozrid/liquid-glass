// recipes.js — Glimmertal: Werkzeuge, Waren, Stationen, Rezepte und Bestellkatalog als stabile Tabellen. Reine Daten und Abfragen,
// in Node ladbar. Eigentümer: Herstellen und Verkaufen (K). Vertrag: technik.md 11.5. Die Integration hat mit dem Basis-Commit
// der Phase 2 die Werkzeugtabelle angelegt, K ergänzt alles Weitere. Kennungen stehen in Spielständen (Inventare,
// records.station[…].recipeId): Tabellen wachsen nur am Ende, keine Kennung wird umbenannt oder entfernt.
//
// TIERS                    ['wood', 'copper', 'iron', 'glimmer']   Stufen, aufsteigend
// TOOLS                    [{ id, kind: 'hoe' | 'can', tier, energy, power }…]
//                          energy: Kraft je Anwendung · power: Hacke = Felder je Schlag, Kanne = Füllmenge
// toolOf(inventory, kind)  → bestes Werkzeug dieser Art im Inventar ({ items }) oder null
// GOODS                    [ItemDef…]   Gegenstände für content/items.js (11.1): die acht Werkzeuge ('tool'), danach
//                          Material ('material', mit sell) und die 16 Gerichte ('food', mit energy und sell), danach die
//                          Waffen und der Glimmerfunke aus 7K (COMBAT_ITEMS, content/creatures.js)
// STATIONS                 { [blockId]: { id, name } }   workbench, oven, stove, forge, loom, barrel
// stationOf(blockId)       → Station oder null                                    Zusatz zu 11.5
// stationBlock(stationId)  → blockId oder null                                    Zusatz zu 11.5
// RECIPES                  [{ id, name, station: Stations-ID oder null (von Hand), in: { [itemId]: n }, out: { [itemId]: n }, days? }]
//                          days nur am Fass: craft.start, Abholung ab heute + days. Ohne days: craft.make sofort.
// recipeOf(id)             → Rezept oder null                                     Zusatz zu 11.5
// recipesAt(stationId oder null) → [Recipe…]   Rezepte dieser Station in Tabellenreihenfolge, null: von Hand
// CATALOG                  [itemId…]   bestellbare Waren (Saat, Futter, Tiere von F). Der Preis buy steht an der Definition
//                          des Gegenstands (itemDef(id).buy, content/items.js), nicht hier.
//
// Zutaten sind Kennungen aus technik.md 11.1 und 11.3 (Ernte item.crop.<n>, item.egg, item.milk.goat, item.milk.cow,
// item.wool, item.honey, item.feed, Blöcke) oder eigene Einträge aus GOODS.
//
// 7G · Küche, Werkzeug und Vorkommen (technik.md 16.5), als mit „7G“ kommentierte Anhänge:
// TOOLS                    + Spitzhacke ('pick') und Axt ('axe') je Stufe: energy 0 (die Kraft steht in DIG), power = Stufe 1…4
// GOODS                    + acht neue Werkzeuge, Glimmerbarren, die Gerichte aus DISHES (24, seit H4 44). Gerichte mit Stärke tragen
//                          buff: { kind: 'speed' | 'light' | 'stamina', ticks }  (Dauer in Schritten, 20 je Sekunde)
// BUFF_KINDS               ['speed', 'light', 'stamina']
// buffOf(records, actorId, tick) → { kind, until } oder null       records.buff[actorId] = { kind, until }, wirkt solange tick < until
// DISHES                   [{ id, name, color, energy, sell, station, input, buff, days }…]   Gerichtstabelle 7G, nur anhängen
// DIG                      { [blockId]: { tool: 'pick' | 'axe', cost: [Hand, Holz, Kupfer, Eisen, Glimmer] } }   gewachsene Blöcke
// ORE_NEEDS                { [blockId]: Stufe }   gewachsenes Erz, das erst ab dieser Spitzhacke bricht (Korrekturen H1)
// oreTool(blockId, inventory) → fehlende Spitzhacke (Eintrag aus TOOLS) oder null   zählt wie digCost die beste im Inventar
// digCost(blockId, inventory, stamina = false) → Kraft für das Abbauen oder 0 (Block steht nicht in DIG)
// effort(cost, stamina) → cost, mit Ausdauer die Hälfte auf Viertel abgerundet · STAMINA_FACTOR = 0.5
// BUFF_NAME                { speed: 'Flinke Füße', light: 'Eigenes Licht', stamina: 'Ausdauer' }
//                          bestes Werkzeug der passenden Art aus dem Inventar, mit Ausdauer die Hälfte (auf Viertel abgerundet)
// RECIPES                  + Glimmerbarren an der Schmiede, Glimmerhacke und -kanne, Spitzhacke und Axt aller Stufen,
//                          Planken aus Stammholz an der Werkbank, die Gerichte aus DISHES
// SHOPS                    + Erz, Barren und Werkzeuge bei Brannik, Axt bei Jorin, Glimmererz bei Fabius
// Stammholz ist der Block block.log, Eisenerz block.ore_iron (beide seit 11.1 in der Blocktabelle).

import { CHEST_BLOCK } from './blocks.js';
import { COMBAT_ITEMS } from './creatures.js';   // 7K · Waffen und Glimmerfunke am Ende von GOODS
import { CROPS as FARM_CROPS, FARM_ITEMS, FERTILIZER as FERTILIZER_7F, sowSeasons } from './farm.js';   // 7F

const freeze = (v) => Object.freeze(v);
const CHEST_RECIPE = 'recipe.chest';
const CHEST_REPUTATION = 3;
export const CHEST_PLAN_HINT = `Bauplan ab gemeinsamem Ruf ${CHEST_REPUTATION} bei Hedda oder nach ihrem Auftrag „Ein Platz für die Ernte“.`;

export function chestPlanUnlocked(records) {
  const reputation = records?.villageReputation?.hedda?.value;
  return records?.villageQuest?.hedda?.stage === 'completed' ||
    (Number.isSafeInteger(reputation) && reputation >= CHEST_REPUTATION);
}

export const recipeLock = (id, records) => id === CHEST_RECIPE && !chestPlanUnlocked(records) ? CHEST_PLAN_HINT : '';

export const TIERS = freeze(['wood', 'copper', 'iron', 'glimmer']);

const TIER_NAME = freeze({ wood: 'Holz', copper: 'Kupfer', iron: 'Eisen', glimmer: 'Glimmer' });
const TIER_COLOR = freeze({ wood: [170, 128, 80], copper: [196, 124, 84], iron: [168, 172, 180], glimmer: [255, 214, 120] });
const HOE_ENERGY = freeze({ wood: 3, copper: 2, iron: 2, glimmer: 1 });
const HOE_POWER = freeze({ wood: 1, copper: 1, iron: 3, glimmer: 9 });   // Felder je Schlag (H11, sim/farm.js · farm.till mit wide)
const CAN_POWER = freeze({ wood: 10, copper: 20, iron: 40, glimmer: 80 });

export const TOOLS = freeze([
  ...TIERS.map((tier) => freeze({ id: `item.tool.hoe.${tier}`, kind: 'hoe', tier, energy: HOE_ENERGY[tier], power: HOE_POWER[tier] })),
  ...TIERS.map((tier) => freeze({ id: `item.tool.can.${tier}`, kind: 'can', tier, energy: 1, power: CAN_POWER[tier] })),
  // 7G · Spitzhacke und Axt: Die Kraft je Block steht in DIG, power ist die Stufe 1…4.
  ...TIERS.map((tier, i) => freeze({ id: `item.tool.pick.${tier}`, kind: 'pick', tier, energy: 0, power: i + 1 })),
  ...TIERS.map((tier, i) => freeze({ id: `item.tool.axe.${tier}`, kind: 'axe', tier, energy: 0, power: i + 1 })),
]);

/** Das beste Werkzeug einer Art, das im Inventar liegt (höchste Stufe), oder null. */
export function toolOf(inventory, kind) {
  const items = inventory?.items || {};
  let best = null;
  for (const tool of TOOLS) {
    if (tool.kind !== kind || !(items[tool.id] > 0)) continue;
    if (!best || TIERS.indexOf(tool.tier) > TIERS.indexOf(best.tier)) best = tool;
  }
  return best;
}

const TOOL_NAME = freeze({ hoe: 'hacke', can: 'kanne', pick: 'spitzhacke', axe: 'axt' });
const toolGood = (tool) => freeze({ id: tool.id, name: `${TIER_NAME[tool.tier]}${TOOL_NAME[tool.kind]}`, color: TIER_COLOR[tool.tier], kind: 'tool' });

const good = (id, name, color, kind, more = {}) => freeze({ id, name, color: freeze(color), kind, ...more });
const food = (id, name, color, energy, sell) => good(`item.food.${id}`, name, color, 'food', { sell, energy });

// 7G · Gerichte mit Stärken (technik.md 16.5). Eine Zeile ergibt den Gegenstand in GOODS und sein Rezept in RECIPES.
// Weitere Gerichte (etwa mit dem Erntegut aus 7F) werden als neue Zeilen am Ende von DISHES angehängt.
// Spalten: Kennung (item.food.<id>, recipe.food.<id>), Name, Farbe, energy, sell, Station (null: von Hand), Zutaten,
// Stärke [kind, Schritte] oder null, days (nur Fass). Regeln für die Werte: Zutaten nur aus Ernte, Tierprodukten oder
// daraus Hergestelltem. energy liegt bei etwa 0,38 · Zutatenwert + 6 (Zutatenwert = Σ sell), sell bei etwa 1,4 · Zutatenwert,
// für jedes Gericht im Spiel zwischen 1,25 und 1,75 (Korrekturen H6, unit/preise.test.mjs).
export const BUFF_KINDS = freeze(['speed', 'light', 'stamina']);
/** Anzeigenamen der Stärken (HUD, Tafeln). */
export const BUFF_NAME = freeze({ speed: 'Flinke Füße', light: 'Eigenes Licht', stamina: 'Ausdauer' });

/** Die Stärke einer Figur zur Uhr tick: { kind, until } oder null (keine, unbekannte Art oder abgelaufen, tick >= until). */
export function buffOf(records, actorId, tick) {
  const buff = typeof actorId === 'string' && records?.buff && Object.hasOwn(records.buff, actorId) ? records.buff[actorId] : null;
  if (!buff || !BUFF_KINDS.includes(buff.kind) || !Number.isSafeInteger(buff.until) || !(tick < buff.until)) return null;
  return { kind: buff.kind, until: buff.until };
}
// Korrekturen H4: jede Ernte steckt in mindestens einem Gericht, Auftrag oder Lieblingsgeschenk (unit/k22.test.mjs).
const crop7 = (n) => `item.crop.${n}`;
const EGG7 = 'item.egg', COW7 = 'item.milk.cow', GOAT7 = 'item.milk.goat', HONEY7 = 'item.honey', FLOUR7 = 'item.flour';
const dishRow = (id, name, color, energy, sell, station, input, buff = null, days = 0) => freeze({
  id, name, color, energy, sell, station, input: freeze(input), buff: buff ? freeze({ kind: buff[0], ticks: buff[1] }) : null, days,
});
export const DISHES = freeze([
  // Tempo
  dishRow('mint_tea', 'Minztee', [150, 206, 160], 17, 45, 'stove', { [crop7('mint')]: 3 }, ['speed', 2400]),
  dishRow('carrot_juice', 'Möhrensaft', [244, 140, 48], 21, 60, null, { [crop7('carrot')]: 2 }, ['speed', 3000]),
  dishRow('strawberry_milk', 'Erdbeermilch', [244, 190, 200], 27, 80, null, { [crop7('strawberry')]: 1, [COW7]: 1 }, ['speed', 3600]),
  dishRow('mint_lemonade', 'Minzlimonade', [196, 232, 170], 31, 95, null, { [crop7('mint')]: 2, [HONEY7]: 1 }, ['speed', 4200]),
  // Licht
  dishRow('marigold_soup', 'Ringelblumensuppe', [248, 170, 52], 30, 90, 'stove', { [crop7('marigold')]: 1, [crop7('carrot')]: 1, [crop7('potato')]: 1 }, ['light', 4200]),
  dishRow('golden_tea', 'Goldtee', [252, 204, 90], 33, 100, 'stove', { [crop7('marigold')]: 1, [HONEY7]: 1 }, ['light', 4800]),
  dishRow('sunflower_cookies', 'Sonnenkekse', [236, 190, 96], 43, 155, 'oven', { [crop7('sunflower')]: 1, [FLOUR7]: 1, [HONEY7]: 1 }, ['light', 6000]),
  dishRow('lantern_soup', 'Laternensuppe', [240, 150, 60], 54, 175, 'stove', { [crop7('pumpkin')]: 1, [COW7]: 1 }, ['light', 7200]),
  // Ausdauer
  dishRow('cabbage_rolls', 'Kohlrouladen', [150, 182, 120], 33, 100, 'stove', { [crop7('cabbage')]: 1, [crop7('potato')]: 1, [EGG7]: 1 }, ['stamina', 3600]),
  dishRow('potato_gratin', 'Kartoffelgratin', [232, 200, 130], 33, 105, 'oven', { [crop7('potato')]: 2, [COW7]: 1, [EGG7]: 1 }, ['stamina', 4200]),
  dishRow('miner_stew', 'Bergmannseintopf', [130, 120, 84], 39, 125, 'stove', { [crop7('potato')]: 1, [crop7('kale')]: 1, [crop7('leek')]: 1 }, ['stamina', 4800]),
  dishRow('cheese_bread', 'Käsebrot', [226, 200, 150], 45, 165, 'oven', { 'item.food.goat_cheese': 1, [FLOUR7]: 1 }, ['stamina', 6000]),
  // Ohne Stärke
  dishRow('omelette', 'Omelett', [250, 220, 110], 17, 45, 'stove', { [EGG7]: 3 }),
  dishRow('tomato_salad', 'Tomatensalat', [222, 96, 70], 23, 65, null, { [crop7('tomato')]: 1, [crop7('lettuce')]: 1 }),
  dishRow('wheat_porridge', 'Weizenbrei', [232, 218, 184], 23, 65, 'stove', { [crop7('wheat')]: 3, [GOAT7]: 1 }),
  dishRow('beet_salad', 'Rübensalat', [170, 70, 96], 24, 70, null, { [crop7('beet')]: 1, [crop7('lambs_lettuce')]: 1 }),
  dishRow('leek_soup', 'Lauchsuppe', [200, 214, 150], 24, 70, 'stove', { [crop7('leek')]: 1, [crop7('potato')]: 1 }),
  dishRow('bread', 'Bauernbrot', [196, 150, 96], 20, 60, 'oven', { [FLOUR7]: 2 }),
  dishRow('kale_soup', 'Grünkohlsuppe', [80, 132, 86], 33, 100, 'stove', { [crop7('kale')]: 1, [crop7('leek')]: 1 }),
  dishRow('corn_soup', 'Maissuppe', [246, 214, 110], 34, 105, 'stove', { [crop7('corn')]: 1, [COW7]: 1 }),
  dishRow('honey_cake', 'Honigkuchen', [214, 160, 80], 34, 120, 'oven', { [FLOUR7]: 1, [HONEY7]: 1, [EGG7]: 1 }),
  dishRow('mountain_cheese', 'Bergkäse', [240, 210, 140], 40, 130, 'barrel', { [COW7]: 3 }, null, 5),
  dishRow('fruit_salad', 'Erdbeeren mit Honig', [236, 96, 110], 43, 140, null, { [crop7('strawberry')]: 2, [HONEY7]: 1 }),
  dishRow('veggie_stew', 'Gemüseeintopf', [190, 120, 70], 45, 145, 'stove', { [crop7('carrot')]: 1, [crop7('potato')]: 1, [crop7('cabbage')]: 1, [crop7('beet')]: 1 }),
  // Korrekturen H4 · die 24 Pflanzen aus 7F in der Küche
  dishRow('radish_salad', 'Radieschensalat', [226, 96, 120], 22, 60, null, { [crop7('radish')]: 2, [crop7('lettuce')]: 1 }),
  dishRow('pea_soup', 'Erbsensuppe', [140, 184, 92], 24, 65, 'stove', { [crop7('pea')]: 4, [crop7('potato')]: 1 }),
  dishRow('rhubarb_cake', 'Rhabarberkuchen', [224, 130, 132], 32, 95, 'oven', { [crop7('rhubarb')]: 2, [FLOUR7]: 1, [EGG7]: 1 }),
  dishRow('cucumber_salad', 'Gurkensalat', [150, 200, 120], 28, 80, null, { [crop7('cucumber')]: 2, [crop7('tomato')]: 1 }),
  dishRow('blueberry_pancakes', 'Heidelbeerpfannkuchen', [120, 112, 186], 30, 90, 'stove', { [crop7('blueberry')]: 3, [FLOUR7]: 1, [EGG7]: 1 }),
  dishRow('melon_bowl', 'Melonenschale', [244, 128, 112], 48, 155, null, { [crop7('melon')]: 1, [crop7('mint')]: 1 }, ['speed', 6000]),
  dishRow('onion_tart', 'Zwiebelkuchen', [232, 196, 120], 33, 100, 'oven', { [crop7('onion')]: 2, [FLOUR7]: 1, [EGG7]: 1 }),
  dishRow('parsnip_soup', 'Pastinakensuppe', [238, 226, 178], 32, 95, 'stove', { [crop7('parsnip')]: 2, [crop7('thyme')]: 1 }),
  dishRow('brussels_gratin', 'Rosenkohlauflauf', [158, 184, 100], 37, 115, 'oven', { [crop7('brussels')]: 2, [COW7]: 1 }),
  dishRow('chamomile_tea', 'Kamillentee', [244, 224, 130], 20, 50, 'stove', { [crop7('chamomile')]: 4 }),
  dishRow('sage_potatoes', 'Salbeikartoffeln', [206, 196, 120], 25, 70, 'stove', { [crop7('potato')]: 2, [crop7('sage')]: 2 }),
  dishRow('spinach_pie', 'Spinatstrudel', [108, 150, 84], 40, 125, 'oven', { [crop7('spinach')]: 2, [FLOUR7]: 1, [GOAT7]: 1 }, ['stamina', 4800]),
  dishRow('apple_pie', 'Apfelkuchen', [226, 164, 92], 37, 115, 'oven', { [crop7('apple')]: 3, [FLOUR7]: 1, [EGG7]: 1 }),
  dishRow('cherry_cake', 'Kirschkuchen', [196, 60, 76], 35, 105, 'oven', { [crop7('cherry')]: 3, [FLOUR7]: 1, [EGG7]: 1 }),
  dishRow('pear_compote', 'Birnenkompott', [226, 212, 120], 44, 140, 'stove', { [crop7('pear')]: 2, [HONEY7]: 1 }),
  dishRow('lavender_honey', 'Lavendelhonig', [196, 160, 206], 36, 110, null, { [crop7('lavender')]: 1, [HONEY7]: 1 }),
  dishRow('stuffed_peppers', 'Gefüllte Paprika', [222, 72, 48], 58, 190, 'stove', { [crop7('pepper')]: 2, 'item.food.goat_cheese': 1 }, ['stamina', 7200]),
  dishRow('glimmer_jam', 'Glimmermarmelade', [255, 190, 92], 57, 190, 'stove', { [crop7('glimmerberry')]: 2, [HONEY7]: 1 }, ['light', 9600]),
  dishRow('moon_tea', 'Mondtee', [196, 204, 250], 31, 90, 'stove', { [crop7('moonherb')]: 3 }, ['light', 7200]),
  dishRow('star_lemonade', 'Sternenlimonade', [170, 222, 255], 60, 230, null, { [crop7('starlily')]: 1, [crop7('mint')]: 1, [HONEY7]: 1 }, ['speed', 9600]),
]);
const dishGood = (d) => good(`item.food.${d.id}`, d.name, d.color, 'food', { sell: d.sell, energy: d.energy, ...(d.buff ? { buff: d.buff } : {}) });

/** Gegenstände dieser Tabelle. Beginnt mit den acht Werkzeugen (Basis I), danach Material und Gerichte. Nur anhängen. */
export const GOODS = freeze([
  ...TOOLS.slice(0, 8).map(toolGood),
  // Material
  good('item.ingot.copper', 'Kupferbarren', [206, 128, 82], 'material', { sell: 30 }),
  good('item.ingot.iron', 'Eisenbarren', [176, 180, 188], 'material', { sell: 40 }),
  good('item.cloth', 'Stoff', [236, 226, 206], 'material', { sell: 170 }),
  good('item.flour', 'Mehl', [244, 238, 222], 'material', { sell: 18 }),
  // Gerichte: energy 15 bis 60, teurere Zutaten geben mehr
  food('carrot_soup', 'Möhrensuppe', [232, 132, 52], 20, 60),
  food('spring_salad', 'Frühlingssalat', [142, 200, 96], 18, 55),
  food('potato_pancake', 'Kartoffelpuffer', [214, 170, 92], 22, 70),
  food('strawberry_cake', 'Erdbeerkuchen', [232, 120, 140], 36, 110),
  food('herb_tea', 'Kräutertee', [168, 196, 120], 15, 50),
  food('tomato_soup', 'Tomatensuppe', [214, 72, 56], 26, 80),
  food('corn_bread', 'Maisbrot', [238, 196, 84], 43, 135),
  food('sunflower_bread', 'Sonnenblumenbrot', [176, 132, 76], 33, 120),
  food('pumpkin_bread', 'Kürbisbrot', [226, 144, 60], 52, 165),
  food('beet_stew', 'Rübeneintopf', [158, 60, 84], 34, 115),
  food('leek_pie', 'Lauchkuchen', [196, 206, 132], 52, 190),
  food('sauerkraut', 'Sauerkraut', [218, 214, 164], 39, 115),
  food('kale_potatoes', 'Grünkohl mit Kartoffeln', [84, 128, 70], 28, 75),
  food('lambs_lettuce_egg', 'Feldsalat mit Ei', [120, 172, 82], 20, 60),
  food('honey_milk', 'Honigmilch', [246, 226, 168], 35, 100),
  food('goat_cheese', 'Ziegenkäse', [246, 240, 220], 26, 85),
  ...COMBAT_ITEMS,   // 7K · Waffen (Art 'tool') und Glimmerfunke ('material'), Werte in content/creatures.js
  // 7F · Dünger (Wirkung: sim/farm.js · farm.fertilize), bei Rosweth und von Hand
  good(FERTILIZER_7F, 'Dünger', [122, 94, 62], 'material', { buy: 12 }),
  ...wearGoods(),                                                            // 7N · Kleidung (Block am Dateiende)
  // 7G · Spitzhacken und Äxte, Glimmerbarren, Gerichte aus DISHES
  ...TOOLS.slice(8).map(toolGood),
  good('item.ingot.glimmer', 'Glimmerbarren', [150, 222, 208], 'material', { sell: 100 }),
  ...DISHES.map(dishGood),
]);

/** Stationen sind Blöcke aus 11.1. Die Werkbank stellt man von Hand her, alle anderen an der Werkbank. */
export const STATIONS = freeze({
  'block.workbench': freeze({ id: 'workbench', name: 'Werkbank' }),
  'block.oven': freeze({ id: 'oven', name: 'Ofen' }),
  'block.stove': freeze({ id: 'stove', name: 'Kochherd' }),
  'block.forge': freeze({ id: 'forge', name: 'Schmiede' }),
  'block.loom': freeze({ id: 'loom', name: 'Webstuhl' }),
  'block.barrel': freeze({ id: 'barrel', name: 'Fass' }),
});

const BLOCK_OF = freeze(Object.fromEntries(Object.entries(STATIONS).map(([blockId, s]) => [s.id, blockId])));

export const stationOf = (blockId) => (typeof blockId === 'string' && Object.hasOwn(STATIONS, blockId) ? STATIONS[blockId] : null);
export const stationBlock = (stationId) => (typeof stationId === 'string' && Object.hasOwn(BLOCK_OF, stationId) ? BLOCK_OF[stationId] : null);

const recipe = (id, name, station, input, output, days) => freeze({
  id: `recipe.${id}`, name, station, in: freeze(input), out: freeze(output), ...(days ? { days } : {}),
});

const C = (n) => `item.crop.${n}`;
const EGG = 'item.egg', COW = 'item.milk.cow', GOAT = 'item.milk.goat', WOOL = 'item.wool', HONEY = 'item.honey', FEED = 'item.feed';
const FLOUR = 'item.flour', COPPER = 'item.ingot.copper', IRON = 'item.ingot.iron', CLOTH = 'item.cloth';
const PLANK = 'block.plank', COBBLE = 'block.cobble';
const GLIMMER = 'item.ingot.glimmer';   // 7G
const F = (n) => `item.food.${n}`;

/** Alle Rezepte. Reihenfolge ist die Anzeige je Station. Nur anhängen: recipeId steht in records.station. */
export const RECIPES = freeze([
  // Von Hand
  recipe('plank', 'Holzplanken', null, { 'block.log': 1 }, { [PLANK]: 4 }),
  recipe('workbench', 'Werkbank', null, { [PLANK]: 4 }, { 'block.workbench': 1 }),
  recipe('feed.wheat', 'Futter aus Weizen', null, { [C('wheat')]: 1 }, { [FEED]: 2 }),
  recipe('feed.corn', 'Futter aus Mais', null, { [C('corn')]: 1 }, { [FEED]: 2 }),
  recipe('thatch', 'Stroh', null, { [C('wheat')]: 2 }, { 'block.thatch': 1 }),
  recipe('food.spring_salad', 'Frühlingssalat', null, { [C('lettuce')]: 1, [C('carrot')]: 1 }, { [F('spring_salad')]: 1 }),
  recipe('food.lambs_lettuce_egg', 'Feldsalat mit Ei', null, { [C('lambs_lettuce')]: 1, [EGG]: 1 }, { [F('lambs_lettuce_egg')]: 1 }),
  // Werkbank: Material, Einrichtung und die übrigen Stationen
  recipe('flour', 'Mehl', 'workbench', { [C('wheat')]: 2 }, { [FLOUR]: 1 }),
  recipe('cobble', 'Bruchstein', 'workbench', { 'block.stone': 1 }, { [COBBLE]: 1 }),
  recipe('fence', 'Zaun', 'workbench', { [PLANK]: 2 }, { 'block.fence': 2 }),
  recipe('table', 'Tisch', 'workbench', { [PLANK]: 4 }, { 'block.table': 1 }),
  recipe('crate', 'Versandkiste', 'workbench', { [PLANK]: 6 }, { 'block.crate': 1 }),
  recipe('trough', 'Futtertrog', 'workbench', { [PLANK]: 5 }, { 'block.trough': 1 }),
  recipe('bed', 'Bett', 'workbench', { [PLANK]: 3, [CLOTH]: 1 }, { 'block.bed': 1 }),
  recipe('hive', 'Bienenstock', 'workbench', { [PLANK]: 4, 'block.thatch': 2 }, { 'block.hive': 1 }),
  recipe('oven', 'Ofen', 'workbench', { [COBBLE]: 8 }, { 'block.oven': 1 }),
  recipe('stove', 'Kochherd', 'workbench', { [COBBLE]: 6, [COPPER]: 1 }, { 'block.stove': 1 }),
  recipe('forge', 'Schmiede', 'workbench', { [COBBLE]: 6, 'block.brick': 4 }, { 'block.forge': 1 }),
  recipe('loom', 'Webstuhl', 'workbench', { [PLANK]: 8 }, { 'block.loom': 1 }),
  recipe('barrel', 'Fass', 'workbench', { [PLANK]: 6, [COPPER]: 1 }, { 'block.barrel': 1 }),
  recipe('lantern', 'Laterne', 'workbench', { [COPPER]: 1, 'block.glass': 1 }, { 'block.lantern': 1 }),
  // Ofen: Barren, Baustoffe, Backwaren
  recipe('ingot.copper', 'Kupferbarren', 'oven', { 'block.ore_copper': 2 }, { [COPPER]: 1 }),
  recipe('ingot.iron', 'Eisenbarren', 'oven', { 'block.ore_iron': 2 }, { [IRON]: 1 }),
  recipe('brick', 'Ziegel', 'oven', { 'block.dirt': 2 }, { 'block.brick': 1 }),
  recipe('roof', 'Dachziegel', 'oven', { 'block.dirt': 3 }, { 'block.roof': 2 }),
  recipe('glass', 'Glas', 'oven', { 'block.sand': 1 }, { 'block.glass': 1 }),
  recipe('food.strawberry_cake', 'Erdbeerkuchen', 'oven', { [C('strawberry')]: 2, [FLOUR]: 1, [EGG]: 1 }, { [F('strawberry_cake')]: 1 }),
  recipe('food.corn_bread', 'Maisbrot', 'oven', { [C('corn')]: 2, [EGG]: 1 }, { [F('corn_bread')]: 1 }),
  recipe('food.sunflower_bread', 'Sonnenblumenbrot', 'oven', { [C('sunflower')]: 1, [FLOUR]: 2 }, { [F('sunflower_bread')]: 1 }),
  recipe('food.pumpkin_bread', 'Kürbisbrot', 'oven', { [C('pumpkin')]: 1, [FLOUR]: 1, [EGG]: 1 }, { [F('pumpkin_bread')]: 1 }),
  recipe('food.leek_pie', 'Lauchkuchen', 'oven', { [C('leek')]: 2, [FLOUR]: 1, [EGG]: 1, [COW]: 1 }, { [F('leek_pie')]: 1 }),
  // Kochherd
  recipe('food.carrot_soup', 'Möhrensuppe', 'stove', { [C('carrot')]: 2 }, { [F('carrot_soup')]: 1 }),
  recipe('food.potato_pancake', 'Kartoffelpuffer', 'stove', { [C('potato')]: 2, [EGG]: 1 }, { [F('potato_pancake')]: 1 }),
  recipe('food.herb_tea', 'Kräutertee', 'stove', { [C('mint')]: 1, [C('marigold')]: 1 }, { [F('herb_tea')]: 1 }),
  recipe('food.tomato_soup', 'Tomatensuppe', 'stove', { [C('tomato')]: 2 }, { [F('tomato_soup')]: 1 }),
  recipe('food.beet_stew', 'Rübeneintopf', 'stove', { [C('beet')]: 1, [C('potato')]: 1, [C('leek')]: 1 }, { [F('beet_stew')]: 1 }),
  recipe('food.kale_potatoes', 'Grünkohl mit Kartoffeln', 'stove', { [C('kale')]: 1, [C('potato')]: 1 }, { [F('kale_potatoes')]: 1 }),
  recipe('food.honey_milk', 'Honigmilch', 'stove', { [HONEY]: 1, [COW]: 1 }, { [F('honey_milk')]: 1 }),
  // Schmiede: Werkzeuge der Stufen Kupfer und Eisen
  recipe('tool.hoe.copper', 'Kupferhacke', 'forge', { [COPPER]: 3, [PLANK]: 1 }, { 'item.tool.hoe.copper': 1 }),
  recipe('tool.can.copper', 'Kupferkanne', 'forge', { [COPPER]: 4 }, { 'item.tool.can.copper': 1 }),
  recipe('tool.hoe.iron', 'Eisenhacke', 'forge', { [IRON]: 3, [PLANK]: 1 }, { 'item.tool.hoe.iron': 1 }),
  recipe('tool.can.iron', 'Eisenkanne', 'forge', { [IRON]: 4 }, { 'item.tool.can.iron': 1 }),
  // Webstuhl
  recipe('cloth', 'Stoff', 'loom', { [WOOL]: 2 }, { [CLOTH]: 1 }),
  // Fass: mit Wartezeit (craft.start, craft.collect)
  recipe('food.sauerkraut', 'Sauerkraut', 'barrel', { [C('cabbage')]: 2 }, { [F('sauerkraut')]: 1 }, 3),
  recipe('food.goat_cheese', 'Ziegenkäse', 'barrel', { [GOAT]: 2 }, { [F('goat_cheese')]: 1 }, 4),
  recipe('chest', 'Gemeinschaftstruhe', 'workbench', { [PLANK]: 6 }, { [CHEST_BLOCK]: 1 }),
  // 7B · Baustoffe und Möbel: Färben, Baustoffe, Möbel und Lampen (decorRecipes am Dateiende)
  ...decorRecipes(),
  // 7K · Gefahr und Kampf (technik.md 16.8): Waffen in drei Stufen (Holz, Kupfer, Glimmer), alles aus dem, was der Hof hergibt
  recipe('weapon.staff', 'Wanderstab', 'workbench', { [PLANK]: 3 }, { 'item.weapon.staff': 1 }),
  recipe('weapon.sling', 'Schleuder', 'workbench', { [PLANK]: 2, 'block.thatch': 1 }, { 'item.weapon.sling': 1 }),
  recipe('weapon.sword.copper', 'Kupferschwert', 'forge', { [COPPER]: 2, [PLANK]: 1 }, { 'item.weapon.sword.copper': 1 }),
  recipe('weapon.lantern', 'Glimmerlaterne', 'workbench', { 'block.lantern': 1, [COPPER]: 1, 'item.glimmer.funke': 3 }, { 'item.weapon.lantern': 1 }),
  // 7F · Dünger von Hand: zwei Erde und ein Futter ergeben zwei Dünger (Wirkung: sim/farm.js · farm.fertilize)
  recipe('fertilizer', 'Dünger', null, { 'block.dirt': 2, [FEED]: 1 }, { [FERTILIZER_7F]: 2 }),
  ...wearRecipes(),                                                          // 7N · Kleidung am Webstuhl (Block am Dateiende)
  // 7G · Werkzeugkette und Stammholz. Die Werkbank holt aus einem Stamm mehr Planken heraus als die Hände.
  recipe('plank.workbench', 'Planken aus Stammholz', 'workbench', { 'block.log': 1 }, { [PLANK]: 6 }),
  recipe('tool.pick.wood', 'Holzspitzhacke', 'workbench', { [PLANK]: 3, [COBBLE]: 2 }, { 'item.tool.pick.wood': 1 }),
  recipe('tool.axe.wood', 'Holzaxt', 'workbench', { [PLANK]: 3, [COBBLE]: 1 }, { 'item.tool.axe.wood': 1 }),
  recipe('tool.pick.copper', 'Kupferspitzhacke', 'forge', { [COPPER]: 3, [PLANK]: 1 }, { 'item.tool.pick.copper': 1 }),
  recipe('tool.axe.copper', 'Kupferaxt', 'forge', { [COPPER]: 2, [PLANK]: 1 }, { 'item.tool.axe.copper': 1 }),
  recipe('tool.pick.iron', 'Eisenspitzhacke', 'forge', { [IRON]: 3, [PLANK]: 1 }, { 'item.tool.pick.iron': 1 }),
  recipe('tool.axe.iron', 'Eisenaxt', 'forge', { [IRON]: 2, [PLANK]: 1 }, { 'item.tool.axe.iron': 1 }),
  recipe('ingot.glimmer', 'Glimmerbarren', 'forge', { 'block.ore_glimmer': 2 }, { [GLIMMER]: 1 }),
  recipe('tool.hoe.glimmer', 'Glimmerhacke', 'forge', { [GLIMMER]: 2, [IRON]: 1, [PLANK]: 1 }, { 'item.tool.hoe.glimmer': 1 }),
  recipe('tool.can.glimmer', 'Glimmerkanne', 'forge', { [GLIMMER]: 2, [IRON]: 2 }, { 'item.tool.can.glimmer': 1 }),
  recipe('tool.pick.glimmer', 'Glimmerspitzhacke', 'forge', { [GLIMMER]: 2, [IRON]: 1, [PLANK]: 1 }, { 'item.tool.pick.glimmer': 1 }),
  recipe('tool.axe.glimmer', 'Glimmeraxt', 'forge', { [GLIMMER]: 2, [IRON]: 1, [PLANK]: 1 }, { 'item.tool.axe.glimmer': 1 }),
  // 7G · Gerichte aus DISHES, in Tabellenreihenfolge
  ...DISHES.map((d) => recipe(`food.${d.id}`, d.name, d.station, d.input, { [F(d.id)]: 1 }, d.days)),
  // Korrektur W5 · Funken der Schatten düngen von Hand
  recipe('fertilizer.funke', 'Funkendünger', null, { 'item.glimmer.funke': 2, 'block.dirt': 2 }, { [FERTILIZER_7F]: 4 }),
]);

const BY_ID = new Map(RECIPES.map((r) => [r.id, r]));
export const recipeOf = (id) => BY_ID.get(id) || null;

const AT = new Map([[null, freeze(RECIPES.filter((r) => r.station === null))],
  ...Object.values(STATIONS).map((s) => [s.id, freeze(RECIPES.filter((r) => r.station === s.id))])]);
const NONE = freeze([]);

/** Rezepte einer Station (Stations-ID) oder von Hand (null), in Tabellenreihenfolge. Unbekannte Station: leere Liste. */
export const recipesAt = (stationId) => AT.get(stationId ?? null) || NONE;

const CROP_NAMES = ['carrot', 'lettuce', 'potato', 'strawberry', 'marigold', 'tomato', 'corn', 'wheat', 'sunflower',
  'pumpkin', 'beet', 'leek', 'cabbage', 'lambs_lettuce', 'kale', 'mint'];

const seed = (name) => `item.seed.${name}`;
const animal = (name) => `item.animal.${name}`;
const ANIMAL_GOODS = freeze(['chicken', 'goat', 'cow', 'sheep'].map(animal));

/** Alter Bestellkatalog der Versandkiste. */
export const CATALOG = freeze([
  ...CROP_NAMES.map(seed),
  FEED,
  ...ANIMAL_GOODS,
]);

/** Angebote ohne eigenen Preis verwenden buy bzw. sell aus itemDef. Ruf ist der gemeinsame Ruf bei dieser Person. */
const offer = (itemId, price, requiredReputation = 0) => freeze({ itemId, price, requiredReputation });

// ---------- 7F · Saatgut und Dünger (Pflanzen und Glimmerwesen, technik.md 16.4) ----------
// Neue Saat bei Rosweth nur in den Jahreszeiten, in denen sie sich säen lässt (seasons), teurere erst mit Ruf. Seltenes bei
// Fabius: Obstbaumsetzlinge ab Ruf 3 (seasons: Frühling bis Herbst) und Glimmersaat erst nach dem Finale (finale: true).
// Zusatzfelder seasons und finale wertet offerOpen(offer, records, day) aus content/farm.js aus. sim/trade.js · shopOffers
// blendet ein Angebot aus, solange offerOpen false liefert (Anschluss durch 7G/I). Die Versandkiste (CATALOG) bleibt bei
// den 16 Saaten aus 11.3.
const farmOffer = (itemId, requiredReputation, more = {}) => freeze({ itemId, price: undefined, requiredReputation, ...more });
const NEW_CROPS_7F = FARM_CROPS.slice(16);
const seedRep7F = (buy) => (buy <= 15 ? 0 : buy <= 25 ? 2 : 3);
const SEED_OFFERS_7F = freeze({
  rosweth: freeze([
    ...NEW_CROPS_7F.filter((c) => !c.tree && !c.glimmer)
      .map((c) => farmOffer(c.seed, seedRep7F(FARM_ITEMS.find((i) => i.id === c.seed).buy), { seasons: freeze([...sowSeasons(c)]) })),
    farmOffer(FERTILIZER_7F, 0),
  ]),
  fabius: freeze([
    ...NEW_CROPS_7F.filter((c) => c.tree).map((c) => farmOffer(c.seed, 3, { seasons: freeze([...sowSeasons(c)]) })),
    ...NEW_CROPS_7F.filter((c) => c.glimmer).map((c) => farmOffer(c.seed, 0, { finale: true })),
  ]),
});
// ---------- Ende 7F ----------
const offers = (ids) => ids.map((id) => offer(id));
/** Fabius' Einzelstücke (G25): Jedes gibt es genau einmal. Je Besuch liegt eines im Wagen, reihum in dieser Folge (sim/trade.js · rareToday).
 *  Nur anhängen: Was verkauft ist, steht in rareSold. */
const rare = (itemId, price) => freeze({ itemId, price, requiredReputation: 0, rare: true });
const RARES = freeze([rare('item.wear.mitternachtsblau', 600), rare('block.music_box', 900), rare('item.wear.pfirsich', 650), rare('block.mosaic_table', 750),
  rare('item.wear.mondsilber', 800), rare('block.painted_cupboard', 1000), rare('item.wear.brombeer', 700), rare('block.sky_globe', 1200)]);
const shop = (name, greeting, buy, sell) => freeze({ name, greeting, buy: freeze(buy), sell: freeze(sell) });

export const SHOPS = freeze({
  brannik: shop('Branniks Schmiede', 'Zeigt mir eure Hacke. Am Schliff sehe ich, wie viel Stein euer Feld hat.', [
    offer('item.tool.hoe.copper', 180), offer('item.tool.can.copper', 220),
    offer('item.tool.hoe.iron', 330, 6), offer('item.tool.can.iron', 420, 6),
    // 7G · Erz, Barren und die neuen Werkzeuge: jede Stufe auch ohne Erzvorkommen in der Welt
    offer('block.ore_copper', 18), offer(COPPER, 60), offer('block.brick', 12), offer('item.tool.pick.wood', 55),
    offer('item.tool.pick.copper', 190), offer('item.tool.axe.copper', 150),
    offer('block.ore_iron', 32, 2), offer(IRON, 110, 4),
    offer('item.tool.pick.iron', 340, 6), offer('item.tool.axe.iron', 300, 6), offer(GLIMMER, 300, 8),
  ], offers([COPPER, IRON, GLIMMER])),
  lotte: shop('Lottes Backstube', 'Das Maisbrot ist noch warm. Den Rand teile ich am liebsten.', [
    offer(F('corn_bread'), 160), offer(F('strawberry_cake'), 130), offer(F('leek_pie'), 215, 4),
  ], offers([C('wheat'), C('strawberry'), FLOUR, EGG, ...['apple', 'cherry', 'pear', 'rhubarb', 'blueberry'].map(C)])),
  ole: shop('Oles Anleger', 'Die Tränken sind gefüllt. Habt ihr auf dem Hof schon einen Stall gebaut?', [
    offer(animal('chicken')), offer(animal('goat')), offer(animal('cow')), offer(animal('sheep')), offer(FEED),
  ], offers([EGG, GOAT, COW, WOOL])),
  rosweth: shop('Rosweths Gärtnerei', 'Die Minze lasse ich bis zum Frost stehen. Dann duftet der Weg bis zur Tür.', [
    ...offers(CROP_NAMES.filter((name) => name !== 'mint').map(seed)), offer(seed('mint')), ...wearOffers('rosweth'),
    ...SEED_OFFERS_7F.rosweth,
  ], offers(CROP_NAMES.map(C))),
  anselm: shop('Anselms Imkerei', 'Heute tragen sie Pollen vom Waldrand heim. Seht ihr die gelben Höschen?', [
    offer(HONEY, 65), offer(F('honey_milk'), 115, 3),
  ], offers([C('marigold'), C('sunflower'), ...['lavender', 'tulip', 'aster', 'snowdrop', 'chamomile'].map(C)])),
  gerda: shop('Zum Kupferkessel', 'Setzt euch an den Herd. Für frierende Hände habe ich immer eine Tasse frei.', [
    offer(F('carrot_soup'), 75), offer(F('herb_tea'), 65), offer(F('beet_stew'), 140, 4),
  ], offers([C('carrot'), C('beet'), C('mint'), COW, HONEY,
    ...['onion', 'pea', 'spinach', 'brussels', 'parsnip', 'radish', 'cucumber', 'pepper', 'sage', 'thyme'].map(C)])),
  jorin: shop('Jorins Forsthütte', 'Nehmt Planken vom unteren Stapel. Das Holz oben muss noch trocknen.', [
    offer('block.log', 8), offer(PLANK, 4), offer('block.fence', 9),
    // 7G · Stammholz gibt es oben, die Axt dazu
    offer('item.tool.axe.wood', 45),
  ], offers([CLOTH])),
  selma: shop('Selmas Kartenstube', 'Ich zeichne den Wald bei Lampenlicht. Auf den alten Karten fehlen die Bachläufe.', [
    offer('block.lantern', 95), offer('block.glass', 20),
  ], offers([HONEY])),
  fabius: shop('Fabius’ Reisewaren', 'Mit meinem Wagen komme ich nur bei Gelegenheit nach Lindhain. Seht in die hintere Lade.', [
    offer(CLOTH, 210), offer(IRON, 80, 5), offer('block.ore_iron', 35, 5), ...wearOffers('fabius'),
    ...SEED_OFFERS_7F.fabius,
    // 7G · Seltenes aus den Bergen
    offer('block.ore_glimmer', 120, 5),
    ...RARES,
  ], offers([CLOTH, IRON, F('leek_pie'), ...['melon', 'glimmerberry', 'starlily', 'moonherb'].map(C)])),
});

export const shopOf = (personId) => Object.hasOwn(SHOPS, personId) ? SHOPS[personId] : null;

// ---------------------------------------------------------------------------
// 7N · Kleidung (technik.md 16.6). Gegenstände item.wear.<id> für den Kleiderschrank aus content/looks.js (WARDROBE): Laden und
// Webstuhl geben das Stück, look.set öffnet es beim ersten Anziehen für die ganze Welt. Andenken der Kapitel sind keine
// Gegenstände. Die drei Funktionen stehen hier am Ende und werden oben in GOODS, RECIPES und SHOPS (Fabius, Rosweth) eingehängt.
// ---------------------------------------------------------------------------
function wearGoods() {
  const wear = (id, name, color) => good(`item.wear.${id}`, name, color, 'material');  // ohne sell: zum Anziehen, nicht zum Verkauf
  return [
    wear('weste', 'Weste', [150, 104, 70]),
    wear('strohhut', 'Strohhut', [230, 199, 115]),
    wear('glimmerblau', 'Farbe Glimmerblau', [95, 208, 232]),
    wear('strickjacke', 'Strickjacke', [196, 170, 140]),
    wear('mantel', 'Mantel', [112, 92, 78]),
    wear('kittel', 'Kittel', [200, 190, 160]),
    wear('halstuch', 'Halstuch', [209, 71, 61]),
    wear('sonnengelb', 'Farbe Sonnengelb', [232, 163, 23]),
    wear('ruebenrot', 'Farbe Rübenrot', [158, 42, 74]),
    wear('kohlgruen', 'Farbe Kohlgrün', [53, 87, 74]),
    wear('abendrot', 'Farbe Abendrot', [224, 96, 63]),                                  // G22: Lohn von Fabius' Nebengeschichte
    wear('mitternachtsblau', 'Farbe Mitternachtsblau', [35, 47, 107]),                  // G25: Fabius' Einzelstücke
    wear('pfirsich', 'Farbe Pfirsich', [255, 179, 137]),
    wear('mondsilber', 'Farbe Mondsilber', [195, 204, 219]),
    wear('brombeer', 'Farbe Brombeer', [90, 36, 80]),
  ];
}

function wearRecipes() {
  const W = (id) => `item.wear.${id}`;
  const SUN = C('sunflower'), BEET = C('beet'), KALE = C('kale');
  return [
    recipe('wear.strickjacke', 'Strickjacke', 'loom', { [WOOL]: 3 }, { [W('strickjacke')]: 1 }),
    recipe('wear.mantel', 'Mantel', 'loom', { [CLOTH]: 3 }, { [W('mantel')]: 1 }),
    recipe('wear.kittel', 'Kittel', 'loom', { [CLOTH]: 2 }, { [W('kittel')]: 1 }),
    recipe('wear.halstuch', 'Halstuch', 'loom', { [CLOTH]: 1 }, { [W('halstuch')]: 1 }),
    recipe('wear.sonnengelb', 'Farbe Sonnengelb', 'loom', { [CLOTH]: 1, [SUN]: 2 }, { [W('sonnengelb')]: 1 }),
    recipe('wear.ruebenrot', 'Farbe Rübenrot', 'loom', { [CLOTH]: 1, [BEET]: 2 }, { [W('ruebenrot')]: 1 }),
    recipe('wear.kohlgruen', 'Farbe Kohlgrün', 'loom', { [CLOTH]: 1, [KALE]: 2 }, { [W('kohlgruen')]: 1 }),
  ];
}

function wearOffers(personId) {
  const W = (id) => `item.wear.${id}`;
  const list = {
    fabius: [offer(W('weste'), 240), offer(W('glimmerblau'), 180)],
    rosweth: [offer(W('strohhut'), 90)],
  };
  return list[personId] ?? [];
}

// ---------------------------------------------------------------------------
// 7B · Baustoffe und Möbel (technik.md 16.7)
// decorRecipes() → [Recipe…]   steht in RECIPES hinter der Truhe; Funktionsdeklaration, damit sie beim Aufbau von RECIPES schon
//   bereitsteht. Jede Zutat kommt aus Ernte, Tierprodukten, Stein, Erde, Sand, Stamm oder Kupfererz und deren Rezepten,
//   ist also in jeder Welt erreichbar (Prüfung in unit/7b.test.mjs).
// Färben: 4 × Grundstoff + 1 × Farbstoff (DYES aus content/blocks.js: Blume, Ernte oder Kupfererz) → 4 × gefärbte Art an der
//   Station der Familie (COLOR_FAMILIES): Wolle am Webstuhl, Putz und Schindeln an der Werkbank. Rezept-ID recipe.<familie>.<farbe>,
//   Name wie der gefärbte Block („Rote Wolle“).
// ---------------------------------------------------------------------------
import { BLOCKS as DECOR_BLOCKS, DYES as DECOR_DYES, COLOR_FAMILIES as DECOR_FAMILIES } from './blocks.js';

function decorRecipes() {
  const B = (n) => `block.${n}`;
  const LOG = 'block.log', STONE = 'block.stone', DIRT = 'block.dirt', SAND = 'block.sand', GLASS = 'block.glass';
  const ORE = 'block.ore_copper', BRICK = 'block.brick';
  const CANDLE = B('candle'), CLAY = B('clay'), PLASTER = B('plaster'), WOOL_BLOCK = B('wool'), SHINGLE = B('shingle');
  const nameOf = (id) => DECOR_BLOCKS.find((def) => def.id === id)?.name || id;
  return [
    // Grundstoffe der Farbfamilien
    recipe('wool', 'Weiße Wolle', 'loom', { [WOOL]: 2 }, { [WOOL_BLOCK]: 1 }),
    recipe('plaster', 'Kalkputz', 'oven', { [SAND]: 1, [STONE]: 1 }, { [PLASTER]: 2 }),
    recipe('shingle', 'Holzschindeln', 'workbench', { [PLANK]: 2 }, { [SHINGLE]: 4 }),
    // Färben: Familie für Familie, Farben in der Reihenfolge von DYES
    ...DECOR_FAMILIES.flatMap((f) => DECOR_DYES.map((d) => recipe(`${f.id}.${d.id}`, nameOf(`${f.base}_${d.id}`), f.station,
      { [f.base]: 4, [d.source]: 1 }, { [`${f.base}_${d.id}`]: 4 }))),
    // Baustoffe
    recipe('plank_dark', 'Dunkle Diele', 'workbench', { [PLANK]: 4, [DIRT]: 1 }, { [B('plank_dark')]: 4 }),
    recipe('plank_light', 'Helle Diele', 'workbench', { [PLANK]: 4, [SAND]: 1 }, { [B('plank_light')]: 4 }),
    recipe('parquet', 'Parkett', 'workbench', { [B('plank_dark')]: 2, [B('plank_light')]: 2 }, { [B('parquet')]: 4 }),
    recipe('beam', 'Holzbalken', 'workbench', { [LOG]: 1 }, { [B('beam')]: 2 }),
    recipe('timber', 'Fachwerk', 'workbench', { [PLASTER]: 2, [B('beam')]: 1 }, { [B('timber')]: 2 }),
    recipe('slate', 'Schieferdach', 'workbench', { [STONE]: 2, [CLAY]: 1 }, { [B('slate')]: 3 }),
    recipe('copper_roof', 'Kupferdach', 'forge', { [COPPER]: 1 }, { [B('copper_roof')]: 4 }),
    recipe('stone_brick', 'Steinquader', 'workbench', { [STONE]: 4 }, { [B('stone_brick')]: 4 }),
    recipe('paving', 'Pflaster', 'workbench', { [COBBLE]: 4 }, { [B('paving')]: 4 }),
    recipe('flagstone', 'Steinplatten', 'workbench', { [STONE]: 2 }, { [B('flagstone')]: 2 }),
    recipe('sandstone', 'Sandstein', 'oven', { [SAND]: 2, [CLAY]: 1 }, { [B('sandstone')]: 2 }),
    recipe('tiles', 'Fliesen', 'oven', { [CLAY]: 2, [ORE]: 1 }, { [B('tiles')]: 4 }),
    recipe('casement', 'Sprossenfenster', 'workbench', { [GLASS]: 1, [PLANK]: 1 }, { [B('casement')]: 1 }),
    recipe('glass_lead', 'Butzenglas', 'workbench', { [GLASS]: 2, [COPPER]: 1 }, { [B('glass_lead')]: 2 }),
    recipe('stained', 'Buntglas', 'workbench', { [GLASS]: 4, [C('sunflower')]: 1, [C('tomato')]: 1, [ORE]: 1 }, { [B('stained')]: 4 }),
    recipe('lattice', 'Rankgitter', 'workbench', { [PLANK]: 2 }, { [B('lattice')]: 3 }),
    recipe('cobble_moss', 'Moosiger Bruchstein', null, { [COBBLE]: 1, [B('moss')]: 1 }, { [B('cobble_moss')]: 2 }),
    // Natur
    recipe('clay', 'Lehm', null, { [DIRT]: 1, [SAND]: 1 }, { [CLAY]: 2 }),
    recipe('moss', 'Moos', null, { [DIRT]: 2, [C('lambs_lettuce')]: 1 }, { [B('moss')]: 2 }),
    recipe('pebbles', 'Kiesel', 'workbench', { [COBBLE]: 2 }, { [B('pebbles')]: 4 }),
    recipe('mulch', 'Rindenmulch', 'workbench', { [LOG]: 1 }, { [B('mulch')]: 4 }),
    // Möbel
    recipe('chair', 'Stuhl', 'workbench', { [PLANK]: 3 }, { [B('chair')]: 1 }),
    recipe('stool', 'Hocker', 'workbench', { [PLANK]: 2 }, { [B('stool')]: 1 }),
    recipe('settle', 'Sitzbank', 'workbench', { [PLANK]: 5 }, { [B('settle')]: 2 }),
    recipe('armchair', 'Sessel', 'workbench', { [PLANK]: 2, [B('wool_red')]: 2 }, { [B('armchair')]: 1 }),
    recipe('shelf', 'Bücherregal', 'workbench', { [PLANK]: 4, [CLOTH]: 1 }, { [B('shelf')]: 1 }),
    recipe('cupboard', 'Schrank', 'workbench', { [PLANK]: 6, [COPPER]: 1 }, { [B('cupboard')]: 1 }),
    recipe('dresser', 'Kommode', 'workbench', { [PLANK]: 5, [COPPER]: 1 }, { [B('dresser')]: 1 }),
    recipe('clock', 'Pendeluhr', 'workbench', { [PLANK]: 4, [GLASS]: 1, [COPPER]: 2 }, { [B('clock')]: 1 }),
    recipe('painting', 'Gemälde', 'workbench', { [PLANK]: 2, [CLOTH]: 1, [C('sunflower')]: 1, [C('kale')]: 1 }, { [B('painting')]: 1 }),
    recipe('tapestry', 'Wandteppich', 'loom', { [CLOTH]: 2, [C('beet')]: 1 }, { [B('tapestry')]: 1 }),
    recipe('mirror', 'Spiegel', 'workbench', { [GLASS]: 1, [PLANK]: 1, [COPPER]: 1 }, { [B('mirror')]: 1 }),
    recipe('flowerpot', 'Topfpflanze', 'workbench', { [CLAY]: 1, [DIRT]: 1, [C('mint')]: 1 }, { [B('flowerpot')]: 1 }),
    recipe('planter', 'Blumenkasten', 'workbench', { [PLANK]: 2, [DIRT]: 1, [C('marigold')]: 2 }, { [B('planter')]: 1 }),
    recipe('tiled_stove', 'Kachelofen', 'workbench', { [B('tiles')]: 6, [COBBLE]: 2 }, { [B('tiled_stove')]: 1 }),
    // Licht
    recipe('candle', 'Kerzen', 'workbench', { [HONEY]: 1 }, { [CANDLE]: 2 }),
    recipe('lampion', 'Lampion', 'workbench', { [CLOTH]: 1, [C('tomato')]: 1, [CANDLE]: 1 }, { [B('lampion')]: 1 }),
    recipe('torch', 'Fackeln', null, { [PLANK]: 1, 'block.thatch': 1 }, { [B('torch')]: 4 }),
    recipe('floor_lamp', 'Stehlampe', 'workbench', { [COPPER]: 1, [CLOTH]: 1, [CANDLE]: 1 }, { [B('floor_lamp')]: 1 }),
    recipe('star', 'Sternlaterne', 'workbench', { [GLASS]: 1, [CANDLE]: 1, [C('sunflower')]: 1 }, { [B('star')]: 1 }),
    recipe('fireplace', 'Kamin', 'workbench', { [COBBLE]: 6, [BRICK]: 2 }, { [B('fireplace')]: 1 }),
    recipe('chandelier', 'Kronleuchter', 'forge', { [COPPER]: 2, [CANDLE]: 4 }, { [B('chandelier')]: 1 }),
    recipe('lamp_post', 'Laternenpfahl', 'forge', { [COPPER]: 2, [GLASS]: 1, [LOG]: 1 }, { [B('lamp_post')]: 1 }),
  ];
}

// ---------------------------------------------------------------------------
// 7G · Kraft fürs Abbauen gewachsener Blöcke (technik.md 16.5)
// ---------------------------------------------------------------------------
// cost: Kraft je Block [von Hand, Holz, Kupfer, Eisen, Glimmer] mit dem besten Werkzeug der Art tool aus dem Inventar.
// Werte in Vierteln, damit lockere Erde kaum zählt (vier Blöcke Erde von Hand = 1 Kraft) und harte Blöcke spürbar sind.
// Begründung und Mustertag im Bericht 7G: 40 Blöcke, ein Feld mit neun Beeten und zwei Mahlzeiten lassen mit einer
// Holzspitzhacke mehr als 30 Kraft übrig, auch ganz von Hand bleibt der Abend ohne Zwangspause.
// Selbst gesetzte Blöcke, Baustoffe, Möbel und alles, was hier fehlt, kosten nichts (sim/building.js · block.remove).
const dig = (tool, cost) => freeze({ tool, cost: freeze(cost) });
const SOFT = dig('pick', [0.25, 0.25, 0.25, 0.25, 0.25]);
export const DIG = freeze({
  'block.grass': SOFT,
  'block.dirt': SOFT,
  'block.sand': SOFT,
  'block.gravel': dig('pick', [0.5, 0.25, 0.25, 0.25, 0.25]),
  'block.stone': dig('pick', [2, 1, 0.75, 0.5, 0.25]),
  'block.ore_copper': dig('pick', [3, 1.5, 1, 0.75, 0.5]),
  'block.ore_iron': dig('pick', [4, 2, 1.5, 1, 0.5]),
  'block.ore_glimmer': dig('pick', [5, 3, 2, 1.5, 1]),
  'block.log': dig('axe', [2, 1, 0.75, 0.5, 0.25]),
  // Himmelsstein (7W, Himmelsinseln) ist gewachsener Fels und kostet wie Stein. Formerstein und Ruinen bleiben frei.
  'block.skystone': dig('pick', [2, 1, 0.75, 0.5, 0.25]),
});
/** Korrekturen H1 · Mindeststufe der Spitzhacke je gewachsenem Erz. Kupfererz geht mit allem. Ausnahmen: sim/building.js · oreNeed. */
export const ORE_NEEDS = freeze({ 'block.ore_iron': 'copper', 'block.ore_glimmer': 'iron' });
export function oreTool(blockId, inventory) {
  const tier = typeof blockId === 'string' && Object.hasOwn(ORE_NEEDS, blockId) ? ORE_NEEDS[blockId] : null;
  if (!tier) return null;
  const need = TOOLS.find((t) => t.kind === 'pick' && t.tier === tier);
  return (toolOf(inventory, 'pick')?.power ?? 0) >= need.power ? null : need;
}
/** Ausdauer halbiert die Kraft fürs Abbauen, auf Viertel abgerundet. */
export const STAMINA_FACTOR = 0.5;
/** Kraft mit Ausdauer: die Hälfte, auf Viertel abgerundet. Auch für Hacke und Kanne in sim/farm.js gedacht (Anschluss 7F/I). */
export const effort = (cost, stamina) => (stamina ? Math.floor(cost * STAMINA_FACTOR * 4) / 4 : cost);

/** Kraft für das Abbauen eines gewachsenen Blocks mit dem besten passenden Werkzeug aus dem Inventar. 0, wenn der Block frei ist. */
export function digCost(blockId, inventory, stamina = false) {
  const row = typeof blockId === 'string' && Object.hasOwn(DIG, blockId) ? DIG[blockId] : null;
  if (!row) return 0;
  const tool = toolOf(inventory, row.tool);
  const cost = row.cost[tool ? TIERS.indexOf(tool.tier) + 1 : 0];
  return effort(cost, stamina);
}
