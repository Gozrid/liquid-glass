// blocks.js — Glimmertal: stabile Blockkennungen und Materialeigenschaften (Paket W, technik.md 8.2)
//
// Rein: keine Importe, nur Daten. Läuft im Browser, im Worker und in Node.
//
//   BLOCKS                         Definitionen in Laufzeitreihenfolge. Nur anhängen: der Index ist Teil von Weltdaten und Mesh-Aufträgen.
//   createBlocks(defs = BLOCKS)    → { list: [BlockDef…], index: { [id]: n } }   reine Daten, an den Worker übertragbar
//
// BlockDef = { id, name, solid, transparent, lightThrough, breakable, light: 0–15, color: [r,g,b] 0–255 oder null, style? }
// solid kollidiert · transparent lässt Nachbarflächen sichtbar · lightThrough lässt Licht durch · light ist das eigene
// Leuchten (0 = keins, technik.md 9.3). Fehlt light in einer Definition, gilt 0. style ist wahlfrei: der Stilname für die
// Kachel in render/atlas.js (technik.md 10.1). Fehlt er, wählt die Darstellung nach der Kennung.
// Luft hat immer den Index 0 und wird nie gezeichnet.

export const CHEST_BLOCK = 'block.chest';

export const BLOCKS = Object.freeze([
  { id: 'block.air', name: 'Luft', solid: false, transparent: true, lightThrough: true, breakable: false, light: 0, color: null },
  { id: 'block.grass', name: 'Gras', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [96, 168, 82] },
  { id: 'block.stone', name: 'Stein', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [132, 136, 142] },
  { id: 'block.plank', name: 'Holzplanke', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [186, 140, 86] },
  { id: 'block.lantern', name: 'Laterne', solid: true, transparent: false, lightThrough: false, breakable: true, light: 14, color: [255, 206, 112] },
  // Hofprobe 1K (technik.md 10.1): nicht abbaubar, damit Beet und Bündel nie als Block im Inventar landen
  { id: 'block.soil', name: 'Ackerboden', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [112, 78, 52], style: 'soil' },
  { id: 'block.soil_sown', name: 'Besätes Beet', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [96, 70, 48], style: 'sown' },
  { id: 'block.seeds', name: 'Saatgutbündel', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [196, 168, 110], style: 'seeds' },
  // Phase 2 · Hof (technik.md 11.1): Index 8 bis 33. Wasser ist die dauerhafte Quelle, Auslauf und Fall rechnet sim/water.js.
  { id: 'block.water', name: 'Wasser', solid: false, transparent: true, lightThrough: true, breakable: false, light: 0, color: [72, 132, 200], style: 'water' },
  { id: 'block.dirt', name: 'Erde', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [134, 96, 67], style: 'dirt' },
  { id: 'block.sand', name: 'Sand', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [222, 206, 160], style: 'sand' },
  { id: 'block.gravel', name: 'Kies', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [150, 146, 140], style: 'gravel' },
  { id: 'block.log', name: 'Stamm', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [112, 84, 54], style: 'log' },
  { id: 'block.cobble', name: 'Bruchstein', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [118, 118, 122], style: 'cobble' },
  { id: 'block.brick', name: 'Ziegel', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [170, 92, 74], style: 'brick' },
  { id: 'block.roof', name: 'Dachziegel', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [156, 70, 58], style: 'roof' },
  { id: 'block.thatch', name: 'Stroh', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [206, 180, 104], style: 'thatch' },
  { id: 'block.hay', name: 'Heuballen', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [214, 190, 96], style: 'hay' },
  { id: 'block.leaves', name: 'Laub', solid: true, transparent: true, lightThrough: true, breakable: true, light: 0, color: [70, 138, 66], style: 'leaves' },
  { id: 'block.glass', name: 'Glas', solid: true, transparent: true, lightThrough: true, breakable: true, light: 0, color: [190, 222, 232], style: 'glass' },
  { id: 'block.fence', name: 'Zaun', solid: true, transparent: true, lightThrough: true, breakable: true, light: 0, color: [164, 124, 78], style: 'fence' },
  { id: 'block.ore_copper', name: 'Kupfererz', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [176, 122, 90], style: 'ore_copper' },
  { id: 'block.ore_iron', name: 'Eisenerz', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [150, 132, 124], style: 'ore_iron' },
  { id: 'block.bed', name: 'Bett', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [196, 92, 100], style: 'bed' },
  { id: 'block.crate', name: 'Versandkiste', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [176, 136, 84], style: 'crate' },
  { id: 'block.trough', name: 'Futtertrog', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [140, 108, 72], style: 'trough' },
  { id: 'block.hive', name: 'Bienenstock', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [224, 184, 84], style: 'hive' },
  { id: 'block.table', name: 'Tisch', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [172, 128, 80], style: 'table' },
  { id: 'block.workbench', name: 'Werkbank', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [160, 118, 72], style: 'workbench' },
  { id: 'block.oven', name: 'Ofen', solid: true, transparent: false, lightThrough: false, breakable: true, light: 6, color: [142, 110, 100], style: 'oven' },
  { id: 'block.stove', name: 'Kochherd', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [96, 100, 108], style: 'stove' },
  { id: 'block.forge', name: 'Schmiede', solid: true, transparent: false, lightThrough: false, breakable: true, light: 8, color: [84, 80, 84], style: 'forge' },
  { id: 'block.loom', name: 'Webstuhl', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [190, 160, 120], style: 'loom' },
  { id: 'block.barrel', name: 'Fass', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [138, 96, 60], style: 'barrel' },
  { id: CHEST_BLOCK, name: 'Gemeinschaftstruhe', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [145, 105, 66], style: 'chest' },
  { id: 'block.ore_glimmer', name: 'Glimmererz', solid: true, transparent: false, lightThrough: false, breakable: true, light: 5, color: [116, 178, 169], style: 'ore_glimmer' },
  { id: 'block.lichtsaat', name: 'Lichtsaat', solid: true, transparent: false, lightThrough: false, breakable: false, light: 14, color: [187, 230, 150], style: 'lichtsaat' },
  // Phase 6 · Himmelsinseln (technik.md 15.2): Inseln, Ballon, Sturmwand und die Krone des Leuchtbaums
  { id: 'block.cloud', name: 'Wolke', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [236, 241, 248], style: 'cloud' },
  { id: 'block.skystone', name: 'Himmelsstein', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [150, 168, 204], style: 'skystone' },
  { id: 'block.storm', name: 'Sturmwolke', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [74, 80, 104], style: 'storm' },
  { id: 'block.basket', name: 'Ballonkorb', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [184, 132, 66], style: 'basket' },
  { id: 'block.envelope', name: 'Ballonhülle', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [204, 70, 62], style: 'envelope' },
  { id: 'block.crown_dim', name: 'Schlafendes Kronenlaub', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [78, 74, 118], style: 'crown_dim' },
  { id: 'block.crown_glow', name: 'Leuchtlaub', solid: true, transparent: false, lightThrough: false, breakable: false, light: 13, color: [255, 214, 120], style: 'crown_glow' },
  // 7W · Wildnis (technik.md 16.1): Ruinen der Former und Wiesenpflanzen aus Generator 2. Kiste und Inschrift sind nicht
  // abbaubar (die Beute hängt an der Stelle). Pflanzen sind begehbar, durchsichtig und lassen Licht durch.
  { id: 'block.former_stone', name: 'Formerstein', solid: true, transparent: false, lightThrough: false, breakable: true, light: 0, color: [150, 158, 170], style: 'former_stone' },
  { id: 'block.former_cache', name: 'Schatzkiste der Former', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [112, 122, 134], style: 'former_cache' },
  { id: 'block.former_cache_open', name: 'Geöffnete Schatzkiste', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [104, 112, 122], style: 'former_cache_open' },
  { id: 'block.inscription', name: 'Inschriftstein', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [176, 168, 146], style: 'inscription' },
  { id: 'block.wild_poppy', name: 'Mohn', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [222, 60, 48], style: 'wild_poppy' },
  { id: 'block.wild_bluebell', name: 'Glockenblume', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [112, 118, 226], style: 'wild_bluebell' },
  { id: 'block.wild_daisy', name: 'Margerite', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [246, 242, 228], style: 'wild_daisy' },
  { id: 'block.wild_thyme', name: 'Thymian', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [176, 118, 196], style: 'wild_thyme' },
  { id: 'block.wild_sorrel', name: 'Sauerampfer', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [168, 74, 52], style: 'wild_sorrel' },
  { id: 'block.wild_fern', name: 'Farn', solid: false, transparent: true, lightThrough: true, breakable: true, light: 0, color: [76, 146, 72], style: 'wild_fern' },
  // 7B · Baustoffe und Möbel (technik.md 16.7): decor(id, name, color, group, form, light), Stil = Kennung ohne 'block.'.
  // Farben: je Familie der Grundstoff, dann die neun Farbstoffe in der Reihenfolge von DYES.
  decor('block.wool', 'Weiße Wolle', [238, 232, 218], 'color'),
  decor('block.wool_yellow', 'Gelbe Wolle', [236, 196, 70], 'color'),
  decor('block.wool_orange', 'Orange Wolle', [228, 130, 52], 'color'),
  decor('block.wool_red', 'Rote Wolle', [196, 62, 56], 'color'),
  decor('block.wool_pink', 'Rosa Wolle', [234, 146, 168], 'color'),
  decor('block.wool_purple', 'Violette Wolle', [128, 82, 154], 'color'),
  decor('block.wool_blue', 'Blaue Wolle', [64, 104, 180], 'color'),
  decor('block.wool_mint', 'Minzgrüne Wolle', [92, 186, 168], 'color'),
  decor('block.wool_green', 'Grüne Wolle', [86, 146, 66], 'color'),
  decor('block.wool_brown', 'Braune Wolle', [124, 84, 56], 'color'),
  decor('block.plaster', 'Kalkputz', [226, 220, 204], 'color'),
  decor('block.plaster_yellow', 'Gelber Putz', [234, 218, 126], 'color'),
  decor('block.plaster_orange', 'Oranger Putz', [236, 164, 106], 'color'),
  decor('block.plaster_red', 'Roter Putz', [196, 98, 82], 'color'),
  decor('block.plaster_pink', 'Rosa Putz', [238, 172, 198], 'color'),
  decor('block.plaster_purple', 'Violetter Putz', [178, 156, 192], 'color'),
  decor('block.plaster_blue', 'Blauer Putz', [150, 176, 210], 'color'),
  decor('block.plaster_mint', 'Minzgrüner Putz', [150, 208, 206], 'color'),
  decor('block.plaster_green', 'Grüner Putz', [178, 200, 112], 'color'),
  decor('block.plaster_brown', 'Brauner Putz', [182, 150, 114], 'color'),
  decor('block.shingle', 'Holzschindeln', [152, 142, 126], 'color'),
  decor('block.shingle_yellow', 'Gelbe Schindeln', [198, 160, 58], 'color'),
  decor('block.shingle_orange', 'Orange Schindeln', [192, 104, 46], 'color'),
  decor('block.shingle_red', 'Rote Schindeln', [148, 52, 46], 'color'),
  decor('block.shingle_pink', 'Rosa Schindeln', [216, 130, 156], 'color'),
  decor('block.shingle_purple', 'Violette Schindeln', [100, 66, 126], 'color'),
  decor('block.shingle_blue', 'Blaue Schindeln', [54, 82, 138], 'color'),
  decor('block.shingle_mint', 'Minzgrüne Schindeln', [72, 164, 162], 'color'),
  decor('block.shingle_green', 'Grüne Schindeln', [82, 116, 46], 'color'),
  decor('block.shingle_brown', 'Braune Schindeln', [96, 60, 40], 'color'),
  // Baustoffe
  decor('block.plank_dark', 'Dunkle Diele', [112, 76, 50], 'build'),
  decor('block.plank_light', 'Helle Diele', [216, 184, 134], 'build'),
  decor('block.parquet', 'Parkett', [184, 132, 80], 'build'),
  decor('block.beam', 'Holzbalken', [66, 46, 32], 'build'),
  decor('block.timber', 'Fachwerk', [228, 220, 200], 'build'),
  decor('block.slate', 'Schieferdach', [80, 90, 108], 'build'),
  decor('block.copper_roof', 'Kupferdach', [84, 158, 136], 'build'),
  decor('block.stone_brick', 'Steinquader', [154, 150, 142], 'build'),
  decor('block.paving', 'Pflaster', [142, 126, 112], 'build'),
  decor('block.flagstone', 'Steinplatten', [170, 162, 148], 'build'),
  decor('block.sandstone', 'Sandstein', [214, 188, 138], 'build'),
  decor('block.tiles', 'Fliesen', [232, 226, 208], 'build'),
  decor('block.casement', 'Sprossenfenster', [190, 222, 232], 'build', 'glass'),
  decor('block.glass_lead', 'Butzenglas', [206, 226, 196], 'build', 'glass'),
  decor('block.stained', 'Buntglas', [204, 150, 140], 'build', 'glass'),
  decor('block.lattice', 'Rankgitter', [176, 132, 84], 'build', 'cut'),
  decor('block.cobble_moss', 'Moosiger Bruchstein', [108, 118, 96], 'build'),
  // Natur
  decor('block.clay', 'Lehm', [158, 118, 86], 'nature'),
  decor('block.moss', 'Moos', [88, 132, 60], 'nature'),
  decor('block.pebbles', 'Kiesel', [176, 170, 160], 'nature'),
  decor('block.mulch', 'Rindenmulch', [84, 52, 36], 'nature'),
  // Möbel (block.table bleibt der Tisch, seine Funktion liefert 7G)
  decor('block.chair', 'Stuhl', [170, 124, 76], 'furniture', 'cut'),
  decor('block.stool', 'Hocker', [184, 140, 90], 'furniture', 'cut'),
  decor('block.settle', 'Sitzbank', [150, 108, 68], 'furniture', 'cut'),
  decor('block.armchair', 'Sessel', [150, 56, 62], 'furniture', 'cut'),
  decor('block.shelf', 'Bücherregal', [128, 90, 58], 'furniture'),
  decor('block.cupboard', 'Schrank', [150, 104, 66], 'furniture'),
  decor('block.dresser', 'Kommode', [168, 118, 74], 'furniture'),
  decor('block.clock', 'Pendeluhr', [116, 74, 46], 'furniture'),
  decor('block.painting', 'Gemälde', [196, 160, 96], 'furniture'),
  decor('block.tapestry', 'Wandteppich', [150, 60, 70], 'furniture'),
  decor('block.mirror', 'Spiegel', [196, 206, 214], 'furniture'),
  decor('block.flowerpot', 'Topfpflanze', [184, 98, 66], 'furniture', 'cut'),
  decor('block.planter', 'Blumenkasten', [140, 100, 64], 'furniture', 'cut'),
  decor('block.tiled_stove', 'Kachelofen', [92, 140, 120], 'furniture', 'solid', 6),
  // Licht: eigene Reichweite über light (world/light.js, technik.md 9.3)
  decor('block.candle', 'Kerze', [246, 232, 200], 'light', 'cut', 8),
  decor('block.lampion', 'Lampion', [222, 84, 58], 'light', 'cut', 10),
  decor('block.torch', 'Fackel', [140, 96, 58], 'light', 'cut', 11),
  decor('block.floor_lamp', 'Stehlampe', [240, 214, 160], 'light', 'cut', 12),
  decor('block.star', 'Sternlaterne', [255, 222, 120], 'light', 'cut', 12),
  decor('block.fireplace', 'Kamin', [120, 116, 112], 'light', 'solid', 13),
  decor('block.chandelier', 'Kronleuchter', [200, 150, 80], 'light', 'cut', 14),
  decor('block.lamp_post', 'Laternenpfahl', [60, 62, 66], 'light', 'cut', 15),
  // Korrektur G17 · Ziel des Fadens an der Krone, steht nur dort (content/places/himmelsinseln.js)
  { id: 'block.crown_heart', name: 'Herz der Krone', solid: true, transparent: false, lightThrough: false, breakable: false, light: 12, color: [240, 176, 64], style: 'crown_heart' },
  // Korrektur G25 · Einzelstücke aus Fabius' Wagen, jedes gibt es einmal (content/recipes.js · SHOPS.fabius, rare)
  decor('block.sky_globe', 'Himmelsglobus', [44, 58, 112], 'furniture', 'cut', 6),
  decor('block.music_box', 'Spieluhr', [122, 62, 58], 'furniture'),
  decor('block.painted_cupboard', 'Bemalter Schrank', [92, 142, 150], 'furniture'),
  decor('block.mosaic_table', 'Mosaiktisch', [150, 108, 72], 'furniture', 'cut'),
  // Korrektur G2 · Former-Räder und Pegelsteine der Rätsel, stehen nur an den Orten der Geschichte (sim/puzzles.js)
  { id: 'block.former_wheel', name: 'Former-Rad', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [168, 160, 138], style: 'former_wheel' },
  { id: 'block.former_dark', name: 'Dunkler Formerstein', solid: true, transparent: false, lightThrough: false, breakable: false, light: 0, color: [92, 96, 104], style: 'former_dark' },
  { id: 'block.former_light', name: 'Leuchtender Formerstein', solid: true, transparent: false, lightThrough: false, breakable: false, light: 10, color: [150, 226, 214], style: 'former_light' },
].map((def) => Object.freeze({ ...def, color: def.color && Object.freeze(def.color) })));

const FLAGS = ['solid', 'transparent', 'lightThrough', 'breakable'];

/**
 * Laufzeitpalette aus Definitionen. Liefert unabhängige, schlichte Kopien (structuredClone-fähig).
 * Wirft bei fehlender Luft an Stelle 0, doppelter Kennung oder unvollständiger Definition.
 */
export function createBlocks(defs = BLOCKS) {
  if (!Array.isArray(defs) || defs[0]?.id !== 'block.air') throw new Error('Blockpalette: Index 0 muss block.air sein');
  const list = [];
  const index = {};
  for (const def of defs) {
    if (typeof def?.id !== 'string' || !def.id) throw new Error('Blockpalette: Definition ohne id');
    if (def.id in index) throw new Error(`Blockpalette: doppelte Kennung ${def.id}`);
    for (const key of FLAGS) if (typeof def[key] !== 'boolean') throw new Error(`Blockpalette: ${def.id}.${key} fehlt`);
    index[def.id] = list.length;
    const out = {
      id: def.id, name: String(def.name ?? def.id),
      solid: def.solid, transparent: def.transparent, lightThrough: def.lightThrough, breakable: def.breakable,
      light: Number.isInteger(def.light) ? Math.max(0, Math.min(15, def.light)) : 0,
      color: def.color ? [def.color[0], def.color[1], def.color[2]] : null,
    };
    if (typeof def.style === 'string' && def.style) out.style = def.style;
    list.push(out);
  }
  return { list, index };
}

// ---------------------------------------------------------------------------
// 7B · Baustoffe und Möbel (technik.md 16.7): Blockform, Farbstoffe, Gruppen der Leiste und die Uhr. Rein, ohne Importe.
//
// decor(id, name, color, group, form = 'solid', light = 0) → BlockDef mit style (Kennung ohne 'block.') und group
//   (nur für die Einträge oben)
//   form 'solid'  fest, undurchsichtig, lässt kein Licht durch (Wände, Schränke, Kamin)
//        'glass'  fest, durchsichtig, lässt Licht durch, Flächen im durchscheinenden Teilnetz (Fenster)
//        'cut'    fest, durchsichtig, lässt Licht durch, Ausschnitt wie der Zaun (render/mesh.js CUT_STYLES): Stuhl, Lampen
// DYES                 [{ id, name, source }…]   Farbstoff = Blume, Ernte oder Erz aus dem Spiel (source ist eine Kennung)
// COLOR_FAMILIES       [{ id, base, station }…]   Grundstoff je Familie; die gefärbte Art heißt `${base}_${dye.id}`
//   Regel: 4 × Grundstoff + 1 × Farbstoff → 4 × gefärbte Art an der Station der Familie (content/recipes.js, 7B-Block).
// dyedBlock(base, dyeId) → Kennung der gefärbten Art oder null
// BLOCK_GROUPS         [{ id, name }…]   'nature' Natur · 'build' Baustoff · 'color' Farbe · 'furniture' Möbel · 'light' Licht
// groupOf(defOrId) → Gruppen-ID. Reihenfolge: def.group (BLOCKS oder übergebene Definition), Zuordnung der Blöcke vor 7B,
//   sonst 'light' bei eigenem Leuchten und 'nature' für alles Übrige (neue Blöcke anderer Pakete ohne group).
// groupIds(ids, blocks?) → [{ id, name, ids }…]   Kennungen nach Gruppe in der Reihenfolge von BLOCK_GROUPS, innerhalb einer
//   Gruppe wie übergeben; leere Gruppen entfallen. blocks (Laufzeitpalette) hilft bei Blöcken, die nicht in BLOCKS stehen.
// CLOCK_BLOCK = 'block.clock' · isClock(blockId) → boolean
// clockReading({ label, hour, day, season, dayOfSeason, year }) → { time, part, day, season, dayOfSeason, year, text }
//   Anzeige der Uhr bei „Benutzen“. Eingaben aus timeOf(tick) und calendarOf(day) (sim/clock.js), damit eine andere
//   Tageslänge (7N) nichts an der Uhr ändert. part: 'Morgen' · 'Vormittag' · 'Mittag' · 'Nachmittag' · 'Abend' · 'Nacht'.
// ---------------------------------------------------------------------------

/** Definition eines 7B-Blocks (Funktionsdeklaration: steht schon beim Aufbau von BLOCKS bereit). */
function decor(id, name, color, group, form = 'solid', light = 0) {
  const see = form === 'glass' || form === 'cut';
  return { id, name, solid: true, transparent: see, lightThrough: see, breakable: true, light, color, style: id.slice(6), group };
}

export const DYES = Object.freeze([
  ['yellow', 'Gelb', 'item.crop.sunflower'],
  ['orange', 'Orange', 'item.crop.marigold'],
  ['red', 'Rot', 'item.crop.tomato'],
  ['pink', 'Rosa', 'item.crop.strawberry'],
  ['purple', 'Violett', 'item.crop.beet'],
  ['blue', 'Blau', 'block.ore_copper'],
  ['mint', 'Minzgrün', 'item.crop.mint'],
  ['green', 'Grün', 'item.crop.kale'],
  ['brown', 'Braun', 'block.dirt'],
].map(([id, name, source]) => Object.freeze({ id, name, source })));

export const COLOR_FAMILIES = Object.freeze([
  ['wool', 'block.wool', 'loom'],
  ['plaster', 'block.plaster', 'workbench'],
  ['shingle', 'block.shingle', 'workbench'],
].map(([id, base, station]) => Object.freeze({ id, base, station })));

export function dyedBlock(base, dyeId) {
  if (!COLOR_FAMILIES.some((f) => f.base === base) || !DYES.some((d) => d.id === dyeId)) return null;
  return `${base}_${dyeId}`;
}

export const BLOCK_GROUPS = Object.freeze([
  ['nature', 'Natur'], ['build', 'Baustoff'], ['color', 'Farbe'], ['furniture', 'Möbel'], ['light', 'Licht'],
].map(([id, name]) => Object.freeze({ id, name })));

const GROUP_IDS = new Set(BLOCK_GROUPS.map((g) => g.id));
/** Blöcke vor 7B, die nicht nach der Grundregel ('nature', Leuchten 'light') einsortiert werden. */
const BASE_GROUP = Object.freeze({
  'block.plank': 'build', 'block.cobble': 'build', 'block.brick': 'build', 'block.roof': 'build', 'block.thatch': 'build',
  'block.hay': 'build', 'block.glass': 'build', 'block.fence': 'build', 'block.basket': 'build', 'block.envelope': 'build',
  'block.lantern': 'light',
  'block.bed': 'furniture', 'block.crate': 'furniture', 'block.trough': 'furniture', 'block.hive': 'furniture',
  'block.table': 'furniture', 'block.workbench': 'furniture', 'block.oven': 'furniture', 'block.stove': 'furniture',
  'block.forge': 'furniture', 'block.loom': 'furniture', 'block.barrel': 'furniture', 'block.chest': 'furniture',
  'block.ore_glimmer': 'nature', 'block.lichtsaat': 'nature', 'block.crown_glow': 'nature', 'block.crown_heart': 'nature', 'block.former_light': 'nature',
});
const DEF_BY_ID = new Map(BLOCKS.map((def) => [def.id, def]));

export function groupOf(defOrId) {
  const id = typeof defOrId === 'string' ? defOrId : defOrId?.id;
  const def = DEF_BY_ID.get(id) || (typeof defOrId === 'object' ? defOrId : null);
  if (GROUP_IDS.has(def?.group)) return def.group;
  if (typeof id === 'string' && Object.hasOwn(BASE_GROUP, id)) return BASE_GROUP[id];
  return def?.light > 0 ? 'light' : 'nature';
}

export function groupIds(ids, blocks = null) {
  const out = BLOCK_GROUPS.map((g) => ({ id: g.id, name: g.name, ids: [] }));
  for (const id of ids || []) {
    const def = DEF_BY_ID.get(id) || blocks?.list?.[blocks?.index?.[id]] || id;
    out.find((g) => g.id === groupOf(def)).ids.push(id);
  }
  return out.filter((g) => g.ids.length);
}

export const CLOCK_BLOCK = 'block.clock';
export const isClock = (blockId) => blockId === CLOCK_BLOCK;

export const SEASON_TEXT = Object.freeze({ spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' });
const dayPart = (hour) => (hour >= 5 && hour < 10 ? 'Morgen' : hour >= 10 && hour < 12 ? 'Vormittag' : hour >= 12 && hour < 14 ? 'Mittag'
  : hour >= 14 && hour < 18 ? 'Nachmittag' : hour >= 18 && hour < 22 ? 'Abend' : 'Nacht');

export function clockReading({ label, hour, day, season, dayOfSeason, year } = {}) {
  const h = Number.isInteger(hour) ? hour : Number.parseInt(String(label || '').slice(0, 2), 10);
  const time = typeof label === 'string' && /^\d\d:\d\d$/.test(label) ? label : '--:--';
  const part = Number.isInteger(h) ? dayPart(h) : '';
  const seasonName = SEASON_TEXT[season] || '';
  const date = seasonName && Number.isInteger(dayOfSeason) ? `${dayOfSeason}. ${seasonName}${Number.isInteger(year) ? `, Jahr ${year}` : ''}` : '';
  const text = [`${time} Uhr${part ? `, ${part}` : ''}`, Number.isInteger(day) ? `Tag ${day}` : '', date].filter(Boolean).join(' · ');
  return { time, part, day: Number.isInteger(day) ? day : null, season: seasonName ? season : null, dayOfSeason: Number.isInteger(dayOfSeason) ? dayOfSeason : null,
    year: Number.isInteger(year) ? year : null, text };
}
