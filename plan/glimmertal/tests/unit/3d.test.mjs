import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { mod } from '../lib.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { default: lindhain, LINDHAIN_ORIGIN } = await import(process.env.GLIMMER_LINDHAIN
  ? pathToFileURL(path.resolve(process.env.GLIMMER_LINDHAIN)).href : mod('glimmer/content/places/lindhain.js'));
const { WORLD, CHAPTERS, blockTable, chapterWorld, worldPlaces, worldStart } = await load('content/catalog.js');
const { PEOPLE, FESTIVALS } = await load('content/people/index.js');
const { knownItem } = await load('content/items.js');
const { createVillage, villageFestival, villageReputation, villageConversation } = await load('sim/village.js');
const { createWorld } = await load('world/chunks.js');
const { BODY, moveBody, solidAt } = await load('world/collision.js');
const { DAY_TICKS, TICKS_PER_MINUTE, tickAt } = await load('sim/clock.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { applyDeltas, newWorld, hashState } = await load('state.js');
const { encodeWorld, decodeWorld } = await load('save/codec.js');
const { encodePlace, decodePlace, validatePlace } = await load('place-format.js');
const { createDraft, moveChange, boxOf } = await load('builder/draft.js');

const blocks = blockTable();
const physics = { BODY, moveBody };
const floor = (pos) => pos.map(Math.floor);
function setup(place = lindhain, seed = 277) {
  const places = [...worldPlaces().filter(({ place: other }) => other.id !== 'lindhain'), { origin: LINDHAIN_ORIGIN, place }];
  const world = createWorld({ meta: { ...WORLD, seed }, places, blocks });
  return { world, places, village: createVillage({ world, places }) };
}

test('Zwölf unterschiedliche Gespräche, Aussehen, Geschenke und Aufträge mit gültigen Waren', () => {
  for (const field of ['id', 'greeting', 'familiar']) assert.equal(new Set(PEOPLE.map((p) => p[field])).size, 12);
  assert.equal(new Set(PEOPLE.map((p) => JSON.stringify(p.look))).size, 12);
  assert.equal(new Set(PEOPLE.map((p) => p.quest.id)).size, 12);
  for (const person of PEOPLE) {
    for (const { itemId } of [person.gift, person.alsoLikes, person.quest.request, person.quest.reward]) assert.ok(knownItem(blocks, itemId), itemId);
  }
  assert.equal(villageReputation({}, 'hedda'), 0);
  assert.equal(villageConversation({}, 'hedda', 'a').quest.stage, 'available');
});

function checkDay(world, village, day) {
  const first = tickAt(day, 6);
  const anchors = new Map(world.anchors().filter((a) => a.placeId === 'lindhain').map((a) => [a.id, a.pos]));
  const event = villageFestival(tickAt(day, 12)) ?? villageFestival(tickAt(day, 19));
  const festival = event && FESTIVALS.find((f) => f.id === event.id), late = festival?.from > 12, back = late ? 1 : 22;       // G21: Vom Lichterabend sind alle erst nach 22 Uhr zurück
  for (const person of village.peopleAt(first)) {
    const { id } = person;
    const distance = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
    let previous = person.pos;
    const goal = (tick) => floor(village.personAt(id, tick).pos);
    assert.deepEqual(floor(previous), anchors.get(`door.${id}`), id);
    if (!festival || late) assert.deepEqual(goal(tickAt(day, 10)), anchors.get(`work.${id}`), id);
    assert.deepEqual(goal(tickAt(day, back)), anchors.get(`door.${id}`), id);
    if (festival) for (const hour of [festival.from, festival.to - 1]) assert.equal(village.personAt(id, tickAt(day, hour, hour === festival.from ? 0 : 59)).activity, 'festival', `${id} um ${hour} Uhr`);
    for (let tick = first; tick < first + DAY_TICKS; tick += 5) {
      const now = village.personAt(id, tick).pos;
      assert.ok(distance(now, previous) <= 0.500000001, `${id} springt bei ${tick}`);
      const [x, y, z] = floor(now);
      assert.ok(solidAt(world, x, y - 1, z), `${id} ohne Boden bei ${tick}`);
      assert.ok(!solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z), `${id} kollidiert bei ${tick}`);
      const { activity, yaw } = village.personAt(id, tick);
      if (activity === 'walking') {
        const next = village.personAt(id, tick + 1).pos;
        const forward = -(next[0] - now[0]) * Math.sin(yaw) - (next[2] - now[2]) * Math.cos(yaw);
        assert.ok(forward > 0, `${id} schaut beim Gehen entgegen der Laufrichtung`);
      }
      previous = now;
    }
  }
}

test('Alle zwölf erreichen Haustür, Arbeitsplatz und Markt über durchgehende Wege im echten Lindhain', () => {
  const { world, village } = setup();
  assert.equal(village.peopleAt(tickAt(2, 10)).length, 11);
  assert.equal(village.peopleAt(tickAt(3, 10)).length, 12);
  for (const [index, person] of PEOPLE.entries()) {
    assert.equal(village.personAt(person.id, tickAt(3, 12) + (index * 7 + 20) * TICKS_PER_MINUTE).activity, 'market');
  }
  checkDay(world, village, 3);
});

test('Baumeister versetzt Heddas Haus: Bewegung zur tatsächlich neu platzierten Tür', () => {
  const draft = createDraft(lindhain, blocks);
  draft.apply(moveChange(draft, boxOf([2, 8, 22], [8, 13, 28]), [15, 0, 0]));
  const moved = decodePlace(encodePlace(draft.toPlace()), blocks);
  const { world, village } = setup(moved, 0xffffffff);
  checkDay(world, village, 3);
  assert.deepEqual(floor(village.personAt('hedda', tickAt(3, 6)).pos), [-1, 20, -28]);
});

test('Eine neue Mauer sperrt das Ziel und nach dem Abbau kehrt der ursprüngliche Weg zurück', () => {
  const { world, village } = setup();
  const work = floor(village.personAt('hedda', tickAt(1, 10)).pos);
  const change = (blockId) => {
    const edits = [{ pos: work, blockId }];
    world.applyChanges(edits);
    village.changed(edits);
  };
  change('block.stone');
  assert.equal(village.personAt('hedda', tickAt(1, 10)).activity, 'door');
  assert.notDeepEqual(floor(village.personAt('hedda', tickAt(1, 10)).pos), work);
  change('block.air');
  assert.deepEqual(floor(village.personAt('hedda', tickAt(1, 10)).pos), work);
});

test('Die Hofprobe enthält das Saatgutbündel ausschließlich in der Kapitelauflage', () => {
  const chapter = CHAPTERS.fadenprobe;
  const { places, seed } = chapterWorld(chapter);
  const world = createWorld({ meta: { ...WORLD, seed }, places, blocks });
  const bundles = places.flatMap(({ origin, place }) => place.cells
    .filter(([, , , i]) => place.palette[i] === 'block.seeds')
    .map(([x, y, z]) => ({ placeId: place.id, pos: [x + origin[0], y + origin[1], z + origin[2]] })));
  const chapterPlace = chapter.world.places[0].place.id;
  assert.deepEqual(bundles, [{ placeId: chapterPlace, pos: [4, 13, 12] }]);
  assert.equal(world.getBlock(...bundles[0].pos), 'block.seeds');
  assert.equal(world.getBlock(LINDHAIN_ORIGIN[0] + 6, LINDHAIN_ORIGIN[1] + 8, LINDHAIN_ORIGIN[2] + 20), 'block.hay');
});

test('Vier jährliche Feste halten die Platzmitte frei und verteilen zwölf erreichbare Gäste mit Abstand', () => {
  const { world, village } = setup();
  for (let i = 0; i < FESTIVALS.length; i++) {
    const day = i * 14 + 12;
    const { from, to } = FESTIVALS[i];                  // G21: der Lichterabend von 17 bis 22 Uhr
    assert.equal(villageFestival(tickAt(day, from + 1)).id, FESTIVALS[i].id);
    assert.equal(villageFestival(tickAt(day + 56, from + 1)).id, FESTIVALS[i].id);
    assert.equal(villageFestival(tickAt(day, to)), null);
    const guests = village.peopleAt(tickAt(day, from + 1)).filter((p) => p.activity === 'festival');
    assert.equal(guests.length, 12);
    const gap = ([x, , z], [u, , v]) => Math.max(Math.abs(x - u), Math.abs(z - v));
    const market = village.marketAt();
    assert.ok(guests.every(({ pos }) => gap(floor(pos), market) >= 2));
    for (const [i, { pos, id }] of guests.entries()) {
      assert.ok(guests.slice(i + 1).every((other) => gap(pos, other.pos) >= 2), `${id} hat eine freie Zelle Abstand`);
    }
  }
  checkDay(world, village, 12);
  checkDay(world, village, 54);
});

test('Zwei Figuren teilen Ruf, Geschenk und Auftrag; Gast, Wiederholung und gespeicherter Stand stimmen überein', async () => {
  const { world, places, village } = setup();
  const tick = tickAt(12, 12);
  const init = newWorld({ ...WORLD, ...worldStart({ startItems: { 'block.plank': 4, 'item.crop.marigold': 1 } }), places, tick, seed: 277 });
  const [a, b] = Object.keys(init.actors);
  const stand = village.marketAt().map((n, i) => i === 1 ? n : n + 0.5);
  init.actors[a].pos = [...stand];
  init.actors[b].pos = [...stand];
  const options = { state: init, physics, rules: { ...baseRules, ...village.rules } };
  const host = createSimulation({ ...options, world, config: { village, reach: 2.6 } });
  const other = setup();
  const guest = createSimulation({ ...options, world: other.world, config: { village: other.village, reach: 2.6 } });
  const actions = [];
  const deltas = [];
  const seq = { [a]: 0, [b]: 0 };
  function act(actorId, suffix, payload = { personId: 'hedda' }, reason = null) {
    const action = { actorId, actionId: ++seq[actorId], kind: `village.${suffix}`, payload };
    actions.push(action);
    const { result, delta } = host.submitAction(action);
    assert.equal(result.reason, reason);
    deltas.push(delta);
    assert.equal(guest.applyDelta(delta).applied, true);
    assert.deepEqual(host.submitAction(action).result, result);
    assert.equal(host.submitAction(action).delta, null);
  }

  act(a, 'talk', { personId: 'hedda', pos: stand }, 'invalid');
  act(a, 'talk', { personId: '__proto__' }, 'invalid');
  act(a, 'talk', { personId: 'jorin' }, 'out_of_reach');
  act(a, 'talk');
  act(b, 'talk');
  assert.equal(villageReputation(guest.readState(), 'hedda'), 1);
  act(b, 'gift', { personId: 'hedda', itemId: 'item.crop.marigold' });
  act(a, 'gift', { personId: 'hedda', itemId: 'item.crop.marigold' }, 'not_needed');
  act(b, 'quest.complete', undefined, 'not_ready');
  act(a, 'quest.accept');
  assert.equal(villageConversation(guest.readState(), 'hedda', b).quest.stage, 'accepted');
  act(b, 'quest.complete');
  act(a, 'quest.complete', undefined, 'not_ready');
  act(a, 'festival', {});
  act(b, 'festival', {});
  act(b, 'festival', {}, 'not_needed');
  const end = host.readState();
  assert.equal(villageReputation(end, 'hedda'), 8);
  assert.equal(villageReputation(end, 'fabius'), 1);
  assert.equal(end.records.inventory[a].items['item.crop.marigold'], 1);
  assert.equal(end.records.inventory[b].items['item.crop.marigold'], undefined);
  assert.equal(end.records.inventory[b].items['block.plank'], undefined);
  assert.equal(end.records.inventory[b].items['item.seed.potato'], 3);
  assert.equal(villageConversation(end, 'hedda', b).quest.stage, 'completed');
  assert.equal(villageConversation(end, 'hedda', b).text, PEOPLE[0].quest.done);
  assert.deepEqual(end, guest.readState());
  assert.equal(await hashState(end), await hashState(applyDeltas(init, deltas)));
  const saved = decodeWorld(encodeWorld(end), { blocks, validatePlace });
  assert.equal(await hashState(saved), await hashState(end));
  const loadedVillage = createVillage({ world: createWorld({ meta: saved, places: saved.places, edits: saved.blockEdits, blocks }), places: saved.places });
  assert.deepEqual(loadedVillage.peopleAt(saved.clock.tick), village.peopleAt(tick));
  const replay = setup();
  const repeated = createSimulation({ ...options, world: replay.world, config: { village: replay.village, reach: 2.6 } });
  assert.deepEqual(actions.map((action) => repeated.submitAction(action).delta), deltas);
});
