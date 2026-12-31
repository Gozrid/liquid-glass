// cs-regeln.test.mjs — Szenen: Auslöser, Zustimmung, Ortswechsel, Wiederaufnahme und Gedächtnis (sim/scenes.js, technik.md 17.8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, playedWorld, open, hashState } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';

const { allScenes } = await import(mod('glimmer/scene/list.js'));
const { nextBeat } = await import(mod('glimmer/scene/format.js'));
const { compileScene } = await import(mod('glimmer/scene/timeline.js'));
const { sceneEnv } = await import(mod('glimmer/scene/setting.js'));

let n = 0;
const game = (state, scenes) => {
  const w = open(state, { scenes }), [a, b] = w.ids;
  const act = (actorId, kind, payload = {}) => w.sim.submitAction({ actorId, actionId: ++n + 1e6, kind, payload }).result;
  const read = () => w.sim.readState(), due = () => w.scene.due(read(), w.village);
  return { ...w, a, b, act, read, due, main: () => read().records.scene?.main ?? null, seen: (id) => read().records.sceneSeen?.[id] ?? null };
};
const simple = (over = {}) => ({ id: 'p.eins', name: 'Eins', place: 'altwald', after: { chapter: 'altwald', step: 'schrein' }, cast: { ich: {}, du: {} },
  beats: [{ camera: { shot: 'alle', on: ['ich', 'du'] }, time: 1 }, { text: 'Hallo.' }, { time: 1 }], ...over });

test('Ablauf: Abschnitte ohne Text rücken mit einer Meldung vor, Text erst mit beiden, danach endet die Szene', () => {
  const s = simple(), g = game(sceneWorld(s, { scenes: [s] }), [s]);
  assert.equal(g.due(), 'p.eins');
  assert.equal(g.act(g.a, 'scene.start', { sceneId: 'p.eins', who: [g.a, g.b] }).accepted, true);
  const m = g.main();
  assert.deepEqual([m.beat, m.open, m.far, m.run], [0, false, false, 1]);
  assert.equal(g.due(), null, 'während einer Szene ist keine fällig');
  assert.equal(g.act(g.a, 'scene.next', { run: 1, beat: 0 }).reason, 'not_ready');
  g.act(g.a, 'scene.ready', { run: 1, stage: 'da' });
  assert.equal(g.main().open, false);
  g.act(g.b, 'scene.ready', { run: 1, stage: 'da' });
  assert.equal(g.main().open, true);
  assert.equal(g.act(g.b, 'scene.next', { run: 1, beat: 0 }).accepted, true);
  assert.equal(g.act(g.a, 'scene.next', { run: 1, beat: 0 }).reason, 'not_needed');
  g.act(g.a, 'scene.next', { run: 1, beat: 1 });
  assert.deepEqual([g.main().beat, g.main().next], [1, [g.a]]);
  g.act(g.a, 'scene.next', { run: 1, beat: 1 });
  assert.equal(g.main().beat, 1, 'zweimal dieselbe Stimme reicht nicht');
  g.act(g.b, 'scene.next', { run: 1, beat: 1 });
  assert.equal(g.main().beat, 2);
  g.act(g.b, 'scene.next', { run: 1, beat: 2 });
  assert.equal(g.main(), null);
  assert.equal(g.seen('p.eins').how, 'gespielt');
  assert.equal(g.due(), null, 'jede Szene spielt einmal');
});

test('Überspringen braucht beide und lässt sich zurücknehmen, allein und ohne Zustimmung reicht eine', () => {
  const s = simple(), g = game(sceneWorld(s, { scenes: [s] }), [s]);
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  g.act(g.a, 'scene.skip', { run: 1, on: true });
  assert.deepEqual(g.main().skip, [g.a]);
  g.act(g.a, 'scene.skip', { run: 1, on: false });
  g.act(g.b, 'scene.skip', { run: 1, on: true });
  assert.deepEqual(g.main().skip, [g.b]);
  g.act(g.a, 'scene.skip', { run: 1, on: true });
  assert.equal(g.seen(s.id).how, 'uebersprungen');
  const solo = game(sceneWorld(s, { scenes: [s] }), [s]);
  solo.act(solo.a, 'scene.start', { sceneId: s.id, who: [solo.a] });
  assert.equal(solo.act(solo.b, 'scene.skip', { run: 1, on: true }).reason, 'locked');
  solo.act(solo.a, 'scene.skip', { run: 1, on: true });
  assert.equal(solo.seen(s.id).how, 'uebersprungen');
  const q = simple({ agree: false }), h = game(sceneWorld(q, { scenes: [q] }), [q]);
  h.act(h.a, 'scene.start', { sceneId: q.id, who: [h.a, h.b] });
  h.act(h.b, 'scene.skip', { run: 1, on: true });
  assert.equal(h.main(), null);
});

test('Weit weg: erst beide dunkel, dann stehen beide getrennt am Szenenort, niemand steckt in einem Block', () => {
  const s = simple({ cast: { ich: { at: 'story-stein' }, du: {} } }), start = sceneWorld(s, { scenes: [s] }), g = game(start, [s]);
  const spot = g.anchor('altwald', 'story-stein'), home = g.anchor('lindhain', 'market').map((v, i) => v + (i === 0 ? 3 : 0));
  g.act(g.a, 'pruefung.setzen', { move: { [g.a]: [home[0] + 0.5, home[1], home[2] + 0.5] }, flush: true });
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  assert.equal(g.main().far, true);
  assert.equal(g.act(g.a, 'scene.ready', { run: 1, stage: 'da' }).reason, 'not_ready');
  g.act(g.a, 'scene.ready', { run: 1, stage: 'dunkel' });
  assert.equal(g.main().moved, false);
  const partner = g.read().actors[g.b].pos;
  g.act(g.b, 'scene.ready', { run: 1, stage: 'dunkel' });
  assert.equal(g.main().moved, true);
  const { [g.a]: p, [g.b]: q } = g.read().actors;
  assert.ok(Math.hypot(p.pos[0] - spot[0], p.pos[2] - spot[2]) < 6);
  assert.deepEqual(q.pos, partner, 'wer nah genug steht, bleibt stehen');
  assert.ok(Math.hypot(p.pos[0] - q.pos[0], p.pos[2] - q.pos[2]) > 0.9);
});

test('Wiederaufnahme: neuer Durchlauf ab dem Anfang des laufenden Abschnitts, alte Meldungen gelten nicht mehr', () => {
  const s = simple(), g = game(sceneWorld(s, { scenes: [s] }), [s]);
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  for (const id of [g.a, g.b]) g.act(id, 'scene.ready', { run: 1, stage: 'da' });
  g.act(g.a, 'scene.next', { run: 1, beat: 0 });
  g.act(g.a, 'scene.next', { run: 1, beat: 1 });
  // Der Stand reist als Weltdatei: Die andere eröffnet die Welt
  const again = game(JSON.parse(JSON.stringify(g.read())), [s]);
  assert.equal(again.act(again.b, 'scene.resume', { who: [again.a, again.b] }).accepted, true);
  assert.deepEqual([again.main().run, again.main().beat, again.main().next, again.main().open], [2, 1, [], false]);
  assert.equal(again.act(again.a, 'scene.next', { run: 1, beat: 1 }).reason, 'not_needed');
  assert.equal(again.act(again.a, 'scene.fail', { run: 2 }).accepted, true);
  assert.equal(again.seen(s.id).how, 'fehler');
  assert.equal(again.main(), null);
});

test('Welt ohne Szenenstand: Vergangenes steht als alt im Gedächtnis und spielt nicht, Künftiges spielt', () => {
  const later = simple({ id: 'p.spaeter', after: { chapter: 'altwald', step: 'waechter' } }), s = simple(), next = simple({ id: 'p.kette', after: { scene: 'p.eins' } }), all = [s, next, later];
  const g = game(playedWorld('altwald', 'schrein'), all);
  assert.equal(g.due(), null);
  assert.equal(g.act(g.a, 'scene.sync').accepted, true);
  assert.equal(g.seen('p.eins').how, 'alt');
  assert.equal(g.seen('p.kette').how, 'alt', 'wer an einer alten Szene hängt, ist auch alt');
  assert.equal(g.seen('p.spaeter'), null);
  assert.equal(g.due(), null);
  assert.equal(g.act(g.a, 'scene.sync').reason, 'not_needed');
});

test('Eine spätere Fassung bringt Szenen mit: sie gelten ab jetzt, nicht rückwirkend', () => {
  const s = simple(), neu = simple({ id: 'p.neu' }), g = game(sceneWorld(s, { scenes: [s] }), [s, neu]);
  assert.equal(g.due(), 'p.eins');
  g.act(g.a, 'scene.sync');
  assert.equal(g.seen('p.neu').how, 'alt');
  assert.equal(g.due(), 'p.eins');
  g.act(g.a, 'scene.sync', { off: true });
  assert.equal(g.seen('p.eins').how, 'aus');
  assert.equal(g.due(), null);
});

test('Jeder Auslöser: in seiner Prüfwelt fällig, in der Welt davor nicht', () => {
  const list = [
    ['world', { world: 'neu' }, 'weidenhang'], ['region', { region: 'altwald' }, 'altwald'], ['inseln', { region: 'himmelsinseln' }, 'himmelsinseln'], ['festival', { festival: 'autumn' }, 'lindhain'],
    ['side', { side: 'hedda' }, 'lindhain'], ['chapter', { chapter: 'finale', step: 'abspann' }, 'himmelsinseln'], ['jahr', { chapter: 'folgejahr', step: 'jahr' }, 'lindhain'],
  ];
  const early = game(playedWorld(null, null, { day: 1 }), []);
  for (const [name, after, place] of list) {
    const s = simple({ id: `p.${name}`, after, place }), kid = simple({ id: `p.${name}.dann`, after: { scene: s.id }, place }), all = [s, kid];
    const g = game(sceneWorld(s, { scenes: all }), all);
    assert.equal(g.due(), s.id, name);
    assert.equal(g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] }).accepted, true, name);
    g.act(g.a, 'scene.fail', { run: 1 });
    assert.equal(g.due(), kid.id, `${name}: Szene direkt danach`);
    if (name !== 'world') assert.equal(g.scene.holds(s, early.read(), early.village), false, `${name}: gilt nicht von Anfang an`);
    assert.equal(game(sceneWorld(kid, { scenes: all }), all).due(), kid.id, `${name}: Prüfwelt der Folgeszene`);
  }
});

test('Umarmung: beginnt kurz nach der gemeinsamen Geste, höchstens einmal am Tag', () => {
  const s = simple({ id: 'p.arm', after: { hug: true }, agree: false, repeat: 'tag' }), g = game(sceneWorld(s, { scenes: [s] }), [s]);
  const hug = () => { const tick = g.read().clock.tick; g.act(g.a, 'pruefung.setzen', { records: [{ collection: 'gesture', id: g.a, value: { kind: 'hug', tick, with: g.b } }, { collection: 'gesture', id: g.b, value: { kind: 'hug', tick, with: g.a } }], flush: true }); };
  hug();
  assert.equal(g.due(), null);
  for (let i = 0; i < 30; i++) g.sim.step(0.05, {});
  g.sim.flush();
  assert.equal(g.due(), s.id);
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  g.act(g.b, 'scene.skip', { run: 1, on: true });
  hug();
  for (let i = 0; i < 30; i++) g.sim.step(0.05, {});
  g.sim.flush();
  assert.equal(g.due(), null, 'am selben Tag nicht noch einmal');
});

test('Entscheidung: beide müssen dasselbe Richtige wählen, dann rückt die Szene vor und lokale und gemeinsame Abschnitte stimmen überein', () => {
  const scenes = allScenes(PROBE), s = scenes.find((x) => x.id === 'probe.alles'), g = game(sceneWorld(s, { scenes }), scenes);
  const env = () => sceneEnv({ world: g.world, anchor: g.anchor, records: g.read().records, actorId: g.a, actors: g.read().actors, people: g.village.peopleAt(g.read().clock.tick) });
  const local = compileScene(s, env()).beats.map((b, i) => (b.off ? -1 : i)).filter((i) => i >= 0);
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  for (const stage of ['dunkel', 'da']) for (const id of [g.a, g.b]) g.act(id, 'scene.ready', { run: 1, stage });
  const walked = [];
  for (let guard = 0; g.main() && guard < 60; guard++) {
    const { beat } = g.main();
    if (walked.at(-1) !== beat) walked.push(beat);
    const c = s.beats[beat].choice;
    if (c && !g.read().records.story.altwald.encounter?.calm) {
      assert.equal(g.act(g.a, 'scene.next', { run: 1, beat }).reason, 'not_ready');
      const agree = (id, choice) => g.act(id, 'story.agree', { chapterId: c.chapter, stepId: c.step, purpose: 'riddle', choice });
      for (const id of [g.a, g.b]) assert.equal(agree(id, 'trennen').accepted, true, 'Stimme zählt am Szenenort');
      assert.deepEqual(g.read().records.story.altwald.encounter.wrong, { choice: 'trennen', n: 1 });
      for (const id of [g.a, g.b]) assert.equal(agree(id, 'verbinden').accepted, true);
      assert.deepEqual(g.read().records.story.altwald.encounter.calm, { n: 0 }, 'beantwortet, die Handlung folgt nach der Szene');
      assert.equal(g.read().records.story.altwald.done.includes('waechter'), false);
    }
    g.act(g.a, 'scene.next', { run: 1, beat });
    g.act(g.b, 'scene.next', { run: 1, beat });
  }
  assert.deepEqual(walked, local);
  assert.equal(g.seen(s.id).how, 'gespielt');
  assert.equal(g.due(), 'probe.kurz');
  assert.equal(nextBeat(s, 9, g.read().records), 10);
});

test('Szenen ändern nur ihre eigenen Datensätze: Blöcke, Inventar und Kapitel bleiben gleich', () => {
  const s = simple(), g = game(sceneWorld(s, { scenes: [s] }), [s]), before = g.read();
  g.act(g.a, 'scene.start', { sceneId: s.id, who: [g.a, g.b] });
  g.act(g.a, 'scene.fail', { run: 1 });
  const after = g.read(), strip = (x) => { const y = JSON.parse(JSON.stringify(x)); delete y.records.scene; delete y.records.sceneSeen; delete y.lastActions; delete y.rev; return y; };
  return Promise.all([hashState(strip(before)), hashState(strip(after))]).then(([x, y]) => assert.equal(x, y));
});

test('Der Abspann wartet, solange die letzte Szene fällig ist oder läuft', () => {
  const all = allScenes(), tal = all.find((s) => s.id === 'finale.tal'), g = game(sceneWorld(tal, { scenes: all }), all);
  const ahead = () => g.scene.ahead(g.read(), g.village);
  assert.equal(g.due(), 'finale.tal');
  assert.equal(ahead(), true, 'fällig');
  g.act(g.a, 'scene.start', { sceneId: 'finale.tal', who: [g.a, g.b] });
  assert.equal(g.due(), null);
  assert.equal(ahead(), true, 'läuft: In echter Partie öffnete sich hier der Abspann unter der Szene');
  for (const id of [g.a, g.b]) g.act(id, 'scene.skip', { run: g.main()?.run ?? 0, on: true });
  assert.equal(g.main(), null);
  assert.equal(ahead(), false, 'vorbei');
});
