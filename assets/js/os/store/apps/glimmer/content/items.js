// items.js — Glimmertal: Gegenstände, die keine Blöcke sind, als stabile Tabelle. Rein, in Node ladbar.
// Eigentümer: Integration (I). Vertrag: technik.md 10.1. Die Tabelle wächst nur am Ende: Kennungen stehen in Spielständen.
//
// ITEMS                    [{ id, name, color: [r,g,b] 0–255 }…]
// itemDef(id)              → Definition oder null
// knownItem(blocks, id)    → Blockdefinition (außer Luft) oder Eintrag aus ITEMS, sonst null.
//                          blocks = Laufzeitpalette aus createBlocks. Alles, was in Inventar und Leiste liegen darf.

const def = (id, name, color) => Object.freeze({ id, name, color: Object.freeze(color) });

export const ITEMS = Object.freeze([
  def('item.seed.carrot', 'Möhrensaat', [226, 146, 64]),
]);

export const itemDef = (id) => ITEMS.find((item) => item.id === id) || null;

export function knownItem(blocks, id) {
  if (typeof id !== 'string') return null;
  const n = blocks?.index?.[id];
  if (Number.isInteger(n) && n > 0) return blocks.list[n];
  return itemDef(id);
}
