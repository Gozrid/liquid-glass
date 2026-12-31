// 2K · Herstellen und Verkaufen — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2k.test.mjs
// Vertrag: technik.md 11.5, Prüftor 11.12 „K“. Eigentümer: K.
//
// Echte Module: content/recipes.js, content/items.js, content/blocks.js, sim/crafting.js, sim/trade.js, sim/actions.js,
// sim/clock.js, sim/inventory.js, world/chunks.js, world/collision.js, state.js.
// Ersatz bis zur Integration (11.12): F liefert die Gegenstände des Hofs (Saat, Ernte, Tierprodukte, Futter, Tiere) mit
// sell und buy parallel. Die Prüfung kopiert die App deshalb in einen Ordner unter os.tmpdir() und legt dort vor
// content/farm.js eine Hülle: Sie reicht alles aus F unverändert weiter und ergänzt in FARM_ITEMS nur, was F noch nicht
// führt (fehlende Kennungen ganz, bestehende nur um fehlende Felder). Mit Fs Lieferung prüft dieselbe Datei die echten
// Preise. Die Regeln lesen Preise wie im Spiel über itemDef aus content/items.js.
// Systeme (S) gibt es am Basis-Commit noch nicht: tradeSystem.run wird hier gefragt, sein Ergebnis wie in 11.2 als
// Revision 'sys.trade' eingespielt. Der Tag (records.calendar.main) kommt als Revision 'sys.day' wie von daySystem.
//
// Jede Folge läuft auf der Gastgeberin (submitAction) und wird am Ende auf einem Gastgerät (applyDelta der Simulation)
// und rein (applyDeltas aus state.js) nachgespielt: alle drei Stände gleich.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { APPS } from '../lib.mjs';

// ---------------------------------------------------------------------------
// Ersatztabelle: Pflichtkennungen aus technik.md 11.1 und 11.3 mit Prüfpreisen
// ---------------------------------------------------------------------------
const CROPS = {
  carrot: ['Möhre', 10, 20], lettuce: ['Salat', 10, 18], potato: ['Kartoffel', 12, 22], strawberry: ['Erdbeere', 20, 15],
  marigold: ['Ringelblume', 15, 25], tomato: ['Tomate', 15, 18], corn: ['Mais', 18, 30], wheat: ['Weizen', 8, 12],
  sunflower: ['Sonnenblume', 20, 35], pumpkin: ['Kürbis', 30, 60], beet: ['Rübe', 14, 28], leek: ['Lauch', 15, 30],
  cabbage: ['Kohl', 18, 35], lambs_lettuce: ['Feldsalat', 14, 25], kale: ['Grünkohl', 15, 30], mint: ['Minze', 12, 10],
};
const PRODUCTS = { 'item.egg': ['Ei', 15], 'item.milk.goat': ['Ziegenmilch', 25], 'item.milk.cow': ['Kuhmilch', 30], 'item.wool': ['Wolle', 40], 'item.honey': ['Honig', 35] };
const ANIMALS = { chicken: ['Huhn', 150], goat: ['Ziege', 300], cow: ['Kuh', 450], sheep: ['Schaf', 350] };
const STUB = [
  ...Object.entries(CROPS).map(([n, [name, buy]]) => ({ id: `item.seed.${n}`, name: `${name}nsaat`.slice(0, 24), color: [200, 160, 90], kind: 'seed', buy })),
  ...Object.entries(CROPS).map(([n, [name, , sell]]) => ({ id: `item.crop.${n}`, name, color: [120, 180, 80], kind: 'crop', sell })),
  ...Object.entries(PRODUCTS).map(([id, [name, sell]]) => ({ id, name, color: [240, 230, 200], kind: 'product', sell })),
  { id: 'item.feed', name: 'Futter', color: [200, 180, 100], kind: 'feed', buy: 4 },
  ...Object.entries(ANIMALS).map(([n, [name, buy]]) => ({ id: `item.animal.${n}`, name, color: [230, 220, 210], kind: 'animal', buy })),
];
/** Pflichtkennungen, die K nennen darf, ohne sie selbst zu führen (11.1, 11.3). */
// Korrekturen H4: dazu die 24 Pflanzen aus 7F. F führt sie selbst mit Preisen, hier stehen nur ihre Kennungen.
const CROPS_7F = ['radish', 'pea', 'tulip', 'chamomile', 'rhubarb', 'cucumber', 'pepper', 'blueberry', 'melon', 'lavender', 'onion', 'parsnip', 'aster', 'sage',
  'spinach', 'brussels', 'snowdrop', 'thyme', 'cherry', 'pear', 'apple', 'glimmerberry', 'starlily', 'moonherb'].map((n) => `item.crop.${n}`);
const REQUIRED = new Set([...STUB.map((i) => i.id), ...CROPS_7F]);
const FARM_RAW = [...STUB.filter((i) => i.kind === 'crop' || i.kind === 'product').map((i) => i.id), ...CROPS_7F];

const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-2k-'));
fs.cpSync(path.join(APPS, 'glimmer'), path.join(TMP, 'glimmer'), { recursive: true });
fs.renameSync(path.join(TMP, 'glimmer/content/farm.js'), path.join(TMP, 'glimmer/content/farm.real.js'));
fs.writeFileSync(path.join(TMP, 'glimmer/content/farm.js'), `// Prüfhülle aus unit/2k.test.mjs: F unverändert, FARM_ITEMS um Fehlendes ergänzt.
export * from './farm.real.js';
import { FARM_ITEMS as REAL } from './farm.real.js';
const STUB = ${JSON.stringify(STUB)};
const deep = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(deep); Object.freeze(v); } return v; };
const have = new Map(REAL.map((i) => [i.id, i]));
const filled = REAL.map((i) => { const s = STUB.find((x) => x.id === i.id); return s ? deep({ ...s, ...i }) : i; });
export const FARM_ITEMS = Object.freeze([...filled, ...STUB.filter((s) => !have.has(s.id)).map(deep)]);
`);
test.after(() => fs.rmSync(TMP, { recursive: true, force: true }));
const tmod = (rel) => pathToFileURL(path.join(TMP, 'glimmer', rel)).href;

const R = await import(tmod('content/recipes.js'));
// 7M: manche Rezepte öffnet erst der Ruf im Dorf (friendRecipeLock). Die Prüfung „jedes Rezept einmal“ gibt dafür den nötigen Ruf.
const { FRIEND_UNLOCKS, RECIPE_GIFTS } = await import(tmod('content/people/unlocks.js'));
const FRIEND_REP = Object.fromEntries(FRIEND_UNLOCKS.filter((u) => u.kind === 'recipe').map((u) => [u.personId, { value: u.reputation }]));
// Korrekturen H5: Aufträge und Nebengeschichten, die Rezepte öffnen
const QUESTS_DONE = Object.fromEntries(['hedda', ...RECIPE_GIFTS.flatMap((g) => g.quest ?? [])].map((id) => [id, { stage: 'completed', day: 1 }]));
const SIDES_DONE = Object.fromEntries(RECIPE_GIFTS.flatMap((g) => g.side ?? []).map((id) => [id, { step: 'frei' }]));
const { ITEMS, itemDef } = await import(tmod('content/items.js'));
const { createBlocks } = await import(tmod('content/blocks.js'));
const { createSimulation, baseRules } = await import(tmod('sim/actions.js'));
const { craftRules, SHARED_WINDOW, SHARED_BONUS } = await import(tmod('sim/crafting.js'));
const { tradeRules, tradeSystem } = await import(tmod('sim/trade.js'));
const { tickAt } = await import(tmod('sim/clock.js'));
const { createWorld } = await import(tmod('world/chunks.js'));
const { moveBody, BODY, raycast } = await import(tmod('world/collision.js'));
const { applyDeltas } = await import(tmod('state.js'));

const blocks = createBlocks();
const physics = { moveBody, BODY, raycast };
const RULES = { ...baseRules, ...craftRules, ...tradeRules };

function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, canon(v[k])]));
  return v;
}
const json = (v) => JSON.stringify(canon(v));

// ---------------------------------------------------------------------------
// Prüfwelt: leere Welt, Steinboden 12 × 12, Stationen und Kisten in Reichweite von a
// ---------------------------------------------------------------------------
const AT = {
  workbench: [5, 1, 1], oven: [5, 1, 2], stove: [5, 1, 3], forge: [5, 1, 4], loom: [5, 1, 5], barrel: [5, 1, 6],
  crate: [1, 1, 5], farBench: [11, 1, 11], farCrate: [11, 1, 10], farBarrel: [10, 1, 11], outside: [100, 1, 1],
  table: [3, 1, 1],   // 7G: gemeinsames Essen gilt am selben Tisch (technik.md 16.5)
};
const PLACED = { workbench: 'block.workbench', oven: 'block.oven', stove: 'block.stove', forge: 'block.forge', loom: 'block.loom',
  barrel: 'block.barrel', crate: 'block.crate', farBench: 'block.workbench', farCrate: 'block.crate', farBarrel: 'block.barrel',
  table: 'block.table' };
const EDITS = (() => {
  const out = [];
  for (let z = 0; z < 12; z++) for (let x = 0; x < 12; x++) out.push({ pos: [x, 0, z], blockId: 'block.stone' });
  for (const [name, blockId] of Object.entries(PLACED)) out.push({ pos: AT[name], blockId });
  return out.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
})();
const META = { seed: 7, generator: 0, bounds: { min: [-16, 0, -16], max: [32, 16, 32] } };
const POS = { a: [3.5, 1, 3.5], b: [2.5, 1, 2.5] };

function checkpoint({ records = {}, day = 1, hour = 8, pos = POS } = {}) {
  return {
    format: 1, generator: META.generator, worldId: 'w-2k', seed: META.seed, bounds: META.bounds, rev: 0, places: [],
    blockEdits: structuredClone(EDITS),
    actors: Object.fromEntries(Object.entries(pos).map(([id, p], i) => [id, { id, slot: i + 1, pos: [...p], yaw: 0, pitch: 0 }])),
    clock: { tick: tickAt(day, hour) }, records: structuredClone(records), lastActions: {},
  };
}

/** Gastgeberin mit Aktionszähler und Protokoll aller Revisionen. */
function host(opts) {
  const cp = checkpoint(opts);
  const world = createWorld({ meta: META, places: [], blocks, edits: cp.blockEdits });
  const sim = createSimulation({ world, state: cp, rules: RULES, config: { reach: 5, tickRate: 20 }, physics, blocks });
  const ids = {};
  const deltas = [];
  const h = {
    sim, world, cp, deltas,
    act(actorId, kind, payload) {
      ids[actorId] = (ids[actorId] ?? 0) + 1;
      const out = sim.submitAction({ actorId, actionId: ids[actorId], kind, payload });
      if (out.delta) deltas.push(out.delta);
      return out.result;
    },
    /** wie act, erwartet eine Annahme */
    ok(actorId, kind, payload) {
      const r = h.act(actorId, kind, payload);
      assert.equal(r.reason, null, `${kind} ${JSON.stringify(payload)} abgelehnt: ${r.reason}`);
      return r;
    },
    reason: (actorId, kind, payload) => h.act(actorId, kind, payload).reason,
    state: () => sim.readState(),
    records: (c) => sim.readState().records[c],
    inv: (id) => sim.readState().records.inventory?.[id]?.items ?? {},
    /** Ein System wie in 11.2 fragen und sein Ergebnis als eigene Revision einspielen. */
    system(system) {
      const out = system.run({ world, blocks, state: sim.readState(), config: { reach: 5, tickRate: 20 }, physics });
      if (out) h.revision(`sys.${system.id}`, out.records);
      return out;
    },
    revision(cause, records) {
      const s = sim.readState();
      const delta = { worldId: s.worldId, prevRev: s.rev, rev: s.rev + 1, cause, blocks: [], records };
      assert.equal(sim.applyDelta(delta).applied, true);
      deltas.push(delta);
    },
    /** daySystem-Ersatz: Uhr auf den Morgen von day stellen und calendar.main schreiben. */
    morning(day) {
      sim.setClock(tickAt(day, 6));
      sim.step(1 / 20, {});
      const flushed = sim.flush();
      if (flushed) deltas.push(flushed);
      h.revision('sys.day', [{ collection: 'calendar', id: 'main', value: { day } }]);
    },
    /** Gast und reines Nachspielen müssen denselben Stand haben. */
    replay() {
      const guestWorld = createWorld({ meta: META, places: [], blocks, edits: cp.blockEdits });
      const guest = createSimulation({ world: guestWorld, state: cp, rules: {}, config: { reach: 5, tickRate: 20 }, physics, blocks });
      for (const d of deltas) assert.equal(guest.applyDelta(structuredClone(d)).applied, true);
      assert.equal(json(guest.readState()), json(sim.readState()), 'Gastgerät');
      assert.equal(json(applyDeltas(cp, deltas.map((d) => structuredClone(d)))), json(sim.readState()), 'reines Nachspielen');
    },
  };
  return h;
}
const inventory = (items) => ({ inventory: { a: { items } } });

// ---------------------------------------------------------------------------
// Tabellen
// ---------------------------------------------------------------------------
const FOODS = R.GOODS.filter((g) => g.kind === 'food');
const BLOCK_IDS = new Set(blocks.list.slice(1).map((b) => b.id));
const GOOD_IDS = new Set(R.GOODS.map((g) => g.id));
const MADE_BY = new Map();
for (const r of R.RECIPES) for (const id of Object.keys(r.out)) MADE_BY.set(id, [...(MADE_BY.get(id) ?? []), r]);

test('Tabellen: Werkzeuge wie im Basis-Commit, Kennungen eindeutig, mindestens 30 Rezepte', () => {
  const names = ['Holzhacke', 'Kupferhacke', 'Eisenhacke', 'Glimmerhacke', 'Holzkanne', 'Kupferkanne', 'Eisenkanne', 'Glimmerkanne'];
  assert.deepEqual(R.GOODS.slice(0, 8).map((g) => [g.id, g.name, g.kind]), R.TOOLS.slice(0, 8).map((t, i) => [t.id, names[i], 'tool']));  // 7G hängt Spitzhacke und Axt an
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length, 'Gegenstände eindeutig, auch mit der Ersatztabelle');
  for (const g of R.GOODS) {
    assert.ok(Object.isFrozen(g) && (g.kind === 'tool' || Object.isFrozen(g.color)), g.id);
    assert.ok(g.name.length > 0 && g.name.length <= 24, g.id);
    assert.ok(['tool', 'material', 'food'].includes(g.kind), g.id);
    assert.ok(!REQUIRED.has(g.id) && !BLOCK_IDS.has(g.id), `${g.id} gehört F oder ist ein Block`);
  }
  assert.ok(R.RECIPES.length >= 30, `${R.RECIPES.length} Rezepte`);
  assert.equal(new Set(R.RECIPES.map((r) => r.id)).size, R.RECIPES.length, 'Rezeptkennungen eindeutig');
  const stationIds = Object.values(R.STATIONS).map((s) => s.id);
  for (const r of R.RECIPES) {
    assert.match(r.id, /^recipe\.[a-z0-9_.]+$/, r.id);
    assert.ok(Object.isFrozen(r) && Object.isFrozen(r.in) && Object.isFrozen(r.out), r.id);
    assert.ok(typeof r.name === 'string' && r.name.length > 0, r.id);
    assert.ok(r.station === null || stationIds.includes(r.station), `${r.id}: Station ${r.station}`);
    for (const part of [r.in, r.out]) {
      assert.ok(Object.keys(part).length > 0, r.id);
      for (const [id, n] of Object.entries(part)) {
        assert.ok(Number.isSafeInteger(n) && n > 0, `${r.id}: ${id}`);
        assert.ok(REQUIRED.has(id) || BLOCK_IDS.has(id) || GOOD_IDS.has(id), `${r.id}: ${id} ist weder Pflichtkennung noch Block noch Eintrag aus GOODS`);
      }
    }
    if ('days' in r) assert.ok(Number.isSafeInteger(r.days) && r.days >= 1 && r.station === 'barrel', `${r.id}: days nur am Fass`);
    if (r.station === 'barrel') assert.ok(r.days >= 1, `${r.id}: Fass braucht days`);
    assert.equal(R.recipeOf(r.id), r);
  }
  assert.equal(R.recipeOf('recipe.nope'), null);
});

test('Stationen und recipesAt', () => {
  assert.deepEqual(Object.keys(R.STATIONS), ['block.workbench', 'block.oven', 'block.stove', 'block.forge', 'block.loom', 'block.barrel']);
  for (const [blockId, s] of Object.entries(R.STATIONS)) {
    assert.ok(BLOCK_IDS.has(blockId), blockId);
    assert.equal(s.name, blocks.list[blocks.index[blockId]].name, 'Name wie der Block');
    assert.equal(R.stationOf(blockId), s);
    assert.equal(R.stationBlock(s.id), blockId);
  }
  assert.equal(R.stationOf('block.stone'), null);
  assert.equal(R.stationOf('constructor'), null);
  assert.equal(R.stationBlock('toString'), null);
  let total = 0;
  for (const id of [null, ...Object.values(R.STATIONS).map((s) => s.id)]) {
    const list = R.recipesAt(id);
    assert.ok(list.length > 0, `Station ${id}`);
    assert.ok(list.every((r) => r.station === id));
    assert.deepEqual(list.map((r) => r.id), R.RECIPES.filter((r) => r.station === id).map((r) => r.id), 'Tabellenreihenfolge');
    total += list.length;
  }
  assert.equal(total, R.RECIPES.length);
  assert.deepEqual(R.recipesAt(undefined), R.recipesAt(null));
  assert.deepEqual(R.recipesAt('mill'), []);
});

test('Umfang aus 11.5: Barren, Werkzeuge, Stoff, Futter, Stationen und Einrichtung', () => {
  const by = (id) => MADE_BY.get(id) ?? [];
  const one = (id, station, input) => {
    const found = by(id).find((r) => r.station === station && Object.hasOwn(r.in, input));
    assert.ok(found, `${id} aus ${input} an ${station ?? 'von Hand'}`);
  };
  one('item.ingot.copper', 'oven', 'block.ore_copper');
  one('item.ingot.iron', 'oven', 'block.ore_iron');
  for (const tier of ['copper', 'iron']) for (const kind of ['hoe', 'can']) assert.ok(by(`item.tool.${kind}.${tier}`).some((r) => r.station === 'forge'), `${kind} ${tier}`);
  // 7G (technik.md 16.5): Die Glimmerstufe entsteht jetzt an der Schmiede, Holzhacke und -kanne bleiben ohne Rezept.
  for (const id of ['item.tool.hoe.wood', 'item.tool.can.wood']) assert.equal(by(id).length, 0, `${id}: kein Rezept`);
  for (const kind of ['hoe', 'can']) assert.ok(by(`item.tool.${kind}.glimmer`).some((r) => r.station === 'forge'), `${kind} glimmer`);
  one('item.cloth', 'loom', 'item.wool');
  one('item.feed', null, 'item.crop.wheat');
  assert.ok(by('block.workbench').some((r) => r.station === null), 'Werkbank von Hand');
  for (const id of [...Object.keys(R.STATIONS), 'block.bed', 'block.crate', 'block.trough', 'block.hive', 'block.table']) {
    assert.ok(by(id).some((r) => r.station === null || r.station === 'workbench'), `${id} an der Werkbank oder von Hand`);
  }
});

/** Wert eines Gegenstands für die Spielerinnen: sein Verkaufspreis aus itemDef. */
const sellOf = (id) => itemDef(id)?.sell ?? null;
const valueOf = (recipe) => Object.entries(recipe.in).reduce((s, [id, n]) => (s === null || sellOf(id) === null ? null : s + sellOf(id) * n), 0);

test('Gerichte aus Ernte und Tierprodukten (16, seit 7G 40, seit H4 60): energy 15 bis 60, teurere Zutaten geben mehr', () => {
  assert.equal(FOODS.length, 60);
  assert.equal(new Set(FOODS.map((f) => f.name)).size, 60, 'eigene Namen');
  const dishes = [];
  for (const f of FOODS) {
    assert.ok(Number.isSafeInteger(f.energy) && f.energy >= 15 && f.energy <= 60, `${f.id}: energy ${f.energy}`);
    assert.ok(Number.isSafeInteger(f.sell) && f.sell > 0, `${f.id}: sell`);
    const made = MADE_BY.get(f.id) ?? [];
    assert.equal(made.length, 1, `${f.id}: genau ein Rezept`);
    const [r] = made;
    assert.deepEqual(r.out, { [f.id]: 1 });
    // Zutaten: Ernte oder Tierprodukte, oder Material, das selbst nur daraus entsteht (Mehl aus Weizen)
    for (const id of Object.keys(r.in)) {
      const raw = FARM_RAW.includes(id) || (GOOD_IDS.has(id) && (MADE_BY.get(id) ?? []).every((m) => Object.keys(m.in).every((x) => FARM_RAW.includes(x))));
      assert.ok(raw, `${f.id}: Zutat ${id} kommt nicht aus Ernte oder Tierprodukten`);
    }
    const value = valueOf(r);
    assert.ok(value !== null, `${f.id}: jede Zutat hat sell`);
    assert.ok(f.sell >= value, `${f.id}: verkauft sich für ${f.sell}, die Zutaten bringen ${value}`);
    dishes.push({ id: f.id, energy: f.energy, value });
  }
  // Monotonie mit Spielraum: Sind die Zutaten mindestens 25 % mehr wert, gibt das Gericht mehr Energie.
  for (const a of dishes) for (const b of dishes) {
    if (a.value >= 1.25 * b.value) assert.ok(a.energy > b.energy, `${a.id} (${a.value}, ${a.energy}) gegen ${b.id} (${b.value}, ${b.energy})`);
  }
  // Weiterverarbeitung lohnt: Was aus Zutaten mit Preis entsteht, ist mindestens so viel wert.
  for (const r of R.RECIPES) {
    const value = valueOf(r);
    const outValue = Object.entries(r.out).reduce((s, [id, n]) => (s === null || sellOf(id) === null ? null : s + sellOf(id) * n), 0);
    if (value !== null && outValue !== null) assert.ok(outValue >= value, `${r.id}: ${outValue} < ${value}`);
  }
});

test('Herstellbarkeit: jedes Rezept aus dem, was der Hof hergibt (Eisenerz erst mit dem Kammgebirge)', () => {
  const NATURE = ['block.stone', 'block.dirt', 'block.sand', 'block.log', 'block.ore_copper'];
  const reach = (start) => {
    const have = new Set(start);
    const done = new Set();
    for (let changed = true; changed;) {
      changed = false;
      for (const r of R.RECIPES) {
        if (done.has(r.id)) continue;
        if (r.station !== null && !have.has(R.stationBlock(r.station))) continue;
        if (!Object.keys(r.in).every((id) => have.has(id))) continue;
        done.add(r.id);
        for (const id of Object.keys(r.out)) have.add(id);
        changed = true;
      }
    }
    return done;
  };
  const farm = reach([...FARM_RAW, ...NATURE, 'item.glimmer.funke']);         // Funken lassen Schatten zurück (W5)
  // 7G: Eisen- und Glimmerstufe brauchen Eisen- bzw. Glimmererz (Läden oder Vorkommen, geprüft in unit/7g.test.mjs).
  assert.deepEqual(R.RECIPES.filter((r) => !farm.has(r.id)).map((r) => r.id), ['recipe.ingot.iron', 'recipe.tool.hoe.iron', 'recipe.tool.can.iron',
    'recipe.tool.pick.iron', 'recipe.tool.axe.iron', 'recipe.ingot.glimmer', 'recipe.tool.hoe.glimmer', 'recipe.tool.can.glimmer',
    'recipe.tool.pick.glimmer', 'recipe.tool.axe.glimmer']);
  const all = reach([...FARM_RAW, ...NATURE, 'item.glimmer.funke', 'block.ore_iron', 'block.ore_glimmer']);
  assert.equal(all.size, R.RECIPES.length);
});

test('CATALOG: Saat, Futter und Tiere von F, alle mit buy', () => {
  assert.equal(new Set(R.CATALOG).size, R.CATALOG.length);
  assert.ok(Object.isFrozen(R.CATALOG));
  for (const n of Object.keys(CROPS)) assert.ok(R.CATALOG.includes(`item.seed.${n}`), n);
  for (const n of Object.keys(ANIMALS)) assert.ok(R.CATALOG.includes(`item.animal.${n}`), n);
  assert.ok(R.CATALOG.includes('item.feed'));
  for (const id of R.CATALOG) {
    assert.ok(REQUIRED.has(id) || GOOD_IDS.has(id), id);
    assert.ok(Number.isSafeInteger(itemDef(id)?.buy) && itemDef(id).buy > 0, `${id}: buy`);
  }
});

// ---------------------------------------------------------------------------
// craft.make
// ---------------------------------------------------------------------------
test('craft.make: Ablehnungen in der Reihenfolge des Vertrags', () => {
  const h = host({ records: inventory({ 'block.log': 1, 'item.crop.carrot': 1 }) });
  const before = h.inv('a');
  for (const payload of [{}, { recipeId: 5 }, { recipeId: 'recipe.plank', extra: 1 }, { recipeId: 'recipe.plank', pos: [1, 2] },
    { recipeId: 'recipe.plank', pos: [1.5, 1, 1] }, { recipeId: 'recipe.plank', count: 0 }, { recipeId: 'recipe.plank', count: 21 },
    { recipeId: 'recipe.plank', count: 1.5 }, { recipeId: 'recipe.plank', count: '2' }, { recipeId: 'recipe.nope', count: 0 }, null]) {
    assert.equal(h.reason('a', 'craft.make', payload), 'invalid', JSON.stringify(payload));
  }
  assert.equal(h.reason('a', 'craft.make', { recipeId: 'recipe.nope' }), 'unknown_recipe');
  assert.equal(h.reason('a', 'craft.make', { recipeId: 'recipe.food.sauerkraut', pos: AT.barrel }), 'unknown_recipe', 'Rezept mit days');
  const soup = 'recipe.food.carrot_soup';
  assert.equal(h.reason('a', 'craft.make', { recipeId: soup }), 'no_station', 'pos fehlt');
  assert.equal(h.reason('a', 'craft.make', { recipeId: soup, pos: AT.outside }), 'no_station', 'außerhalb der Welt');
  assert.equal(h.reason('a', 'craft.make', { recipeId: 'recipe.flour', pos: AT.farBench }), 'no_station', 'außer Reichweite');
  assert.equal(h.reason('a', 'craft.make', { recipeId: soup, pos: AT.oven }), 'no_station', 'falscher Block');
  assert.equal(h.reason('a', 'craft.make', { recipeId: soup, pos: [4, 1, 3] }), 'no_station', 'Luft');
  assert.equal(h.reason('a', 'craft.make', { recipeId: soup, pos: AT.stove }), 'no_material', 'eine Möhre zu wenig');
  assert.equal(h.reason('a', 'craft.make', { recipeId: 'recipe.plank', count: 2 }), 'no_material', 'count verlangt zwei Stämme');
  assert.equal(h.reason('b', 'craft.make', { recipeId: 'recipe.plank' }), 'no_material', 'b hat nichts');
  assert.deepEqual(h.inv('a'), before, 'Ablehnungen ändern nichts');
  assert.ok(h.deltas.every((d) => d.records.length === 1 && d.records[0].collection === 'lastActions'));
});

test('craft.make: count, von Hand mit beliebigem pos, neue Posten auf die Leiste', () => {
  const bar = ['block.log', null, null, null, null, null, null, null, null];
  const h = host({ records: { inventory: { a: { items: { 'block.log': 3, 'item.crop.wheat': 7 }, bar } } } });
  h.ok('a', 'craft.make', { recipeId: 'recipe.plank', count: 3 });
  assert.deepEqual(h.records('inventory').a, { items: { 'block.plank': 12, 'item.crop.wheat': 7 }, bar: ['block.log', 'block.plank', null, null, null, null, null, null, null] });
  h.ok('a', 'craft.make', { recipeId: 'recipe.feed.wheat', pos: AT.farBench, count: 2 });
  h.ok('a', 'craft.make', { recipeId: 'recipe.flour', pos: AT.workbench, count: 2 });
  assert.equal(h.reason('a', 'craft.make', { recipeId: 'recipe.flour', pos: AT.workbench }), 'no_material', 'ein Weizen bleibt');
  assert.deepEqual(h.records('inventory').a, {
    items: { 'block.plank': 12, 'item.crop.wheat': 1, 'item.feed': 4, 'item.flour': 2 },
    bar: ['block.log', 'block.plank', 'item.feed', 'item.flour', null, null, null, null, null],
  });
  h.ok('a', 'craft.make', { recipeId: 'recipe.fence', pos: AT.workbench, count: 6 });
  assert.equal(h.inv('a')['block.plank'], undefined, 'Posten bei 0 entfällt');
  assert.equal(h.inv('a')['block.fence'], 12);
  h.replay();
});

test('jedes Rezept einmal herstellen: Zutaten genau verbraucht, Ergebnis genau erhalten', () => {
  for (const r of R.RECIPES) {
    const h = host({ records: { ...inventory({ ...r.in }), villageQuest: QUESTS_DONE, sideStory: SIDES_DONE, villageReputation: FRIEND_REP }, day: 3 });
    const pos = r.station ? AT[r.station] : undefined;
    if (!r.days) {
      h.ok('a', 'craft.make', { recipeId: r.id, ...(pos ? { pos } : {}) });
    } else {
      h.ok('a', 'craft.start', { pos, recipeId: r.id });
      assert.deepEqual(h.inv('a'), {}, `${r.id}: Zutaten im Fass`);
      assert.deepEqual(h.records('station')[pos.join(',')], { pos, recipeId: r.id, ready: 3 + r.days });
      h.morning(3 + r.days);
      h.ok('a', 'craft.collect', { pos });
      assert.equal(h.records('station'), undefined);
    }
    assert.deepEqual(h.inv('a'), r.out, r.id);
  }
});

// ---------------------------------------------------------------------------
// Fass mit Wartezeit
// ---------------------------------------------------------------------------
test('craft.start und craft.collect: Ablehnungen in Reihenfolge, Fass mit Wartezeit', () => {
  const kraut = 'recipe.food.sauerkraut';
  const h = host({ records: inventory({ 'item.crop.cabbage': 4, 'item.crop.carrot': 2 }), day: 2, hour: 20, pos: { a: POS.a, b: [3.5, 1, 5.5] } });
  for (const payload of [{}, { pos: AT.barrel }, { recipeId: kraut }, { pos: [5, 1], recipeId: kraut }, { pos: AT.barrel, recipeId: 1 },
    { pos: AT.barrel, recipeId: kraut, count: 1 }]) assert.equal(h.reason('a', 'craft.start', payload), 'invalid', JSON.stringify(payload));
  assert.equal(h.reason('a', 'craft.start', { pos: AT.barrel, recipeId: 'recipe.food.carrot_soup' }), 'unknown_recipe', 'ohne days');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.outside, recipeId: 'recipe.nope' }), 'unknown_recipe');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.stove, recipeId: kraut }), 'no_station');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.farBarrel, recipeId: kraut }), 'no_station', 'außer Reichweite');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.outside, recipeId: kraut }), 'no_station', 'außerhalb');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.barrel, recipeId: 'recipe.food.goat_cheese' }), 'no_material');
  // collect ohne Auftrag
  for (const payload of [{}, { pos: [1, 1] }, { pos: AT.barrel, x: 1 }]) assert.equal(h.reason('a', 'craft.collect', payload), 'invalid');
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.crate }), 'no_station', 'Kiste ist keine Station');
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.farBarrel }), 'no_station', 'außer Reichweite');
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.outside }), 'no_station');
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.barrel }), 'nothing_there');

  h.ok('a', 'craft.start', { pos: AT.barrel, recipeId: kraut });
  assert.deepEqual(h.records('station'), { '5,1,6': { pos: AT.barrel, recipeId: kraut, ready: 5 } });
  assert.deepEqual(h.inv('a'), { 'item.crop.cabbage': 2, 'item.crop.carrot': 2 });
  assert.equal(h.reason('a', 'craft.start', { pos: AT.barrel, recipeId: kraut }), 'occupied');
  assert.equal(h.reason('a', 'craft.start', { pos: AT.barrel, recipeId: 'recipe.food.goat_cheese' }), 'occupied', 'vor no_material (keine Ziegenmilch)');
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.barrel }), 'not_ready', 'Tag 2');
  h.morning(3);
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.barrel }), 'not_ready', 'Tag 3');
  h.morning(4);
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.barrel }), 'not_ready', 'Tag 4');
  h.morning(5);
  h.ok('b', 'craft.collect', { pos: AT.barrel });
  assert.deepEqual(h.inv('b'), { 'item.food.sauerkraut': 1 }, 'die Abholende erhält das Ergebnis');
  assert.equal(h.records('station'), undefined);
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.barrel }), 'nothing_there');
  h.ok('a', 'craft.start', { pos: AT.barrel, recipeId: kraut });
  assert.equal(h.records('station')['5,1,6'].ready, 8, 'heute + days');
  h.replay();
});

test('craft.collect: Auftrag einer anderen Station an dieser Stelle ist nichts', () => {
  const key = AT.stove.join(',');
  const h = host({ records: { station: { [key]: { pos: AT.stove, recipeId: 'recipe.food.sauerkraut', ready: 1 } } } });
  assert.equal(h.reason('a', 'craft.collect', { pos: AT.stove }), 'nothing_there');
  const g = host({ records: { station: { [AT.barrel.join(',')]: { pos: AT.barrel, recipeId: 'recipe.gone', ready: 1 } } } });
  assert.equal(g.reason('a', 'craft.collect', { pos: AT.barrel }), 'nothing_there', 'unbekanntes Rezept');
});

// ---------------------------------------------------------------------------
// Essen
// ---------------------------------------------------------------------------
const SOUP = 'item.food.carrot_soup';
const soupEnergy = () => itemDef(SOUP).energy;

test('food.eat: Ablehnungen in Reihenfolge, Energie und Mahlzeit', () => {
  const h = host({ records: { inventory: { a: { items: { [SOUP]: 2, 'item.crop.carrot': 1 } }, b: { items: { [SOUP]: 1 } } }, energy: { a: { value: 50, max: 100 } } } });
  for (const payload of [{}, { itemId: 1 }, { itemId: 'item.crop.carrot' }, { itemId: 'item.nope' }, { itemId: 'block.plank' }, { itemId: SOUP, n: 1 }]) {
    assert.equal(h.reason('a', 'food.eat', payload), 'invalid', JSON.stringify(payload));
  }
  assert.equal(h.reason('b', 'food.eat', { itemId: 'item.food.leek_pie' }), 'no_material', 'vor full: b ist voll');
  assert.equal(h.reason('b', 'food.eat', { itemId: SOUP }), 'full');
  const tick = h.state().clock.tick;
  h.ok('a', 'food.eat', { itemId: SOUP });
  assert.deepEqual(h.records('energy').a, { value: 50 + soupEnergy(), max: 100 });
  assert.deepEqual(h.inv('a'), { [SOUP]: 1, 'item.crop.carrot': 1 });
  assert.deepEqual(h.records('meal'), { a: { tick, day: 1, table: AT.table.join(',') } });   // 7G: Tisch in Reichweite
  h.replay();
});

test('food.eat: höchstens bis max', () => {
  const h = host({ records: { inventory: { a: { items: { [SOUP]: 1 } } }, energy: { a: { value: 95, max: 100 } } } });
  h.ok('a', 'food.eat', { itemId: SOUP });
  assert.deepEqual(h.records('energy').a, { value: 100, max: 100 });
});

test('gemeinsames Essen gibt beiden einmal am Tag den Bonus', () => {
  const h = host({ records: { inventory: { a: { items: { [SOUP]: 5 } }, b: { items: { [SOUP]: 5 } } }, energy: { a: { value: 10, max: 100 }, b: { value: 10, max: 100 } } } });
  const e = soupEnergy();
  h.ok('a', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.records('energy').a.value, h.records('energy').b.value], [10 + e, 10], 'allein: kein Bonus');
  for (let i = 0; i < 100; i++) h.sim.step(1 / 20, {});
  h.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.records('energy').a.value, h.records('energy').b.value], [10 + e + SHARED_BONUS, 10 + e + SHARED_BONUS], 'beide +5');
  const meal = h.records('meal');
  assert.equal(meal.a.shared, 1);
  assert.equal(meal.b.shared, 1);
  h.ok('a', 'food.eat', { itemId: SOUP });
  h.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.records('energy').a.value, h.records('energy').b.value], [10 + 2 * e + SHARED_BONUS, 10 + 2 * e + SHARED_BONUS], 'am selben Tag nur einmal');
  assert.equal(h.records('meal').a.shared, 1, 'shared bleibt');
  h.morning(2);
  h.ok('a', 'food.eat', { itemId: SOUP });
  h.ok('b', 'food.eat', { itemId: SOUP });
  assert.deepEqual([h.records('energy').a.value, h.records('energy').b.value], [Math.min(100, 10 + 3 * e + 2 * SHARED_BONUS), Math.min(100, 10 + 3 * e + 2 * SHARED_BONUS)], 'am nächsten Tag wieder');
  assert.deepEqual([h.records('meal').a.shared, h.records('meal').b.shared], [2, 2]);
  h.replay();
});

test('gemeinsames Essen: höchstens 600 Schritte, am selben Tisch (7G statt 4 Blöcken Abstand)', () => {
  const now = tickAt(1, 8);
  const TABLE = AT.table.join(',');
  const base = (meal, pos) => host({
    pos, records: { inventory: { a: { items: { [SOUP]: 1 } } }, energy: { a: { value: 10, max: 100 }, b: { value: 10, max: 100 } }, meal: { b: meal } },
  });
  const bonus = (h) => { h.ok('a', 'food.eat', { itemId: SOUP }); return h.records('energy').b.value - 10; };
  assert.equal(SHARED_WINDOW, 600);
  assert.equal(bonus(base({ tick: now - 600, day: 1, table: TABLE })), SHARED_BONUS, 'genau 600 Schritte');
  assert.equal(bonus(base({ tick: now - 601, day: 1, table: TABLE })), 0, '601 Schritte');
  assert.equal(bonus(base({ tick: now - 10, day: 1, table: TABLE }, { a: [3.5, 1, 3.5], b: [9.5, 1, 9.5] })), SHARED_BONUS, 'b steht nicht mehr dabei, hat aber am Tisch gegessen');
  assert.equal(bonus(base({ tick: now - 10, day: 1, table: TABLE }, { a: [10.5, 1, 10.5], b: [2.5, 1, 2.5] })), 0, 'a erreicht keinen Tisch');
  assert.equal(bonus(base({ tick: now - 10, day: 1 })), 0, 'b aß ohne Tisch');
  assert.equal(bonus(base({ tick: now - 10, day: 1, table: '9,1,9' })), 0, 'b aß an einem anderen Tisch');
  assert.equal(bonus(base({ tick: now - 10, day: 1, table: TABLE, shared: 1 })), 0, 'b hatte heute schon den Bonus');
  assert.equal(bonus(base({ tick: now - 10, day: 0, table: TABLE, shared: 0 })), SHARED_BONUS, 'Bonus vom Vortag zählt nicht');
});

// ---------------------------------------------------------------------------
// Versandkiste
// ---------------------------------------------------------------------------
const CARROT = 'item.crop.carrot';

test('ship.put und ship.take: Ablehnungen in Reihenfolge, Kiste füllen und leeren', () => {
  const h = host({ records: inventory({ [CARROT]: 5, 'block.plank': 3, 'item.seed.carrot': 2 }) });
  for (const payload of [{}, { pos: AT.crate, itemId: CARROT }, { pos: AT.crate, itemId: CARROT, count: 0 }, { pos: AT.crate, itemId: CARROT, count: 1000 },
    { pos: AT.crate, itemId: '', count: 1 }, { pos: AT.crate, itemId: CARROT, count: 1, x: 1 }, { pos: [1, 1], itemId: CARROT, count: 1 }]) {
    assert.equal(h.reason('a', 'ship.put', payload), 'invalid', JSON.stringify(payload));
    assert.equal(h.reason('a', 'ship.take', payload), 'invalid', JSON.stringify(payload));
  }
  for (const kind of ['ship.put', 'ship.take']) {
    assert.equal(h.reason('a', kind, { pos: AT.outside, itemId: 'block.plank', count: 9 }), 'out_of_bounds', kind);
    assert.equal(h.reason('a', kind, { pos: AT.farCrate, itemId: 'block.plank', count: 9 }), 'out_of_reach', kind);
    assert.equal(h.reason('a', kind, { pos: AT.stove, itemId: 'block.plank', count: 9 }), 'nothing_there', kind);
  }
  assert.equal(h.reason('a', 'ship.put', { pos: AT.crate, itemId: 'block.plank', count: 9 }), 'not_for_sale', 'Block ohne sell, vor no_material');
  assert.equal(h.reason('a', 'ship.put', { pos: AT.crate, itemId: 'item.tool.hoe.wood', count: 1 }), 'not_for_sale', 'Werkzeug ohne sell');
  assert.equal(h.reason('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 6 }), 'no_material');
  assert.equal(h.reason('a', 'ship.take', { pos: AT.crate, itemId: CARROT, count: 1 }), 'no_material', 'Kiste leer');

  h.ok('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 3 });
  h.ok('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 2 });
  assert.deepEqual(h.records('shipping'), { main: { items: { [CARROT]: 5 } } });
  assert.equal(h.inv('a')[CARROT], undefined);
  assert.equal(h.reason('b', 'ship.take', { pos: AT.crate, itemId: CARROT, count: 6 }), 'no_material');
  h.ok('b', 'ship.take', { pos: AT.crate, itemId: CARROT, count: 2 });
  assert.deepEqual(h.inv('b'), { [CARROT]: 2 }, 'jede darf herausnehmen');
  h.ok('a', 'ship.take', { pos: AT.crate, itemId: CARROT, count: 3 });
  assert.equal(h.records('shipping'), undefined, 'leere Kiste: Datensatz entfällt');
  assert.equal(h.inv('a')[CARROT], 3);
  h.replay();
});

// ---------------------------------------------------------------------------
// Bestellungen
// ---------------------------------------------------------------------------
const SEED = 'item.seed.carrot', LETTUCE = 'item.seed.lettuce';

test('order.place: Ablehnungen in Reihenfolge', () => {
  const h = host({ records: { purse: { main: { coins: 5 } } } });
  for (const payload of [{}, { pos: AT.crate, itemId: SEED, count: 0 }, { pos: AT.crate, itemId: 3, count: 1 }]) assert.equal(h.reason('a', 'order.place', payload), 'invalid');
  assert.equal(h.reason('a', 'order.place', { pos: AT.outside, itemId: 'nope', count: 1 }), 'out_of_bounds');
  assert.equal(h.reason('a', 'order.place', { pos: AT.farCrate, itemId: 'nope', count: 1 }), 'out_of_reach');
  assert.equal(h.reason('a', 'order.place', { pos: AT.workbench, itemId: 'nope', count: 1 }), 'nothing_there');
  assert.equal(h.reason('a', 'order.place', { pos: AT.crate, itemId: CARROT, count: 1 }), 'not_for_sale', 'Ernte steht nicht im Katalog');
  assert.equal(h.reason('a', 'order.place', { pos: AT.crate, itemId: SOUP, count: 1 }), 'not_for_sale');
  assert.equal(h.reason('a', 'order.place', { pos: AT.crate, itemId: SEED, count: 1 }), 'no_coins');
  assert.deepEqual(h.records('purse'), { main: { coins: 5 } });
  assert.equal(h.records('order'), undefined);
  const g = host();
  assert.equal(g.reason('a', 'order.place', { pos: AT.crate, itemId: SEED, count: 1 }), 'no_coins', 'ohne purse: 0 Münzen');
});

test('zwei Bestellungen nacheinander belasten das Geld nur nach Erfolg, auch von beiden Figuren gleichzeitig', () => {
  const buy = (id) => itemDef(id).buy;
  const coins = 10 * buy(SEED);
  const h = host({ records: { purse: { main: { coins } } } });
  h.ok('a', 'order.place', { pos: AT.crate, itemId: SEED, count: 6 });
  const rest = coins - 6 * buy(SEED);
  assert.deepEqual(h.records('purse'), { main: { coins: rest } });
  const tooMany = Math.floor(rest / buy(LETTUCE)) + 1;
  assert.equal(h.reason('a', 'order.place', { pos: AT.crate, itemId: LETTUCE, count: tooMany }), 'no_coins');
  assert.deepEqual(h.records('purse'), { main: { coins: rest } }, 'abgelehnt: Geld unverändert');
  assert.deepEqual(h.records('order'), { main: { items: { [SEED]: 6 } } }, 'abgelehnt: Bestellung unverändert');
  h.ok('a', 'order.place', { pos: AT.crate, itemId: SEED, count: 2 });
  // beide im selben Schritt: die Gastgeberin ordnet a vor b, b sieht das Geld nach a
  const left = coins - 8 * buy(SEED);
  const n = Math.floor(left / buy(SEED));
  const ra = h.act('a', 'order.place', { pos: AT.crate, itemId: SEED, count: n });
  const rb = h.act('b', 'order.place', { pos: AT.crate, itemId: SEED, count: 1 });
  assert.equal(ra.reason, null);
  assert.equal(rb.reason, 'no_coins');
  assert.deepEqual(h.records('purse'), { main: { coins: left - n * buy(SEED) } });
  assert.deepEqual(h.records('order'), { main: { items: { [SEED]: 8 + n } } });
  assert.ok(h.records('purse').main.coins >= 0);
  h.replay();
});

// ---------------------------------------------------------------------------
// Der Morgen: tradeSystem
// ---------------------------------------------------------------------------
const run = (records) => tradeSystem.run({ state: { records } });

test('tradeSystem: fällig nur, wenn tradeday hinter dem Kalender liegt', () => {
  assert.equal(tradeSystem.id, 'trade');
  assert.equal(run({}), null, 'ohne Kalender nichts');
  assert.equal(run({ tradeday: { main: { day: 3 } } }), null);
  assert.equal(run({ calendar: { main: { day: 3 } }, tradeday: { main: { day: 3 } } }), null);
  assert.equal(run({ calendar: { main: { day: 3 } }, tradeday: { main: { day: 4 } } }), null);
  assert.equal(tradeSystem.run({}), null);
});

test('ältere Welt ohne tradeday: nur der heutige Tag, verkauft wird ab dem nächsten Morgen', () => {
  const shipping = { main: { items: { [CARROT]: 2 } } };
  assert.deepEqual(run({ calendar: { main: { day: 9 } }, shipping }), { records: [{ collection: 'tradeday', id: 'main', value: { day: 9 } }] });
  const h = host({ day: 9, records: { calendar: { main: { day: 9 } }, purse: { main: { coins: 0 } }, ...inventory({ [CARROT]: 2 }) } });
  h.ok('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 2 });
  assert.ok(h.system(tradeSystem));
  assert.deepEqual(h.records('tradeday'), { main: { day: 9 } });
  assert.deepEqual(h.records('purse'), { main: { coins: 0 } });
  assert.equal(h.system(tradeSystem), null);
  h.morning(10);
  h.system(tradeSystem);
  assert.deepEqual(h.records('purse'), { main: { coins: 2 * itemDef(CARROT).sell } });
  h.replay();
});

test('Verkauf über Nacht schreibt den Erlös genau einmal gut, auch zweimal gefragt und nach übersprungenen Tagen', () => {
  const sell = (id) => itemDef(id).sell;
  const shipping = { [CARROT]: 5, 'item.crop.pumpkin': 2, 'item.tool.hoe.wood': 1 };
  const out = run({ calendar: { main: { day: 7 } }, tradeday: { main: { day: 3 } }, purse: { main: { coins: 40 } }, shipping: { main: { items: shipping } } });
  const earned = 5 * sell(CARROT) + 2 * sell('item.crop.pumpkin');
  assert.deepEqual(out.records, [
    { collection: 'ledger', id: 'main', value: { day: 7, sold: { [CARROT]: 5, 'item.crop.pumpkin': 2 }, earned } },
    { collection: 'purse', id: 'main', value: { coins: 40 + earned } },
    { collection: 'shipping', id: 'main', value: { items: { 'item.tool.hoe.wood': 1 } } },
    { collection: 'tradeday', id: 'main', value: { day: 7 } },
  ], 'vier übersprungene Tage: eine Gruppe, Gegenstand ohne sell bleibt liegen');
  const empty = run({ calendar: { main: { day: 2 } }, tradeday: { main: { day: 1 } } });
  assert.deepEqual(empty.records, [
    { collection: 'ledger', id: 'main', value: { day: 2, sold: {}, earned: 0 } },
    { collection: 'tradeday', id: 'main', value: { day: 2 } },
  ], 'nichts verkauft: Abrechnung mit 0, Geld unberührt');

  // mit der Simulation: Ernte verarbeiten und verkaufen
  const h = host({ records: { calendar: { main: { day: 1 } }, tradeday: { main: { day: 1 } }, purse: { main: { coins: 100 } }, ...inventory({ [CARROT]: 8 }) } });
  h.ok('a', 'craft.make', { recipeId: 'recipe.food.carrot_soup', pos: AT.stove, count: 2 });
  h.ok('a', 'ship.put', { pos: AT.crate, itemId: SOUP, count: 2 });
  h.ok('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 3 });
  assert.equal(h.system(tradeSystem), null, 'vor dem Morgen nichts');
  h.morning(2);
  const due = 2 * sell(SOUP) + 3 * sell(CARROT);
  assert.ok(h.system(tradeSystem));
  assert.equal(h.system(tradeSystem), null, 'zweimal gefragt');
  assert.deepEqual(h.records('purse'), { main: { coins: 100 + due } });
  assert.deepEqual(h.records('ledger'), { main: { day: 2, sold: { [CARROT]: 3, [SOUP]: 2 }, earned: due } });
  assert.equal(h.records('shipping'), undefined);
  assert.equal(h.inv('a')[CARROT], 1);
  h.ok('a', 'ship.put', { pos: AT.crate, itemId: CARROT, count: 1 });
  h.morning(3); h.morning(4); h.morning(5);
  h.system(tradeSystem);
  h.system(tradeSystem);
  assert.deepEqual(h.records('purse'), { main: { coins: 100 + due + sell(CARROT) } }, 'drei Tage übersprungen: einmal');
  assert.deepEqual(h.records('tradeday'), { main: { day: 5 } });
  const causes = h.deltas.filter((d) => d.cause === 'sys.trade').length;
  assert.equal(causes, 2, 'je fälligem Morgen genau eine Revision');
  h.replay();
});

test('Lieferung am nächsten Morgen: Bestellung wandert in die Kiste, order.collect gibt alles der Abholenden', () => {
  const buy = (id) => itemDef(id).buy;
  const coins = 3 * buy(SEED) + buy('item.animal.chicken');
  const h = host({ records: { calendar: { main: { day: 1 } }, tradeday: { main: { day: 1 } }, purse: { main: { coins } } } });
  for (const payload of [{}, { pos: AT.crate, x: 1 }]) assert.equal(h.reason('a', 'order.collect', payload), 'invalid');
  assert.equal(h.reason('a', 'order.collect', { pos: AT.farCrate }), 'out_of_reach');
  assert.equal(h.reason('a', 'order.collect', { pos: AT.oven }), 'nothing_there', 'keine Kiste');
  h.ok('a', 'order.place', { pos: AT.crate, itemId: SEED, count: 3 });
  h.ok('a', 'order.place', { pos: AT.crate, itemId: 'item.animal.chicken', count: 1 });
  assert.deepEqual(h.records('purse'), { main: { coins: 0 } });
  assert.equal(h.reason('a', 'order.collect', { pos: AT.crate }), 'nothing_there', 'noch nicht geliefert');
  h.morning(2);
  h.system(tradeSystem);
  assert.equal(h.records('order'), undefined);
  assert.deepEqual(h.records('delivery'), { main: { items: { 'item.animal.chicken': 1, [SEED]: 3 } } });
  // eine zweite Bestellung kommt zur liegengebliebenen Lieferung dazu
  h.revision('test.coins', [{ collection: 'purse', id: 'main', value: { coins: buy(SEED) } }]);
  h.ok('b', 'order.place', { pos: AT.crate, itemId: SEED, count: 1 });
  h.morning(3);
  h.system(tradeSystem);
  assert.deepEqual(h.records('delivery'), { main: { items: { 'item.animal.chicken': 1, [SEED]: 4 } } });
  h.ok('b', 'order.collect', { pos: AT.crate });
  assert.deepEqual(h.inv('b'), { 'item.animal.chicken': 1, [SEED]: 4 });
  assert.equal(h.records('delivery'), undefined);
  assert.equal(h.reason('a', 'order.collect', { pos: AT.crate }), 'nothing_there', 'schon abgeholt');
  h.replay();
});

test('Regeln sind eingefroren und schreiben nur ihre Sammlungen', () => {
  assert.deepEqual(Object.keys(craftRules), ['craft.make', 'craft.start', 'craft.collect', 'food.eat']);
  assert.deepEqual(Object.keys(tradeRules), ['ship.put', 'ship.take', 'order.place', 'order.collect']);
  assert.ok(Object.isFrozen(craftRules) && Object.isFrozen(tradeRules) && Object.isFrozen(tradeSystem));
  for (const kind of [...Object.keys(craftRules), ...Object.keys(tradeRules)]) assert.equal(Object.hasOwn(baseRules, kind), false, kind);
});
