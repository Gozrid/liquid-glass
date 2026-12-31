// Cutscenes H: die vier Festszenen im Jahr danach. Auslöser, Fest danach, zweites Jahr, Welt unverändert (technik.md 17.2, 17.8).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { sceneWorld, playedWorld, open } from '../szenen/welt.mjs';
import { FORMATE, bildHinweise } from '../szenen/sicht.js';

const load = (file) => import(mod(`glimmer/${file}`));
const { allScenes } = await load('scene/list.js');
const { isStop } = await load('scene/format.js');
const { compileScene } = await load('scene/timeline.js');
const { sceneEnv } = await load('scene/setting.js');
const { raycast } = await load('world/collision.js');
const { tickAt } = await load('sim/clock.js');
const { villageFestival } = await load('sim/village.js');
const { FESTIVALS_AFTER } = await load('content/people/index.js');

const FESTE = { 'fest.fruehling': ['spring', 12], 'fest.sommer': ['summer', 26], 'fest.herbst': ['autumn', 40], 'fest.winter': ['winter', 54] };
const YEAR = 56, scenes = allScenes(), byId = (id) => scenes.find((s) => s.id === id), clone = (v) => JSON.parse(JSON.stringify(v));
let n = 0;
const act = (w, i, kind, payload = {}) => w.sim.submitAction({ actorId: w.ids[i], actionId: ++n + 2e6, kind, payload }).result;
/** Derselbe Stand an einem anderen Tag, beide bleiben, wo sie sind. */
function onDay(state, day, hour = day % 56 === 54 ? 19 : 12) {
  const next = clone(state);
  next.clock.tick = tickAt(day, hour); next.lastActions = {};
  for (const key of ['calendar', 'farmday', 'tradeday']) next.records[key] = { main: { day } };
  return next;
}
const dueIn = (state) => { const w = open(state, { scenes }); return w.scene.due(w.sim.readState(), w.village); };
/** Spielt die fällige Szene zu Ende. */
function playThrough(w, id) {
  assert.equal(act(w, 0, 'scene.start', { sceneId: id, who: w.ids }).accepted, true, id);
  const main = () => w.sim.readState().records.scene.main ?? null, { run } = main();
  for (const i of [0, 1]) act(w, i, 'scene.ready', { run, stage: 'da' });
  for (let k = 0; main() && k < 40; k += 1) { const { beat } = main(); act(w, 0, 'scene.next', { run, beat }); if (isStop(byId(id).beats[beat], byId(id))) act(w, 1, 'scene.next', { run, beat }); }
  assert.equal(main(), null, id);
}

test('vier Feste, vier Szenen: jede zu ihrer Jahreszeit, mit eigenem Bild und nur am eigenen Festtag fällig', () => {
  assert.deepEqual(scenes.filter((s) => s.after.festival).map((s) => [s.id, s.after.festival]).sort(), Object.entries(FESTE).map(([id, [season]]) => [id, season]).sort());
  for (const [id, [season, day]] of Object.entries(FESTE)) {
    const s = byId(id), state = sceneWorld(s);
    assert.equal(s.season, season);
    assert.equal(dueIn(state), id);
    for (const d of [day - 1, day + 1]) assert.equal(dueIn(onDay(state, d)), null, `${id} am Tag ${d}`);
    assert.equal(dueIn(onDay(state, day, 9)), null, `${id} vor der Festzeit`);
    const still = clone(state);
    delete still.records.villageFestival;
    assert.equal(dueIn(still), null, `${id} vor dem gemeinsamen Moment (G21)`);
    const away = clone(state);
    for (const a of Object.values(away.actors)) a.pos = [a.pos[0] + 30, a.pos[1], a.pos[2]];
    assert.equal(dueIn(away), null, `${id} weit weg vom Platz`);
  }
  for (const key of [(s) => s.sky.hour, (s) => Object.values(s.props).map((p) => `${p.kind}${p.mode ?? ''}`).sort().join()]) assert.equal(new Set(Object.keys(FESTE).map((id) => key(byId(id)))).size, 4);
});

test('Vor dem Finale spielt kein Fest eine Szene', () => {
  const early = playedWorld('daemmermoor', null), market = open(early, { scenes }).village.marketAt();
  for (const a of Object.values(early.actors)) a.pos = [market[0] + 0.5, market[1], market[2] + 0.5];
  early.records.scene = { meta: { run: 0, known: scenes.map((s) => s.id).sort() } };
  for (const [id, [, day]] of Object.entries(FESTE)) {
    const state = onDay(early, day), w = open(state, { scenes });
    assert.ok(villageFestival(state.clock.tick, state.records), `Fest am Tag ${day}`);
    assert.equal(w.scene.holds(byId(id), w.sim.readState(), w.village), false, id);
  }
});

test('Nach der Szene läuft das Fest wie immer, im Jahr darauf spielt sie nicht noch einmal', () => {
  for (const [id, [season, day]] of Object.entries(FESTE)) {
    const w = open(sceneWorld(byId(id)), { scenes }), before = clone(w.sim.readState());
    playThrough(w, id);
    const after = clone(w.sim.readState());
    assert.equal(after.records.sceneSeen[id].how, 'gespielt');
    assert.deepEqual(after.blockEdits, before.blockEdits);
    for (const key of ['story', 'inventory', 'villageFestival', 'villageReputation']) assert.deepEqual(after.records[key], before.records[key], `${id}: ${key}`);
    assert.equal(w.scene.due(w.sim.readState(), w.village), null);
    assert.equal(act(w, 1, 'village.festival').reason, 'not_needed', `${id}: schon mitgefeiert`);
    const done = clone(w.sim.readState());
    assert.deepEqual(done.records.story.folgejahr.done.filter((m) => m === FESTIVALS_AFTER[season].marker), [FESTIVALS_AFTER[season].marker]);
    const next = open(onDay(done, day + YEAR), { scenes });
    assert.ok(villageFestival(tickAt(day + YEAR, season === 'winter' ? 19 : 12), done.records)?.after, `${id}: Fest im zweiten Jahr`);
    assert.equal(next.scene.due(next.sim.readState(), next.village), null, `${id}: im zweiten Jahr`);
    for (const i of [0, 1]) assert.equal(act(next, i, 'village.festival').accepted, true, `${id}: mitfeiern im zweiten Jahr`);
    assert.equal(next.scene.due(next.sim.readState(), next.village), null, `${id}: auch nach dem gemeinsamen Moment nicht`);
  }
});

test('Übersprungen gilt wie gesehen, ein Fest ohne Besuch holt die Szene ein Jahr später nach', () => {
  for (const [id, [, day]] of Object.entries(FESTE)) {
    const state = sceneWorld(byId(id)), w = open(state, { scenes });
    act(w, 0, 'scene.start', { sceneId: id, who: w.ids });
    const { run } = w.sim.readState().records.scene.main;
    for (const i of [0, 1]) act(w, i, 'scene.skip', { run, on: true });
    assert.equal(w.sim.readState().records.sceneSeen[id].how, 'uebersprungen');
    assert.equal(dueIn(onDay(w.sim.readState(), day + YEAR)), null);
    // Im ersten Jahr kam nur eine: keine Szene. Ein Jahr später feiern beide
    const later = onDay(state, day + YEAR), { thread } = later.records.ability;
    later.records.villageFestival = {};
    delete later.records.ability.thread;                   // ohne Faden kommt der Moment auch am Lichterabend mit dem zweiten Beitrag
    const g = open(later, { scenes });
    assert.ok(thread);
    assert.equal(act(g, 0, 'village.festival').accepted, true);
    assert.equal(g.scene.due(g.sim.readState(), g.village), null, `${id}: mit nur einem Beitrag`);
    assert.equal(act(g, 1, 'village.festival').accepted, true);
    assert.equal(g.scene.due(g.sim.readState(), g.village), id);
  }
});

test('Welt aus einer älteren Fassung: gefeierte Feste stehen als alt im Tagebuch, die übrigen spielen noch', () => {
  const w = open(sceneWorld(byId('fest.fruehling')), { scenes });
  const old = clone(w.sim.readState());
  old.records.villageFestival = Object.fromEntries(Object.entries(old.records.villageFestival).map(([id, { year, day }]) => [id, { year, day }]));      // Vermerk wie in 1.1, ohne by
  delete old.records.scene; delete old.records.sceneSeen; old.lastActions = {};
  const later = open(old, { scenes });
  act(later, 0, 'scene.sync');
  const seen = later.sim.readState().records.sceneSeen;
  assert.equal(seen['fest.fruehling'].how, 'alt');
  for (const id of ['fest.sommer', 'fest.herbst', 'fest.winter']) assert.equal(seen[id], undefined, id);
  assert.equal(later.scene.due(later.sim.readState(), later.village), null);
  const summer = open(onDay(later.sim.readState(), 26), { scenes });
  for (const i of [0, 1]) assert.equal(act(summer, i, 'village.festival').accepted, true);
  assert.equal(summer.scene.due(summer.sim.readState(), summer.village), 'fest.sommer');
});

test('Alle Gäste des Festes sind im Bild, niemand steckt in Möbeln oder einer anderen Figur', () => {
  for (const id of Object.keys(FESTE)) {
    const s = byId(id), state = sceneWorld(s), w = open(state, { scenes });
    assert.equal(Object.keys(s.cast).length, 14, `${id}: beide und alle zwölf aus Lindhain`);
    const c = compileScene(s, sceneEnv({ world: w.world, anchor: w.anchor, raycast: (o, d, m) => raycast(w.world, o, d, m), records: state.records, actors: state.actors, actorId: w.ids[0] }));
    assert.deepEqual(bildHinweise(c, { formate: FORMATE }).map((h) => h.text), [], id);
  }
});
