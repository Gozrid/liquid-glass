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
