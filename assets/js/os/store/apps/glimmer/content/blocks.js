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
