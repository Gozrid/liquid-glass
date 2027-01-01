// trade.js — Glimmertal: Versandkiste, Bestellungen und der nächtliche Verkauf. Eigentümer: Herstellen und Verkaufen (K).
// Vertrag: technik.md 11.5, dazu 8.4 (Regelform) und 11.2 (Systeme).
//
// Rein: importiert nur aus sim/ und content/, kennt weder Sitzung noch Darstellung, nutzt weder Zufall noch Wanduhr.
// Dorfläden dürfen einen eigenen Angebotspreis setzen. Versand und Bestellungen nutzen immer itemDef.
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
// Neue Tiere werden in Welten mit Lindhain im Dorf gekauft. Offene Bestellungen und Lieferungen gelten weiter.
// shop.buy und shop.sell { personId, itemId, count } → Inventar und gemeinsame Kasse in einer Revision.
// Einzelstücke (G25): Angebote mit rare: true. An einem Besuchstag liegt davon eines im Wagen (rareToday), nur einzeln (sonst invalid).
//   records.rareSold[itemId] = { day, by }   verkauft, kommt nicht wieder. An diesem Tag liegt kein zweites da
// rareToday(records, day) → itemId oder null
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
// chestRules = { 'chest.put', 'chest.take' }, beide mit { pos, itemId, count }.
//   Die Truhe ist ein separates Fach je Zelle: records.chest['x,y,z'] = { items }.
//   Beide Figuren teilen es. Die Entnahme des letzten Gegenstands löscht den Datensatz.
// MAX_COUNT = 999 · CRATE = 'block.crate'

import { checkTarget, hasFields, isCell } from './actions.js';
import { inventoryOf, take, give, toBar, countOf, inventoryRecord } from './inventory.js';
import { CATALOG, shopOf } from '../content/recipes.js';
import { itemDef, knownItem } from '../content/items.js';
import { CHEST_BLOCK } from '../content/blocks.js';
import { offerOpen } from '../content/farm.js';   // 7F/7G: Angebote nach Jahreszeit und Finale
import { FABIUS_DAYS } from '../content/people/index.js';
import { calendarOf, dayOf } from './clock.js';

export const MAX_COUNT = 999;
export const CRATE = 'block.crate';

const INVALID = Object.freeze({ reject: 'invalid' });
const hasVillage = (village) => typeof village?.personAt === 'function';
const availableByOrder = (village, id) => !hasVillage(village) || itemDef(id)?.kind !== 'animal';

/** Anzeige der Versandkiste. Altwelt ohne Lindhain: kompletter Katalog. */
export const orderCatalog = (village) => CATALOG.filter((id) => availableByOrder(village, id));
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

/** Gemeinsamer Anfang der Kisten- und Truhenregeln: Felder, Ziel, Kiste. → Grund oder null */
function checkContainer(ctx, payload, fields, blockId = CRATE) {
  if (!hasFields(payload, ['pos', ...fields]) || !isCell(payload.pos)) return 'invalid';
  if (fields.includes('itemId') && (typeof payload.itemId !== 'string' || !payload.itemId)) return 'invalid';
  if (fields.includes('count') && !(Number.isSafeInteger(payload.count) && payload.count >= 1 && payload.count <= MAX_COUNT)) return 'invalid';
  const why = checkTarget(ctx, payload.pos);
  if (why) return why;
  if (ctx.world.getBlock(...payload.pos) !== blockId) return 'nothing_there';
  return null;
}

const GOODS_FIELDS = ['itemId', 'count'];

function shopAccess(ctx, personId) {
  const village = ctx.config.village;
  const person = hasVillage(village) ? village.personAt(personId, ctx.state.clock.tick) : null;
  if (!person || person.id !== personId) return 'nothing_there';
  const pos = person.pos;
  if (!Array.isArray(pos) || pos.length !== 3 || ![...pos].every(Number.isFinite)
    || !ctx.world.inBounds(...pos.map(Math.floor))) return 'out_of_bounds';
  const [x, y, z] = ctx.actor.pos;
  return Math.hypot(pos[0] - x, pos[1] - y, pos[2] - z) <= ctx.config.reach
    ? null : 'out_of_reach';
}

const RARE = (shopOf('fabius')?.buy ?? []).filter((offer) => offer.rare).map(({ itemId }) => itemId);
/** Besuche zählen durch, das nächste unverkaufte Stück der Reihe liegt im Wagen. */
export function rareToday(records, day) {
  const { dayOfSeason } = calendarOf(day), at = FABIUS_DAYS.indexOf(dayOfSeason), sold = records?.rareSold ?? {};
  if (at < 0 || Object.values(sold).some((s) => s?.day === day)) return null;
  const visit = Math.floor((day - 1) / 14) * FABIUS_DAYS.length + at;
  return RARE.map((_, i) => RARE[(visit + i) % RARE.length]).find((id) => !sold[id]) ?? null;
}

function shopOffers(ctx, personId, shop, kind) {
  const saved = recordsOf(ctx).villageReputation?.[personId]?.value;
  const reputation = Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
  const day = dayOf(ctx.state);
  const single = rareToday(recordsOf(ctx), day);
  return shop[kind].filter((offer) => offerOpen(offer, recordsOf(ctx), day) && (!offer.rare || offer.itemId === single)).map(({ itemId, price: listed, requiredReputation, rare }) => ({
    itemId, price: listed ?? price(itemId, kind), requiredReputation, locked: reputation < requiredReputation, ...(rare ? { rare } : {}),
  })).filter((offer) => offer.price > 0);
}

/** Live-Ansicht für beide Profile. Regeln prüfen Zugang und jede Freischaltung bei der Aktion erneut. */
export function shopView(ctx, personId) {
  const shop = shopOf(personId);
  if (!shop) return null;
  return { personId, name: shop.name, greeting: shop.greeting, closed: shopAccess(ctx, personId),
    buy: shopOffers(ctx, personId, shop, 'buy'), sell: shopOffers(ctx, personId, shop, 'sell') };
}

function shopTransaction(ctx, { actorId, payload }, kind) {
  if (!hasFields(payload, ['personId', ...GOODS_FIELDS]) || typeof payload.personId !== 'string' || !payload.personId
    || typeof payload.itemId !== 'string' || !payload.itemId || !Number.isSafeInteger(payload.count)
    || payload.count < 1 || payload.count > MAX_COUNT) return INVALID;

  const { personId, itemId, count } = payload;
  const shop = shopOf(personId);
  if (!shop) return { reject: 'nothing_there' };
  const closed = shopAccess(ctx, personId);
  if (closed) return { reject: closed };
  const offer = shopOffers(ctx, personId, shop, kind).find((entry) => entry.itemId === itemId);
  if (!offer) return { reject: 'not_for_sale' };
  if (offer.locked) return { reject: 'locked' };
  if (offer.rare && count !== 1) return INVALID;

  const inv = inventoryOf(ctx.state, actorId);
  const coins = coinsOf(recordsOf(ctx));
  const price = offer.price * count;
  if (kind === 'buy') {
    if (coins < price) return { reject: 'no_coins' };
    if (!Number.isSafeInteger(countOf(inv, itemId) + count)) return { reject: 'full' };
    const next = toBar(give(inv, itemId, count), itemId);
    return { records: [inventoryRecord(actorId, next), purseRecord(coins - price), ...(offer.rare ? [{ collection: 'rareSold', id: itemId, value: { day: dayOf(ctx.state), by: actorId } }] : [])] };
  }

  const next = take(inv, itemId, count);
  if (!next) return { reject: 'no_material' };
  if (!Number.isSafeInteger(coins + price)) return { reject: 'full' };
  return { records: [inventoryRecord(actorId, next), purseRecord(coins + price)] };
}

export const shopRules = Object.freeze({
  'shop.buy'(ctx, action) { return shopTransaction(ctx, action, 'buy'); },
  'shop.sell'(ctx, action) { return shopTransaction(ctx, action, 'sell'); },
});

/** Ein- und Auslagerung schreiben Inventar und Ortsfach in derselben Revision. */
function moveChestItems(ctx, { actorId, payload }, deposit) {
  const why = checkContainer(ctx, payload, GOODS_FIELDS, CHEST_BLOCK);
  if (why) return { reject: why };
  const { pos, itemId, count } = payload;
  if (!knownItem(ctx.blocks, itemId)) return INVALID;
  const id = pos.join(',');
  const chest = { items: bag(recordsOf(ctx).chest?.[id]?.items) };
  const inventory = inventoryOf(ctx.state, actorId);
  const source = deposit ? inventory : chest;
  const destination = deposit ? chest : inventory;
  const left = take(source, itemId, count);
  if (!left) return { reject: 'no_material' };
  if (!Number.isSafeInteger(countOf(destination, itemId) + count)) return { reject: 'chest_full' };
  const filled = give(destination, itemId, count);
  const stored = deposit ? filled : left;
  const actorItems = deposit ? left : toBar(filled, itemId);
  return { records: [
    inventoryRecord(actorId, actorItems),
    { collection: 'chest', id, value: Object.keys(stored.items).length ? stored : null },
  ] };
}

export const chestRules = Object.freeze({
  'chest.put': (ctx, action) => moveChestItems(ctx, action, true),
  'chest.take': (ctx, action) => moveChestItems(ctx, action, false),
});

export const tradeRules = Object.freeze({
  /** Etwas in die Versandkiste legen. Verkauft wird es am nächsten Morgen. */
  'ship.put'(ctx, { actorId, payload }) {
    const why = checkContainer(ctx, payload, GOODS_FIELDS);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const { itemId, count } = payload;
    if (!price(itemId, 'sell')) return { reject: 'not_for_sale' };
    const left = take(inventoryOf(ctx.state, actorId), itemId, count);
    if (!left) return { reject: 'no_material' };
    return { records: [inventoryRecord(actorId, left), bagRecord('shipping', add(bagOf(recordsOf(ctx), 'shipping'), itemId, count))] };
  },

  /** Etwas aus der Versandkiste zurücknehmen, solange es noch nicht verkauft ist. */
  'ship.take'(ctx, { actorId, payload }) {
    const why = checkContainer(ctx, payload, GOODS_FIELDS);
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
    const why = checkContainer(ctx, payload, GOODS_FIELDS);
    if (why) return why === 'invalid' ? INVALID : { reject: why };
    const { itemId, count } = payload;
    const buy = CATALOG.includes(itemId) && availableByOrder(ctx.config.village, itemId) ? price(itemId, 'buy') : 0;
    if (!buy) return { reject: 'not_for_sale' };
    const records = recordsOf(ctx);
    const coins = coinsOf(records);
    if (coins < buy * count) return { reject: 'no_coins' };
    return { records: [bagRecord('order', add(bagOf(records, 'order'), itemId, count)), purseRecord(coins - buy * count)] };
  },

  /** Die angekommene Lieferung ganz ins eigene Inventar nehmen. */
  'order.collect'(ctx, { actorId, payload }) {
    const why = checkContainer(ctx, payload, []);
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
