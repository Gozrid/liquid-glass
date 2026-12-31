// 6P · Bestehende Welten auf Inhaltsstand 5 und weiter auf den aktuellen (technik.md 15.6 und 18) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/6p.test.mjs
// Jede Musterwelt einer früheren Fassung wird wie in play.js zusammengesetzt, über das Journal einmal gehoben und zweimal
// geladen. Eigene Bauten, Inventare, Figurennamen und Kapitelstand bleiben, die Himmelsinseln kommen mit finale und
// folgejahr dazu. Dazu Ersatzplatz bei einem Turm oder einer entfernten Zelle im Quader, zu kleine Welten auf Stand 4,
// gleiche Ableitung auf Gastgerät und Gastgeberin und die Musterwelt des neuen Stands (fixtures/saves).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { fakeData, fakeDb } from '../fixtures/fake-db.mjs';
import { lindhain07, legacyFarm } from '../fixtures/saves/4p-hof.mjs';

const { applyDelta, applyDeltas, hashState, newWorld } = await import(mod('glimmer/state.js'));
const { decodeWorld, encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { CONTENT, CONTENT_STEPS, contentOf, contentFor, regionPlacements, storyPlacement, storyStartRecords, upgradeContent } = await import(mod('glimmer/save/migrations.js'));
const { blockTable, STORY_CHAPTERS, WORLD, playablePlaces, storyWorld, worldPlaces, worldStart } = await import(mod('glimmer/content/catalog.js'));
const { HOF_PATCHES } = await import(mod('glimmer/content/places/weidenhang.js'));
const { WELL_CELLS, WELL_FROM_MARKET } = await import(mod('glimmer/content/places/lindhain.js'));
const { default: altwald } = await import(mod('glimmer/content/places/altwald.js'));
const { default: himmelsinseln, HIMMELSINSELN_ORIGIN } = await import(mod('glimmer/content/places/himmelsinseln.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { storyView } = await import(mod('glimmer/sim/story.js'));

const blocks = blockTable();
const codec = { blocks, validatePlace };
const load = (text) => decodeWorld(text, codec);
const validate = (state) => validateWorld(state, codec);
const read = (file) => readFileSync(new URL(file, import.meta.url), 'utf8');
const journal = (data) => createWorldLibrary({ db: fakeDb(data), validate, applyDeltas, hashState, flushEvery: 60000 });
const inside = ({ origin, place }, pos) => pos.every((n, i) => n >= origin[i] && n < origin[i] + place.size[i]);
const boxOf = ({ origin, place }) => ({ min: origin, max: origin.map((n, i) => n + place.size[i]) });
const overlaps = (a, b) => a.min.every((n, i) => n < b.max[i] && b.min[i] < a.max[i]);
const STAND4 = ['spiegelsee', 'kammgebirge', 'daemmermoor'];
const STAND5_CHAPTERS = ['finale', 'folgejahr'];
const FINALE_MARKS = ['story-stein', 'korb-tal', 'korb-inseln', 'harfe-nord', 'harfe-sued', 'waechter', 'herz'];

const SAMPLES = [
  { id: 'world-v1 (Phase 1)', text: () => read('../fixtures/saves/world-v1.glimmertal.world'), content: 1 },
  { id: 'hofprobe 0.5', text: () => read('../fixtures/saves/hofprobe-0.5.glimmertal.world'), content: 1, special: true },
  { id: 'world-v2 Hof 0.6', text: () => read('../fixtures/saves/world-v2.glimmertal.world'), content: 2 },
  { id: 'Hof 0.6 mit Stall', text: () => encodeWorld(legacyFarm()), content: 2 },
  { id: 'Lindhain 0.7', text: () => lindhain07, content: 2 },
  { id: 'Altwald 0.8', text: () => read('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world'), content: 3 },
  { id: 'drei Gaben 0.9', text: () => read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'), content: 4 },
];

/** Orte und Anker wie play.js: spielbare Orte, Altwald am gespeicherten Platz, Gebiete aus regionPlacements. */
function compose(state) {
  const placement = storyPlacement(state);
  const base = playablePlaces(state);
  const withAltwald = placement && !base.some(({ place }) => place.id === altwald.id)
    ? [...base, { origin: placement.origin, place: altwald }] : base;
  const regions = regionPlacements(state, placement);
  const places = [...withAltwald, ...regions.filter((r) => !withAltwald.some(({ place }) => place.id === r.place.id))];
  const world = createWorld({ meta: state, places, edits: state.blockEdits, blocks });
  const byAnchor = new Map(world.anchors().map((a) => [a.placeId + '/' + a.id, a.pos]));
  for (const [key, pos] of Object.entries(placement?.anchors ?? {})) byAnchor.set(key, pos);
  return { placement, regions, places, world, anchor: (placeId, id) => byAnchor.get(placeId + '/' + id) ?? null };
}

/** Das Delta, das die Gastgeberin vor dem ersten Takt schreibt (save/lift.js, play.js lift). */
function lift(state, options = {}) {
  const { placement, regions, world } = compose(state);
  return upgradeContent(state, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks, placement, regions, ...options });
}

/** Welt auf Stand 5: Himmelsinseln an storyPlace, alle Kapitelmarken des Finales frei begehbar. */
function checkIslands(state, expectedOrigin) {
  const { regions, world, places } = compose(state);
  const islands = regions.find(({ place }) => place.id === 'himmelsinseln');
  assert.ok(islands, 'Himmelsinseln platziert');
  assert.deepEqual(state.records.storyPlace.himmelsinseln, { origin: islands.origin });
  if (expectedOrigin) assert.deepEqual(islands.origin, expectedOrigin);
  assert.equal(islands.origin[1], HIMMELSINSELN_ORIGIN[1], 'die Inseln behalten ihre Höhe');
  for (const other of places) if (other !== islands) assert.ok(!overlaps(boxOf(islands), boxOf(other)), 'keine Überschneidung mit ' + other.place.id);
  for (const { pos } of state.blockEdits) assert.ok(!inside(islands, pos), 'keine Spieleränderung im Quader: ' + pos);
  const anchors = new Map(world.anchors().filter(({ placeId }) => placeId === 'himmelsinseln').map((a) => [a.id, a.pos]));
  for (const id of FINALE_MARKS) {
    const [x, y, z] = anchors.get(id);
    assert.equal(world.getBlock(x, y, z), id === 'herz' ? 'block.crown_heart' : 'block.air', id);
    assert.ok(blocks.list[world.getIndex(x, y - 1, z)].solid, id + ' steht auf festem Grund');
  }
  return islands;
}

/** Der Brunnen, den g15 in gespeicherten Dörfern baut: seine Zellen, sonst nichts. */
const well = (state) => {
  const village = state.places.find(({ place }) => place.id === 'lindhain');
  if (!village) return new Set();
  const market = village.place.anchors.find(({ id }) => id === 'market').pos;
  return new Set(WELL_CELLS.map(([x, y, z, id]) => [...[x, y, z].map((n, i) => n + market[i] + WELL_FROM_MARKET[i] + village.origin[i]), id].join()));
};
const withoutWell = (state) => { const cells = well(state); return state.blockEdits.filter(({ pos, blockId }) => !cells.has([...pos, blockId].join())); };

function preserved(before, after, { kit }) {
  assert.deepEqual(after.actors, before.actors, 'Figuren');
  assert.deepEqual(after.places, before.places, 'gespeicherte Baupläne');
  if (kit) {
    // Stand 1 → 2 ergänzt Hofpatches, aber nie an Zellen mit eigener Änderung.
    const now = new Map(after.blockEdits.map(({ pos, blockId }) => [pos.join(), blockId]));
    for (const { pos, blockId } of before.blockEdits) assert.equal(now.get(pos.join()), blockId, 'eigene Änderung bei ' + pos);
  } else assert.deepEqual(withoutWell(after), before.blockEdits, 'eigene Bauten samt Luft');
  for (const [collection, values] of Object.entries(before.records)) {
    if (collection === 'world') continue;
    if (kit && ['inventory', 'energy', 'purse', 'calendar', 'farmday', 'tradeday'].includes(collection)) continue;
    for (const [id, value] of Object.entries(values)) {
      if (collection === 'storyPlace' && id === 'altwald') continue;   // Ersatzanker dürfen hinzukommen (4P)
      assert.deepEqual(after.records[collection][id], value, collection + '.' + id);
    }
  }
  if (kit) {
    for (const [id, inv] of Object.entries(before.records.inventory ?? {})) {
      for (const [itemId, n] of Object.entries(inv.items ?? {})) assert.ok(after.records.inventory[id].items[itemId] >= n, id + ' ' + itemId);
    }
  }
  assert.equal(after.records.world.info.name, before.records.world?.info?.name ?? after.records.world.info.name);
}

for (const sample of SAMPLES) {
  test(`${sample.id}: einmal heben, zweimal laden, gleicher Fingerabdruck, nichts Eigenes verloren`, async () => {
    const text = sample.text();
    const before = load(text);
    assert.equal(contentOf(before), sample.content);
    const data = fakeData();
    const first = journal(data);
    const { worldId } = await first.importWorld(text);
    const host = await first.open(worldId);
    const opened = await host.exportState();
    assert.deepEqual(opened, before);
    const delta = lift(opened);
    const guest = load(encodeWorld(opened));
    assert.deepEqual(compose(guest).regions.map(({ place, origin }) => [place.id, origin]),
      compose(opened).regions.map(({ place, origin }) => [place.id, origin]), 'Gastgerät leitet dieselben Orte ab');
    if (sample.special) {
      assert.equal(storyPlacement(opened), null);
      assert.ok(!delta || delta.cause === 'content.2', 'die Hofprobe bekommt höchstens den Hof');
      if (delta) assert.ok(delta.records.every(({ collection }) => !['story', 'storyPlace'].includes(collection)));
      await first.close();
      return;
    }
    assert.equal(delta.cause, 'content.6', 'eine Revision bis Stand 6');
    assert.equal(delta.prevRev, before.rev);
    assert.equal(delta.rev, before.rev + 1);
    host.append(delta);
    await host.flush();
    await first.close();

    let previous;
    for (let i = 0; i < 2; i++) {
      const next = journal(data);
      const state = await (await next.open(worldId)).exportState();
      assert.equal(contentOf(state), CONTENT);
      assert.equal(state.rev, before.rev + 1, 'erneutes Öffnen ohne zweite Inhaltsrevision');
      preserved(before, state, { kit: sample.content < 2 });
      for (const id of Object.keys(STORY_CHAPTERS)) {
        const saved = before.records.story?.[id];
        assert.deepEqual(state.records.story[id], saved ?? { step: STORY_CHAPTERS[id].steps[0].id, done: [] }, id);
      }
      checkIslands(state, HIMMELSINSELN_ORIGIN);
      for (const id of STAND4) assert.ok(state.records.storyPlace[id]?.origin, id);
      assert.equal(lift(state), null);
      assert.deepEqual(load(await next.exportWorld(worldId)), state);
      if (previous) assert.equal(await hashState(state), await hashState(previous));
      previous = state;
      await next.close();
    }
    const view = storyView(STORY_CHAPTERS, previous, Object.keys(previous.actors)[0], { anchor: compose(previous).anchor });
    if (sample.content === 4) assert.equal(view?.chapterId, 'finale', 'nach dem Dämmermoor ist das Finale das nächste Kapitel');
  });
}

test('Stand 4 bleibt bei den drei Gebieten der Phase 5, Stand 5 bringt Inseln, finale und folgejahr', () => {
  const before = load(read('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world'));
  const placement = storyPlacement(before);
  const four = regionPlacements(before, placement, { target: 4 });
  assert.deepEqual(four.map(({ place }) => place.id), STAND4);
  const five = regionPlacements(before, placement);
  assert.deepEqual(five.map(({ place }) => place.id), [...STAND4, 'himmelsinseln']);
  assert.deepEqual(five.slice(0, 3), four, 'die Inseln verschieben kein Gebiet der Phase 5');
  assert.equal(contentFor(null, five), 2);
  assert.equal(contentFor(placement, []), 3);
  assert.equal(contentFor(placement, four), 4);
  assert.equal(contentFor(placement, five, 5), 5);
  assert.equal(contentFor(placement, five), 6, 'Stand 6 braucht kein neues Gebiet (technik.md 18)');
  assert.equal(contentFor(placement, five.slice(3)), 3, 'ohne Stand 4 kein Stand 5');
  assert.deepEqual(CONTENT_STEPS.map(({ content }) => content), [4, 5, 6]);

  const delta4 = upgradeContent(before, { target: 4 });
  assert.equal(delta4.cause, 'content.4');
  const at4 = applyDelta(before, delta4);
  assert.deepEqual(Object.keys(at4.records.storyPlace).filter((id) => id !== 'altwald').sort(), [...STAND4].sort());
  assert.ok(STAND5_CHAPTERS.every((id) => !at4.records.story[id]));
  const delta5 = upgradeContent(at4, { target: 5 });
  assert.equal(delta5.cause, 'content.5');
  assert.deepEqual(delta5.records.map(({ collection, id }) => collection + '.' + id).filter((key) => !key.startsWith('storyPlace.altwald')),
    ['story.finale', 'story.folgejahr', 'storyPlace.himmelsinseln', 'world.info']);
  const at5 = applyDelta(at4, delta5);
  assert.deepEqual(at5.records.story.finale, { step: 'auftakt', done: [] });
  assert.deepEqual(at5.records.story.folgejahr, { step: 'jahr', done: [] });
  assert.deepEqual(at5.records.storyPlace.himmelsinseln, { origin: [...HIMMELSINSELN_ORIGIN] });
  const direct = applyDelta(before, upgradeContent(before, { target: 5 }));
  for (const key of ['story', 'storyPlace', 'ability', 'world']) assert.deepEqual(direct.records[key], at5.records[key], key);
});

test('Kette 1 → 6 in einer Revision: Hofkit, Altwald, drei Gebiete und Himmelsinseln', async () => {
  const before = legacyFarm(1);
  assert.equal(contentOf(before), 1);
  const delta = lift(before);
  assert.equal(delta.cause, 'content.6');
  assert.equal(delta.rev, before.rev + 1);
  const keys = delta.records.map(({ collection, id }) => collection + '.' + id);
  for (const key of ['purse.main', 'calendar.main', 'storyPlace.altwald', 'storyPlace.himmelsinseln', 'story.prolog', 'story.finale', 'story.folgejahr']) {
    assert.ok(keys.includes(key), key);
  }
  const after = load(encodeWorld(applyDelta(before, delta)));
  assert.equal(contentOf(after), CONTENT);
  assert.deepEqual(after.records.figureNames, before.records.figureNames);
  checkIslands(after, HIMMELSINSELN_ORIGIN);
  assert.equal(lift(after), null);
  const again = load(encodeWorld(after));
  assert.equal(await hashState(again), await hashState(after));
});

const islandsBox = { origin: HIMMELSINSELN_ORIGIN, place: himmelsinseln };
const tower = [...Array(24)].map((_, i) => ({ pos: [45, 20 + i, -40], blockId: 'block.plank' }));

test('Ein Turm im Standardbereich der Inseln führt zu einem Ersatzplatz, der gespeichert fest bleibt', () => {
  const base = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
  base.blockEdits.push(...tower);
  const before = load(encodeWorld(base));
  assert.ok(tower.every(({ pos }) => inside(islandsBox, pos)));
  const host = compose(before).regions;
  const guest = compose(load(encodeWorld(before))).regions;
  assert.deepEqual(guest, host, 'Gast und Gastgeberin wählen denselben Ersatzplatz');
  const islands = host.at(-1);
  assert.equal(islands.place.id, 'himmelsinseln');
  assert.notDeepEqual(islands.origin, HIMMELSINSELN_ORIGIN);
  assert.equal(islands.origin[1], HIMMELSINSELN_ORIGIN[1]);
  for (const { pos } of tower) assert.ok(!inside(islands, pos));
  assert.deepEqual(host.slice(0, 3).map(({ origin }) => origin), STAND4.map((id) => before.records.storyPlace[id].origin), 'Gebiete der Phase 5 bleiben');

  const after = load(encodeWorld(applyDelta(before, lift(before))));
  assert.equal(contentOf(after), CONTENT);
  checkIslands(after, islands.origin);
  const { world } = compose(after);
  for (const { pos, blockId } of tower) assert.equal(world.getBlock(...pos), blockId, 'der Turm steht');
  const rebuilt = structuredClone(after);
  rebuilt.blockEdits = rebuilt.blockEdits.filter(({ pos }) => !tower.some((t) => t.pos.join() === pos.join()));
  assert.deepEqual(compose(rebuilt).regions.at(-1).origin, islands.origin, 'gespeicherter Ursprung bleibt nach dem Abriss');
  const moved = structuredClone(after);
  moved.blockEdits.push({ pos: islands.origin.map((n, i) => n + [3, 30, 3][i]), blockId: 'block.stone' });
  assert.deepEqual(compose(moved).regions.at(-1).origin, islands.origin, 'spätere Bauten verschieben die Inseln nicht');
});

test('Ausdrücklich entfernte Zellen im Quader sind belegt: auf Inselhöhe wie unter der Wiese', () => {
  for (const pos of [[50, 40, -30], [27, 14, -25]]) {
    const base = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
    base.blockEdits.push({ pos, blockId: 'block.air' });
    const before = load(encodeWorld(base));
    const islands = compose(before).regions.at(-1);
    assert.equal(islands.place.id, 'himmelsinseln', String(pos));
    assert.notDeepEqual(islands.origin, HIMMELSINSELN_ORIGIN, String(pos));
    assert.ok(!inside(islands, pos));
    checkIslands(applyDelta(before, lift(before)), islands.origin);
  }
});

test('Eine zu kleine Welt bleibt auf Inhaltsstand 4 spielbar', async () => {
  // Ein Raster einzelner Spieleränderungen auf Inselhöhe lässt keinen freien Quader 48 × 44 übrig.
  const grid = [];
  for (let x = -90; x < 96; x += 40) for (let z = -90; z < 96; z += 40) grid.push({ pos: [x, 40, z], blockId: 'block.cloud' });
  const base = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
  base.blockEdits.push(...grid);
  const crowded = load(encodeWorld(base));
  const regions = compose(crowded).regions;
  assert.deepEqual(regions.map(({ place }) => place.id), STAND4, 'Stand 4 bleibt vollständig');
  // Ohne Inseln bleibt Stand 4. Die Korrekturen, die nicht an ihnen hängen, laufen einmal (technik.md 18.3, seit k24 der Schritt w1, seit k26 der Brunnen aus G15)
  const onlyFixes = (state) => {
    const fixes = lift(state);
    assert.deepEqual([fixes.blocks.length, fixes.records.map(({ collection, id, value }) => [collection, id, value.content])], [WELL_CELLS.length, [['world', 'info', 4]]], 'nur der Brunnen, kein Inhaltsschritt');
    assert.ok(fixes.records[0].value.patched.includes('g15'));
    assert.equal(lift(load(encodeWorld(applyDelta(state, fixes)))), null, 'danach nichts mehr');
  };
  onlyFixes(crowded);
  const view = storyView(STORY_CHAPTERS, crowded, Object.keys(crowded.actors)[0], { anchor: compose(crowded).anchor });
  assert.ok(!view || view.final, 'kein Kapitel ohne Ort');

  // Ein 0.8-Hof in solcher Lage hebt genau auf Stand 4.
  const older = load(read('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world'));
  older.blockEdits.push(...grid);
  const delta = lift(older);
  assert.equal(delta.cause, 'content.4');
  const at4 = load(encodeWorld(applyDelta(older, delta)));
  assert.equal(contentOf(at4), 4);
  assert.ok(!at4.records.storyPlace.himmelsinseln && STAND5_CHAPTERS.every((id) => !at4.records.story[id]));
  assert.equal(lift(at4), null);

  // Niedrigere Weltgrenzen: die Inseln passen nur abgesenkt hinein, das gilt nicht als Platz.
  const low = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
  low.bounds = { min: [...low.bounds.min], max: [low.bounds.max[0], 60, low.bounds.max[2]] };
  assert.deepEqual(compose(low).regions.map(({ place }) => place.id), STAND4);
  onlyFixes(low);
});

test('Vorhandene Einträge aus 6D und frühere Inselplätze bleiben unangetastet', () => {
  const base = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
  base.records.story.folgejahr = { step: 'jahr', done: ['fest.spring'] };
  base.records.sideStory = { lotte: { step: 'mehl', done: ['teig'] } };
  const saved = [10, 12, -70];
  base.records.storyPlace.himmelsinseln = { origin: saved };
  const before = load(encodeWorld(base));
  const delta = lift(before);
  assert.equal(delta.cause, 'content.6');
  const after = applyDelta(before, delta);
  assert.deepEqual(after.records.story.folgejahr, { step: 'jahr', done: ['fest.spring'] });
  assert.deepEqual(after.records.sideStory, before.records.sideStory);
  assert.deepEqual(after.records.story.finale, { step: 'auftakt', done: [] });
  assert.deepEqual(after.records.storyPlace.himmelsinseln, { origin: saved }, 'gespeicherter Platz gilt');
  assert.ok(delta.records.every(({ collection, id }) => !(collection === 'storyPlace' && id === 'himmelsinseln')));
});

test('Neue Welten und Hofentwürfe beginnen auf dem aktuellen Stand, ein Entwurf ohne Inselplatz trägt Stand 4', () => {
  const config = { seed: 20261207, generator: WORLD.generator, bounds: WORLD.bounds };
  assert.equal(WORLD.content, CONTENT);
  const regular = newWorld({ ...config, ...storyWorld() });
  assert.equal(contentOf(regular), CONTENT);
  assert.equal(upgradeContent(regular), null);
  checkIslands(regular, HIMMELSINSELN_ORIGIN);

  const draft = newWorld({ ...config, places: worldPlaces(), ...worldStart() });
  for (let x = -90; x < 96; x += 40) for (let z = -90; z < 96; z += 40) draft.blockEdits.push({ pos: [x, 40, z], blockId: 'block.cloud' });
  const woodland = storyPlacement(draft, { initialize: true });
  const placed = regionPlacements(draft, woodland);
  assert.deepEqual(placed.map(({ place }) => place.id), STAND4);
  const records = storyStartRecords(draft, woodland, placed);
  assert.ok(STAND5_CHAPTERS.every((id) => !records.story[id]) && !records.storyPlace.himmelsinseln);
  assert.equal(contentFor(woodland, placed), 4, 'session.js builderWorld sollte diesen Stand eintragen');
});

test('Musterwelt Inhaltsstand 5: die gehobene 0.9-Welt liegt eingefroren unter fixtures/saves', async () => {
  const text = read('../fixtures/saves/lindhain-drei-gaben-inhalt5.glimmertal.world');
  const expect = JSON.parse(read('../fixtures/saves/lindhain-drei-gaben-inhalt5.expect.json'));
  const saved = load(text);
  assert.equal(encodeWorld(saved), text);
  assert.equal(await hashState(saved), expect.hash);
  assert.deepEqual([saved.worldId, saved.rev, contentOf(saved)], [expect.worldId, expect.rev, expect.content]);
  assert.deepEqual(saved.records.storyPlace.himmelsinseln, expect.storyPlace.himmelsinseln);
  assert.deepEqual(Object.keys(saved.records.story), expect.chapters);
  assert.equal(upgradeContent(saved, { target: 5 }), null);
  const source = load(read('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world'));
  const pure = applyDelta(source, lift(source, { target: 5 }));
  assert.deepEqual(pure.records.story.finale, { step: 'auftakt', done: [] });
  pure.records.story.finale.step = 'start';                    // so begann das Finale, als die Musterwelt entstand (vor Korrekturen G4)
  assert.equal(await hashState(pure), expect.liftedHash, 'die reine Hebung der 0.9-Welt ergibt den erwarteten Fingerabdruck');
  for (const key of ['story', 'storyPlace', 'ability', 'world', 'inventory', 'figureNames']) assert.deepEqual(saved.records[key], pure.records[key], key);
  assert.deepEqual(saved.blockEdits, source.blockEdits);
});

// 7W liefert Generator 2 (Wildnis) für neue Welten. Am Basis-Commit kennt world/terrain.js nur 0 und 1: Die Prüfung nutzt
// deshalb Zustände, deren Platzwahl kein Gelände liest (alle Prologanker vorhanden, Ortsboxen und Spieleränderungen genügen).
// Lindhain steht hier im gespeicherten Ortsplan (Baumeisterwelt 0.7): playablePlaces ergänzt das Dorf bisher nur für
// Generator 1 (WORLD.generator), offener Punkt für die Integration.
test('Generator 2 erhält Altwald, Gebiete und Himmelsinseln wie Generator 1, Generator 0 bleibt ohne Kapitel', () => {
  const valley = load(lindhain07);
  assert.ok(valley.places.some(({ place }) => place.id === 'lindhain'));
  const wild = { ...structuredClone(valley), generator: 2 };
  const flat = { ...structuredClone(valley), generator: 0 };
  const placement = storyPlacement(valley);
  assert.ok(placement);
  assert.deepEqual(storyPlacement(wild), placement, 'gleiche Ersatzsuche ohne Geländezugriff');
  assert.equal(storyPlacement(flat), null);
  assert.deepEqual(regionPlacements(flat, storyPlacement(flat)), []);
  assert.equal(upgradeContent(flat), null, 'Generator 0 auf Inhaltsstand 2: nichts zu heben');
  const regions = regionPlacements(wild, storyPlacement(wild));
  assert.deepEqual(regions.map(({ place }) => place.id), [...STAND4, 'himmelsinseln']);
  const delta = lift(wild);
  assert.equal(delta.cause, 'content.6');
  const after = applyDelta(wild, delta);
  assert.equal(contentOf(after), CONTENT);
  assert.equal(after.generator, 2);
  assert.deepEqual(after.records.story.finale, { step: 'auftakt', done: [] });
  assert.deepEqual(after.records.storyPlace.himmelsinseln, { origin: regions.at(-1).origin });
  assert.deepEqual(withoutWell(after), wild.blockEdits);
  assert.equal(upgradeContent(after), null);
  // Ein Turm im Quader wirkt bei Generator 2 genauso.
  const towered = structuredClone(wild);
  towered.blockEdits.push(...tower);
  const moved = regionPlacements(towered, storyPlacement(towered)).at(-1);
  assert.equal(moved.place.id, 'himmelsinseln');
  assert.notDeepEqual(moved.origin, HIMMELSINSELN_ORIGIN);
  assert.ok(tower.every(({ pos }) => !inside(moved, pos)));
});
