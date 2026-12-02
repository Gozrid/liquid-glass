// blocks.js — Glimmertal: stabile Blockkennungen und Materialeigenschaften (Paket W, technik.md 8.2)
//
// Rein: keine Importe, nur Daten. Läuft im Browser, im Worker und in Node.
//
//   BLOCKS                         Definitionen in Laufzeitreihenfolge. Nur anhängen: der Index ist Teil von Weltdaten und Mesh-Aufträgen.
//   createBlocks(defs = BLOCKS)    → { list: [BlockDef…], index: { [id]: n } }   reine Daten, an den Worker übertragbar
//
// BlockDef = { id, name, solid, transparent, lightThrough, breakable, color: [r,g,b] 0–255 oder null }
// solid kollidiert · transparent lässt Nachbarflächen sichtbar · lightThrough lässt Himmelslicht durch.
// Luft hat immer den Index 0 und wird nie gezeichnet.

export const BLOCKS = Object.freeze([
  { id: 'block.air', name: 'Luft', solid: false, transparent: true, lightThrough: true, breakable: false, color: null },
  { id: 'block.grass', name: 'Gras', solid: true, transparent: false, lightThrough: false, breakable: true, color: [96, 168, 82] },
  { id: 'block.stone', name: 'Stein', solid: true, transparent: false, lightThrough: false, breakable: true, color: [132, 136, 142] },
  { id: 'block.plank', name: 'Holzplanke', solid: true, transparent: false, lightThrough: false, breakable: true, color: [186, 140, 86] },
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
    list.push({
      id: def.id, name: String(def.name ?? def.id),
      solid: def.solid, transparent: def.transparent, lightThrough: def.lightThrough, breakable: def.breakable,
      color: def.color ? [def.color[0], def.color[1], def.color[2]] : null,
    });
  }
  return { list, index };
}
