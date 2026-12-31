// k23.test.mjs — Glimmertal, Korrekturen H7, H8, H9, H11 und H12: node --test plan/glimmertal/tests/unit/k23.test.mjs
// Echte Regeln, Systeme und Welt auf einem kleinen Prüffeld (Gras auf Höhe 2, Bauten ab Höhe 3), dazu die Musterwelt tal-weit-1.1.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';

const im = (p) => import(mod(`glimmer/${p}`));
const { createSimulation, baseRules } = await im('sim/actions.js');
const { farmRules, farmExtraRules, farmSystem, ...FARM } = await im('sim/farm.js');
const { craftRules } = await im('sim/crafting.js');
const { friendshipSystem } = await im('sim/village.js');
const { daySystem, tickAt, dayOf } = await im('sim/clock.js');
const { contentsOf } = await im('sim/building.js');
const { recipeOf, TOOLS } = await im('content/recipes.js');
const CF = await im('content/farm.js');
const HOF = await im('hof.js');
const { createBlocks } = await im('content/blocks.js');
const { createWorld } = await im('world/chunks.js');
const { moveBody, BODY, raycast } = await im('world/collision.js');
const { validatePlace } = await im('place-format.js');
const { decodeWorld } = await im('save/codec.js');
// Oberfläche ohne DOM laden, nur ihre reinen Hilfen (wie k15.test.mjs)
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = coarse;"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  return result;
} });
const { reasonText } = await im('ui/hud.js');
hook.deregister();

const blocks = createBlocks(), SIZE = 40, key = (p) => p.join(',');
const RULES = { ...baseRules, ...farmRules, ...farmExtraRules, ...craftRules };
/** Prüffeld: extra = [[x, y, z, blockId]…] gehört zum Ort, set = dasselbe als Änderung der Spielerinnen. Regen gibt es mit seed 7 an Tag 1 bis 3 nicht. */
function field({ extra = [], set = [], records = {}, items = {}, pos = [10.5, 3, 10.5], reach = 30, tick = 0, min = [-8, 0, -8], config = {} } = {}) {
  const over = new Map();
  for (let y = 0; y < 3; y++) for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) over.set(key([x, y, z]), [x, y, z, y === 2 ? 'block.grass' : 'block.stone']);
  for (const e of extra) over.set(key(e.slice(0, 3)), e);
  const palette = ['block.air', ...new Set([...over.values()].map((e) => e[3]))];
  const cells = [...over.values()].map(([x, y, z, id]) => [x, y, z, palette.indexOf(id)]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  const places = [{ origin: [0, 0, 0], place: { format: 1, id: 'k23', name: 'Prüffeld', size: [SIZE, 12, SIZE], palette, cells, anchors: [] } }];
  const bounds = { min, max: [SIZE + 8, 32, SIZE + 8] }, meta = { seed: 7, generator: 0, bounds }, day = dayOf({ clock: { tick }, records: {} });
  const blockEdits = set.map(([x, y, z, blockId]) => ({ pos: [x, y, z], blockId })).sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2]);
  const actors = { a: { id: 'a', slot: 1, pos, yaw: 0, pitch: 0 }, b: { id: 'b', slot: 2, pos: [30.5, 3, 30.5], yaw: 0, pitch: 0 } };
  const state = { format: 1, generator: 0, worldId: 'w', seed: 7, bounds, rev: 0, places, blockEdits, actors, clock: { tick }, lastActions: {},
    records: structuredClone({ calendar: { main: { day } }, farmday: { main: { day } }, friendHelp: { main: { day } }, inventory: { a: { items } }, ...records }) };
  const world = createWorld({ meta, places, blocks, edits: blockEdits });
  const sim = createSimulation({ world, state, rules: RULES, blocks, physics: { moveBody, BODY, raycast }, systems: [daySystem, farmSystem, friendshipSystem],
    config: { reach, tickRate: 20, hives: FARM.hiveSites(places), troughs: FARM.troughSites(places), ...config } });
  let n = 0;
  return {
    world, sim, rec: () => sim.readState().records, items: (id = 'a') => sim.readState().records.inventory?.[id]?.items ?? {},
    act(kind, payload) { const { result, delta } = sim.submitAction({ actorId: 'a', actionId: ++n, kind, payload }); this.delta = delta; return result.accepted ? 'ok' : result.reason; },
    morning(days = 1) { for (let i = 0; i < days; i++) { sim.setClock(tickAt(dayOf(sim.readState()), 2)); sim.step(1 / 20, {}); } },
  };
}
const animal = (id, kind, home, more = {}) => ({ [id]: { id, kind: `animal.${kind}`, home, born: 1, since: 0, mood: 3, ...more } });

// ---------- H7 ----------
test('H7 · Trog, Stock und Fass geben ihren Inhalt in derselben Revision her, der Datensatz entfällt', () => {
  const t = [11, 3, 12], h = [10, 3, 13], f = [9, 3, 12], oven = [12, 3, 12];
  const job = (ready) => ({ station: { [key(f)]: { pos: f, recipeId: 'recipe.food.goat_cheese', ready } } });
  const cheese = recipeOf('recipe.food.goat_cheese');
  const build = (records) => field({ extra: [[...t, 'block.trough'], [...h, 'block.hive'], [...f, 'block.barrel'], [...oven, 'block.oven']], records });
  for (const [pos, records, want] of [
    [t, { trough: { [key(t)]: { pos: t, feed: 12 } } }, { 'item.feed': 12, 'block.trough': 1 }],
    [t, { trough: { [key(t)]: { pos: t, feed: 0 } } }, { 'block.trough': 1 }],
    [h, { hive: { [key(h)]: { pos: h, since: 4, ready: true } } }, { 'item.honey': 1, 'block.hive': 1 }],
    [h, { hive: { [key(h)]: { pos: h, since: 3 } } }, { 'block.hive': 1 }],
    [f, job(9), { ...cheese.in, 'block.barrel': 1 }],
    [f, job(1), { ...cheese.out, 'block.barrel': 1 }],
    [oven, {}, { 'block.oven': 1 }],
  ]) {
    const g = build(records), rev = g.sim.readState().rev;
    assert.equal(g.act('block.remove', { pos }), 'ok');
    assert.deepEqual(g.items(), want);
    assert.equal(g.sim.readState().rev, rev + 1);
    for (const name of ['trough', 'hive', 'station']) assert.equal(g.rec()[name]?.[key(pos)], undefined);
  }
  // Ein Datensatz, der nicht zum Block passt, bleibt unberührt, und die Truhe lehnt weiter ab
  assert.deepEqual(contentsOf({ state: { records: { trough: { [key(t)]: { pos: t, feed: 5 } } }, clock: { tick: 0 } } }, t, 'block.plank'), { items: [], records: [] });
  const c = field({ extra: [[...t, 'block.chest']], records: { chest: { [key(t)]: { pos: t, items: { 'item.feed': 1 } } } } });
  assert.equal(c.act('block.remove', { pos: t }), 'chest_not_empty');
});

test('H7 · die Kuh frisst nach einem versetzten Trog am nächsten Morgen', () => {
  const from = [11, 3, 12], to = [13, 3, 14];
  const g = field({ extra: [[...from, 'block.trough']], records: { animal: animal('a1', 'cow', from), trough: { [key(from)]: { pos: from, feed: 6 } } } });
  assert.equal(g.act('block.remove', { pos: from }), 'ok');
  assert.equal(g.act('block.set', { pos: to, blockId: 'block.trough' }), 'ok');
  assert.equal(g.act('animal.feed', { pos: to }), 'ok');
  g.morning();
  const cow = g.rec().animal.a1;
  assert.deepEqual([cow.home, cow.fed, cow.ready, cow.mood], [to, 2, true, 3]);
  assert.equal(g.rec().trough[key(to)].feed, 3);
});

test('H7 · der nächste Trog: höchstens vier Tiere, 16 waagrecht, 4 senkrecht, bei Gleichstand der kleinere Schlüssel', () => {
  const home = [10, 3, 10];
  const homes = (troughs, animals, as = 'set') => {
    const g = field({ [as]: troughs.map((p) => [...p, 'block.trough']), records: { animal: animals } });
    g.morning();
    return Object.fromEntries(Object.entries(g.rec().animal).map(([id, a]) => [id, key(a.home)]));
  };
  const goat = animal('a1', 'goat', home);
  assert.equal(homes([[26, 3, 10]], goat).a1, '26,3,10');
  assert.equal(homes([[27, 3, 10]], goat).a1, key(home));
  assert.equal(homes([[22, 3, 22]], goat).a1, key(home), 'schräg zählt die Luftlinie');
  assert.equal(homes([[12, 7, 10]], goat).a1, '12,7,10');
  assert.equal(homes([[12, 8, 10]], goat).a1, key(home));
  assert.equal(homes([[8, 3, 10], [12, 3, 10]], goat).a1, '12,3,10', 'Gleichstand: „12,…“ steht vor „8,…“');
  assert.equal(homes([[14, 3, 10], [11, 3, 10]], goat).a1, '11,3,10');
  assert.equal(homes([[13, 3, 10]], goat, 'extra').a1, '13,3,10', 'auch ein Trog aus der Ortsvorlage, in dem noch nie Futter lag');
  // Drei wohnen schon am nahen Trog: Das erste der beiden heimatlosen Tiere zieht dort ein, das zweite geht weiter
  const crowd = Object.assign({}, ...['b1', 'b2', 'b3'].map((id) => animal(id, 'chicken', [12, 3, 10])), animal('a1', 'goat', home), animal('a2', 'goat', home));
  assert.deepEqual(homes([[12, 3, 10], [16, 3, 10]], crowd), { a1: '12,3,10', a2: '16,3,10', b1: '12,3,10', b2: '12,3,10', b3: '12,3,10' });
  // Steht der eigene Trog, zieht niemand um, auch nicht hungrig und mit vollem Trog daneben
  const g = field({ set: [[...home, 'block.trough'], [11, 3, 10, 'block.trough']], records: { animal: goat, trough: { '11,3,10': { pos: [11, 3, 10], feed: 20 } } } });
  g.morning();
  assert.deepEqual([g.rec().animal.a1.home, g.rec().animal.a1.mood], [home, 2]);
});

test('H7 · Musterwelt 1.1: Tiere ohne Trog finden einen, sobald einer in der Nähe steht', () => {
  const state = structuredClone(decodeWorld(fs.readFileSync(new URL('../fixtures/saves/tal-weit-1.1.glimmertal.world', import.meta.url), 'utf8'), { blocks, validatePlace }));
  const worldOf = (edits) => createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks, edits });
  const before = worldOf(state.blockEdits);
  const lost = Object.values(state.records.animal).filter((a) => before.getBlock(...a.home) !== 'block.trough');
  assert.ok(lost.length, 'die Welt hat Tiere ohne Trog');
  state.records.calendar.main.day = state.records.farmday.main.day + 1;
  const at = lost[0].home.map((v, i) => v + (i === 0 ? 1 : 0));
  const world = worldOf([...state.blockEdits.filter((e) => key(e.pos) !== key(at)), { pos: at, blockId: 'block.trough' }].sort((a, b) => a.pos[0] - b.pos[0] || a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2]));
  const { records } = farmSystem.run({ world, blocks, state, config: { hives: FARM.hiveSites(state.places), troughs: FARM.troughSites(state.places) }, water: null });
  const moved = records.find((r) => r.collection === 'animal' && r.id === lost[0].id);
  assert.deepEqual(moved.value.home, at);
});

test('H7 · Meldung beim Abbauen und Hinweis am hungrigen Tier', () => {
  const pos = [11, 3, 12], cow = animal('a1', 'cow', pos).a1;
  const text = (before, after, animals = {}) => HOF.packedText({ before, after, pos, animals });
  assert.equal(text({ 'item.feed': 1 }, { 'item.feed': 13, 'block.trough': 1 }), 'Eingepackt: 12 Futter');
  assert.equal(text({}, { 'item.milk.goat': 2, 'block.barrel': 1 }), 'Eingepackt: 2 Ziegenmilch');
  assert.equal(text({}, { 'item.feed': 5, 'block.trough': 1 }, { a1: cow }), 'Eingepackt: 5 Futter. Die Tiere suchen sich morgen früh den nächsten Trog.');
  assert.equal(text({ 'block.trough': 2 }, { 'block.trough': 3 }, { a1: cow }), 'Die Tiere suchen sich morgen früh den nächsten Trog.');
  assert.equal(text({}, { 'block.plank': 1 }, { a1: cow }), '');
  const hint = (more, homeless = false, today = 4) => { const use = HOF.useOf({ animal: { ...cow, ...more }, today, homeless }); return [use.kind, HOF.hintOf(use)]; };
  assert.deepEqual(hint({ mood: 0, fed: 2 }), ['animal.pet', 'Streicheln · Kuh, hungrig']);
  assert.deepEqual(hint({ mood: 0 }, true), ['animal.pet', 'Kuh sucht einen Trog']);
  assert.deepEqual(hint({ mood: 0, fed: 4 }), ['animal.pet', 'Streicheln · Kuh']);
  assert.deepEqual(hint({ mood: 1, fed: 2 }, true), ['animal.pet', 'Streicheln · Kuh']);
});

// ---------- H8 ----------
const bed = (pos, id, more = {}, rest = {}) => ({ [key(pos)]: { pos, tilled: 5, ...rest, ...(id ? { crop: { id: `crop.${id}`, sown: 6, by: 'a', days: 1, ...more } } : {}) } });
test('H8 · Ausgraben: der Baum gibt genau einen Setzling, das Beet ist sofort wieder besäbar', () => {
  const pos = [11, 2, 9], build = (id, more) => field({ set: [[...pos, 'block.soil_sown']], records: { field: bed(pos, id, more, { wet: 1 }) }, items: { 'item.seed.carrot': 1 } });
  for (const [name, days] of [['apple', 3], ['cherry', 18], ['pear', 0]]) {
    const g = build(name, { days, fertilized: true });
    assert.equal(g.act('farm.clear', { pos, uproot: true }), 'ok');
    assert.deepEqual(g.items(), { 'item.seed.carrot': 1, [`item.seed.${name}`]: 1 });
    assert.deepEqual(g.rec().field[key(pos)], { pos, tilled: 5, wet: 1 });
    assert.equal(g.world.getBlock(...pos), 'block.soil');
    assert.equal(g.act('farm.clear', { pos, uproot: true }), 'not_soil', 'ein zweites Mal gibt es nichts');
    assert.equal(g.act('farm.sow', { pos, itemId: `item.seed.${name}` }), 'ok');
    assert.equal(g.rec().field[key(pos)].crop.days, undefined, 'das Wachstum beginnt neu');
    assert.equal(g.rec().energy, undefined, 'ohne Kraft');
  }
  const carrot = build('carrot');
  assert.equal(carrot.act('farm.clear', { pos, uproot: true }), 'ok');
  assert.deepEqual(carrot.items(), { 'item.seed.carrot': 1 });
  assert.equal(carrot.act('farm.sow', { pos, itemId: 'item.seed.carrot' }), 'ok');
});
test('H8 · Reifes und Verdorrtes lehnt die Regel ab, ohne uproot bleibt alles beim Alten', () => {
  const pos = [11, 2, 9], build = (more) => field({ set: [[...pos, 'block.soil_sown']], records: { field: bed(pos, 'apple', more) } });
  for (const [more, payload, want] of [
    [{ days: 20, ripe: true }, { pos, uproot: true }, 'not_needed'], [{ dead: true }, { pos, uproot: true }, 'not_needed'],
    [{}, { pos }, 'not_soil'], [{}, { pos, uproot: false }, 'invalid'], [{}, { pos, uproot: true, more: 1 }, 'invalid'],
  ]) {
    const g = build(more), before = g.rec();
    assert.equal(g.act('farm.clear', payload), want);
    assert.deepEqual(g.rec().field, before.field);
  }
  const far = field({ reach: 5, set: [[30, 2, 9, 'block.soil_sown']], records: { field: bed([30, 2, 9], 'apple') } });
  assert.equal(far.act('farm.clear', { pos: [30, 2, 9], uproot: true }), 'out_of_reach');
  const empty = field({ set: [[...pos, 'block.soil']], records: { field: bed(pos, null) } });
  assert.equal(empty.act('farm.clear', { pos, uproot: true }), 'not_soil');
  assert.equal(empty.act('farm.clear', { pos }), 'ok');
  assert.equal(empty.world.getBlock(...pos), 'block.grass');
});
test('H8 · Abbauen fragt erst nach und sendet beim zweiten Mal binnen drei Sekunden auf dieselbe Pflanze', () => {
  const pos = [11, 2, 9], look = (id, more, blockId = 'block.soil_sown', at = pos) => HOF.clearOf({ hit: at, blockId }, { field: bed(at, id, more) });
  assert.deepEqual(look('apple'), { kind: 'farm.clear', payload: { pos, uproot: true }, verb: 'Ausgraben', confirm: 'Apfelbaum ausgraben? Noch einmal abbauen.' });
  assert.equal(look('carrot').confirm, 'Möhre ausreißen? Noch einmal abbauen.');
  assert.deepEqual(look('carrot', { ripe: true }), { none: true, hint: 'Erst ernten.' });
  assert.deepEqual(look('carrot', { dead: true }), { kind: 'farm.harvest', payload: { pos }, verb: 'Abräumen' });
  assert.equal(look(null, {}, 'block.soil').verb, 'Einebnen');
  assert.equal(HOF.clearOf({ hit: pos, blockId: 'block.soil_sown' }, {}), null);
  const apple = look('apple'), first = HOF.askTwice(null, apple, 1000);
  assert.equal(first.send, false);
  assert.deepEqual(HOF.askTwice(first.asked, apple, 4000), { asked: null, send: true });
  assert.equal(HOF.askTwice(first.asked, apple, 4001).send, false, 'zu spät: neue Rückfrage');
  assert.equal(HOF.askTwice(first.asked, look('apple', {}, 'block.soil_sown', [12, 2, 9]), 1500).send, false, 'andere Zelle');
  assert.equal(HOF.askTwice(first.asked, look('carrot'), 1500).send, false, 'andere Pflanze');
  assert.equal(HOF.askTwice(first.asked, look(null, {}, 'block.soil'), 1500).send, true);
});

// ---------- H9 ----------
const HIVES = [];
for (let y = 3; y < 8; y++) for (let x = 9; x < 16; x++) for (const z of [14, 15]) HIVES.push([x, y, z]);
const marigolds = (xs, more = {}) => Object.assign({}, ...xs.map((x) => bed([x, 2, 12], 'marigold', { days: 5, ...more })));
const honeyOf = (hives, xs, days) => {
  const g = field({ set: [...hives.map((p) => [...p, 'block.hive']), ...xs.map((x) => [x, 2, 12, 'block.soil_sown'])], records: { field: marigolds(xs) } });
  let n = 0;
  for (let d = 0; d < days; d++) { g.morning(); for (const pos of hives) if (g.act('hive.collect', { pos }) === 'ok') n++; }
  return n;
};
test('H9 · drei Blumen ernähren höchstens drei Stöcke, sechs Blumen sechs', () => {
  const [one, three, ten, all] = [1, 3, 10, 60].map((n) => honeyOf(HIVES.slice(0, n), [11, 12, 14], 13));
  assert.ok(one > 0);
  assert.deepEqual([three, ten, all], [3 * one, 3 * one, 3 * one]);
  assert.equal(honeyOf(HIVES.slice(0, 10), [10, 11, 12, 13, 14, 15], 13), 6 * one);
  assert.equal(honeyOf(HIVES.slice(0, 1), [11, 12], 13), 0, 'zwei Blumen genügen nicht');
});
test('H9 · Hinweis am leeren Stock: fehlen Blumen, oder sammeln die Bienen noch?', () => {
  assert.equal(reasonText('not_ready', 'hive.collect'), 'Die Bienen brauchen mehr blühende Blumen im Umkreis.');
  assert.equal(reasonText('wait', 'hive.collect'), 'Noch nicht so weit – schau morgen wieder.');
  const fed = (n, xs, more) => {
    const g = field({ set: [...HIVES.slice(0, n).map((p) => [...p, 'block.hive']), ...xs.map((x) => [x, 2, 12, 'block.soil_sown'])], records: { field: marigolds(xs, more) } });
    return [...FARM.hivesFed({ world: g.world, records: g.rec() }).values()].filter((h) => h.fed).length;
  };
  assert.deepEqual([fed(2, [11, 12, 14]), fed(5, [11, 12, 14]), fed(1, [11, 12]), fed(1, [11, 12, 14], { days: 0 }), fed(1, [11, 12, 14], { dead: true })], [2, 3, 0, 0, 0]);
  const site = field({ extra: [[10, 3, 14, 'block.hive']] });
  assert.deepEqual([...FARM.hivesFed({ world: site.world, sites: [[10, 3, 14]] }).keys()], ['10,3,14'], 'auch ein Stock aus der Ortsvorlage');
});

// ---------- H11 ----------
const IRON = { 'item.tool.hoe.iron': 1 }, GLIMMER = { 'item.tool.hoe.glimmer': 1, 'item.tool.hoe.wood': 1 };
const soil = (g) => Object.values(g.rec().field ?? {}).map((f) => key(f.pos)).sort();
const cellsOf = (list) => list.map(([x, z]) => `${x},2,${z}`).sort();
test('H11 · Kraft und Felder je Hacke', () => {
  assert.deepEqual(TOOLS.filter((t) => t.kind === 'hoe').map((t) => [t.tier, t.energy, t.power]), [['wood', 3, 1], ['copper', 2, 1], ['iron', 2, 3], ['glimmer', 1, 9]]);
});
test('H11 · Eisen eine Dreierreihe, Glimmer drei mal drei, in alle vier Richtungen von der Figur weg', () => {
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [x, z] = [10 + 2 * dx, 10 + 2 * dz], row = [0, 1, 2].map((n) => [x + dx * n, z + dz * n]);
    const till = (items, wide = true) => { const g = field({ items }); assert.equal(g.act('farm.till', { pos: [x, 2, z], ...(wide ? { wide } : {}) }), 'ok'); return g; };
    const iron = till(IRON);
    assert.deepEqual(soil(iron), cellsOf(row));
    assert.equal(iron.rec().energy.a.value, 98);
    assert.ok(row.every(([a, b]) => iron.world.getBlock(a, 2, b) === 'block.soil'));
    const glimmer = till(GLIMMER);
    assert.deepEqual(soil(glimmer), cellsOf(row.flatMap(([a, b]) => [-1, 0, 1].map((n) => [a + dz * n, b + dx * n]))));
    assert.equal(glimmer.rec().energy.a.value, 99);
    for (const g of [till(IRON, false), till(GLIMMER, false), till({ 'item.tool.hoe.copper': 1 }), till({})]) assert.deepEqual(soil(g), cellsOf([[x, z]]));
  }
  assert.deepEqual(FARM.tillCells([10.5, 3, 10.5], [13, 2, 12], 3), [[13, 2, 12], [14, 2, 12], [15, 2, 12]], 'die größere Richtung zählt');
});
test('H11 · Hindernisse und Weltrand überspringen nur ihr Feld, das Ziel muss alle Prüfungen bestehen', () => {
  const extra = [[13, 3, 10, 'block.plank'], [14, 2, 9, 'block.stone'], [12, 2, 11, 'block.dirt'], [12, 2, 9, 'block.soil_sown']];
  const g = field({ items: GLIMMER, extra, records: { field: bed([12, 2, 9], 'carrot') } });
  assert.equal(g.act('farm.till', { pos: [12, 2, 10], wide: true }), 'ok');
  assert.deepEqual(soil(g), cellsOf([[12, 9], [12, 10], [12, 11], [13, 9], [13, 11], [14, 10], [14, 11]]));
  assert.equal(g.rec().field['12,2,9'].crop.id, 'crop.carrot', 'ein besätes Beet bleibt, wie es ist');
  for (const [pos, want] of [[[13, 2, 10], 'not_tillable'], [[14, 2, 9], 'not_tillable'], [[12, 2, 10.5], 'invalid']]) assert.equal(g.act('farm.till', { pos, wide: true }), want);
  assert.equal(g.act('farm.till', { pos: [11, 2, 10], wide: false }), 'invalid');
  const edge = field({ items: GLIMMER, pos: [2.5, 3, 2.5], min: [0, 0, 0] });
  assert.equal(edge.act('farm.till', { pos: [1, 2, 0], wide: true }), 'ok');
  assert.deepEqual(soil(edge), cellsOf([[0, 0], [1, 0], [2, 0]]));
  const corner = field({ items: IRON, pos: [2.5, 3, 0.5], min: [0, 0, 0] });
  assert.equal(corner.act('farm.till', { pos: [1, 2, 0], wide: true }), 'ok');
  assert.deepEqual(soil(corner), cellsOf([[0, 0], [1, 0]]));
});
test('H11 · wide und „Hacken · 3 Felder“ nur mit einer Hacke in der Hand, es gilt die beste', () => {
  const pos = [12, 2, 10], use = (held, items) => HOF.useOf({ target: { hit: pos, blockId: 'block.grass' }, held, inventory: { items } });
  const at = (held, items) => { const u = use(held, items); return [u.payload.wide, HOF.hintOf(u)]; };
  assert.deepEqual(at('item.tool.hoe.iron', IRON), [true, 'Hacken · 3 Felder']);
  assert.deepEqual(at('item.tool.hoe.wood', GLIMMER), [true, 'Hacken · 9 Felder']);
  assert.deepEqual(at('item.tool.hoe.copper', { 'item.tool.hoe.copper': 1 }), [undefined, 'Hacken']);
  assert.deepEqual(at('item.seed.carrot', { ...IRON, 'item.seed.carrot': 1 }), [undefined, 'Hacken']);
  assert.deepEqual(at(null, IRON), [undefined, 'Hacken']);
});

// ---------- H12 ----------
test('H12 · Gießen gibt es nur, wo es wirkt: kein Angebot, kein Verbrauch', () => {
  const pos = [11, 2, 9], can = { 'item.tool.can.wood': 1 };
  for (const [name, id, more, waters] of [
    ['ausgewachsener Baum', 'apple', { days: 20 }, false], ['Baum mit Früchten', 'apple', { days: 20, ripe: true }, false],
    ['junger Baum', 'apple', { days: 19 }, true], ['wachsende Möhre', 'carrot', {}, true], ['reife Möhre', 'carrot', { days: 4, ripe: true }, false],
    ['verdorrte Möhre', 'carrot', { dead: true }, false], ['leerer Ackerboden', null, {}, true],
  ]) {
    const blockId = id ? 'block.soil_sown' : 'block.soil';
    const g = field({ set: [[...pos, blockId]], items: can, records: { can: { a: { water: 5 } }, field: bed(pos, id, more) } });
    const use = HOF.useOf({ target: { hit: pos, blockId }, held: 'item.tool.can.wood', inventory: { items: can }, records: g.rec(), actorId: 'a', today: 1 });
    assert.equal(use?.kind === 'farm.water', waters, name);
    assert.equal(g.act('farm.water', { pos }), waters ? 'ok' : 'not_needed', name);
    assert.deepEqual([g.rec().can.a.water, g.rec().energy?.a.value ?? 100], waters ? [4, 99] : [5, 100], name);
  }
  // Nach dem Pflücken bleibt der ausgewachsene Baum ohne Angebot
  assert.deepEqual(HOF.useOf({ target: { hit: pos, blockId: 'block.soil_sown' }, records: { field: bed(pos, 'apple', { days: 20, picked: 30 }) }, today: 30 }), { none: true });
});
test('H12 · Rosweth gießt bei vier alten Bäumen und zwei Möhren die Möhren', () => {
  const trees = [9, 10, 11, 12].map((x) => [x, 2, 9]), carrots = [[13, 2, 9], [14, 2, 9]];
  const g = field({ set: [...trees, ...carrots].map((p) => [...p, 'block.soil_sown']),
    records: { villageReputation: { rosweth: { value: 9 } }, field: Object.assign({}, ...trees.map((p) => bed(p, 'apple', { days: 20 })), ...carrots.map((p) => bed(p, 'carrot'))) } });
  assert.equal(CF.weatherOf(7, 2), 'sun');
  g.morning();
  assert.deepEqual(Object.values(g.rec().field).filter((f) => f.wet === 2).map((f) => key(f.pos)).sort(), carrots.map(key));
});
