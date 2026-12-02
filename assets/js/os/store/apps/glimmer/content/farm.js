// farm.js — Glimmertal: Pflanzen und Saatgutquellen als stabile Tabellen. Rein, keine Importe, in Node ladbar.
// Eigentümer: Hofleben (F). Vertrag: technik.md 10.3, Übernahme in Phase 2: 10.9.
//
// Kennungen stehen in Spielständen (records.field[…].crop.id, Inventare). Die Tabellen wachsen nur am Ende,
// keine Kennung wird umbenannt oder entfernt. crop.carrot und item.seed.carrot sind ab Auslieferung dauerhaft (10.10).
//
// CROPS          [{ id, name, seed }…]                   seed: Gegenstand aus content/items.js, mit dem gesät wird
// cropOfSeed(itemId) → Pflanze oder null                 die Pflanze, die aus dieser Saat wächst
// SEED_SOURCES   { [blockId]: { itemId, each } }        Block, aus dem seed.take Saat holt: each Stück je Figur
//
// FARM_ITEMS     [ItemDef…]                             Gegenstände des Hofs für content/items.js (technik.md 11.1):
//                                                        Saat, Ernte, Tierprodukte, Futter, Tiere. Nur anhängen.
//
// Phase 2 hängt weitere Pflanzen an und erweitert die Einträge um Wachstum, Gießen und Ernte (neue Felder, bestehende
// bleiben). Vertrag dafür: technik.md 11.3.

const freeze = (v) => Object.freeze(v);

const item = (id, name, color, kind, more = {}) => freeze({ id, name, color: freeze(color), kind, ...more });

/** Gegenstände des Hofs. Beginnt mit der Möhrensaat aus 1K, F ergänzt alles Weitere am Ende (11.3). */
export const FARM_ITEMS = freeze([
  item('item.seed.carrot', 'Möhrensaat', [226, 146, 64], 'seed'),
]);

export const CROPS = freeze([
  freeze({ id: 'crop.carrot', name: 'Möhre', seed: 'item.seed.carrot' }),
]);

export const cropOfSeed = (itemId) => (typeof itemId === 'string' && CROPS.find((crop) => crop.seed === itemId)) || null;

export const SEED_SOURCES = freeze({
  'block.seeds': freeze({ itemId: 'item.seed.carrot', each: 3 }),
});
