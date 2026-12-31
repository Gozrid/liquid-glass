import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { fakeData, fakeDb } from '../fixtures/fake-db.mjs';

const { applyDeltas, hashState, newWorld } = await import(mod('glimmer/state.js'));
const { decodeWorld, encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { CONTENT, contentOf, regionPlacements, storyPlacement, storyStartRecords, upgradeContent } = await import(mod('glimmer/save/migrations.js'));
const { blockTable, CHAPTERS, REGIONS, STORY_CHAPTERS, WORLD, playablePlaces, storyWorld, worldPlaces, worldStart } = await import(mod('glimmer/content/catalog.js'));
const { storyView } = await import(mod('glimmer/sim/story.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { WELL_CELLS } = await import(mod('glimmer/content/places/lindhain.js'));
const { default: altwald } = await import(mod('glimmer/content/places/altwald.js'));

const { settingOf } = await import(mod('glimmer/scene/setting.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const load = (text) => decodeWorld(text, codec);
const validate = (state) => validateWorld(state, codec);
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const sample = '../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world';
// 6P: Inhaltsstand 5 hängt Himmelsinseln, finale und folgejahr an. Die Aussagen über Stand 4 prüft target: 4 weiter.
const chapterOrder = ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale', 'folgejahr'];
const regionIds = ['spiegelsee', 'kammgebirge', 'daemmermoor', 'himmelsinseln'];
const journal = (data) => createWorldLibrary({ db: fakeDb(data), validate, applyDeltas, hashState, flushEvery: 60000 });
const contains = ({ origin, place }, pos) => pos.every((n, i) => n >= origin[i] && n < origin[i] + place.size[i]);
const origins = (regions) => Object.fromEntries(regions.map(({ place, origin }) => [place.id, origin]));
/** Heben wie beim Laden: Die Schritte auf Inhaltsstand 6 lesen Zellen der Welt. */
const upgraded = (state) => upgradeContent(state, { getBlock: createWorld({ meta: state, places: settingOf(state).places, blocks, edits: state.blockEdits }).getBlock });
const placements = (state) => regionPlacements(state, storyPlacement(state));

function checkRegions(state, regions) {
  assert.deepEqual(regions.map(({ place }) => place.id), regionIds);
  const places = [...playablePlaces(state)];
  const woodland = storyPlacement(state);
  if (!places.some(({ place }) => place.id === altwald.id)) places.push({ place: altwald, origin: woodland.origin });
  const world = createWorld({ meta: state, places: [...places, ...regions], edits: state.blockEdits, blocks });
  for (const { place, origin } of regions) {
    assert.deepEqual(state.records.storyPlace[place.id], { origin });
    const anchors = world.anchors().filter(({ placeId }) => placeId === place.id);
    const marks = Object.values(STORY_CHAPTERS).flatMap(({ steps }) => steps.flatMap(({ mark, partnerMark }) => [mark, partnerMark]))
      .filter((mark) => mark?.placeId === place.id);
    assert.ok(marks.length, place.id + ' trägt Kapitelmarken');
    for (const { anchorId } of marks) {
      const anchor = anchors.find(({ id }) => id === anchorId);
      assert.ok(anchor && world.inBounds(...anchor.pos), place.id + '/' + anchorId);
      assert.equal(world.getBlock(...anchor.pos), anchorId === 'herz' ? 'block.crown_heart' : 'block.air');
      const [x, y, z] = anchor.pos;
      assert.ok(blocks.list[world.getIndex(x, y - 1, z)].solid);
    }
  }
  return world;
}

test('Bebauter 0.8-Hof findet beim Aktualisieren einen freien, gespeicherten See-Standort', async () => {
  const built = load(read(sample));
  const baseline = placements(built);
  assert.equal(contentOf(built), 3);
  assert.deepEqual(built.records.ability.formstab, { from: 'altwald' });
  assert.deepEqual(origins(baseline), origins(REGIONS), 'unveränderter 0.8-Hof nutzt dieselben regulären Ursprünge');
  const construction = [
    { pos: [0, 20, 36], blockId: 'block.plank' },
    { pos: [1, 20, 36], blockId: 'block.plank' },
    { pos: [0, 21, 36], blockId: 'block.fence' },
    { pos: [1, 21, 36], blockId: 'block.air' },
  ];
  assert.ok(construction.every(({ pos }) => contains(REGIONS[0], pos)));
  built.blockEdits.push(...construction);
  const before = load(encodeWorld(built));
  const expected = placements(before);
  assert.notDeepEqual(origins(expected).spiegelsee, REGIONS[0].origin);
  assert.notDeepEqual(origins(expected).spiegelsee, origins(baseline).spiegelsee);
  assert.ok(construction.every(({ pos }) => expected.every((region) => !contains(region, pos))));

  const data = fakeData();
  const first = journal(data);
  const { worldId } = await first.importWorld(encodeWorld(before));
  const host = await first.open(worldId);
  const firstLoad = await host.exportState();
  assert.deepEqual(firstLoad, before);
  const four = upgradeContent(firstLoad, { target: 4 });
  assert.equal(four.cause, 'content.4');
  assert.deepEqual(four.records.filter(({ collection }) => collection === 'storyPlace').map(({ id }) => id).sort(),
    regionIds.slice(0, 3).sort(), 'Stand 4 bringt nur die drei Gebiete der Phase 5');
  assert.deepEqual(four.records.filter(({ collection }) => collection === 'story').map(({ id }) => id).sort(), regionIds.slice(0, 3).sort());
  const delta = upgraded(firstLoad);
  assert.equal(delta.cause, 'content.' + CONTENT);
  assert.equal(delta.rev, before.rev + 1);
  const isWell = ({ pos: [x, y, z], blockId }) => WELL_CELLS.some(([a, b, c, id]) => id === blockId && x === 2 + a && y === 20 + b && z === -33 + c);
  assert.ok(delta.blocks.length === WELL_CELLS.length && delta.blocks.every(isWell), 'nur der Brunnen (G15) kommt dazu');
  host.append(delta);
  await host.flush();
  await first.close();

  let previousState;
  for (let i = 0; i < 2; i++) {
    const next = journal(data);
    const opened = await next.open(worldId);
    const state = await opened.exportState();
    assert.equal(contentOf(state), CONTENT);
    assert.deepEqual(state.actors, before.actors);
    assert.deepEqual(state.places, before.places);
    assert.deepEqual(state.blockEdits.filter((edit) => !isWell(edit)), before.blockEdits);
    for (const [collection, records] of Object.entries(before.records)) {
      if (!['story', 'world'].includes(collection)) assert.deepEqual(state.records[collection], records, collection);
    }
    for (const [id, record] of Object.entries(before.records.story)) assert.deepEqual(state.records.story[id], record, id);
    const regions = placements(state);
    assert.deepEqual(origins(regions), origins(expected));
    const world = checkRegions(state, regions);
    for (const { pos, blockId } of construction) assert.equal(world.getBlock(...pos), blockId);
    assert.equal(upgradeContent(state), null);
    assert.deepEqual(load(await next.exportWorld(worldId)), state);
    if (previousState) assert.equal(await hashState(state), await hashState(previousState));
    previousState = state;
    await next.close();
  }
  const removed = structuredClone(previousState);
  const ownCells = new Set(construction.map(({ pos }) => pos.join(',')));
  removed.blockEdits = removed.blockEdits.filter(({ pos }) => !ownCells.has(pos.join(',')));
  assert.deepEqual(origins(placements(removed)), origins(expected), 'gespeicherte Ursprünge bleiben nach Rückbau fest');
});

test('Die Kapitel sind in Reihenfolge verfügbar und zeigen jeweils nur das nächste offene Gebiet', () => {
  assert.deepEqual(Object.keys(STORY_CHAPTERS), chapterOrder);
  const before = load(read(sample));
  const state = applyDeltas(before, [upgraded(before)]);
  const actor = Object.keys(state.actors)[0];
  for (const id of chapterOrder.slice(2)) {
    const chapter = STORY_CHAPTERS[id];
    assert.equal(chapter.requires, chapterOrder[chapterOrder.indexOf(id) - 1]);
    assert.deepEqual(state.records.story[id], { step: chapter.steps[0].id, done: [] });
    assert.equal(storyView(STORY_CHAPTERS, state, actor).chapterId, id);
    state.records.story[id].step = chapter.steps.at(-1).id;
  }
  assert.equal(storyView(STORY_CHAPTERS, state, actor), null);
});

test('Die alte Hofprobe erhält weder Regionen noch Hauptkapitel', () => {
  const state = load(read('../fixtures/saves/hofprobe-0.5.glimmertal.world'));
  const params = { kit: WORLD.kit, getBlock: createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks }).getBlock };
  assert.ok(Object.hasOwn(CHAPTERS, 'fadenprobe'));
  assert.equal(storyPlacement(state), null);
  assert.deepEqual(placements(state), []);
  const delta = upgradeContent(state, params);
  if (delta) {
    assert.equal(delta.cause, 'content.2');
    assert.ok(delta.records.every(({ collection }) => !['story', 'storyPlace', 'ability'].includes(collection)));
  }
  assert.deepEqual(Object.keys(state.records.story), ['fadenprobe']);
});

test('Neue Standardhöfe und Hofentwürfe erhalten vollständige Orts- und Kapitelaufstellungen', () => {
  const config = { seed: 20261204, generator: WORLD.generator, bounds: WORLD.bounds };
  const regular = newWorld({ ...config, ...storyWorld() });
  assert.equal(contentOf(regular), CONTENT);
  assert.deepEqual(Object.keys(regular.records.story), chapterOrder);
  const canonical = placements(regular);
  assert.deepEqual(origins(canonical), origins(REGIONS));
  checkRegions(regular, canonical);

  const home = worldPlaces().find(({ place }) => place.id === 'weidenhang').place;
  home.size[2] += 6;
  const draft = newWorld({ ...config, places: worldPlaces({ weidenhang: home }), ...worldStart() });
  const woodland = storyPlacement(draft, { initialize: true });
  const placed = regionPlacements(draft, woodland);
  Object.assign(draft.records, storyStartRecords(draft, woodland, placed));
  assert.deepEqual(Object.keys(draft.records.story), chapterOrder);
  assert.deepEqual(draft.places.find(({ place }) => place.id === 'weidenhang').place, home);
  assert.notDeepEqual(origins(placed).spiegelsee, origins(canonical).spiegelsee);
  const reopened = load(encodeWorld(draft));
  assert.deepEqual(origins(placements(reopened)), origins(placed));
  checkRegions(reopened, placements(reopened));
  assert.equal(upgradeContent(reopened), null);
});
