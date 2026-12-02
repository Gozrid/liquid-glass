// trade.js — Glimmertal: Versandkiste, Bestellungen und der nächtliche Verkauf. Eigentümer: Herstellen und Verkaufen (K).
// Vertrag: technik.md 11.5, dazu 8.4 (Regelform) und 11.2 (Systeme).
//
// Rein: importiert nur aus sim/ und content/, kennt weder Sitzung noch Darstellung, nutzt weder Zufall noch Wanduhr.
// Preise kommen immer aus der Definition des Gegenstands (itemDef(id).sell und .buy aus content/items.js).
// Jede Regel prüft vollständig in der Reihenfolge des Vertrags und liefert genau eine Gruppe ({ records }) oder
// { reject: grund }. Die Gastgeberin ordnet gleichzeitige Aktionen nacheinander: Eine Bestellung sieht immer das Geld
// nach allen früheren, ein Kauf ohne Deckung ändert nichts.
//
// Datensätze (alle gemeinsam, Kennung 'main'; ein leerer Posten entfällt ganz, value null)
//   records.purse.main     = { coins }                                   gemeinsames Geld, ohne Datensatz 0
//   records.shipping.main  = { items: { [itemId]: n } }                  liegt in der Versandkiste, wird nachts verkauft
//   records.order.main     = { items }                                   bestellt, kommt am nächsten Morgen
//   records.delivery.main  = { items }                                   angekommen, liegt in der Kiste bereit
//   records.ledger.main    = { day, sold: { [itemId]: n }, earned }      Abrechnung des letzten Morgens
//   records.tradeday.main  = { day }                                     letzter abgerechneter Tag
//   Lesen: records.calendar.main = { day } (daySystem, S) ist „heute“ für tradeSystem.
//
// tradeRules = { 'ship.put', 'ship.take', 'order.place', 'order.collect' }   eingefroren
//   gemeinsam: invalid (Felder, pos keine ganze Zelle, itemId kein String, count keine ganze Zahl 1…MAX_COUNT)
//              · out_of_bounds, out_of_reach (checkTarget) · nothing_there (an pos steht kein block.crate)
//   ship.put { pos, itemId, count }    … · not_for_sale (kein sell) · no_material   → inventory, shipping + count
//   ship.take { pos, itemId, count }   … · no_material (liegt nicht so oft in der Kiste)   → shipping − count, inventory (toBar)
//   order.place { pos, itemId, count } … · not_for_sale (nicht in CATALOG oder ohne buy) · no_coins
//                                      → purse − buy · count, order + count
//   order.collect { pos }              … · nothing_there (keine Lieferung)   → alles aus delivery ins Inventar (toBar), delivery entfällt
//
// tradeSystem = { id: 'trade', run(ctx) → { records } oder null }
//   Ist tradeday.main.day kleiner als calendar.main.day (heute): eine Gruppe für den Morgen. Alles aus shipping mit sell
//   ist verkauft (purse + Σ sell · n), ledger = { day: heute, sold, earned } (auch wenn nichts verkauft wurde), order wandert
//   nach delivery (zu einer liegengebliebenen Lieferung dazu), tradeday = heute. Übersprungene Tage rechnen in einer Gruppe ab,
//   so wird jeder Erlös genau einmal gutgeschrieben. Fehlt tradeday.main (ältere Welt), nur tradeday = heute. Fehlt
//   calendar.main, ist nichts fällig (null). Gegenstände ohne sell bleiben in der Kiste.
//
// MAX_COUNT = 999 · CRATE = 'block.crate'

import { checkTarget, hasFields, isCell } from './actions.js';
import { inventoryOf, take, give, toBar, countOf, inventoryRecord } from './inventory.js';
import { CATALOG } from '../content/recipes.js';
import { itemDef } from '../content/items.js';

export const MAX_COUNT = 999;
export const CRATE = 'block.crate';

const INVALID = Object.freeze({ reject: 'invalid' });
const IN_CATALOG = new Set(CATALOG);
const price = (id, kind) => {
  const v = itemDef(id)?.[kind];
  return Number.isSafeInteger(v) && v > 0 ? v : 0;
};

const recordsOf = (ctx) => ctx.state.records ?? {};
const coinsOf = (records) => (Number.isSafeInteger(records.purse?.main?.coins) ? records.purse.main.coins : 0);
const purseRecord = (coins) => ({ collection: 'purse', id: 'main', value: { coins } });

/** Kanonische Menge: nur ganze Zahlen > 0, Schlüssel sortiert. */
function bag(items) {
  const out = {};
  for (const id of Object.keys(items ?? {}).sort()) if (Number.isSafeInteger(items[id]) && items[id] > 0) out[id] = items[id];
  return out;
}
const bagOf = (records, collection) => bag(records[collection]?.main?.items);
const bagRecord = (collection, items) => ({ collection, id: 'main', value: Object.keys(items).length ? { items: bag(items) } : null });
const add = (items, id, n) => bag({ ...items, [id]: (items[id] ?? 0) + n });

/** Gemeinsamer Anfang der Kistenregeln: Felder, Ziel, Kiste. → Grund oder null */
function checkCrate(ctx, payload, fields) {
  if (!hasFields(payload, ['pos', ...fields]) || !isCell(payload.pos)) return 'invalid';
  if (fields.includes('itemId') && (typeof payload.itemId !== 'string' || !payload.itemId)) return 'invalid';
  if (fields.includes('count') && !(Number.isSafeInteger(payload.count) && payload.count >= 1 && payload.count <= MAX_COUNT)) return 'invalid';
  const why = checkTarget(ctx, payload.pos);
  if (why) return why;
  if (ctx.world.getBlock(...payload.pos) !== CRATE) return 'nothing_there';
  return null;
}

const GOODS_FIELDS = ['itemId', 'count'];

export const tradeRules = Object.freeze({
  /** Etwas in die Versandkiste legen. Verkauft wird es am nächsten Morgen. */
  'ship.put'(ctx, { actorId, payload }) {
    const why = checkCrate(ctx, payload, GOODS_FIELDS);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const { itemId, count } = payload;
    if (!price(itemId, 'sell')) return { reject: 'not_for_sale' };
    const left = take(inventoryOf(ctx.state, actorId), itemId, count);
    if (!left) return { reject: 'no_material' };
    return { records: [inventoryRecord(actorId, left), bagRecord('shipping', add(bagOf(recordsOf(ctx), 'shipping'), itemId, count))] };
  },

  /** Etwas aus der Versandkiste zurücknehmen, solange es noch nicht verkauft ist. */
  'ship.take'(ctx, { actorId, payload }) {
    const why = checkCrate(ctx, payload, GOODS_FIELDS);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const { itemId, count } = payload;
    const shipping = bagOf(recordsOf(ctx), 'shipping');
    const left = take({ items: shipping }, itemId, count);
    if (!left) return { reject: 'no_material' };
    const inv = toBar(give(inventoryOf(ctx.state, actorId), itemId, count), itemId);
    return { records: [inventoryRecord(actorId, inv), bagRecord('shipping', left.items)] };
  },

  /** Bestellen: das Geld geht sofort weg, die Ware kommt am nächsten Morgen in die Kiste. */
  'order.place'(ctx, { payload }) {
    const why = checkCrate(ctx, payload, GOODS_FIELDS);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const { itemId, count } = payload;
    const buy = IN_CATALOG.has(itemId) ? price(itemId, 'buy') : 0;
    if (!buy) return { reject: 'not_for_sale' };
    const records = recordsOf(ctx);
    const coins = coinsOf(records);
    if (coins < buy * count) return { reject: 'no_coins' };
    return { records: [bagRecord('order', add(bagOf(records, 'order'), itemId, count)), purseRecord(coins - buy * count)] };
  },

  /** Die angekommene Lieferung ganz ins eigene Inventar nehmen. */
  'order.collect'(ctx, { actorId, payload }) {
    const why = checkCrate(ctx, payload, []);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const delivery = bagOf(recordsOf(ctx), 'delivery');
    const ids = Object.keys(delivery);
    if (!ids.length) return { reject: 'nothing_there' };
    let inv = inventoryOf(ctx.state, actorId);
    for (const id of ids) inv = toBar(give(inv, id, delivery[id]), id);
    return { records: [bagRecord('delivery', {}), inventoryRecord(actorId, inv)] };
  },
});

/** Der Morgen an der Versandkiste: verkaufen, Bestellung liefern, Tag merken. Höchstens einmal je Tag eine Gruppe. */
export const tradeSystem = Object.freeze({
  id: 'trade',
  run(ctx) {
    const records = ctx?.state?.records ?? {};
    const today = records.calendar?.main?.day;
    if (!Number.isSafeInteger(today)) return null;
    const last = records.tradeday?.main?.day;
    const tradeday = { collection: 'tradeday', id: 'main', value: { day: today } };
    if (!Number.isSafeInteger(last)) return { records: [tradeday] };
    if (last >= today) return null;

    const shipping = bagOf(records, 'shipping');
    const sold = {}, kept = {};
    let earned = 0;
    for (const id of Object.keys(shipping)) {
      const sell = price(id, 'sell');
      if (sell) { sold[id] = shipping[id]; earned += sell * shipping[id]; } else kept[id] = shipping[id];
    }
    const out = [];
    const order = bagOf(records, 'order');
    if (Object.keys(order).length) {
      let delivery = bagOf(records, 'delivery');
      for (const id of Object.keys(order)) delivery = add(delivery, id, order[id]);
      out.push(bagRecord('delivery', delivery), bagRecord('order', {}));
    }
    out.push({ collection: 'ledger', id: 'main', value: { day: today, sold, earned } });
    if (earned > 0) out.push(purseRecord(coinsOf(records) + earned));
    if (Object.keys(sold).length) out.push(bagRecord('shipping', kept));
    out.push(tradeday);
    return { records: out };
  },
});
