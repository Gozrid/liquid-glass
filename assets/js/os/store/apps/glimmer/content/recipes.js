// recipes.js — Glimmertal: Werkzeuge, Waren, Rezepte und Preise als stabile Tabellen. Rein, keine Importe, in Node ladbar.
// Eigentümer: Herstellen und Verkaufen (K). Vertrag: technik.md 11.5. Die Integration hat mit dem Basis-Commit der Phase 2
// die Werkzeugtabelle angelegt, K ergänzt alles Weitere. Kennungen stehen in Spielständen: Tabellen wachsen nur am Ende.
//
// TIERS                    ['wood', 'copper', 'iron', 'glimmer']   Stufen, aufsteigend
// TOOLS                    [{ id, kind: 'hoe' | 'can', tier, energy, power }…]
//                          energy: Kraft je Anwendung · power: Hacke = Felder je Schlag, Kanne = Füllmenge
// toolOf(inventory, kind)  → bestes Werkzeug dieser Art im Inventar ({ items }) oder null
// GOODS                    [ItemDef…]   Gegenstände für content/items.js (11.1): Werkzeuge, später Material und Gerichte

const freeze = (v) => Object.freeze(v);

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

/** Gegenstände dieser Tabelle. Beginnt mit den acht Werkzeugen, K ergänzt Material und Gerichte am Ende. */
export const GOODS = freeze([
  ...TOOLS.map((tool) => freeze({ id: tool.id, name: `${TIER_NAME[tool.tier]}${TOOL_NAME[tool.kind]}`, color: TIER_COLOR[tool.tier], kind: 'tool' })),
]);
