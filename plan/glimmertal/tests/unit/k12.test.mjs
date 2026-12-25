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
const { journalPins, mapView } = await load('ui/journal.js');
const { storyView, TEXT_MAX } = await load('sim/story.js');
const { REGIONS, STORY_CHAPTERS, WORLD, storyWorld } = await load('content/catalog.js');
const { newWorld } = await load('state.js');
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
    const text = STORY_CHAPTERS[id].steps[0].text.both;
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
