// k12 · Korrekturen G13, B13, B19, G12, G20: Richtungen, Karte, Dorfseite und Rosweths Bitte.
//   node --test plan/glimmertal/tests/unit/k12.test.mjs
import { registerHooks } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { ORDER, atStart, movedWorld } from '../fixtures/ausgewichen.mjs';
import { open } from '../szenen/welt.mjs';

const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  const hit = Object.keys(stubs).find((file) => result.url.endsWith(file));
  return hit ? { url: stubs[hit], format: 'module', shortCircuit: true } : result;
} });
const load = (file) => import(mod(`glimmer/${file}`));
const { compass, lookOf, turnOf, wayTo } = await load('ui/compass.js');
const { journalPins, journalStories, mapView } = await load('ui/journal.js');
const { storyView, TEXT_MAX } = await load('sim/story.js');
const { REGIONS, STORY_CHAPTERS, WORLD, storyWorld } = await load('content/catalog.js');
const { newWorld } = await load('state.js');
const { fabiusReturn } = await load('sim/village.js');
const { PEOPLE, SIDE_STORIES } = await load('content/people/index.js');
const { tickAt } = await load('sim/clock.js');
const { forwardOf } = await load('sim/movement.js');

const WINDS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
const fresh = () => newWorld({ generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), seed: 5, name: 'k12' });

// ---------- G13 ----------
test('G13 · compass nennt alle acht Richtungen, Norden ist −Z', () => {
  const to = [[0, -9], [9, -9], [9, 0], [9, 9], [0, 9], [-9, 9], [-9, 0], [-9, -9]];
  to.forEach(([x, z], i) => assert.equal(compass([0, 20, 0], [x, 3, z]), `${x && z ? 13 : 9} Blöcke Richtung ${WINDS[i]}`));
  assert.equal(compass([0, 0, 0], [2, 0, 0]), 'Hier bei dir');
  assert.equal(compass(null, [2, 0, 0]), '');
});

test('G13 · Zeile zum Ziel: ab 5 Blöcken weg, ohne Marke leer, in ganzen Blöcken wie die Karte', () => {
  const at = (z, more) => wayTo({ mark: [0, 20, 0], ...more }, [0.9, 20, z], 'a');
  assert.equal(at(-64.2), '65 Blöcke Richtung Süden');
  assert.equal(at(5.5), '5 Blöcke Richtung Norden');
  assert.equal(at(4.99), '');
  assert.equal(at(9, { mark: null }), '');
  assert.equal(wayTo(null, [0, 0, 0], 'a'), '');
});

test('G13 · zwei Stationen: die nähere freie, nach der eigenen Wahl die eigene', () => {
  const view = (stations) => ({ mark: [-20, 20, 0], partnerMark: [30, 20, 0], votes: stations ? { stations } : {} });
  const way = (stations) => wayTo(view(stations), [0, 20, 0], 'a');
  assert.equal(way(), '20 Blöcke Richtung Westen');
  assert.equal(way({ b: 'mark' }), '30 Blöcke Richtung Osten');
  assert.equal(way({ b: 'partnerMark' }), '20 Blöcke Richtung Westen');
  assert.equal(way({ a: 'partnerMark' }), '30 Blöcke Richtung Osten');
});

for (const [name, make] of [['neue Welt', fresh], ['Welt mit ausgewichenen Orten', movedWorld]]) {
  test(`G13 · ${name}: Jedes Kapitel nennt vom Hof aus Richtung und Abstand wie die Karte`, (t) => {
    const base = make();
    const w = open(base);
    if (make === movedWorld) for (const { place, origin } of REGIONS) assert.notDeepEqual(base.records.storyPlace[place.id].origin, origin, `${place.id} ist ausgewichen`);
    const door = w.anchor('weidenhang', 'door');
    const actorId = w.ids[0];
    for (const id of ORDER) {
      const state = atStart(base, id);
      state.actors[actorId].pos = door.map((v, i) => v + (i === 1 ? 0 : 0.5));
      const view = storyView(STORY_CHAPTERS, state, actorId, { anchor: w.anchor });
      assert.equal(view.chapterId, id);
      if (id !== 'prolog' && id !== 'folgejahr') assert.equal(view.id, 'start', `${id}: Weg in die Gegend, nicht zum Auftakt im Dorf`);
      const text = wayTo(view, state.actors[actorId].pos, actorId);
      const pins = journalPins({ actors: state.actors, actorId, anchors: w.anchors, view });
      const me = pins.find((p) => p.kind === 'self').pos, goal = pins.find((p) => p.id === 'goal').pos;
      if (id === 'prolog' && !text) { assert.ok(Math.hypot(goal[0] - me[0], goal[2] - me[2]) < 5); continue; }
      // Lage im Kartenbild, unabhängig von compass gerechnet: rechts ist Osten, unten ist Süden
      const box = mapView(pins.map((p) => p.pos));
      const spot = (p) => [p[0] + 0.5 - box.x0, p[2] + 0.5 - box.z0];
      const [ax, ay] = spot(me), [bx, by] = spot(goal);
      const right = bx - ax, down = by - ay, steep = Math.tan(Math.PI / 8);
      const wind = (down < -Math.abs(right) * steep ? 'nord' : down > Math.abs(right) * steep ? 'süd' : '')
        + (right > Math.abs(down) * steep ? 'ost' : right < -Math.abs(down) * steep ? 'west' : '');
      const word = `${wind[0].toUpperCase()}${wind.slice(1)}en`;
      assert.equal(text, `${Math.round(Math.hypot(right, down))} Blöcke Richtung ${word}`, id);
      t.diagnostic(`${id}: ${text}`);
    }
  });
}

test('G13 · Starttexte nennen den Namen aus der Karte und keine Himmelsrichtung', () => {
  for (const [id, name] of [['spiegelsee', 'Am Spiegelsee'], ['kammgebirge', 'im Kammgebirge'], ['daemmermoor', 'Im Dämmermoor']]) {
    const text = STORY_CHAPTERS[id].steps.find((s) => s.id === 'start').text.both;
    assert.ok(text.includes(name) && text.includes('Story-Stein') && text.length <= TEXT_MAX, text);
    assert.doesNotMatch(text, /Nord|Süd|Ost|West/);
  }
});

// ---------- B13 ----------
test('B13 · alle acht Blickrichtungen aus yaw, der Winkel springt in Schritten von 5 Grad', () => {
  const SHORT = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
  for (let i = 0; i < 8; i++) {
    for (const off of [-22, 0, 22]) {
      const yaw = -(i * 45 + off) * Math.PI / 180;            // positives yaw dreht nach links, also gegen den Uhrzeigersinn
      for (const turns of [0, 2 * Math.PI, -4 * Math.PI]) {
        const look = lookOf(yaw + turns);
        assert.equal(look.short, SHORT[i], `${i * 45 + off} Grad`);
        assert.equal(look.name, WINDS[i]);
        assert.ok(look.turn % 5 === 0 && look.turn >= 0 && look.turn < 360);
      }
    }
    const yaw = -i * Math.PI / 4, f = forwardOf(yaw);
    assert.equal(compass([0, 0, 0], f.map((v) => v * 30)), `30 Blöcke Richtung ${lookOf(yaw).name}`, 'Blick und Karte sagen dasselbe');
  }
  assert.equal(turnOf(-Math.PI / 2, 15), 90);
  assert.equal(turnOf(-0.2, 15), 15);
  assert.equal(turnOf(0.1, 15), 0);
});

// ---------- G12 ----------
const told = () => ({ step: 'frei', done: [], reward: {} });
const later = (sideStory = {}, reputation = {}) => ({ story: { finale: { step: 'frei', done: ['abspann'] } }, sideStory,
  villageReputation: Object.fromEntries(PEOPLE.map(({ id }) => [id, { value: reputation[id] ?? 9 }])) });

test('G12 · eine Zeile je Person: gesperrt, offen mit Bitte oder gemeinsamem Gang, erzählt', () => {
  const nameOf = (id) => ({ 'block.plank': 'Holzplanke' })[id] ?? id;
  const records = later({ hedda: { step: 'holz', done: ['chronik'] }, lotte: { step: 'tragen', done: ['teig', 'mehl'] }, pim: told(), selma: told() }, { brannik: 2, ole: 3 });
  const { told: n, count, rows } = journalStories(records, { day: 3, nameOf });
  const row = (id) => rows.find((r) => r.personId === id).text;
  assert.deepEqual([n, count, rows.length], [2, 12, 12]);
  assert.equal(row('hedda'), 'Eine Tafel am Rathaus · Schritt 2 von 3 · braucht 6 × Holzplanke');
  assert.equal(row('lotte'), 'Ein Brot für alle · Schritt 3 von 3 · kommt beide');
  assert.equal(row('gerda'), 'Die Geschichte am Herd · Schritt 1 von 3');
  assert.equal(row('brannik'), 'Eine Klinge, die leuchtet · noch 2 Herzen');
  assert.equal(row('ole'), 'Ein Licht am Steg · noch 1 Herz');
  assert.equal(row('pim'), 'Glimmer Zwei · erzählt');
  assert.deepEqual(rows.map((r) => r.stage), [...Array(8).fill('active'), 'locked', 'locked', 'completed', 'completed'], 'offene oben');
});

test('G12 · Fabius: heute da ohne Zusatz, sonst sein nächster Tag, auch über die Jahreszeit hinweg', () => {
  const line = (day) => journalStories(later(), { day }).rows.find((r) => r.personId === 'fabius').text;
  assert.equal(line(3), 'Ein Licht für den Wagen · Schritt 1 von 2');
  assert.equal(line(4), 'Ein Licht für den Wagen · Schritt 1 von 2 · wieder da am 8. Frühling');
  assert.equal(line(13), 'Ein Licht für den Wagen · Schritt 1 von 2 · wieder da am 3. Sommer');
  assert.deepEqual(fabiusReturn(56), { season: 'spring', dayOfSeason: 3 });
  assert.equal(fabiusReturn(8), null);
});

test('G12 · vor dem Finale keine Übersicht, am Ende 12 von 12', () => {
  assert.deepEqual(journalStories({}), { told: 0, count: 0, rows: [] });
  assert.equal(journalStories(later(Object.fromEntries(SIDE_STORIES.map(({ personId }) => [personId, told()])))).told, 12);
  const text = STORY_CHAPTERS.folgejahr.steps[1].text.both;
  assert.equal(text, 'Feiert die Feste und helft allen zwölf im Dorf. Wer noch fehlt, steht im Tagebuch unter Dorf.');
  assert.ok(text.length <= TEXT_MAX);
});

// ---------- G20 ----------
test('G20 · drei Grasblöcke vom Hof schließen Rosweths Bitte ab, gesammelte Erde bleibt', () => {
  const start = atStart(fresh(), 'folgejahr');
  start.clock.tick = tickAt(3, 10);
  start.records.villageReputation = { rosweth: { value: 9 } };
  start.records.sideStory = { rosweth: { step: 'erde', done: ['keim'] } };
  let w = open(start);
  const [a, b] = w.ids, [x, y, z] = w.anchor('weidenhang', 'door');
  start.records.inventory = { [a]: { items: { 'block.dirt': 3 } }, [b]: { items: {} } };
  const lawn = [];
  for (let dx = -9; dx <= 9; dx++) for (let dz = -9; dz <= 9; dz++) if (w.world.getBlock(x + dx, y - 1, z + dz) === 'block.grass' && w.world.getBlock(x + dx, y, z + dz) === 'block.air') lawn.push([x + dx, y - 1, z + dz]);
  const stand = lawn.find(([cx, , cz]) => lawn.filter((c) => Math.hypot(c[0] - cx, c[2] - cz) < 2.3).length > 6);
  start.actors[a].pos = [stand[0] + 0.5, y, stand[2] + 0.5];
  let n = 0;
  const send = (kind, payload) => w.sim.submitAction({ actorId: a, actionId: ++n, kind, payload }).result;
  const early = structuredClone(start);
  w = open(early);
  for (const pos of lawn.filter((c) => c !== stand && Math.hypot(c[0] - stand[0], c[2] - stand[2]) < 2.3).slice(0, 3)) assert.equal(send('block.remove', { pos }).accepted, true);
  const dug = structuredClone(w.sim.readState());
  assert.equal(dug.records.inventory[a].items['block.grass'], 3, 'Abbauen am Hof gibt Gras');
  const person = w.village.personAt('rosweth', dug.clock.tick, dug.records);
  dug.actors[a].pos = [...person.pos];
  w = open(dug);
  const done = send('village.side', { personId: 'rosweth', stepId: 'erde' });
  assert.equal(done.accepted, true, done.reason);
  const { records } = w.sim.readState();
  assert.equal(records.sideStory.rosweth.step, 'beete');
  assert.equal(records.inventory[a].items['block.grass'] ?? 0, 0);
  assert.equal(records.inventory[a].items['block.dirt'], 3, 'wer schon Erde gesammelt hat, behält sie');
  assert.equal(records.villageTalk[a].text, 'Die Keimlinge strecken sich schon. Kommt beide und schaut sie euch an. Vier Augen sehen mehr als meine zwei.');
});
