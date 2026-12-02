// 0E · Welt, Hof und Spielregeln zusammen — reine Prüfungen der Integration in Node:
//   node --test plan/glimmertal/tests/unit/0e-welt.test.mjs
// Echte Module ohne Ersatz: content/blocks.js, content/catalog.js, world/* (0B-W), sim/* (0B-S), place-format.js und
// Hof Weidenhang (0C-B), state.js (I). Deckt die offenen Punkte aus den Übergaben von W, S und B.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { actionsScript, checkpointFor, edgePlace, testBlocks } from '../fixtures/index.mjs';

const { createBlocks, BLOCKS } = await import(mod('glimmer/content/blocks.js'));
const C = await import(mod('glimmer/content/catalog.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { raycast, moveBody, BODY } = await import(mod('glimmer/world/collision.js'));
const { createSimulation } = await import(mod('glimmer/sim/actions.js'));
const M = await import(mod('glimmer/sim/movement.js'));
const F = await import(mod('glimmer/place-format.js'));
const { default: weidenhang, WEIDENHANG_ORIGIN } = await import(mod('glimmer/content/places/weidenhang.js'));
const { newWorld, hashState, assertCheckpoint, applyDelta } = await import(mod('glimmer/state.js'));
const { buildMesh, materialsFrom } = await import(mod('glimmer/render/mesh.js'));
const { chunksIn } = await import(mod('glimmer/world/coords.js'));

const physics = { moveBody, BODY };
const wire = (v) => JSON.parse(JSON.stringify(v));
const metaOf = (cp) => ({ seed: cp.seed, generator: cp.generator, bounds: cp.bounds });
const worldOf = (cp, blocks) => createWorld({ meta: metaOf(cp), places: cp.places, blocks, edits: cp.blockEdits });

function hofWorld(seed = 20261202) {
  const blocks = C.blockTable();
  const cp = newWorld({ seed, generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), startItems: C.WORLD.startItems });
  return { blocks, cp, world: worldOf(cp, blocks) };
}

test('Blocktabelle: ausgelieferte Palette beginnt wie die Testpalette', () => {
  const real = createBlocks();
  const fix = testBlocks();
  assert.deepEqual(real.list.slice(0, fix.list.length).map((b) => b.id), fix.list.map((b) => b.id));
  for (const def of fix.list) assert.deepEqual(real.list[real.index[def.id]], def, def.id);
  assert.equal(BLOCKS[0].id, 'block.air');
  assert.deepEqual(C.blockTable(), real);
  for (const id of C.HOTBAR) assert.ok(id in real.index, id);
  for (const id of Object.keys(C.WORLD.startItems)) assert.ok(id in real.index, id);
});

test('Hof Weidenhang besteht die Ortsprüfung mit der ausgelieferten Blocktabelle', () => {
  const blocks = C.blockTable();
  const clean = F.validatePlace(weidenhang, blocks);
  assert.deepEqual(F.validatePlace(clean, blocks), clean);
  assert.deepEqual(C.WORLD.places[0], { placeId: 'weidenhang', origin: WEIDENHANG_ORIGIN }, 'der Hof ist der erste Ort der Welt');
  assert.deepEqual(C.worldPlaces()[0].place, wire(weidenhang));
});

test('Welt mit Hof: Stichproben aus der Übergabe von B und Anker in Weltkoordinaten', () => {
  const { world } = hofWorld();
  assert.equal(world.getBlock(-2, 19, -5), 'block.stone', 'Wegstück');
  assert.equal(world.getBlock(-2, 20, -6), 'block.air', 'Türöffnung');
  assert.equal(world.getBlock(-3, 19, -3), 'block.grass', 'Wiese am Startplatz');
  assert.equal(world.getBlock(-6, 20, -12), 'block.stone', 'Hausecke');
  const want = F.placeAnchors(weidenhang, WEIDENHANG_ORIGIN);
  const got = world.anchors().filter((a) => a.placeId === 'weidenhang');     // der Probestollen bringt eigene Anker mit (unit/1i-basis)
  assert.equal(got.length, want.length);
  for (const a of want) {
    const hit = got.find((g) => g.id === a.id);
    assert.ok(hit, a.id);
    assert.equal(hit.placeId, 'weidenhang');
    assert.equal(hit.kind, a.kind);
    assert.deepEqual(hit.pos, a.pos, a.id);
  }
  // jede Zelle des Bauplans steht so in der Welt, auch die ausdrückliche Luft
  for (const cell of F.placeCells(weidenhang, WEIDENHANG_ORIGIN)) assert.equal(world.getBlock(...cell.pos), cell.blockId, cell.pos.join());
});

test('Neue Welt: beide Figuren stehen frei auf festem Grund an spawn.1 und spawn.2', () => {
  const { world, cp } = hofWorld();
  assertCheckpoint(cp);
  const actors = Object.values(cp.actors).sort((a, b) => a.slot - b.slot);
  assert.deepEqual(actors.map((a) => a.pos), [[-2.5, 20, -2.5], [-0.5, 20, -2.5]]);
  for (const a of actors) {
    const [x, y, z] = a.pos.map(Math.floor);
    assert.ok(world.blocks.list[world.getIndex(x, y - 1, z)].solid, 'Boden fest');
    assert.equal(world.getBlock(x, y, z), 'block.air');
    assert.equal(world.getBlock(x, y + 1, z), 'block.air');
    const still = moveBody(world, { pos: a.pos, onGround: false }, [0, -1.4, 0], 0.05);
    assert.deepEqual(still.pos, a.pos, 'steht exakt');
    assert.equal(still.onGround, true);
    assert.equal(still.vel[1], 0);
  }
});

test('Aktionsfolge actions-v1 mit echter Welt und echter Kollision, Gast folgt über Deltas', async () => {
  const script = actionsScript();
  const blocks = createBlocks();
  const start = checkpointFor(script);
  const host = createSimulation({ world: worldOf(start, blocks), state: start, config: script.config, physics, blocks });
  const guestState = wire(start);
  const guestWorld = worldOf(guestState, blocks);
  const guest = createSimulation({ world: guestWorld, state: guestState, config: script.config, physics, blocks });
  let folded = wire(start);                       // derselbe Verlauf ohne Welt und Regeln: state.applyDelta
  for (const step of script.steps) {
    const out = host.submitAction(wire(step.action));
    const e = step.expect;
    assert.equal(out.result.accepted, e.accepted, step.name);
    assert.equal(out.result.reason, e.reason, step.name);
    assert.equal(out.result.rev, e.rev, step.name);
    assert.equal(!!out.delta, e.delta, step.name);
    assert.equal(host.readState().rev, e.worldRev, step.name);
    if (out.delta) {
      assert.deepEqual(out.delta.blocks, e.blocks, step.name);
      const got = guest.applyDelta(wire(out.delta));
      assert.equal(got.applied, true, step.name);
      const before = JSON.stringify(folded);
      const after = applyDelta(folded, wire(out.delta));
      assert.equal(JSON.stringify(folded), before, 'applyDelta ändert den übergebenen Stand nicht');
      folded = after;
      assert.equal(await hashState(folded), await hashState(host.readState()), `${step.name}: applyDelta ergibt denselben Fingerabdruck`);
      assert.deepEqual(got.chunks, out.chunks, `${step.name}: dieselben Teilstücke`);
      if (e.blocks.length) assert.ok(out.chunks.length >= 1, 'geänderte Teilstücke gemeldet');
    }
  }
  const h = host.readState();
  const g = guest.readState();
  assert.equal(h.rev, script.final.rev);
  assert.deepEqual(h.records.inventory, script.final.inventory);
  assert.deepEqual(h.lastActions, script.final.lastActions);
  assert.deepEqual(h.blockEdits, script.final.blocks, 'Rückkehr zu Luft bleibt als Änderung stehen');
  assert.deepEqual(g, h);
  assert.equal(await hashState(g), await hashState(h));
  assert.deepEqual(folded, h, 'applyDelta über alle Deltas ergibt den Stand der Simulation');
  assert.throws(() => applyDelta(folded, { worldId: h.worldId, prevRev: h.rev + 1, rev: h.rev + 2, cause: 'x', blocks: [], records: [] }), /passt nicht/);
  assert.throws(() => applyDelta(folded, { worldId: 'w-fremd', prevRev: h.rev, rev: h.rev + 1, cause: 'x', blocks: [], records: [] }), /anderen Welt/);
  // auch ein Zwischenstand aus flush() (Uhr und Figuren) lässt sich so nachspielen
  host.step(0.05, {});
  const flushed = host.flush();
  if (flushed) assert.equal(await hashState(applyDelta(folded, wire(flushed))), await hashState(host.readState()), 'flush über applyDelta');
  // ein Gerät, das mit diesem Stand neu beginnt, sieht dieselbe Welt
  const again = worldOf(wire(h), blocks);
  for (const [x, y, z] of [[15, 0, 0], [16, 0, 0], [16, 1, 0], [17, 0, 0]]) assert.equal(again.getBlock(x, y, z), guestWorld.getBlock(x, y, z));
  assert.deepEqual(again.edits(), h.blockEdits);
});

test('Bewegung mit echter Kollision: fallen, stehen, Wand, Stufe, kein Durchtunneln', () => {
  const { world, cp } = hofWorld();
  const id = Object.keys(cp.actors).sort((a, b) => cp.actors[a].slot - cp.actors[b].slot)[0];
  const stepN = (actor, motion, input, n, dt = 0.05) => {
    let s = { actor, motion };
    for (let i = 0; i < n; i++) s = M.stepActor(world, physics, s.actor, s.motion, input, dt);
    return s;
  };
  // aus 12 Blöcken Höhe fallen: landet exakt auf dem Hofboden, auch bei Höchstgeschwindigkeit
  let s = stepN({ ...cp.actors[id], pos: [-2.5, 32, -2.5] }, { vel: [0, 0, 0], onGround: false }, null, 60);
  assert.deepEqual(s.actor.pos, [-2.5, 20, -2.5]);
  assert.equal(s.motion.onGround, true);
  assert.deepEqual(s.motion.vel.map((v) => v + 0), [0, 0, 0]);   // −0 ist hier 0: die Geschwindigkeit ist flüchtig
  s = stepN({ ...cp.actors[id], pos: [-2.5, 60, -2.5] }, { vel: [0, -M.MAX_FALL, 0], onGround: false }, null, 40, M.MAX_DT);
  assert.deepEqual(s.actor.pos, [-2.5, 20, -2.5], 'kein Durchtunneln bei 4 Blöcken je Schritt');
  // ohne Eingabe bleibt die Figur genau stehen
  const rest = stepN(s.actor, s.motion, null, 200);
  assert.deepEqual(rest.actor.pos, s.actor.pos);
  assert.equal(rest.motion.onGround, true);
  // geradeaus (yaw 0 = −Z) gegen die Hauswand: bleibt mit Körperbreite Abstand stehen, Seitenanteil 0
  const start = { ...cp.actors[id], pos: [-5.5, 20, -8.5], yaw: 0, pitch: 0 };
  assert.equal(world.getBlock(-6, 20, -12), 'block.stone');
  const wall = stepN(start, { vel: [0, 0, 0], onGround: true }, { right: 0, forward: 1, jump: false, yaw: 0, pitch: 0 }, 80);
  assert.ok(wall.actor.pos[2] < -8.5, 'ist gelaufen');
  const cz = Math.floor(wall.actor.pos[2] - BODY.radius - 0.01);
  assert.ok(world.blocks.list[world.getIndex(-6, 20, cz)].solid || world.blocks.list[world.getIndex(-6, 21, cz)].solid, `steht vor fester Zelle z=${cz}`);
  assert.equal(wall.motion.vel[2], 0);
  assert.ok(Math.abs(wall.actor.pos[2] - BODY.radius - Math.round(wall.actor.pos[2] - BODY.radius)) < 1e-9, 'liegt an der Fläche an');
  // Weltrand ist fest: nach Westen laufen endet an der Grenze
  const edge = stepN({ ...cp.actors[id], pos: [-94.5, 45, 0.5], yaw: Math.PI / 2 }, { vel: [0, 0, 0], onGround: false },
    { right: 0, forward: 1, jump: false, yaw: Math.PI / 2, pitch: 0 }, 120);
  assert.ok(Math.abs(edge.actor.pos[0] - (-96 + BODY.radius)) < 1e-9, `x = ${edge.actor.pos[0]}`);
  assert.ok(edge.actor.pos[1] >= 0);
});

test('Sprung auf eine Stufe und Blickstrahl auf den gesetzten Block', () => {
  const { world, cp, blocks } = hofWorld();
  const sim = createSimulation({ world, state: cp, config: C.WORLD.config, physics, blocks });
  const [a] = Object.keys(cp.actors).sort((x, y) => cp.actors[x].slot - cp.actors[y].slot);
  // Blick von spawn.1 schräg nach unten: trifft den Hofboden, die Nachbarzelle ist frei
  const eye = M.eyeOf(cp.actors[a].pos, BODY);
  const ray = raycast(world, eye, M.lookDir(0, -0.6), C.WORLD.config.reach + 1);
  assert.ok(ray, 'Treffer');
  assert.equal(ray.hit[1], 19);
  assert.deepEqual(ray.adjacent, [ray.hit[0], 20, ray.hit[2]]);
  assert.deepEqual(ray.normal, [0, 1, 0]);
  const set = sim.submitAction({ actorId: a, actionId: 1, kind: 'block.set', payload: { pos: ray.adjacent, blockId: 'block.plank' } });
  assert.equal(set.result.accepted, true, set.result.reason);
  assert.equal(world.getBlock(...ray.adjacent), 'block.plank');
  assert.ok(set.chunks.length >= 1);
  const ray2 = raycast(world, eye, M.lookDir(0, -0.6), C.WORLD.config.reach + 1);
  assert.deepEqual(ray2.hit, ray.adjacent, 'der neue Block ist jetzt das Ziel');
  // auf die Planke springen: 20 Schritte/s, vorwärts und Sprung
  let out = null;
  const input = { [a]: { right: 0, forward: 1, jump: true, yaw: 0, pitch: 0 } };
  for (let i = 0; i < 40; i++) out = sim.step(1 / 20, input);
  const top = ray.adjacent[1] + 1;
  const me = out.actors[a];
  assert.ok(me.pos[1] >= top - 1e-9 || me.pos[2] < ray.adjacent[2], `über oder hinter der Stufe: ${me.pos}`);
  // ein Zwischenstand nach flush enthält Figur, Uhr und Block
  const delta = sim.flush();
  assert.ok(delta && delta.cause === 'sim.flush');
  const state = sim.readState();
  assert.equal(state.clock.tick, 40);
  assert.deepEqual(state.actors[a].pos, me.pos);
  assert.deepEqual(state.blockEdits, [{ pos: ray.adjacent, blockId: 'block.plank' }]);
  // eine Figur in der Zielzelle verhindert das Setzen
  const feet = state.actors[a].pos.map(Math.floor);
  const blocked = sim.submitAction({ actorId: a, actionId: 2, kind: 'block.set', payload: { pos: feet, blockId: 'block.plank' } });
  assert.equal(blocked.result.reason, world.getBlock(...feet) === 'block.air' ? 'blocked_by_actor' : 'occupied');
});

test('Randtest Welt und Darstellung: meshInput der echten Welt ergibt in buildMesh die erwarteten Flächen', () => {
  const edge = edgePlace();
  const blocks = createBlocks();
  const meta = edge.worlds.void;
  const world = createWorld({ meta, places: [{ origin: edge.origin, place: edge.place }], blocks });
  const materials = materialsFrom(blocks);
  const want = edge.expect.void.faces;
  const faces = (pos, opts) => buildMesh(world.meshInput(pos, 1), materials, opts).faces.total;
  assert.equal(faces([0, 0, 0]), want.chunk0, 'Teilstück 0');
  assert.equal(faces([1, 0, 0]), want.chunk1, 'Teilstück 1');
  let total = 0;
  let quads = 0;
  for (const pos of chunksIn(meta.bounds)) {
    const mesh = buildMesh(world.meshInput(pos, 2), materials);
    total += mesh.faces.total;
    quads += mesh.opaque.quads + mesh.transparent.quads;
    assert.deepEqual(mesh.chunkPos, pos);
    assert.equal(mesh.jobId, 2);
  }
  assert.equal(total, want.total, 'alle Teilstücke der Prüfwelt');
  assert.ok(quads > 0 && quads <= total, 'zusammengefasste Vierecke');
  assert.equal(faces([0, 0, 0], { merge: false }), want.chunk0, 'ohne Zusammenfassen dieselbe Zahl');
  // nach einer Änderung am Rand liefern beide betroffenen Teilstücke neue Flächen
  const touched = world.applyChanges([{ pos: [15, 1, 0], blockId: 'block.stone' }]);
  assert.ok(touched.some((c) => c.join() === '0,0,0') && touched.some((c) => c.join() === '1,0,0'), touched.join(' | '));
  const after = faces([0, 0, 0]) + faces([1, 0, 0]);
  assert.ok(after > want.total, `mehr Flächen nach dem Setzen: ${after}`);
});

test('Hofwelt: jedes Teilstück der Phase-0-Grenzen lässt sich zu einem Netz rechnen', () => {
  const { world, blocks } = hofWorld();
  const materials = materialsFrom(blocks);
  let faces = 0;
  let filled = 0;
  for (const pos of chunksIn(world.bounds)) {
    const mesh = buildMesh(world.meshInput(pos, 1), materials);
    faces += mesh.faces.total;
    if (mesh.faces.total) filled += 1;
  }
  assert.ok(filled > 100, `gefüllte Teilstücke: ${filled}`);
  assert.ok(faces > 30000, `Flächen: ${faces}`);
});
