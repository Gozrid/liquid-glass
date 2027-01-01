// wild.js — Glimmertal: Schatzkisten und Inschriften der Former in der Wildnis (Paket 7W, technik.md 16.1).
//
// Rein: importiert Nachbarn aus sim/, content/lore.js, content/items.js und world/terrain.js. Läuft auf Gastgeberin, Gast und in Node.
//
// Datensätze
//   records.cache['x,y,z'] = { by: actorId, tick }     die Kiste an dieser Stelle ist geöffnet
//   records.lore[loreId]   = { by: actorId, tick, pos }   diese Inschrift wurde gelesen (einmal je Kennung), an dem Stein bei pos.
//                                                      Bis Fassung 1.1 ohne pos, damals gab es Inschriften nur in Ruinen
//
// wildRules = { 'cache.open', 'lore.read' }   (eingefroren), Prüfreihenfolge:
//   cache.open { pos }   invalid (Nutzdaten nicht genau { pos } oder keine Zelle) · out_of_bounds · out_of_reach ·
//                        cache_open (Datensatz da oder Block block.former_cache_open) · nothing_there (kein block.former_cache)
//                        → Block wird block.former_cache_open, die Beute cacheLoot(seed, pos, records) geht ins Inventar der handelnden
//                          Figur (neue Posten auf die Leiste), cache[key] = { by, tick }. Eine Revision mit flush: true.
//   lore.read { pos }    invalid · out_of_bounds · out_of_reach · nothing_there (kein block.inscription)
//                        → lore[stoneLore(state, pos)] = { by, tick, pos } mit flush: true; schon gelesen: angenommen ohne Datensatz
// WILD_REASONS = ['cache_open']   neue Ablehnungsgründe · REASON_TEXT = { cache_open: '…' }   Sätze für die Bedienung
//
// Reine Hilfen für Partie und Tagebuch
//   cacheLoot(seed, pos, records?) → [[itemId, anzahl]…]   Beute der Kiste an dieser Stelle: der wandernde Fund (sim/finds.js) hat seine
//                                                 eigene Tabelle, jede andere einen Eintrag aus content/lore.js LOOT
//   loreAt(seed, pos, generator = 2) → loreId     Inschrift an dieser Stelle. Ruine am Hof: die erste Inschrift; andere Ruinen
//                                                 nach ihrer Rasterzelle verteilt; jede andere Stelle aus einer Mischung.
//                                                 Entscheidet seit W3 nur noch für alte Einträge ohne pos und wenn alles gelesen ist
//   STONE_LORE            Kennungen der neun Inschriften, die auf Steinen stehen, in Erzählreihenfolge. Die übrigen fünf kommen mit den
//                         Kapiteln (LORE_BY_CHAPTER)
//   stoneLore(state, pos) → loreId     was dieser Stein zeigt (Korrektur W3): was hier schon gelesen wurde, sonst die nächste ungelesene
//                                                 aus STONE_LORE. So erzählt sich die Vorgeschichte in Reihenfolge, egal welcher Stein zuerst kommt
//   loreText(id)          → { id, order, title, text } oder null
//   wildUse({ state, blockId, pos }) → Benutzen-Vorschlag wie hof.js useOf oder null:
//     Kiste zu:   { kind: 'cache.open', payload: { pos }, verb: 'Öffnen', what: 'Schatzkiste der Former' }
//     Kiste offen:{ none: true, verb: 'Leer', what: 'Geöffnete Schatzkiste' }
//     Inschrift:  { kind: 'lore.read', payload: { pos }, verb: 'Lesen', what: Titel, lore: { id, title, text, read } }
//   lootText(items, nameOf) → 'Kupferbarren ×2 · Erdbeersaat ×3'
//   loreJournal(state)    → [{ id, order, title, text, by, tick }…]   gelesene Inschriften in Erzählreihenfolge, die aus den Kapiteln
//                                                 (LORE_BY_CHAPTER) mit by und tick null

import { checkTarget, hasFields, isCell } from './building.js';
import { inventoryOf, give, toBar, inventoryRecord } from './inventory.js';
import { findLoot } from './finds.js';
import { LORE, LORE_BY_CHAPTER, LOOT, chapterLore, loreDef } from '../content/lore.js';
import { isWild, wildRuinAt } from '../world/terrain.js';

export const CACHE_BLOCK = 'block.former_cache';
export const CACHE_OPEN_BLOCK = 'block.former_cache_open';
export const INSCRIPTION_BLOCK = 'block.inscription';
export const WILD_REASONS = Object.freeze(['cache_open']);
export const REASON_TEXT = Object.freeze({ cache_open: 'Diese Schatzkiste ist schon offen.' });

const INVALID = { reject: 'invalid' };
const keyOf = (pos) => pos.join(',');

function mix(seed, x, y, z, salt) {
  let h = (seed | 0) ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x2f0b3a49) ^ Math.imul(z, 0x165667b1) ^ Math.imul(salt, 0x9e3779b9);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function cacheLoot(seed, pos, records = null) {
  return (findLoot(records, pos) ?? LOOT[mix(seed, pos[0], pos[1], pos[2], 1) % LOOT.length]).map(([id, n]) => [id, n]);
}

export function loreAt(seed, pos, generator = 2) {
  const ruin = isWild(generator) ? wildRuinAt({ seed: seed >>> 0, generator, bounds: null }, pos) : null;
  if (ruin?.home) return LORE[0].id;
  if (ruin) {
    const n = LORE.length - 1;
    const i = (((5 * ruin.cell[0] + 3 * ruin.cell[1] + (seed >>> 0) % n) % n) + n) % n;
    return LORE[1 + i].id;
  }
  return LORE[mix(seed, pos[0], pos[1], pos[2], 2) % LORE.length].id;
}

export const STONE_LORE = Object.freeze(LORE.map((d) => d.id).filter((id) => !Object.hasOwn(LORE_BY_CHAPTER, id)));

export function stoneLore(state, pos) {
  const read = state?.records?.lore ?? {}, seed = state?.seed ?? 0, generator = state?.generator ?? 2;
  const here = LORE.find((d) => read[d.id]?.pos?.join() === pos.join());
  if (here) return here.id;
  const next = STONE_LORE.find((id) => !read[id]);
  const at = loreAt(seed, pos, generator);
  if (!next) return at;
  // Ohne pos: gelesen vor 1.2, also in einer Ruine. Die Steine in den Gebieten gab es da noch nicht, sie zeigen immer Neues.
  const old = read[at] && !read[at].pos && isWild(generator) && wildRuinAt({ seed: seed >>> 0, generator, bounds: null }, pos);
  return old ? at : next;
}

/** Schon gelesen, auf einem Stein oder mit dem Kapitel? */
const known = (state, id) => Boolean(state?.records?.lore?.[id] || chapterLore(id, state?.records));

export const loreText = (id) => {
  const d = loreDef(id);
  return d ? { id: d.id, order: d.order, title: d.title, text: d.text } : null;
};

function target(ctx, payload) {
  if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return { out: INVALID };
  const why = checkTarget(ctx, payload.pos);
  if (why) return { out: { reject: why } };
  return { pos: [...payload.pos], id: ctx.world.getBlock(...payload.pos) };
}

export const wildRules = Object.freeze({
  'cache.open'(ctx, { actorId, payload }) {
    const { out, pos, id } = target(ctx, payload);
    if (out) return out;
    const key = keyOf(pos);
    if (ctx.state.records.cache?.[key] || id === CACHE_OPEN_BLOCK) return { reject: 'cache_open' };
    if (id !== CACHE_BLOCK) return { reject: 'nothing_there' };
    let inv = inventoryOf(ctx.state, actorId);
    for (const [item, n] of cacheLoot(ctx.state.seed, pos, ctx.state.records)) inv = toBar(give(inv, item, n), item);
    return {
      blocks: [{ pos, blockId: CACHE_OPEN_BLOCK }],
      records: [inventoryRecord(actorId, inv), { collection: 'cache', id: key, value: { by: actorId, tick: ctx.state.clock.tick } }],
      flush: true,
    };
  },
  'lore.read'(ctx, { actorId, payload }) {
    const { out, pos, id } = target(ctx, payload);
    if (out) return out;
    if (id !== INSCRIPTION_BLOCK) return { reject: 'nothing_there' };
    const loreId = stoneLore(ctx.state, pos);
    if (known(ctx.state, loreId)) return {};
    return { records: [{ collection: 'lore', id: loreId, value: { by: actorId, tick: ctx.state.clock.tick, pos } }], flush: true };
  },
});

export function wildUse({ state, blockId, pos }) {
  if (!Array.isArray(pos)) return null;
  if (blockId === CACHE_OPEN_BLOCK || (blockId === CACHE_BLOCK && state?.records?.cache?.[keyOf(pos)])) {
    return { none: true, verb: 'Leer', what: 'Geöffnete Schatzkiste' };
  }
  if (blockId === CACHE_BLOCK) return { kind: 'cache.open', payload: { pos: [...pos] }, verb: 'Öffnen', what: 'Schatzkiste der Former' };
  if (blockId === INSCRIPTION_BLOCK) {
    const lore = loreText(stoneLore(state, pos));
    return { kind: 'lore.read', payload: { pos: [...pos] }, verb: 'Lesen', what: lore.title, lore: { ...lore, read: known(state, lore.id) } };
  }
  return null;
}

export const lootText = (items, nameOf = (id) => id) => items.map(([id, n]) => `${nameOf(id)} ×${n}`).join(' · ');

export function loreJournal(state) {
  const read = state?.records?.lore ?? {};
  return LORE.filter((d) => read[d.id] || chapterLore(d.id, state?.records)).map((d) => ({ ...loreText(d.id), by: read[d.id]?.by ?? null, tick: read[d.id]?.tick ?? null }));
}
