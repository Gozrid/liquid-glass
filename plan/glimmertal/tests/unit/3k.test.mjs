import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { knownItem, itemDef } = await import(mod('glimmer/content/items.js'));
const { CATALOG, SHOPS } = await import(mod('glimmer/content/recipes.js'));
const { orderCatalog, shopView, shopRules, tradeRules, tradeSystem, rareToday } = await import(mod('glimmer/sim/trade.js'));
const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY } = await import(mod('glimmer/world/collision.js'));
const { applyDeltas } = await import(mod('glimmer/state.js'));
const { offerOpen } = await import(mod('glimmer/content/farm.js'));   // 7F/7G: Angebote nach Jahreszeit und Finale
const { dayOf } = await import(mod('glimmer/sim/clock.js'));

const blocks = createBlocks();
const physics = { moveBody, BODY };
const meta = { seed: 7, generator: 0, bounds: { min: [-16, 0, -16], max: [32, 16, 32] } };
const crate = [2, 1, 3];
const tick = 16000;
const chicken = 'item.animal.chicken';
const wheat = 'item.crop.wheat';
const mint = 'item.seed.mint';
const chickenPrice = itemDef(chicken).buy;
const wheatPrice = itemDef(wheat).sell;
const nearby = [2.4, 1, 2.7];

const village = {
  personAt(id, t) {
    if (id === 'fabius' && t < tick) return null;
    return { id, pos: nearby };
  },
};

function checkpoint(records, at = tick) {
  return {
    ...meta, format: 1, worldId: 'w-3k', rev: 0, places: [], clock: { tick: at }, records, lastActions: {},
    blockEdits: [{ pos: crate, blockId: 'block.crate' }],
    actors: Object.fromEntries(['a', 'b'].map((id, i) => [id, { id, slot: i + 1, pos: [1.5 + i, 1, 1.5], yaw: 0, pitch: 0 }])),
  };
}

function fixture(cp, { villages = village, host = true } = {}) {
  const world = createWorld({ meta, places: [], blocks, edits: cp.blockEdits });
  const config = { reach: 5, village: villages };
  const sim = createSimulation({ world, state: cp, rules: { ...tradeRules, ...shopRules }, config, physics, systems: host ? [tradeSystem] : [] });
  const deltas = [];
  const submit = (actorId, kind, payload, actionId = (sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1) => {
    const { result, delta } = sim.submitAction({ actorId, actionId, kind, payload });
    if (delta) deltas.push(delta);
    return result;
  };
  return {
    sim, submit, deltas,
    view: (personId, actorId = 'a') => {
      const state = sim.readState();
      return shopView({ world, config, state, actor: state.actors[actorId] }, personId);
    },
  };
}

const payload = (personId, itemId, count = 1) => ({ personId, itemId, count });
const purse = (coins) => ({ main: { coins } });

test('Sortimente enthalten gültige Waren und den angezeigten Preis in jeder Handelsrichtung', () => {
  const cp = checkpoint({});
  const f = fixture(cp);
  for (const [personId, shop] of Object.entries(SHOPS)) {
    const view = f.view(personId);
    assert.equal(view.closed, null);
    assert.ok(view.name && view.greeting);
    for (const kind of ['buy', 'sell']) {
      // 7F/7G: heute geschlossene Angebote (Jahreszeit, Finale) fehlen in der Ansicht, alle übrigen stehen darin
      // G25: von Fabius' Einzelstücken liegt nur das des Tages im Wagen
      const open = shop[kind].filter((o) => offerOpen(o, cp.records, dayOf(cp)) && (!o.rare || o.itemId === rareToday(cp.records, dayOf(cp))));
      assert.deepEqual(view[kind].map((x) => x.itemId), open.map((x) => x.itemId));
      assert.equal(new Set(view[kind].map((x) => x.itemId)).size, view[kind].length);
      for (const offer of view[kind]) {
        assert.ok(knownItem(blocks, offer.itemId), offer.itemId);
        assert.ok(Number.isSafeInteger(offer.price) && offer.price > 0);
        assert.equal(offer.locked, offer.requiredReputation > 0);
      }
    }
  }
  for (const personId of ['hedda', 'mira', 'pim', '__proto__']) assert.equal(f.view(personId), null);
  const localBuy = Object.values(SHOPS).flatMap((shop) => shop.buy.map((x) => x.itemId));
  for (const itemId of CATALOG.filter((id) => !orderCatalog(village).includes(id))) assert.ok(localBuy.includes(itemId));
});

test('Zwei gleichzeitige Tierkäufe, Wiederholung, Gast und Speichern belasten das Geld genau einmal', async () => {
  for (const [first, second] of [['a', 'b'], ['b', 'a']]) {
    const cp = checkpoint({ purse: purse(chickenPrice), inventory: { [first]: { items: {}, bar: Array(9).fill(null) } } });
    const f = fixture(cp);
    const order = payload('ole', chicken);
    const win = f.submit(first, 'shop.buy', order);
    assert.equal(win.accepted, true);
    assert.equal(f.submit(second, 'shop.buy', order).reason, 'no_coins');
    assert.deepEqual(f.submit(first, 'shop.buy', order, win.actionId), win);
    assert.equal(f.deltas.length, 2);

    const state = f.sim.readState();
    assert.deepEqual(state.records.purse, purse(0));
    assert.deepEqual(state.records.inventory[first], { items: { [chicken]: 1 }, bar: [chicken, ...Array(8).fill(null)] });
    assert.equal(state.records.inventory[second], undefined);
    assert.equal(state.records.order, undefined);

    const guest = fixture(cp, { host: false });
    for (const d of f.deltas) assert.equal(guest.sim.applyDelta(d).applied, true);
    assert.deepEqual(guest.sim.readState(), state);
    assert.deepEqual(applyDeltas(cp, f.deltas), state);
    const saved = fixture(JSON.parse(JSON.stringify(state)));
    assert.deepEqual(saved.submit(first, 'shop.buy', order, win.actionId), win);
    assert.deepEqual(saved.sim.readState(), state);
  }
});

test('Abwesenheit, Reichweite, ungültige Ortsdaten und verwaltete Dorfzeit', () => {
  const absent = fixture(checkpoint({}, tick - 1));
  assert.equal(absent.view('fabius').closed, 'nothing_there');
  assert.equal(absent.submit('a', 'shop.buy', payload('fabius', 'item.cloth')).reason, 'nothing_there');
  assert.equal(absent.submit('a', 'shop.buy', payload('hedda', chicken)).reason, 'nothing_there');
  for (const [pos, why] of [[[23, 1, 22], 'out_of_reach'], [[45, 1, 2], 'out_of_bounds'], [[2, Infinity, 2], 'out_of_bounds']]) {
    const f = fixture(checkpoint({ purse: purse(chickenPrice) }), { villages: { personAt: (id) => ({ id, pos }) } });
    assert.equal(f.view('ole').closed, why);
    assert.equal(f.submit('a', 'shop.buy', payload('ole', chicken)).reason, why);
    assert.deepEqual(f.sim.readState().records.purse, purse(chickenPrice));
  }
});

test('Gemeinsamer Ruf schaltet nur das richtige Sortiment frei und beide Profile sehen dieselben Angebote', () => {
  const coins = 500;
  // Minze steht seit H5 ab Ruf 0 im Laden, hier zählt das erste Frühlingsangebot mit Ruf
  const { itemId: earned, requiredReputation: need } = SHOPS.rosweth.buy.find((o) => o.requiredReputation > 0 && offerOpen(o, {}, dayOf(tick)));
  const locked = fixture(checkpoint({ purse: purse(coins), villageReputation: { anselm: { value: 9 }, rosweth: { value: String(need) } } }));
  assert.equal(locked.submit('a', 'shop.buy', payload('rosweth', earned)).reason, 'locked');
  const f = fixture(checkpoint({ purse: purse(coins), villageReputation: { rosweth: { value: need } } }));
  assert.deepEqual(f.view('rosweth', 'a'), f.view('rosweth', 'b'));
  assert.equal(f.view('rosweth').buy.find((offer) => offer.itemId === earned).locked, false);
  assert.equal(f.submit('b', 'shop.buy', payload('rosweth', earned)).accepted, true);
  assert.equal(f.sim.readState().records.purse.main.coins, coins - itemDef(earned).buy);
});

test('Handel prüft Stückzahl, Angebot und eigenen Bestand serverseitig', () => {
  const f = fixture(checkpoint({ inventory: { a: { items: { [wheat]: 2 } } } }));
  for (const input of [
    null, [], {}, payload('lotte', wheat, 1000), payload('lotte', wheat, 0), payload('lotte', wheat, '1'),
    payload('lotte', wheat, 1.5), payload('lotte', wheat, NaN), payload('', wheat), payload('lotte', ''),
    { ...payload('lotte', wheat), price: 999 },
  ]) assert.equal(f.submit('a', 'shop.sell', input).reason, 'invalid');
  assert.equal(f.submit('a', 'shop.sell', payload('ole', wheat)).reason, 'not_for_sale');
  assert.equal(f.submit('a', 'shop.buy', payload('ole', '__proto__')).reason, 'not_for_sale');
  assert.equal(f.submit('b', 'shop.sell', payload('lotte', wheat, 2)).reason, 'no_material');
  assert.equal(f.submit('a', 'shop.sell', payload('lotte', wheat, 3)).reason, 'no_material');
  assert.equal(f.submit('a', 'shop.sell', payload('lotte', wheat, 2)).accepted, true);
  assert.deepEqual(f.sim.readState().records.purse, purse(wheatPrice * 2));
  assert.deepEqual(f.sim.readState().records.inventory.a.items, {});
});

test('Alte Tierbestellungen werden in Lindhain weiter ausgeliefert, Tierneukäufe erfolgen beim Händler', () => {
  const cp = checkpoint({
    purse: purse(chickenPrice), calendar: { main: { day: 2 } }, tradeday: { main: { day: 1 } },
    order: { main: { items: { [chicken]: 1 } } }, shipping: { main: { items: { [wheat]: 2 } } },
  });
  const f = fixture(cp);
  const order = { pos: crate, itemId: chicken, count: 1 };
  assert.equal(f.submit('a', 'order.place', order).reason, 'not_for_sale');
  assert.equal(f.submit('a', 'order.place', { ...order, itemId: mint }).accepted, true);
  f.sim.step(1 / 20, {});
  assert.equal(f.submit('a', 'order.collect', { pos: crate }).accepted, true);
  assert.deepEqual(f.sim.readState().records.inventory.a.items, { [chicken]: 1, [mint]: 1 });
  assert.equal(f.sim.readState().records.purse.main.coins, chickenPrice + 2 * wheatPrice - itemDef(mint).buy);
  assert.equal(f.sim.readState().records.order?.main, undefined);

  const old = fixture(cp, { villages: null });
  assert.deepEqual(orderCatalog(null), CATALOG);
  assert.equal(old.submit('a', 'order.place', order).accepted, true);
  assert.equal(old.submit('a', 'shop.buy', payload('ole', chicken)).reason, 'nothing_there');
});
