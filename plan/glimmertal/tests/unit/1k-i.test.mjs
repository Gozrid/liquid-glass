// 1K · Hofprobe zusammengesetzt — reine Prüfungen der Integration in Node (technik.md 10.7 und 10.8):
//   node --test plan/glimmertal/tests/unit/1k-i.test.mjs
// Die Lieferungen von S (sim/thread.js), F (sim/farm.js) und G (sim/story.js, content/chapters/fadenprobe.js) laufen hier
// zum ersten Mal miteinander: dieselbe Zusammensetzung wie in play.js, ohne Ersatzregeln, über die ganze Folge aus
// hofprobe-v1.json. Dazu der Kapitelkatalog (CHAPTERS, chapterOf, chapterWorld) und die Welt, die die Sitzung daraus anlegt.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { hofprobe, hofprobeCheckpoint } from '../fixtures/index.mjs';

const { blockTable, worldPlaces, WORLD, CHAPTERS, chapterOf, chapterWorld, startBar } = await import(mod('glimmer/content/catalog.js'));
const { validateChapter, withChapter, chapterView } = await import(mod('glimmer/sim/story.js'));
const { createSimulation, baseRules, REASONS } = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));
const { inventoryOf } = await import(mod('glimmer/sim/inventory.js'));
const { eyeOf } = await import(mod('glimmer/sim/movement.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { newWorld, applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { validateWorld, encodeWorld, decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { SEED_SOURCES, cropOfSeed } = await import(mod('glimmer/content/farm.js'));
const { itemDef } = await import(mod('glimmer/content/items.js'));
const T = await import(mod('glimmer/content/thread.js'));

const blocks = blockTable();
const physics = { moveBody, BODY, raycast };
const wire = (v) => JSON.parse(JSON.stringify(v));
/** Die Regeln der Partie, genau wie play.js sie zusammensetzt (technik.md 10.3). */
const playRules = () => Object.values(CHAPTERS).reduce((rules, chapter) => withChapter(rules, chapter), { ...baseRules, ...farmRules });

/** Gastgeberin und Gastgerät mit je eigener Welt, dazu der aus Deltas gefaltete Stand. */
function pair(state, config) {
  const mk = (s) => {
    const world = createWorld({ meta: { seed: s.seed, generator: s.generator, bounds: s.bounds }, places: s.places, blocks, edits: s.blockEdits });
    return { world, sim: createSimulation({ world, state: s, rules: playRules(), config, physics, blocks }) };
  };
  const t = { host: mk(wire(state)), guest: mk(wire(state)), folded: wire(state) };
  t.place = (posById) => {
    const move = (s) => { for (const [id, pos] of Object.entries(posById)) s.actors[id].pos = [...pos]; return s; };
    t.host = mk(move(t.host.sim.readState()));
    t.guest = mk(move(t.guest.sim.readState()));
    t.folded = move(t.folded);
  };
  t.act = (action) => {
    const out = t.host.sim.submitAction(wire(action));
    if (out.delta) {
      assert.equal(t.guest.sim.applyDelta(wire(out.delta)).applied, true, `Gastgerät übernimmt Revision ${out.delta.rev}`);
      t.folded = applyDeltas(t.folded, [wire(out.delta)]);
    }
    return out;
  };
  return t;
}

test('Katalog: jedes Kapitel besteht validateChapter samt Ort, chapterOf findet es am Datensatz story', () => {
  assert.deepEqual(Object.keys(CHAPTERS), ['fadenprobe']);
  assert.ok(Object.isFrozen(CHAPTERS));
  for (const [id, chapter] of Object.entries(CHAPTERS)) {
    assert.equal(chapter.id, id);
    assert.equal(validateChapter(chapter, { blocks, validatePlace }), chapter, id);
    for (const { place } of chapter.world.places) validatePlace(place, blocks);
  }
  assert.equal(chapterOf(hofprobeCheckpoint()), CHAPTERS.fadenprobe);
  assert.equal(chapterOf(hofprobeCheckpoint(hofprobe(), { locked: true })), null, 'reguläre Welt');
  for (const odd of [null, {}, { records: {} }, { records: { story: null } }, { records: { story: { anderes: { step: 'x', done: [] } } } }]) assert.equal(chapterOf(odd), null);
});

test('Kapitelwelt: was die Sitzung für die Hofprobe anlegt, besteht den Codec und trägt Saatgut, Schritt und Freischaltungen', async () => {
  const chapter = CHAPTERS.fadenprobe;
  const args = chapterWorld(chapter);
  assert.deepEqual(args.places.map((p) => p.place.id), ['weidenhang', 'stollen', 'hofprobe'], 'der Ort der Hofprobe liegt nach dem Stollen');
  assert.deepEqual(args.records, { story: { fadenprobe: { step: 'faden', done: [] } }, ability: { thread: { from: 'fadenprobe' }, farm: { from: 'fadenprobe' } } });
  assert.notEqual(args.places[2].place, chapter.world.places[0].place, 'Kopie, nicht das eingefrorene Kapitel');
  const cp = newWorld({ generator: WORLD.generator, bounds: WORLD.bounds, ...args, bar: startBar(), looks: DEFAULT_LOOKS });
  assert.equal(cp.seed, chapter.world.seed);
  assert.equal(cp.records.world.info.name, 'Hofprobe');
  const checked = validateWorld(cp, { blocks, validatePlace });
  assert.equal(await hashState(checked), await hashState(cp), 'schon kanonisch');
  assert.deepEqual(decodeWorld(encodeWorld(cp), { blocks, validatePlace }), checked, 'Datei-Export und Abgleich tragen die Hofprobe');
  assert.equal(chapterOf(cp), chapter);
  for (const a of Object.values(cp.actors)) assert.deepEqual(inventoryOf(cp, a.id).items, chapter.world.startItems);

  // Zwei Welten aus demselben Kapitel: gleiche Landschaft, verschiedene Kennung
  const again = newWorld({ generator: WORLD.generator, bounds: WORLD.bounds, ...chapterWorld(chapter), bar: startBar(), looks: DEFAULT_LOOKS });
  assert.notEqual(again.worldId, cp.worldId);
  assert.deepEqual(again.places, cp.places);

  // In der gebauten Welt: Bündel in der Nische, vom Anker licht aus mit dem Faden zu treffen, Schritt rückt vor
  const world = createWorld({ meta: { seed: cp.seed, generator: cp.generator, bounds: cp.bounds }, places: cp.places, blocks });
  assert.equal(world.getBlock(4, 13, 12), 'block.seeds');
  assert.ok(SEED_SOURCES[world.getBlock(4, 13, 12)]);
  const [a, b] = Object.values(cp.actors).sort((x, y) => x.slot - y.slot).map((x) => x.id);
  cp.actors[a].pos = [12.5, 13, 11.5];                       // Anker licht
  cp.actors[b].pos = [5.5, 13, 12.5];                        // Anker saatgut
  const sim = createSimulation({ world, state: cp, rules: playRules(), config: { ...WORLD.config }, physics, blocks });
  const eye = eyeOf(cp.actors[a].pos, BODY);
  const aim = [5, 13.5, 12.5];                               // Mitte der Ostseite des Bündels
  const dir = aim.map((v, i) => v - eye[i]);
  const hit = raycast(world, eye, dir, T.THREAD_RANGE);
  assert.equal(hit?.blockId, 'block.seeds', 'der Blick vom Anker licht trifft das Bündel');
  const len = Math.hypot(...dir);
  const target = eye.map((v, i) => v + (dir[i] / len) * hit.distance);     // so bildet play.js den Zielpunkt
  let n = 0;
  const act = (actorId, kind, payload) => sim.submitAction({ actorId, actionId: ++n, kind, payload }).result;
  assert.deepEqual(act(b, 'seed.take', { pos: [4, 13, 12] }).reason, 'not_lit');
  assert.equal(act(a, 'thread.hold', { target }).accepted, true);
  assert.equal(sim.readState().records.story.fadenprobe.step, 'holen');
  assert.equal(act(a, 'seed.take', { pos: [4, 13, 12] }).reason, 'out_of_reach', 'die Halterin steht zu weit weg');
  n = 0;
  assert.equal(sim.submitAction({ actorId: b, actionId: 2, kind: 'seed.take', payload: { pos: [4, 13, 12] } }).result.accepted, true);
  const s = sim.readState();
  assert.equal(world.getBlock(4, 13, 12), 'block.air');
  assert.equal(s.records.story.fadenprobe.step, 'beet');
  for (const id of [a, b]) assert.equal(inventoryOf(s, id).items['item.seed.carrot'], 3, `Saat bei ${id}`);
  assert.ok(cropOfSeed('item.seed.carrot') && itemDef('item.seed.carrot'));
  validateWorld(s, { blocks, validatePlace });
});

test('Ganze Folge mit den echten Regeln von S, F und G: Ergebnis, Revision, Schritt, Blöcke, Bestände und Datensätze je Eintrag', async () => {
  const fix = hofprobe();
  const t = pair(hofprobeCheckpoint(fix), fix.config);
  const order = CHAPTERS.fadenprobe.steps.map((s) => s.id);
  let step = 'faden', actions = 0, changes = 0;
  fix.steps.forEach((entry, i) => {
    const label = `#${i} ${entry.name}`;
    if (entry.pos) { t.place(entry.pos); return; }
    const { action, expect } = entry;
    const out = t.act(action);
    actions += 1;
    assert.deepEqual({ accepted: out.result.accepted, reason: out.result.reason, rev: out.result.rev },
      { accepted: expect.accepted, reason: expect.reason, rev: expect.rev }, label);
    const state = t.host.sim.readState();
    assert.deepEqual(t.guest.sim.readState(), state, `${label}: Gastgerät gleich`);
    assert.deepEqual(t.folded, state, `${label}: aus Deltas gefaltet gleich`);
    const now = state.records.story.fadenprobe.step;
    assert.equal(now, expect.step, `${label}: Schritt`);
    assert.ok(order.indexOf(now) >= order.indexOf(step), `${label}: der Schritt fällt nie zurück`);
    const inDelta = (out.delta?.records || []).filter((r) => r.collection === 'story');
    if (now !== step) {
      changes += 1;
      assert.equal(inDelta.length, 1, `${label}: der Schrittwechsel steht in derselben Revision`);
      assert.equal(out.delta.rev, expect.rev);
    } else assert.equal(inDelta.length, 0, `${label}: kein story-Datensatz ohne Wechsel`);
    step = now;
    if (!expect.accepted) assert.ok(REASONS.includes(expect.reason), `${label}: Grund in REASONS`);
    for (const [cell, id] of Object.entries(expect.blocks ?? {})) {
      const c = cell.split(',').map(Number);
      assert.equal(t.host.world.getBlock(...c), id, `${label}: Block ${cell} (Gastgeberin)`);
      assert.equal(t.guest.world.getBlock(...c), id, `${label}: Block ${cell} (Gastgerät)`);
    }
    for (const [id, items] of Object.entries(expect.items ?? {})) assert.deepEqual(inventoryOf(state, id).items, items, `${label}: Bestand ${id}`);
    for (const [collection, byId] of Object.entries(expect.records ?? {})) {
      for (const [id, value] of Object.entries(byId)) assert.deepEqual(state.records[collection]?.[id] ?? null, value, `${label}: ${collection}/${id}`);
    }
  });
  assert.equal(actions, 30);
  assert.equal(changes, 4, 'faden → holen → beet → saeen → frei');
  const end = t.host.sim.readState();
  assert.equal(end.rev, 30);
  assert.deepEqual(end.records.story.fadenprobe, { step: 'frei', done: ['faden', 'holen', 'beet', 'saeen'] });
  assert.equal(await hashState(t.guest.sim.readState()), await hashState(end));
  assert.equal(await hashState(t.folded), await hashState(end));
  assert.equal(Object.values(end.records.field).filter((f) => f.crop).length, 6, 'sechs besäte Felder');
  for (const id of ['a', 'b']) assert.equal(inventoryOf(end, id).items['item.seed.carrot'] ?? 0, 0, `${id} hat alle Samen gesät`);

  // Abschluss: die Sicht ist final, für beide gleich
  const view = chapterView(CHAPTERS.fadenprobe, { records: end.records, actors: end.actors }, 'a');
  assert.equal(view.final, true);
  assert.equal(view.id, 'frei');
  assert.equal(view.index, view.count);

  // Neu laden am Ende: der Stand trägt alles, eine neue Simulation rechnet gleich weiter
  const again = pair(wire(end), fix.config);
  const more = again.act({ actorId: 'b', actionId: 99, kind: 'farm.till', payload: { pos: [1, 0, 1] } });
  assert.deepEqual([more.result.accepted, more.result.reason, more.result.rev], [false, 'not_tillable', 31]);
});

test('Reguläre Welt: der Faden bleibt gesperrt, Hacken geht ab Phase 2 ohne Freischaltung (11.3), kein story-Datensatz entsteht', () => {
  const fix = hofprobe();
  const t = pair(hofprobeCheckpoint(fix, { locked: true }), fix.config);
  let ran = 0;
  fix.locked.forEach((entry, i) => {
    if (entry.pos) { t.place(entry.pos); return; }
    const out = t.act(entry.action);
    ran += 1;
    assert.deepEqual({ accepted: out.result.accepted, reason: out.result.reason, rev: out.result.rev },
      { accepted: entry.expect.accepted, reason: entry.expect.reason, rev: entry.expect.rev }, `#${i} ${entry.name}`);
  });
  assert.equal(ran, 2);
  const s = t.host.sim.readState();
  assert.equal(s.records.story, undefined);
  assert.equal(s.records.thread, undefined);
  assert.deepEqual(s.records.field, { '1,0,1': { pos: [1, 0, 1], tilled: 0 } }, 'ab Phase 2: Hacken ohne Freischaltung (11.3)');
  assert.equal(t.host.world.getBlock(1, 0, 1), 'block.soil');
  assert.equal(chapterView(CHAPTERS.fadenprobe, { records: s.records, actors: s.actors }, 'a'), null);
});

test('Sicht je Figur: die Rolle folgt dem aktiven Faden, beide lesen denselben Schritt', () => {
  const fix = hofprobe();
  const t = pair(hofprobeCheckpoint(fix), fix.config);
  const view = (id) => { const s = t.host.sim.readState(); return chapterView(CHAPTERS.fadenprobe, { records: s.records, actors: s.actors }, id); };
  assert.deepEqual([view('a').id, view('a').role, view('b').role], ['faden', null, null]);
  t.place({ a: fix.spots.H1 });
  assert.equal(t.act({ actorId: 'a', actionId: 1, kind: 'thread.hold', payload: { target: fix.spots.target } }).result.accepted, true);
  assert.deepEqual([view('a').id, view('a').role, view('b').id, view('b').role], ['holen', 'light', 'holen', 'fetch']);
  assert.notEqual(view('a').text, view('b').text, 'jede Rolle liest ihren Text');
  t.place({ a: fix.spots.H3 });                              // die Halterin geht weg: der Faden erlischt ohne Aktion
  assert.deepEqual([view('a').role, view('b').role], [null, null]);
  assert.equal(view('a').text, view('b').text);
});
