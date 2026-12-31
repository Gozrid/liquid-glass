// k29 · Der Bogen der Geschichte: G6 Prolog mit Hof, Dorf und Glimmstein am ersten Abend, G5 Gabe am Hof und eine Nacht, H2 Stoff für den Ballon
//   node --test plan/glimmertal/tests/unit/k29.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';
import { atStep, partie } from '../fixtures/geschichte.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { STORY_CHAPTERS, REGIONS, blockTable, storyWorld } = await load('content/catalog.js');
const { validateChapter, withStory } = await load('sim/story.js');
const { tickAt, clockFor } = await load('sim/clock.js');
const { wreckProps } = await load('hof.js');
const { applyDelta } = await load('state.js');
const { decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
const { liftOf } = await load('save/lift.js');
const { default: g6 } = await load('save/content-6/g6.js');
// Oberfläche ohne DOM laden, nur ihre reinen Hilfen (wie k11.test.mjs)
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = coarse;"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  return result;
} });
const { storyReason } = await load('ui/hud.js');
const { giftText, giftUse } = await load('ui/controls.js');
hook.deregister();

const blocks = blockTable();
const saved = (name) => decodeWorld(readFileSync(new URL(`../fixtures/saves/${name}.glimmertal.world`, import.meta.url), 'utf8'), { blocks, validatePlace });
const lifted = (state) => { const delta = liftOf(state); return delta ? applyDelta(state, delta) : state; };
const story = (g, id) => g.st().records.story[id];
const at = (g, day, hour = 9, min = 0) => g.tick(tickAt(day, hour, min));
const heddaDone = { villageQuest: { hedda: { stage: 'completed', day: 1, by: 'a' } } };

// ---------------------------------------------------------------------------
// G6 · Prolog
// ---------------------------------------------------------------------------
test('G6 Reihenfolge: Landung, Saat, Dorf, Glimmstein. Der Text nennt den Hof erst, wenn Hedda ihn überlassen hat', () => {
  const { steps } = STORY_CHAPTERS.prolog;
  assert.deepEqual(steps.map((s) => s.id), ['bruchlandung', 'saat', 'ankunft', 'glimmerfaden', 'frei']);
  assert.deepEqual(steps.filter((s) => s.then).map((s) => [s.id, s.then]), [['glimmerfaden', [{ op: 'grant', abilityId: 'thread' }]]]);
  assert.ok(!/Hof/.test(steps[0].text.both));
  assert.ok(!/bringen lassen/.test(STORY_CHAPTERS.finale.steps.find((s) => s.id === 'start').text.both), 'der Ballon lag schon immer dort');
});

test('G6 Durchlauf: Säen führt weiter, der Glimmstein wartet auf 18 Uhr und gibt dann den Faden', () => {
  const g = partie();
  const [a, b] = g.ids;
  at(g, 1, 10);
  assert.deepEqual(g.solve(), ['ok', 'ok']);
  assert.equal(g.view().id, 'saat');
  assert.equal(g.act(a, 'story.peaceful', { enabled: true }), 'ok');
  assert.equal(g.view().id, 'saat', 'nur Säen zählt');
  assert.deepEqual(g.solve(), ['ok']);
  assert.equal(g.view().id, 'ankunft');
  assert.equal(g.vote(a), 'locked', 'erst Heddas Auftrag');
  g.edit((s) => { s.records.villageQuest = { hedda: { stage: 'completed', day: 1, by: a } }; });
  assert.deepEqual(g.solve(), ['ok', 'ok']);
  assert.equal(g.view().id, 'glimmerfaden');
  const [x, y, z] = g.view().mark;
  g.stand({ [a]: [x, y, z], [b]: [x, y, z + 1] });
  at(g, 1, 17, 59);
  assert.equal(g.vote(a), 'locked');
  const step = STORY_CHAPTERS.prolog.steps.find((s) => s.id === 'glimmerfaden');
  assert.equal(storyReason('locked', { kind: 'story.agree', payload: { chapterId: 'prolog', stepId: 'glimmerfaden', purpose: 'step' }, step, view: g.view() }), 'Noch ist es hell. Ab 18 Uhr geht es hier weiter.');
  assert.ok(!g.st().records.ability?.thread);
  at(g, 1, 18);
  assert.deepEqual([g.vote(a), g.vote(b)], ['ok', 'ok']);
  assert.deepEqual(story(g, 'prolog'), { step: 'frei', done: ['bruchlandung', 'saat', 'ankunft', 'glimmerfaden'] });
  assert.ok(g.st().records.ability.thread);
});

test('G6 Abend: gilt von 18 bis 2 Uhr in jeder Tageslänge', () => {
  for (const length of [10, 14, 20]) for (const [hour, min, out] of [[6, 0, 'locked'], [17, 59, 'locked'], [18, 0, 'ok'], [23, 59, 'ok'], [1, 59, 'ok']]) {
    const g = partie({ records: { ...heddaDone, story: atStep('prolog', 'glimmerfaden') } });
    g.edit((s) => { s.records.world.info.dayLength = length; s.clock.tick = clockFor(length).tickAt(2, hour, min); });
    const [x, y, z] = g.view().mark;
    g.stand({ [g.ids[0]]: [x, y, z], [g.ids[1]]: [x, y, z + 1] });
    assert.equal(g.vote(g.ids[0]), out, `${length} Minuten, ${hour}:${min}`);
  }
});

test('G6 alte Welten: Von jedem Stand aus 1.1 führt der Prolog bis zum Altwald, nichts wird wiederholt', () => {
  const OLD = { bruchlandung: [], glimmerfaden: ['bruchlandung'], ankunft: ['bruchlandung', 'glimmerfaden'], frei: ['bruchlandung', 'glimmerfaden', 'ankunft'] };
  for (const [step, done] of Object.entries(OLD)) {
    const records = { ...heddaDone, story: { ...atStep('prolog', 'bruchlandung'), prolog: { step, done } }, ability: done.includes('glimmerfaden') ? { thread: { from: 'prolog' } } : {} };
    const g = partie({ records });
    g.edit((s) => { const out = g6.run({ state: structuredClone(s) }); for (const r of out?.records ?? []) s.records[r.collection][r.id] = r.value; });
    assert.equal(story(g, 'prolog').step, step === 'glimmerfaden' ? 'saat' : step);
    g.until('altwald', 'auftakt');
    assert.equal(story(g, 'prolog').step, 'frei', step);
    assert.deepEqual(new Set(story(g, 'prolog').done).size, story(g, 'prolog').done.length);
    assert.ok(g.st().records.ability.thread, step);
    if (step === 'ankunft') assert.ok(!story(g, 'prolog').done.includes('saat'), 'wer im Dorf war, geht direkt weiter');
  }
});

test('G6 Umstellung: Die frühe Musterwelt steht danach auf der Saat, ohne die alte Zustimmung, und lässt sich zu Ende spielen', () => {
  const before = saved('tal-frueh-1.1');
  assert.equal(before.records.story.prolog.step, 'glimmerfaden');
  assert.ok(before.records.story.prolog.votes, 'eine hatte schon zugestimmt');
  const after = lifted(before);
  assert.deepEqual(after.records.story.prolog, { step: 'saat', done: ['bruchlandung'] });
  assert.equal(liftOf(after), null, 'ein zweiter Lauf ändert nichts');
  const g = partie({ state: after });
  g.edit((s) => { s.records.villageQuest = { ...s.records.villageQuest, hedda: { stage: 'completed', day: 3, by: g.ids[0] } }; });
  g.until('altwald', 'auftakt');
  assert.ok(g.st().records.ability.thread);
  for (const name of ['tal-mitte-1.1', 'tal-weit-1.1']) {
    const world = saved(name);
    assert.deepEqual(lifted(world).records.story.prolog, world.records.story.prolog, name);
  }
});

test('G6 Wrack: liegt bis zur ersten Saat am Landeplatz und weicht, wo gebaut wird', () => {
  const g = partie();
  const props = () => wreckProps({ records: g.st().records, anchor: g.anchor, world: g.world() });
  const [wreck, ...more] = props();
  assert.equal(more.length, 0);
  assert.deepEqual([wreck.kind, wreck.mode], ['ballon', 'liegen']);
  const spawn = g.anchor('weidenhang', 'spawn.1');
  assert.ok(Math.hypot(wreck.pos[0] - spawn[0], wreck.pos[2] - spawn[2]) < 8);
  g.edit((s) => { s.blockEdits = [...(s.blockEdits ?? []), { pos: wreck.pos.map(Math.floor), blockId: 'block.plank' }]; });
  assert.deepEqual(props(), [], 'kein Ballon in einer Wand');
  g.edit((s) => { s.blockEdits = []; });
  assert.equal(props().length, 1);
  assert.deepEqual([...g.solve(), ...g.solve()], ['ok', 'ok', 'ok']);
  assert.equal(g.view().id, 'ankunft');
  assert.deepEqual(props(), []);
  assert.deepEqual(wreckProps({ records: { story: {} }, anchor: () => null, world: g.world() }), []);
});

// ---------------------------------------------------------------------------
// G5 · Gabe am Hof und eine Nacht
// ---------------------------------------------------------------------------
const PROBE = { altwald: 'form.place', spiegelsee: 'gift.water', kammgebirge: 'gift.stone', daemmermoor: 'gift.light' };
const supplies = { 'block.plank': 40, 'item.cloth': 4, 'block.ore_glimmer': 1 };
const peaceful = { storySettings: { main: { peaceful: true } } };
const gifts = Object.fromEntries(['thread', 'formstab', 'wasserform', 'steinruf', 'lichtsaat'].map((id) => [id, { from: 'probe' }]));

test('G5 Aufbau: probe steht zwischen gabe und heimkehr, die Nacht nur im Dämmermoor', () => {
  for (const [id, kind] of Object.entries(PROBE)) {
    const ids = STORY_CHAPTERS[id].steps.map((s) => s.id);
    assert.deepEqual(ids.slice(ids.indexOf('gabe'), ids.indexOf('frei')), id === 'daemmermoor' ? ['gabe', 'probe', 'nacht', 'heimkehr'] : ['gabe', 'probe', 'heimkehr'], id);
    assert.deepEqual(STORY_CHAPTERS[id].steps.find((s) => s.id === 'probe').when, { op: 'did', kind });
  }
  const places = [...storyWorld().places, ...REGIONS];
  const moor = STORY_CHAPTERS.daemmermoor;
  const broken = (more) => ({ ...moor, steps: moor.steps.map((s) => (s.id === 'nacht' ? { ...s, ...more } : s)) });
  for (const more of [{ agree: 'step' }, { when: { op: 'newDay', days: 2 } }]) assert.throws(() => validateChapter(broken(more), { blocks, places }), { name: 'ChapterError' });
});

test('G5 Durchlauf: Kein Kapitel endet ohne Hof und Dorf, das Finale beginnt frühestens am zweiten Spieltag', () => {
  const g = partie({ items: supplies, records: { ...heddaDone, ...peaceful } });
  const day = () => calendarOfTick(g);
  const seen = {};
  for (let i = 0; i < 80 && g.view().chapterId !== 'finale'; i++) {
    const { chapterId, id } = g.view();
    const { when, mark } = STORY_CHAPTERS[chapterId].steps.find((s) => s.id === id);
    (seen[chapterId] ??= []).push({ id, place: mark.placeId, kind: when?.kind, day: day() });
    assert.deepEqual(g.solve().filter((x) => x !== 'ok'), [], `${chapterId}/${id}`);
  }
  for (const [id, kind] of Object.entries(PROBE)) {
    assert.ok(seen[id].some((s) => s.kind === kind && s.place === 'weidenhang'), `${id}: Hof`);
    assert.ok(seen[id].filter((s) => s.place === 'lindhain').length >= 2, `${id}: Dorf am Anfang und am Ende`);
    assert.ok(seen[id].some((s) => s.place === id), `${id}: Gegend`);
    assert.ok(seen[id].length >= 7, `${id}: ${seen[id].length} Schritte`);
  }
  assert.equal(seen.prolog[0].day, 1);
  assert.equal(day(), 2, 'alles an einem Tag gespielt, das Finale trotzdem erst am zweiten');
});
const calendarOfTick = (g) => clockFor(14).timeOf(g.st().clock.tick).day;

test('G5 Nacht: merkt sich den Tag, wartet auf einen späteren, auch in einer Welt ohne Bettanker', () => {
  const g = partie({ records: { story: atStep('daemmermoor', 'probe'), ability: gifts, ...peaceful } });
  at(g, 5, 20);
  assert.equal(g.act(g.ids[0], 'story.peaceful', { enabled: true }), 'ok');
  assert.equal(g.view().id, 'probe');
  assert.equal(g.deed('gift.light', g.ids[1]), 'ok', 'eine genügt');
  assert.equal(story(g, 'daemmermoor').step, 'nacht');
  assert.equal(story(g, 'daemmermoor').day, 5);
  at(g, 5, 23);
  g.act(g.ids[0], 'story.peaceful', { enabled: true });
  assert.equal(g.view().id, 'nacht', 'derselbe Tag');
  // beide legen sich hin: dieselbe Revision stellt die Uhr auf den Morgen
  const bed = g.anchor('weidenhang', 'bed.1'), at2 = [];
  for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) for (const y of [-1, 0, 1]) { const p = [bed[0] + x, bed[1] + y, bed[2] + z]; if (g.world().getBlock(...p) === 'block.bed') at2.push(p); }
  assert.ok(at2.length >= 2, 'zwei Betten');
  g.stand({ [g.ids[0]]: bed, [g.ids[1]]: bed });
  assert.equal(g.act(g.ids[0], 'rest.start', { pos: at2[0] }), 'ok');
  assert.equal(g.view().id, 'nacht');
  assert.equal(g.act(g.ids[1], 'rest.start', { pos: at2.at(-1) }), 'ok');
  assert.equal(calendarOfTick(g), 6);
  assert.ok(!('day' in story(g, 'daemmermoor')), 'der Vermerk fällt weg');
  assert.equal(g.view().id, 'heimkehr');
});

test('G5 Nacht ohne Bettanker: Der Schritt bleibt nicht stehen', () => {
  const { steps } = STORY_CHAPTERS.daemmermoor;
  const chapter = { format: 2, id: 'daemmermoor', name: 'Moor', steps: steps.slice(steps.findIndex((s) => s.id === 'nacht')) };
  const rules = withStory({ 'probe.tat': () => ({}) }, [chapter], { anchor: () => null });
  const run = (day, rec) => rules['probe.tat']({ state: { records: { story: { daemmermoor: rec } }, actors: {}, clock: { tick: tickAt(day, 8) } }, world: { getBlock: () => 'block.air' } }, { actorId: 'a', kind: 'probe.tat', payload: {} });
  assert.equal(run(3, { step: 'nacht', done: [], day: 3 }).records, undefined);
  assert.equal(run(4, { step: 'nacht', done: [], day: 3 }).records[0].value.step, 'heimkehr');
});

test('G5 laufende Kapitel aus 1.1: Auch wer die Gabe schon hat, wendet sie einmal an', () => {
  for (const [id, kind] of Object.entries(PROBE)) {
    const g = partie({ items: supplies, records: { story: atStep(id, 'gabe'), ability: gifts, ...peaceful } });
    g.until(id, 'probe');
    assert.equal(g.act(g.ids[0], 'story.peaceful', { enabled: true }), 'ok');
    assert.equal(g.view().id, 'probe', id);
    assert.equal(g.deed(kind), 'ok');
    assert.equal(g.view().id, id === 'daemmermoor' ? 'nacht' : 'heimkehr');
  }
});

test('G5 Bedienung: Die Schrittanzeige nennt beim Ausprobieren, wo die Gabe liegt', () => {
  for (const id of ['formstab', 'wasserform', 'steinruf', 'lichtsaat']) {
    assert.match(giftUse(id, false), /^Im Tagebuch unter Gaben benutzen: /);
    assert.ok(giftText(id, false).endsWith(giftUse(id, false)));
  }
});
