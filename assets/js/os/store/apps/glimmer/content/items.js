// items.js — Glimmertal: Gegenstände, die keine Blöcke sind, als eine Tabelle. Rein, in Node ladbar.
// Eigentümer: Integration (I). Vertrag: technik.md 10.1 und 11.1. Kennungen stehen in Spielständen.
//
// ITEMS                    [...BASE_ITEMS, ...FARM_ITEMS (content/farm.js, F), ...GOODS (content/recipes.js, K)]
//                          Jede Liste wächst nur am Ende. Eine Kennung kommt über alle drei Listen genau einmal vor.
// ItemDef                  { id, name, color: [r,g,b] 0–255, kind, sell?: Münzen, buy?: Münzen, energy?: Zahl (nur 'food') }
// ITEM_KINDS               'seed' · 'crop' · 'product' · 'feed' · 'animal' · 'tool' · 'material' · 'food'
// itemDef(id)              → Definition oder null
// knownItem(blocks, id)    → Blockdefinition (außer Luft) oder Eintrag aus ITEMS, sonst null.
//                          blocks = Laufzeitpalette aus createBlocks. Alles, was in Inventar und Leiste liegen darf.

import { FARM_ITEMS } from './farm.js';
import { GOODS } from './recipes.js';

export const ITEM_KINDS = Object.freeze(['seed', 'crop', 'product', 'feed', 'animal', 'tool', 'material', 'food']);

/** Gegenstände ohne fachlichen Eigentümer. Noch leer: Saat und Hofwaren führt F, Werkzeuge und Waren führt K. */
export const BASE_ITEMS = Object.freeze([]);

export const ITEMS = Object.freeze([...BASE_ITEMS, ...FARM_ITEMS, ...GOODS]);

const BY_ID = new Map(ITEMS.map((item) => [item.id, item]));

export const itemDef = (id) => BY_ID.get(id) || null;

export function knownItem(blocks, id) {
  if (typeof id !== 'string') return null;
  const n = blocks?.index?.[id];
  if (Number.isInteger(n) && n > 0) return blocks.list[n];
  return itemDef(id);
}
