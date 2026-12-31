// Cutscenes: Jahreszeit einer Szene, Festschmuck, Haltungen prost und reigen, Bildprüfung „steckt in“ (technik.md 17.2, 17.5, 17.6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { PROBE } from '../szenen/probe.js';
import { sceneWorld, open } from '../szenen/welt.mjs';
import { bildHinweise } from '../szenen/sicht.js';

const load = (file) => import(mod(`glimmer/${file}`));
const { validateScene } = await load('scene/format.js');
const { sceneParts } = await load('render/props/scene.js');
const { FEST_PROPS } = await load('render/props/fest.js');
const { allScenes, sceneRefs } = await load('scene/list.js');
const { compileScene, sceneAt } = await load('scene/timeline.js');
const { sceneEnv } = await load('scene/setting.js');
const { actorParts } = await load('render/actors.js');
const { raycast } = await load('world/collision.js');

const MODES = { laterne: ['stehend', 'stange', 'haengend'], korb: ['aepfel', 'kuerbis', 'korn', 'kohl', 'blumen', 'brot', 'leer'], girlande: ['wimpel', 'blueten', 'laternen'], blumen: [undefined, 'leuchten'], festtafel: [undefined], festbaum: ['blueten', 'ernte'] };
const data = (parts) => JSON.stringify(parts.map((p) => [[...p.m], p.color, p.glow, p.alpha ?? 1]));

test('Jahreszeit einer Szene: vier gelten, alles andere fällt auf', () => {
  const s = JSON.parse(JSON.stringify(PROBE[0])), errors = (season) => validateScene({ ...s, season }).filter((e) => e.path === 'season').map((e) => e.code);
  for (const season of ['spring', 'summer', 'autumn', 'winter']) assert.deepEqual(errors(season), []);
  assert.deepEqual(errors('advent'), ['bad_season']);
});

test('Festschmuck: jede Art und Fassung hat eigene Teile, alle Werte sind endlich, dieselbe Zeit ergibt dasselbe Bild', () => {
  assert.deepEqual(Object.keys(MODES).sort(), [...FEST_PROPS].sort());
  for (const [kind, modes] of Object.entries(MODES)) {
    const seen = new Set();
    for (const mode of modes) for (const glow of [0, 1.4]) {
      const prop = { kind, mode, glow, pos: [3, 20, -4], age: 3, yaw: 0.7 }, parts = sceneParts(prop, { time: 2.3 });
      assert.ok(parts.length > 5 && parts.length < 700, `${kind} ${mode}: ${parts.length}`);
      for (const p of parts) assert.ok([...p.m, ...p.color, p.glow, p.alpha ?? 1].every(Number.isFinite) && p.color.length === 3, `${kind} ${mode}`);
      assert.equal(data(parts), data(sceneParts(prop, { time: 2.3 })));
      seen.add(data(parts));
    }
    assert.ok(seen.size >= modes.length, kind);
  }
});

test('Schmuck leuchtet nur mit glow, Blüten gehen erst mit der Zeit auf', () => {
  const shine = (prop) => sceneParts({ pos: [0, 0, 0], age: 9, ...prop }, { time: 1 }).filter((p) => p.add).length;
  for (const p of [{ kind: 'laterne' }, { kind: 'girlande', mode: 'laternen' }, { kind: 'girlande', mode: 'blueten' }, { kind: 'festbaum' }]) { assert.equal(shine({ ...p, glow: 0 }), 0); assert.ok(shine({ ...p, glow: 1 }) > 0, p.kind); }
  const open = (age) => shine({ kind: 'blumen', mode: 'leuchten', age, count: 30 });
  assert.equal(open(0), 0);
  assert.ok(open(1) > 0 && open(1) < open(3));
  assert.equal(open(3), 30);
});

test('prost bleibt im Sitzen und hebt nur den Arm, reigen hält beim Gehen', () => {
  const low = (gesture) => Math.min(...actorParts({ slot: 1, pos: [0, 0, 0], yaw: 0, gesture }).map((p) => p.m[13])), high = (gesture) => Math.max(...actorParts({ slot: 1, pos: [0, 0, 0], yaw: 0, gesture }).map((p) => p.m[13]));
  const sit = { kind: 'sit', age: 5 };
  for (const age of [0, 0.1, 0.5, 1.5, 2.5, 5]) assert.ok(Math.abs(high({ kind: 'prost', age }) - high(sit)) < 0.12, `Kopf bei ${age}`);
  for (const age of [0, 5]) assert.ok(Math.abs(low({ kind: 'prost', age }) - low(sit)) < 0.02, `Haltung bei ${age}`);
  const scenes = allScenes(PROBE), scene = { ...JSON.parse(JSON.stringify(PROBE[0])), id: 'probe.reigen', beats: [{ camera: { shot: 'alle', on: ['ich'] }, gesture: { ich: 'reigen' }, move: { ich: ['ich', [3, 0, 0]] } }] };
  const state = sceneWorld(scene, { scenes: [...scenes, scene] }), w = open(state, { scenes: [...scenes, scene] });
  const c = compileScene(scene, sceneEnv({ world: w.world, anchor: w.anchor, records: state.records, actors: state.actors, actorId: w.ids[0] })), mid = sceneAt(c, 0, c.beats[0].dur * 0.5).figures.find((f) => f.id === 'ich');
  assert.equal(mid.gesture?.kind, 'reigen');
  assert.equal(mid.moving, true);
});

test('Bildprüfung: wer in Blöcken, Gegenständen oder einer anderen Figur steht, fällt auf', () => {
  const near = (more) => ({ ...JSON.parse(JSON.stringify(PROBE[0])), id: 'probe.steckt', blocks: undefined, props: undefined, choice: undefined, beats: [{ camera: { shot: 'fest', at: ['spawn.1', [0, 3, 6]], look: ['spawn.1', [0, 1, 0]] } }],
    place: 'lindhain', cast: { ich: { at: ['market', [0, 0, 0]] }, du: { at: ['market', [-2, 0, 0]] } }, ...more });
  const hints = (raw) => {
    const scene = JSON.parse(JSON.stringify({ ...raw, beats: [{ camera: { shot: 'fest', at: ['market', [0, 3, 6]], look: ['market', [0, 1, 0]] } }] })), scenes = [...allScenes(PROBE), scene], state = sceneWorld(scene, { scenes }), w = open(state, { scenes });
    assert.deepEqual(validateScene(scene, sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks, scenes })), []);
    return [...new Set(bildHinweise(compileScene(scene, sceneEnv({ world: w.world, anchor: w.anchor, raycast: (o, d, m) => raycast(w.world, o, d, m), records: state.records, actors: state.actors, actorId: w.ids[0] }))).map((h) => h.text).filter((t) => /steckt|ineinander/.test(t)))];
  };
  assert.deepEqual(hints(near()), []);
  assert.deepEqual(hints(near({ blocks: { heu: { at: 'market', cells: [[0, 0, 0]], show: 'block.hay' } } })), ['„ich“ steckt in block.hay']);
  assert.deepEqual(hints(near({ props: { brett: { kind: 'tafel', at: ['market', [-2, 0, 0]] } } })), ['„du“ steckt im Gegenstand „brett“']);
  assert.deepEqual(hints(near({ cast: { ich: { at: 'market' }, du: { at: ['market', [0.2, 0, 0]] } } })), ['„du“ und „ich“ stehen ineinander']);
});
