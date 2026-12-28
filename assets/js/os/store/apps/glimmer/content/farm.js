// farm.js — Glimmertal: Pflanzen, Tiere, Bienen, Futter, Wetter und Preise des Hofs als stabile Tabellen und reine Funktionen.
// Rein, keine Importe, in Node ladbar. Eigentümer: Hofleben (F). Vertrag: technik.md 10.3, 11.1 und 11.3.
//
// Kennungen stehen in Spielständen (records.field[…].crop.id, records.animal[…].kind, Inventare). Die Tabellen wachsen nur
// am Ende, keine Kennung wird umbenannt oder entfernt. crop.carrot und item.seed.carrot sind ab Auslieferung dauerhaft (10.10).
//
// Pflanzen
//   CROPS[i]  = { id: 'crop.<n>', name, seed: 'item.seed.<n>', produce: 'item.crop.<n>',
//                 kind: 'vegetable' | 'fruit' | 'grain' | 'flower' | 'herb', seasons: [season…],
//                 days (Wachstumstage bis reif), regrow?: Tage bis zur nächsten Ernte, yield: Stück je Ernte }
//   cropOfSeed(itemId) → Pflanze oder null       die Pflanze, die aus dieser Saat wächst
//   cropById(id) → Pflanze oder null
//   STAGES = 4 · stageOf(crop oder cropId, days) → 0…3     0 Keim, 1 Jungpflanze, 2 groß, 3 reif (days ≥ crop.days).
//                                                          days fehlt (frisch gesät) oder ist keine Zahl: 0. Unbekannt: 0.
//   needsWater(crop) → Boolean     Hilft Gießen der Pflanze (records.field[…].crop) noch? Nein, wenn sie reif, verdorrt oder ein
//                                  ausgewachsener Baum ist (H12). Für leeren Ackerboden nicht fragen: Er lässt sich immer gießen
//   SEED_SOURCES = { [blockId]: { itemId, each } }          Block, aus dem seed.take Saat holt (10.3)
//
// Tiere und Bienen
//   ANIMALS[i] = { id: 'animal.<art>', name, item: 'item.animal.<art>', product, every: Tage, eats: Futter je Tag, roam: Radius }
//   animalById(id) · animalOfItem(itemId) → Tier oder null
//   FEED = 'item.feed' · HONEY = 'item.honey'
//   TROUGH_MAX = 20 · FEED_STEP = 5 · TROUGH_ANIMALS = 4 · HIVE_EVERY = 4 · HIVE_FLOWERS = 3 · HIVES_PER_FLOWER = 3 · HIVE_RADIUS = 5 · MOOD_MAX = 5 · MOOD_START = 3
//   freeStalls(records, troughs) → freie Plätze an diesen Trögen zusammen: TROUGH_ANIMALS je Trog minus die Tiere mit diesem home.
//     troughs = [[x,y,z]…], etwa aus sim/farm.js · troughsOf
//   animalPose(animal, tick) → { pos: [x,y,z], yaw }
//     animal = Datensatz { id, kind, home } (records.animal), tick = Uhr (auch gebrochen). Rein, für alle Geräte gleich.
//     Das Tier geht ruhig von Wegpunkt zu Wegpunkt um home (|dx|, |dz| ≤ roam der Art, y = home[1], Mitte der Zelle + Versatz),
//     erst schräg, dann gerade, einen Block je POSE_STEP Schritte, und steht dann bis zum Ende des Abschnitts (POSE_SEGMENT).
//     yaw ist ein Vielfaches von π/4 in Laufrichtung (8.1: yaw 0 schaut nach −Z). Es prüft keine Blöcke.
//
// Wetter
//   WEATHER = ['sun','rain','storm','snow','fog'] · weatherOf(seed, day) → Wetter       rein, nur ganzzahlige Rechnung
//   Tag 1 ist sonnig. Schnee nur im Winter, Regen und Gewitter nur außerhalb. Frühling, Sommer und Herbst haben je zwei
//   feste Regentage (aus seed, Jahr und Jahreszeit), die übrigen Tage sind nach Jahreszeit gewichtet (WEATHER_ODDS).
//   day ist der Spieltag ab 1 (calendarOf aus sim/clock.js rechnet gleich), sonst RangeError.
//
// Gegenstände
//   FARM_ITEMS = [ItemDef…]   für content/items.js (11.1): Saat (buy), Ernte (sell), Tierprodukte und Honig (sell), Futter
//                             (buy), Tiere (buy). Beginnt mit item.seed.carrot, danach in dieser Reihenfolge, nur anhängen.
//
// Mischfunktion: 32-Bit-Ganzzahlen mit Math.imul und Schiebungen. Gleitkomma nur in animalPose für Ort und Winkel, dort
// nur Summen und Produkte kleiner Zahlen, Quotienten durch POSE_STEP und Vielfache von π/4 (IEEE-genau auf jedem Gerät).
//
// 7F · Pflanzen und Glimmerwesen (technik.md 16.4). Alles hängt am Ende an, die 16 Pflanzen aus 11.3 bleiben Wert für Wert.
//   CROPS[16…39]  18 Gemüse, Blumen und Kräuter, 3 Obstbäume, 3 Glimmerpflanzen. Zusatzfelder:
//                 tree: true   mehrjährig. days = Wachstumstage bis ausgewachsen (> SEASON_LENGTH), wächst nicht im Winter und
//                              stirbt nie. seasons = Erntezeit. plant = Jahreszeiten, in denen man ihn setzen kann.
//                              Ausgewachsen trägt er in jeder Erntezeit: reif am ersten Morgen, nach der Ernte wieder nach
//                              regrow Tagen (picked = Tag der letzten Ernte). Am Ende der Erntezeit fällt nicht Geerntetes ab.
//                 glimmer: true  Glimmerpflanze: Saat und Aussaat erst nach dem Finale (finaleDone).
//   sowSeasons(crop) → [season…]            plant ?? seasons
//   ripensFrom(crop, day) → Boolean        heute (Spieltag day) gesät und täglich gegossen wird sie noch reif: Gesät am Tag D ist
//                 sie am Morgen D + days reif, alle Tage bis dahin liegen in seasons. Bäume sterben nie: sobald man sie setzen kann.
//   stageOf für Bäume: 0 Setzling (days < days/2), 1 Jungbaum, 2 ausgewachsen; Stufe 3 (trägt Früchte) zeigt die Ansicht
//                 nach crop.ripe (hof.js propsOf).
//   FERTILIZER = 'item.fertilizer'          Dünger (Ware in content/recipes.js · GOODS, Block 7F): +1 Wachstumstag an jedem
//                                           Wachstumsmorgen bis zur nächsten Ernte
//   GLIMMER_FRUIT = 'item.crop.glimmerberry'   die Glimmerfrucht, mit der man ein Glimmerwesen gewinnt
//   finaleDone(records) → Boolean           records.story.finale.done enthält 'abspann'
//   PETS[i] = { id: 'pet.<art>', name, plant: cropId, fly, gifts: [[itemId | 'seed', Stück]…] }   drei Glimmerwesen
//   petById(id) · petOfCrop(cropId) → Art oder null
//   petPose(owner, tick, kind) → { pos, yaw }   Haltung des Wesens neben seiner Figur. owner = { pos, yaw } (Fußpunkt und
//                 Blickrichtung der Figur, 8.1), tick = Uhr (auch gebrochen). Rein, nur Darstellung (keine Regel liest es).
//   wildPose(fieldPos, tick, kind) → { pos, yaw }   ein wildes Wesen schwebt nachts über seiner reifen Glimmerpflanze
//   petGift(seed, day, actorId, pet) → { itemId, count } oder null   Mitbringsel am Morgen von day, nur ganzzahlig
//   offerOpen(offer, records, day) → Boolean    Ladenangebot heute sichtbar: offer.seasons (wenn da) enthält die heutige
//                 Jahreszeit, offer.finale verlangt finaleDone. Für sim/trade.js · shopOffers (Anschluss durch 7G/I).

const freeze = (v) => Object.freeze(v);
const item = (id, name, color, kind, more = {}) => freeze({ id, name, color: freeze(color), kind, ...more });

// ---------------------------------------------------------------------------
// Pflanzen
// ---------------------------------------------------------------------------
// [n, Name, Name der Saat, Farbe Saat, Farbe Ernte, Art, Jahreszeiten, Tage bis reif, erneut nach (0: nein), Stück, Saat buy, Ernte sell]
const CROP_ROWS = [
  ['carrot', 'Möhre', 'Möhrensaat', [226, 146, 64], [238, 132, 44], 'vegetable', ['spring'], 4, 0, 1, 10, 20],
  ['lettuce', 'Salat', 'Salatsaat', [170, 196, 110], [124, 196, 84], 'vegetable', ['spring'], 3, 0, 1, 8, 15],
  ['potato', 'Kartoffel', 'Saatkartoffel', [176, 146, 98], [200, 168, 110], 'vegetable', ['spring'], 6, 0, 2, 15, 16],
  ['strawberry', 'Erdbeere', 'Erdbeersaat', [214, 120, 120], [222, 52, 64], 'fruit', ['spring'], 7, 3, 1, 30, 26],
  ['marigold', 'Ringelblume', 'Ringelblumensaat', [214, 170, 80], [246, 160, 36], 'flower', ['spring', 'summer'], 5, 0, 1, 12, 26],
  ['tomato', 'Tomate', 'Tomatensaat', [206, 150, 110], [220, 60, 48], 'fruit', ['summer'], 8, 3, 1, 35, 30],
  ['corn', 'Mais', 'Maissaat', [222, 196, 96], [244, 206, 72], 'vegetable', ['summer'], 7, 0, 1, 20, 44],
  ['wheat', 'Weizen', 'Weizensaat', [206, 182, 120], [222, 190, 110], 'grain', ['summer'], 4, 0, 2, 5, 6],
  ['sunflower', 'Sonnenblume', 'Sonnenblumenkerne', [120, 112, 96], [250, 204, 48], 'flower', ['summer'], 6, 0, 1, 15, 34],
  ['pumpkin', 'Kürbis', 'Kürbissaat', [226, 206, 150], [230, 128, 40], 'vegetable', ['autumn'], 8, 0, 1, 40, 95],
  ['beet', 'Rübe', 'Rübensaat', [170, 110, 120], [150, 40, 76], 'vegetable', ['autumn'], 5, 0, 1, 10, 22],
  ['leek', 'Lauch', 'Lauchsaat', [150, 160, 120], [150, 196, 120], 'vegetable', ['autumn'], 6, 0, 1, 15, 32],
  ['cabbage', 'Kohl', 'Kohlsaat', [140, 160, 130], [130, 176, 110], 'vegetable', ['autumn'], 7, 0, 1, 20, 44],
  ['lambs_lettuce', 'Feldsalat', 'Feldsalatsaat', [130, 160, 110], [70, 140, 70], 'vegetable', ['winter'], 4, 0, 1, 12, 25],
  ['kale', 'Grünkohl', 'Grünkohlsaat', [110, 140, 110], [56, 110, 76], 'vegetable', ['winter'], 6, 0, 1, 18, 38],
  ['mint', 'Minze', 'Minzsaat', [130, 170, 140], [90, 190, 130], 'herb', ['spring', 'summer', 'autumn'], 5, 2, 1, 20, 10],
];

// 7F · neue Pflanzen, gleiche Spalten, dazu Zusatzfelder (tree, plant, glimmer). Nur anhängen.
const ALL_YEAR = ['spring', 'summer', 'autumn', 'winter'];
const GROWING = ['spring', 'summer', 'autumn'];
const MORE_ROWS = [
  // Frühling
  ['radish', 'Radieschen', 'Radieschensaat', [204, 120, 130], [214, 52, 76], 'vegetable', ['spring'], 3, 0, 1, 6, 14],
  ['pea', 'Erbse', 'Erbsensaat', [196, 206, 130], [126, 190, 84], 'vegetable', ['spring'], 6, 2, 2, 20, 8],
  ['tulip', 'Tulpe', 'Tulpenzwiebel', [176, 136, 96], [232, 60, 92], 'flower', ['spring'], 5, 0, 1, 14, 30],
  ['chamomile', 'Kamille', 'Kamillensaat', [222, 214, 170], [250, 244, 214], 'herb', ['spring', 'summer'], 4, 2, 1, 15, 9],
  ['rhubarb', 'Rhabarber', 'Rhabarbersaat', [180, 120, 120], [206, 70, 86], 'vegetable', ['spring'], 7, 3, 1, 25, 20],
  // Sommer
  ['cucumber', 'Gurke', 'Gurkensaat', [220, 214, 170], [84, 150, 70], 'vegetable', ['summer'], 6, 2, 1, 25, 14],
  ['pepper', 'Paprika', 'Paprikasaat', [226, 200, 150], [226, 48, 36], 'vegetable', ['summer'], 7, 3, 1, 30, 26],
  ['blueberry', 'Heidelbeere', 'Heidelbeersaat', [120, 120, 170], [70, 82, 170], 'fruit', ['summer'], 7, 3, 2, 35, 12],
  ['melon', 'Melone', 'Melonensaat', [226, 214, 160], [120, 176, 92], 'fruit', ['summer'], 8, 0, 1, 40, 100],
  ['lavender', 'Lavendel', 'Lavendelsaat', [150, 130, 170], [150, 112, 214], 'flower', ['summer'], 6, 0, 1, 18, 34],
  // Herbst
  ['onion', 'Zwiebel', 'Steckzwiebel', [210, 176, 120], [214, 160, 84], 'vegetable', ['autumn'], 5, 0, 1, 10, 22],
  ['parsnip', 'Pastinake', 'Pastinakensaat', [214, 204, 170], [236, 224, 180], 'vegetable', ['autumn'], 6, 0, 1, 14, 30],
  ['aster', 'Aster', 'Astersaat', [170, 150, 190], [170, 96, 210], 'flower', ['autumn'], 5, 0, 1, 14, 30],
  ['sage', 'Salbei', 'Salbeisaat', [160, 170, 150], [150, 176, 150], 'herb', ['summer', 'autumn'], 5, 2, 1, 18, 9],
  // Winter
  ['spinach', 'Spinat', 'Spinatsaat', [130, 150, 110], [48, 120, 56], 'vegetable', ['winter'], 4, 0, 1, 10, 22],
  ['brussels', 'Rosenkohl', 'Rosenkohlsaat', [140, 160, 120], [110, 160, 80], 'vegetable', ['winter'], 7, 0, 2, 22, 26],
  ['snowdrop', 'Schneeglöckchen', 'Schneeglöckchenzwiebel', [190, 180, 150], [244, 248, 252], 'flower', ['winter'], 4, 0, 1, 12, 26],
  ['thyme', 'Thymian', 'Thymiansaat', [150, 140, 130], [176, 120, 160], 'herb', ['autumn', 'winter'], 5, 2, 1, 18, 9],
  // Obstbäume: Setzling als Saat, days bis ausgewachsen, dann jedes Jahr in der Erntezeit
  ['cherry', 'Kirschen', 'Kirschsetzling', [150, 110, 80], [196, 28, 48], 'fruit', ['summer'], 18, 4, 3, 160, 16, { tree: true, plant: GROWING }],
  ['pear', 'Birne', 'Birnensetzling', [150, 120, 84], [214, 200, 92], 'fruit', ['summer'], 22, 5, 2, 200, 28, { tree: true, plant: GROWING }],
  ['apple', 'Apfel', 'Apfelsetzling', [156, 116, 82], [212, 56, 44], 'fruit', ['autumn'], 20, 4, 3, 180, 18, { tree: true, plant: GROWING }],
  // Glimmerpflanzen der Geschichte: erst nach dem Finale
  ['glimmerberry', 'Glimmerbeere', 'Glimmerbeersaat', [236, 210, 140], [255, 200, 96], 'fruit', ALL_YEAR, 6, 3, 1, 60, 45, { glimmer: true }],
  ['starlily', 'Sternlilie', 'Sternlilienzwiebel', [190, 200, 236], [150, 214, 255], 'flower', GROWING, 5, 0, 1, 50, 110, { glimmer: true }],
  ['moonherb', 'Mondkraut', 'Mondkrautsaat', [200, 206, 226], [190, 196, 250], 'herb', ['autumn', 'winter', 'spring'], 4, 2, 1, 45, 22, { glimmer: true }],
];

/** Namen der Bäume für Anzeige und Hinweise (die Ernte trägt den Namen der Frucht). */
const TREE_NAMES = freeze({ cherry: 'Kirschbaum', pear: 'Birnbaum', apple: 'Apfelbaum' });

const cropRow = ([n, name, , , , kind, seasons, days, regrow, count, , , extra = {}]) => freeze({
  id: `crop.${n}`, name: TREE_NAMES[n] ?? name, seed: `item.seed.${n}`, produce: `item.crop.${n}`, kind, seasons: freeze([...seasons]), days,
  ...(regrow ? { regrow } : {}), yield: count,
  ...(extra.tree ? { tree: true, plant: freeze([...extra.plant]) } : {}),
  ...(extra.glimmer ? { glimmer: true } : {}),
});

export const CROPS = freeze([...CROP_ROWS, ...MORE_ROWS].map(cropRow));

const CROP_BY_ID = new Map(CROPS.map((c) => [c.id, c]));
const CROP_BY_SEED = new Map(CROPS.map((c) => [c.seed, c]));

export const cropOfSeed = (itemId) => (typeof itemId === 'string' && CROP_BY_SEED.get(itemId)) || null;
export const cropById = (id) => (typeof id === 'string' && CROP_BY_ID.get(id)) || null;
/** Jahreszeiten, in denen sich die Pflanze säen oder setzen lässt. */
export const sowSeasons = (crop) => crop?.plant ?? crop?.seasons ?? [];
const seasonOn = (day) => SEASON_ORDER[Math.floor(((day - 1) % YEAR_LENGTH) / SEASON_LENGTH)];
/** Wird eine am Spieltag day gesäte Pflanze bei täglichem Gießen noch reif? (Glimmersaat braucht dazu das Finale, finaleDone.) */
export function ripensFrom(crop, day) {
  if (!crop || !Number.isSafeInteger(day) || day < 1) return false;
  if (crop.tree) return sowSeasons(crop).includes(seasonOn(day));
  for (let d = day; d <= day + crop.days; d++) if (!crop.seasons.includes(seasonOn(d))) return false;
  return true;
}

export const STAGES = 4;

/** Wachstumsstufe 0…3 nach days Wachstumstagen: 3 ab crop.days (reif), davor 0 bis 2 in gleichen Dritteln.
 *  Bäume: 0 Setzling, 1 Jungbaum ab der Hälfte, 2 ausgewachsen ab crop.days (Früchte zeigt die Ansicht nach ripe). */
export function stageOf(crop, days) {
  const def = typeof crop === 'string' ? cropById(crop) : crop;
  if (!def || !(def.days > 0)) return 0;
  const d = Number.isFinite(days) && days > 0 ? Math.floor(days) : 0;
  if (def.tree) return d >= def.days ? 2 : d * 2 >= def.days ? 1 : 0;
  if (d >= def.days) return STAGES - 1;
  return Math.min(STAGES - 2, Math.floor((d * (STAGES - 1)) / def.days));
}

export function needsWater(crop) {
  const def = cropById(crop?.id);
  return !!def && !crop.ripe && !crop.dead && !(def.tree && (crop.days ?? 0) >= def.days);
}

export const SEED_SOURCES = freeze({
  'block.seeds': freeze({ itemId: 'item.seed.carrot', each: 3 }),
});

// ---------------------------------------------------------------------------
// Tiere, Bienen, Futter
// ---------------------------------------------------------------------------
export const FEED = 'item.feed';
export const HONEY = 'item.honey';
export const TROUGH_MAX = 20;
export const FEED_STEP = 5;         // so viel legt einmal „Füttern“ höchstens in den Trog (H18)
export const TROUGH_ANIMALS = 4;
export const HIVE_EVERY = 4;
export const HIVE_FLOWERS = 3;
export const HIVES_PER_FLOWER = 3;  // so viele Stöcke versorgt eine Blume an einem Morgen höchstens (H9)
export const HIVE_RADIUS = 5;
export const MOOD_MAX = 5;
export const MOOD_START = 3;

// [Art, Name, Produkt, alle … Tage, frisst je Tag, Radius, Preis buy, Farbe]
const ANIMAL_ROWS = [
  ['chicken', 'Huhn', 'item.egg', 1, 1, 3, 150, [240, 236, 226]],
  ['goat', 'Ziege', 'item.milk.goat', 2, 1, 4, 300, [206, 190, 166]],
  ['cow', 'Kuh', 'item.milk.cow', 1, 2, 4, 600, [120, 92, 72]],
  ['sheep', 'Schaf', 'item.wool', 4, 1, 4, 400, [236, 232, 220]],
];

export const ANIMALS = freeze(ANIMAL_ROWS.map(([n, name, product, every, eats, roam]) => freeze({
  id: `animal.${n}`, name, item: `item.animal.${n}`, product, every, eats, roam,
})));

const ANIMAL_BY_ID = new Map(ANIMALS.map((a) => [a.id, a]));
const ANIMAL_BY_ITEM = new Map(ANIMALS.map((a) => [a.item, a]));
export const animalById = (id) => (typeof id === 'string' && ANIMAL_BY_ID.get(id)) || null;
export const animalOfItem = (itemId) => (typeof itemId === 'string' && ANIMAL_BY_ITEM.get(itemId)) || null;
export function freeStalls(records, troughs) {
  const homes = Object.values(records?.animal ?? {}).map((a) => (Array.isArray(a?.home) ? a.home.join(',') : ''));
  return troughs.reduce((sum, pos) => sum + Math.max(0, TROUGH_ANIMALS - homes.filter((home) => home === pos.join(',')).length), 0);
}

// ---------------------------------------------------------------------------
// Gegenstände (11.1). Reihenfolge ist dauerhaft: Saat, Ernte, Tierprodukte und Honig, Futter, Tiere. Nur anhängen.
// ---------------------------------------------------------------------------
export const FARM_ITEMS = freeze([
  ...CROP_ROWS.map(([n, , seedName, seedColor, , , , , , , buy]) => item(`item.seed.${n}`, seedName, seedColor, 'seed', { buy })),
  ...CROP_ROWS.map(([n, name, , , color, , , , , , , sell]) => item(`item.crop.${n}`, name, color, 'crop', { sell })),
  item('item.egg', 'Ei', [244, 232, 206], 'product', { sell: 10 }),
  item('item.milk.goat', 'Ziegenmilch', [244, 240, 226], 'product', { sell: 28 }),
  item('item.milk.cow', 'Kuhmilch', [250, 250, 244], 'product', { sell: 30 }),
  item('item.wool', 'Wolle', [236, 230, 214], 'product', { sell: 75 }),
  item(HONEY, 'Honig', [236, 170, 40], 'product', { sell: 45 }),
  item(FEED, 'Futter', [196, 170, 96], 'feed', { buy: 5 }),
  ...ANIMAL_ROWS.map(([n, name, , , , , buy, color]) => item(`item.animal.${n}`, name, color, 'animal', { buy })),
  // 7F · neue Saat und neue Ernte (der Dünger steht als Ware in content/recipes.js · GOODS)
  ...MORE_ROWS.map(([n, , seedName, seedColor, , , , , , , buy]) => item(`item.seed.${n}`, seedName, seedColor, 'seed', { buy })),
  ...MORE_ROWS.map(([n, name, , , color, , , , , , , sell]) => item(`item.crop.${n}`, name, color, 'crop', { sell })),
]);

// ---------------------------------------------------------------------------
// 7F · Dünger, Finale, Glimmerwesen, Ladenangebote
// ---------------------------------------------------------------------------
export const FERTILIZER = 'item.fertilizer';
export const GLIMMER_FRUIT = 'item.crop.glimmerberry';
/** Dieselbe Antwort, ob die Regel pet.adopt am Tag ablehnt (ui/hud.js) oder der Hinweis es schon vorher sagt (sim/farm.js · farmUseOf). */
export const PETS_AT_NIGHT = 'Erst in der Nacht – ab 21 Uhr zeigen sich die Glimmerwesen.';

/** Das Finale ist beendet, sobald story.finale.done den Abspann enthält (technik.md 15.2). */
export const finaleDone = (records) => Array.isArray(records?.story?.finale?.done) && records.story.finale.done.includes('abspann');

// [Art, Name, angelockt von, fliegt, Mitbringsel ('seed' = Saat der Jahreszeit)]
const PET_ROWS = [
  ['fox', 'Funkelfuchs', 'crop.glimmerberry', false, [['seed', 2], ['item.egg', 1], ['block.ore_copper', 1], [FERTILIZER, 1], ['item.seed.glimmerberry', 1]]],
  ['moth', 'Lichtfalter', 'crop.starlily', true, [['seed', 2], [HONEY, 1], [FERTILIZER, 1], ['item.seed.starlily', 1]]],
  ['hedgehog', 'Moosigel', 'crop.moonherb', false, [[FERTILIZER, 2], ['seed', 3], [FEED, 3], ['item.seed.moonherb', 1]]],
];
export const PETS = freeze(PET_ROWS.map(([n, name, plant, fly, gifts]) => freeze({
  id: `pet.${n}`, name, plant, fly, gifts: freeze(gifts.map((g) => freeze([...g]))),
})));
const PET_BY_ID = new Map(PETS.map((p) => [p.id, p]));
const PET_BY_CROP = new Map(PETS.map((p) => [p.plant, p]));
export const petById = (id) => (typeof id === 'string' && PET_BY_ID.get(id)) || null;
export const petOfCrop = (cropId) => (typeof cropId === 'string' && PET_BY_CROP.get(cropId)) || null;
export const PET_MOOD_START = 3;
export const PET_MOOD_MIN = 1;

/** Ladenangebot heute sichtbar? offer.seasons: nur in diesen Jahreszeiten, offer.finale: erst nach dem Finale. */
export function offerOpen(offer, records, day) {
  if (offer?.finale && !finaleDone(records)) return false;
  if (Array.isArray(offer?.seasons)) {
    const n = Number.isSafeInteger(day) && day >= 1 ? day - 1 : 0;
    const season = SEASON_ORDER[Math.floor((n % YEAR_LENGTH) / SEASON_LENGTH)];
    if (!offer.seasons.includes(season)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Mischfunktion (32 Bit, ganzzahlig)
// ---------------------------------------------------------------------------
function mix(h, v) {
  h = Math.imul(h ^ (v | 0), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}

/** Ganzzahlige Bestandteile eines Startwerts: Zahlen in zwei 32-Bit-Hälften, Texte Zeichen für Zeichen. */
function seedParts(seed) {
  if (typeof seed === 'string') {
    let h = 0x2545f491;
    for (let i = 0; i < seed.length; i++) h = mix(h, seed.charCodeAt(i));
    return [h, seed.length];
  }
  const n = Number.isFinite(seed) ? Math.trunc(seed) : 0;
  return [n | 0, Math.floor(n / 4294967296) | 0];
}

/** Gemischter Wert ≥ 0 aus beliebig vielen ganzen Zahlen. */
function hash(...values) {
  let h = 0x9e3779b9 | 0;
  for (const v of values) h = mix(h, v);
  return h >>> 0;
}

const textHash = (s) => {
  let h = 0x6a09e667 | 0;
  const t = String(s);
  for (let i = 0; i < t.length; i++) h = mix(h, t.charCodeAt(i));
  return h >>> 0;
};

// ---------------------------------------------------------------------------
// Wetter
// ---------------------------------------------------------------------------
export const WEATHER = freeze(['sun', 'rain', 'storm', 'snow', 'fog']);
const SEASON_ORDER = ['spring', 'summer', 'autumn', 'winter'];
const SEASON_LENGTH = 14;
const YEAR_LENGTH = SEASON_ORDER.length * SEASON_LENGTH;

/** Gewichte je Jahreszeit in Hundertsteln (Summe 100), für Tage ohne festen Regentag. */
export const WEATHER_ODDS = freeze({
  spring: freeze({ sun: 50, rain: 22, storm: 5, fog: 23 }),
  summer: freeze({ sun: 62, rain: 14, storm: 10, fog: 14 }),
  autumn: freeze({ sun: 40, rain: 24, storm: 8, fog: 28 }),
  winter: freeze({ sun: 45, snow: 35, fog: 20 }),
});

export const wetsFields = (weather) => weather === 'rain' || weather === 'storm';

/** Wetter eines Spieltags, nur aus seed und day. */
export function weatherOf(seed, day) {
  if (!Number.isSafeInteger(day) || day < 1) throw new RangeError(`weatherOf: ungültiger Tag ${day}`);
  if (day === 1) return 'sun';
  const n = day - 1;
  const year = Math.floor(n / YEAR_LENGTH) + 1;
  const seasonIndex = Math.floor((n % YEAR_LENGTH) / SEASON_LENGTH);
  const dayOfSeason = (n % SEASON_LENGTH) + 1;
  const season = SEASON_ORDER[seasonIndex];
  const [lo, hi] = seedParts(seed);
  if (season !== 'winter') {
    // zwei feste Regentage auf den Tagen 2…14 der Jahreszeit (Tag 1 bleibt frei, so ist der erste Tag der Welt sonnig)
    const h = hash(lo, hi, year, seasonIndex, 0x52);
    const first = 2 + (h % (SEASON_LENGTH - 1));
    const second = 2 + ((first - 2 + 1 + ((h >>> 8) % (SEASON_LENGTH - 2))) % (SEASON_LENGTH - 1));
    if (dayOfSeason === first || dayOfSeason === second) return 'rain';
  }
  let roll = hash(lo, hi, day, 0x57) % 100;
  const odds = WEATHER_ODDS[season];
  for (const kind of WEATHER) {
    const w = odds[kind] ?? 0;
    if (roll < w) return kind;
    roll -= w;
  }
  return 'sun';
}

// ---------------------------------------------------------------------------
// Tiere im Bild
// ---------------------------------------------------------------------------
export const POSE_SEGMENT = 400;     // Schritte je Abschnitt (20 s bei 20 Schritten je Sekunde)
export const POSE_STEP = 20;         // Schritte je Block

const QUARTER = Math.PI / 4;
/** yaw in Laufrichtung (sx, sz) ∈ {−1, 0, 1}²: Vorwärts ist [−sin(yaw), 0, −cos(yaw)] (8.1). */
const YAW = { '0,-1': 0, '-1,-1': 1, '-1,0': 2, '-1,1': 3, '0,1': 4, '1,1': -3, '1,0': -2, '1,-1': -1 };
const yawOf = (sx, sz) => YAW[`${sx},${sz}`] * QUARTER;

/** Wegpunkt k eines Tiers als ganzzahliger Versatz zu home, nie auf home selbst. */
function waypoint(idHash, k, roam) {
  if (!(roam > 0)) return [0, 0];
  const span = 2 * roam + 1;
  const h = hash(idHash, k, 0x77);
  const x = (h % span) - roam, z = ((h >>> 12) % span) - roam;
  return x === 0 && z === 0 ? [roam, 0] : [x, z];
}

/** Ort und Blickrichtung eines Tiers zur Uhr tick. */
export function animalPose(animal, tick) {
  const home = Array.isArray(animal?.home) ? animal.home : [0, 0, 0];
  const roam = animalById(animal?.kind)?.roam ?? 3;
  const idHash = textHash(animal?.id ?? '');
  const t0 = (Number.isFinite(tick) && tick > 0 ? tick : 0) + (idHash % POSE_SEGMENT);
  const k = Math.floor(t0 / POSE_SEGMENT);
  const t = t0 - k * POSE_SEGMENT;
  const [x0, z0] = waypoint(idHash, k, roam);
  const [x1, z1] = waypoint(idHash, k + 1, roam);
  const dx = x1 - x0, dz = z1 - z0;
  const sx = Math.sign(dx), sz = Math.sign(dz);
  const diag = Math.min(Math.abs(dx), Math.abs(dz));
  const total = Math.max(Math.abs(dx), Math.abs(dz));
  const [lx, lz] = Math.abs(dx) > Math.abs(dz) ? [sx, 0] : [0, sz];     // zweiter, gerader Teil
  const s = Math.min(total, t / POSE_STEP);
  let x, z, yaw;
  if (total === 0) {
    [x, z, yaw] = [x0, z0, (hash(idHash, k, 0x79) % 8 - 3) * QUARTER];
  } else if (s <= diag && diag > 0) {                                 // yaw folgt dem gerade gelaufenen Teil
    [x, z, yaw] = [x0 + s * sx, z0 + s * sz, yawOf(sx, sz)];
  } else {
    const r = s - diag;
    [x, z] = [x0 + diag * sx + r * lx, z0 + diag * sz + r * lz];
    yaw = diag === total ? yawOf(sx, sz) : yawOf(lx, lz);
  }
  return { pos: [home[0] + 0.5 + x, home[1], home[2] + 0.5 + z], yaw };
}

// ---------------------------------------------------------------------------
// 7F · Glimmerwesen im Bild und Mitbringsel
// ---------------------------------------------------------------------------
const PET_SIDE = 0.85;      // rechts neben der Figur
const PET_BACK = 0.45;      // etwas dahinter
const PET_FLY = 1.15;       // Flughöhe über dem Fußpunkt (fliegende Arten)
const TICK_SECONDS = 1 / 20;

/** Haltung des Wesens neben seiner Figur: rechts hinten, wandert ein wenig, fliegende Arten schweben. Nur Darstellung. */
export function petPose(owner, tick, kind) {
  const p = Array.isArray(owner?.pos) && owner.pos.length === 3 && owner.pos.every(Number.isFinite) ? owner.pos : [0, 0, 0];
  const yaw = Number.isFinite(owner?.yaw) ? owner.yaw : 0;
  const t = (Number.isFinite(tick) && tick > 0 ? tick : 0) * TICK_SECONDS;
  const k = (textHash(kind ?? '') % 1000) / 1000;
  const fly = !!petById(kind)?.fly;
  const side = PET_SIDE + 0.18 * Math.sin(t * 0.37 + k * 6.3);
  const back = PET_BACK + 0.22 * Math.sin(t * 0.23 + k * 4.1);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  // rechts = [cos yaw, 0, −sin yaw], hinten = [sin yaw, 0, cos yaw] (vorn ist [−sin yaw, 0, −cos yaw], 8.1)
  const x = p[0] + side * c + back * s;
  const z = p[2] - side * s + back * c;
  const y = p[1] + (fly ? PET_FLY + 0.12 * Math.sin(t * 2.1 + k * 3) : 0);
  return { pos: [x, y, z], yaw: yaw + 0.35 * Math.sin(t * 0.31 + k * 5) };
}

/** Ein wildes Glimmerwesen schwebt nachts über seiner reifen Glimmerpflanze und dreht sich langsam. Nur Darstellung. */
export function wildPose(fieldPos, tick, kind) {
  const f = Array.isArray(fieldPos) ? fieldPos : [0, 0, 0];
  const t = (Number.isFinite(tick) && tick > 0 ? tick : 0) * TICK_SECONDS;
  const k = (textHash(`${kind}|${f.join(',')}`) % 1000) / 1000;
  const fly = !!petById(kind)?.fly;
  const a = t * 0.6 + k * 6.3;
  return {
    pos: [f[0] + 0.5 + 0.35 * Math.cos(a), f[1] + 1 + (fly ? 0.9 + 0.15 * Math.sin(t * 1.9) : 0.05), f[2] + 0.5 + 0.35 * Math.sin(a)],
    yaw: -a,
  };
}

/** Mitbringsel am Morgen von day: aus Startwert, Tag und Figur, häufiger bei guter Laune. → { itemId, count } oder null */
export function petGift(seed, day, actorId, pet) {
  const def = petById(pet?.kind);
  if (!def || !Number.isSafeInteger(day) || day < 1) return null;
  const mood = Number.isFinite(pet.mood) ? pet.mood : PET_MOOD_START;
  const [lo, hi] = seedParts(seed);
  const h = hash(lo, hi, day, textHash(actorId ?? ''), 0x91);
  const chance = mood >= 4 ? 2 : mood >= 2 ? 1 : 0;         // von 4
  if (h % 4 >= chance) return null;
  const [what, count] = def.gifts[(h >>> 8) % def.gifts.length];
  if (what !== 'seed') return { itemId: what, count };
  const season = SEASON_ORDER[Math.floor(((day - 1) % YEAR_LENGTH) / SEASON_LENGTH)];
  const seeds = CROPS.filter((c) => !c.tree && !c.glimmer && c.seasons.includes(season));
  return { itemId: seeds[(h >>> 16) % seeds.length].seed, count };
}
