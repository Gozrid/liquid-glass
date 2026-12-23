// cs-altwald.test.mjs — Szenen des Altwalds (Cutscenes C, S08 bis S11): beide Spielweisen, eine vorher überbaute Schlucht, der Riss im Schrein.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, open } from '../szenen/welt.mjs';

const { allScenes } = await import(mod('glimmer/scene/list.js'));
const { compileScene, sceneAt, blockOverlay } = await import(mod('glimmer/scene/timeline.js'));
const { sceneEnv } = await import(mod('glimmer/scene/setting.js'));
const { ALTWALD_BRIDGE_OFFSETS } = await import(mod('glimmer/content/places/altwald.js'));
const scene = (id) => allScenes().find((s) => s.id === id);
const build = (id, peaceful = true, edit = null) => {
  const state = sceneWorld(scene(id), { peaceful });
  if (edit) edit(state);
  const w = open(state);
  return { w, c: compileScene(scene(id), sceneEnv({ world: w.world, anchor: w.anchor, records: state.records, actors: state.actors, actorId: w.ids[0], people: [] })) };
};
const texts = (c) => c.beats.filter((b) => !b.off && b.text).map((b) => b.text.text);

test('S09: Planken erscheinen eine nach der anderen vom Hofufer aus', () => {
  const { w, c } = build('altwald.bruecke'), mark = w.anchor('altwald', 'bruecke'), i = c.beats.findIndex((b) => b.builds.bruecke), open9 = (t) => blockOverlay(sceneAt(c, i, t)).filter(([, id]) => id === 'block.air').map(([p]) => p[0] - mark[0]);
  assert.equal(open9(0).length, 9);
  const counts = Array.from({ length: 60 }, (_, k) => open9(k * 0.1).length);
  assert.ok(counts.every((n, k) => k === 0 || counts[k - 1] - n <= 1), counts.join());
  assert.equal(counts.at(-1), 0);
  assert.ok(open9(2.5).every((x) => x <= -4), 'zuerst die Seite am Hof');
});

test('S09: Wer die Schlucht vorher überbaut hat, behält das Eigene im Bild', () => {
  const place = (cells) => (state) => {
    const w = open(state), m = w.anchor('altwald', 'bruecke');
    const out = w.sim.submitAction({ actorId: w.ids[0], actionId: 999, kind: 'pruefung.setzen', payload: { blocks: cells.map((o) => ({ pos: o.map((v, i) => v + m[i]), blockId: 'block.cobble' })) } });
    assert.equal(out.result.accepted, true);
    Object.assign(state, JSON.parse(JSON.stringify(w.sim.readState())));
  };
  const part = build('altwald.bruecke', true, place(ALTWALD_BRIDGE_OFFSETS.slice(0, 4))).c, full = build('altwald.bruecke', true, place(ALTWALD_BRIDGE_OFFSETS)).c;
  assert.equal(blockOverlay(sceneAt(part, 0, 0)).length, 5);
  assert.equal(blockOverlay(sceneAt(full, 0, 0)).length, 0);
  for (const c of [part, full]) { assert.equal(c.warnings, undefined); assert.equal(texts(c).length, 1); }
});

test('S10 und S11: Der Wächter spricht im friedlichen Weg und mit Gefahren passend, sonst bleibt alles gleich', () => {
  for (const id of ['altwald.erwachen', 'altwald.vogelrufe']) {
    const calm = texts(build(id, true).c), fight = texts(build(id, false).c);
    assert.equal(calm.length, 3, id);
    assert.equal(fight.length, 3, id);
    assert.equal(calm.filter((t) => fight.includes(t)).length, 2, id);
  }
  assert.ok(texts(build('altwald.vogelrufe', false).c).every((t) => !t.includes('Verbinden')), 'nach dem Kampf keine Antwort voraussetzen');
});

test('S10 und S11: Der Riss ist im Bauplan wirklich eine leere Zelle, S10 endet davor, S11 überquert ihn', () => {
  const a = build('altwald.erwachen'), m = a.w.anchor('altwald', 'waechter'), at = (x, y, z) => a.w.world.getBlock(m[0] + x, m[1] + y, m[2] + z);
  assert.deepEqual([at(-1, 0, 1), at(-2, 1, 1), at(-2, 2, 1)], ['block.log', 'block.air', 'block.log']);
  const end = (c, i) => { const p = sceneAt(c, i, c.beats[i].dur).props.find((x) => x.id === 'rechts'); return p.path.at(-1)[1] - m[1]; };
  assert.ok(end(a.c, a.c.beats.findIndex((b) => b.props.rechts)) < 1.3);
  const { c } = build('altwald.vogelrufe');
  assert.ok(end(c, c.beats.findIndex((b) => b.props?.rechts)) > 3.5);
});
