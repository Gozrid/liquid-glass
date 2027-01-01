// 6fin.test.mjs — Glimmertal 6FIN: Himmelsinseln, Ortswechsel und Finale, reine Prüfungen.
//   node --test plan/glimmertal/tests/unit/6fin.test.mjs
// Vertrag: technik.md 15.1 und 15.2. Szene: browser/pages/6fin-fixture.mjs (Musterwelt 0.8 mit Ortsauflage).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { actCalm, openUp, winFight } from '../waechter.mjs';
import {
  anchor, blocks, bySlot, chapter, chapters, heartTarget, HIMMELSINSELN_ORIGIN, place, read, rules, sample, save, scene,
  sceneState, standAt, stations, useAt,
} from '../browser/pages/6fin-fixture.mjs';

const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { ABILITIES, travelCells, travelJumps, validateChapter, withStory, TRAVEL_NEAR } = await import(mod('glimmer/sim/story.js'));
const { WORLD, PLACES, REGIONS } = await import(mod('glimmer/content/catalog.js'));
const { ALTWALD_ORIGIN, default: altwald } = await import(mod('glimmer/content/places/altwald.js'));
const { BALLOON_REPAIR, BASKET, CROWN_LEAVES, STORM_WALL_A, STORM_WALL_B, TRUNK } = await import(mod('glimmer/content/places/himmelsinseln.js'));
const { default: lindhain, LINDHAIN_ORIGIN } = await import(mod('glimmer/content/places/lindhain.js'));
const { terrainHeight } = await import(mod('glimmer/world/terrain.js'));
const physics = await import(mod('glimmer/world/collision.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));

const file = readFileSync(new URL(sample, new URL('../browser/pages/', import.meta.url)), 'utf8');
const id = chapter.id;
const story = (state) => state.records.story[id];
const def = (blockId) => blocks.list[blocks.index[blockId]];
const add = (a, b) => a.map((v, i) => v + b[i]);
const MAX_TERRAIN = 40;

function accept(out) {
  assert.equal(out.result.accepted, true, out.result.reason);
  return out.delta;
}

/** Gastgeberin und Gast mit derselben Folge; jede Revision läuft über applyDelta zum Gast. */
function party(peaceful, options = {}, edit = () => {}) {
  const state = sceneState(file, peaceful, options);
  edit(state);
  const actors = bySlot(state).map((a) => a.id);
  let host = scene(state);
  let peer = scene(state);
  const open = (next) => { host = scene(next); peer = scene(next); };
  const run = {
    actors,
    at(first, second = first) {
      const next = host.sim.readState();
      [first, second].forEach((where, slot) => {
        next.actors[actors[slot]].pos = Array.isArray(where) ? [...where] : standAt(where, slot + 1);
      });
      open(next);
    },
    edit(change) { const next = structuredClone(host.sim.readState()); change(next); open(next); },
    strike: (actorId) => accept(run.send(actors.indexOf(actorId), { weapon: null }, 'story.strike')),
    env: { system: createGuardianSystem({ chapters, anchor }), world: () => host.world, blocks, physics, ids: [...actors].sort(), chapterId: id, mark: stations.waechter, kind: 'zusammen', last: (rec) => rec.encounter?.hits === 4 },
    reload() { open(read(save(host.sim.readState()))); },
    act(slot, kind, payload) {
      const actorId = actors[slot];
      const actionId = (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1;
      const out = host.sim.submitAction({ actorId, actionId, kind, payload });
      if (out.delta) assert.equal(peer.sim.applyDelta(out.delta).applied, true);
      assert.deepEqual(peer.sim.readState(), host.sim.readState(), 'Gast und Gastgeberin gleich');
      return out;
    },
    send(slot, fields, kind = 'story.agree', stepId = story(host.sim.readState()).step) {
      return run.act(slot, kind, { chapterId: id, stepId, ...fields });
    },
    travel(slot, to) { return run.act(slot, 'story.travel', { chapterId: id, to }); },
    state: () => host.sim.readState(),
    world: () => host.world,
    host: () => host,
  };
  return run;
}

/** Ein Akkord (G2): beide Harfen im selben Augenblick. → Delta des zweiten Tons */
function chord(run) {
  accept(run.send(0, { purpose: 'together', station: 'mark' }));
  return accept(run.send(1, { purpose: 'together', station: 'partnerMark' }));
}

/** Spielt das Kapitel bis kurz vor einen Schritt oder bis zum Ende. → party */
function playTo(peaceful, until = 'frei', options = {}) {
  const run = party(peaceful, options);
  const stop = () => story(run.state()).step === until;
  run.at('story-stein');
  accept(run.send(0, { purpose: 'start' }));
  accept(run.send(1, { purpose: 'start' }));
  if (stop()) return run;
  run.at('korb-tal');
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  if (stop()) return run;
  run.at('korb-tal');
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  if (stop()) return run;
  run.at('harfe-nord', 'harfe-sued');
  for (let n = 0; n < 3; n++) chord(run);
  if (stop()) return run;
  run.at('waechter');
  if (peaceful) {
    accept(run.send(0, { purpose: 'riddle', choice: 'zusammenstehen' }));
    accept(run.send(1, { purpose: 'riddle', choice: 'zusammenstehen' }));
    actCalm(run, run.env);
  } else winFight(run, run.env);
  if (stop()) return run;
  run.at('kronenplatz');
  accept(run.act(0, 'thread.hold', { target: heartTarget() }));
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  if (stop()) return run;
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  if (stop()) return run;
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  return run;
}

// ---------------------------------------------------------------------------
// Ort
// ---------------------------------------------------------------------------
const box = (origin, size) => ({ min: origin, max: add(origin, size) });
const overlaps = (a, b) => a.min.every((v, i) => v < b.max[i] && b.min[i] < a.max[i]);
const flat = (a, b) => overlaps({ min: [a.min[0], 0, a.min[2]], max: [a.max[0], 1, a.max[2]] }, { min: [b.min[0], 0, b.min[2]], max: [b.max[0], 1, b.max[2]] });

test('Ort: gültig, kanonisch, in den Weltgrenzen und ohne Überschneidung mit anderen Orten der Standardwelt', () => {
  assert.deepEqual(validatePlace(place, blocks), place, 'kanonisch');
  assert.ok(Object.isFrozen(place) && Object.isFrozen(place.cells[0]) && Object.isFrozen(place.anchors[0].pos));
  const own = box(HIMMELSINSELN_ORIGIN, place.size);
  assert.deepEqual([own.min, own.max], [[22, 12, -60], [70, 64, -16]]);
  assert.ok(own.min.every((v, i) => v >= WORLD.bounds.min[i]) && own.max.every((v, i) => v <= WORLD.bounds.max[i]));
  const others = [
    ...WORLD.places.map(({ placeId, origin }) => ({ id: placeId, b: box(origin, PLACES[placeId].size) })),
    { id: 'altwald', b: box(ALTWALD_ORIGIN, altwald.size) },
    // seit der Integration stehen die Himmelsinseln selbst in REGIONS
    ...REGIONS.filter(({ place: p }) => p.id !== place.id).map(({ origin, place: p }) => ({ id: p.id, b: box(origin, p.size) })),
  ];
  assert.deepEqual(REGIONS.find(({ place: p }) => p.id === place.id)?.origin, HIMMELSINSELN_ORIGIN, 'im Katalog mit eigenem Ursprung');
  for (const other of others) assert.ok(!flat(own, other.b), `${other.id} liegt nicht unter oder über den Himmelsinseln`);
  assert.deepEqual(place.anchors.map((a) => a.id), ['eingang', 'harfe-nord', 'harfe-sued', 'herz', 'korb-inseln', 'korb-tal', 'kronenplatz', 'story-stein', 'waechter']);
});

test('Ort: alle Kapitelanker stehen frei auf festem Boden, die Inseln schweben über jedem möglichen Gelände', () => {
  const { world } = scene(sceneState(file, false));
  for (const [name, [x, y, z]] of Object.entries(stations)) {
    assert.ok(def(world.getBlock(x, y - 1, z)).solid, `${name}: Boden`);
    // Am Herz steht seit G17 der eigene Block: Dort zielt der Faden hin, gestanden wird daneben.
    assert.equal(world.getBlock(x, y, z), name === 'herz' ? 'block.crown_heart' : 'block.air', `${name}: Fußzelle`);
    assert.equal(world.getBlock(x, y + 1, z), 'block.air', `${name}: Kopfzelle`);
  }
  // Der Stamm des Leuchtbaums steht seit P2 im Gelände und zählt nicht mit.
  const heart = place.anchors.find(({ id: name }) => name === 'herz').pos;
  const trunk = new Set(TRUNK.map((cell) => add(heart, cell).join()));
  // Inselzellen (alles ab y 34 außer der Hülle über der Wiese) liegen über dem höchsten möglichen Gelände
  const lowest = Math.min(...place.cells.filter(([x, y, z, p]) => y + 12 >= 34 && place.palette[p] !== 'block.air' && !trunk.has(`${x},${y},${z}`) && !(x + 22 <= 32 && z - 60 >= -29)).map(([, y]) => y + 12));
  assert.ok(lowest > MAX_TERRAIN - 6, `unterste Inselzelle y ${lowest}`);
  for (const seed of [1, 7, 20261207, 1977268839, 0xffffffff]) {
    for (const [x, z, bottom] of [[31, -40, 34], [48, -40, 38], [62, -40, 41], [48, -53, 41], [48, -27, 41], [62, -54, 38]]) {
      assert.ok(terrainHeight({ seed, generator: 1 }, x, z) < bottom, `Gelände unter (${x}, ${z}) bei Startwert ${seed}`);
    }
  }
});

test('Ort: vom Hofplateau zur Ballonwiese begehbar, Korb, Risse, Sturmwände und Kronendach an ihrem Platz', () => {
  const { world } = scene(sceneState(file, false));
  for (let z = -16; z >= -21; z--) {
    assert.ok(def(world.getBlock(23, 19, z)).solid, `Boden 23/19/${z}`);
    for (const y of [20, 21]) assert.equal(world.getBlock(23, y, z), 'block.air', `Kopfraum 23/${y}/${z}`);
  }
  const valley = stations['korb-tal'];
  for (let dz = BASKET.min[2]; dz <= BASKET.max[2]; dz++) for (let dx = BASKET.min[0]; dx <= BASKET.max[0]; dx++) {
    assert.equal(world.getBlock(valley[0] + dx, valley[1] - 1, valley[2] + dz), 'block.basket', 'Korbboden');
  }
  for (const gap of BALLOON_REPAIR.gaps) assert.equal(world.getBlock(...add(valley, gap)), 'block.air', 'Lücke im Korb');
  for (const tear of BALLOON_REPAIR.tears) assert.equal(world.getBlock(...add(valley, tear)), 'block.air', 'Riss in der Hülle');
  for (const cell of STORM_WALL_A) assert.equal(world.getBlock(...add(stations['harfe-nord'], cell)), 'block.storm');
  for (const cell of STORM_WALL_B) assert.equal(world.getBlock(...add(stations.waechter, cell)), 'block.storm');
  assert.ok(CROWN_LEAVES.length > 200 && CROWN_LEAVES.every((cell) => world.getBlock(...add(stations.herz, cell)) === 'block.crown_dim'));
  assert.equal(def('block.storm').breakable, false, 'Sturmwolken lassen sich nicht abbauen');
  assert.ok(ABILITIES.includes('freiform'));
});

// ---------------------------------------------------------------------------
// Ergebnisfeld move
// ---------------------------------------------------------------------------
const nextId = (state, actorId) => (state.lastActions[actorId]?.actionId ?? 0) + 1;

function moveSim(extra = {}) {
  const state = sceneState(file, false);
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const sim = createSimulation({
    world, state, physics, config: WORLD.config,
    rules: { ...baseRules, ...extra },
  });
  return { sim, world, ids: bySlot(state).map((a) => a.id) };
}

test('move: setzt Figuren in einer Revision um, nimmt die Geschwindigkeit, der Gast übernimmt dasselbe Delta', () => {
  const goal = [27.5, 20, -24.5];
  const host = moveSim({ hop: (ctx, { actorId }) => ({ move: { [actorId]: goal }, records: [{ collection: 'note', id: 'x', value: { at: 1 } }] }) });
  const peer = moveSim();
  // in Bewegung bringen: Sprung nach vorn, die Figur steigt noch
  const before = host.sim.readState();
  host.sim.step(0.05, {});
  const rising = host.sim.step(0.05, { [host.ids[0]]: { forward: 1, jump: true, yaw: 0, pitch: 0 } });
  assert.ok(rising.actors[host.ids[0]].pos[1] > 20, 'springt');
  const out = host.sim.submitAction({ actorId: host.ids[0], actionId: nextId(before, host.ids[0]), kind: 'hop', payload: {} });
  assert.equal(out.result.accepted, true);
  assert.equal(out.delta.rev, before.rev + 1);
  const actorRecords = out.delta.records.filter((r) => r.collection === 'actors');
  assert.deepEqual(actorRecords.find((r) => r.id === host.ids[0]).value.pos, goal);
  assert.deepEqual(out.delta.records.map((r) => r.collection), ['clock', 'actors', 'note', 'lastActions']);
  assert.equal(peer.sim.applyDelta(out.delta).applied, true);
  assert.deepEqual(peer.sim.readState(), host.sim.readState());
  // ohne Eingabe bleibt die Figur im Korb stehen (keine alte Geschwindigkeit)
  const step = host.sim.step(0.05, {});
  assert.deepEqual(step.actors[host.ids[0]].pos, goal);
});

test('move: unbekannte Figur, Ziel außerhalb der Welt oder in festem Material verwirft die Regel als Ganzes', () => {
  const valley = stations['korb-tal'];
  const wall = add(valley, [-2, 0, -2]).map((v, i) => (i === 1 ? v : v + 0.5));
  const cases = {
    stranger: () => ({ move: { nobody: [0.5, 20, 0.5] } }),
    outside: (ctx, { actorId }) => ({ move: { [actorId]: [95.9, 20, 0.5] } }),
    sky: (ctx, { actorId }) => ({ move: { [actorId]: [0.5, 63, 0.5] } }),
    solid: (ctx, { actorId }) => ({ move: { [actorId]: wall } }),
    shape: (ctx, { actorId }) => ({ move: { [actorId]: [1, 2] } }),
    placed: (ctx, { actorId }) => ({ blocks: [{ pos: [0, 21, 0], blockId: 'block.stone' }], move: { [actorId]: [0.5, 20, 0.5] } }),
  };
  const { sim, ids } = moveSim(cases);
  const before = sim.readState();
  let actionId = nextId(before, ids[0]);
  for (const kind of Object.keys(cases)) {
    assert.throws(() => sim.submitAction({ actorId: ids[0], actionId: actionId++, kind, payload: {} }), Error, kind);
    assert.deepEqual(sim.readState(), before, `${kind}: nichts geändert`);
  }
  // Systeme dürfen keine Figuren versetzen
  const state = sceneState(file, false);
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const errors = [];
  const original = console.error;
  console.error = (...args) => errors.push(args.join(' '));
  try {
    const sys = createSimulation({ world, state, physics, config: WORLD.config, systems: [{ id: 'wind', run: () => ({ move: { [ids[0]]: [0.5, 20, 0.5] } }) }] });
    assert.deepEqual(sys.step(0.05, {}).deltas, []);
  } finally {
    console.error = original;
  }
  assert.equal(errors.length, 1);
});

// ---------------------------------------------------------------------------
// Kapitel
// ---------------------------------------------------------------------------
test('Kapitel: gültig, Schritte nach Vertrag, Fahrtenden und Reparaturbedarf', () => {
  assert.equal(validateChapter(chapter, { blocks, validatePlace, places: [{ origin: HIMMELSINSELN_ORIGIN, place }, { origin: LINDHAIN_ORIGIN, place: lindhain }] }), chapter);
  assert.deepEqual(chapter.steps.map((s) => s.id), ['auftakt', 'start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann', 'frei']);
  assert.equal(chapter.requires, 'daemmermoor');
  assert.equal(chapter.name, 'Über den Wolken');
  const ballon = chapter.steps.find((s) => s.id === 'ballon');
  assert.deepEqual(ballon.when, { op: 'hasItem', itemId: 'item.cloth', min: 2, who: 'team' });
  assert.deepEqual(ballon.then.map((e) => e.op), ['spend', 'swap', 'bridge']);
  assert.deepEqual(chapter.steps.find((s) => s.id === 'gabe').then, [{ op: 'grant', abilityId: 'freiform' }]);
  const krone = chapter.steps.find((s) => s.id === 'krone');
  assert.equal(krone.agree, 'encounter');
  // Fehler werden benannt
  const broken = (patch) => () => validateChapter({ ...chapter, ...patch }, { blocks, places: [{ origin: HIMMELSINSELN_ORIGIN, place }, { origin: LINDHAIN_ORIGIN, place: lindhain }] });
  assert.throws(broken({ travel: { ...chapter.travel, after: 'nirgends' } }), { reason: 'unknown_step' });
  assert.throws(broken({ travel: { ...chapter.travel, ends: { tal: chapter.travel.ends.tal } } }), { reason: 'bad_effect' });
  const steps = (i, step) => chapter.steps.map((s, n) => (n === i ? { ...s, ...step } : s));
  assert.throws(broken({ steps: steps(3, { then: [{ op: 'travel', mark: { placeId: 'himmelsinseln', anchorId: 'mond' } }] }) }), { reason: 'unknown_anchor' });
  assert.throws(broken({ steps: steps(2, { then: [{ op: 'spend', itemId: 'item.cloth', count: 0 }] }) }), { reason: 'bad_effect' });
  assert.throws(broken({ steps: steps(2, { then: [{ op: 'swap', blockId: 'block.air', to: 'block.air', offsets: [[0, 0, 0]] }] }) }), { reason: 'bad_effect' });
  assert.throws(broken({ steps: steps(3, { when: { op: 'bothAtMark', radius: 9 } }) }), { reason: 'bad_cond' });
});

test('Ballon: ohne Stoff gesperrt, zu wenig Planken verworfen, Reparatur verbraucht Stoff und Planken und schließt Risse', () => {
  const none = party(false, { cloth: false });
  none.at('story-stein');
  accept(none.send(0, { purpose: 'start' }));
  accept(none.send(1, { purpose: 'start' }));
  none.at('korb-tal');
  assert.equal(none.send(0, { purpose: 'step' }).result.reason, 'locked');

  const poor = party(false, {}, (state) => { state.records.inventory[bySlot(state)[1].id].items['block.plank'] = 2; });
  poor.at('story-stein');
  accept(poor.send(0, { purpose: 'start' }));
  accept(poor.send(1, { purpose: 'start' }));
  poor.at('korb-tal');
  accept(poor.send(0, { purpose: 'step' }));
  assert.equal(poor.send(1, { purpose: 'step' }).result.reason, 'no_material');
  assert.equal(story(poor.state()).step, 'ballon');

  const run = playTo(false, 'ballon');
  const [a, b] = run.actors;
  const planks = (state, who) => state.records.inventory[who].items['block.plank'];
  const before = run.state();
  run.at('korb-tal');
  accept(run.send(0, { purpose: 'step' }));
  const delta = accept(run.send(1, { purpose: 'step' }));
  const after = run.state();
  assert.equal(story(after).step, 'aufstieg');
  assert.equal(after.records.inventory[a].items['item.cloth'], undefined, 'Stoff verbraucht');
  assert.equal(planks(after, a), planks(before, a) - 3);
  assert.equal(planks(after, b), planks(before, b) - 3);
  assert.equal(delta.records.filter((r) => r.collection === 'inventory').length, 2, 'ein Bestand je Figur');
  const valley = stations['korb-tal'];
  for (const gap of BALLOON_REPAIR.gaps) assert.equal(run.world().getBlock(...add(valley, gap)), 'block.plank');
  for (const tear of BALLOON_REPAIR.tears) assert.equal(run.world().getBlock(...add(valley, tear)), 'block.envelope');
  assert.equal(delta.blocks.length, BALLOON_REPAIR.gaps.length + BALLOON_REPAIR.tears.length);
});

test('Aufstieg: nur beide im Korb, eine Revision versetzt beide auf freie Standzellen im Landekorb', () => {
  const run = playTo(false, 'aufstieg');
  const valley = stations['korb-tal'];
  run.at('korb-tal', add(valley, [0, 0, 4]).map((v, i) => (i === 1 ? v : v + 0.5)));
  assert.equal(run.send(0, { purpose: 'step' }).result.reason, 'locked', 'die zweite steht außerhalb des Korbs');
  assert.equal(run.travel(0, 'himmelsinseln').result.reason, 'locked', 'die Fahrt öffnet erst der Aufstieg');
  run.at('korb-tal');
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(0, { purpose: 'step' }));
  assert.equal(story(run.state()).step, 'aufstieg', 'doppelte Zustimmung derselben Figur');
  run.reload();
  const delta = accept(run.send(1, { purpose: 'step' }));
  assert.equal(story(run.state()).step, 'inseln');
  const goal = travelCells((pos) => run.world().getBlock(...pos), blocks, stations['korb-inseln'], 2);
  const moved = Object.fromEntries(delta.records.filter((r) => r.collection === 'actors').map((r) => [r.id, r.value.pos]));
  assert.deepEqual(moved, Object.fromEntries([...run.actors].sort().map((who, i) => [who, [goal[i][0] + 0.5, goal[i][1], goal[i][2] + 0.5]])));
  assert.deepEqual(goal[0], stations['korb-inseln'], 'die kleinere ID steht in der Mitte');
  assert.equal(delta.rev, run.state().rev);
  assert.deepEqual(travelJumps(delta, Object.fromEntries(run.actors.map((who) => [who, { pos: standAt('korb-tal', 1) }]))), [...run.actors].sort());
});

test('Fahrt: hin und zurück, verlangt Korb und beide (W7), bleibt nach dem Finale offen', () => {
  const run = playTo(true, 'inseln');
  const island = stations['korb-inseln'];
  // die andere Figur ist zu weit weg
  run.at('korb-inseln', add(island, [TRAVEL_NEAR + 2, 0, 0]).map((v, i) => (i === 1 ? v : v + 0.5)));
  assert.equal(run.travel(0, 'tal').result.reason, 'partner_away');
  run.at('korb-inseln');
  assert.equal(run.travel(0, 'himmelsinseln').result.reason, 'out_of_reach', 'vom Landekorb geht es nur ins Tal');
  assert.equal(run.act(0, 'story.travel', { chapterId: id, to: 'mond' }).result.reason, 'invalid');
  assert.equal(run.act(0, 'story.travel', { chapterId: 'daemmermoor', to: 'tal' }).result.reason, 'invalid');
  // W7: Der erste Druck fragt nur, der zweite der anderen fährt beide
  accept(run.travel(1, 'tal'));
  assert.ok(bySlot(run.state()).every((a) => a.pos[1] === island[1]), 'die Frage allein bewegt niemanden');
  accept(run.travel(0, 'tal'));
  const down = bySlot(run.state()).map((a) => a.pos);
  assert.ok(down.every((pos) => Math.abs(pos[0] - stations['korb-tal'][0] - 0.5) <= 1 && pos[1] === 20), JSON.stringify(down));
  accept(run.travel(0, 'himmelsinseln'));
  accept(run.travel(1, 'himmelsinseln'));
  assert.ok(bySlot(run.state()).every((a) => a.pos[1] === island[1]));
  assert.equal(story(run.state()).step, 'inseln', 'Fahrten ändern den Kapitelstand nicht');

  const done = playTo(false);
  assert.equal(story(done.state()).step, 'frei');
  done.at('kronenplatz');
  assert.equal(done.travel(0, 'tal').result.reason, 'out_of_reach', 'nur am Korb');
  done.at('korb-inseln');
  accept(done.travel(0, 'tal'));
  accept(done.travel(1, 'tal'));
  accept(done.travel(1, 'himmelsinseln'));
  done.reload();
  accept(done.travel(0, 'himmelsinseln'));
  accept(done.travel(0, 'tal'));
  accept(done.travel(1, 'tal'));
  assert.ok(bySlot(done.state()).every((a) => a.pos[1] === 20));
});

test('Inseln und Krone: Harfen öffnen Sturmwand A, Wächter öffnet Sturmwand B, Faden lässt die Krone leuchten', () => {
  const run = playTo(false, 'inseln');
  run.at('harfe-nord', 'harfe-nord');
  accept(run.send(0, { purpose: 'together', station: 'mark' }));
  accept(run.send(1, { purpose: 'together', station: 'mark' }));
  assert.equal(story(run.state()).puzzle.n, 0, 'zwei Töne auf derselben Harfe sind kein Akkord');
  assert.equal(run.send(1, { purpose: 'together', station: 'partnerMark' }).result.reason, 'out_of_reach');
  run.at('harfe-nord', 'harfe-sued');
  run.reload();
  // Jeder Akkord löst eine Reihe der Sturmwand, von oben nach unten; der angefangene Ton überlebt das Neuladen
  const rows = [accept(run.send(1, { purpose: 'together', station: 'partnerMark' })), chord(run), chord(run)].map((delta) => delta.blocks);
  assert.ok(rows[0][0].pos[1] > rows[1][0].pos[1] && rows[1][0].pos[1] > rows[2][0].pos[1]);
  assert.equal(rows.flat().length, STORM_WALL_A.length);
  assert.ok(STORM_WALL_A.every((cell) => run.world().getBlock(...add(stations['harfe-nord'], cell)) === 'block.air'));

  run.at('waechter');
  const target = openUp(run, run.env);
  assert.equal(run.send(run.actors.indexOf(target), { weapon: null }, 'story.strike').result.reason, 'not_ready');
  winFight(run, run.env, { rounds: 4 });
  run.reload();
  let won;
  winFight({ ...run, strike: (who) => { won = run.strike(who); } }, run.env);
  assert.equal(story(run.state()).step, 'vereint');
  assert.equal(won.blocks.length, STORM_WALL_B.length);

  run.at('kronenplatz');
  assert.equal(run.send(0, { purpose: 'step' }).result.reason, 'locked', 'ohne Faden');
  accept(run.act(1, 'thread.hold', { target: heartTarget() }));
  accept(run.send(0, { purpose: 'step' }));
  run.at([stations.herz[0] + 1.5, stations.herz[1] - 2, stations.herz[2] + 1.5]);
  assert.equal(run.act(1, 'block.remove', { pos: stations.herz }).result.reason, 'not_breakable', 'das Herz lässt sich nicht abbauen');
  run.at('kronenplatz');
  const lit = accept(run.send(1, { purpose: 'step' }));
  assert.equal(lit.blocks.length, CROWN_LEAVES.length);
  assert.ok(CROWN_LEAVES.every((cell) => run.world().getBlock(...add(stations.herz, cell)) === 'block.crown_glow'));
  assert.equal(story(run.state()).step, 'gabe');
});

function finish(peaceful) {
  const run = playTo(peaceful, 'krone');
  run.at('waechter');
  if (peaceful) {
    accept(run.send(0, { purpose: 'riddle', choice: 'vorauseilen' }));
    accept(run.send(1, { purpose: 'riddle', choice: 'zusammenstehen' }));
    assert.equal(story(run.state()).step, 'krone', 'abweichende Wahlen');
    run.reload();
    accept(run.send(0, { purpose: 'riddle', choice: 'zusammenstehen' }));
    assert.equal(story(run.state()).step, 'krone', 'erst die Handlung löst ihn');
    actCalm(run, run.env);
  } else {
    winFight(run, run.env, { rounds: 3 });
    run.reload();
    winFight(run, run.env);
  }
  assert.equal(story(run.state()).step, 'vereint');
  run.at('kronenplatz');
  accept(run.act(0, 'thread.hold', { target: heartTarget() }));
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(1, { purpose: 'step' }));
  accept(run.send(0, { purpose: 'step' }));
  accept(run.send(0, { purpose: 'step' }));
  assert.equal(run.state().records.ability.freiform, undefined, 'erst beide');
  run.reload();
  const granted = accept(run.send(1, { purpose: 'step' }));
  assert.equal(granted.records.filter((r) => r.collection === 'ability').length, 1);
  assert.equal(run.send(1, { purpose: 'step' }, 'story.agree', 'gabe').result.reason, 'locked', 'kein zweiter Abschluss');
  assert.equal(story(run.state()).step, 'abspann');
  accept(run.send(1, { purpose: 'step' }));
  run.reload();
  accept(run.send(0, { purpose: 'step' }));
  assert.equal(run.send(0, { purpose: 'step' }, 'story.agree', 'abspann').result.reason, 'locked');
  const state = run.state();
  return { story: story(state), ability: state.records.ability.freiform };
}

test('Finale: reguläre und friedliche Begegnung ergeben denselben Abschluss mit genau einer Gabe', () => {
  const regular = finish(false);
  assert.deepEqual(finish(true), regular);
  assert.deepEqual(regular, {
    story: { step: 'frei', done: ['start', 'ballon', 'aufstieg', 'inseln', 'krone', 'vereint', 'gabe', 'abspann'] },
    ability: { from: id },
  });
});

test('Neu laden mit vertauschten Rollen: Kapitelstand und Aufenthaltsort beider Figuren bleiben', () => {
  const run = playTo(true, 'krone');
  const before = run.state();
  const file2 = save(before);
  // Die bisherige Gastgeberin wird Gast: beide Geräte laden dieselbe Datei, die andere Seite rechnet die Regeln.
  const host = scene(read(file2));
  const guest = scene(read(file2));
  assert.deepEqual(host.sim.readState(), before);
  const [a, b] = bySlot(before).map((x) => x.id);
  const out = host.sim.submitAction({ actorId: b, actionId: (before.lastActions[b]?.actionId ?? 0) + 1, kind: 'story.travel', payload: { chapterId: id, to: 'tal' } });
  assert.equal(out.result.reason, 'out_of_reach', 'am Wächter ist kein Korb');
  assert.equal(guest.sim.applyDelta(out.delta).applied, true);
  assert.deepEqual(guest.sim.readState(), host.sim.readState());
  assert.deepEqual(story(host.sim.readState()), story(before));
  for (const who of [a, b]) assert.deepEqual(host.sim.readState().actors[who].pos, before.actors[who].pos);
});

test('Benutzen am Korb: Hilfe für die Partie nennt Aufstieg, Fahrt oder nichts', () => {
  const valley = stations['korb-tal'];
  const rim = add(valley, [2, 0, 1]);
  const fresh = sceneState(file, false);
  assert.equal(useAt([0, 20, 0], fresh.records), null);
  assert.deepEqual(useAt(rim, fresh.records), { none: true, verb: '', what: 'Ballonkorb' });
  const locked = sceneState(file, false, { unlocked: false });
  assert.deepEqual(useAt(rim, locked.records), { none: true, verb: '', what: 'Ballonkorb' });
  const climbing = playTo(false, 'aufstieg').state();
  assert.deepEqual(useAt(add(valley, [0, -1, 0]), climbing.records), {
    kind: 'story.agree', payload: { chapterId: id, stepId: 'aufstieg', purpose: 'step' }, verb: 'Aufsteigen', what: 'Himmelsinseln',
  });
  assert.deepEqual(useAt(add(stations['korb-inseln'], [-2, 0, 0]), climbing.records), { none: true, verb: '', what: 'Ballonkorb' });
  const open = playTo(false, 'inseln').state();
  assert.deepEqual(useAt(add(stations['korb-inseln'], [-2, 0, 0]), open.records), { kind: 'story.travel', payload: { chapterId: id, to: 'tal' }, verb: 'Fahren', what: 'Ballonwiese am Hof' });
  assert.deepEqual(useAt(rim, open.records).payload, { chapterId: id, to: 'himmelsinseln' });
  assert.equal(useAt(add(valley, [3, 0, 0]), open.records), null, 'neben dem Korb');
  assert.deepEqual(travelJumps({ records: [{ collection: 'actors', id: 'a', value: { pos: [1, 2, 3] } }, { collection: 'look', id: 'a', value: {} }] }, { a: { pos: [1, 2, 3.5] } }), []);
});

test('Kapitelfolge: withStory ohne Fahrtenden lehnt story.travel ab, die Partie kennt die Regel', () => {
  assert.equal(typeof rules['story.travel'], 'function');
  const plain = withStory(baseRules, [chapters[0]], { anchor });
  const run = party(false);
  const ctx = { world: run.world(), blocks, state: run.state(), actor: run.state().actors[run.actors[0]], config: WORLD.config, physics };
  assert.deepEqual(plain['story.travel'](ctx, { actorId: run.actors[0], payload: { chapterId: id, to: 'tal' } }), { reject: 'invalid' });
});
