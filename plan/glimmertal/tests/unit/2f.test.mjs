// 2F · Hofleben — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2f.test.mjs
// Vertrag: technik.md 11.3 (dazu 11.1, 11.2, 11.12 „F“). Geprüft: content/farm.js (Tabellen, stageOf, weatherOf, animalPose)
// und sim/farm.js (farmRules mit allen Ablehnungen in der Reihenfolge des Vertrags, farmSystem), dazu ein festes Testjahr.
//
// Echte Module: content/blocks.js, content/items.js, content/recipes.js, content/farm.js, world/chunks.js, world/collision.js,
// sim/* samt sim/farm.js, state.js. Regeln { ...baseRules, ...farmRules } in der echten Simulation.
// Ersatz für Nachbarn, die es am Basis-Commit noch nicht gibt:
//   Tagesabrechnung von S (daySystem): eine Revision 'sys.day' mit Uhr (06:00 des Tags), calendar.main = { day } und voller
//     Energie beider Figuren. Systeme ruft die Prüfung selbst: farmSystem.run(ctx) → Revision 'sys.farm'.
//   Wasser von FW (sim/water.js): ein kleines Stück mit levelAt, near und settle über feste Zellen.
// Jede Revision läuft auf drei Wegen: Gastgeberin, Gastgerät (applyDelta der Simulation) und reines Nachspielen
// (applyDelta aus state.js). Alle drei müssen gleich bleiben.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { farmRules, farmSystem } = await import(mod('glimmer/sim/farm.js'));
const CF = await import(mod('glimmer/content/farm.js'));
const { ITEMS, itemDef } = await import(mod('glimmer/content/items.js'));
const { toolOf } = await import(mod('glimmer/content/recipes.js'));
const { calendarOf, tickAt, SEASONS, YEAR_DAYS } = await import(mod('glimmer/sim/clock.js'));
const { inventoryOf, countOf } = await import(mod('glimmer/sim/inventory.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { applyDelta, hashState } = await import(mod('glimmer/state.js'));
const { ANIMALS, stageOf, weatherOf, animalPose, cropById } = CF;
// 7F hängt Pflanzen und Gegenstände an (technik.md 16.4). Diese Prüfung gilt den 16 Pflanzen und 42 Gegenständen aus 11.3;
// die angehängten prüft unit/7f.test.mjs.
const CROPS = Object.freeze(CF.CROPS.slice(0, 16));
const FARM_ITEMS = CF.FARM_ITEMS.slice(0, 42);

const blocks = createBlocks();
const physics = Object.freeze({ moveBody, BODY, raycast });
const RULES = Object.freeze({ ...baseRules, ...farmRules });
const wire = (v) => JSON.parse(JSON.stringify(v));
const key = (pos) => pos.join(',');
const seasonOf = (day) => calendarOf(day).season;

// ---------------------------------------------------------------------------
// Testhof: Steinboden, Grasflächen, eine Quelle, zwei Tröge
// ---------------------------------------------------------------------------
const WORLD_SEED = 20261202;
const BOUNDS = { min: [-8, 0, -8], max: [40, 16, 40] };
const WATER_CELL = [25, 1, 3];            // block.water (Quelle)
const FLOW_CELL = [24, 1, 3];             // abgeleiteter Auslauf im Ersatz für sim/water.js (Stufe 7), im Block Luft
const T1 = [26, 1, 10], T2 = [29, 1, 10]; // Futtertröge
const HIVE = [10, 1, 14];                 // Bienenstock (setzt die Prüfung)
const MAIN = CROPS.map((c, i) => [1 + i, 0, 2]);       // ein Feld je Pflanze
const RAIN = [1, 0, 6];                   // nur Regen gießt
const NEAR = [22, 0, 3];                  // neben dem Wasser
const FLOWERS = [[9, 0, 12], [10, 0, 12], [11, 0, 12]];   // Blumenbeet für die Bienen
const DIRT = [3, 0, 8];

function placeOf() {
  const boxes = [
    [[0, 0, 0], [31, 0, 23], 'block.stone'],
    [[1, 0, 1], [20, 0, 12], 'block.grass'],
    [[22, 0, 2], [23, 0, 4], 'block.grass'],
    [DIRT, DIRT, 'block.dirt'],
    [WATER_CELL, WATER_CELL, 'block.water'],
    [T1, T1, 'block.trough'],
    [T2, T2, 'block.trough'],
  ];
  const palette = ['block.air', ...new Set(boxes.map((b) => b[2]))];
  const grid = new Map();
  for (const [from, to, id] of boxes) {
    for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) for (let x = from[0]; x <= to[0]; x++) grid.set(`${x},${y},${z}`, palette.indexOf(id));
  }
  const cells = [...grid].map(([k, p]) => [...k.split(',').map(Number), p]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  return { format: 1, id: 'testhof', size: [32, 4, 24], palette, cells, anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [5, 1, 4] }, { id: 'spawn.2', kind: 'spawn', pos: [7, 1, 4] }] };
}
const PLACE = placeOf();

function checkpoint({ inventory = {}, records = {}, actors = {} } = {}) {
  return {
    format: 1, generator: 0, worldId: 'w-2f-0001', seed: WORLD_SEED, bounds: wire(BOUNDS), rev: 0,
    places: [{ origin: [0, 0, 0], place: wire(PLACE) }], blockEdits: [],
    actors: {
      a: { id: 'a', slot: 1, pos: [5.5, 1, 4.5], yaw: 0, pitch: 0, ...actors.a },
      b: { id: 'b', slot: 2, pos: [7.5, 1, 4.5], yaw: 0, pitch: 0, ...actors.b },
    },
    clock: { tick: 0 },
    records: { inventory: { a: { items: {} }, b: { items: {} }, ...wire(inventory) }, calendar: { main: { day: 1 } }, ...wire(records) },
    lastActions: {},
  };
}

/** Ersatz für sim/water.js: feste Zellen [pos, Stufe]. near wie 11.4: |dx|, |dz| ≤ r und |dy| ≤ 1. */
function waterStub(cells = [[WATER_CELL, 8], [FLOW_CELL, 7]]) {
  const stub = {
    settles: 0, nears: 0,
    levelAt(x, y, z) { return cells.find(([p]) => p[0] === x && p[1] === y && p[2] === z)?.[1] ?? 0; },
    near(pos, r = 3) { stub.nears++; return cells.some(([p]) => Math.abs(p[0] - pos[0]) <= r && Math.abs(p[2] - pos[2]) <= r && Math.abs(p[1] - pos[1]) <= 1); },
    settle() { stub.settles++; return true; },
  };
  return stub;
}

/** Gastgeberin, Gastgerät und Nachspielen über denselben Revisionen, dazu Ersatz für Tagesabrechnung und Systemlauf. */
function farm(cp, { reach = 5, water = null } = {}) {
  const config = { reach };
  const worldOf = (s) => createWorld({ meta: { seed: s.seed, generator: s.generator, bounds: s.bounds }, places: s.places, blocks, edits: s.blockEdits });
  const sim = (world, state, rules) => createSimulation({ world, state: wire(state), rules, config, physics, blocks });
  const hostWorld = worldOf(cp), guestWorld = worldOf(cp);
  const ids = {};
  const t = {
    host: sim(hostWorld, cp, RULES), guest: sim(guestWorld, cp, baseRules), folded: wire(cp), world: hostWorld, guestWorld, water, deltas: [],
    push(delta, fromHost = false) {
      if (!fromHost) assert.equal(t.host.applyDelta(wire(delta)).applied, true, `Gastgeberin übernimmt ${delta.cause}`);
      assert.equal(t.guest.applyDelta(wire(delta)).applied, true, `Gastgerät übernimmt Revision ${delta.rev}`);
      t.folded = applyDelta(t.folded, wire(delta));
      t.deltas.push(wire(delta));
    },
    act(actorId, kind, payload) {
      ids[actorId] = (ids[actorId] ?? 0) + 1;
      const out = t.host.submitAction(wire({ actorId, actionId: ids[actorId], kind, payload }));
      if (out.delta) t.push(out.delta, true);
      return out;
    },
    reason(actorId, kind, payload) { return t.act(actorId, kind, payload).result.reason ?? 'ok'; },
    ok(actorId, kind, payload) {
      const out = t.act(actorId, kind, payload);
      assert.equal(out.result.reason, null, `${actorId} ${kind} ${JSON.stringify(payload)}`);
      return out.delta;
    },
    state: () => t.host.readState(),
    rec: (collection, id) => t.host.readState().records[collection]?.[id] ?? null,
    items: (actorId) => inventoryOf(t.host.readState(), actorId).items,
    /** Eine Revision ohne Regel (Ersatz für Nachbarn oder Vorbereitung der Prüfung). */
    write(records, blockList = [], cause = 'test') {
      const s = t.host.readState();
      t.push({ worldId: s.worldId, prevRev: s.rev, rev: s.rev + 1, cause, blocks: blockList, records });
    },
    /** Ersatz für daySystem (S): Uhr auf 06:00 des Tags, calendar.main, volle Energie. */
    morning(day) {
      t.write([
        { collection: 'clock', id: 'world', value: { tick: tickAt(day, 6) } },
        { collection: 'calendar', id: 'main', value: { day } },
        { collection: 'energy', id: 'a', value: { value: 100, max: 100 } },
        { collection: 'energy', id: 'b', value: { value: 100, max: 100 } },
      ], [], 'sys.day');
    },
    ctx() { return { world: t.world, blocks, state: t.host.readState(), config, physics, water: t.water }; },
    /** farmSystem einmal fragen wie die Simulation (11.2); liefert es etwas, wird daraus eine Revision 'sys.farm'. */
    system() {
      const ctx = t.ctx();
      const before = wire(ctx.state);
      const out = farmSystem.run(ctx);
      assert.deepEqual(ctx.state, before, 'farmSystem ändert seinen Stand nicht');
      if (!out) return null;
      assert.deepEqual(Object.keys(out), ['records'], 'farmSystem liefert nur Datensätze, nie Blöcke oder Uhr');
      t.write(out.records, [], 'sys.farm');
      return out;
    },
    /** Figuren versetzen: Simulationen aus dem bestätigten Stand neu anlegen, keine Revision. */
    place(posById) {
      const move = (s) => { for (const [id, pos] of Object.entries(posById)) s.actors[id].pos = [...pos]; return s; };
      t.host = sim(hostWorld, move(t.host.readState()), RULES);
      t.guest = sim(guestWorld, move(t.guest.readState()), baseRules);
      t.folded = move(t.folded);
    },
    same(label) {
      const h = t.host.readState();
      assert.deepEqual(t.guest.readState(), h, `Gastgerät ${label}`);
      assert.deepEqual(t.folded, h, `applyDelta ${label}`);
      return h;
    },
  };
  return t;
}

const SEED_OF = (n) => `item.seed.${n}`;
const CROP_NAMES = ['carrot', 'lettuce', 'potato', 'strawberry', 'marigold', 'tomato', 'corn', 'wheat', 'sunflower', 'pumpkin', 'beet', 'leek', 'cabbage', 'lambs_lettuce', 'kale', 'mint'];

// ---------------------------------------------------------------------------
// Tabellen
// ---------------------------------------------------------------------------
test('Pflanzen: 16 feste Kennungen in Reihenfolge, Jahreszeiten, Arten und Wachstum wie 11.3, eingefroren', () => {
  assert.deepEqual(CROPS.map((c) => c.id), CROP_NAMES.map((n) => `crop.${n}`));
  const seasons = Object.fromEntries(CROPS.map((c) => [c.id.slice(5), c.seasons.join('+')]));
  assert.deepEqual(seasons, {
    carrot: 'spring', lettuce: 'spring', potato: 'spring', strawberry: 'spring', marigold: 'spring+summer',
    tomato: 'summer', corn: 'summer', wheat: 'summer', sunflower: 'summer',
    pumpkin: 'autumn', beet: 'autumn', leek: 'autumn', cabbage: 'autumn',
    lambs_lettuce: 'winter', kale: 'winter', mint: 'spring+summer+autumn',
  });
  const kind = (n) => cropById(`crop.${n}`).kind;
  assert.deepEqual(['marigold', 'sunflower', 'wheat', 'mint', 'strawberry', 'tomato'].map(kind), ['flower', 'flower', 'grain', 'herb', 'fruit', 'fruit']);
  assert.deepEqual(CROPS.filter((c) => c.regrow).map((c) => c.id), ['crop.strawberry', 'crop.tomato', 'crop.mint'], 'tragen erneut');
  for (const c of CROPS) {
    const n = c.id.slice(5);
    assert.deepEqual([c.seed, c.produce], [SEED_OF(n), `item.crop.${n}`], c.id);
    assert.ok(['vegetable', 'fruit', 'grain', 'flower', 'herb'].includes(c.kind), c.id);
    assert.ok(Number.isInteger(c.days) && c.days >= 3 && c.days <= 8, `${c.id}: 3 bis 8 Tage`);
    assert.ok(c.days < 14, `${c.id}: reift in ihrer Jahreszeit (am 1. gesät)`);
    if (c.regrow) assert.ok(Number.isInteger(c.regrow) && c.regrow > 0 && c.regrow < c.days, c.id);
    assert.ok(Number.isInteger(c.yield) && c.yield >= 1, c.id);
    assert.ok(c.seasons.length && c.seasons.every((s) => SEASONS.includes(s)), c.id);
    assert.ok(Object.isFrozen(c) && Object.isFrozen(c.seasons), c.id);
    assert.equal(CF.cropOfSeed(c.seed), c);
    assert.equal(cropById(c.id), c);
  }
  assert.equal(CROPS[0].seed, 'item.seed.carrot', 'Möhre behält ihre Saat');
  assert.equal(CF.cropOfSeed('item.crop.carrot'), null);
  assert.equal(cropById('crop.kohl'), null);
  assert.ok(Object.isFrozen(CROPS));
  assert.deepEqual(wire(CF.SEED_SOURCES), { 'block.seeds': { itemId: 'item.seed.carrot', each: 3 } });
});

test('Tiere, Bienen, Futter und Konstanten wie 11.3', () => {
  assert.deepEqual(wire(ANIMALS), [
    { id: 'animal.chicken', name: 'Huhn', item: 'item.animal.chicken', product: 'item.egg', every: 1, eats: 1, roam: 3 },
    { id: 'animal.goat', name: 'Ziege', item: 'item.animal.goat', product: 'item.milk.goat', every: 2, eats: 1, roam: 4 },
    { id: 'animal.cow', name: 'Kuh', item: 'item.animal.cow', product: 'item.milk.cow', every: 1, eats: 2, roam: 4 },
    { id: 'animal.sheep', name: 'Schaf', item: 'item.animal.sheep', product: 'item.wool', every: 4, eats: 1, roam: 4 },
  ]);
  assert.ok(Object.isFrozen(ANIMALS) && ANIMALS.every(Object.isFrozen));
  assert.deepEqual([CF.TROUGH_MAX, CF.TROUGH_ANIMALS, CF.HIVE_EVERY, CF.HIVE_FLOWERS, CF.HIVE_RADIUS, CF.STAGES], [20, 4, 4, 3, 5, 4]);
  assert.deepEqual([CF.FEED, CF.HONEY, CF.MOOD_MAX, CF.MOOD_START], ['item.feed', 'item.honey', 5, 3]);
  assert.deepEqual(CF.WEATHER, ['sun', 'rain', 'storm', 'snow', 'fog']);
  for (const a of ANIMALS) {
    assert.equal(CF.animalById(a.id), a);
    assert.equal(CF.animalOfItem(a.item), a);
  }
  assert.equal(CF.animalOfItem('item.feed'), null);
});

test('FARM_ITEMS: Saat, Ernte, Tierprodukte, Futter, Tiere mit Preisen, alle in ITEMS', () => {
  assert.equal(FARM_ITEMS[0].id, 'item.seed.carrot');
  const ids = FARM_ITEMS.map((i) => i.id);
  assert.deepEqual(ids, [
    ...CROP_NAMES.map(SEED_OF), ...CROP_NAMES.map((n) => `item.crop.${n}`),
    'item.egg', 'item.milk.goat', 'item.milk.cow', 'item.wool', 'item.honey', 'item.feed',
    'item.animal.chicken', 'item.animal.goat', 'item.animal.cow', 'item.animal.sheep',
  ]);
  for (const it of FARM_ITEMS) {
    assert.equal(itemDef(it.id), it, `${it.id} steht in ITEMS`);
    assert.ok(Object.isFrozen(it) && Object.isFrozen(it.color), it.id);
    assert.ok(it.name.length >= 2 && it.name.length <= 24, it.id);
    const k = it.kind;
    if (k === 'seed') assert.ok(it.buy >= 5 && it.buy <= 40 && !('sell' in it), `${it.id}: Saat 5 bis 40`);
    if (k === 'crop' || k === 'product') assert.ok(Number.isInteger(it.sell) && it.sell > 0 && !('buy' in it), `${it.id}: sell`);
    if (k === 'animal') assert.ok(it.buy >= 150 && it.buy <= 600, `${it.id}: Tier 150 bis 600`);
    if (k === 'feed') assert.equal(it.buy, 5);
  }
  assert.deepEqual(FARM_ITEMS.filter((i) => i.kind === 'animal').map((i) => i.buy), [150, 300, 600, 400]);
  for (const a of ANIMALS) assert.equal(itemDef(a.product)?.kind, 'product', a.product);
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
});

test('Preise: ein gut gepflegtes Beet von 12 Feldern bringt über eine Jahreszeit spürbar mehr, als die Saat kostet', (tc) => {
  // Pflege: am 1. Tag der Jahreszeit säen, täglich gießen, am Morgen der Reife ernten und gleich neu säen, wenn die neue
  // Pflanze noch in der Jahreszeit reift. Erneut tragende Pflanzen bleiben stehen.
  for (const c of CROPS) {
    for (const season of c.seasons) {
      let cost = 0, value = 0, sown = null, due = null;
      const ok = (d) => d <= 14;                     // Tag d der Jahreszeit: reift die Pflanze noch in ihr?
      for (let d = 1; d <= 14; d++) {
        if (due === d) { value += itemDef(c.produce).sell * c.yield; due = c.regrow ? d + c.regrow : null; if (!c.regrow) sown = null; }
        if (sown === null && ok(d + c.days)) { sown = d; due = d + c.days; cost += itemDef(c.seed).buy; }
      }
      const ratio = value / cost;
      tc.diagnostic(`${c.id} ${season}: Saat ${cost * 12}, Ernte ${value * 12} Münzen (×${ratio.toFixed(2)})`);
      assert.ok(ratio >= 1.5, `${c.id} in ${season}: Ernte ${value} gegen Saat ${cost}`);
    }
  }
});

test('stageOf: Keim, Jungpflanze, groß, reif; days fehlt gilt als 0; unbekannte Pflanze 0', () => {
  for (const c of CROPS) {
    const stages = Array.from({ length: c.days + 2 }, (_, d) => stageOf(c, d));
    assert.equal(stageOf(c, undefined), 0, c.id);
    assert.equal(stageOf(c.id, c.days), 3, `${c.id} per Kennung`);
    assert.deepEqual([...new Set(stages)], [0, 1, 2, 3], `${c.id}: alle vier Stufen in Reihenfolge`);
    assert.ok(stages.every((s, i) => i === 0 || s >= stages[i - 1]), c.id);
    assert.ok(stages.slice(0, c.days).every((s) => s < 3) && stages[c.days] === 3, `${c.id}: reif genau ab days`);
  }
  assert.equal(stageOf('crop.kohl', 9), 0);
  assert.equal(stageOf(null, 9), 0);
  assert.equal(stageOf(CROPS[0], -2), 0);
});

// ---------------------------------------------------------------------------
// Wetter
// ---------------------------------------------------------------------------
test('weatherOf: Tag 1 sonnig, Schnee nur im Winter, Regen und Gewitter nur außerhalb, je Jahreszeit zwei Regentage, rein', (tc) => {
  const seeds = [0, 1, 7, 20261202, 20261203, 4294967295, 2 ** 40 + 7, -5, 3.75, 'glimmer'];
  const seen = new Set();
  for (const seed of seeds) {
    assert.equal(weatherOf(seed, 1), 'sun', `${seed}: erster Tag`);
    for (let year = 0; year < 3; year++) {
      for (let s = 0; s < 4; s++) {
        const days = Array.from({ length: 14 }, (_, i) => year * YEAR_DAYS + s * 14 + i + 1);
        const w = days.map((d) => weatherOf(seed, d));
        w.forEach((x) => seen.add(x));
        assert.ok(w.every((x) => CF.WEATHER.includes(x)));
        if (SEASONS[s] === 'winter') assert.ok(!w.includes('rain') && !w.includes('storm'), `${seed}: kein Regen im Winter`);
        else {
          assert.ok(!w.includes('snow'), `${seed}: Schnee nur im Winter`);
          assert.ok(w.filter((x) => x === 'rain').length >= 2, `${seed} Jahr ${year + 1} ${SEASONS[s]}: zwei Regentage`);
        }
        days.forEach((d, i) => assert.equal(weatherOf(seed, d), w[i], 'zweimal gleich'));
      }
    }
  }
  assert.deepEqual([...seen].sort(), [...CF.WEATHER].sort(), 'alle Wetter kommen vor');
  assert.notDeepEqual(Array.from({ length: 56 }, (_, i) => weatherOf(1, i + 1)), Array.from({ length: 56 }, (_, i) => weatherOf(2, i + 1)), 'seed wirkt');
  for (const bad of [0, -1, 1.5, NaN, '3']) assert.throws(() => weatherOf(1, bad), RangeError, String(bad));
  const sign = { sun: '.', rain: 'r', storm: 'G', snow: '*', fog: 'n' };
  const year = Array.from({ length: 56 }, (_, i) => sign[weatherOf(WORLD_SEED, i + 1)]).join('');
  tc.diagnostic(`Testjahr seed ${WORLD_SEED} (. Sonne, r Regen, G Gewitter, * Schnee, n Nebel): ${year.slice(0, 14)} | ${year.slice(14, 28)} | ${year.slice(28, 42)} | ${year.slice(42)}`);
});

// ---------------------------------------------------------------------------
// Tiere im Bild
// ---------------------------------------------------------------------------
test('animalPose: rein, ruhig um home innerhalb von roam auf der Höhe von home, stetig, yaw in Laufrichtung', () => {
  const home = [26, 1, 10];
  for (const a of ANIMALS) {
    for (const id of ['a1', 'a17', 'a256', 'a99999']) {
      const animal = { id, kind: a.id, home };
      let last = null, moved = 0;
      const yaws = new Set();
      for (let tick = 0; tick < 6000; tick += 1) {
        const p = animalPose(animal, tick);
        assert.deepEqual(p, animalPose(wire(animal), tick), 'rein');
        assert.equal(p.pos[1], home[1]);
        assert.ok(Math.abs(p.pos[0] - home[0] - 0.5) <= a.roam && Math.abs(p.pos[2] - home[2] - 0.5) <= a.roam, `${a.id} ${id} ${tick}: in roam`);
        const k = p.yaw / (Math.PI / 4);
        assert.ok(Number.isInteger(Math.round(k)) && Math.abs(k - Math.round(k)) < 1e-12 && k > -4 && k <= 4, `yaw ${p.yaw}`);
        yaws.add(Math.round(k));
        if (last) {
          const d = Math.hypot(p.pos[0] - last.pos[0], p.pos[2] - last.pos[2]);
          assert.ok(d <= Math.SQRT2 / CF.POSE_STEP + 1e-9, `${a.id} ${id} ${tick}: kein Sprung (${d})`);
          if (d > 0) {
            moved++;
            const dir = [(p.pos[0] - last.pos[0]) / d, (p.pos[2] - last.pos[2]) / d];
            assert.ok(Math.abs(-Math.sin(p.yaw) - dir[0]) < 1e-9 && Math.abs(-Math.cos(p.yaw) - dir[1]) < 1e-9, 'Blick in Laufrichtung (8.1)');
          }
        }
        last = p;
      }
      assert.ok(moved > 200 && moved < 6000 * 0.6, `${a.id} ${id}: geht und steht (${moved})`);
      assert.ok(yaws.size >= 2);
    }
  }
  // zwei Tiere am selben Trog laufen nicht im Gleichschritt, der Ort hängt nur an Kennung, Art, home und Uhr
  const p1 = animalPose({ id: 'a1', kind: 'animal.cow', home }, 1234), p2 = animalPose({ id: 'a2', kind: 'animal.cow', home }, 1234);
  assert.notDeepEqual(p1.pos, p2.pos);
  assert.deepEqual(animalPose({ id: 'a1', kind: 'animal.cow', home, mood: 0, ready: true }, 1234), p1);
  assert.deepEqual(animalPose({ id: 'a1', kind: 'animal.cow', home }, 1234.5).pos.length, 3, 'gebrochene Uhr');
});

// ---------------------------------------------------------------------------
// Regeln: Prüfreihenfolge wie 11.3
// ---------------------------------------------------------------------------
const NEAR_A = [5.5, 1, 4.5];       // a steht am Beet: [5,0,2] bis [8,0,5] in Reichweite

test('seed.take bleibt wie 10.3 (Hofprobe), Registrierung: farmRules mit allen Regeln aus 11.3', () => {
  assert.deepEqual(Object.keys(farmRules), ['seed.take', 'farm.till', 'farm.sow', 'farm.water', 'can.fill', 'farm.harvest', 'farm.clear',
    'animal.place', 'animal.feed', 'animal.pet', 'animal.collect', 'hive.collect']);
  assert.ok(Object.isFrozen(farmRules) && Object.isFrozen(farmSystem));
  assert.equal(farmSystem.id, 'farm');
  for (const k of Object.keys(farmRules)) assert.equal(Object.hasOwn(baseRules, k), false, k);
  const t = farm(checkpoint());
  assert.equal(t.reason('a', 'seed.take', { pos: [5, 0, 2] }), 'nothing_there');
});

test('farm.till: invalid · checkTarget · not_tillable · no_energy; Kraft nach Hacke, ohne 5; Gras und Erde', () => {
  const t = farm(checkpoint({ inventory: { b: { items: { 'item.tool.hoe.wood': 1, 'item.tool.hoe.copper': 1 } } } }));
  const energy = (id, value) => t.write([{ collection: 'energy', id, value: { value, max: 100 } }]);
  energy('a', 0);
  for (const p of [{}, { pos: [5, 0] }, { pos: [5.5, 0, 2] }, { pos: '5,0,2' }, { pos: [5, 0, 2], x: 1 }]) assert.equal(t.reason('a', 'farm.till', p), 'invalid', JSON.stringify(p));
  assert.equal(t.reason('a', 'farm.till', { pos: [5, -1, 2] }), 'out_of_bounds', 'vor no_energy');
  assert.equal(t.reason('a', 'farm.till', { pos: [15, 0, 2] }), 'out_of_reach', 'vor no_energy');
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 1, 2] }), 'not_tillable', 'Luft');
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 0, 0] }), 'not_tillable', 'Stein');
  t.write([], [{ pos: [6, 1, 2], blockId: 'block.plank' }]);
  assert.equal(t.reason('a', 'farm.till', { pos: [6, 0, 2] }), 'not_tillable', 'Gras mit Block darüber');
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 0, 2] }), 'no_energy', 'ohne Hacke 5, a hat 0');
  energy('a', 4);
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 0, 2] }), 'no_energy');
  energy('a', 5);
  const d = t.ok('a', 'farm.till', { pos: [5, 0, 2] });
  assert.deepEqual(d.blocks, [{ pos: [5, 0, 2], blockId: 'block.soil' }]);
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,2', 'energy/a', 'lastActions/a']);
  assert.deepEqual(t.rec('field', '5,0,2'), { pos: [5, 0, 2], tilled: 0 });
  assert.deepEqual(t.rec('energy', 'a'), { value: 0, max: 100 });
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 0, 2] }), 'not_tillable', 'Ackerboden');
  // Hacke aus dem Inventar: Kupfer kostet 2 (die beste), Erde lässt sich hacken
  t.place({ b: [3.5, 1, 6.5] });
  assert.equal(t.reason('b', 'farm.till', { pos: DIRT }), 'ok');
  assert.equal(t.world.getBlock(...DIRT), 'block.soil');
  assert.deepEqual(t.rec('energy', 'b'), { value: 98, max: 100 });
  assert.equal(toolOf({ items: t.items('b') }, 'hoe').energy, 2);
  t.same('farm.till');
});

test('farm.sow: invalid · checkTarget · not_soil · wrong_season · no_material; crop = { id, sown, by }', () => {
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.seed.carrot': 1, 'item.seed.tomato': 1 }, bar: [null, null, null, null, null, null, null, null, null] } } }));
  t.ok('a', 'farm.till', { pos: [5, 0, 2] });
  t.ok('a', 'farm.till', { pos: [6, 0, 2] });
  for (const p of [{ pos: [5, 0, 2] }, { pos: [5, 0, 2], itemId: 'crop.carrot' }, { pos: [5, 0, 2], itemId: 'item.crop.carrot' }, { pos: [5, 0, 2], itemId: 'block.plank' }, { pos: [5, 0], itemId: 'item.seed.carrot' }, { pos: [5, 0, 2], itemId: 'item.seed.carrot', n: 1 }]) {
    assert.equal(t.reason('a', 'farm.sow', p), 'invalid', JSON.stringify(p));
  }
  assert.equal(t.reason('a', 'farm.sow', { pos: [5, 40, 2], itemId: 'item.seed.kale' }), 'out_of_bounds');
  assert.equal(t.reason('a', 'farm.sow', { pos: [15, 0, 2], itemId: 'item.seed.kale' }), 'out_of_reach');
  assert.equal(t.reason('a', 'farm.sow', { pos: [7, 0, 2], itemId: 'item.seed.kale' }), 'not_soil', 'Gras');
  t.write([], [{ pos: [7, 0, 3], blockId: 'block.soil' }]);
  assert.equal(t.reason('a', 'farm.sow', { pos: [7, 0, 3], itemId: 'item.seed.kale' }), 'not_soil', 'Ackerboden ohne Feld');
  assert.equal(t.reason('a', 'farm.sow', { pos: [5, 0, 2], itemId: 'item.seed.kale' }), 'wrong_season', 'Grünkohl im Frühling, vor no_material');
  assert.equal(t.reason('a', 'farm.sow', { pos: [5, 0, 2], itemId: 'item.seed.tomato' }), 'wrong_season', 'Tomate im Frühling');
  assert.equal(t.reason('a', 'farm.sow', { pos: [5, 0, 2], itemId: 'item.seed.lettuce' }), 'no_material');
  const d = t.ok('a', 'farm.sow', { pos: [5, 0, 2], itemId: 'item.seed.carrot' });
  assert.deepEqual(d.blocks, [{ pos: [5, 0, 2], blockId: 'block.soil_sown' }]);
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,2', 'inventory/a', 'lastActions/a'], 'säen kostet keine Kraft');
  assert.deepEqual(t.rec('field', '5,0,2'), { pos: [5, 0, 2], tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: 'a' } });
  assert.equal(t.reason('a', 'farm.sow', { pos: [5, 0, 2], itemId: 'item.seed.tomato' }), 'not_soil', 'schon besät');
  // im Sommer geht die Tomate, die Möhre nicht mehr
  t.morning(15);
  assert.equal(t.reason('a', 'farm.sow', { pos: [6, 0, 2], itemId: 'item.seed.carrot' }), 'wrong_season');
  t.ok('a', 'farm.sow', { pos: [6, 0, 2], itemId: 'item.seed.tomato' });
  assert.deepEqual(t.rec('field', '6,0,2').crop, { id: 'crop.tomato', sown: tickAt(15, 6), by: 'a' });
  t.same('farm.sow');
});

test('farm.water und can.fill: Prüfreihenfolge, Kanne aus dem Inventar, Wasser aus Quelle oder ctx.water', () => {
  const t = farm(checkpoint({ inventory: { b: { items: { 'item.tool.can.wood': 1, 'item.tool.can.copper': 1 } } } }), { reach: 5 });
  t.ok('a', 'farm.till', { pos: [5, 0, 2] });
  t.place({ b: NEAR_A });
  // farm.water
  for (const p of [{}, { pos: [5, 0] }, { pos: [5, 0, 2], can: 1 }]) assert.equal(t.reason('a', 'farm.water', p), 'invalid');
  assert.equal(t.reason('a', 'farm.water', { pos: [5, -3, 2] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'farm.water', { pos: [15, 0, 2] }), 'out_of_reach');
  assert.equal(t.reason('a', 'farm.water', { pos: [6, 0, 2] }), 'not_soil', 'Gras ohne Feld, a hat keine Kanne');
  assert.equal(t.reason('a', 'farm.water', { pos: [5, 0, 2] }), 'no_tool', 'keine Kanne, auch kein Wasser');
  assert.equal(t.reason('b', 'farm.water', { pos: [5, 0, 2] }), 'no_water', 'Kanne leer');
  t.write([{ collection: 'can', id: 'b', value: { water: 2 } }, { collection: 'energy', id: 'b', value: { value: 0, max: 100 } }]);
  assert.equal(t.reason('b', 'farm.water', { pos: [5, 0, 2] }), 'no_energy');
  t.write([{ collection: 'energy', id: 'b', value: { value: 1, max: 100 } }]);
  const d = t.ok('b', 'farm.water', { pos: [5, 0, 2] });
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,2', 'can/b', 'energy/b', 'lastActions/b']);
  assert.deepEqual(d.blocks, []);
  assert.deepEqual(t.rec('field', '5,0,2'), { pos: [5, 0, 2], tilled: 0, wet: 1 });
  assert.deepEqual(t.rec('can', 'b'), { water: 1 });
  assert.equal(t.reason('b', 'farm.water', { pos: [5, 0, 2] }), 'not_needed', 'heute schon nass, vor no_energy');
  t.write([{ collection: 'can', id: 'b', value: { water: 0 } }]);
  assert.equal(t.reason('b', 'farm.water', { pos: [5, 0, 2] }), 'no_water', 'no_water vor not_needed');
  // gesät lässt sich auch gießen, am nächsten Tag wieder
  t.morning(2);
  t.write([{ collection: 'can', id: 'b', value: { water: 3 } }]);
  t.ok('b', 'farm.water', { pos: [5, 0, 2] });
  assert.equal(t.rec('field', '5,0,2').wet, 2);
  // can.fill an der Quelle (block.water): b steht am Bach
  t.place({ b: [25.5, 1, 5.5] });
  for (const p of [{}, { pos: [25, 1] }, { pos: WATER_CELL, n: 2 }]) assert.equal(t.reason('b', 'can.fill', p), 'invalid');
  assert.equal(t.reason('b', 'can.fill', { pos: [25, 99, 3] }), 'out_of_bounds');
  assert.equal(t.reason('b', 'can.fill', { pos: [5, 1, 2] }), 'out_of_reach');
  t.place({ a: [25.5, 1, 5.5] });
  assert.equal(t.reason('a', 'can.fill', { pos: FLOW_CELL }), 'no_tool', 'vor no_water');
  assert.equal(t.reason('b', 'can.fill', { pos: FLOW_CELL }), 'no_water', 'ohne ctx.water nur die Quelle');
  assert.equal(t.reason('b', 'can.fill', { pos: [25, 0, 3] }), 'no_water', 'Stein');
  const f = t.ok('b', 'can.fill', { pos: WATER_CELL });
  assert.deepEqual(f.records.map((r) => `${r.collection}/${r.id}`), ['can/b', 'lastActions/b'], 'Füllen kostet keine Kraft');
  assert.deepEqual(t.rec('can', 'b'), { water: 20 }, 'Füllmenge der besten Kanne (Kupfer)');
  // abgeleitetes Wasser über ctx.water.levelAt (Regel direkt mit dem ctx aus 11.2)
  const water = waterStub();
  const ctx = { ...t.ctx(), water, actor: t.state().actors.b };
  assert.deepEqual(farmRules['can.fill'](ctx, { actorId: 'b', payload: { pos: FLOW_CELL } }), { records: [{ collection: 'can', id: 'b', value: { water: 20 } }] });
  assert.deepEqual(farmRules['can.fill'](ctx, { actorId: 'b', payload: { pos: [23, 1, 3] } }), { reject: 'no_water' });
  assert.deepEqual(farmRules['can.fill']({ ...ctx, water: null }, { actorId: 'b', payload: { pos: FLOW_CELL } }), { reject: 'no_water' }, 'ctx.water null');
  t.same('Wasser');
});

test('farm.harvest: invalid · checkTarget · not_soil · not_ripe · no_energy; reif, erneut tragend, tot', () => {
  const t = farm(checkpoint({ inventory: { a: { items: {}, bar: ['block.plank', null, null, null, null, null, null, null, null] } } }));
  const crop = (pos, value) => t.write([{ collection: 'field', id: key(pos), value: { pos, tilled: 0, ...(value ? { crop: value } : {}) } }], [{ pos, blockId: value ? 'block.soil_sown' : 'block.soil' }]);
  crop([5, 0, 2], { id: 'crop.carrot', sown: 0, by: 'a', days: 4, ripe: true });
  crop([6, 0, 2], { id: 'crop.strawberry', sown: 0, by: 'b', days: 7, ripe: true });
  crop([7, 0, 2], { id: 'crop.potato', sown: 0, by: 'b', days: 3 });
  crop([5, 0, 3], { id: 'crop.lettuce', sown: 0, by: 'a', days: 2, dead: true });
  crop([6, 0, 3], null);
  t.write([{ collection: 'energy', id: 'a', value: { value: 0, max: 100 } }]);
  for (const p of [{}, { pos: [5, 0] }, { pos: [5, 0, 2], all: true }]) assert.equal(t.reason('a', 'farm.harvest', p), 'invalid');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [5, -1, 2] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [15, 0, 2] }), 'out_of_reach');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [7, 0, 3] }), 'not_soil', 'Gras');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [6, 0, 3] }), 'not_soil', 'Feld ohne Pflanze');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [7, 0, 2] }), 'not_ripe', 'vor no_energy');
  assert.equal(t.reason('a', 'farm.harvest', { pos: [5, 0, 2] }), 'no_energy');
  // tot: ohne Ernte und ohne Kraft weg
  const dead = t.ok('a', 'farm.harvest', { pos: [5, 0, 3] });
  assert.deepEqual(dead.blocks, [{ pos: [5, 0, 3], blockId: 'block.soil' }]);
  assert.deepEqual(dead.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,3', 'lastActions/a']);
  assert.deepEqual(t.rec('field', '5,0,3'), { pos: [5, 0, 3], tilled: 0 });
  t.write([{ collection: 'energy', id: 'a', value: { value: 10, max: 100 } }]);
  // reif: Ernte ins Inventar (auf die Leiste), Pflanze weg
  const ripe = t.ok('a', 'farm.harvest', { pos: [5, 0, 2] });
  assert.deepEqual(ripe.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,2', 'inventory/a', 'energy/a', 'lastActions/a']);
  assert.deepEqual(t.rec('field', '5,0,2'), { pos: [5, 0, 2], tilled: 0 });
  assert.equal(t.world.getBlock(5, 0, 2), 'block.soil');
  assert.deepEqual(t.rec('inventory', 'a'), { items: { 'item.crop.carrot': 1 }, bar: ['block.plank', 'item.crop.carrot', null, null, null, null, null, null, null] });
  assert.deepEqual(t.rec('energy', 'a'), { value: 9, max: 100 });
  // erneut tragend: days = crop.days − regrow, ripe entfällt, der Block bleibt besät
  const again = t.ok('a', 'farm.harvest', { pos: [6, 0, 2] });
  assert.deepEqual(again.blocks, []);
  assert.deepEqual(t.rec('field', '6,0,2').crop, { id: 'crop.strawberry', sown: 0, by: 'b', days: 4 });
  assert.equal(t.world.getBlock(6, 0, 2), 'block.soil_sown');
  assert.equal(t.items('a')['item.crop.strawberry'], 1);
  assert.equal(t.reason('a', 'farm.harvest', { pos: [6, 0, 2] }), 'not_ripe');
  // Mehrfachernte: Kartoffel gibt zwei Stück
  t.write([{ collection: 'field', id: '7,0,2', value: { pos: [7, 0, 2], tilled: 0, crop: { id: 'crop.potato', sown: 0, by: 'b', days: 6, ripe: true } } }]);
  t.ok('a', 'farm.harvest', { pos: [7, 0, 2] });
  assert.equal(t.items('a')['item.crop.potato'], 2);
  t.same('farm.harvest');
});

test('farm.clear: invalid · checkTarget · not_soil; leeres Feld wird wieder Gras', () => {
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.seed.carrot': 2 } } } }));
  t.ok('a', 'farm.till', { pos: [5, 0, 2] });
  t.ok('a', 'farm.till', { pos: [6, 0, 2] });
  t.ok('a', 'farm.sow', { pos: [6, 0, 2], itemId: 'item.seed.carrot' });
  t.write([], [{ pos: [7, 0, 2], blockId: 'block.soil' }]);
  for (const p of [{}, { pos: [5, 0] }, { pos: [5, 0, 2], x: 0 }]) assert.equal(t.reason('a', 'farm.clear', p), 'invalid');
  assert.equal(t.reason('a', 'farm.clear', { pos: [5, -1, 2] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'farm.clear', { pos: [15, 0, 2] }), 'out_of_reach');
  assert.equal(t.reason('a', 'farm.clear', { pos: [5, 0, 3] }), 'not_soil', 'Gras');
  assert.equal(t.reason('a', 'farm.clear', { pos: [7, 0, 2] }), 'not_soil', 'Ackerboden ohne Feld');
  assert.equal(t.reason('a', 'farm.clear', { pos: [6, 0, 2] }), 'not_soil', 'Feld mit Pflanze');
  const d = t.ok('a', 'farm.clear', { pos: [5, 0, 2] });
  assert.deepEqual(d.blocks, [{ pos: [5, 0, 2], blockId: 'block.grass' }]);
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['field/5,0,2', 'lastActions/a']);
  assert.equal(t.rec('field', '5,0,2'), null);
  assert.equal(t.reason('a', 'farm.till', { pos: [5, 0, 2] }), 'ok', 'wieder hackbar');
  t.same('farm.clear');
});

const AT_TROUGH = [26.5, 1, 12.5];

test('animal.place und animal.feed: Prüfreihenfolge, vier Tiere je Trog, Futter bis TROUGH_MAX', () => {
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.animal.chicken': 5, 'item.animal.cow': 1, 'item.feed': 30 } } }, actors: { a: { pos: AT_TROUGH } } }));
  t.morning(3);
  for (const p of [{ pos: T1 }, { pos: T1, itemId: 'item.feed' }, { pos: T1, itemId: 'animal.chicken' }, { pos: [26, 1], itemId: 'item.animal.chicken' }, { pos: T1, itemId: 'item.animal.chicken', n: 1 }]) {
    assert.equal(t.reason('a', 'animal.place', p), 'invalid', JSON.stringify(p));
  }
  assert.equal(t.reason('a', 'animal.place', { pos: [26, -1, 10], itemId: 'item.animal.sheep' }), 'out_of_bounds');
  assert.equal(t.reason('a', 'animal.place', { pos: [5, 0, 2], itemId: 'item.animal.sheep' }), 'out_of_reach');
  assert.equal(t.reason('a', 'animal.place', { pos: [26, 0, 11], itemId: 'item.animal.sheep' }), 'nothing_there', 'kein Trog');
  assert.equal(t.reason('a', 'animal.place', { pos: T1, itemId: 'item.animal.sheep' }), 'no_material');
  const rev = t.state().rev;
  const d = t.ok('a', 'animal.place', { pos: T1, itemId: 'item.animal.cow' });
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), [`animal/a${rev + 1}`, 'inventory/a', 'lastActions/a']);
  assert.deepEqual(t.rec('animal', `a${rev + 1}`), { id: `a${rev + 1}`, kind: 'animal.cow', home: T1, born: 3, since: 0, mood: 3 });
  for (let i = 0; i < 3; i++) t.ok('a', 'animal.place', { pos: T1, itemId: 'item.animal.chicken' });
  assert.equal(t.reason('a', 'animal.place', { pos: T1, itemId: 'item.animal.chicken' }), 'no_room', 'vier Tiere am Trog');
  assert.equal(t.reason('a', 'animal.place', { pos: T1, itemId: 'item.animal.sheep' }), 'no_material', 'no_material vor no_room');
  t.ok('a', 'animal.place', { pos: T2, itemId: 'item.animal.chicken' });
  assert.equal(Object.keys(t.state().records.animal).length, 5);
  assert.equal(t.items('a')['item.animal.chicken'], 1);
  // animal.feed
  for (const p of [{}, { pos: [26, 1] }, { pos: T1, n: 3 }]) assert.equal(t.reason('a', 'animal.feed', p), 'invalid');
  assert.equal(t.reason('a', 'animal.feed', { pos: [26, 30, 10] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'animal.feed', { pos: [5, 0, 2] }), 'out_of_reach');
  assert.equal(t.reason('a', 'animal.feed', { pos: [26, 0, 11] }), 'nothing_there');
  assert.equal(t.reason('b', 'animal.feed', { pos: [8, 0, 2] }), 'nothing_there', 'nothing_there vor no_material');
  t.place({ b: AT_TROUGH });
  assert.equal(t.reason('b', 'animal.feed', { pos: T1 }), 'no_material');
  const f = t.ok('a', 'animal.feed', { pos: T1 });
  assert.deepEqual(f.records.map((r) => `${r.collection}/${r.id}`), [`trough/${key(T1)}`, 'inventory/a', 'lastActions/a']);
  assert.deepEqual(t.rec('trough', key(T1)), { pos: T1, feed: 5 }, 'höchstens fünf auf einmal (H18)');
  for (let i = 0; i < 3; i++) t.ok('a', 'animal.feed', { pos: T1 });
  assert.deepEqual(t.rec('trough', key(T1)), { pos: T1, feed: 20 });
  assert.equal(t.items('a')['item.feed'], 10, 'nur so viel, wie passt');
  assert.equal(t.reason('a', 'animal.feed', { pos: T1 }), 'full');
  for (let i = 0; i < 2; i++) t.ok('a', 'animal.feed', { pos: T2 });
  assert.deepEqual(t.rec('trough', key(T2)), { pos: T2, feed: 10 }, 'so viel, wie vorhanden');
  assert.equal(t.items('a')['item.feed'], undefined);
  assert.equal(t.reason('a', 'animal.feed', { pos: T1 }), 'no_material', 'no_material vor full');
  t.same('Tiere setzen und füttern');
});

test('animal.pet, animal.collect und hive.collect: Prüfreihenfolge, Reichweite bis animalPose, Laune 5 gibt zwei', () => {
  const t = farm(checkpoint({ inventory: { b: { items: {} } } }));
  t.morning(4);
  const tick = t.state().clock.tick;
  const hen = { id: 'a7', kind: 'animal.chicken', home: T1, born: 1, since: 1, mood: 4, ready: true };
  t.write([{ collection: 'animal', id: 'a7', value: hen }]);
  const pose = animalPose(hen, tick).pos;
  for (const kind of ['animal.pet', 'animal.collect']) {
    for (const p of [{}, { id: 7 }, { id: '' }, { id: 'a7', x: 1 }, { pos: T1 }]) assert.equal(t.reason('a', kind, p), 'invalid', `${kind} ${JSON.stringify(p)}`);
    assert.equal(t.reason('a', kind, { id: 'a8' }), 'nothing_there', kind);
    assert.equal(t.reason('a', kind, { id: 'a7' }), 'out_of_reach', `${kind}: a steht am Beet`);
  }
  t.place({ a: pose, b: [pose[0] + 3.4, pose[1], pose[2]] });
  const d = t.ok('a', 'animal.pet', { id: 'a7' });
  assert.deepEqual(d.records.map((r) => `${r.collection}/${r.id}`), ['animal/a7', 'lastActions/a'], 'Streicheln kostet nichts');
  assert.deepEqual(t.rec('animal', 'a7'), { ...hen, mood: 5, petted: 4 });
  assert.equal(t.reason('b', 'animal.pet', { id: 'a7' }), 'not_needed', 'heute schon gestreichelt, auch von der anderen');
  t.ok('b', 'animal.collect', { id: 'a7' });
  assert.deepEqual(t.rec('animal', 'a7'), { id: 'a7', kind: 'animal.chicken', home: T1, born: 1, since: 0, mood: 5, petted: 4 });
  assert.equal(t.items('b')['item.egg'], 2, 'Laune 5: zwei Eier');
  assert.equal(t.reason('b', 'animal.collect', { id: 'a7' }), 'not_ready');
  t.morning(5);
  t.place({ b: animalPose(hen, t.state().clock.tick).pos });           // das Tier ist weitergelaufen
  assert.equal(t.reason('b', 'animal.pet', { id: 'a7' }), 'ok', 'am nächsten Tag wieder');
  assert.equal(t.rec('animal', 'a7').mood, 5, 'höchstens 5');
  t.write([{ collection: 'animal', id: 'a7', value: { ...t.rec('animal', 'a7'), mood: 2, ready: true } }]);
  t.ok('b', 'animal.collect', { id: 'a7' });
  assert.equal(t.items('b')['item.egg'], 3, 'sonst eins');
  // hive.collect
  t.place({ a: [10.5, 1, 16.5] });
  for (const p of [{}, { pos: [10, 1] }, { pos: HIVE, n: 1 }]) assert.equal(t.reason('a', 'hive.collect', p), 'invalid');
  assert.equal(t.reason('a', 'hive.collect', { pos: [10, 1, 99] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'hive.collect', { pos: [1, 1, 1] }), 'out_of_reach');
  assert.equal(t.reason('a', 'hive.collect', { pos: HIVE }), 'nothing_there', 'kein block.hive');
  t.write([], [{ pos: HIVE, blockId: 'block.hive' }]);
  assert.equal(t.reason('a', 'hive.collect', { pos: HIVE }), 'not_ready', 'ohne Datensatz');
  t.write([{ collection: 'hive', id: key(HIVE), value: { pos: HIVE, since: 3 } }]);
  assert.equal(t.reason('a', 'hive.collect', { pos: HIVE }), 'not_ready');
  t.write([{ collection: 'hive', id: key(HIVE), value: { pos: HIVE, since: 4, ready: true } }]);
  const h = t.ok('a', 'hive.collect', { pos: HIVE });
  assert.deepEqual(h.records.map((r) => `${r.collection}/${r.id}`), [`hive/${key(HIVE)}`, 'inventory/a', 'lastActions/a']);
  assert.deepEqual(t.rec('hive', key(HIVE)), { pos: HIVE, since: 0 });
  assert.equal(t.items('a')['item.honey'], 1);
  t.same('Tiere und Bienen');
});

// ---------------------------------------------------------------------------
// farmSystem
// ---------------------------------------------------------------------------
test('farmSystem: farmday anlegen, genau ein Tag je Revision, nichts fällig ohne neuen Tag', () => {
  const t = farm(checkpoint());
  assert.deepEqual(t.system().records, [{ collection: 'farmday', id: 'main', value: { day: 1 } }], 'fehlt farmday: nur heute');
  assert.equal(t.system(), null, 'heute schon abgerechnet');
  t.morning(4);                                  // drei Tage auf einmal (z. B. nach langer Pause): je eine Revision
  const days = [];
  for (let out; (out = t.system());) days.push(out.records.at(-1).value.day);
  assert.deepEqual(days, [2, 3, 4]);
  const causes = t.deltas.slice(-3).map((d) => d.cause);
  assert.deepEqual(causes, ['sys.farm', 'sys.farm', 'sys.farm']);
  // ohne calendar (ältere Welt ohne Tagesabrechnung): farmday = dayOf(state), danach nichts
  const u = farm(checkpoint());
  u.write([{ collection: 'calendar', id: 'main', value: null }, { collection: 'clock', id: 'world', value: { tick: tickAt(9, 12) } }]);
  assert.deepEqual(u.system().records, [{ collection: 'farmday', id: 'main', value: { day: 9 } }]);
  assert.equal(u.system(), null);
  // farmday vor calendar ist nie fällig
  u.write([{ collection: 'calendar', id: 'main', value: { day: 5 } }]);
  assert.equal(u.system(), null);
  t.same('farmday');
});

test('farmSystem: Tiere am selben Trog fressen in der Reihenfolge ihrer Kennung, Hunger senkt die Laune, fehlender Trog', () => {
  const animal = (id, kind, home = T1, more = {}) => ({ collection: 'animal', id, value: { id, kind, home, born: 1, since: 0, mood: 3, ...more } });
  const t = farm(checkpoint({ records: { farmday: { main: { day: 1 } } } }));
  t.write([
    animal('a10', 'animal.cow'), animal('a11', 'animal.chicken'), animal('a12', 'animal.goat'), animal('a20', 'animal.sheep', T2, { mood: 0 }),
    { collection: 'trough', id: key(T1), value: { pos: T1, feed: 3 } },
  ]);
  t.morning(2);
  t.system();
  const a = (id) => t.rec('animal', id);
  assert.deepEqual(a('a10'), { id: 'a10', kind: 'animal.cow', home: T1, born: 1, since: 1, mood: 3, fed: 2, ready: true }, 'Kuh frisst zuerst zwei');
  assert.deepEqual(a('a11'), { id: 'a11', kind: 'animal.chicken', home: T1, born: 1, since: 1, mood: 3, fed: 2, ready: true });
  assert.deepEqual(a('a12'), { id: 'a12', kind: 'animal.goat', home: T1, born: 1, since: 0, mood: 2 }, 'für die Ziege reicht es nicht');
  assert.equal(a('a20').mood, 0, 'nie unter 0, Trog ohne Datensatz');
  assert.deepEqual(t.rec('trough', key(T1)), { pos: T1, feed: 0 });
  // Trog abgebaut: Datensatz weg, Tiere hungern, bis wieder einer steht
  t.write([{ collection: 'trough', id: key(T1), value: { pos: T1, feed: 20 } }], [{ pos: T1, blockId: 'block.air' }]);
  t.morning(3);
  const out = t.system();
  assert.ok(out.records.some((r) => r.collection === 'trough' && r.id === key(T1) && r.value === null), 'Trogdatensatz abgeräumt');
  assert.equal(t.rec('trough', key(T1)), null);
  assert.deepEqual(['a10', 'a11', 'a12'].map((id) => a(id).mood), [2, 2, 1]);
  assert.equal(a('a10').ready, true, 'ein fertiges Produkt bleibt');
  t.write([{ collection: 'trough', id: key(T1), value: { pos: T1, feed: 10 } }], [{ pos: T1, blockId: 'block.trough' }]);
  t.morning(4);
  t.system();
  assert.deepEqual(['a10', 'a11', 'a12'].map((id) => a(id).fed), [4, 4, 4]);
  assert.equal(a('a12').ready, undefined, 'Ziege: erst nach zwei gefütterten Tagen');
  assert.equal(a('a12').since, 1);
  t.morning(5);
  t.system();
  assert.equal(a('a12').ready, true);
  t.same('Tiere');
});

test('farmSystem: Wachstum durch Gießen, Regen oder Wasser in der Nähe, Reife, Tod beim Wechsel, Aufräumen', () => {
  const water = waterStub();
  const t = farm(checkpoint({ records: { farmday: { main: { day: 13 } } } }), { water });
  const field = (pos, crop, more = {}) => ({ collection: 'field', id: key(pos), value: { pos, tilled: 0, ...more, ...(crop ? { crop } : {}) } });
  const sown = (pos) => ({ pos, blockId: 'block.soil_sown' });
  t.write([
    field([5, 0, 2], { id: 'crop.carrot', sown: 0, by: 'a' }, { wet: 13 }),           // gegossen am Vortag
    field([6, 0, 2], { id: 'crop.carrot', sown: 0, by: 'a', days: 1 }, { wet: 12 }),  // vorgestern gegossen: wächst nicht
    field(NEAR, { id: 'crop.lettuce', sown: 0, by: 'a', days: 2 }),                     // Wasser in der Nähe
    field([7, 0, 2], { id: 'crop.mint', sown: 0, by: 'a', days: 4 }, { wet: 13 }),    // wird reif, lebt im Sommer weiter
    field([8, 0, 2], { id: 'crop.lettuce', sown: 0, by: 'a', days: 3, ripe: true }),  // reif, stirbt im Sommer
    field([9, 0, 2], { id: 'crop.kohl', sown: 0, by: 'a', days: 1 }, { wet: 13 }),    // unbekannte Pflanze: bleibt, wie sie ist
    field([10, 0, 2], null),                                                            // Feld auf Gras: wird abgeräumt
    field([11, 0, 2], { id: 'crop.carrot', sown: 0, by: 'a', days: 1, dead: true }, { wet: 13 }),
  ], [[5, 0, 2], [6, 0, 2], NEAR, [7, 0, 2], [8, 0, 2], [9, 0, 2], [11, 0, 2]].map(sown));
  t.morning(14);
  const rainy = ['rain', 'storm'].includes(weatherOf(WORLD_SEED, 13));
  t.system();
  const crop = (pos) => t.rec('field', key(pos))?.crop;
  assert.deepEqual(crop([5, 0, 2]), { id: 'crop.carrot', sown: 0, by: 'a', days: 1 }, 'days entsteht beim ersten Wachstum');
  assert.equal(crop([6, 0, 2]).days, rainy ? 2 : 1, 'nur Regen am Vortag hilft');
  assert.equal(crop(NEAR).days, 3, 'Wasser in der Nähe');
  assert.deepEqual(crop([7, 0, 2]), { id: 'crop.mint', sown: 0, by: 'a', days: 5, ripe: true });
  assert.deepEqual(crop([8, 0, 2]), { id: 'crop.lettuce', sown: 0, by: 'a', days: 3, ripe: true }, 'reif wächst nicht weiter');
  assert.deepEqual(crop([9, 0, 2]), { id: 'crop.kohl', sown: 0, by: 'a', days: 1 });
  assert.equal(t.rec('field', '10,0,2'), null, 'Feld ohne Ackerboden abgeräumt');
  assert.equal(t.rec('field', '5,0,2').wet, 13, 'wet bleibt stehen');
  assert.equal(water.settles, rainy ? 0 : 1, 'settle einmal vor near, nur wenn nötig');
  // Wechsel in den Sommer: Frühlingspflanzen sterben (auch reife), Minze lebt, der Block bleibt besät
  t.morning(15);
  t.system();
  assert.deepEqual(crop([5, 0, 2]), { id: 'crop.carrot', sown: 0, by: 'a', days: 1, dead: true });
  assert.deepEqual(crop([8, 0, 2]), { id: 'crop.lettuce', sown: 0, by: 'a', days: 3, dead: true }, 'ripe entfällt');
  assert.equal(crop([7, 0, 2]).dead, undefined);
  assert.equal(crop([11, 0, 2]).days, 1, 'tot wächst nicht');
  assert.equal(t.world.getBlock(5, 0, 2), 'block.soil_sown');
  t.same('Felder');
});

test('farmSystem: Bienen brauchen drei Blumen ab Stufe 2 im Umkreis, kein Winter, kein Gewitter; neue Stöcke, abgebaute', () => {
  const flower = (pos, days, kind = 'crop.marigold', more = {}) => ({ collection: 'field', id: key(pos), value: { pos, tilled: 0, crop: { id: kind, sown: 0, by: 'a', days, ...more } } });
  const t = farm(checkpoint({ inventory: { b: { items: { 'block.hive': 2 } } }, records: { farmday: { main: { day: 1 } } }, actors: { b: { pos: [10.5, 1, 16.5] } } }));
  t.ok('b', 'block.set', { pos: HIVE, blockId: 'block.hive' });
  t.write([flower([9, 0, 12], 4), flower([10, 0, 12], 4), flower([11, 0, 12], 1), flower([12, 0, 13], 5, 'crop.carrot'), flower([16, 0, 12], 5)],
    [[9, 0, 12], [10, 0, 12], [11, 0, 12], [12, 0, 13], [16, 0, 12]].map((pos) => ({ pos, blockId: 'block.soil_sown' })));
  t.morning(2);
  t.system();
  assert.deepEqual(t.rec('hive', key(HIVE)), { pos: HIVE, since: 0 }, 'neuer Stock: Datensatz mit der ersten Abrechnung, zwei Blumen reichen nicht');
  // dritte Blume groß genug (Möhre zählt nicht, [16,0,12] liegt 6 Blöcke weg)
  t.write([flower([11, 0, 12], 4)]);
  const busyDays = [];
  for (let d = 3; d <= 14; d++) {
    t.morning(d);
    const before = t.rec('hive', key(HIVE)).since;
    const w = weatherOf(WORLD_SEED, d - 1);
    t.system();
    const h = t.rec('hive', key(HIVE));
    if (h.ready) { t.ok('b', 'hive.collect', { pos: HIVE }); busyDays.push(`${d}:honig`); }
    assert.equal(h.since, w === 'storm' ? before : before + 1, `Tag ${d}: Vortag ${w}`);
    assert.equal(!!h.ready, h.since >= CF.HIVE_EVERY);
  }
  assert.ok(t.items('b')['item.honey'] >= 2, `Honig im Frühling: ${busyDays}`);
  // tote Blumen zählen nicht
  t.write([flower([11, 0, 12], 4, 'crop.marigold', { dead: true })]);
  t.morning(15);
  const s15 = t.rec('hive', key(HIVE)).since;
  t.system();
  assert.equal(t.rec('hive', key(HIVE)).since, s15, 'nur zwei lebende Blumen');
  // Winter: auch mit Blumen keine Arbeit (am Vortag Winter)
  t.write([flower([11, 0, 12], 4)]);
  t.write([{ collection: 'farmday', id: 'main', value: { day: 43 } }]);
  t.morning(44);
  const s44 = t.rec('hive', key(HIVE)).since;
  t.system();
  assert.equal(t.rec('hive', key(HIVE)).since, s44, 'Winter');
  // abgebauter Stock: Datensatz weg
  t.ok('b', 'block.remove', { pos: HIVE });
  t.morning(45);
  t.system();
  assert.equal(t.rec('hive', key(HIVE)), null);
  t.same('Bienen');
});

// ---------------------------------------------------------------------------
// Ein festes Testjahr über 56 Tage
// ---------------------------------------------------------------------------
const STOCK = (names) => Object.fromEntries(names.map((n) => [SEED_OF(n), 20]));

function yearStart() {
  return checkpoint({
    inventory: {
      a: { items: { 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, ...STOCK(CROP_NAMES.slice(0, 8)), 'item.feed': 400,
        'item.animal.chicken': 1, 'item.animal.goat': 1, 'item.animal.cow': 1, 'item.animal.sheep': 1 } },
      b: { items: { 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, ...STOCK(CROP_NAMES.slice(8)), 'block.hive': 1 } },
    },
  });
}

const HUNGER = [18, 30];                 // an diesen Tagen füttert niemand (einschließlich)

/** Spielt das Testjahr und prüft unterwegs. → { t, log, summary } */
function playYear() {
  const t = farm(yearStart(), { reach: 1000, water: waterStub() });
  const who = (i) => (i < 8 ? 'a' : 'b');
  const field = (pos) => t.rec('field', key(pos));
  const inSeason = (c, d) => c.seasons.includes(seasonOf(d));
  const canRipen = (c, d) => { for (let x = d + 1; x <= d + c.days; x++) if (!inSeason(c, x)) return false; return true; };
  const water = (actor, pos) => {
    const day = t.rec('calendar', 'main')?.day ?? 1;
    if (['rain', 'storm'].includes(weatherOf(WORLD_SEED, day))) {
      assert.equal(t.reason(actor, 'farm.water', { pos }), 'not_needed');
      return;
    }
    if (!((t.rec('can', actor)?.water ?? 0) >= 1)) t.ok(actor, 'can.fill', { pos: WATER_CELL });
    t.ok(actor, 'farm.water', { pos });
  };
  const due = CROPS.map(() => null);                 // erwarteter Reifetag der lebenden Pflanze, null: keine oder dem Tod geweiht
  const alive = CROPS.map(() => false);
  const ripeDays = CROPS.map(() => []), deaths = CROPS.map(() => []), harvested = CROPS.map(() => 0);
  const seasonChanges = [];

  /** Morgenarbeit an der Hauptpflanze i am Tag d (nach der Abrechnung). */
  function tend(i, d) {
    const c = CROPS[i], pos = MAIN[i], actor = who(i);
    const f = field(pos);
    if (f.crop) {
      if (f.crop.dead) {
        assert.ok(alive[i] && !inSeason(c, d), `${c.id} Tag ${d}: stirbt nur beim Wechsel aus ihrer Jahreszeit`);
        deaths[i].push(d);
        const before = countOf({ items: t.items(actor) }, c.produce);
        t.ok(actor, 'farm.harvest', { pos });
        assert.equal(countOf({ items: t.items(actor) }, c.produce), before, 'tot: keine Ernte');
        alive[i] = false; due[i] = null;
      } else {
        assert.ok(inSeason(c, d), `${c.id} Tag ${d}: lebt nur in ihrer Jahreszeit`);
        if (due[i] !== null) assert.equal(f.crop.days ?? 0, c.days - (due[i] - d), `${c.id} Tag ${d}: Wachstumstage`);
        assert.equal(!!f.crop.ripe, due[i] === d, `${c.id} Tag ${d}: reif genau am erwarteten Morgen`);
        if (f.crop.ripe) {
          ripeDays[i].push(d);
          t.ok(actor, 'farm.harvest', { pos });
          harvested[i] += 1;
          if (c.regrow) due[i] = d + c.regrow; else { alive[i] = false; due[i] = null; }
        }
      }
    }
    if (!alive[i] && inSeason(c, d) && (canRipen(c, d) || !inSeason(c, d + 1))) {
      t.ok(actor, 'farm.sow', { pos, itemId: c.seed });
      alive[i] = true;
      due[i] = canRipen(c, d) ? d + c.days : null;
    }
    if (alive[i] && !field(pos).crop.ripe) water(actor, pos);
    if (due[i] !== null && !canRipen({ ...c, days: due[i] - d }, d)) due[i] = null;   // reift nicht mehr vor dem Wechsel
  }

  // Tag 1: Beete anlegen, säen, gießen, Tiere an den Trog, Bienenstock setzen
  for (let i = 0; i < CROPS.length; i++) t.ok(who(i), 'farm.till', { pos: MAIN[i] });
  for (const pos of [RAIN, NEAR, ...FLOWERS]) t.ok('a', 'farm.till', { pos });
  t.write([{ collection: 'inventory', id: 'a', value: { items: { ...t.items('a'), 'item.seed.carrot': 22, 'item.seed.marigold': 23 } } }], [], 'test.saat');
  for (const pos of [RAIN, NEAR]) t.ok('a', 'farm.sow', { pos, itemId: 'item.seed.carrot' });
  for (const pos of FLOWERS) { t.ok('a', 'farm.sow', { pos, itemId: 'item.seed.marigold' }); water('a', pos); }
  for (let i = 0; i < CROPS.length; i++) tend(i, 1);
  t.ok('b', 'block.set', { pos: HIVE, blockId: 'block.hive' });
  const animalIds = [];
  for (const kind of ['chicken', 'goat', 'cow', 'sheep']) {
    animalIds.push(`a${t.state().rev + 1}`);
    t.ok('a', 'animal.place', { pos: T1, itemId: `item.animal.${kind}` });
  }
  const fill = () => { while ((t.rec('trough', key(T1))?.feed ?? 0) < 20) t.ok('a', 'animal.feed', { pos: T1 }); };
  fill();
  assert.equal(t.system().records[0].value.day, 1, 'erste Abrechnung legt farmday an');

  // Modell für Tiere und Bienen, unabhängig von sim/farm.js nachgerechnet
  const model = Object.fromEntries(animalIds.map((id) => [id, { ...t.rec('animal', id) }]));
  let trough = t.rec('trough', key(T1)).feed;
  const products = Object.fromEntries(ANIMALS.map((a) => [a.product, 0]));
  const hungerProducts = [];
  let hive = null, honey = 0;
  let rainField = 0, nearRipe = null;

  for (let d = 2; d <= YEAR_DAYS + 1; d++) {
    const prev = t.state();
    t.morning(d);
    if (seasonOf(d) !== seasonOf(d - 1)) seasonChanges.push(`${d}:${seasonOf(d - 1)}→${seasonOf(d)}`);
    // Bienen: Blumen ab Stufe 2 am Vortag im Umkreis, Wetter und Jahreszeit des Vortags
    const w = weatherOf(WORLD_SEED, d - 1);
    const flowers = Object.values(prev.records.field ?? {}).filter((f) => f.crop && !f.crop.dead && cropById(f.crop.id)?.kind === 'flower'
      && f.pos.every((v, k) => Math.abs(v - HIVE[k]) <= CF.HIVE_RADIUS) && stageOf(f.crop.id, f.crop.days) >= 2).length;
    const out = t.system();
    assert.equal(out.records.at(-1).value.day, d, `Tag ${d}: genau ein Tag`);
    assert.equal(t.system(), null, `Tag ${d}: danach nichts mehr fällig`);
    hive ??= { since: 0 };
    if (seasonOf(d - 1) !== 'winter' && w !== 'storm' && flowers >= CF.HIVE_FLOWERS) hive.since += 1;
    if (hive.since >= CF.HIVE_EVERY) hive.ready = true;
    assert.deepEqual(t.rec('hive', key(HIVE)), { pos: HIVE, ...hive }, `Tag ${d}: Bienenstock (Vortag ${w}, ${flowers} Blumen)`);
    if (hive.ready) { t.ok('b', 'hive.collect', { pos: HIVE }); honey += 1; hive = { since: 0 }; }
    // Tiere: in der Reihenfolge der Kennung, Futter aus dem Trog
    for (const id of Object.keys(model).sort()) {
      const m = model[id], def = CF.animalById(m.kind);
      if (trough >= def.eats) { trough -= def.eats; m.fed = d; m.since += 1; if (m.since >= def.every) m.ready = true; }
      else m.mood = Math.max(0, m.mood - 1);
      assert.deepEqual(t.rec('animal', id), m, `Tag ${d}: ${m.kind}`);
    }
    assert.equal(t.rec('trough', key(T1)).feed, trough, `Tag ${d}: Trog`);
    for (const id of Object.keys(model).sort()) {
      const m = model[id], def = CF.animalById(m.kind);
      if (m.kind === 'animal.chicken') { t.ok('a', 'animal.pet', { id }); m.mood = Math.min(5, m.mood + 1); m.petted = d; }
      if (m.ready) {
        const n = m.mood >= 5 ? 2 : 1;
        t.ok('a', 'animal.collect', { id });
        products[def.product] += n;
        if (d > HUNGER[0] + 3 && d <= HUNGER[1] + 1) hungerProducts.push(`${d}:${def.product}`);
        delete m.ready; m.since = 0;
      }
    }
    if (d < HUNGER[0] || d > HUNGER[1]) { fill(); trough = 20; }
    // Regenfeld: wächst nur nach Regen oder Gewitter am Vortag, stirbt im Sommer
    if (d <= 15) {
      const f = field(RAIN).crop;
      if (d === 15) assert.equal(f.dead, true, 'Regenfeld stirbt beim Wechsel');
      else {
        if (['rain', 'storm'].includes(w) && rainField < 4) rainField += 1;
        assert.equal(f.days ?? 0, rainField, `Regenfeld Tag ${d}: Vortag ${w}`);
      }
    }
    // Feld am Wasser: wächst jeden Tag ohne Kanne
    const nf = field(NEAR).crop;
    if (nf?.ripe && nearRipe === null) { nearRipe = d; t.ok('b', 'farm.harvest', { pos: NEAR }); }
    // Blumenbeet gießen, solange es nicht reif ist (nicht ernten: die Bienen brauchen es)
    for (const pos of FLOWERS) { const c = field(pos).crop; if (c && !c.ripe && !c.dead) water('a', pos); }
    if (d <= YEAR_DAYS) for (let i = 0; i < CROPS.length; i++) tend(i, d);
    else for (let i = 0; i < CROPS.length; i++) if (field(MAIN[i]).crop?.dead) tend(i, d);
  }
  return { t, ripeDays, deaths, harvested, seasonChanges, products, hungerProducts, honey, nearRipe, rainField };
}

test('Testjahr über 56 Tage: jede Pflanze reift in ihrer Jahreszeit und stirbt beim Wechsel, Regen gießt, Tiere, Bienen', async (tc) => {
  const y = playYear();
  assert.deepEqual(y.seasonChanges, ['15:spring→summer', '29:summer→autumn', '43:autumn→winter', '57:winter→spring'], 'vier Saisonwechsel');
  const lastDay = (c) => Math.max(...c.seasons.map((s) => (SEASONS.indexOf(s) + 1) * 14));
  for (let i = 0; i < CROPS.length; i++) {
    const c = CROPS[i];
    for (const s of c.seasons) assert.ok(y.ripeDays[i].some((d) => seasonOf(d) === s), `${c.id} reift im ${s}`);
    assert.deepEqual(y.deaths[i], [lastDay(c) + 1], `${c.id} stirbt beim Wechsel aus ihrer letzten Jahreszeit`);
    assert.equal(y.t.items(i < 8 ? 'a' : 'b')[c.produce] ?? 0, y.harvested[i] * c.yield, `${c.id}: Ernte im Inventar`);
    tc.diagnostic(`${c.id.padEnd(18)} reif an ${y.ripeDays[i].join(', ')} · tot am ${y.deaths[i]}`);
  }
  assert.equal(y.nearRipe, 5, 'Feld am Wasser reift ohne Kanne nach 4 Tagen');
  assert.ok(y.rainField >= 1, 'Regen hat das Regenfeld gegossen');
  for (const a of ANIMALS) assert.ok(y.products[a.product] > 0, `${a.product} gesammelt`);
  assert.deepEqual(y.hungerProducts, [], 'ohne Futter keine Produkte');
  assert.ok(y.products['item.egg'] > y.products['item.wool'] * 2, 'Huhn täglich, Schaf alle 4 Tage');
  assert.ok(y.honey >= 2, 'Honig');
  tc.diagnostic(`Produkte ${JSON.stringify(y.products)} · Honig ${y.honey} · Regenfeld ${y.rainField} Tage gewachsen`);
  const end = y.t.same('Jahresende');
  assert.equal(end.records.farmday.main.day, YEAR_DAYS + 1);
  tc.diagnostic(`Revisionen ${end.rev} · Fingerabdruck ${(await hashState(end)).slice(0, 16)}`);
});

test('Testjahr deterministisch: zweimal gespielt, dieselben Revisionen und derselbe Fingerabdruck', async () => {
  const one = playYear(), two = playYear();
  assert.equal(JSON.stringify(two.t.deltas), JSON.stringify(one.t.deltas));
  assert.equal(await hashState(two.t.state()), await hashState(one.t.state()));
  assert.equal(await hashState(one.t.folded), await hashState(one.t.state()));
});
