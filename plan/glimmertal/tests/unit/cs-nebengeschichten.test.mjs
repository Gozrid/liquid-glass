// Cutscenes, Stufe I: Gegenstände für die Nebengeschichten, Schnur und gleitendes Leuchten. Vertrag: technik.md 17.6.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, open } from '../szenen/welt.mjs';

const { SCENE_PROPS, PARTICLES, sceneParts } = await import(mod('glimmer/render/props/scene.js'));
const { allScenes, sceneRefs } = await import(mod('glimmer/scene/list.js'));
const { validateScene, whenHolds } = await import(mod('glimmer/scene/format.js'));
const { compileScene, sceneAt } = await import(mod('glimmer/scene/timeline.js'));
const { sceneEnv } = await import(mod('glimmer/scene/setting.js'));
const { SIDE_STORIES } = await import(mod('glimmer/content/people/folgejahr.js'));

const NEW = ['drachen', 'angel', 'wagen', 'schrift', 'schale', 'blume', 'biene'];
const parts = (kind, more = {}, time = 2) => sceneParts({ id: 'p', kind, pos: [1, 2, 3], age: 3, yaw: 0, vel: [0, 0, 0], ...more }, { time });
const sound = (list) => list.every((p) => p.m.length === 16 && [...p.m].every(Number.isFinite) && p.color.every(Number.isFinite));

test('neue Gegenstände und Nebel zeichnen sich und hängen nur von der Zeit ab', () => {
  for (const kind of NEW) {
    assert.ok(SCENE_PROPS.includes(kind), kind);
    const a = parts(kind), b = parts(kind);
    assert.ok(a.length > 3 && sound(a), kind);
    assert.deepEqual(a.map((p) => [...p.m]), b.map((p) => [...p.m]), kind);
  }
  assert.ok(PARTICLES.includes('nebel') && sound(sceneParts({ kind: 'teilchen', mode: 'nebel', pos: [0, 0, 0], age: 0.1 }, { time: 1 })));
});

test('Spielarten: Schrift erscheint nacheinander, Schalen leeren sich, der Wagen trägt eine Laterne, die Karte wächst nach oben', () => {
  assert.ok(parts('schrift', { age: 0.2, count: 10 }).length < parts('schrift', { age: 5, count: 10 }).length);
  assert.ok(parts('schale', { mode: 'leer' }).length < parts('schale').length);
  assert.ok(parts('wagen').length < parts('wagen', { glow: 1 }).length);
  const top = (list) => Math.max(...list.map((p) => p.m[13]));
  assert.ok(top(parts('karte', { mode: 'oben' })) > top(parts('karte')) + 0.4);
});

test('Schnur und gleitendes Leuchten: Format, Zeitleiste und Bild', () => {
  const scene = (props, more) => ({ id: 'probe.schnur', name: 'Schnur', place: 'lindhain', after: { side: 'pim' }, cast: { eins: { at: 'market' }, zwei: { at: ['market', [2, 0, 0]] } },
    beats: [{ camera: { shot: 'alle', on: ['eins', 'zwei'] }, time: 4, props }, { time: 1, ...more }] });
  const s = scene({ drachen: { kind: 'drachen', at: ['market', [0, 6, 0]], tie: ['eins', [0, 1, 0]] }, beet: { kind: 'blume', at: 'market', glow: [0, 1], time: 2 } }, { props: { drachen: { tie: null } } });
  const world = sceneWorld(s), w = open(world), refs = sceneRefs({ anchors: w.anchors, places: w.setting.places, blocks: w.blocks });
  assert.deepEqual(validateScene(s, refs), []);
  assert.ok(validateScene(scene({ d: { kind: 'drachen', at: 'market', tie: 'nirgends' } }), refs).some((e) => e.path === 'beats[0].props.d.tie'));
  assert.ok(validateScene(scene({ d: { kind: 'blume', at: 'market', glow: [0, 9] } }), refs).some((e) => e.path === 'beats[0].props.d.glow'));
  const c = compileScene(s, sceneEnv({ world: w.world, anchor: w.anchor, records: world.records, actors: world.actors, actorId: w.ids[0] }));
  const at = (i, t) => Object.fromEntries(sceneAt(c, i, t).props.map((p) => [p.id, p]));
  assert.equal(at(0, 1).drachen.tie[1], at(0, 1).drachen.pos[1] - 5);
  assert.deepEqual([at(0, 0).beet.glow, at(0, 1).beet.glow, at(0, 3).beet.glow, at(1, 0.5).beet.glow], [0, 0.5, 1, 1]);
  assert.equal(at(1, 0.5).drachen.tie ?? null, null);
  const free = sceneParts(at(1, 0.5).drachen, { time: 1 }).length;
  assert.ok(sceneParts({ ...at(1, 0.5).drachen, tie: [0, 0, 0] }, { time: 1 }).length > free);
});

test('jede Nebengeschichte endet mit genau einer eigenen Szene', () => {
  const all = allScenes([]).filter((s) => s.after?.side), people = SIDE_STORIES.map((s) => s.personId);
  const other = all.filter((s) => s.when?.chosen), mine = all.filter((s) => !s.when?.chosen);
  assert.deepEqual(mine.map((s) => s.after.side).sort(), [...people].sort());
  assert.equal(mine.length, 12);
  // Jorins Linden stehen, wo beide sie haben wollten (G22): Je Welt gilt genau eine der beiden Szenen
  assert.deepEqual(other.map((s) => s.id), ['neben.jorin.hof']);
  for (const choice of [undefined, 'dorf', 'hof']) {
    const records = { sideStory: { jorin: { step: 'erledigt', done: [], ...(choice ? { choice } : {}) } } };
    assert.deepEqual(all.filter((s) => s.after.side === 'jorin' && whenHolds(s.when, records)).map((s) => s.id), [choice === 'hof' ? 'neben.jorin.hof' : 'neben.jorin'], String(choice));
  }
  for (const s of mine) {
    assert.equal(s.id, `neben.${s.after.side}`);
    assert.ok(s.cast[s.after.side], `${s.id}: die Person spielt mit`);
    // Wer gerade nicht im Dorf unterwegs ist, hat im Spiel keinen Platz: Bewohner brauchen einen eigenen
    for (const [id, c] of Object.entries(s.cast)) if (!['ich', 'du', 'eins', 'zwei'].includes(id)) assert.ok(c.at, `${s.id}: ${id} hat einen Platz`);
  }
  assert.equal(new Set(mine.map((s) => s.name)).size, 12);
});
