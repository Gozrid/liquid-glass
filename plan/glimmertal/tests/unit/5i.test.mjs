// 5I · Musterwelt Lindhain mit drei Gaben (Store-Fassung 0.9, Inhaltsstand 4) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/5i.test.mjs
// Die Datei fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world stammt aus dem Prüftor browser/5i.mjs (Bericht
// berichte/5i-store/2026-12-07-02): 0.8-Hof im Store auf 0.9 gehoben, Spiegelsee, Kammgebirge und Dämmermoor friedlich
// abgeschlossen, jede Gabe vor und nach dem Rollenwechsel einmal am Hof eingesetzt. Sie ist der Ausgangspunkt der
// Update-Prüfungen ab Phase 7 und muss von jeder späteren Fassung geladen und weitergespielt werden (technik.md 13 und 14).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mod } from '../lib.mjs';

const { blockTable, CHAPTERS, REGIONS, STORY_CHAPTERS, playablePlaces } = await import(mod('glimmer/content/catalog.js'));
const { default: altwald } = await import(mod('glimmer/content/places/altwald.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld, validateWorld } = await import(mod('glimmer/save/codec.js'));
const { CONTENT, contentOf, regionPlacements, storyPlacement } = await import(mod('glimmer/save/migrations.js'));
const { hashState, worldName } = await import(mod('glimmer/state.js'));
const { baseRules, giftRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));
const { storyView, withStory } = await import(mod('glimmer/sim/story.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const FILE = new URL('../fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world', import.meta.url);
const EXPECT = {
  worldId: 'w-3m3g641k1d466g',
  name: '4I – Zwei Formerinnen',
  format: 1,
  rev: 77,
  hash: '64405272b46a35e2ff22da3b3cc6bbf3be714a3dbcc5ba22641ec7e43939f8a6',
  actors: ['p-16262d0a0c5z4v', 'p-206w481k0m5m6s'],
  ability: {
    thread: { from: 'prolog' }, formstab: { from: 'altwald' },
    wasserform: { from: 'spiegelsee' }, steinruf: { from: 'kammgebirge' }, lichtsaat: { from: 'daemmermoor' },
  },
  done: {
    prolog: ['bruchlandung', 'glimmerfaden', 'ankunft'],
    altwald: ['start', 'bruecke', 'schrein', 'waechter', 'gabe'],
    spiegelsee: ['start', 'schleuse', 'waechter', 'gabe'],
    kammgebirge: ['start', 'erzader', 'winde', 'waechter', 'gabe'],
    daemmermoor: ['start', 'moorlichter', 'waechterin', 'gabe'],
  },
  // Je Gabe eine Hofzelle vor dem Rollenwechsel (Gastgeberin A, Steinruf durch B) und eine danach (Gastgeberin B, Steinruf durch A).
  cells: [
    { gift: 'wasserform', pos: [0, 20, 12], blockId: 'block.water' },
    { gift: 'steinruf', pos: [3, 20, 12], blockId: 'block.grass' },
    { gift: 'lichtsaat', pos: [6, 20, 12], blockId: 'block.lichtsaat' },
    { gift: 'wasserform', pos: [9, 20, 12], blockId: 'block.water' },
    { gift: 'steinruf', pos: [-7, 20, 10], blockId: 'block.grass' },
    { gift: 'lichtsaat', pos: [-10, 20, 9], blockId: 'block.lichtsaat' },
  ],
};

const blocks = blockTable();
const codec = { blocks, validatePlace };
const text = readFileSync(FILE, 'utf8');
const wire = (v) => JSON.parse(JSON.stringify(v));

/** Orte wie in play.js: spielbare Orte, Altwald am gespeicherten Platz und die drei Gebiete aus records.storyPlace. */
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
  return { world, places, regions, anchor: (placeId, id) => byAnchor.get(placeId + '/' + id) ?? null };
}

test('Musterwelt Lindhain 0.9: lädt, besteht die Prüfung, Rundlauf und Fingerabdruck stimmen', async () => {
  const saved = decodeWorld(text, codec);
  assert.deepEqual(validateWorld(saved, codec), saved);
  assert.equal(encodeWorld(saved), text, 'Rundlauf ergibt dieselbe Datei');
  assert.equal(await hashState(saved), EXPECT.hash);
  assert.deepEqual([saved.worldId, worldName(saved), saved.format, saved.rev], [EXPECT.worldId, EXPECT.name, EXPECT.format, EXPECT.rev]);
  assert.deepEqual(Object.keys(saved.actors).sort(), EXPECT.actors);
  assert.deepEqual(Object.values(saved.actors).map(({ slot }) => slot).sort(), [1, 2]);
});

// 6P: Seit Inhaltsstand 5 (Himmelsinseln, finale, folgejahr) ist die Musterwelt der Fassung 0.9 eine ältere Welt. Die
// Aussagen über ihren gespeicherten Stand 4 bleiben, den Schritt 4 → 5 prüft unit/6p.test.mjs.
const STAND4 = ['spiegelsee', 'kammgebirge', 'daemmermoor'];

test('Musterwelt Lindhain 0.9: Inhaltsstand 4, alle fünf Kapitel frei, Friedlich und fünf Gaben', () => {
  const saved = decodeWorld(text, codec);
  assert.ok(CONTENT > 4, 'spätere Inhaltsstände stehen für diese Welt noch aus');
  assert.equal(contentOf(saved), 4);
  assert.equal(saved.records.world.info.content, 4);
  assert.deepEqual(saved.records.storyPlace,
    Object.fromEntries(REGIONS.filter(({ place }) => STAND4.includes(place.id)).map(({ place, origin }) => [place.id, { origin }])),
    'unbebauter Südrand: die drei Gebiete liegen an ihren regulären Ursprüngen');
  assert.deepEqual(saved.records.storySettings, { main: { peaceful: true } });
  assert.deepEqual(Object.keys(saved.records.story).sort(), Object.keys(EXPECT.done).sort());
  for (const [id, done] of Object.entries(EXPECT.done)) {
    assert.equal(saved.records.story[id].step, 'frei', id);
    assert.deepEqual(saved.records.story[id].done, done, id);
  }
  assert.deepEqual(saved.records.ability, EXPECT.ability);
  const { anchor } = compose(saved);
  for (const id of EXPECT.actors) {
    const view = storyView(STORY_CHAPTERS, { records: saved.records, actors: saved.actors }, id, { anchor });
    assert.ok(!view || view.final, `kein offener Schritt für ${id}: ${JSON.stringify(view?.id)}`);
  }
});

test('Musterwelt Lindhain 0.9: Gatter offen, Erz abgebaut und genau die sechs Hofzellen der Gaben verändert', () => {
  const saved = decodeWorld(text, codec);
  const { world, regions, anchor } = compose(saved);
  assert.deepEqual(regions.map(({ place }) => place.id), [...STAND4, 'himmelsinseln'], 'die Partie legt die Himmelsinseln dazu');
  for (const id of STAND4) {
    const stations = STORY_CHAPTERS[id].steps.find((s) => s.then?.[0].op === 'openPassage' && s.partnerMark);
    const [x, y, z] = anchor(stations.mark.placeId, stations.mark.anchorId);
    for (const offset of stations.then[0].offsets) {
      assert.equal(world.getBlock(x + offset[0], y + offset[1], z + offset[2]), 'block.air', `${id}: Gatter bei ${offset}`);
    }
  }
  const [ox, oy, oz] = anchor('kammgebirge', 'erzader');
  assert.equal(world.getBlock(ox - 2, oy + 1, oz), 'block.air', 'die Erzader im Fördergang ist abgebaut');
  const farm = saved.blockEdits.filter(({ pos: [x, y, z] }) => x >= -12 && x <= 12 && y >= 19 && y <= 21 && z >= 5 && z <= 14);
  assert.deepEqual(farm.map(({ pos, blockId }) => ({ pos, blockId })).sort((a, b) => a.pos.join().localeCompare(b.pos.join())),
    EXPECT.cells.map(({ pos, blockId }) => ({ pos, blockId })).sort((a, b) => a.pos.join().localeCompare(b.pos.join())),
    'im Hofbeet liegen nur die Änderungen der Gaben');
  for (const { gift, pos, blockId } of EXPECT.cells) {
    assert.equal(world.getBlock(...pos), blockId, `${gift} bei ${pos}`);
    assert.equal(world.getBlock(pos[0], pos[1] - 1, pos[2]), 'block.grass', `fester Boden unter ${pos}`);
    assert.equal(world.getBlock(pos[0], pos[1] + 1, pos[2]), 'block.air', `frei über ${pos}`);
  }
});

test('Musterwelt Lindhain 0.9: die Fassung spielt weiter, Quellen fließen und Lichtsaat lässt sich aufnehmen', () => {
  const saved = decodeWorld(text, codec);
  const { world, places, anchor } = compose(saved);
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places, edits: saved.blockEdits }) });
  water.settle();
  for (const { pos } of EXPECT.cells.filter(({ gift }) => gift === 'wasserform')) assert.ok(water.levelAt(...pos) > 0, `Quelle bei ${pos}`);
  const sim = createSimulation({
    world, water, state: wire(saved), physics, blocks,
    rules: withStory({ ...baseRules, ...giftRules, ...farmRules }, { ...CHAPTERS, ...STORY_CHAPTERS }, { anchor }),
  });
  const light = EXPECT.cells.findLast(({ gift }) => gift === 'lichtsaat').pos;
  const [actorId] = Object.entries(saved.actors)
    .sort(([, a], [, b]) => Math.hypot(a.pos[0] - light[0], a.pos[2] - light[2]) - Math.hypot(b.pos[0] - light[0], b.pos[2] - light[2]))[0];
  const actionId = (saved.lastActions[actorId]?.actionId ?? 0) + 1;
  const out = sim.submitAction({ actorId, actionId, kind: 'gift.light', payload: { pos: light, mode: 'lift' } });
  assert.equal(out.result.accepted, true, `Lichtsaat aufnehmen: ${out.result.reason}`);
  assert.equal(out.delta.rev, EXPECT.rev + 1);
  assert.equal(world.getBlock(...light), 'block.air');
});
