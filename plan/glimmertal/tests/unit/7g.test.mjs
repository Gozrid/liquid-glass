// 7G · Küche, Werkzeug und Vorkommen — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/7g.test.mjs
// Vertrag: technik.md 16.5, dazu 11.2 (Energie) und 11.5 (Herstellen und Verkaufen), Läden aus Abschnitt 12.
//
// Prüftor aus auftraege/phase-7/7g.md:
//   · Jedes Gericht ist aus erhältlichen Zutaten herstellbar (Kette bis zu Saat, Tier, Laden oder Vorkommen).
//   · Jede Stärke wirkt bis until und endet danach, auch nach Speichern und Laden.
//   · Essen am Tisch gibt beiden den Bonus einmal, ohne Tisch keinen.
//   · Jede Werkzeugstufe ist in einer Welt des Generators 1 erreichbar.
//   · Graben verbraucht Kraft nach Tabelle, selbst gesetzte Blöcke nicht, ohne Kraft ändert sich nichts.
//   · Wiederholte Aktions-ID verbraucht nichts doppelt. Gastgerät und Gastgeberin kommen zum selben Stand.
//   · Messwert: Kraftverlauf eines Mustertages mit 40 gegrabenen Blöcken, einem Feld und zwei Mahlzeiten (Hofpaar aus
//     fixtures/jahr.mjs, echter Hof, beide Geräte).
// Das Tempo wirkt in sim/movement.js über stepActor(…, tempo). Den Aufruf in sim/actions.js schließt die Integration an
// (BERICHT 7G). Bis dahin prüft „Tempo in der Simulation“ eine Kopie der App unter os.tmpdir(), in der genau diese
// Zeile eingesetzt ist. Steht sie schon in sim/actions.js, wird nichts ersetzt.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APPS, mod } from '../lib.mjs';
import { Hofpaar, startWorld, groundAround, nearBlock, codec, codecOptions } from '../fixtures/jahr.mjs';

const R = await import(mod('glimmer/content/recipes.js'));
const { ITEMS, itemDef } = await import(mod('glimmer/content/items.js'));
const { CROPS, ANIMALS } = await import(mod('glimmer/content/farm.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { WORLD, worldPlaces } = await import(mod('glimmer/content/catalog.js'));
const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const C = await import(mod('glimmer/sim/crafting.js'));
const M = await import(mod('glimmer/sim/movement.js'));
const B = await import(mod('glimmer/sim/building.js'));
const { tickAt, energyOf, timeOf } = await import(mod('glimmer/sim/clock.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { applyDeltas } = await import(mod('glimmer/state.js'));

const blocks = createBlocks();
const physics = { moveBody, BODY, raycast };
const RULES = { ...baseRules, ...C.craftRules };
const CONFIG = { reach: 5, tickRate: 20 };

function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, canon(v[k])]));
  return v;
}
const json = (v) => JSON.stringify(canon(v));

// ---------------------------------------------------------------------------
// Prüfwelt: Generator 0, alle Blöcke als Ortsauflage (gewachsen, keine Spieleränderung)
// ---------------------------------------------------------------------------
const NATURAL = {
  'block.grass': [1, 1, 6], 'block.dirt': [2, 1, 6], 'block.sand': [3, 1, 6], 'block.gravel': [4, 1, 6], 'block.stone': [5, 1, 6],
  'block.ore_copper': [1, 1, 7], 'block.ore_iron': [2, 1, 7], 'block.ore_glimmer': [3, 1, 7], 'block.log': [4, 1, 7],
  'block.plank': [5, 1, 7], 'block.leaves': [6, 1, 6], 'block.table': [3, 1, 1],
  'block.skystone': [1, 1, 5], 'block.former_stone': [2, 1, 5],
};
const FAR_TABLE = [9, 1, 9];
const PLACE = (() => {
  const palette = ['block.air', ...new Set(['block.stone', ...Object.keys(NATURAL)])];
  const cells = [];
  for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) cells.push([x, 0, z, 1]);
  for (const [id, pos] of Object.entries(NATURAL)) cells.push([...pos, palette.indexOf(id)]);
  cells.push([...FAR_TABLE, palette.indexOf('block.table')]);
  return { format: 1, id: 'probe-7g', name: 'Prüffeld 7G', size: [12, 4, 12], palette, cells, anchors: [] };
})();
const META = { seed: 7, generator: 0, bounds: { min: [-16, 0, -16], max: [32, 16, 32] } };
const POS = { a: [3.5, 1, 3.5], b: [2.5, 1, 2.5] };
const START = tickAt(1, 8);

function checkpoint({ records = {}, pos = POS, tick = START } = {}) {
  return {
    format: 1, generator: META.generator, worldId: 'w-7g', seed: META.seed, bounds: META.bounds, rev: 0,
    places: [{ origin: [0, 0, 0], place: structuredClone(PLACE) }], blockEdits: [],
    actors: Object.fromEntries(Object.entries(pos).map(([id, p], i) => [id, { id, slot: i + 1, pos: [...p], yaw: 0, pitch: 0 }])),
    clock: { tick }, records: structuredClone(records), lastActions: {},
  };
}

function device(cp, rules = RULES, sim = { createSimulation }) {
  const world = createWorld({ meta: META, places: cp.places, blocks, edits: cp.blockEdits });
  return { world, sim: sim.createSimulation({ world, state: cp, rules, config: CONFIG, physics, blocks }) };
}

/** Gastgeberin mit Aktionszählern, Protokoll und Abgleich mit Gastgerät und reinem Nachspielen. */
function host(opts = {}) {
  const cp = checkpoint(opts);
  const { world, sim } = device(cp);
  const ids = {};
  const deltas = [];
  const h = {
    sim, world, cp, deltas,
    submit(actorId, kind, payload, actionId = (ids[actorId] = (ids[actorId] ?? 0) + 1)) {
      const out = sim.submitAction({ actorId, actionId, kind, payload });
      if (out.delta) deltas.push(out.delta);
      return out;
    },
    act: (actorId, kind, payload) => h.submit(actorId, kind, payload).result,
    ok(actorId, kind, payload) {
      const r = h.act(actorId, kind, payload);
      assert.equal(r.reason, null, `${kind} ${JSON.stringify(payload)} abgelehnt: ${r.reason}`);
      return r;
    },
    state: () => sim.readState(),
    records: (c) => sim.readState().records[c],
    energy: (id) => energyOf(sim.readState(), id).value,
    inv: (id) => sim.readState().records.inventory?.[id]?.items ?? {},
    steps(n, inputs = {}) {
      for (let i = 0; i < n; i++) for (const { delta } of sim.step(1 / 20, inputs).deltas) deltas.push(delta);
    },
    flush() { const d = sim.flush(); if (d) deltas.push(d); },
    replay() {
      h.flush();
      const guest = device(cp, {}).sim;
      for (const d of deltas) assert.equal(guest.applyDelta(structuredClone(d)).applied, true);
      assert.equal(json(guest.readState()), json(sim.readState()), 'Gastgerät');
      assert.equal(json(applyDeltas(cp, deltas.map((d) => structuredClone(d)))), json(sim.readState()), 'reines Nachspielen');
    },
  };
  return h;
}
const inv = (actor, items) => ({ [actor]: { items } });
const energy = (a, b = 100) => ({ a: { value: a, max: 100 }, b: { value: b, max: 100 } });

// ---------------------------------------------------------------------------
// Tabellen
// ---------------------------------------------------------------------------
const FOODS = R.GOODS.filter((g) => g.kind === 'food');
const BUFFED = FOODS.filter((f) => f.buff);

test('Tabellen: 60 Gerichte, davon 18 mit Stärke, DISHES ergibt Gegenstand und Rezept', () => {
  assert.equal(FOODS.length, 60);
  assert.equal(R.DISHES.length, 44);
  assert.deepEqual(Object.fromEntries(R.BUFF_KINDS.map((k) => [k, BUFFED.filter((f) => f.buff.kind === k).length])), { speed: 6, light: 6, stamina: 6 });
  for (const d of R.DISHES) {
    const def = itemDef(`item.food.${d.id}`);
    assert.ok(def && def.kind === 'food' && def.energy === d.energy && def.sell === d.sell, d.id);
    const recipe = R.recipeOf(`recipe.food.${d.id}`);
    assert.ok(recipe, d.id);
    assert.deepEqual(recipe.out, { [def.id]: 1 });
    assert.equal(recipe.station, d.station);
    assert.equal(recipe.days ?? 0, d.days);
    if (d.buff) {
      assert.ok(Object.isFrozen(def.buff) && R.BUFF_KINDS.includes(def.buff.kind), d.id);
      assert.ok(Number.isSafeInteger(def.buff.ticks) && def.buff.ticks >= 2400 && def.buff.ticks <= 9600, d.id);
    } else assert.equal(def.buff, undefined, d.id);
  }
  // Die 16 Gerichte des Basis-Commits stehen unverändert vorn, alle neuen dahinter.
  assert.deepEqual(FOODS.slice(0, 16).map((f) => f.id), ['carrot_soup', 'spring_salad', 'potato_pancake', 'strawberry_cake', 'herb_tea',
    'tomato_soup', 'corn_bread', 'sunflower_bread', 'pumpkin_bread', 'beet_stew', 'leek_pie', 'sauerkraut', 'kale_potatoes',
    'lambs_lettuce_egg', 'honey_milk', 'goat_cheese'].map((n) => `item.food.${n}`));
  // Werkzeuge: hoe und can wie im Basis-Commit vorn, dahinter Spitzhacke und Axt je Stufe
  assert.deepEqual(R.TOOLS.slice(8).map((t) => [t.id, t.kind, t.tier, t.power]), [
    ...R.TIERS.map((tier, i) => [`item.tool.pick.${tier}`, 'pick', tier, i + 1]),
    ...R.TIERS.map((tier, i) => [`item.tool.axe.${tier}`, 'axe', tier, i + 1])]);
  for (const t of R.TOOLS) assert.equal(itemDef(t.id)?.kind, 'tool', t.id);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length, 'Kennungen eindeutig');
  assert.equal(itemDef('item.ingot.glimmer')?.kind, 'material');
});

// ---------------------------------------------------------------------------
// Erreichbarkeit: Generator 1, Läden, Saat und Tiere
// ---------------------------------------------------------------------------
/** Blöcke, die das Gelände des Generators 1 hergibt (ohne Orte): Stichprobe über die ganze Welt. */
function generatorBlocks() {
  const world = createWorld({ meta: { seed: 230, generator: 1, bounds: WORLD.bounds }, places: [], blocks });
  const found = new Set();
  const { min, max } = WORLD.bounds;
  for (let x = min[0]; x < max[0]; x += 6) for (let z = min[2]; z < max[2]; z += 6) {
    for (let y = min[1]; y < max[1]; y++) { const id = world.getBlock(x, y, z); if (id !== 'block.air') found.add(id); }
  }
  return found;
}

/** Was aus den Quellen über Rezepte (mit Stationen, die selbst erreichbar sind) entsteht. */
function closure(start) {
  const have = new Set(start);
  for (let changed = true; changed;) {
    changed = false;
    for (const r of R.RECIPES) {
      if (Object.keys(r.out).every((id) => have.has(id))) continue;
      if (r.station !== null && !have.has(R.stationBlock(r.station))) continue;
      if (!Object.keys(r.in).every((id) => have.has(id))) continue;
      for (const id of Object.keys(r.out)) have.add(id);
      changed = true;
    }
  }
  return have;
}

const SHOP_BUY = new Set(Object.values(R.SHOPS).flatMap((s) => s.buy.map((o) => o.itemId)));
const FARM = (() => {
  // Saat aus Katalog oder Laden ergibt Ernte, Tiere aus Katalog oder Laden ergeben ihre Produkte. Bienenstock: Honig.
  const out = new Set();
  const buyable = new Set([...R.CATALOG, ...SHOP_BUY]);
  for (const c of CROPS) if (buyable.has(c.seed)) out.add(c.produce);
  for (const a of ANIMALS) if (buyable.has(`item.animal.${a.id.split('.').pop()}`) || buyable.has(`item.animal.${a.id}`)) out.add(a.product);
  out.add('item.honey');
  return out;
})();

test('Jede Werkzeugstufe ist in einer Welt des Generators 1 erreichbar, auch ohne Erz in der Landschaft', () => {
  const terrain = generatorBlocks();
  assert.deepEqual([...terrain].sort(), ['block.grass', 'block.stone'], 'Generator 1: Gras auf Stein, kein Erz, kein Holz');
  // Die Läden stehen in Lindhain, das jede Welt mit Generator 1 trägt (neu angelegt oder über playablePlaces, technik.md 12).
  assert.ok(worldPlaces().some(({ place }) => place.id === 'lindhain'));
  const start = [...terrain, ...SHOP_BUY, ...R.CATALOG, ...FARM, ...Object.keys(WORLD.startItems), ...Object.keys(WORLD.kit.each), ...Object.keys(WORLD.kit.shared)];
  const have = closure(start);
  for (const t of R.TOOLS) assert.ok(have.has(t.id), `${t.id} erreichbar`);
  // Woher die Rohstoffe kommen, wenn die Welt keine Vorkommen hat
  const seller = (id) => Object.entries(R.SHOPS).filter(([, s]) => s.buy.some((o) => o.itemId === id)).map(([p]) => p);
  assert.deepEqual(seller('block.log'), ['jorin']);
  assert.deepEqual(seller('block.ore_copper'), ['brannik']);
  assert.deepEqual(seller('block.ore_iron'), ['brannik', 'fabius']);
  assert.deepEqual(seller('block.ore_glimmer'), ['fabius']);
  assert.deepEqual(seller('item.ingot.glimmer'), ['brannik']);
  assert.deepEqual(seller('block.brick'), ['brannik']);
  // Ohne Läden bleiben Eisen und Glimmer außer Reichweite: Die Läden tragen die Vorkommen älterer Höfe.
  const bare = closure([...terrain, ...R.CATALOG, ...FARM]);
  assert.equal(bare.has('item.tool.pick.iron'), false);
  // Jede Stufe hat ein Rezept an Werkbank oder Schmiede (Holz ohne Erz, die anderen aus Barren)
  for (const kind of ['pick', 'axe']) for (const tier of R.TIERS) {
    const r = R.RECIPES.find((x) => x.out[`item.tool.${kind}.${tier}`]);
    assert.equal(r.station, tier === 'wood' ? 'workbench' : 'forge', `${kind} ${tier}`);
  }
  assert.deepEqual(R.recipeOf('recipe.ingot.glimmer').in, { 'block.ore_glimmer': 2 });
  assert.equal(R.recipeOf('recipe.ingot.glimmer').station, 'forge');
  assert.deepEqual(R.recipeOf('recipe.plank.workbench').in, { 'block.log': 1 });
});

test('Jedes Gericht ist aus erhältlichen Zutaten herstellbar (Saat, Tier, Laden oder Vorkommen)', () => {
  const have = closure([...generatorBlocks(), ...SHOP_BUY, ...R.CATALOG, ...FARM, ...Object.keys(WORLD.kit.shared)]);
  for (const f of FOODS) assert.ok(have.has(f.id), `${f.id} herstellbar`);
  // Zutaten neuer Gerichte: Ernte, Tierprodukte, Honig, Mehl und Ziegenkäse, alles vom Hof
  const raw = new Set([...FARM, 'item.flour', 'item.food.goat_cheese']);
  for (const d of R.DISHES) for (const id of Object.keys(d.input)) assert.ok(raw.has(id), `${d.id}: ${id}`);
  // Keine Verkaufsschleife: Kaufpreis im Laden mindestens so hoch wie der Verkaufswert dessen, was daraus entsteht
  const price = (id) => Math.min(...Object.values(R.SHOPS).flatMap((s) => s.buy.filter((o) => o.itemId === id).map((o) => o.price ?? itemDef(id)?.buy)));
  assert.ok(2 * price('block.ore_copper') >= itemDef('item.ingot.copper').sell);
  assert.ok(2 * price('block.ore_iron') >= itemDef('item.ingot.iron').sell);
  assert.ok(2 * price('block.ore_glimmer') >= itemDef('item.ingot.glimmer').sell);
  assert.ok(price('item.ingot.glimmer') >= itemDef('item.ingot.glimmer').sell);
});

// ---------------------------------------------------------------------------
// Graben kostet Kraft
// ---------------------------------------------------------------------------
test('digCost: Tabelle je Block und Stufe, Ausdauer halbiert auf Viertel, Baustoffe frei', () => {
  const TOOL = (kind, i) => (i === 0 ? {} : { [`item.tool.${kind}.${R.TIERS[i - 1]}`]: 1 });
  for (const [id, row] of Object.entries(R.DIG)) {
    assert.equal(row.cost.length, 5, id);
    for (let i = 0; i < 5; i++) {
      assert.equal(R.digCost(id, { items: TOOL(row.tool, i) }), row.cost[i], `${id} Stufe ${i}`);
      assert.equal(R.digCost(id, { items: TOOL(row.tool, i) }, true), Math.floor(row.cost[i] * 2) / 4, `${id} Stufe ${i} Ausdauer`);
      assert.equal(row.cost[i] * 4, Math.round(row.cost[i] * 4), 'Vierteln');
      if (i) assert.ok(row.cost[i] <= row.cost[i - 1], `${id}: bessere Stufe kostet nie mehr`);
    }
    // Das falsche Werkzeug hilft nicht
    const other = row.tool === 'pick' ? 'axe' : 'pick';
    assert.equal(R.digCost(id, { items: TOOL(other, 4) }), row.cost[0], `${id} mit ${other}`);
  }
  for (const id of ['block.plank', 'block.cobble', 'block.brick', 'block.glass', 'block.table', 'block.leaves', 'block.lantern', 'block.former_stone', 'block.nope', null]) {
    assert.equal(R.digCost(id, { items: {} }), 0, String(id));
  }
  // Die beste Stufe im Inventar zählt
  assert.equal(R.digCost('block.stone', { items: { 'item.tool.pick.wood': 1, 'item.tool.pick.iron': 1 } }), R.DIG['block.stone'].cost[3]);
});

test('block.remove: gewachsene Blöcke kosten Kraft nach Tabelle, mit jedem Werkzeug, Ausdauer und Baustoffe', () => {
  for (const [id, pos] of Object.entries(NATURAL)) {
    const row = R.DIG[id];
    for (let i = 0; i < (row ? 5 : 1); i++) {
      for (const stamina of [false, true]) {
        const items = i === 0 ? {} : { [`item.tool.${row.tool}.${R.TIERS[i - 1]}`]: 1 };
        const buff = stamina ? { a: { kind: 'stamina', until: START + 10 } } : {};
        const h = host({ records: { inventory: inv('a', items), energy: energy(50), buff } });
        // Korrekturen H1: Eisen- und Glimmererz brechen erst ab ihrer Spitzhacke (alle Fälle in unit/k22.test.mjs)
        if (R.oreTool(id, { items })) { assert.equal(h.act('a', 'block.remove', { pos }).reason, 'no_tool'); assert.equal(h.energy('a'), 50); continue; }
        h.ok('a', 'block.remove', { pos });
        const want = row ? R.digCost(id, { items }, stamina) : 0;
        assert.equal(50 - h.energy('a'), want, `${id} Stufe ${i}${stamina ? ' mit Ausdauer' : ''}`);
        assert.equal(h.world.getBlock(...pos), 'block.air');
        assert.equal(h.inv('a')[id], 1);
        const records = h.deltas.at(-1).records.map((r) => r.collection);
        assert.equal(records.includes('energy'), want > 0, `${id}: Energiedatensatz nur bei Kosten`);
        if (i === 0 && !stamina) h.replay();
      }
    }
  }
  // Abgelaufene Ausdauer wirkt nicht mehr
  const h = host({ records: { energy: energy(50), buff: { a: { kind: 'stamina', until: START } } } });
  h.ok('a', 'block.remove', { pos: NATURAL['block.stone'] });
  assert.equal(50 - h.energy('a'), R.DIG['block.stone'].cost[0]);
});

test('block.remove: selbst gesetzte Blöcke bleiben frei, auch an einer gegrabenen Stelle', () => {
  const stone = NATURAL['block.stone'];
  const h = host({ records: { inventory: inv('a', { 'block.stone': 2, 'block.ore_glimmer': 1 }), energy: energy(50) } });
  const price = (pos) => B.digEnergy({ world: h.world, state: h.state() }, 'a', pos);
  assert.equal(price(stone), 2);
  assert.equal(price(NATURAL['block.plank']), 0);
  assert.equal(price([0, 5, 0]), 0, 'Luft');
  h.ok('a', 'block.remove', { pos: stone });
  assert.equal(h.energy('a'), 50 - 2);
  h.ok('a', 'block.set', { pos: stone, blockId: 'block.stone' });
  assert.equal(price(stone), 0, 'selbst gesetzt');
  h.ok('a', 'block.remove', { pos: stone });
  assert.equal(h.energy('a'), 48, 'wieder gesetzter Stein ist frei');
  const free = [4, 1, 5];
  h.ok('a', 'block.set', { pos: free, blockId: 'block.ore_glimmer' });
  h.ok('a', 'block.remove', { pos: free });
  assert.equal(h.energy('a'), 48, 'gesetztes Glimmererz ist frei');
  h.replay();
});

test('block.remove: ohne Kraft lehnt die Regel mit no_energy ab und nichts ändert sich', () => {
  const h = host({ records: { inventory: inv('a', { 'item.tool.pick.wood': 1 }), energy: energy(0.75) } });
  const before = h.state();
  const r = h.act('a', 'block.remove', { pos: NATURAL['block.stone'] });
  assert.equal(r.reason, 'no_energy');
  const after = h.state();
  assert.deepEqual({ ...after, rev: 0, lastActions: {} }, { ...before, rev: 0, lastActions: {} }, 'nur lastActions wächst');
  assert.equal(h.world.getBlock(...NATURAL['block.stone']), 'block.stone');
  // Was weniger kostet, geht noch; Baustoffe gehen immer
  h.ok('a', 'block.remove', { pos: NATURAL['block.grass'] });
  assert.equal(h.energy('a'), 0.5);
  h.ok('a', 'block.remove', { pos: NATURAL['block.dirt'] });
  h.ok('a', 'block.remove', { pos: NATURAL['block.sand'] });
  assert.equal(h.energy('a'), 0);
  assert.equal(h.act('a', 'block.remove', { pos: NATURAL['block.gravel'] }).reason, 'no_energy');
  h.ok('a', 'block.remove', { pos: NATURAL['block.plank'] });
  h.ok('a', 'block.remove', { pos: NATURAL['block.leaves'] });
  h.ok('a', 'block.remove', { pos: NATURAL['block.table'] });
  assert.equal(h.energy('a'), 0);
  h.replay();
});

test('Wiederholte Aktions-ID verbraucht nichts doppelt', () => {
  const h = host({ records: { inventory: inv('a', { 'item.tool.pick.copper': 1 }), energy: energy(50) } });
  const first = h.submit('a', 'block.remove', { pos: NATURAL['block.ore_iron'] }, 7);
  assert.equal(first.result.accepted, true);
  const again = h.submit('a', 'block.remove', { pos: NATURAL['block.ore_iron'] }, 7);
  assert.equal(again.delta, null);
  assert.deepEqual(again.result, first.result);
  assert.equal(h.energy('a'), 50 - R.DIG['block.ore_iron'].cost[2]);
  assert.equal(h.inv('a')['block.ore_iron'], 1);
  const eat = h.submit('b', 'food.eat', { itemId: 'item.food.mint_tea' }, 3);
  assert.equal(eat.result.reason, 'no_material');
  h.replay();
});

// ---------------------------------------------------------------------------
// Gerichte, Stärken und Tisch
// ---------------------------------------------------------------------------
const TEA = 'item.food.mint_tea', GOLD = 'item.food.golden_tea', STEW = 'item.food.miner_stew', SOUP = 'item.food.carrot_soup';

test('Stärke: buff[actorId] = { kind, until }, wirkt bis until, die neuere ersetzt die ältere, Gerichte ohne Stärke lassen sie stehen', () => {
  const h = host({ records: { inventory: inv('a', { [TEA]: 1, [GOLD]: 1, [SOUP]: 1, [STEW]: 1 }), energy: energy(20) } });
  const tick = h.state().clock.tick;
  h.ok('a', 'food.eat', { itemId: TEA });
  const tea = itemDef(TEA);
  assert.deepEqual(h.records('buff'), { a: { kind: 'speed', until: tick + tea.buff.ticks } });
  assert.equal(h.energy('a'), 20 + tea.energy);
  const rec = h.state().records;
  assert.deepEqual(C.buffOf(rec, 'a', tick + tea.buff.ticks - 1), { kind: 'speed', until: tick + tea.buff.ticks });
  assert.equal(C.buffOf(rec, 'a', tick + tea.buff.ticks), null, 'endet bei until');
  assert.equal(C.buffOf(rec, 'b', tick), null);
  assert.equal(M.tempoOf(rec, 'a', tick + 1), M.TEMPO_BUFF);
  assert.equal(M.tempoOf(rec, 'a', tick + tea.buff.ticks), 1);
  assert.equal(C.buffLight(rec, 'a', tick), null);
  h.steps(10);
  h.flush();
  h.ok('a', 'food.eat', { itemId: SOUP });
  assert.equal(h.records('buff').a.kind, 'speed', 'Gericht ohne Stärke ändert nichts');
  h.ok('a', 'food.eat', { itemId: GOLD });
  const now = h.state().clock.tick;
  assert.deepEqual(h.records('buff'), { a: { kind: 'light', until: now + itemDef(GOLD).buff.ticks } }, 'neuere ersetzt ältere');
  assert.deepEqual(C.buffLight(h.state().records, 'a', now), C.BUFF_LIGHT);
  assert.equal(M.tempoOf(h.state().records, 'a', now), 1);
  // Unbekannte oder kaputte Datensätze gelten als keine Stärke
  for (const bad of [{ kind: 'fly', until: now + 9 }, { kind: 'speed', until: 'x' }, { kind: 'speed' }, null]) {
    assert.equal(C.buffOf({ buff: { a: bad } }, 'a', now), null, JSON.stringify(bad));
    assert.equal(M.tempoOf({ buff: { a: bad } }, 'a', now), 1);
  }
  assert.equal(C.buffOf({ buff: { a: { kind: 'speed', until: 9 } } }, '__proto__', 0), null);
  h.replay();
});

test('Stärke: ein Gericht mit Stärke darf man auch satt essen, ohne Stärke bleibt full', () => {
  const h = host({ records: { inventory: inv('a', { [TEA]: 1, [SOUP]: 1 }) } });
  assert.equal(h.act('a', 'food.eat', { itemId: SOUP }).reason, 'full');
  h.ok('a', 'food.eat', { itemId: TEA });
  assert.equal(h.energy('a'), 100);
  assert.equal(h.records('buff').a.kind, 'speed');
  h.replay();
});

test('Stärke endet nach until auch nach Speichern und Laden', () => {
  const h = host({ records: { inventory: inv('a', { [STEW]: 1, 'item.tool.pick.iron': 1 }), energy: energy(20) } });
  h.ok('a', 'food.eat', { itemId: STEW });
  const until = h.records('buff').a.until;
  h.steps(100);
  h.flush();
  const saved = h.state();
  const text = codec.encodeWorld(saved);
  const loaded = codec.decodeWorld(text, { blocks, validatePlace: codecOptions.validatePlace });
  assert.equal(json(loaded.records), json(saved.records));
  assert.equal(loaded.clock.tick, saved.clock.tick);
  const again = device(loaded).sim;
  const tick = again.readState().clock.tick;
  assert.deepEqual(C.buffOf(again.readState().records, 'a', tick), { kind: 'stamina', until });
  // Graben nach dem Laden: die Hälfte, bis die Uhr until erreicht
  let actionId = saved.lastActions.a.actionId;
  const dig = (pos) => again.submitAction({ actorId: 'a', actionId: ++actionId, kind: 'block.remove', payload: { pos } });
  let before = energyOf(again.readState(), 'a').value;
  dig(NATURAL['block.ore_iron']);
  assert.equal(before - energyOf(again.readState(), 'a').value, R.DIG['block.ore_iron'].cost[3] / 2);
  again.setClock(until);
  again.step(1 / 20, {});
  assert.equal(C.buffOf(again.readState().records, 'a', until), null);
  before = energyOf(again.readState(), 'a').value;
  dig(NATURAL['block.ore_glimmer']);
  assert.equal(before - energyOf(again.readState(), 'a').value, R.DIG['block.ore_glimmer'].cost[3], 'nach until volle Kosten');
});

test('Essen am Tisch: beide in Reichweite desselben Tischs erhalten den Bonus einmal, ohne Tisch keinen', () => {
  const both = { inventory: { a: { items: { [SOUP]: 3 } }, b: { items: { [SOUP]: 3 } } }, energy: energy(10, 10) };
  const e = itemDef(SOUP).energy;
  const table = NATURAL['block.table'].join(',');
  // Am Tisch
  const h = host({ records: both });
  h.ok('a', 'food.eat', { itemId: SOUP });
  assert.equal(h.records('meal').a.table, table);
  h.steps(50);
  h.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.energy('a'), h.energy('b')], [10 + e + C.SHARED_BONUS, 10 + e + C.SHARED_BONUS]);
  h.ok('a', 'food.eat', { itemId: SOUP });
  h.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.energy('a'), h.energy('b')], [10 + 2 * e + C.SHARED_BONUS, 10 + 2 * e + C.SHARED_BONUS], 'einmal am Tag');
  h.replay();
  // Ohne Tisch: beide stehen beieinander, aber kein Tisch in Reichweite
  const far = { a: [20.5, 1, 20.5], b: [21.5, 1, 20.5] };
  const n = host({ records: both, pos: far });
  n.ok('a', 'food.eat', { itemId: SOUP });
  n.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([n.energy('a'), n.energy('b')], [10 + e, 10 + e], 'kein Bonus ohne Tisch');
  assert.equal(n.records('meal').a.table, undefined);
  n.replay();
  // Verschiedene Tische: a am nahen, b am fernen Tisch
  const split = host({ records: both, pos: { a: [3.5, 1, 3.5], b: [9.5, 1, 7.5] } });
  split.ok('a', 'food.eat', { itemId: SOUP });
  split.ok('b', 'food.eat', { itemId: SOUP });
  assert.equal(split.records('meal').b.table, FAR_TABLE.join(','));
  assert.deepEqual([split.energy('a'), split.energy('b')], [10 + e, 10 + e], 'verschiedene Tische');
  // pos wählt einen bestimmten Tisch in Reichweite, ein Feld ohne Tisch fällt auf den nächsten zurück
  const pick = host({ records: both });
  pick.ok('a', 'food.eat', { itemId: SOUP, pos: [5, 1, 7] });
  assert.equal(pick.records('meal').a.table, table);
  assert.equal(pick.act('a', 'food.eat', { itemId: SOUP, pos: [1, 2] }).reason, 'invalid');
});

// ---------------------------------------------------------------------------
// Tempo
// ---------------------------------------------------------------------------
test('stepActor: tempo wirkt nur auf das Gehen, auf 1 bis TEMPO_MAX begrenzt', () => {
  const { world } = device(checkpoint());
  const walk = (tempo, n = 20) => {
    let actor = { id: 'a', slot: 1, pos: [1.5, 1, 10.5], yaw: -Math.PI / 2, pitch: 0 };
    let motion = { vel: [0, 0, 0], onGround: true };
    for (let i = 0; i < n; i++) ({ actor, motion } = M.stepActor(world, physics, actor, motion, { forward: 1 }, 1 / 20, tempo));
    return actor.pos[0] - 1.5;
  };
  const base = walk(1);
  assert.ok(Math.abs(base - M.WALK_SPEED) < 1e-9, `${base}`);
  assert.ok(Math.abs(walk(M.TEMPO_BUFF) - M.WALK_SPEED * M.TEMPO_BUFF) < 1e-9);
  assert.equal(walk(undefined), base);
  assert.equal(walk(0.2), base, 'nie langsamer');
  assert.equal(walk(NaN), base);
  assert.ok(Math.abs(walk(5, 10) - M.WALK_SPEED * M.TEMPO_MAX / 2) < 1e-9, 'höchstens TEMPO_MAX');
});

/** Eine Kopie der App, in der sim/actions.js den Tempofaktor wie im Bericht beschrieben übergibt. */
function patchedApp() {
  const IMPORT = "import { stepActor, MAX_DT } from './movement.js';";
  const CALL = 'const next = stepActor(world, physics, live.actors[id], motionOf(id), input, h);';
  const src = fs.readFileSync(path.join(APPS, 'glimmer/sim/actions.js'), 'utf8');
  if (src.includes('tempoOf(')) return { createSimulation, patched: false };
  assert.ok(src.includes(IMPORT) && src.includes(CALL), 'Anschlussstellen in sim/actions.js unverändert');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-7g-'));
  fs.cpSync(path.join(APPS, 'glimmer'), path.join(tmp, 'glimmer'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'glimmer/sim/actions.js'), src
    .replace(IMPORT, "import { stepActor, tempoOf, MAX_DT } from './movement.js';")
    .replace(CALL, 'const next = stepActor(world, physics, live.actors[id], motionOf(id), input, h, tempoOf(S.records, id, live.tick));'));
  return { url: pathToFileURL(path.join(tmp, 'glimmer/sim/actions.js')).href, tmp, patched: true };
}

test('Tempo in der Simulation: schneller bis until, danach normal, Gastgerät mit demselben Stand', async () => {
  const app = patchedApp();
  const A = app.patched ? await import(app.url) : { createSimulation };
  try {
    // Die Kopie lädt eigene Regeln, damit Simulation und Regeln dieselben Module teilen.
    const rules = app.patched ? { ...(await import(app.url)).baseRules, ...(await import(pathToFileURL(path.join(app.tmp, 'glimmer/sim/crafting.js')).href)).craftRules } : RULES;
    const cp = checkpoint({ records: { inventory: inv('a', { [TEA]: 1 }), energy: energy(20) }, pos: { a: [1.5, 1, 10.5], b: [1.5, 1, 1.5] } });
    const hostDev = device(cp, rules, A);
    const guestDev = device(cp, {}, A);
    const deltas = [];
    const send = (d) => { if (d) { deltas.push(d); assert.equal(guestDev.sim.applyDelta(structuredClone(d)).applied, true); } };
    const sim = hostDev.sim;
    const go = { a: { yaw: -Math.PI / 2, forward: 1 } };
    const x = () => sim.readState().actors.a.pos[0];
    const run = (n) => { const from = x(); for (let i = 0; i < n; i++) sim.step(1 / 20, go); send(sim.flush()); return x() - from; };
    const plain = run(10);
    assert.ok(Math.abs(plain - M.WALK_SPEED / 2) < 1e-6, `ohne Stärke ${plain}`);
    const out = sim.submitAction({ actorId: 'a', actionId: 1, kind: 'food.eat', payload: { itemId: TEA } });
    send(out.delta);
    const until = sim.readState().records.buff.a.until;
    // Zurück an den Start, damit die Strecke frei bleibt
    const fast = run(10);
    assert.ok(Math.abs(fast - M.WALK_SPEED * M.TEMPO_BUFF / 2) < 1e-6, `mit Stärke ${fast}`);
    sim.setClock(until);
    sim.step(1 / 20, {});
    send(sim.flush());
    const after = run(10);
    assert.ok(Math.abs(after - M.WALK_SPEED / 2) < 1e-6, `nach until ${after}`);
    assert.equal(json(guestDev.sim.readState()), json(sim.readState()), 'Gastgerät');
    assert.equal(json(applyDeltas(cp, deltas)), json(sim.readState()), 'reines Nachspielen');
  } finally {
    if (app.tmp) fs.rmSync(app.tmp, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// Messwert: Mustertag am echten Hof, beide Geräte
// ---------------------------------------------------------------------------
const below = ([x, y, z]) => [x, y - 1, z];
const key = (pos) => pos.join(',');

async function musterTag(mock, { tools }) {
  const state = startWorld(mock);
  const [a] = Object.values(state.actors).sort((p, q) => p.slot - q.slot).map((actor) => actor.id);
  const items = state.records.inventory[a].items;
  items[STEW] = 1;
  items['item.food.potato_pancake'] = 1;
  items['item.seed.carrot'] = 9;
  if (tools) Object.assign(items, { 'item.tool.pick.wood': 1, 'item.tool.axe.wood': 1 });
  const pair = new Hofpaar(state);
  pair.step();
  const curve = [];
  const note = (what) => curve.push({ what, tick: pair.tick, energy: energyOf(pair.state, a).value });
  note('Morgen');
  const claimed = new Set();
  const spawnGround = below(pair.anchor('spawn.1'));
  const brook = below(pair.anchor('brook'));
  const source = nearBlock(pair, 'block.water', pair.anchor('brook'));
  const field = groundAround(pair, brook, 17).filter((pos) => !pair.water.near(pos, 3)).slice(0, 9);
  for (const pos of field) claimed.add(key(pos));
  const ground = groundAround(pair, spawnGround, 12).filter((pos) => !claimed.has(key(pos)) && (pos[0] + pos[2]) % 2 === 0);
  const dug = {};
  const dig = (pos) => {
    const id = pair.block(pos);
    // Nie auf der Zelle stehen, die gleich fehlt: Eine Grube zwei tief verlässt die Figur nicht mehr.
    const target = pos.map((v) => v + 0.5);
    pair.route(a, (at) => Math.hypot(at[0] - target[0], at[1] + 1.6 - target[1], at[2] - target[2]) < 4.9
      && !(Math.floor(at[0]) === pos[0] && Math.floor(at[2]) === pos[2]));
    pair.act(a, 'block.remove', { pos });
    dug[id] = (dug[id] ?? 0) + 1;
    note(`Abbau ${id}`);
  };
  // Vormittag: 20 Blöcke Boden, je zehn Gruben zwei tief
  for (const pos of ground.slice(0, 10)) { dig(pos); dig(below(pos)); }
  // Feld mit neun Beeten: hacken, säen, gießen
  for (const pos of field) {
    pair.use(a, 'farm.till', { pos });
    pair.use(a, 'farm.sow', { pos, seed: 'item.seed.carrot' });
    if (!(pair.records.can?.[a]?.water > 0)) pair.use(a, 'can.fill', { waterCell: source });
    pair.use(a, 'farm.water', { pos });
    note('Beet');
  }
  pair.act(a, 'food.eat', { itemId: STEW });
  note('Mittag: Bergmannseintopf');
  // Nachmittag: sechs Kupfererz, zwei Stämme, zwölf Blöcke Boden
  for (const pos of pair.placeBlocks('block.ore_copper').slice(0, 6)) dig(pos);
  for (const pos of pair.placeBlocks('block.log').slice(0, 2)) dig(pos);
  for (const pos of ground.slice(10, 16)) { dig(pos); dig(below(pos)); }
  pair.act(a, 'food.eat', { itemId: 'item.food.potato_pancake' });
  note('Abend: Kartoffelpuffer');
  await pair.compare();
  const digs = curve.filter((c) => c.what.startsWith('Abbau')).length;
  return { curve, dug, digs, rejections: pair.rejections, end: curve.at(-1).energy, min: Math.min(...curve.map((c) => c.energy)), hour: timeOf(pair.tick) };
}

test('Messwert: Mustertag mit 40 gegrabenen Blöcken, einem Feld und zwei Mahlzeiten', { timeout: 120000 }, async (t) => {
  const wood = await musterTag(t.mock, { tools: true });
  const hand = await musterTag(t.mock, { tools: false });
  for (const day of [wood, hand]) {
    assert.equal(day.digs, 40);
    assert.deepEqual(day.rejections, {}, 'keine Ablehnung, keine Zwangspause');
    assert.ok(day.min >= 20, `nie unter 20 Kraft (${day.min})`);
  }
  assert.ok(wood.end > hand.end);
  // Verlauf: Kraft nach jeder Aktion, zusammengefasst je Abschnitt des Tages
  const short = (day) => {
    const at = (label) => day.curve.find((c) => c.what.startsWith(label)).energy;
    const beds = day.curve.filter((c) => c.what === 'Beet');
    return { dug: day.dug, min: day.min, end: day.end, morgen: day.curve[0].energy, nachGraben: day.curve[20].energy,
      nachFeld: beds.at(-1).energy, mittag: at('Mittag'), vorAbend: day.curve.at(-2).energy, abend: at('Abend'),
      verlauf: day.curve.map((c) => c.energy).join(' ') };
  };
  t.diagnostic(JSON.stringify({ holz: short(wood), hand: short(hand) }));
});
