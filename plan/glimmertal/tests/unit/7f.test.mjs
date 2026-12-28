// 7F · Pflanzen und Glimmerwesen — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/7f.test.mjs
// Vertrag: technik.md 16.4, dazu 11.3 (Hofleben), 11.9 (Darstellung) und 14 (Lichtsaat). Auftrag: auftraege/phase-7/7f.md.
//
// Echte Module: content/farm.js, content/recipes.js, content/items.js, sim/* samt sim/farm.js, state.js, save/codec.js,
// render/actors.js, ui/item-icons.js. Regeln { ...baseRules, ...farmRules, ...farmExtraRules, ...craftRules } in der echten Simulation.
// Ersatz wie in unit/2f.test.mjs: Tagesabrechnung von S als Revision 'sys.day' (Uhr 06:00, calendar.main, volle Energie),
// farmSystem fragt die Prüfung selbst. Das Finale (6FIN, parallel) ersetzt eine Revision, die story.finale.done = [… 'abspann']
// setzt (Vertrag 15.2). Jede Revision läuft über Gastgeberin, Gastgerät und reines Nachspielen; alle drei bleiben gleich.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { mod, ROOT } from '../lib.mjs';

const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const SF = await import(mod('glimmer/sim/farm.js'));
const { farmRules, farmExtraRules, farmSystem } = SF;
const { craftRules } = await import(mod('glimmer/sim/crafting.js'));
const CF = await import(mod('glimmer/content/farm.js'));
const R = await import(mod('glimmer/content/recipes.js'));
const { ITEMS, itemDef } = await import(mod('glimmer/content/items.js'));
const { calendarOf, tickAt, timeOf } = await import(mod('glimmer/sim/clock.js'));
const { inventoryOf, countOf } = await import(mod('glimmer/sim/inventory.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { applyDelta, hashState } = await import(mod('glimmer/state.js'));
const codec = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const A = await import(mod('glimmer/render/actors.js'));
const { itemIcon } = await import(mod('glimmer/ui/item-icons.js'));

const { CROPS, FARM_ITEMS, cropById, stageOf } = CF;
const BASE_COMMIT = '2d6d5c7';
const blocks = createBlocks();
const physics = Object.freeze({ moveBody, BODY, raycast });
const RULES = Object.freeze({ ...baseRules, ...farmRules, ...farmExtraRules, ...craftRules });
const wire = (v) => JSON.parse(JSON.stringify(v));
const key = (pos) => pos.join(',');
const seasonOf = (day) => calendarOf(day).season;
const NEW = CROPS.slice(16);
const ANNUAL = NEW.filter((c) => !c.tree);
const TREES = NEW.filter((c) => c.tree);
const GLIMMER = NEW.filter((c) => c.glimmer);
const FINALE = { collection: 'story', id: 'finale', value: { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] } };

// ---------------------------------------------------------------------------
// Prüfhof: Steinboden, Grasfläche, zwei Figuren. Felder je Pflanze in Reihen.
// ---------------------------------------------------------------------------
const WORLD_SEED = 20261207;
const BOUNDS = { min: [-8, 0, -8], max: [56, 16, 40] };

function placeOf() {
  const boxes = [[[0, 0, 0], [47, 0, 31], 'block.stone'], [[1, 0, 1], [46, 0, 30], 'block.grass']];
  const palette = ['block.air', ...new Set(boxes.map((b) => b[2]))];
  const grid = new Map();
  for (const [from, to, id] of boxes) {
    for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) for (let x = from[0]; x <= to[0]; x++) grid.set(`${x},${y},${z}`, palette.indexOf(id));
  }
  const cells = [...grid].map(([k, p]) => [...k.split(',').map(Number), p]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  return { format: 1, id: 'testhof7f', size: [48, 4, 32], palette, cells, anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [5, 1, 4] }, { id: 'spawn.2', kind: 'spawn', pos: [7, 1, 4] }] };
}
const PLACE = placeOf();

function checkpoint({ inventory = {}, records = {}, tick = 0, actors = {} } = {}) {
  return {
    format: 1, generator: 0, worldId: 'w-7f-0001', seed: WORLD_SEED, bounds: wire(BOUNDS), rev: 0,
    places: [{ origin: [0, 0, 0], place: wire(PLACE) }], blockEdits: [],
    actors: {
      a: { id: 'a', slot: 1, pos: [5.5, 1, 4.5], yaw: 0, pitch: 0, ...actors.a },
      b: { id: 'b', slot: 2, pos: [7.5, 1, 4.5], yaw: 0, pitch: 0, ...actors.b },
    },
    clock: { tick },
    records: { inventory: { a: { items: {} }, b: { items: {} }, ...wire(inventory) }, calendar: { main: { day: timeOf(tick).day } }, ...wire(records) },
    lastActions: {},
  };
}

/** Gastgeberin, Gastgerät und Nachspielen über denselben Revisionen (wie unit/2f.test.mjs), dazu Rollentausch. */
function farm(cp, { reach = 1000 } = {}) {
  const config = { reach };
  const worldOf = (s) => createWorld({ meta: { seed: s.seed, generator: s.generator, bounds: s.bounds }, places: s.places, blocks, edits: s.blockEdits });
  const sim = (world, state, rules) => createSimulation({ world, state: wire(state), rules, config, physics, blocks });
  const ids = {};
  const t = {
    folded: wire(cp), deltas: [],
    setup(hostState, guestState) {
      t.world = worldOf(hostState);
      t.host = sim(t.world, hostState, RULES);
      t.guest = sim(worldOf(guestState), guestState, baseRules);
    },
    push(delta, fromHost = false) {
      if (!fromHost) assert.equal(t.host.applyDelta(wire(delta)).applied, true, `Gastgeberin übernimmt ${delta.cause}`);
      assert.equal(t.guest.applyDelta(wire(delta)).applied, true, `Gastgerät übernimmt Revision ${delta.rev}`);
      t.folded = applyDelta(t.folded, wire(delta));
      t.deltas.push(wire(delta));
    },
    submit(actorId, kind, payload, actionId = null) {
      if (actionId === null) ids[actorId] = (ids[actorId] ?? 0) + 1;
      const out = t.host.submitAction(wire({ actorId, actionId: actionId ?? ids[actorId], kind, payload }));
      if (out.delta) t.push(out.delta, true);
      return out;
    },
    lastId: (actorId) => ids[actorId],
    reason(actorId, kind, payload) { return t.submit(actorId, kind, payload).result.reason ?? 'ok'; },
    ok(actorId, kind, payload) {
      const out = t.submit(actorId, kind, payload);
      assert.equal(out.result.reason, null, `${actorId} ${kind} ${JSON.stringify(payload)}`);
      return out.delta;
    },
    state: () => t.host.readState(),
    rec: (collection, id) => t.host.readState().records[collection]?.[id] ?? null,
    count: (actorId, itemId) => countOf(inventoryOf(t.host.readState(), actorId), itemId),
    write(records, blockList = [], cause = 'test') {
      const s = t.host.readState();
      t.push({ worldId: s.worldId, prevRev: s.rev, rev: s.rev + 1, cause, blocks: blockList, records });
    },
    give(actorId, items) {
      const inv = inventoryOf(t.state(), actorId).items;
      const next = { ...inv };
      for (const [id, n] of Object.entries(items)) next[id] = (next[id] ?? 0) + n;
      t.write([{ collection: 'inventory', id: actorId, value: { ...inventoryOf(t.state(), actorId), items: next } }], [], 'test.geben');
    },
    /** Ersatz für daySystem (S): Uhr auf hour:00 des Tags, calendar.main, volle Energie. */
    morning(day, hour = 6) {
      t.write([
        { collection: 'clock', id: 'world', value: { tick: tickAt(day, hour) } },
        { collection: 'calendar', id: 'main', value: { day } },
        { collection: 'energy', id: 'a', value: { value: 100, max: 100 } },
        { collection: 'energy', id: 'b', value: { value: 100, max: 100 } },
      ], [], 'sys.day');
    },
    clockTo(day, hour) { t.write([{ collection: 'clock', id: 'world', value: { tick: tickAt(day, hour) } }], [], 'test.uhr'); },
    ctx() { return { world: t.world, blocks, state: t.host.readState(), config, physics, water: null }; },
    system() {
      const ctx = t.ctx();
      const before = wire(ctx.state);
      const out = farmSystem.run(ctx);
      assert.deepEqual(ctx.state, before, 'farmSystem ändert seinen Stand nicht');
      if (!out) return null;
      t.write(out.records, [], 'sys.farm');
      return out;
    },
    /** Tag d beginnen: Uhr und Kalender, dann genau eine Hofabrechnung. */
    day(d) {
      t.morning(d);
      t.system();
      assert.equal(t.rec('farmday', 'main').day, d, `Tag ${d} abgerechnet`);
    },
    same(label) {
      const h = t.host.readState();
      assert.deepEqual(t.guest.readState(), h, `Gastgerät ${label}`);
      assert.deepEqual(t.folded, h, `Nachspielen ${label}`);
      return h;
    },
    /** Rollentausch: das Gastgerät wird Gastgeberin und umgekehrt (Stand je Gerät, keine Revision). */
    swap() {
      const host = t.host.readState(), guest = t.guest.readState();
      t.setup(guest, host);
    },
  };
  t.setup(cp, cp);
  t.write([{ collection: 'farmday', id: 'main', value: { day: timeOf(cp.clock.tick).day } }], [], 'test.start');
  return t;
}

/** Feld anlegen: Gras an pos wird über farm.till Ackerboden (Hacke im Bestand). */
const till = (t, actor, pos) => t.ok(actor, 'farm.till', { pos });

// ---------------------------------------------------------------------------
// Tabellen
// ---------------------------------------------------------------------------
test('Bestand aus 11.3 bleibt Wert für Wert (Vergleich mit dem Basis-Commit), neue Einträge hängen an', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-7f-'));
  try {
    const file = path.join(dir, 'farm.base.js');
    fs.writeFileSync(file, execFileSync('git', ['-C', ROOT, 'show', `${BASE_COMMIT}:assets/js/os/store/apps/glimmer/content/farm.js`], { encoding: 'utf8' }));
    const base = await import(pathToFileURL(file).href);
    assert.equal(base.CROPS.length, 16);
    assert.deepEqual(wire(CROPS.slice(0, 16)), wire(base.CROPS), 'die 16 Pflanzen unverändert');
    assert.deepEqual(wire(FARM_ITEMS.slice(0, base.FARM_ITEMS.length)), wire(base.FARM_ITEMS), 'Gegenstände und Preise unverändert');
    for (const name of ['ANIMALS', 'WEATHER', 'WEATHER_ODDS', 'SEED_SOURCES']) assert.deepEqual(wire(CF[name]), wire(base[name]), name);
    for (let d = 1; d <= 120; d++) assert.equal(CF.weatherOf(WORLD_SEED, d), base.weatherOf(WORLD_SEED, d), `Wetter Tag ${d}`);
    for (const c of base.CROPS) for (let d = 0; d <= 10; d++) assert.equal(stageOf(c.id, d), base.stageOf(c.id, d), `${c.id} Stufe`);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('40 Pflanzen über alle Jahreszeiten: Gemüse, Blumen, Kräuter, drei Obstbäume, drei Glimmerpflanzen', (tc) => {
  assert.equal(CROPS.length, 40);
  assert.ok(Object.isFrozen(CROPS) && CROPS.every(Object.isFrozen));
  assert.equal(new Set(CROPS.map((c) => c.id)).size, 40);
  assert.equal(TREES.length, 3);
  assert.equal(GLIMMER.length, 3);
  const bySeason = Object.fromEntries(['spring', 'summer', 'autumn', 'winter'].map((s) => [s, NEW.filter((c) => !c.glimmer && !c.tree && c.seasons.includes(s)).length]));
  for (const [s, n] of Object.entries(bySeason)) assert.ok(n >= 4, `${s}: ${n} neue Pflanzen`);
  const kinds = (k) => CROPS.filter((c) => c.kind === k).length;
  assert.ok(kinds('flower') >= 6 && kinds('herb') >= 4, `Blumen ${kinds('flower')}, Kräuter ${kinds('herb')}`);
  tc.diagnostic(`neu je Jahreszeit ${JSON.stringify(bySeason)} · Blumen ${kinds('flower')} · Kräuter ${kinds('herb')} · Obst ${kinds('fruit')}`);
  for (const c of NEW) {
    const n = c.id.slice(5);
    assert.deepEqual([c.seed, c.produce], [`item.seed.${n}`, `item.crop.${n}`], c.id);
    assert.ok(['vegetable', 'fruit', 'flower', 'herb'].includes(c.kind), c.id);
    assert.equal(cropById(c.id), c);
    assert.equal(CF.cropOfSeed(c.seed), c);
    const seed = itemDef(c.seed), crop = itemDef(c.produce);
    assert.ok(seed?.kind === 'seed' && Number.isInteger(seed.buy) && !('sell' in seed), `${c.seed}: buy`);
    assert.ok(crop?.kind === 'crop' && Number.isInteger(crop.sell) && crop.sell > 0, `${c.produce}: sell`);
    assert.ok(seed.name.length <= 24 && crop.name.length <= 24, c.id);
    assert.ok(Number.isInteger(c.yield) && c.yield >= 1, c.id);
    if (c.regrow) assert.ok(Number.isInteger(c.regrow) && c.regrow > 0 && c.regrow < c.days, c.id);
    if (c.tree) {
      assert.ok(c.days > 14 && c.days <= 24, `${c.id}: länger als eine Jahreszeit`);
      assert.ok(c.regrow >= 3, c.id);
      assert.deepEqual([...c.plant], ['spring', 'summer', 'autumn']);
      assert.ok(seed.buy >= 120 && seed.buy <= 250, `${c.id}: Setzling ${seed.buy}`);
    } else {
      assert.ok(c.days >= 3 && c.days <= 8, `${c.id}: 3 bis 8 Tage`);
      assert.ok(seed.buy >= 5 && seed.buy <= (c.glimmer ? 60 : 40), `${c.id}: Saat ${seed.buy}`);
      assert.equal(CF.sowSeasons(c), c.seasons);
    }
  }
  const ids = FARM_ITEMS.map((i) => i.id);
  assert.deepEqual(ids.slice(42), [...NEW.map((c) => c.seed), ...NEW.map((c) => c.produce)], 'Anhang: Saat, dann Ernte');
  assert.equal(new Set(ITEMS.map((i) => i.id)).size, ITEMS.length);
  assert.deepEqual(wire(itemDef(CF.FERTILIZER)), { id: 'item.fertilizer', name: 'Dünger', color: [122, 94, 62], kind: 'material', buy: 12 });
  assert.equal(R.GOODS.filter((g) => g.id === CF.FERTILIZER).length, 1, 'Dünger genau einmal als Ware');
  assert.ok(R.GOODS.findIndex((g) => g.id === CF.FERTILIZER) > R.GOODS.findIndex((g) => g.id === 'item.feed'), 'Dünger ist an GOODS angehängt (weitere Pakete hängen dahinter an)');
  assert.deepEqual(wire(R.recipeOf('recipe.fertilizer')), { id: 'recipe.fertilizer', name: 'Dünger', station: null, in: { 'block.dirt': 2, 'item.feed': 1 }, out: { 'item.fertilizer': 2 } });
  for (const id of [...NEW.flatMap((c) => [c.seed, c.produce]), CF.FERTILIZER]) assert.ok(itemIcon(itemDef(id)), `Symbol ${id}`);
});

test('Preise: jede neue einjährige Pflanze bringt in jeder ihrer Jahreszeiten mindestens das 1,5-Fache der Saat', (tc) => {
  for (const c of ANNUAL) {
    for (const season of c.seasons) {
      let cost = 0, value = 0, sown = null, due = null;
      for (let d = 1; d <= 14; d++) {
        if (due === d) { value += itemDef(c.produce).sell * c.yield; due = c.regrow ? d + c.regrow : null; if (!c.regrow) sown = null; }
        if (sown === null && d + c.days <= 14) { sown = d; due = d + c.days; cost += itemDef(c.seed).buy; }
      }
      assert.ok(value / cost >= 1.5, `${c.id} ${season}: ${value} gegen ${cost}`);
      if (season === c.seasons[0]) tc.diagnostic(`${c.id.padEnd(18)} Saat ${cost}, Ernte ${value} (×${(value / cost).toFixed(2)})`);
    }
  }
  for (const c of TREES) {
    const perYear = Math.ceil(14 / c.regrow) * c.yield * itemDef(c.produce).sell;
    tc.diagnostic(`${c.id.padEnd(18)} Setzling ${itemDef(c.seed).buy}, ab dem ausgewachsenen Jahr bis ${perYear} je Erntezeit`);
    assert.ok(2 * perYear >= itemDef(c.seed).buy && perYear * 2 <= itemDef(c.seed).buy * 3, `${c.id}: zahlt sich in höchstens zwei Erntezeiten aus, nicht schneller als in zwei Dritteln einer`);
  }
});

test('stageOf: neue Einjährige in vier Stufen, Bäume Setzling, Jungbaum, ausgewachsen (Stufe 3 nur mit Früchten)', () => {
  for (const c of ANNUAL) {
    const st = Array.from({ length: c.days + 2 }, (_, d) => stageOf(c, d));
    assert.deepEqual([...new Set(st)], [0, 1, 2, 3], c.id);
    assert.ok(st.slice(0, c.days).every((s) => s < 3) && st[c.days] === 3, c.id);
  }
  for (const c of TREES) {
    const st = Array.from({ length: c.days + 3 }, (_, d) => stageOf(c, d));
    assert.deepEqual([...new Set(st)], [0, 1, 2], c.id);
    assert.equal(stageOf(c, c.days - 1), 1);
    assert.equal(stageOf(c, c.days), 2);
    assert.equal(stageOf(c, Math.ceil(c.days / 2) - 1), 0);
  }
});

// ---------------------------------------------------------------------------
// Jahr: jede neue Einjährige in jeder Jahreszeit vom Säen bis zur Ernte, genau einmal verbucht
// ---------------------------------------------------------------------------
test('Jahr über 56 Tage: jede neue Pflanze wächst in ihrer Jahreszeit vom Säen bis zur Ernte, jede Ernte genau einmal', async (tc) => {
  const seeds = Object.fromEntries(ANNUAL.map((c) => [c.seed, 30]));
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, ...seeds } }, b: { items: { 'item.tool.hoe.wood': 1 } } } }));
  const pos = ANNUAL.map((c, i) => [2 + (i % 20) * 2, 0, 2 + Math.floor(i / 20) * 3]);
  for (const p of pos) till(t, 'a', p);
  // Glimmerpflanzen: vor dem Finale gesperrt, danach frei
  for (const c of GLIMMER) assert.equal(t.reason('a', 'farm.sow', { pos: pos[ANNUAL.indexOf(c)], itemId: c.seed }), 'locked', `${c.id} vor dem Finale`);
  t.write([FINALE], [], 'test.finale');
  const due = ANNUAL.map(() => null), harvests = ANNUAL.map(() => []), deaths = ANNUAL.map(() => []);
  const inSeason = (c, d) => c.seasons.includes(seasonOf(d));
  const canRipen = (c, d) => { for (let x = d + 1; x <= d + c.days; x++) if (!inSeason(c, x)) return false; return true; };
  const water = (p) => {
    if (!((t.rec('can', 'a')?.water ?? 0) >= 1)) t.write([{ collection: 'can', id: 'a', value: { water: 10 } }], [], 'test.kanne');
    if (['rain', 'storm'].includes(CF.weatherOf(WORLD_SEED, t.rec('calendar', 'main').day))) return;
    t.ok('a', 'farm.water', { pos: p });
  };
  const tend = (d) => {
    ANNUAL.forEach((c, i) => {
      const p = pos[i];
      const f = t.rec('field', key(p));
      if (f.crop?.dead) { t.ok('a', 'farm.harvest', { pos: p }); deaths[i].push(d); due[i] = null; }
      else if (f.crop) {
        assert.equal(!!f.crop.ripe, due[i] === d, `${c.id} Tag ${d}: reif genau am erwarteten Morgen`);
        assert.ok((f.crop.days ?? 0) <= c.days, `${c.id}: nie über die Reife`);
        if (f.crop.ripe) {
          const before = t.count('a', c.produce);
          const out = t.submit('a', 'farm.harvest', { pos: p });
          assert.equal(out.result.reason, null);
          // dieselbe Aktions-ID noch einmal: kein zweites Mal verbucht
          const again = t.submit('a', 'farm.harvest', { pos: p }, t.lastId('a'));
          assert.equal(again.delta, null, 'wiederholte Aktions-ID ohne Revision');
          assert.equal(t.count('a', c.produce), before + c.yield, `${c.id}: Ernte genau einmal`);
          harvests[i].push(d);
          due[i] = c.regrow && canRipen({ ...c, days: c.regrow }, d) ? d + c.regrow : null;
          if (c.regrow && due[i] === null) due[i] = undefined;          // trägt erneut, reift aber nicht mehr in der Jahreszeit
        }
      }
      const now = t.rec('field', key(p));
      if (!now.crop && inSeason(c, d) && canRipen(c, d)) {
        t.ok('a', 'farm.sow', { pos: p, itemId: c.seed });
        due[i] = d + c.days;
      }
      const after = t.rec('field', key(p));
      if (after.crop && !after.crop.ripe && !after.crop.dead) water(p);
    });
  };
  tend(1);
  for (let d = 2; d <= 57; d++) { t.day(d); tend(d); }
  for (const [i, c] of ANNUAL.entries()) {
    for (const s of c.seasons) assert.ok(harvests[i].some((d) => seasonOf(d) === s), `${c.id} reift und wird geerntet im ${s}`);
    if (c.seasons.length < 4) assert.ok(deaths[i].length <= 1, `${c.id}: höchstens einmal abgestorben (${deaths[i]})`);
    assert.equal(t.count('a', c.produce), harvests[i].length * c.yield, `${c.id}: Bestand = Ernten × Stück`);
    tc.diagnostic(`${c.id.padEnd(18)} Ernten an ${harvests[i].join(', ')}${deaths[i].length ? ` · tot am ${deaths[i]}` : ''}`);
  }
  t.same('Jahresende');
  tc.diagnostic(`Revisionen ${t.state().rev} · Fingerabdruck ${(await hashState(t.state())).slice(0, 16)}`);
});

// ---------------------------------------------------------------------------
// Obstbäume über zwei Jahre
// ---------------------------------------------------------------------------
/** Erwartung für einen Baum, am Tag 1 gesetzt und täglich gegossen (außer Regen- und Gewittertagen, die selbst gießen). */
function treeModel(c, lastDay, { pickFrom = 1, skip = () => false } = {}) {
  let days = 0, ripe = false, picked = null;
  const ripeOn = [], picks = [], drops = [];
  for (let d = 2; d <= lastDay; d++) {
    const season = seasonOf(d);
    if (days < c.days && season !== 'winter') days = Math.min(c.days, days + 1);   // gestern gegossen oder Regen
    if (days >= c.days) {
      const inSeason = c.seasons.includes(season);
      if (inSeason && !ripe && (picked === null || d - picked >= c.regrow)) { ripe = true; ripeOn.push(d); }
      else if (!inSeason && ripe) { ripe = false; drops.push(d); }
    }
    if (ripe && d >= pickFrom && !skip(d)) { ripe = false; picked = d; picks.push(d); }
  }
  return { ripeOn, picks, drops, days };
}

test('Obstbäume über zwei Jahre: wachsen länger als eine Jahreszeit, ruhen im Winter, tragen jedes Jahr in ihrer Erntezeit', async (tc) => {
  const items = Object.fromEntries(TREES.map((c) => [c.seed, 1]));
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, ...items } } } }));
  const pos = TREES.map((c, i) => [4 + i * 4, 0, 6]);
  // der Birnbaum bleibt im ersten Jahr ungeerntet: die Früchte fallen am Ende der Erntezeit ab
  const skipPear = (d) => d <= 56;
  TREES.forEach((c, i) => { till(t, 'a', pos[i]); t.ok('a', 'farm.sow', { pos: pos[i], itemId: c.seed }); });
  assert.equal(t.reason('a', 'farm.sow', { pos: [30, 0, 6], itemId: 'item.seed.apple' }), 'not_soil');
  const LAST = 112;
  const seen = TREES.map(() => ({ ripe: [], picks: [], drops: [], stages: new Set() }));
  const water = (p, d) => {
    if (['rain', 'storm'].includes(CF.weatherOf(WORLD_SEED, d))) return;
    const f = t.rec('field', key(p));
    if (f.wet === d) return;
    t.write([{ collection: 'can', id: 'a', value: { water: 10 } }], [], 'test.kanne');
    t.ok('a', 'farm.water', { pos: p });
  };
  TREES.forEach((c, i) => water(pos[i], 1));
  for (let d = 2; d <= LAST; d++) {
    const before = TREES.map((c, i) => t.rec('field', key(pos[i])).crop);
    t.day(d);
    TREES.forEach((c, i) => {
      const crop = t.rec('field', key(pos[i])).crop;
      assert.ok(crop && !crop.dead, `${c.id} Tag ${d}: lebt`);
      assert.ok(crop.days <= c.days, `${c.id}: nie über ausgewachsen`);
      seen[i].stages.add(crop.ripe ? 3 : stageOf(c, crop.days));
      if (crop.ripe && !before[i].ripe) seen[i].ripe.push(d);
      if (!crop.ripe && before[i].ripe) seen[i].drops.push(d);
      if (crop.ripe && !(c.id === 'crop.pear' && skipPear(d))) {
        const n = t.count('a', c.produce);
        t.ok('a', 'farm.harvest', { pos: pos[i] });
        assert.equal(t.count('a', c.produce), n + c.yield);
        const after = t.rec('field', key(pos[i])).crop;
        assert.deepEqual([after.ripe, after.picked, t.state().blockEdits.find((e) => key(e.pos) === key(pos[i]))?.blockId], [undefined, d, 'block.soil_sown'], 'Baum bleibt stehen');
        seen[i].picks.push(d);
      } else if (!crop.ripe) {
        assert.equal(t.reason('a', 'farm.harvest', { pos: pos[i] }), 'not_ripe');
      }
      if (crop.days < c.days) water(pos[i], d);
    });
  }
  TREES.forEach((c, i) => {
    const m = treeModel(c, LAST, { skip: c.id === 'crop.pear' ? skipPear : () => false });
    assert.deepEqual(seen[i].ripe, m.ripeOn, `${c.id}: reif an den erwarteten Morgen`);
    assert.deepEqual(seen[i].picks, m.picks, `${c.id}: Ernten`);
    assert.deepEqual(seen[i].drops, m.drops, `${c.id}: Früchte fallen außerhalb der Erntezeit ab`);
    const year = (d) => calendarOf(d).year;
    assert.ok(m.ripeOn.some((d) => year(d) === 1) || c.days > 14 * 2, `${c.id}: trägt im ersten Jahr`);
    assert.ok(m.ripeOn.some((d) => year(d) === 2), `${c.id}: trägt im zweiten Jahr`);
    assert.ok(m.ripeOn.every((d) => c.seasons.includes(seasonOf(d))), `${c.id}: nur in der Erntezeit`);
    assert.ok(m.ripeOn[0] > 14, `${c.id}: erste Frucht erst nach der ersten Jahreszeit`);
    assert.deepEqual([...seen[i].stages].sort(), [0, 1, 2, 3], `${c.id}: alle Stufen gesehen`);
    assert.equal(t.count('a', c.produce), seen[i].picks.length * c.yield);
    tc.diagnostic(`${c.id.padEnd(12)} reif an ${m.ripeOn.join(', ')}${m.drops.length ? ` · fällt ab am ${m.drops.join(', ')}` : ''}`);
  });
  const pear = seen[TREES.findIndex((c) => c.id === 'crop.pear')];
  assert.ok(pear.drops.length >= 1 && pear.picks.every((d) => d > 56), 'Birne: erstes Jahr fällt ab, im zweiten geerntet');
  // im Winter wächst ein junger Baum nicht: im Herbst gesetzt, über den Winter unverändert
  const late = farm(checkpoint({ tick: tickAt(41, 8), inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.seed.cherry': 1 } } } }));
  till(late, 'a', [10, 0, 10]);
  late.ok('a', 'farm.sow', { pos: [10, 0, 10], itemId: 'item.seed.cherry' });
  late.day(42); late.day(43);
  const autumnDays = late.rec('field', '10,0,10').crop.days ?? 0;
  for (let d = 44; d <= 57; d++) late.day(d);           // Winter 43…56, Regen gibt es nicht
  assert.equal(late.rec('field', '10,0,10').crop.days ?? 0, autumnDays, 'Winter: kein Wachstum');
  assert.equal(late.rec('field', '10,0,10').crop.dead, undefined);
  late.write([{ collection: 'field', id: '10,0,10', value: { ...late.rec('field', '10,0,10'), wet: 57 } }], [], 'test.gießen');
  late.day(58);
  assert.equal(late.rec('field', '10,0,10').crop.days, autumnDays + 1, 'Frühling: wächst weiter');
  assert.equal(late.reason('a', 'farm.sow', { pos: [10, 0, 10], itemId: 'item.seed.cherry' }), 'not_soil');
  t.same('zwei Jahre');
  late.same('Winterruhe');
});

test('Setzen: Bäume Frühling bis Herbst, nicht im Winter; Einjährige nur in ihrer Jahreszeit', () => {
  for (const [day, ok] of [[1, true], [20, true], [35, true], [50, false]]) {
    const t = farm(checkpoint({ tick: tickAt(day, 8), inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.seed.apple': 1, 'item.seed.snowdrop': 1 } } } }));
    till(t, 'a', [3, 0, 3]);
    assert.equal(t.reason('a', 'farm.sow', { pos: [3, 0, 3], itemId: 'item.seed.apple' }), ok ? 'ok' : 'wrong_season', `Apfel Tag ${day}`);
    till(t, 'a', [5, 0, 3]);
    assert.equal(t.reason('a', 'farm.sow', { pos: [5, 0, 3], itemId: 'item.seed.snowdrop' }), seasonOf(day) === 'winter' ? 'ok' : 'wrong_season', `Schneeglöckchen Tag ${day}`);
  }
});

// ---------------------------------------------------------------------------
// Dünger und Lichtsaat
// ---------------------------------------------------------------------------
test('farm.fertilize: Prüfreihenfolge, Wirkung bis zur nächsten Ernte, mit Lichtsaat nie über die Reife', async () => {
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.seed.carrot': 4, 'item.seed.pea': 2, 'item.seed.cherry': 1, 'item.seed.lettuce': 2, [CF.FERTILIZER]: 1 } } } }));
  const P = { plain: [3, 0, 3], fert: [5, 0, 3], both: [7, 0, 3], light: [9, 0, 3], pea: [3, 0, 8], tree: [8, 0, 12], lettuce: [5, 0, 8] };
  for (const p of Object.values(P)) till(t, 'a', p);
  assert.equal(t.reason('a', 'farm.fertilize', { pos: [3, 0, 3], x: 1 }), 'invalid');
  assert.equal(t.reason('a', 'farm.fertilize', { pos: [3, 0] }), 'invalid');
  assert.equal(t.reason('a', 'farm.fertilize', { pos: [3, 0, 99] }), 'out_of_bounds');
  assert.equal(t.reason('a', 'farm.fertilize', { pos: P.plain }), 'not_soil', 'Feld ohne Pflanze');
  for (const k of ['plain', 'fert', 'both', 'light']) t.ok('a', 'farm.sow', { pos: P[k], itemId: 'item.seed.carrot' });
  t.ok('a', 'farm.sow', { pos: P.pea, itemId: 'item.seed.pea' });
  t.ok('a', 'farm.sow', { pos: P.tree, itemId: 'item.seed.cherry' });
  t.ok('a', 'farm.sow', { pos: P.lettuce, itemId: 'item.seed.lettuce' });
  t.ok('a', 'farm.fertilize', { pos: P.fert });
  assert.equal(t.count('a', CF.FERTILIZER), 0);
  assert.equal(t.reason('a', 'farm.fertilize', { pos: P.both }), 'no_material');
  t.give('a', { [CF.FERTILIZER]: 10 });
  assert.equal(t.reason('a', 'farm.fertilize', { pos: P.fert }), 'not_needed', 'schon gedüngt');
  for (const k of ['both', 'pea', 'tree', 'lettuce']) t.ok('a', 'farm.fertilize', { pos: P[k] });
  assert.equal(t.rec('field', key(P.fert)).crop.fertilized, true);
  // Lichtsaat neben both, light, tree und lettuce (Radius 3), nicht bei plain und fert
  t.write([], [{ pos: [8, 1, 4], blockId: 'block.lichtsaat' }, { pos: [6, 1, 10], blockId: 'block.lichtsaat' }, { pos: [8, 1, 14], blockId: 'block.lichtsaat' }], 'test.lichtsaat');
  assert.equal(SF.lightSeedNear(t.world, P.plain), false);
  assert.equal(SF.lightSeedNear(t.world, P.both), true);
  assert.equal(SF.lightSeedNear(t.world, P.lettuce), true);
  const growth = { plain: [], fert: [], both: [], light: [], lettuce: [] };
  for (let d = 2; d <= 6; d++) {
    t.write(Object.values(P).map((p) => ({ collection: 'field', id: key(p), value: { ...t.rec('field', key(p)), wet: d - 1 } })), [], 'test.gießen');
    t.day(d);
    for (const k of Object.keys(growth)) growth[k].push(t.rec('field', key(P[k])).crop.days ?? 0);
  }
  assert.deepEqual(growth.plain, [1, 2, 3, 4, 4], 'ohne alles: ein Tag je Morgen');
  assert.deepEqual(growth.fert, [2, 4, 4, 4, 4], 'Dünger: zwei');
  assert.deepEqual(growth.light, [2, 4, 4, 4, 4], 'Lichtsaat: zwei');
  assert.deepEqual(growth.both, [3, 4, 4, 4, 4], 'beide: drei, gedeckelt bei der Reife (4 Tage)');
  assert.deepEqual(growth.lettuce, [3, 3, 3, 3, 3], 'Salat (3 Tage): am ersten Morgen genau reif');
  assert.equal(t.rec('field', key(P.both)).crop.ripe, true);
  assert.equal(t.reason('a', 'farm.fertilize', { pos: P.plain }), 'not_needed', 'reif');
  // tragende Pflanze: nach der Ernte ist der Dünger aufgebraucht
  const pea = t.rec('field', key(P.pea)).crop;
  assert.equal(pea.ripe, true);
  t.ok('a', 'farm.harvest', { pos: P.pea });
  assert.equal(t.rec('field', key(P.pea)).crop.fertilized, undefined);
  t.ok('a', 'farm.fertilize', { pos: P.pea });
  // Baum: Dünger und Lichtsaat bis ausgewachsen, danach nicht mehr düngbar
  const cherry = cropById('crop.cherry');
  let d = 7, last = t.rec('field', key(P.tree)).crop.days;
  while ((t.rec('field', key(P.tree)).crop.days ?? 0) < cherry.days) {
    t.write([{ collection: 'field', id: key(P.tree), value: { ...t.rec('field', key(P.tree)), wet: d - 1 } }], [], 'test.gießen');
    t.day(d);
    const now = t.rec('field', key(P.tree)).crop.days;
    assert.ok(now - last <= 3 && now <= cherry.days, `Baum Tag ${d}: ${last} → ${now}`);
    last = now; d++;
  }
  assert.equal(d - 1, 1 + Math.ceil(cherry.days / 3), 'Baum mit Dünger und Lichtsaat dreimal so schnell: am Tag 1 gesetzt, nach sechs Morgen ausgewachsen');
  assert.equal(t.rec('field', key(P.tree)).crop.fertilized, undefined, 'ausgewachsen: Dünger aufgebraucht');
  assert.equal(t.reason('a', 'farm.fertilize', { pos: P.tree }), 'not_needed');
  // Dünger von Hand herstellen
  t.give('a', { 'block.dirt': 2, 'item.feed': 1 });
  const n = t.count('a', CF.FERTILIZER);
  t.ok('a', 'craft.make', { recipeId: 'recipe.fertilizer', count: 1 });
  assert.equal(t.count('a', CF.FERTILIZER), n + 2);
  t.same('Dünger');
});

// ---------------------------------------------------------------------------
// Glimmerwesen
// ---------------------------------------------------------------------------
/** Hof mit reifer Glimmerbeere (fox) und reifer Sternlilie (moth) am Tag 10. */
function petFarm({ finale = true, reach = 1000 } = {}) {
  const t = farm(checkpoint({ tick: tickAt(10, 8), inventory: {
    a: { items: { 'item.tool.hoe.wood': 1, 'item.seed.glimmerberry': 2, 'item.seed.starlily': 1, 'item.seed.moonherb': 1, [CF.GLIMMER_FRUIT]: 3 } },
    b: { items: { [CF.GLIMMER_FRUIT]: 1 } },
  } }), { reach });
  for (const p of [[3, 0, 3], [6, 0, 3], [9, 0, 3]]) till(t, 'a', p);
  if (!finale) return t;
  t.write([FINALE], [], 'test.finale');
  t.ok('a', 'farm.sow', { pos: [3, 0, 3], itemId: 'item.seed.glimmerberry' });
  t.ok('a', 'farm.sow', { pos: [6, 0, 3], itemId: 'item.seed.starlily' });
  t.ok('a', 'farm.sow', { pos: [9, 0, 3], itemId: 'item.seed.moonherb' });
  for (const p of ['3,0,3', '6,0,3']) {
    const f = t.rec('field', p);
    t.write([{ collection: 'field', id: p, value: { ...f, crop: { ...f.crop, days: cropById(f.crop.id).days, ripe: true } } }], [], 'test.reif');
  }
  return t;
}

test('Vor dem Finale: Glimmersaat lässt sich nicht säen, kein Glimmerwesen, keine wilden Wesen', () => {
  const t = petFarm({ finale: false });
  for (const c of GLIMMER) assert.equal(t.reason('a', 'farm.sow', { pos: [3, 0, 3], itemId: c.seed }), 'locked', c.id);
  // ein Feld, das (etwa aus einer anderen Welt) eine reife Glimmerbeere trägt, lockt vor dem Finale trotzdem nichts an
  t.write([{ collection: 'field', id: '3,0,3', value: { pos: [3, 0, 3], tilled: 1, crop: { id: 'crop.glimmerberry', sown: 1, by: 'a', days: 6, ripe: true } } }],
    [{ pos: [3, 0, 3], blockId: 'block.soil_sown' }], 'test.feld');
  t.clockTo(10, 22);
  assert.equal(t.reason('a', 'pet.adopt', { pos: [3, 0, 3] }), 'locked');
  assert.deepEqual(SF.wildPetProps({ records: t.state().records, tick: t.state().clock.tick }), []);
  assert.equal(t.reason('a', 'pet.pet', { owner: 'a' }), 'nothing_there');
  assert.equal(t.reason('a', 'pet.collect', {}), 'nothing_there');
  assert.equal(CF.finaleDone(t.state().records), false);
  assert.equal(CF.finaleDone({ story: { finale: { step: 'abspann', done: ['gabe'] } } }), false, 'Abspann erreicht, aber nicht bestätigt');
  assert.equal(CF.finaleDone({ story: { finale: { done: ['abspann'] } } }), true);
  assert.equal(t.state().records.pet, undefined);
  t.same('vor dem Finale');
});

test('pet.adopt: Prüfreihenfolge, Art nach Pflanze, höchstens ein Wesen je Figur auch bei wiederholter Aktion', async () => {
  const t = petFarm();
  assert.equal(t.reason('a', 'pet.adopt', {}), 'invalid');
  assert.equal(t.reason('a', 'pet.adopt', { pos: [3, 0, 3], kind: 'pet.fox' }), 'invalid');
  assert.equal(t.reason('a', 'pet.adopt', { pos: [3, 0, 3] }), 'not_now', 'am Tag');
  t.clockTo(10, 20);
  assert.equal(t.reason('a', 'pet.adopt', { pos: [3, 0, 3] }), 'not_now', '20 Uhr');
  t.clockTo(10, 21);
  assert.equal(t.reason('a', 'pet.adopt', { pos: [9, 0, 3] }), 'nothing_there', 'Mondkraut noch nicht reif');
  assert.equal(t.reason('a', 'pet.adopt', { pos: [12, 0, 3] }), 'nothing_there', 'Gras');
  // wilde Wesen nachts über den reifen Glimmerpflanzen
  const wild = SF.wildPetProps({ records: t.state().records, tick: t.state().clock.tick });
  assert.deepEqual(wild.map((w) => [w.id, w.field.join(',')]), [['pet.fox', '3,0,3'], ['pet.moth', '6,0,3']]);
  const out = t.submit('a', 'pet.adopt', { pos: [3, 0, 3] });
  assert.equal(out.result.reason, null);
  assert.deepEqual(t.rec('pet', 'a'), { kind: 'pet.fox', mood: 3, since: 10 });
  assert.equal(t.count('a', CF.GLIMMER_FRUIT), 2);
  const again = t.submit('a', 'pet.adopt', { pos: [3, 0, 3] }, t.lastId('a'));
  assert.equal(again.delta, null, 'wiederholte Aktions-ID: nichts Neues');
  assert.equal(t.count('a', CF.GLIMMER_FRUIT), 2);
  assert.equal(t.reason('a', 'pet.adopt', { pos: [3, 0, 3] }), 'not_needed', 'neue Aktion: schon ein Wesen');
  assert.equal(t.reason('a', 'pet.adopt', { pos: [6, 0, 3] }), 'not_needed', 'auch an einer anderen Pflanze');
  assert.equal(t.count('a', CF.GLIMMER_FRUIT), 2);
  // b ohne Frucht, dann mit
  t.write([{ collection: 'inventory', id: 'b', value: { items: {} } }], [], 'test.leer');
  assert.equal(t.reason('b', 'pet.adopt', { pos: [6, 0, 3] }), 'no_material');
  t.give('b', { [CF.GLIMMER_FRUIT]: 1 });
  t.ok('b', 'pet.adopt', { pos: [6, 0, 3] });
  assert.deepEqual(t.rec('pet', 'b'), { kind: 'pet.moth', mood: 3, since: 10 });
  assert.equal(Object.keys(t.state().records.pet).length, 2);
  // Rollentausch mitten in der Nacht: das neue Gastgerät hält dieselben Wesen, Regeln greifen gleich
  const before = await hashState(t.state());
  t.swap();
  assert.equal(await hashState(t.state()), before);
  assert.equal(t.reason('b', 'pet.adopt', { pos: [3, 0, 3] }), 'not_needed');
  t.same('Wesen gewonnen');
});

test('pet.pet, pet.collect und die Morgenabrechnung: Laune, Mitbringsel aus Tag und Startwert, Reichweite fremder Wesen', () => {
  const t = petFarm({ reach: 5 });
  t.clockTo(10, 22);
  t.write([{ collection: 'field', id: '3,0,3', value: t.rec('field', '3,0,3') }], [], 'test');
  t.ok('a', 'pet.adopt', { pos: [3, 0, 3] });
  assert.equal(t.reason('a', 'pet.pet', {}), 'invalid');
  assert.equal(t.reason('a', 'pet.pet', { owner: 'b' }), 'nothing_there', 'b hat kein Wesen');
  t.ok('a', 'pet.pet', { owner: 'a' });
  assert.deepEqual(t.rec('pet', 'a'), { kind: 'pet.fox', mood: 4, since: 10, petted: 10 });
  assert.equal(t.reason('b', 'pet.pet', { owner: 'a' }), 'not_needed', 'einmal am Tag, gleich von wem');
  assert.equal(t.reason('a', 'pet.collect', {}), 'not_ready');
  assert.equal(t.reason('a', 'pet.collect', { x: 1 }), 'invalid');
  // Abrechnung über zwanzig Tage: Modell aus petGift
  const model = { ...t.rec('pet', 'a') };
  let gifts = 0;
  for (let d = 11; d <= 30; d++) {
    t.day(d);
    if (model.petted !== d - 1 && model.since < d - 1) model.mood = Math.max(1, model.mood - 1);
    if (!model.gift) { const g = CF.petGift(WORLD_SEED, d, 'a', model); if (g) model.gift = g; }
    assert.deepEqual(t.rec('pet', 'a'), model, `Tag ${d}`);
    if (model.gift) {
      const { itemId, count } = model.gift;
      const n = t.count('a', itemId);
      assert.equal(t.reason('b', 'pet.collect', {}), 'nothing_there', 'nur die eigene Figur nimmt');
      t.ok('a', 'pet.collect', {});
      assert.equal(t.count('a', itemId), n + count);
      assert.ok(itemDef(itemId) || blocks.index[itemId] > 0, `Mitbringsel ${itemId} ist bekannt`);
      delete model.gift;
      gifts += 1;
    }
    if (d % 3 !== 0) {                                  // jeder dritte Tag ohne Streicheln
      if (d % 2) t.ok('a', 'pet.pet', { owner: 'a' }); else t.ok('b', 'pet.pet', { owner: 'a' });
      model.mood = Math.min(5, model.mood + 1); model.petted = d;
    }
  }
  assert.ok(gifts >= 3 && gifts <= 15, `${gifts} Mitbringsel in 20 Tagen`);
  // fremdes Wesen außer Reichweite
  const far = farm(checkpoint({ actors: { b: { pos: [30.5, 1, 20.5] } }, records: { pet: { a: { kind: 'pet.hedgehog', mood: 3, since: 1 } } } }), { reach: 5 });
  assert.equal(far.reason('b', 'pet.pet', { owner: 'a' }), 'out_of_reach');
  assert.equal(far.reason('a', 'pet.pet', { owner: 'a' }), 'ok', 'das eigene Wesen ist immer nah');
  t.same('Streicheln und Mitbringsel');
});

test('Gastgerät und Gastgeberin gleich, auch nach Speichern, Laden und vertauschten Rollen', async () => {
  const t = petFarm();
  t.clockTo(10, 23);
  t.ok('a', 'pet.adopt', { pos: [3, 0, 3] });
  t.ok('b', 'pet.adopt', { pos: [6, 0, 3] });
  t.give('a', { [CF.FERTILIZER]: 2, 'item.tool.can.wood': 1 });
  t.ok('a', 'farm.fertilize', { pos: [9, 0, 3] });
  for (let d = 11; d <= 16; d++) {
    t.day(d);
    if (d === 13) {
      // Speichern und Laden: Weltdatei aus dem Stand der Gastgeberin, geprüft, wieder geladen; dann Rollen getauscht
      const current = t.state();
      const text = codec.encodeWorld(current);
      const restored = codec.decodeWorld(text, { blocks, validatePlace });
      assert.equal(await hashState(restored), await hashState(current), 'Weltdatei hält pet, fertilized, Glimmerpflanzen');
      t.setup(t.guest.readState(), restored);                          // das Gastgerät wird Gastgeberin, die Datei das Gastgerät
      assert.equal(await hashState(t.guest.readState()), await hashState(t.host.readState()));
    }
    t.ok('a', 'pet.pet', { owner: 'a' });
    if (d % 2) t.ok('a', 'pet.pet', { owner: 'b' });
    for (const who of ['a', 'b']) if (t.rec('pet', who).gift) t.ok(who, 'pet.collect', {});
    const f = t.rec('field', '9,0,3');
    if (f.crop.ripe) t.ok('a', 'farm.harvest', { pos: [9, 0, 3] });
    else { t.write([{ collection: 'can', id: 'a', value: { water: 5 } }], [], 'test.kanne'); assert.ok(['ok', 'not_needed'].includes(t.reason('a', 'farm.water', { pos: [9, 0, 3] }))); }
  }
  const h = t.same('nach Laden und Rollentausch');
  assert.equal(await hashState(t.folded), await hashState(h));
  assert.equal(h.records.pet.a.kind, 'pet.fox');
  assert.equal(h.records.pet.b.kind, 'pet.moth');
});

// ---------------------------------------------------------------------------
// Ansicht: Haltung, Darstellungsobjekte, Blick und Benutzen
// ---------------------------------------------------------------------------
test('petPose: rein, rechts neben der Figur, folgt Ort und Blickrichtung, fliegende Arten schweben', () => {
  for (const kind of CF.PETS.map((p) => p.id)) {
    for (const yaw of [0, 1, -2.5, Math.PI]) {
      const owner = { pos: [10.5, 20, -4.25], yaw };
      const a = CF.petPose(owner, 1234.5, kind), b = CF.petPose(wire(owner), 1234.5, kind);
      assert.deepEqual(a, b, 'gleiche Eingaben, gleiche Haltung');
      const dx = a.pos[0] - owner.pos[0], dz = a.pos[2] - owner.pos[2];
      const dist = Math.hypot(dx, dz);
      assert.ok(dist > 0.4 && dist < 1.3, `${kind}: Abstand ${dist.toFixed(2)}`);
      const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
      assert.ok(right > 0.5, `${kind}: rechts neben der Figur (${right.toFixed(2)})`);
      const fly = CF.petById(kind).fly;
      assert.ok(fly ? a.pos[1] > owner.pos[1] + 0.9 : a.pos[1] === owner.pos[1], `${kind}: Höhe`);
    }
    const moved = CF.petPose({ pos: [14.5, 20, -4.25], yaw: 0 }, 50, kind);
    const here = CF.petPose({ pos: [10.5, 20, -4.25], yaw: 0 }, 50, kind);
    assert.ok(Math.abs(moved.pos[0] - here.pos[0] - 4) < 1e-9, 'folgt dem Ort');
    let path = 0;
    for (let tick = 0; tick < 400; tick += 20) {
      const p = CF.petPose({ pos: [0, 0, 0], yaw: 0 }, tick, kind), q = CF.petPose({ pos: [0, 0, 0], yaw: 0 }, tick + 20, kind);
      path += Math.hypot(q.pos[0] - p.pos[0], q.pos[2] - p.pos[2]);
    }
    assert.ok(path > 0.05 && path < 3, `${kind}: wandert ruhig (${path.toFixed(2)} in 20 s)`);
  }
  assert.deepEqual(CF.petPose(null, NaN, 'x').pos.length, 3);
});

test('petProps, wildPetProps, petAt und farmUseOf: Wesen im Bild, im Blick und was Benutzen tut', () => {
  const night = tickAt(10, 22), day = tickAt(10, 12);
  const records = {
    story: { finale: { done: ['abspann'] } },
    pet: { a: { kind: 'pet.fox', mood: 4, since: 3 }, b: { kind: 'pet.moth', mood: 2, since: 4, petted: 10, gift: { itemId: 'item.honey', count: 1 } } },
    field: {
      '3,0,3': { pos: [3, 0, 3], tilled: 1, crop: { id: 'crop.glimmerberry', sown: 1, by: 'a', days: 6, ripe: true } },
      '6,0,3': { pos: [6, 0, 3], tilled: 1, crop: { id: 'crop.carrot', sown: 1, by: 'a', days: 1 } },
      '9,0,3': { pos: [9, 0, 3], tilled: 1, crop: { id: 'crop.moonherb', sown: 1, by: 'a', days: 1, fertilized: true } },
    },
  };
  const actors = [{ id: 'a', pos: [4.5, 1, 6.5], yaw: 0 }, { id: 'b', pos: [8.5, 1, 6.5], yaw: 1, rest: { bed: [20, 1, 20] } }];
  const props = SF.petProps({ records, actors, tick: night });
  assert.deepEqual(props.map((p) => [p.kind, p.id, p.key, p.gift, p.sleep]), [['pet', 'pet.fox', 'a', false, false], ['pet', 'pet.moth', 'b', true, true]]);
  assert.ok(props.every((p) => p.night === true) && SF.petProps({ records, actors, tick: day }).every((p) => p.night === false), 'night aus der Uhr');
  assert.deepEqual(props[0].pos, CF.petPose(actors[0], night, 'pet.fox').pos);
  assert.ok(Math.hypot(props[1].pos[0] - 20.5, props[1].pos[2] - 20.8) < 0.01, 'schläft am Bett');
  assert.deepEqual(SF.petProps({ records, actors: { a: actors[0] }, tick: night }).map((p) => p.key), ['a'], 'Figur fehlt: kein Wesen');
  const wild = SF.wildPetProps({ records, tick: night });
  assert.deepEqual(wild.map((w) => [w.id, w.wild, w.field]), [['pet.fox', true, [3, 0, 3]]]);
  assert.deepEqual(SF.wildPetProps({ records, tick: day }), [], 'am Tag keine');
  // Blick: vom Auge genau auf das Wesen
  const eye = [4.5, 2.6, 9];
  const aimAt = (p) => { const lift = CF.petById(p.id).fly ? 0.1 : 0.3; const d = [p.pos[0] - eye[0], p.pos[1] + lift - eye[1], p.pos[2] - eye[2]]; const l = Math.hypot(...d); return d.map((v) => v / l); };
  const all = [...props, ...wild];
  assert.equal(SF.petAt({ eye, dir: aimAt(props[0]), limit: 5, pets: all }), props[0]);
  assert.equal(SF.petAt({ eye, dir: aimAt(wild[0]), limit: 8, pets: all }), wild[0]);
  assert.equal(SF.petAt({ eye, dir: [0, 1, 0], limit: 5, pets: all }), null);
  // Benutzen
  const use = (o) => SF.farmUseOf({ records, tick: night, ...o });
  assert.deepEqual(use({ pet: props[0], actorId: 'a' }), { kind: 'pet.pet', payload: { owner: 'a' }, verb: 'Streicheln', what: 'Funkelfuchs' });
  assert.deepEqual(use({ pet: props[1], actorId: 'b' }), { kind: 'pet.collect', payload: {}, verb: 'Mitbringsel nehmen', what: 'Honig' });
  assert.deepEqual(use({ pet: props[1], actorId: 'a' }), { none: true }, 'fremdes Wesen heute schon gestreichelt');
  assert.equal(use({ pet: wild[0], actorId: 'a', held: CF.GLIMMER_FRUIT }), null, 'a hat schon ein Wesen');
  const fresh = { ...records, pet: {} };
  assert.deepEqual(SF.farmUseOf({ records: fresh, tick: night, pet: wild[0], actorId: 'a', held: CF.GLIMMER_FRUIT }),
    { kind: 'pet.adopt', payload: { pos: [3, 0, 3] }, verb: 'Anbieten', what: 'Glimmerbeere für Funkelfuchs' });
  assert.deepEqual(SF.farmUseOf({ records: fresh, tick: night, pet: wild[0], actorId: 'a', held: null }), { none: true, hint: 'Nimm eine Glimmerbeere in die Hand.' }, 'ohne Frucht in der Hand (H16)');
  assert.equal(SF.farmUseOf({ records: fresh, tick: day, pet: wild[0], actorId: 'a', held: CF.GLIMMER_FRUIT }), null, 'am Tag');
  assert.deepEqual(SF.farmUseOf({ records: fresh, tick: night, target: { hit: [3, 0, 3], blockId: 'block.soil_sown' }, actorId: 'a', held: CF.GLIMMER_FRUIT }).kind, 'pet.adopt');
  assert.equal(SF.farmUseOf({ records: fresh, tick: night, target: { hit: [3, 0, 3], blockId: 'block.soil_sown' }, actorId: 'a', held: 'item.seed.carrot' }).kind, 'farm.harvest', 'sonst Ernten, mit einem Satz dazu (H16)');
  assert.deepEqual(use({ target: { hit: [6, 0, 3], blockId: 'block.soil_sown' }, held: CF.FERTILIZER }), { kind: 'farm.fertilize', payload: { pos: [6, 0, 3] }, verb: 'Düngen', what: 'Möhre' });
  assert.equal(use({ target: { hit: [9, 0, 3], blockId: 'block.soil_sown' }, held: CF.FERTILIZER }), null, 'schon gedüngt');
  assert.equal(use({ target: { hit: [3, 0, 3], blockId: 'block.soil_sown' }, held: CF.FERTILIZER }), null, 'reif');
  assert.equal(use({ target: { hit: [6, 0, 3], blockId: 'block.soil' }, held: CF.FERTILIZER }), null);
  assert.equal(use({}), null);
});

test('Läden: neue Saat bei Rosweth nach Jahreszeit und Ruf, Setzlinge und Glimmersaat bei Fabius, offerOpen', () => {
  const rosweth = R.SHOPS.rosweth.buy, fabius = R.SHOPS.fabius.buy;
  assert.deepEqual(rosweth.slice(0, 16).map((o) => o.itemId), [...CROPS.slice(0, 16).filter((c) => c.id !== 'crop.mint').map((c) => c.seed), 'item.seed.mint'], 'bisherige Angebote zuerst und unverändert');
  for (const c of NEW.filter((c) => !c.tree && !c.glimmer)) {
    const o = rosweth.find((x) => x.itemId === c.seed);
    assert.ok(o, c.seed);
    assert.deepEqual([...o.seasons], [...c.seasons], c.seed);
    assert.ok(Number.isInteger(o.requiredReputation) && o.requiredReputation >= 0 && o.requiredReputation <= 3);
  }
  assert.ok(rosweth.some((o) => o.itemId === CF.FERTILIZER && !o.seasons && !o.finale));
  for (const c of TREES) assert.ok(fabius.some((o) => o.itemId === c.seed && o.requiredReputation === 3 && o.seasons.length === 3), c.seed);
  for (const c of GLIMMER) assert.ok(fabius.some((o) => o.itemId === c.seed && o.finale === true), c.seed);
  const radish = rosweth.find((o) => o.itemId === 'item.seed.radish');
  assert.equal(CF.offerOpen(radish, {}, 1), true);
  assert.equal(CF.offerOpen(radish, {}, 15), false, 'Sommer');
  assert.equal(CF.offerOpen(radish, {}, 57), true, 'Frühling im zweiten Jahr');
  const glimmer = fabius.find((o) => o.itemId === 'item.seed.glimmerberry');
  assert.equal(CF.offerOpen(glimmer, {}, 20), false, 'vor dem Finale');
  assert.equal(CF.offerOpen(glimmer, { story: { finale: { done: ['abspann'] } } }, 20), true);
  assert.equal(CF.offerOpen({ itemId: 'item.seed.carrot', price: undefined, requiredReputation: 0 }, {}, 50), true, 'alte Angebote ohne Zusatz');
});

// ---------------------------------------------------------------------------
// Darstellung (rein)
// ---------------------------------------------------------------------------
const sig = (parts) => parts.map((p) => [...p.m].map((v) => v.toFixed(3)).join(',') + p.color.map((v) => v.toFixed(3)).join(',')).join(';');
const hasColor = (parts, c) => parts.some((p) => p.color.every((v, i) => Math.abs(v - c[i]) < 0.02));

test('Pflanzenbilder: jede neue Art in vier verschiedenen Stufen, reif in der Erntefarbe, tot grau, Arten verschieden', () => {
  const ids = Object.keys(A.CROP_LOOK_7F);
  assert.deepEqual(ids.sort(), NEW.map((c) => c.id).sort());
  assert.equal(Object.keys(A.CROP_LOOK).length, 16, 'CROP_LOOK bleibt bei den 16 Arten aus 11.9');
  const pos = [4, 0, 9];
  const ripe = new Set();
  for (const id of ids) {
    const st = [0, 1, 2, 3].map((stage) => A.cropParts({ pos, id, stage }));
    assert.ok(st.every((p) => p.length > 0), id);
    assert.equal(new Set(st.map(sig)).size, 4, `${id}: vier verschiedene Stufen`);
    const height = (parts) => Math.max(...parts.map((q) => q.m[13]));
    const tree = cropById(id).tree;
    assert.ok(height(st[0]) < pos[1] + (tree ? 1.7 : 1.3), `${id}: Keim oder Setzling klein`);
    assert.ok(height(st[3]) > height(st[0]), `${id}: reif höher`);
    assert.ok(st.every((parts) => parts.every((q) => Math.abs(q.m[12] - 4.5) < (tree ? 0.8 : 0.75) && Math.abs(q.m[14] - 9.5) < (tree ? 0.8 : 0.75))), `${id}: bleibt über dem Feld`);
    assert.ok(hasColor(st[3], A.cropColor(id)), `${id}: Frucht oder Blüte in der Erntefarbe`);
    if (cropById(id).glimmer) assert.ok(st.every((parts) => parts.some((q) => q.glow >= 0.5)), `${id}: leuchtet in jeder Stufe`);
    else assert.ok(st.every((parts) => parts.every((q) => !q.glow)), `${id}: leuchtet nicht`);
    assert.ok(st.every((parts) => parts.every((q) => (q.alpha ?? 1) === 1 && !q.add)), `${id}: fest (Pflanzen liegen im Instanzspeicher)`);
    const dead = A.cropParts({ pos, id, stage: 3, dead: true });
    assert.ok(dead.every((q) => Math.max(...q.color) - Math.min(...q.color) < 0.22 && !q.glow), `${id}: tot grau`);
    ripe.add(sig(st[3]));
  }
  assert.equal(ripe.size, ids.length, 'reife Pflanzen je Art verschieden');
  const tree = A.cropParts({ pos, id: 'crop.apple', stage: 2 });
  assert.ok(Math.max(...tree.map((q) => q.m[13])) > 2.5, 'ausgewachsener Baum über zwei Blöcke hoch');
});

test('Glimmerwesen im Bild: drei Arten verschieden, Augen, nachts Hof und Schimmer, wild schimmert, Mitbringsel, Schlaf, Laufen', () => {
  const at = { pos: [3.5, 1, 2.5], yaw: 0.4, mood: 3 };
  const kinds = Object.keys(A.PET_LOOK);
  assert.deepEqual(kinds, CF.PETS.map((p) => p.id));
  const sigs = kinds.map((id) => sig(A.petParts({ ...at, id }, { time: 1 })));
  assert.equal(new Set(sigs).size, 3);
  for (const id of kinds) {
    const calm = A.petParts({ ...at, id }, { time: 1 });
    assert.ok(calm.length >= 15, id);
    assert.ok(calm.every((p) => !p.add && (p.alpha ?? 1) === 1), `${id}: am Tag fest, ohne Hof`);
    const lit = A.petParts({ ...at, id, night: true }, { time: 1 });
    assert.ok(lit.some((p) => p.add && p.alpha < 1), `${id}: nachts Hof additiv`);
    assert.ok(lit.filter((p) => !p.add).every((p) => (p.alpha ?? 1) === 1), `${id}: sonst fest`);
    const glowOf = (parts) => parts.filter((p) => !p.add).reduce((n, p) => n + (p.glow ?? 0), 0);
    assert.ok(glowOf(lit) > glowOf(calm), `${id}: nachts heller`);
    assert.ok(calm.some((p) => p.color.every((v) => v > 0.97) && p.glow === 1), `${id}: Glanz in den Augen`);
    assert.ok(hasColor(calm, [1, 0.58, 0.66]), `${id}: rosige Wangen`);
    const wild = A.petParts({ ...at, id, wild: true }, { time: 1 });
    assert.ok(wild.length > calm.length, `${id}: wilde Funken`);
    const gift = A.petParts({ ...at, id, gift: true }, { time: 1 });
    assert.ok(gift.length > calm.length, `${id}: Zeichen bei Mitbringsel`);
    const sleep = A.petParts({ ...at, id, sleep: true }, { time: 1 });
    assert.notEqual(sig(sleep), sig(calm), `${id}: schläft`);
    const later = A.petParts({ ...at, id }, { time: 2.3 });
    assert.notEqual(sig(later), sig(calm), `${id}: bewegt sich mit der Zeit`);
    assert.deepEqual(A.propParts({ kind: 'pet', ...at, id }, { time: 1 }), calm);
  }
  const walk = A.petParts({ ...at, id: 'pet.fox' }, { time: 1, walk: 1, phase: 1.2 });
  assert.notEqual(sig(walk), sig(A.petParts({ ...at, id: 'pet.fox' }, { time: 1 })));
  assert.deepEqual(A.petParts({ id: 'pet.fox', pos: [1, 2] }), []);
  assert.equal(sig(A.petParts({ ...at, id: 'pet.unbekannt' }, { time: 1 })), sigs[0], 'unbekannte Art: Funkelfuchs');
});

test('Bestehende Welten: Datensätze ohne pet und ohne neue Felder rechnet farmSystem wie bisher ab', () => {
  const t = farm(checkpoint({ inventory: { a: { items: { 'item.tool.hoe.wood': 1, 'item.seed.carrot': 1 } } }, records: { pet: { x: { kind: 'pet.unbekannt', mood: 2, since: 1 } } } }));
  till(t, 'a', [3, 0, 3]);
  t.ok('a', 'farm.sow', { pos: [3, 0, 3], itemId: 'item.seed.carrot' });
  t.write([{ collection: 'field', id: '3,0,3', value: { ...t.rec('field', '3,0,3'), wet: 1 } }], [], 'test.gießen');
  t.day(2);
  assert.equal(t.rec('field', '3,0,3').crop.days, 1);
  assert.deepEqual(t.rec('pet', 'x'), { kind: 'pet.unbekannt', mood: 2, since: 1 }, 'unbekannte Art bleibt unangetastet');
  t.same('alte Welt');
});
