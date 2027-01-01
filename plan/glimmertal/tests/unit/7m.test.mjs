// 7M · Karte und Geschichte: Kartenbild, eigene Markierungen, besuchte Flächen, Leuchten der Steinhälften und
// Freischaltungen durch Freundschaft (technik.md 16.9). Inschriften (7W) kommen als Ersatz in der Form von content/lore.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mod, DIR } from '../lib.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { WORLD, REGIONS, blockTable, storyWorld, worldStart, playablePlaces } = await load('content/catalog.js');
const { PEOPLE, FABIUS_DAYS } = await load('content/people/index.js');
const { FRIEND_UNLOCKS, MARK_LIMIT, friendUnlockDef } = await load('content/people/unlocks.js');
const { SHOPS, recipeOf, recipeLock } = await load('content/recipes.js');
const { knownItem } = await load('content/items.js');
const { TROUGH_MAX, weatherOf, wetsFields } = await load('content/farm.js');
const V = await load('sim/village.js');
const M = await load('sim/map.js');
const { shopView } = await load('sim/trade.js');
const { createWorld } = await load('world/chunks.js');
const { BODY, moveBody, raycast } = await load('world/collision.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { applyDeltas, newWorld, hashState } = await load('state.js');
const { encodeWorld, decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
const { tickAt } = await load('sim/clock.js');

const blocks = blockTable();
const physics = { BODY, moveBody, raycast };
const rep = (map) => ({ villageReputation: Object.fromEntries(Object.entries(map).map(([id, value]) => [id, { value }])) });
const allPlaces = () => [...storyWorld().places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];

// ---------------------------------------------------------------------------
// Freundschaft
// ---------------------------------------------------------------------------
test('Freischaltungen: drei Stufen je Person, gültige Kennungen, bestehende Sperren stimmen mit Läden und Truhe überein', () => {
  assert.equal(FRIEND_UNLOCKS.length, 36);
  assert.deepEqual(FRIEND_UNLOCKS.map((u) => u.id), PEOPLE.flatMap(({ id }) => [`${id}.1`, `${id}.2`, `${id}.3`]));
  for (const { id } of PEOPLE) {
    const [a, b, c] = FRIEND_UNLOCKS.filter((u) => u.personId === id);
    assert.ok(a.reputation < b.reputation && a.reputation >= 3 && b.reputation <= 10, id);
    assert.equal(c.reputation, 20, `${id}: dritte Stufe (G23)`);
  }
  for (const u of FRIEND_UNLOCKS) {
    assert.equal(friendUnlockDef(u.id), u);
    assert.ok(u.title.length <= 40 && u.text.length >= 30 && u.text.length <= 130, u.id);
    assert.ok(['recipe', 'ware', 'help'].includes(u.kind));
    if (u.kind === 'recipe') for (const r of u.recipes) assert.ok(recipeOf(r), r);
    if (u.kind === 'ware') {
      assert.equal(u.existing, true, `${u.id}: neue Waren bräuchten einen Eintrag in SHOPS`);
      for (const itemId of u.offers) {
        const offer = SHOPS[u.personId].buy.find((o) => o.itemId === itemId);
        assert.equal(offer?.requiredReputation, u.reputation, `${u.id} ${itemId}`);
      }
    }
    if (u.help === 'gift') {
      for (const itemId of Object.keys(u.items ?? {})) assert.ok(knownItem(blocks, itemId), itemId);
      assert.ok(u.visit || (Number.isSafeInteger(u.every) && u.every >= 3));
    }
  }
  // Truhe: dieselbe Schwelle wie chestPlanUnlocked
  assert.notEqual(recipeLock('recipe.chest', rep({ hedda: 2 })), '');
  assert.equal(recipeLock('recipe.chest', rep({ hedda: 3 })), '');
});

test('Jede Freischaltung wird genau bei ihrer Stufe wirksam und bleibt es', () => {
  for (const u of FRIEND_UNLOCKS) {
    for (const [value, expected] of [[0, false], [u.reputation - 1, false], [u.reputation, true], [u.reputation + 1, true], [999, true]]) {
      const records = rep({ [u.personId]: value });
      assert.equal(V.friendUnlocked(records, u.id), expected, `${u.id} bei Ruf ${value}`);
      const view = V.friendView(records).find((p) => p.personId === u.personId).unlocks.find((x) => x.id === u.id);
      assert.equal(view.unlocked, expected);
      assert.equal(view.missing, Math.max(0, u.reputation - value));
      if (u.kind === 'recipe' && !u.existing) for (const r of u.recipes) assert.equal(V.friendRecipeLock(r, records) === '', expected, r);
      if (u.kind === 'ware') {
        const ctx = { state: { records, clock: { tick: 0 }, actors: {} }, config: { village: null, reach: 5 } };
        for (const itemId of u.offers) assert.equal(shopView(ctx, u.personId).buy.find((o) => o.itemId === itemId).locked, !expected, itemId);
      }
    }
  }
  // Ruf sinkt nie: eine Abfolge von Ständen kennt jede Freischaltung nur einmal als Neuigkeit
  let before = {};
  const seen = [];
  for (let r = 1; r <= 20; r++) {
    const after = rep(Object.fromEntries(PEOPLE.map(({ id }) => [id, r])));
    seen.push(...V.friendNews(before, after).map((u) => u.id));
    before = after;
  }
  assert.deepEqual(seen.sort(), FRIEND_UNLOCKS.map((u) => u.id).sort());
  assert.equal(V.friendRecipeLock('recipe.plank', {}), '');
  assert.equal(V.markLimit({}), MARK_LIMIT);
  assert.equal(V.markLimit(rep({ selma: 8 })), 32);
  const next = V.friendNext(rep({ pim: 2, lotte: 3 }), 2);
  assert.deepEqual(next.map((u) => [u.id, u.missing]), [['lotte.1', 1], ['pim.1', 1]]);
});

/** Hof mit drei Beeten, einem Trog und Ruf nach Wahl; das System sieht nur Datensätze und Blöcke. */
function farm(reputation, { day = 6, help = day - 1, weatherDay = null } = {}) {
  const sown = new Set(['0,19,0', '1,19,0', '2,19,0', '3,19,0', '4,19,0']);
  const world = { getBlock: (x, y, z) => (sown.has(`${x},${y},${z}`) ? 'block.soil_sown' : x === 9 && y === 20 && z === 9 ? 'block.trough' : 'block.grass') };
  const field = Object.fromEntries([...sown].map((k) => [k, { pos: k.split(',').map(Number), tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: 'a', days: 1 } }]));
  field['4,19,0'].crop.ripe = true;
  const records = {
    ...rep(reputation), calendar: { main: { day } }, field, trough: { '9,20,9': { pos: [9, 20, 9], feed: 3 } },
    ...(help === null ? {} : { friendHelp: { main: { day: help } } }),
  };
  return { world, state: { seed: weatherDay ?? 277, records, clock: { tick: 0 }, actors: {} } };
}

test('Hilfen am Morgen: Geschenk in der Versandkiste, Gießen, Tröge, einmal je Tag und nicht rückwirkend', () => {
  const sys = V.friendshipSystem;
  // ältere Welt: nur der Tag
  assert.deepEqual(sys.run(farm({}, { help: null })).records, [{ collection: 'friendHelp', id: 'main', value: { day: 6 } }]);
  assert.equal(sys.run(farm({}, { help: 6 })), null);
  // ohne Ruf: nur der Tag
  assert.deepEqual(sys.run(farm({})).records.map((r) => r.collection), ['friendHelp']);
  // Lotte Stufe 2: alle vier Tage ein Maisbrot (Versatz nach Reihenfolge), genau ab Ruf 8
  const lotte = FRIEND_UNLOCKS.find((u) => u.id === 'lotte.2');
  const offset = PEOPLE.findIndex((p) => p.id === 'lotte');
  const giftDay = [5, 6, 7, 8, 9, 10].find((d) => (d + offset) % lotte.every === 0);
  assert.deepEqual(sys.run(farm({ lotte: 7 }, { day: giftDay })).records.map((r) => r.collection), ['friendHelp']);
  const gift = sys.run(farm({ lotte: 8 }, { day: giftDay })).records;
  assert.deepEqual(gift[0], { collection: 'delivery', id: 'main', value: { items: { 'item.food.corn_bread': 1 } } });
  assert.deepEqual(sys.run(farm({ lotte: 19 }, { day: giftDay })).records[0], gift[0]);
  assert.deepEqual(sys.run(farm({ lotte: 30 }, { day: giftDay + 1 })).records.map((r) => r.collection), ['friendHelp']);
  // Fabius: am Morgen nach seinem ersten Besuchstag der Jahreszeit
  const fabius = sys.run(farm({ fabius: 8 }, { day: FABIUS_DAYS[0] + 1 })).records;
  assert.deepEqual(fabius[0].value, { items: { 'item.cloth': 1 } });
  // Hedda: Saat der Jahreszeit
  const hedda = [1, 2, 3, 4, 5, 6, 7, 8].map((day) => sys.run(farm({ hedda: 8 }, { day })).records).find((r) => r[0].collection === 'delivery');
  assert.ok(Object.keys(hedda[0].value.items).every((id) => id.startsWith('item.seed.')));
  // Rosweth: bis zu vier trockene, bepflanzte, nicht reife Beete; bei Regen nicht
  const sunny = [...Array(40).keys()].map((n) => n + 2).find((d) => !wetsFields(weatherOf(277, d)));
  const rainy = [...Array(40).keys()].map((n) => n + 2).find((d) => wetsFields(weatherOf(277, d)));
  const watered = sys.run(farm({ rosweth: 8 }, { day: sunny })).records.filter((r) => r.collection === 'field');
  assert.deepEqual(watered.map((r) => r.id), ['0,19,0', '1,19,0', '2,19,0', '3,19,0']);
  assert.ok(watered.every((r) => r.value.wet === sunny && r.value.crop.id === 'crop.carrot'));
  assert.equal(sys.run(farm({ rosweth: 7 }, { day: sunny })).records.filter((r) => r.collection === 'field').length, 0);
  assert.equal(sys.run(farm({ rosweth: 8 }, { day: rainy })).records.filter((r) => r.collection === 'field').length, 0);
  // Ole: Stufe 1 jeden zweiten Tag, Stufe 2 jeden Tag, nie über TROUGH_MAX
  const trough = (r, day) => sys.run(farm({ ole: r }, { day })).records.find((x) => x.collection === 'trough')?.value.feed ?? null;
  assert.deepEqual([trough(3, 6), trough(3, 7), trough(7, 7), trough(2, 6)], [5, null, 5, null]);
  const full = farm({ ole: 7 }, { day: 6 });
  full.state.records.trough['9,20,9'].feed = TROUGH_MAX - 1;
  assert.equal(sys.run(full).records.find((x) => x.collection === 'trough').value.feed, TROUGH_MAX);
});

// ---------------------------------------------------------------------------
// Besuchte Flächen
// ---------------------------------------------------------------------------
test('Bits: Base64url hin und zurück, Aufdecken im Umkreis, falsche Länge bleibt verhüllt', () => {
  const grid = M.mapGrid(WORLD.bounds);
  assert.deepEqual([grid.cols, grid.rows, grid.cells, grid.bytes], [24, 24, 576, 72]);
  const bits = new Uint8Array(grid.bytes);
  assert.equal(M.reveal(bits, grid, 0.5, 0.5, M.MAP_REVEAL), 12, "4 × 4 Zellen ohne die Ecken");
  assert.equal(M.reveal(bits, grid, 0.5, 0.5, M.MAP_REVEAL), 0);
  assert.ok(M.isSeen(bits, grid, 0, 0) && M.isSeen(bits, grid, -8, 8) && !M.isSeen(bits, grid, 40, 40));
  const text = M.encodeBits(bits);
  assert.equal(text.length, 96);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(M.decodeBits(text, grid.bytes), bits);
  for (const n of [1, 2, 3, 4, 5, 71]) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 97 + 13) & 255);
    assert.deepEqual(M.decodeBits(M.encodeBits(b), n), b);
  }
  assert.deepEqual(M.decodeBits('abc', grid.bytes), new Uint8Array(grid.bytes));
  assert.deepEqual(M.decodeBits(null, 4), new Uint8Array(4));
});

function mapScene(state, places = state.places) {
  const world = createWorld({ meta: state, places, edits: state.blockEdits, blocks });
  const rules = { ...baseRules, ...M.mapRules };
  const sim = createSimulation({ world, state, rules, physics, blocks, config: { reach: 5, tickRate: 20 }, systems: [M.createMapSystem({ places })] });
  return { world, sim, places };
}

function startState({ records = {}, tick = tickAt(2, 9) } = {}) {
  const start = worldStart();
  const sw = storyWorld();
  return newWorld({ ...WORLD, ...start, places: sw.places, seed: 4711, tick, records: { ...start.records, ...sw.records, ...records } });
}

/** Gastgeberin, Gast, Protokoll; jede Revision der Gastgeberin spielt der Gast ein. */
function party(state) {
  const places = [...state.places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
  let host = mapScene(state, places);
  let guest = mapScene(state, places);
  const ids = Object.keys(state.actors).sort((a, b) => state.actors[a].slot - state.actors[b].slot);
  const log = { start: state, deltas: [] };
  const take = (delta) => { log.deltas.push(delta); assert.equal(guest.sim.applyDelta(delta).applied, true); };
  return {
    ids, log, places,
    host: () => host, guest: () => guest,
    state: () => host.sim.readState(),
    step() { const out = host.sim.step(0.05, {}); for (const { delta } of out.deltas) take(delta); return out.deltas.length; },
    send(slot, kind, payload, reason = null) {
      const actorId = ids[slot];
      const action = { actorId, actionId: (host.sim.readState().lastActions[actorId]?.actionId ?? 0) + 1, kind, payload };
      const out = host.sim.submitAction(action);
      assert.equal(out.result.reason ?? null, reason, `${kind} ${JSON.stringify(payload)}`);
      if (out.delta) take(out.delta);
      const again = host.sim.submitAction(action);
      assert.deepEqual(again.result, out.result);
      assert.equal(again.delta, null);
      assert.deepEqual(guest.sim.readState(), host.sim.readState());
      return out;
    },
    /** Figuren versetzen (wie eine Bewegung), beide Geräte laden diesen Stand. */
    teleport(positions) {
      const next = host.sim.readState();
      positions.forEach((pos, slot) => { if (pos) next.actors[ids[slot]].pos = [...pos]; });
      host = mapScene(next, places);
      guest = mapScene(next, places);
      log.start = next;
      log.deltas = [];
    },
    async swap() {
      const before = host.sim.readState();
      assert.equal(await hashState(applyDeltas(log.start, log.deltas)), await hashState(before));
      const saved = decodeWorld(encodeWorld(guest.sim.readState()), { blocks, validatePlace });
      assert.equal(await hashState(saved), await hashState(before));
      host = mapScene(saved, places);
      guest = mapScene(before, places);
      log.start = saved;
      log.deltas = [];
    },
  };
}

test('Besuchte Flächen: Saat für ältere Welten, Aufdecken beim Gehen, Inselebene, Pims Schatzkarte, Gast gleich Gastgeberin', async () => {
  const p = party(startState({ records: { story: { ...storyWorld().records.story, altwald: { step: 'x', done: ['start'] } } } }));
  const grid = M.mapGrid(WORLD.bounds);
  assert.equal(p.step(), 1, 'erste Revision: Saat');
  let seen = M.seenOf(p.state().records, grid);
  const altwald = p.places.find(({ place }) => place.id === 'altwald');
  const spiegelsee = p.places.find(({ place }) => place.id === 'spiegelsee');
  const isle = p.places.find(({ place }) => place.id === 'himmelsinseln');
  const at = (pl, dx, dz) => [pl.origin[0] + dx, pl.origin[2] + dz];
  assert.ok(M.isSeen(seen.ground, grid, 0, 0), 'Hof');
  assert.ok(M.isSeen(seen.ground, grid, ...at(altwald, 4, 4)), 'Altwald mit begonnenem Kapitel');
  assert.ok(!M.isSeen(seen.ground, grid, ...at(spiegelsee, 6, spiegelsee.place.size[2] - 2)), 'Spiegelsee noch verhüllt');
  assert.equal(p.step(), 0, 'nichts Neues, keine Revision');
  // Spaziergang nach Süden: neue Zellen, je Schritt höchstens eine Revision
  const far = at(spiegelsee, 6, spiegelsee.place.size[2] - 2);
  p.teleport([[far[0] + 0.5, 30, far[1] + 0.5]]);
  assert.equal(p.step(), 1);
  seen = M.seenOf(p.state().records, grid);
  assert.ok(M.isSeen(seen.ground, grid, ...far));
  assert.equal(p.state().records.mapSeen.main.sky, undefined);
  // Auf den Inseln: Himmelsebene, das Tal darunter bleibt, wie es war
  const top = isle.origin[1] + M.SKY_PLACES.himmelsinseln + 3;
  const cell = at(isle, 30, 10);
  const groundBefore = M.isSeen(seen.ground, grid, ...cell);
  p.teleport([null, [cell[0] + 0.5, top, cell[1] + 0.5]]);
  assert.equal(p.step(), 1);
  seen = M.seenOf(p.state().records, grid);
  assert.ok(M.isSeen(seen.sky, grid, ...cell));
  assert.equal(M.isSeen(seen.ground, grid, ...cell), groundBefore);
  // Pims Schatzkarte: einmal alle Orte
  p.teleport([]);
  const records = p.state().records;
  assert.equal(records.mapSeen.main.places, undefined);
  const state = p.state();
  state.records.villageReputation = { pim: { value: 7 } };
  const q = party(state);
  assert.equal(q.step(), 1);
  seen = M.seenOf(q.state().records, grid);
  assert.equal(q.state().records.mapSeen.main.places, true);
  assert.ok(M.isSeen(seen.ground, grid, ...at(spiegelsee, 6, spiegelsee.place.size[2] - 2)));
  assert.ok(M.isSeen(seen.sky, grid, ...at(isle, 2, 2)));
  assert.equal(q.step(), 0);
  assert.deepEqual(q.guest().sim.readState(), q.host().sim.readState());
  await q.swap();
  assert.equal(q.step(), 0, 'nach Laden und Gastgeberwechsel nichts doppelt');
});

// ---------------------------------------------------------------------------
// Markierungen
// ---------------------------------------------------------------------------
test('Markierungen: setzen, umbenennen, entfernen, Obergrenze, wiederholte Aktion, Gast gleich Gastgeberin, Speichern und Laden', async () => {
  const p = party(startState());
  p.step();
  const out = p.send(0, 'map.mark', { pos: [12, 20, -30], name: '  Erdbeeren am Bach  ' });
  const id = Object.keys(p.state().records.mapMark)[0];
  assert.equal(id, `m${out.result.rev}`);
  assert.deepEqual(p.state().records.mapMark[id], { id, pos: [12, 20, -30], name: 'Erdbeeren am Bach', by: p.ids[0], tick: p.state().clock.tick });
  p.send(1, 'map.mark', { pos: [12, 20, -30], name: 'x'.repeat(25) }, 'invalid');
  p.send(1, 'map.mark', { pos: [12, 20, -30], name: '\u0007' }, 'invalid');
  p.send(1, 'map.mark', { pos: [12.5, 20, -30], name: 'Halb' }, 'invalid');
  p.send(1, 'map.mark', { pos: [12, 20, -30], name: 'Feld', extra: 1 }, 'invalid');
  p.send(1, 'map.mark', { pos: [200, 20, 0], name: 'Draußen' }, 'out_of_bounds');
  p.send(1, 'map.rename', { id, name: 'Erdbeerwiese' });
  assert.equal(p.state().records.mapMark[id].name, 'Erdbeerwiese');
  assert.equal(p.state().records.mapMark[id].by, p.ids[0], 'die Urheberin bleibt');
  p.send(1, 'map.rename', { id, name: 'Erdbeerwiese' }, 'not_needed');
  p.send(1, 'map.rename', { id: 'm999', name: 'Nichts' }, 'nothing_there');
  for (let i = 1; i < MARK_LIMIT; i++) p.send(i % 2, 'map.mark', { pos: [i, 20, i], name: `Stelle ${i}` });
  p.send(0, 'map.mark', { pos: [0, 20, 0], name: 'Eine zu viel' }, 'too_many');
  assert.deepEqual(M.mapMarks(p.state().records).map((m) => m.n), [...Array(MARK_LIMIT).keys()].map((n) => n + 1));
  assert.equal(M.mapMarks(p.state().records)[0].name, 'Erdbeerwiese');
  await p.swap();
  p.send(1, 'map.unmark', { id });
  p.send(1, 'map.unmark', { id }, 'nothing_there');
  p.send(0, 'map.mark', { pos: [0, 20, 0], name: 'Wieder Platz' });
  assert.equal(Object.keys(p.state().records.mapMark).length, MARK_LIMIT);
  await p.swap();
  assert.equal(M.mapMarks(p.state().records).at(-1).name, 'Wieder Platz');
  // Selma Stufe 2: 32 Markierungen
  const state = p.state();
  state.records.villageReputation = { selma: { value: 8 } };
  const q = party(state);
  q.send(0, 'map.mark', { pos: [5, 20, 5], name: 'Siebzehn' });
  // Ältere Welt ohne Datensatz: leere Liste
  assert.deepEqual(M.mapMarks({}), []);
  assert.equal(M.cleanMarkName('  a  '), 'a');
  assert.equal(M.cleanMarkName('ä'.repeat(24)), 'ä'.repeat(24));
});

// ---------------------------------------------------------------------------
// Kartenbild
// ---------------------------------------------------------------------------
function picture(world, records, places, { contours = false } = {}) {
  const grid = M.mapGrid(world.bounds);
  const seen = M.seenOf(records, grid);
  const surface = M.createMapSurface(world, { places });
  for (const [tx, tz] of M.tilesToFill(surface, seen, grid)) surface.fillTile(tx, tz);
  return { surface, pixels: M.mapPixels(surface, seen, grid, { blocks, contours }) };
}

test('Kartenbild: bestimmt, auf beiden Geräten gleich, nach Blockänderungen gleich wie frisch gerechnet', () => {
  const state = startState();
  const p = party(state);
  p.step();
  p.teleport([[-30.5, 25, 40.5], [40.5, 40, -40.5]]);
  p.step();
  const records = p.state().records;
  const a = picture(p.host().world, records, p.places);
  const b = picture(p.guest().world, p.guest().sim.readState().records, p.places);
  assert.equal(a.pixels.length, 192 * 192 * 4);
  assert.equal(M.pixelHash(a.pixels), M.pixelHash(b.pixels));
  // Eine Blockänderung auf dem Hof: nur ihre Kachel neu rechnen ergibt dasselbe wie eine frische Welt
  const edit = [{ pos: [2, 20, 2], blockId: 'block.water' }, { pos: [3, 20, 2], blockId: 'block.stone' }];
  p.host().world.applyChanges(edit);
  const dirty = a.surface.invalidate(edit);
  assert.equal(dirty.length, 1);
  const grid = M.mapGrid(WORLD.bounds);
  const seen = M.seenOf(records, grid);
  for (const [tx, tz] of M.tilesToFill(a.surface, seen, grid)) a.surface.fillTile(tx, tz);
  const fresh = createWorld({ meta: state, places: p.places, edits: [...state.blockEdits, ...edit], blocks });
  assert.equal(M.pixelHash(M.mapPixels(a.surface, seen, grid, { blocks })), M.pixelHash(picture(fresh, records, p.places).pixels));
  // Verhüllt ist verhüllt, Höhenlinien ändern nur besuchte Pixel
  const plain = picture(fresh, records, p.places).pixels;
  const lines = picture(fresh, records, p.places, { contours: true }).pixels;
  let changed = 0;
  for (let i = 0; i < 192 * 192; i++) {
    const x = i % 192, z = Math.floor(i / 192);
    const differs = plain[i * 4] !== lines[i * 4] || plain[i * 4 + 1] !== lines[i * 4 + 1];
    if (differs) { changed++; assert.ok(M.isSeen(seen.ground, grid, x - 96, z - 96)); }
  }
  assert.ok(changed > 50);
});

// ---------------------------------------------------------------------------
// Steinhälften
// ---------------------------------------------------------------------------
test('Leuchten der Steinhälften fällt mit dem Abstand und ist an Orten der Geschichte stärker', () => {
  let last = Infinity;
  for (let d = 0; d <= 40; d += 0.25) {
    const plain = M.stoneGlow({ distance: d });
    const story = M.stoneGlow({ distance: d, story: true });
    assert.ok(plain <= last + 1e-12, `fällt bei ${d}`);
    assert.ok(story >= plain && story <= 1 && plain >= 0);
    if (d < M.GLOW_FAR) assert.ok(story > plain);
    last = plain;
  }
  assert.equal(M.stoneGlow({ distance: 1, story: true }), 1);
  assert.equal(M.stoneGlow({ distance: 1 }), M.GLOW_PLAIN);
  assert.equal(M.stoneGlow({ distance: M.GLOW_FAR }), 0);
  assert.equal(M.stoneGlow({ distance: NaN }), 0);
  assert.ok(M.storyPlace('altwald') && M.storyPlace('himmelsinseln') && !M.storyPlace('weidenhang') && !M.storyPlace(null));
});

test('Steinhälften im Renderer: ohne Stärke unverändert, Hof erst bei Leuchten, Hälften gespiegelt', async () => {
  const { actorParts, stoneParts } = await load('render/actors.js');
  const actor = { id: 'a', slot: 1, pos: [0, 20, 0], yaw: 0, pitch: 0 };
  const plain = actorParts(actor);
  assert.deepEqual(actorParts({ ...actor, stone: undefined }), plain, 'ohne stone wie bisher');
  const dark = actorParts({ ...actor, stone: 0 });
  const bright = actorParts({ ...actor, stone: 1 });
  assert.equal(dark.length - plain.length, 5, 'Schnur, drei Stufen, Bruchkante');
  assert.equal(bright.length - dark.length, 2, 'zwei additive Höfe');
  assert.ok(bright.filter((p) => p.add).every((p) => p.alpha > 0 && p.alpha <= 0.22));
  const upper = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  const left = stoneParts(upper, 0.2, 1, 0.5), right = stoneParts(upper, 0.2, 2, 0.5);
  assert.equal(left.length, right.length);
  for (let i = 1; i < 4; i++) assert.ok(Math.abs(left[i].m[12] + right[i].m[12]) < 1e-9 && left[i].m[12] < 0, 'Platz 1 links, Platz 2 rechts');
  const halo = (g) => stoneParts(upper, 0.2, 1, g).filter((p) => p.add).reduce((n, p) => n + p.alpha, 0);
  assert.ok(halo(0.3) < halo(0.6) && halo(0.6) < halo(0.84));
  assert.equal(halo(0.04), 0);
});

// ---------------------------------------------------------------------------
// Musterwelten
// ---------------------------------------------------------------------------
const saves = join(DIR, 'fixtures/saves');
for (const filename of readdirSync(saves).filter((n) => n.endsWith('.glimmertal.world'))) {
  test(`Musterwelt ${filename}: lädt unverändert, Saat der Karte, Dorftagebuch und Bild`, async () => {
    const text = readFileSync(join(saves, filename), 'utf8');
    const state = decodeWorld(text, { blocks, validatePlace });
    const before = await hashState(state);
    const places = playablePlaces(state);
    const world = createWorld({ meta: state, places, edits: state.blockEdits, blocks });
    const sys = M.createMapSystem({ places });
    const out = sys.run({ world, state, blocks });
    assert.equal(await hashState(state), before, 'das System ändert den Stand nicht selbst');
    // Welten aus Phase 7 (Musterwelt der Vollversion, 7Q) bringen besuchte Flächen und Markierungen schon mit:
    // dann deckt das System nur noch auf, was die Figuren neu sehen, und darf nichts schreiben.
    const carried = state.records.mapSeen?.main ?? null;
    if (carried) assert.ok(out === null || out.records.length === 1);
    else assert.equal(out.records.length, 1);
    const records = out ? { ...state.records, mapSeen: { main: out.records[0].value } } : state.records;
    const grid = M.mapGrid(state.bounds);
    const seen = M.seenOf(records, grid);
    for (const actor of Object.values(state.actors)) assert.ok(M.isSeen(seen.ground, grid, actor.pos[0], actor.pos[2]) || M.isSeen(seen.sky, grid, actor.pos[0], actor.pos[2]));
    const { pixels } = picture(world, records, places);
    assert.equal(pixels.length, grid.w * grid.d * 4);
    assert.equal(V.friendView(state.records).length, 12);
    const marks = M.mapMarks(state.records);
    if (!state.records.mapMark) assert.deepEqual(marks, []);
    else assert.ok(marks.length > 0 && marks.every((m) => typeof m.name === 'string' && m.name.length > 0));
    // mit beiden neuen Datensätzen speichern und laden (vorhandene Markierungen bleiben)
    const id = state.records.mapMark?.m1 ? 'm1q' : 'm1';
    const next = { ...state, records: { ...records, mapMark: { ...state.records.mapMark, [id]: { id, pos: [0, 20, 0], name: 'Hof', by: Object.keys(state.actors)[0], tick: 0 } } } };
    const again = decodeWorld(encodeWorld(next), { blocks, validatePlace });
    assert.deepEqual(again.records.mapSeen, records.mapSeen);
    assert.equal(again.records.mapMark[id].name, 'Hof');
    for (const m of marks) assert.equal(again.records.mapMark[m.id].name, m.name);
  });
}
