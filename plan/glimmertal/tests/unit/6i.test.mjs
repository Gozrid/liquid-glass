// 6I · Integration der Phase 6 (technik.md 15 und 16.11) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/6i.test.mjs
// Neue Geschichtswelten entstehen mit Generator 2 (Wildnis) auf Inhaltsstand 5. Die Wildnis lässt jede Kapitelmarke frei,
// bestehende Welten behalten ihren Generator, und beide Generatoren laden, speichern und treten einander bei.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { VERSIONS, SUPPORTED, compatible } = await import(mod('glimmer/versions.js'));
const { applyDelta, hashState, newWorld } = await import(mod('glimmer/state.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { CONTENT, contentOf, regionPlacements, storyPlacement, upgradeContent } = await import(mod('glimmer/save/migrations.js'));
const { blockTable, REGIONS, STORY_CHAPTERS, WORLD, playablePlaces, storyWorld, worldPlaces, worldStart } = await import(mod('glimmer/content/catalog.js'));
const { HOF_PATCHES } = await import(mod('glimmer/content/places/weidenhang.js'));
const { default: altwald } = await import(mod('glimmer/content/places/altwald.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { GENERATORS, generatedWater } = await import(mod('glimmer/world/terrain.js'));
const { hello } = await import(mod('glimmer/net/protocol.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const SEEDS = [1, 7, 4242, 20261207, 123456789, 2147483000];
const story = (seed, generator = WORLD.storyGenerator) => newWorld({ seed, generator, bounds: WORLD.bounds, ...storyWorld() });

/** Orte wie play.js: spielbare Orte, Altwald, Gebiete aus regionPlacements. */
function compose(state) {
  const placement = storyPlacement(state);
  const base = playablePlaces(state);
  const withAltwald = placement && !base.some(({ place }) => place.id === altwald.id)
    ? [...base, { origin: placement.origin, place: altwald }] : base;
  const regions = regionPlacements(state, placement);
  const places = [...withAltwald, ...regions.filter((r) => !withAltwald.some(({ place }) => place.id === r.place.id))];
  return { placement, regions, places, world: createWorld({ meta: state, places, edits: state.blockEdits, blocks }) };
}

const MARKS = Object.values(STORY_CHAPTERS).flatMap(({ id, steps }) => steps.flatMap(({ mark, partnerMark }) => [mark, partnerMark])
  .filter(Boolean).map((mark) => ({ chapter: id, ...mark })));

test('Fassungen: neue Geschichtswelten schreiben die neueste gebaute Generatorfassung, Kapitel- und Prüfwelten bleiben bei 1', () => {
  assert.equal(VERSIONS.generator, 3);
  // k21 hebt die Zahlen für die Stufen 3 und 4 gemeinsam, Generator 3 selbst baut W4 (technik.md 18). Bis dahin fehlt genau er in
  // world/terrain.js, und keine neue Welt darf ihn tragen. Danach ist wieder lesbar, was sich erzeugen lässt.
  assert.deepEqual([...SUPPORTED.generator], [...new Set([...GENERATORS, 3])], 'lesbar ist, was world/terrain.js erzeugen kann, dazu der angekündigte Generator 3');
  assert.equal(WORLD.storyGenerator, GENERATORS.at(-1), 'neue Geschichtswelten nehmen die neueste Fassung, die sich erzeugen lässt');
  assert.equal(WORLD.generator, 1);
  assert.equal(WORLD.content, CONTENT);
  for (const generator of [1, 2, 3]) {
    assert.deepEqual(compatible({ protocol: VERSIONS.protocol, format: VERSIONS.world, generator }), { ok: true }, 'Beitritt mit Generator ' + generator);
  }
  assert.equal(hello({ actorId: 'a' }).generator, VERSIONS.generator);
});

test('Neue Geschichtswelt: neuester Generator und Inhaltsstand, alle Kapitel und Gebiete am Standardplatz, nichts zu heben', () => {
  for (const seed of SEEDS) {
    const state = story(seed);
    assert.equal(state.generator, WORLD.storyGenerator);
    assert.equal(contentOf(state), CONTENT);
    assert.deepEqual(Object.keys(state.records.story), Object.keys(STORY_CHAPTERS));
    const { placement, regions, world } = compose(state);
    assert.ok(placement, 'Altwald platziert, Saat ' + seed);
    assert.deepEqual(placement.anchors, {}, 'keine Ersatzmarken nötig, Saat ' + seed);
    assert.deepEqual(regions.map(({ place, origin }) => [place.id, origin]), REGIONS.map(({ place, origin }) => [place.id, [...origin]]));
    assert.equal(upgradeContent(state, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks, placement, regions }), null);
  }
});

test('Die Wildnis lässt jede Kapitelmarke frei und auf festem Grund, bei jeder Saat', () => {
  assert.ok(MARKS.length > 20, 'Kapitel tragen Marken');
  for (const seed of SEEDS) {
    const { world } = compose(story(seed));
    const anchors = new Map(world.anchors().map((a) => [a.placeId + '/' + a.id, a.pos]));
    for (const { chapter, placeId, anchorId } of MARKS) {
      const pos = anchors.get(placeId + '/' + anchorId);
      const label = `${chapter}: ${placeId}/${anchorId}, Saat ${seed}`;
      assert.ok(pos && world.inBounds(...pos), label);
      const [x, y, z] = pos;
      // Das Herz der Krone ist seit G17 selbst ein Block, der Faden zielt darauf
      if (anchorId === 'herz') assert.equal(world.getBlock(x, y, z), 'block.crown_heart', label);
      else assert.ok(!blocks.list[world.getIndex(x, y, z)].solid, label + ' ist frei');
      assert.ok(blocks.list[world.getIndex(x, y - 1, z)].solid, label + ' steht auf festem Grund');
    }
  }
});

test('Generator 1 und 2 ergeben innerhalb aller Orte dieselben Blöcke, Seen der Wildnis liegen außerhalb', () => {
  const seed = 20261207;
  const wild = compose(story(seed, 2));
  const valley = compose(story(seed, 1));
  for (const { origin, place } of wild.places) {
    let differ = 0;
    for (let x = 0; x < place.size[0]; x += 3) for (let y = 0; y < place.size[1]; y += 2) for (let z = 0; z < place.size[2]; z += 3) {
      const pos = [origin[0] + x, origin[1] + y, origin[2] + z];
      if (!wild.world.inBounds(...pos)) continue;
      if (wild.world.getIndex(...pos) !== valley.world.getIndex(...pos)) differ += 1;
    }
    assert.equal(differ, 0, place.id);
  }
  const inside = ({ origin, place }, pos) => pos.every((n, i) => n >= origin[i] && n < origin[i] + place.size[i]);
  const water = generatedWater(story(seed, 2));
  assert.ok(water.length > 0, 'die Wildnis hat Wasser');
  for (const pos of water) assert.ok(!wild.places.some((entry) => inside(entry, pos)), 'Wildniswasser im Ort bei ' + pos);
  assert.deepEqual(generatedWater(story(seed, 1)), []);
});

test('Welten beider Generatoren laden und speichern unverändert, eine 0.9-Welt behält beim Heben Generator 1', async () => {
  for (const generator of [1, 2]) {
    const state = story(99, generator);
    const again = decodeWorld(encodeWorld(state), codec);
    assert.equal(again.generator, generator);
    assert.equal(await hashState(again), await hashState(state));
  }
  const old = decodeWorld(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'), codec);
  assert.equal(old.generator, 1);
  const { placement, regions, world } = compose(old);
  const lifted = applyDelta(old, upgradeContent(old, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks, placement, regions }));
  assert.equal(lifted.generator, 1);
  assert.equal(contentOf(lifted), CONTENT);
});

test('Ein Hof ohne gespeichertes Dorf erhält Lindhain bei Generator 1 und 2, die leere Prüfwelt nicht', () => {
  const farmOnly = (generator) => newWorld({
    seed: 5, generator, bounds: WORLD.bounds, ...worldStart(), places: worldPlaces().filter(({ place }) => place.id !== 'lindhain'),
  });
  for (const generator of [1, 2]) {
    assert.ok(playablePlaces(farmOnly(generator)).some(({ place }) => place.id === 'lindhain'), 'Generator ' + generator);
  }
  assert.ok(!playablePlaces(farmOnly(0)).some(({ place }) => place.id === 'lindhain'));
});
