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
