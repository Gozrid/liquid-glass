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
// item.wool, item.honey, item.feed, Blöcke) oder eigene Einträge aus GOODS. Glimmer-Werkzeuge stehen in TOOLS, ihr Rezept
// folgt mit der Geschichte. Eisenerz liegt noch nicht auf dem Hof, es folgt mit dem Kammgebirge (11.13).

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
const CAN_POWER = freeze({ wood: 10, copper: 20, iron: 40, glimmer: 80 });

export const TOOLS = freeze([
  ...TIERS.map((tier) => freeze({ id: `item.tool.hoe.${tier}`, kind: 'hoe', tier, energy: HOE_ENERGY[tier], power: 1 })),
  ...TIERS.map((tier) => freeze({ id: `item.tool.can.${tier}`, kind: 'can', tier, energy: 1, power: CAN_POWER[tier] })),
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

const TOOL_NAME = freeze({ hoe: 'hacke', can: 'kanne' });

const good = (id, name, color, kind, more = {}) => freeze({ id, name, color: freeze(color), kind, ...more });
const food = (id, name, color, energy, sell) => good(`item.food.${id}`, name, color, 'food', { sell, energy });

/** Gegenstände dieser Tabelle. Beginnt mit den acht Werkzeugen (Basis I), danach Material und Gerichte. Nur anhängen. */
export const GOODS = freeze([
  ...TOOLS.map((tool) => freeze({ id: tool.id, name: `${TIER_NAME[tool.tier]}${TOOL_NAME[tool.kind]}`, color: TIER_COLOR[tool.tier], kind: 'tool' })),
  // Material
  good('item.ingot.copper', 'Kupferbarren', [206, 128, 82], 'material', { sell: 30 }),
  good('item.ingot.iron', 'Eisenbarren', [176, 180, 188], 'material', { sell: 55 }),
  good('item.cloth', 'Stoff', [236, 226, 206], 'material', { sell: 170 }),
  good('item.flour', 'Mehl', [244, 238, 222], 'material', { sell: 30 }),
  // Gerichte: energy 15 bis 60, teurere Zutaten geben mehr
  food('carrot_soup', 'Möhrensuppe', [232, 132, 52], 20, 60),
  food('spring_salad', 'Frühlingssalat', [142, 200, 96], 18, 55),
  food('potato_pancake', 'Kartoffelpuffer', [214, 170, 92], 22, 85),
  food('strawberry_cake', 'Erdbeerkuchen', [232, 120, 140], 38, 110),
  food('herb_tea', 'Kräutertee', [168, 196, 120], 15, 50),
  food('tomato_soup', 'Tomatensuppe', [214, 72, 56], 26, 80),
  food('corn_bread', 'Maisbrot', [238, 196, 84], 36, 105),
  food('sunflower_bread', 'Sonnenblumenbrot', [176, 132, 76], 44, 135),
  food('pumpkin_bread', 'Kürbisbrot', [226, 144, 60], 46, 150),
  food('beet_stew', 'Rübeneintopf', [158, 60, 84], 34, 115),
  food('leek_pie', 'Lauchkuchen', [196, 206, 132], 60, 190),
  food('sauerkraut', 'Sauerkraut', [218, 214, 164], 36, 110),
  food('kale_potatoes', 'Grünkohl mit Kartoffeln', [84, 128, 70], 28, 75),
  food('lambs_lettuce_egg', 'Feldsalat mit Ei', [120, 172, 82], 20, 60),
  food('honey_milk', 'Honigmilch', [246, 226, 168], 32, 95),
  food('goat_cheese', 'Ziegenkäse', [246, 240, 220], 26, 85),
  ...COMBAT_ITEMS,   // 7K · Waffen (Art 'tool') und Glimmerfunke ('material'), Werte in content/creatures.js
  // 7F · Dünger (Wirkung: sim/farm.js · farm.fertilize), bei Rosweth und von Hand
  good(FERTILIZER_7F, 'Dünger', [122, 94, 62], 'material', { buy: 12 }),
  ...wearGoods(),                                                            // 7N · Kleidung (Block am Dateiende)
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
  recipe('weapon.lantern', 'Glimmerlaterne', 'workbench', { 'block.lantern': 1, [COPPER]: 2 }, { 'item.weapon.lantern': 1 }),
  // 7F · Dünger von Hand: zwei Erde und ein Futter ergeben zwei Dünger (Wirkung: sim/farm.js · farm.fertilize)
  recipe('fertilizer', 'Dünger', null, { 'block.dirt': 2, [FEED]: 1 }, { [FERTILIZER_7F]: 2 }),
  ...wearRecipes(),                                                          // 7N · Kleidung am Webstuhl (Block am Dateiende)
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
const shop = (name, greeting, buy, sell) => freeze({ name, greeting, buy: freeze(buy), sell: freeze(sell) });

export const SHOPS = freeze({
  brannik: shop('Branniks Schmiede', 'Zeigt mir eure Hacke. Am Schliff sehe ich, wie viel Stein euer Feld hat.', [
    offer('item.tool.hoe.copper', 180), offer('item.tool.can.copper', 220),
    offer('item.tool.hoe.iron', 330, 6), offer('item.tool.can.iron', 420, 6),
  ], offers([COPPER, IRON])),
  lotte: shop('Lottes Backstube', 'Das Maisbrot ist noch warm. Den Rand teile ich am liebsten.', [
    offer(F('corn_bread'), 120), offer(F('strawberry_cake'), 130), offer(F('leek_pie'), 215, 4),
  ], offers([C('wheat'), C('strawberry'), FLOUR, EGG])),
  ole: shop('Oles Anleger', 'Die Tränken sind gefüllt. Habt ihr auf dem Hof schon einen Stall gebaut?', [
    offer(animal('chicken')), offer(animal('goat')), offer(animal('cow')), offer(animal('sheep')), offer(FEED),
  ], offers([EGG, GOAT, COW, WOOL])),
  rosweth: shop('Rosweths Gärtnerei', 'Die Minze lasse ich bis zum Frost stehen. Dann duftet der Weg bis zur Tür.', [
    ...offers(CROP_NAMES.filter((name) => name !== 'mint').map(seed)), offer(seed('mint'), undefined, 4), ...wearOffers('rosweth'),
    ...SEED_OFFERS_7F.rosweth,
  ], offers(CROP_NAMES.map(C))),
  anselm: shop('Anselms Imkerei', 'Heute tragen sie Pollen vom Waldrand heim. Seht ihr die gelben Höschen?', [
    offer(HONEY, 65), offer(F('honey_milk'), 115, 3),
  ], offers([C('marigold'), C('sunflower')])),
  gerda: shop('Zum Kupferkessel', 'Setzt euch an den Herd. Für frierende Hände habe ich immer eine Tasse frei.', [
    offer(F('carrot_soup'), 75), offer(F('herb_tea'), 65), offer(F('beet_stew'), 140, 4),
  ], offers([C('carrot'), C('beet'), C('mint'), COW, HONEY])),
  jorin: shop('Jorins Forsthütte', 'Nehmt Planken vom unteren Stapel. Das Holz oben muss noch trocknen.', [
    offer('block.log', 8), offer(PLANK, 4), offer('block.fence', 9),
  ], offers([CLOTH])),
  selma: shop('Selmas Kartenstube', 'Ich zeichne den Wald bei Lampenlicht. Auf den alten Karten fehlen die Bachläufe.', [
    offer('block.lantern', 95), offer('block.glass', 20),
  ], offers([HONEY])),
  fabius: shop('Fabius’ Reisewaren', 'Mit meinem Wagen komme ich nur bei Gelegenheit nach Lindhain. Seht in die hintere Lade.', [
    offer(CLOTH, 210), offer(IRON, 80, 5), offer('block.ore_iron', 35, 5), ...wearOffers('fabius'),
    ...SEED_OFFERS_7F.fabius,
  ], offers([CLOTH, IRON, F('leek_pie')])),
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
