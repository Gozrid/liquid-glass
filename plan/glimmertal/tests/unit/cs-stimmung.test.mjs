// Cutscenes F · Bausteine für Stimmung: Stimme ohne Gesicht (as), dichter Nebel, verirrte Schatten (technik.md 17.2, 17.6)
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, open } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';

const load = (file) => import(mod(`glimmer/${file}`));
const { validateScene } = await load('scene/format.js');
const { allScenes, sceneRefs } = await load('scene/list.js');
const { sceneEnv } = await load('scene/setting.js');
const { compileScene, sceneAt } = await load('scene/timeline.js');
const { weatherLook } = await load('render/sky.js');
const { SCENE_PROPS, sceneParts } = await load('render/props/scene.js');

const scenes = allScenes(PROBE), state = sceneWorld(scenes.find((s) => s.id === 'probe.alles'), { scenes }), w = open(state, { scenes });
const refs = sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks, scenes });
const env = sceneEnv({ world: w.world, anchor: w.anchor, records: state.records, actors: state.actors, actorId: w.ids[0], people: [], minute: 600 });
const sceneOf = (beat, more = {}) => ({ id: 'probe.stimmung', name: 'Stimmung', place: 'altwald', after: { world: 'neu' }, cast: { ich: { at: 'waechter' }, moorwaechterin: { at: ['waechter', [0, 0, 3]], hidden: true } },
  beats: [{ camera: { shot: 'fest', at: ['waechter', [0, 2, -5]], look: 'ich' }, ...beat }], ...more });
const codes = (s) => validateScene(s, refs).map((e) => [e.path, e.code]);

test('as nennt eine Stimme, die noch niemand erkennt, und lässt das Porträt weg', () => {
  const s = sceneOf({ say: 'moorwaechterin', as: 'Stimme im Nebel', text: 'Wo ist der Baum?' });
  assert.deepEqual(codes(s), []);
  const { text } = sceneAt(compileScene(s, env), 0, 9);
  assert.deepEqual([text.who, text.name, text.unseen, text.voiced], ['moorwaechterin', 'Stimme im Nebel', true, true]);
  const plain = sceneAt(compileScene(sceneOf({ say: 'moorwaechterin', text: 'Wo ist der Baum?' }), env), 0, 9).text;
  assert.deepEqual([plain.name, plain.unseen], ['Moorwächterin', false]);
  assert.deepEqual(codes(sceneOf({ as: 'Stimme', text: 'Wo?' })), [['beats[0].as', 'bad_text']]);
  assert.deepEqual(codes(sceneOf({ say: 'moorwaechterin', as: '', text: 'Wo?' })), [['beats[0].as', 'bad_name']]);
});

test('Nebel bis Stärke 2 rückt näher, bis 1 bleibt er wie im Spiel, anderes Wetter endet bei 1', () => {
  assert.deepEqual(codes(sceneOf({}, { weather: { kind: 'fog', strength: 2 } })), []);
  assert.deepEqual(codes(sceneOf({}, { weather: { kind: 'fog', strength: 2.1 } })), [['weather.strength', 'bad_number']]);
  assert.deepEqual(codes(sceneOf({}, { weather: { kind: 'rain', strength: 1.5 } })), [['weather.strength', 'bad_number']]);
  const [one, mid, two] = [1, 1.5, 2].map((strength) => weatherLook({ kind: 'fog', strength }));
  assert.deepEqual([one.near, one.far, one.even], [4, 34, 0]);
  assert.ok(two.even === 1 && two.dim < one.dim * 0.6, 'dunkle Umrisse vor gleichmäßig hellem Nebel');
  assert.ok(two.far < mid.far && mid.far < one.far && two.near > 0 && two.near < two.far);
  assert.deepEqual(weatherLook({ kind: 'rain', strength: 2 }), weatherLook({ kind: 'rain', strength: 1 }));
});

test('Schatten: erst dunkel mit Augen, mit mode leuchten steigt jeder als Licht auf', () => {
  assert.ok(SCENE_PROPS.includes('schatten'));
  const at = (more) => sceneParts({ id: 's', kind: 'schatten', pos: [1, 2, 3], yaw: 0, age: 0, count: 3, ...more }, { time: 2, eye: [0, 3, 0] });
  const dark = at({}), light = at({ mode: 'leuchten', age: 9 }), solid = (parts) => parts.filter((q) => !q.add);
  assert.ok(solid(dark).length >= 15 && solid(light).length === 0 && light.length === 12);
  assert.equal(solid(at({ mode: 'leuchten', age: 0 })).length, solid(dark).length, 'beginnt als Schatten');
  const top = (parts) => Math.max(...parts.map((q) => q.m[13]));
  assert.ok(top(light) > top(dark) + 0.4);
  for (const q of [...dark, ...light]) assert.ok([...q.m, ...q.color].every(Number.isFinite));
});
