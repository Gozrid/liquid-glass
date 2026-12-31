import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { lindhain07, load, legacyFarm, stall } from '../fixtures/saves/4p-hof.mjs';
import { fakeData, fakeDb } from '../fixtures/fake-db.mjs';

const { applyDelta, applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { upgradeContent: upgrade, storyPlacement, storyStartRecords, contentOf } = await import(mod('glimmer/save/migrations.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { WORLD, playablePlaces, blockTable } = await import(mod('glimmer/content/catalog.js'));
const { HOF_PATCHES } = await import(mod('glimmer/content/places/weidenhang.js'));
const { default: altwald, ALTWALD_ORIGIN } = await import(mod('glimmer/content/places/altwald.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const blocks = blockTable();
const upgradeContent = (state, options = {}) => upgrade(state, { ...options, target: 3 });
const validate = (cp) => validateWorld(cp, { blocks, validatePlace });
const initWorld = (state, places = playablePlaces(state)) => createWorld({ meta: state, places, edits: state.blockEdits, blocks });
const journal = (data) => createWorldLibrary({ db: fakeDb(data), validate, applyDeltas, hashState, flushEvery: 60000 });
const contains = (origin, pos) => pos.every((n, i) => n >= origin[i] && n < origin[i] + altwald.size[i]);

test('0.7: echte Baumeisterwelt mit Dorferfolg, Truhen und Inventaren zweimal aus dem Journal laden', async () => {
  const before = load(lindhain07);
  assert.match(before.worldId, /^wt-/);
  const data = fakeData();
  const first = journal(data);
  const info = await first.importWorld(lindhain07);
  const host = await first.open(info.worldId);
  const firstLoad = await host.exportState();
  const placement = storyPlacement(firstLoad);
  const guestLoad = load(encodeWorld(firstLoad));
  assert.deepEqual(storyPlacement(guestLoad), placement);
  assert.deepEqual(placement.origin, ALTWALD_ORIGIN);
  const delta = upgradeContent(firstLoad, { placement });
  assert.equal(delta.cause, 'content.3');
  assert.deepEqual(delta.blocks, []);
  assert.equal(delta.rev, before.rev + 1);
  host.append(delta);
  await host.flush();
  const expected = load(await first.exportWorld(before.worldId));
  assert.equal(contentOf(expected), 3);
  assert.deepEqual(expected.records.story, { prolog: { step: 'bruchlandung', done: [] }, altwald: { step: 'auftakt', done: [] } });
  assert.deepEqual(Object.fromEntries(Object.keys(before.records).filter((key) => key !== 'world').map((key) => [key, expected.records[key]])),
    Object.fromEntries(Object.entries(before.records).filter(([key]) => key !== 'world')));
  assert.deepEqual(expected.actors, before.actors);
  assert.deepEqual(expected.places, before.places);
  assert.deepEqual(expected.blockEdits, before.blockEdits);
  await first.close();

  const second = journal(data);
  const reopened = await second.open(info.worldId);
  const loaded = await reopened.exportState();
  assert.deepEqual(loaded, expected);
  assert.deepEqual(storyPlacement(loaded), placement);
  assert.equal(upgradeContent(loaded), null);
  const encoded = await second.exportWorld(before.worldId);
  assert.deepEqual(load(encoded), expected);
  assert.equal(await hashState(load(encoded)), await hashState(expected));
  await second.close();
});

test('Altbau mit Stall und Luftänderung weicht auf einen freien Ortsursprung aus', () => {
  const before = legacyFarm();
  const placement = storyPlacement(before);
  assert.notDeepEqual(placement.origin, ALTWALD_ORIGIN);
  for (const edit of stall) assert.equal(contains(placement.origin, edit.pos), false);
  const next = applyDelta(before, upgradeContent(before));
  const reopened = load(encodeWorld(next));
  assert.deepEqual(storyPlacement(reopened), placement);
  assert.deepEqual(reopened.blockEdits, before.blockEdits);
  assert.deepEqual(reopened.records.figureNames, before.records.figureNames);
  assert.deepEqual(reopened.records.inventory, before.records.inventory);
  assert.deepEqual(reopened.places, before.places);
  const world = initWorld(reopened, [...playablePlaces(reopened), { origin: placement.origin, place: altwald }]);
  assert.ok(world.anchors().some(({ placeId, id }) => placeId === 'altwald' && id === 'story-stein'));
  for (const { pos, blockId } of stall) assert.equal(world.getBlock(...pos), blockId);
  assert.equal(upgradeContent(reopened), null);
});

test('Ein leerer Ortsumfang und eine explizite Luftzelle schützen jeweils den alten Standort', () => {
  const empty = legacyFarm(1);
  empty.places.push({
    origin: [-27, 21, 5],
    place: { id: 'eigener-stall', format: 1, size: [3, 5, 6], palette: ['block.air'], cells: [], anchors: [] },
  });
  assert.notDeepEqual(storyPlacement(empty).origin, ALTWALD_ORIGIN);
  const air = legacyFarm(1);
  air.blockEdits.push({ pos: ALTWALD_ORIGIN.slice(), blockId: 'block.air' });
  assert.notDeepEqual(storyPlacement(air).origin, ALTWALD_ORIGIN);
  assert.deepEqual(storyPlacement(legacyFarm(1)).origin, ALTWALD_ORIGIN);
});

test('1 → 3 gibt das Hofkit genau einmal und schützt auch explizite Änderungen auf Hofpatchzellen', () => {
  const before = legacyFarm(1);
  const patch = HOF_PATCHES.flatMap((p) => p.cells).find(({ pos }) => !before.blockEdits.some((e) => e.pos.join() === pos.join()));
  before.blockEdits.push({ pos: [...patch.pos], blockId: patch.from });
  const world = initWorld(before);
  const delta = upgradeContent(before, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock });
  assert.equal(delta.cause, 'content.3');
  const after = load(encodeWorld(applyDelta(before, delta)));
  assert.equal(contentOf(after), 3);
  const first = Object.values(after.actors).find((actor) => actor.slot === 1).id;
  assert.equal(after.records.inventory[first].items['block.bed'], (before.records.inventory[first].items['block.bed'] ?? 0) + WORLD.kit.shared['block.bed']);
  assert.equal(after.records.purse.main.coins, WORLD.kit.coins);
  assert.equal(after.blockEdits.find((e) => e.pos.join() === patch.pos.join()).blockId, patch.from);
  assert.equal(upgradeContent(after), null);
});

test('Ohne Platz bleibt Inhaltsstand 2, eine alte 1 erhält weiterhin das Hofkit', () => {
  const before = legacyFarm(1);
  before.bounds = { min: [-16, 0, -16], max: [9, 64, 16] };
  assert.equal(storyPlacement(before), null);
  const delta = upgradeContent(before, { kit: WORLD.kit });
  assert.equal(delta.cause, 'content.2');
  const after = applyDelta(before, delta);
  assert.equal(after.records.story, undefined);
  assert.equal(upgradeContent(after), null);
});

test('Sonderwelten bleiben eigenständig, frische Hofentwürfe nutzen dieselbe Ersatzsuche', () => {
  const probe = load(lindhain07);
  probe.records.story = { fadenprobe: { step: 'faden', done: [] } };
  assert.equal(storyPlacement(probe), null);
  assert.equal(upgradeContent(probe), null);
  const withoutFarm = legacyFarm();
  withoutFarm.places = withoutFarm.places.filter(({ place }) => place.id !== 'weidenhang');
  assert.equal(storyPlacement(withoutFarm), null);
  const editor = legacyFarm();
  editor.records.world.info.content = 3;
  const placement = storyPlacement(editor, { initialize: true });
  assert.ok(placement);
  editor.records = { ...editor.records, ...storyStartRecords(editor, placement) };
  assert.deepEqual(storyPlacement(editor), placement);
  assert.equal(editor.records.story.prolog.step, 'bruchlandung');
});

test('Fehlende Kapitelmarke erhält einen freien Ersatzanker am bestehenden Hof', () => {
  const before = legacyFarm();
  const home = before.places.find(({ place }) => place.id === 'weidenhang').place;
  home.anchors = home.anchors.filter(({ id }) => id !== 'path.start');
  const placement = storyPlacement(before);
  const [x, y, z] = placement.anchors['weidenhang/path.start'];
  const world = initWorld(before);
  assert.equal(world.getBlock(x, y, z), 'block.air');
  assert.equal(world.getBlock(x, y + 1, z), 'block.air');
  assert.equal(blocks.list[world.getIndex(x, y - 1, z)].solid, true);
  assert.deepEqual(storyPlacement(load(encodeWorld(applyDelta(before, upgradeContent(before))))), placement);
});
