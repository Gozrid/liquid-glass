// k26 · Leuchtbaum (P2), Herz der Krone (G17), Brunnen und Festschmuck (G15), Bauten der Bewohner (G14) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k26.test.mjs
// Die Umstellung alter Welten läuft an den Musterwelten tal-*-1.1 (fixtures/saves), je Eintrag nur mit dem eigenen Schritt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { applyDelta } = await import(mod('glimmer/state.js'));
const { decodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { liftOf, rehearseLift } = await import(mod('glimmer/save/lift.js'));
const { settingOf } = await import(mod('glimmer/scene/setting.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { terrainHeight } = await import(mod('glimmer/world/terrain.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const islands = await import(mod('glimmer/content/places/himmelsinseln.js'));
const { default: p2 } = await import(mod('glimmer/save/content-6/p2.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const validate = (state) => validateWorld(state, codec);
const read = (id) => decodeWorld(readFileSync(new URL(`../fixtures/saves/tal-${id}-1.1.glimmertal.world`, import.meta.url), 'utf8'), codec);
const add = (a, b) => a.map((n, i) => n + b[i]);
const key = (pos) => pos.join();
const def = (id) => blocks.list[blocks.index[id]];
const worldOf = (state) => createWorld({ meta: state, places: settingOf(state).places, blocks, edits: state.blockEdits });
/** Hebt mit genau diesen Schritten, geprobt wie im Spiel. → { state, world, cells: Map Zelle → Block } */
function lift(before, ...steps) {
  const out = rehearseLift(before, { validate, steps });
  return { state: out.state, world: worldOf(out.state), cells: new Map(out.delta.blocks.map(({ pos, blockId }) => [key(pos), blockId])) };
}

// ---------------------------------------------------------------------------
// P2 · Leuchtbaum
// ---------------------------------------------------------------------------
const { TRUNK, TRUNK_VEINS, CROWN_LEAVES, HIMMELSINSELN_ORIGIN } = islands;
const HEART = add(HIMMELSINSELN_ORIGIN, islands.default.anchors.find(({ id }) => id === 'herz').pos);
const trunk = TRUNK.map((cell) => add(HEART, cell));
const veins = TRUNK_VEINS.map((cell) => add(HEART, cell));

test('P2 · Der Stamm steht von der Krone bis in den Boden, Sturmplatz und Treppe bleiben frei', () => {
  assert.deepEqual(validatePlace(islands.default, blocks), islands.default);
  assert.deepEqual(HEART, [62, 54, -54]);
  const palette = new Map(islands.default.cells.map(([x, y, z, p]) => [key(add(HIMMELSINSELN_ORIGIN, [x, y, z])), islands.default.palette[p]]));
  const vein = new Set(veins.map(key));
  for (const pos of trunk) assert.equal(palette.get(key(pos)), vein.has(key(pos)) ? 'block.crown_dim' : 'block.log', key(pos));
  for (let y = 12; y <= 50; y++) assert.equal(palette.get(`62,${y},-54`), 'block.log', `Mitte auf y ${y}`);
  assert.equal(veins.length, 4 * 39, 'vier Adern auf jeder Höhe');
  assert.ok(TRUNK_VEINS.every((cell) => CROWN_LEAVES.some((leaf) => key(leaf) === key(cell))), 'die Adern leuchten mit der Krone auf');
  assert.ok(trunk.every(([x, y, z]) => y <= 50 && Math.abs(x - 62) <= 6 && Math.abs(z + 54) <= 6));
  assert.ok(trunk.every(([, y, z]) => y < 41 || z <= -51), 'nichts unter oder auf Treppe und Sturmplatz');
  for (const seed of [1, 7, 20261207, 0xffffffff]) assert.ok(terrainHeight({ seed, generator: 1 }, 62, -54) >= 12, 'der Fuß steckt im Boden');
});

test('P2 · Alte Welt vor dem Finale: Der Baum steht, die Adern schlafen, um eine Figur bleibt Platz', () => {
  assert.equal(liftOf(read('frueh'), { steps: [p2] }).blocks.length, 0, 'ohne Bauten und Figuren dort nichts zu tun');
  const early = lift(read('frueh'), p2);
  assert.ok(trunk.every((pos) => ['block.log', 'block.crown_dim'].includes(early.world.getBlock(...pos))));
  const middle = read('mitte');                                         // eine Figur steht genau am Fuß
  const { world, cells } = lift(middle, p2);
  assert.deepEqual([...new Set(cells.values())], ['block.air']);
  for (const actor of Object.values(middle.actors)) for (const dy of [0, 1]) {
    const [x, y, z] = [Math.floor(actor.pos[0]), Math.floor(actor.pos[1]) + dy, Math.floor(actor.pos[2])];
    assert.equal(def(world.getBlock(x, y, z)).solid, false, `Figur bei ${x},${y},${z} steckt nicht fest`);
  }
  assert.ok(veins.every((pos) => ['block.crown_dim', 'block.air'].includes(world.getBlock(...pos))));
});

test('P2 · Alte Welt nach dem Finale: Die Adern leuchten vom Boden bis zur Krone', () => {
  const before = read('weit');
  const own = new Set(before.blockEdits.map(({ pos }) => key(pos)));     // eigene Planken am Fuß bleiben
  const { world, cells } = lift(before, p2);
  const glowing = veins.filter((pos) => world.getBlock(...pos) === 'block.crown_glow');
  assert.ok(glowing.length >= 150, `${glowing.length} Adern leuchten`);
  assert.ok(veins.every((pos) => own.has(key(pos)) || ['block.crown_glow', 'block.air'].includes(world.getBlock(...pos))), 'keine schläft mehr');
  assert.ok([...cells].every(([, id]) => id === 'block.air' || id === 'block.crown_glow'));
});

test('P2 · Alte Welt mit eigenem Haus am Stamm: Es bleibt ganz, innen wächst kein Holz', () => {
  const before = read('frueh');
  const floor = terrainHeight(before, 62, -54) + 1;
  const house = [];
  for (let y = floor; y <= floor + 3; y++) for (let x = 60; x <= 66; x++) for (let z = -57; z <= -51; z++) {
    if (y === floor + 3 || x === 60 || x === 66 || z === -57 || z === -51) house.push({ pos: [x, y, z], blockId: 'block.plank' });
  }
  before.blockEdits.push(...house);
  before.blockEdits.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  const { world } = lift(validate(before), p2);
  for (const { pos } of house) assert.equal(world.getBlock(...pos), 'block.plank');
  for (let y = floor; y < floor + 3; y++) for (let x = 61; x <= 65; x++) for (let z = -56; z <= -52; z++) if (y > terrainHeight(before, x, z)) assert.equal(world.getBlock(x, y, z), 'block.air', `innen ${x},${y},${z}`);
  assert.equal(world.getBlock(62, floor + 12, -54), 'block.log', 'darüber steht der Stamm');
});

test('P2 · Figur im Stamm unter der Erde und in der Herzzelle bekommt Luft', () => {
  const before = read('frueh');
  const [a, b] = Object.values(before.actors);
  a.pos = [62.5, 14, -53.5];
  b.pos = [...HEART.map((n, i) => (i === 1 ? n : n + 0.5))];
  const { world } = lift(before, p2);
  for (const pos of [[62, 14, -54], [62, 15, -54], HEART, add(HEART, [0, 1, 0])]) assert.equal(def(world.getBlock(...pos)).solid, false, key(pos));
});

// ---------------------------------------------------------------------------
// G17 · Herz der Krone
// ---------------------------------------------------------------------------
test('G17 · Das Herz ist ein leuchtender Block an der Marke, auf ihm ist kein Standplatz', async () => {
  const { travelCells } = await import(mod('glimmer/sim/story.js'));
  const heart = def('block.crown_heart');
  assert.deepEqual([heart.name, heart.solid, heart.breakable, heart.light], ['Herz der Krone', true, false, 12]);
  for (const id of ['frueh', 'mitte', 'weit']) {
    const { world } = lift(read(id), p2);
    assert.equal(world.getBlock(...HEART), 'block.crown_heart', `tal-${id}`);
    assert.equal(world.getBlock(...add(HEART, [0, 2, 0])), id === 'weit' ? 'block.crown_glow' : 'block.crown_dim', 'das Dach über dem Herz ist zu');
    for (const [, y] of travelCells((pos) => world.getBlock(...pos), blocks, HEART, 4)) assert.equal(y, HEART[1] - 1, 'gestanden wird auf der Plattform');
  }
});

// ---------------------------------------------------------------------------
// G15 · Brunnen und Festschmuck
// ---------------------------------------------------------------------------
const { playedWorld, open } = await import('../szenen/welt.mjs');
const { default: g15 } = await import(mod('glimmer/save/content-6/g15.js'));
const { WELL_CELLS } = await import(mod('glimmer/content/places/lindhain.js'));
const { createVillage, festivalToday, villageConversation, villageRules } = await import(mod('glimmer/sim/village.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { festDecor } = await import(mod('glimmer/content/people/festschmuck.js'));
const { FESTIVALS, FESTIVALS_AFTER, PEOPLE } = await import(mod('glimmer/content/people/index.js'));

const isSolid = (id) => def(id)?.solid === true;
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
/** Spieltag des Festes im ersten Jahr. */
const festDay = (season) => { for (let day = 1; day < 200; day++) if (festivalToday(tickAt(day, 12), {})?.season === season) return day; return null; };
const wellCells = (w) => { const at = w.anchor('lindhain', 'brunnen'); return at && WELL_CELLS.map(([x, y, z, id]) => [[at[0] + x, at[1] + y, at[2] + z], id]); };
const villageOf = (state) => open(state, { scenes: [] });
const without = (state) => { const w = open(state, { scenes: [] }), cells = wellCells(w).map(([pos]) => ({ pos, blockId: 'block.air' })); return open({ ...state, blockEdits: [...state.blockEdits, ...cells] }, { scenes: [] }); };
const crowd = (w, tick, records) => new Map(w.village.peopleAt(tick, records).map((p) => [p.id, p]));

test('G15 · Der Brunnen steht in neuen Welten, sein Anker liegt im Wasser', () => {
  const state = playedWorld('prolog', 'lindhain'), w = villageOf(state);
  const market = w.anchor('lindhain', 'market'), well = w.anchor('lindhain', 'brunnen');
  assert.deepEqual(well, add(market, [3, 0, 0]));
  for (const [pos, id] of wellCells(w)) assert.equal(w.world.getBlock(...pos), id, key(pos));
  assert.deepEqual(WELL_CELLS.map((c) => c[3]).sort().reduce((n, id) => ({ ...n, [id]: (n[id] ?? 0) + 1 }), {}), { 'block.cobble': 8, 'block.log': 4, 'block.roof': 3, 'block.water': 1 });
  assert.equal(w.anchors.filter((a) => a.id === 'brunnen').length, 1);
});

test('G15 · Alle zwölf erreichen Arbeit, Markt und Festplatz trotz Brunnen, vor und nach dem Finale', () => {
  for (const state of [playedWorld('prolog', 'lindhain'), playedWorld('finale', 'abspann')]) {
    const w = villageOf(state), old = without(state), records = state.records;
    const blocked = new Set(wellCells(w).filter(([pos]) => pos[1] === wellCells(w)[0][0][1]).map(([pos]) => `${pos[0]},${pos[2]}`));
    const seen = new Map(PEOPLE.map(({ id }) => [id, new Set()])), before = new Map(PEOPLE.map(({ id }) => [id, new Set()]));
    for (const day of [2, 3, ...SEASONS.map(festDay)]) for (let hour = 6; hour < 23; hour += 0.25) {
      const tick = tickAt(day, Math.floor(hour), (hour % 1) * 60);
      for (const p of w.village.peopleAt(tick, records)) {
        assert.ok(!blocked.has(`${Math.floor(p.pos[0])},${Math.floor(p.pos[2])}`), `${p.id} steht im Brunnen`);
        seen.get(p.id).add(p.activity);
      }
      for (const p of old.village.peopleAt(tick, records)) before.get(p.id).add(p.activity);
    }
    for (const { id } of PEOPLE) assert.deepEqual([...seen.get(id)].sort(), [...before.get(id)].sort(), id);
    for (const season of SEASONS) {
      const guests = [...crowd(w, tickAt(festDay(season), season === 'winter' ? 19 : 12), records).values()];
      assert.ok(guests.length >= 11 && guests.every((p) => p.activity === 'festival'), `${season}: ${guests.map((p) => p.activity)}`);
      assert.equal(new Set(guests.map((p) => key(p.pos.map(Math.floor)))).size, guests.length);
    }
  }
});

test('G15 · Alte Welten: Der Brunnen kommt ganz oder gar nicht, Gebautes bleibt', () => {
  const states = {};
  for (const id of ['frueh', 'mitte', 'weit']) {
    const before = read(id), out = lift(before, g15), anchor = settingOf(out.state).anchorsOf(out.world).anchor;
    states[id] = out.cells.size;
    if (out.cells.size) assert.deepEqual(anchor('lindhain', 'brunnen'), add(anchor('lindhain', 'market'), [3, 0, 0]));
    else assert.equal(anchor('lindhain', 'brunnen'), null);
    const old = new Map(before.blockEdits.map(({ pos, blockId }) => [key(pos), blockId]));
    for (const [pos] of out.cells) assert.ok(!old.has(pos), `eigene Zelle ${pos} bleibt`);
  }
  const free = Object.entries(states).filter(([, n]) => n);
  assert.ok(free.length >= 1 && Object.values(states).every((n) => n === 0 || n === WELL_CELLS.length), JSON.stringify(states));
  // Eine einzige bebaute Zelle genügt, auch eine geleerte
  const id = free[0][0], w = lift(read(id), g15), market = settingOf(w.state).anchorsOf(w.world).anchor('lindhain', 'market');
  const built = read(id);
  built.blockEdits.push({ pos: add(market, [4, 0, 1]), blockId: 'block.plank' });
  built.blockEdits.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  assert.equal(liftOf(validate(built), { steps: [g15] }).blocks.length, 0);
  const stands = read(id);
  Object.values(stands.actors)[0].pos = add(market, [3.5, 0, 0.5]);
  const waits = liftOf(stands, { steps: [g15] });
  assert.equal(waits.blocks.length, 0, 'niemand steckt im Stein');
  // Der Brunnen wartet nur: Solange jemand dort steht, ändert ein weiteres Öffnen nichts, danach kommt er ganz
  const later = applyDelta(stands, waits), infoOf = (s) => s.records.world.info.patched;
  assert.ok(!infoOf(later).includes('g15'));
  assert.equal(liftOf(later, { steps: [g15] }), null);
  Object.values(later.actors)[0].pos = add(market, [0.5, 0, 4.5]);
  const moved = lift(later, g15);
  assert.equal(moved.cells.size, WELL_CELLS.length);
  assert.ok(infoOf(moved.state).includes('g15'));
});

test('G15 · Der Festschmuck passt in jeder Jahreszeit und lässt Wege, Platzmitte und Gebautes frei', () => {
  const state = playedWorld('finale', 'abspann'), w = villageOf(state), market = w.village.marketAt(), ways = w.village.festivalWays();
  const decor = (season, more = {}) => festDecor({ season, after: true, market, getBlock: w.world.getBlock, isSolid, ways, ...more });
  const count = Object.fromEntries(SEASONS.map((s) => [s, decor(s)]));
  assert.ok(count.spring.cells.length >= 19, 'Blüten rund um den Rand, nur Stand und Zaun nehmen drei Plätze');
  assert.equal(count.spring.cells.filter(([pos]) => pos[1] === market[1] + 1).length, 6, 'sechs auf dem Rand');
  assert.deepEqual([...new Set(count.spring.cells.map(([, id]) => id))].sort(), ['block.wild_bluebell', 'block.wild_daisy', 'block.wild_poppy']);
  assert.equal(count.spring.props.filter((p) => p.mode === 'leuchten').length, 1, 'nach dem Finale leuchten sie');
  assert.equal(decor('spring', { after: false }).props.length, 0);
  assert.equal(count.summer.props.filter((p) => p.kind === 'festtafel').length, 2, 'zwei lange Tische');
  assert.ok(count.autumn.cells.length === 8 && count.autumn.props.length >= 5, 'Heu und Kürbisse');
  assert.equal(count.winter.props.filter((p) => p.kind === 'laterne').length, 8, 'acht Laternen');
  for (const { cells, props } of Object.values(count)) {
    for (const [pos, id] of cells) {
      assert.equal(w.world.getBlock(...pos), 'block.air');
      if (isSolid(id)) assert.ok(!ways.has(`${pos[0]},${pos[2]}`));
    }
    for (const { pos } of props) assert.notEqual(`${Math.floor(pos[0])},${Math.floor(pos[2])}`, `${market[0]},${market[2]}`);
  }
  // Gebautes verdrängt den Schmuck, nicht umgekehrt
  const wall = (x, y, z) => (y === market[1] && x === market[0] + 10 && z === market[2] - 1 ? 'block.plank' : w.world.getBlock(x, y, z));
  assert.equal(decor('summer', { getBlock: wall }).props.length, 1);
  assert.ok(decor('autumn', { getBlock: wall }).cells.every(([pos]) => key(pos) !== key([market[0] + 10, market[1], market[2] - 1])));
  const bare = without(state);
  assert.equal(festDecor({ season: 'winter', after: true, market, getBlock: bare.world.getBlock, isSolid, ways }).lights.length, 0);
});

test('G15 · Am Fest grüßen alle schon beim Ansprechen mit dem Fest, nach dem Gespräch gilt das Gesagte', () => {
  const state = structuredClone(playedWorld('prolog', 'lindhain')), me = Object.keys(state.actors)[0];
  const event = FESTIVALS.find((f) => f.season === 'spring'), day = festDay('spring');
  const say = (hour, s = state) => villageConversation({ ...s, clock: { ...s.clock, tick: tickAt(day, hour) } }, 'rosweth', me).text;
  assert.equal(say(12), event.description);
  assert.notEqual(say(9), event.description);
  assert.notEqual(say(18), event.description);
  const talked = (tick) => ({ ...state, records: { ...state.records, villageTalk: { [me]: { personId: 'rosweth', text: 'Danke.', tick } } } });
  assert.equal(say(12, talked(tickAt(day, 11, 30))), 'Danke.');
  assert.equal(say(12, talked(tickAt(day - 1, 12))), event.description);
  const late = structuredClone(playedWorld('finale', 'abspann'));
  assert.equal(say(12, late), FESTIVALS_AFTER.spring.description, 'den eigenen Satz bringt erst „Reden“');
});

// ---------------------------------------------------------------------------
// G14 · Bauten der Bewohner
// ---------------------------------------------------------------------------
const { VILLAGE_BUILDS, boardAt, boardText, buildCells, landmarks } = await import(mod('glimmer/content/people/builds.js'));
const { createBuildSystem } = await import(mod('glimmer/sim/village.js'));
const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { WORLD } = await import(mod('glimmer/content/catalog.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));
const { picture } = await import(mod('glimmer/scene/picture.js'));
const { personDef } = await import(mod('glimmer/content/people/index.js'));

/** Welt nach dem Abspann, in der an Tag `day` alles erzählt und erledigt wurde. */
function toldWorld({ day = 5, today = 6, choice } = {}) {
  const state = structuredClone(playedWorld('finale', 'abspann')), at = Object.keys(state.actors)[0];
  state.records.villageQuest = Object.fromEntries(PEOPLE.map(({ id }) => [id, { stage: 'completed', day }]));
  state.records.sideStory = Object.fromEntries(PEOPLE.map(({ id }) => [id, { step: 'frei', done: [], reward: { itemId: 'item.honey', count: 1, by: at, day }, ...(id === 'jorin' && choice ? { choice } : {}) }]));
  state.records.calendar = { ...state.records.calendar, main: { ...state.records.calendar?.main, day: today } };
  return state;
}
/** Gastgeberin mit dem Bausystem allein. → { sim, world, anchor, village, run(n) → Deltas } */
function hostOf(state) {
  const w = open(state, { scenes: [] });
  const sim = createSimulation({ world: w.world, state, rules: baseRules, config: WORLD.config, physics: { BODY, moveBody, raycast }, blocks: w.blocks, systems: [createBuildSystem({ anchor: w.anchor })] });
  return { ...w, sim, run: (n = 12) => Array.from({ length: n }, () => sim.step(1 / 20, {}).deltas).flat().map(({ delta }) => delta) };
}
const fixed = VILLAGE_BUILDS.filter((b) => b.id !== 'linden.hof' && !b.when.fund);
const absolute = (w, b) => b.cells.map((c) => [add(w.anchor(b.place, b.anchor), c), c[3]]);

test('G14 · Alle Zellen der Bauten sind in einer frischen Welt frei, keine zwei teilen sich eine', () => {
  const w = open(playedWorld('finale', 'abspann'), { scenes: [] }), seen = new Set();
  for (const b of VILLAGE_BUILDS) {
    const got = buildCells(b, { origin: w.anchor(b.place, b.anchor), getBlock: w.world.getBlock, isSolid });
    assert.equal(got.length, b.cells.length, b.id);
    assert.deepEqual(got.map(({ blockId }) => blockId), b.cells.map((c) => c[3]));
    for (const { pos } of got) { assert.ok(!seen.has(key(pos)), `${b.id} ${pos}`); seen.add(key(pos)); }
  }
  assert.equal(new Set(VILLAGE_BUILDS.map((b) => b.id)).size, VILLAGE_BUILDS.length);
  // nie mehr, als gebracht wurde: Bank 3 Planken (Auftrag 6 …), Wegmarken 2, Bretter 3, Stock 2 Stroh, Tafel 4 von 6 Planken
  const count = (id, block) => VILLAGE_BUILDS.find((b) => b.id === id).cells.filter((c) => c[3] === block).length;
  for (const [id, person, block] of [['bank', 'hedda', 'block.plank'], ['marken', 'jorin', 'block.plank'], ['bretter', 'ole', 'block.plank']]) {
    const { request } = personDef(person).quest;
    assert.ok(request.itemId !== block || count(id, block) <= request.count, id);
  }
});

test('G14 · Der Bau erscheint am nächsten Morgen, einmal, mit Vermerk. Alte Welten holen alles nach', () => {
  const sameDay = hostOf(toldWorld({ day: 6, today: 6 }));
  assert.equal(sameDay.run().length, 0, 'am selben Tag steht noch nichts');
  const none = toldWorld(); none.records.villageQuest = {}; none.records.sideStory = {};
  assert.equal(hostOf(none).run().length, 0);
  const w = hostOf(toldWorld()), deltas = w.run();
  assert.equal(deltas.length, fixed.length, 'je Bau eine Revision');
  for (const b of fixed) for (const [pos, id] of absolute(w, b)) assert.equal(w.world.getBlock(...pos), id, `${b.id} ${pos}`);
  const { villageBuild } = w.sim.readState().records;
  assert.deepEqual(Object.keys(villageBuild).sort(), fixed.map((b) => b.id).sort());
  assert.deepEqual(villageBuild.bank, { day: 6, cells: absolute(w, VILLAGE_BUILDS[0]).map(([pos]) => pos) });
  // Abgebautes kommt nicht wieder
  const later = w.sim.readState();
  later.blockEdits = later.blockEdits.map((e) => (key(e.pos) === key(villageBuild.bank.cells[0]) ? { ...e, blockId: 'block.air' } : e));
  assert.equal(hostOf(later).run().length, 0);
  validateWorld(w.sim.readState(), codec);
  // ohne Tag im Vermerk (ältere Stände) gilt der Auslöser als längst gefallen
  const old = toldWorld(); old.records.villageQuest = { hedda: { stage: 'completed' } }; old.records.sideStory = {};
  assert.deepEqual(hostOf(old).run().flatMap((d) => d.records.filter((r) => r.collection === 'villageBuild').map((r) => r.id)), ['bank']);
});

test('G14 · Eine zugebaute Zelle bleibt, der Rest entsteht. Wer im Weg steht, hält den Bau auf', () => {
  const state = toldWorld(), door = open(state, { scenes: [] }).anchor('lindhain', 'door.hedda');
  const mine = add(door, [-2, 0, -2]);
  state.blockEdits = [...state.blockEdits, { pos: mine, blockId: 'block.glass' }].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  const w = hostOf(state);
  w.run();
  assert.equal(w.world.getBlock(...mine), 'block.glass');
  assert.equal(w.world.getBlock(...add(door, [-1, 0, -2])), 'block.plank');
  assert.equal(w.sim.readState().records.villageBuild.bank.cells.length, 2);
  const waits = toldWorld(), who = Object.keys(waits.actors)[0];
  waits.actors[who].pos = [door[0] - 2 + 0.5, door[1], door[2] - 2 + 0.5];
  const held = hostOf(waits), ids = held.run().flatMap((d) => d.records.map((r) => r.id));
  assert.ok(!ids.includes('bank') && ids.includes('marken'), ids.join());
});

test('G14 · Alle zwölf gehen mit den Bauten dieselben Wege zu Arbeit, Markt und Fest', () => {
  for (const choice of ['dorf', 'hof']) {
    const plain = open(playedWorld('finale', 'abspann'), { scenes: [] }), w = hostOf(toldWorld({ choice }));
    w.run();
    w.village.changed();
    const built = new Set(Object.values(w.sim.readState().records.villageBuild).flatMap(({ cells }) => cells.map(([x, , z]) => `${x},${z}`)));
    const records = w.sim.readState().records;
    for (const day of [2, 3, 12]) for (let hour = 6; hour < 23; hour += 0.25) {
      const tick = tickAt(day, Math.floor(hour), (hour % 1) * 60), old = crowd(plain, tick, records);
      for (const [id, p] of crowd(w, tick, records)) {
        assert.ok(!built.has(`${Math.floor(p.pos[0])},${Math.floor(p.pos[2])}`), `${id} steht im Bau`);
        if (p.activity !== 'walking' && old.get(id).activity !== 'walking') assert.equal(p.activity, old.get(id).activity, `${id} ${day} ${hour}`);
      }
    }
  }
});

test('G14 · Jorins Linden: ohne Wahl am Weg im Dorf, bei „Hof“ an der ersten freien Stelle des Hofwegs', () => {
  const hof = hostOf(toldWorld({ choice: 'hof' }));
  hof.run();
  const end = hof.anchor('weidenhang', 'path.end'), rec = hof.sim.readState().records.villageBuild;
  assert.ok(rec['linden.hof'] && !rec['linden.dorf']);
  assert.equal(hof.world.getBlock(...add(end, [0, 0, -2])), 'block.log');
  assert.equal(hof.world.getBlock(...add(end, [0, 1, 2])), 'block.leaves');
  const full = toldWorld({ choice: 'hof' });
  full.blockEdits = [...full.blockEdits, { pos: add(end, [0, 0, 2]), blockId: 'block.table' }].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  const next = hostOf(full);
  next.run();
  assert.equal(next.world.getBlock(...add(end, [0, 0, 2])), 'block.table');
  assert.equal(next.world.getBlock(...add(end, [-2, 0, -2])), 'block.log', 'zwei Schritte weiter ist Platz für beide');
});

test('G14 · Die Tafel nennt beide Namen, Glocke und Drache stehen im Bild und weichen denen einer Szene', () => {
  assert.equal(boardText(['Ada', 'Bo']), 'Tafel · Für Ada und Bo, die das Licht heimgebracht haben. Lindhain');
  assert.equal(boardText(['Ada', '']), 'Tafel · Für die zwei vom Weidenhang, die das Licht heimgebracht haben. Lindhain');
  const w = hostOf(toldWorld());
  w.run();
  const { records } = w.sim.readState(), look = (more = {}) => landmarks({ records, anchor: w.anchor, getBlock: w.world.getBlock, minute: 720, weather: 'sun', ...more }).map((p) => p.kind);
  assert.ok(records.villageBuild.tafel.cells.every((pos) => boardAt(records, pos)));
  assert.ok(!boardAt(records, records.villageBuild.bank.cells[0]) && !boardAt({}, [0, 0, 0]));
  assert.deepEqual(look(), ['glocke', 'tafel', 'drachen']);
  // Der Renderer nimmt das Licht aus der Zelle 0,6 über dem Fuß (render/actors.js): Läge sie in der Bank, wäre die Tafel schwarz
  assert.ok(records.villageBuild.bank.cells.length === 3, 'die Bank steht davor');
  for (const { kind, pos: [x, y, z] } of landmarks({ records, anchor: w.anchor, getBlock: w.world.getBlock, minute: 720, weather: 'sun' })) assert.equal(w.world.getBlock(...[x, y + 0.6, z].map(Math.floor)), 'block.air', kind);
  for (const more of [{ minute: 60 }, { weather: 'rain' }, { weather: 'snow' }]) assert.deepEqual(look(more), ['glocke', 'tafel'], 'nachts und bei Regen hängt er über dem Bett');
  assert.deepEqual(look({ records: {} }), ['glocke']);
  const hides = (props) => picture({ state: { figures: [], props, lights: [], camera: { eye: [0, 0, 0], target: [0, 0, 1] } }, scene: { alone: true }, actorId: 'a', actors: {}, records: {} }).hides;
  assert.equal(hides([{ kind: 'drachen' }])('drachen', 'dorf.drachen'), true);
  assert.equal(hides([{ kind: 'drachen' }])('glocke', 'dorf.glocke'), false);
  assert.equal(hides([])('drachen', 'dorf.drachen'), false);
});

test('G14 · Die Sätze passen zu dem, was steht', () => {
  assert.equal(personDef('gerda').familiar, 'Mira könnte hier am Fenster sitzen, da sieht man die Glocke. Aber sie bleibt lieber bei ihren Steinen.');
});
