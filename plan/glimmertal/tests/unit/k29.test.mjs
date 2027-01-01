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
const { tickAt, calendarOf, clockFor } = await load('sim/clock.js');
const { wreckProps, spillOf } = await load('hof.js');
const { createWater, sourcesOf } = await load('sim/water.js');
const { fabiusReturn, takeShared } = await load('sim/village.js');
const { BALLOON, linesOf } = await load('content/people/lines.js');
const { PEOPLE, sideStoryOf } = await load('content/people/index.js');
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
const { giftText, giftUse, spillText } = await load('ui/controls.js');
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
    assert.match(giftUse(id, false), /[Ii]m Tagebuch unter Gaben benutzen: /);
    if (id !== 'wasserform') assert.ok(giftText(id, false).endsWith(giftUse(id, false)));
  }
  assert.match(giftUse('wasserform', true), /^Grabt neben dem Beet ein Loch/, 'auf ebenem Boden liefe die Quelle über den Hof');
  assert.match(spillText(false), /Wasserform benutzen.*Linksklick\.$/);
  assert.match(spillText(true), /Wasserform benutzen.*Fläche „Abbauen“\.$/);
});

/** Spiegelsee, Schritt probe: ein besätes Beet am Hofweg, daneben eine Zelle Wiese für die Quelle. water() rechnet wie play.js. */
function bedside(seed) {
  const g = partie({ seed, items: supplies, records: { story: atStep('spiegelsee', 'probe'), ability: gifts, ...peaceful } });
  const [a] = g.ids;
  assert.equal(g.deed('farm.sow'), 'ok');
  const { pos } = Object.values(g.st().records.field).find((f) => f.crop);
  const world = () => g.world();
  const cell = [[1, 0], [0, 1], [0, -1]].map(([dx, dz]) => [pos[0] + dx, pos[1], pos[2] + dz])
    .find(([x, y, z]) => world().getBlock(x, y, z) === 'block.grass' && world().getBlock(x, y + 1, z) === 'block.air');
  const water = () => { const w = createWater({ world: world(), blocks, sources: sourcesOf({ world: world(), places: g.st().places, edits: world().edits() }) }); w.settle(); return w; };
  const above = ([x, y, z]) => [x, y + 1, z];
  return { g, a, bed: pos, cell, above, water, spill: () => spillOf({ world: world(), water: water() }), field: () => JSON.stringify(g.st().records.field) };
}

test('G5 Quelle im Loch neben dem Beet: Schritt gelöst, Beet trocken und trotzdem gegossen, kein Hinweis', () => {
  for (const seed of [20261222, 1, 77]) {
    const { g, a, bed, cell, above, water, spill, field } = bedside(seed), before = water().stats().cells, crops = field();
    assert.equal(g.act(a, 'block.remove', { pos: cell }), 'ok');
    assert.equal(g.act(a, 'gift.water', { pos: cell, mode: 'source' }), 'ok');
    assert.equal(g.view().id, 'heimkehr');
    assert.equal(water().stats().cells, before + 1);
    assert.equal(water().levelAt(...above(bed)), 0);
    assert.ok(water().near(bed, 3), 'das Beet gilt am Morgen als gegossen');
    assert.equal(spill(), null);
    assert.equal(field(), crops);
  }
});

test('G5 Quelle auf dem Boden: Der Hinweis steht, bis Abbauen sie fortnimmt. Danach ist alles Wasser weg und die Saat unversehrt', () => {
  for (const seed of [20261222, 1, 77]) {
    const { g, a, bed, cell, above, water, spill, field } = bedside(seed), before = water().hash(), crops = field();
    assert.equal(g.act(a, 'gift.water', { pos: above(cell), mode: 'source' }), 'ok');
    assert.equal(g.view().id, 'heimkehr');
    assert.ok(water().levelAt(...above(bed)) > 0, 'das Beet steht unter Wasser');
    assert.deepEqual(spill(), above(cell));
    g.solve();
    assert.deepEqual(spill(), above(cell), 'auch nach dem nächsten Schritt');
    g.stand({ [a]: above(bed) });
    assert.equal(g.act(a, 'gift.water', { pos: above(cell), mode: 'stop' }), 'ok');
    assert.equal(water().hash(), before);
    assert.equal(field(), crops);
    assert.equal(g.world().getBlock(...bed), 'block.soil_sown');
    assert.equal(spill(), null);
  }
});

test('G5 Hinweis: Rinne, kleiner Teich und Bach am Hof bleiben ohne', () => {
  const { g, cell, spill } = bedside(20261222), dug = (cells) => g.edit((s) => {
    for (const pos of cells) { s.blockEdits = s.blockEdits.filter((e) => e.pos.join() !== pos.join()); s.blockEdits.push({ pos, blockId: 'block.air' }); }
    s.blockEdits.find((e) => e.pos.join() === cell.join()).blockId = 'block.water';
  });
  const [x, y, z] = cell;
  assert.equal(spill(), null, 'der Bach selbst');
  dug(Array.from({ length: 8 }, (_, i) => [x, y, z + i]));
  assert.equal(spill(), null, 'Rinne');
  dug([-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [x + i, y, z + 3 + k])).concat([cell]));
  assert.equal(spill(), null, 'Rinne mit Teich');
});

/** Ebene Wiese am Hof (12 × 12, Gras auf y 19) und was der Hinweis zu Bauten darauf sagt. Zellen relativ zur Ecke, y 0 = Grasschicht. */
function meadow(seed = 20261222) {
  const g = partie({ seed }), N = 12, w = g.world(), all = (x, z) => Array.from({ length: N * N }, (_, i) => [x + i % N, z + Math.floor(i / N)]);
  const { origin, place } = g.st().places.find((p) => p.place.id === 'weidenhang');
  let at = null;
  for (let x = origin[0]; !at && x <= origin[0] + place.size[0] - N; x++) for (let z = origin[2]; !at && z <= origin[2] + place.size[2] - N; z++) {
    if (all(x, z).every(([i, k]) => w.getBlock(i, 19, k) === 'block.grass' && [20, 21, 22, 23].every((y) => w.getBlock(i, y, k) === 'block.air'))) at = [x, 19, z];
  }
  assert.ok(at, 'ebene Wiese am Hof');
  const before = g.st().blockEdits;
  /** built: [[Zellen], Block]…, source: Zelle der Quelle. → Gilt sie als überlaufend? */
  return (built, source, { old } = {}) => {
    const cells = new Map(before.map((e) => [e.pos.join(), e]));
    const put = (c, blockId) => { const pos = c.map((n, i) => n + at[i]); cells.set(pos.join(), { pos, blockId }); return pos; };
    for (const [list, blockId] of built) for (const c of list) put(c, blockId);
    const spring = put(source, 'block.water');
    g.edit((s) => { s.blockEdits = [...cells.values()]; });
    const world = g.world(), water = createWater({ world, blocks, sources: sourcesOf({ world, places: g.st().places, edits: world.edits() }) });
    water.settle();
    const spill = spillOf({ world, water, old: old ? new Set([spring.join()]) : null });
    if (spill) assert.deepEqual(spill, spring);
    return !!spill;
  };
}
const box = (x0, y0, z0, x1, y1, z1) => { const out = []; for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) out.push([x, y, z]); return out; };
const AIR = 'block.air', PLANKS = 'block.plank', BED = 'block.soil';
/** Becken über dem Boden: w × d Zellen innen ab Ecke 1,1, Wand eine Zelle hoch, ohne die Zellen in gaps. */
const basin = (w, d, gaps = []) => [box(0, 1, 0, w + 1, 1, d + 1).filter(([x, , z]) => (x === 0 || z === 0 || x === w + 1 || z === d + 1) && !gaps.some((c) => c.join() === [x, z].join())), PLANKS];
const PONDS = {
  'Teich 6 × 6': [[[box(0, 0, 0, 5, 0, 5), AIR]], [3, 0, 3]],
  'Teich 7 × 7': [[[box(0, 0, 0, 6, 0, 6), AIR]], [3, 0, 3]],
  'Teich 8 × 8': [[[box(0, 0, 0, 7, 0, 7), AIR]], [3, 0, 3]],
  'Teich 8 × 4': [[[box(0, 0, 0, 7, 0, 3), AIR]], [3, 0, 1]],
  'Teich 12 × 12, das Wasser reicht nicht bis an den Rand': [[[box(0, 0, 0, 11, 0, 11), AIR]], [6, 0, 6]],
  'tiefer Teich, Quelle am Grund': [[[box(0, -2, 0, 6, 0, 6), AIR]], [3, -2, 3]],
  'tiefer Teich, Quelle fällt von oben hinein': [[[box(0, -2, 0, 6, 0, 6), AIR]], [3, 0, 3]],
  'tiefer Teich, Quelle über der Mitte': [[[box(0, -2, 0, 6, 0, 6), AIR]], [3, 1, 3]],
  'unregelmäßiger Teich mit Insel': [[[[...box(0, 0, 0, 6, 0, 3), ...box(2, 0, 4, 5, 0, 8), ...box(7, 0, 1, 8, 0, 2)].filter((c) => c.join() !== '4,0,4'), AIR]], [3, 0, 3]],
  'lange Rinne mit Gefälle': [[[[...box(0, 0, 0, 11, 0, 0), ...box(6, -1, 0, 11, -1, 0), ...box(11, -2, 0, 11, -2, 11), ...box(11, -1, 0, 11, 0, 11)], AIR]], [0, 0, 0]],
  'Teich direkt neben einem Beet': [[[box(0, 0, 0, 5, 0, 5), AIR], [box(6, 0, 0, 6, 0, 5), BED]], [3, 0, 3]],
  'Becken über dem Boden': [[basin(7, 7)], [4, 1, 4]],
  'großes Becken über dem Boden': [[basin(10, 10)], [5, 1, 5]],
  'Treppe im Schacht, unten ein Teich': [[[[...box(0, 0, 0, 5, 0, 5), ...box(1, -1, 0, 5, 0, 5), ...box(2, -2, 0, 5, 0, 5)], AIR]], [0, 0, 3]],
};
const FLOODS = {
  'Quelle auf dem Boden': [[], [6, 1, 6]],
  'Quelle über einem Beet': [[[[[6, 0, 6]], BED]], [6, 1, 6]],
  'Quelle im Becken über einem Beet': [[basin(3, 3), [[[2, 0, 2]], BED]], [2, 1, 2]],
  'Quelle neben dem Teich statt darin': [[[box(0, 0, 0, 5, 0, 5), AIR]], [7, 1, 3]],
  'Becken mit offener Wand': [[basin(7, 7, [[8, 4]])], [6, 1, 4]],
  'Wasser läuft über die Kante einer Plattform': [[[box(4, 1, 4, 7, 2, 7), PLANKS]], [5, 3, 5]],
  'Wasser läuft eine Treppe hinab auf den Hof': [[[[...box(4, 1, 0, 6, 3, 0), ...box(4, 1, 1, 6, 2, 1), ...box(4, 1, 2, 6, 1, 2)], PLANKS]], [5, 4, 0]],
};

test('G5 Hinweis: Teiche, Becken und Rinnen laufen nicht über, auch große nicht', () => {
  for (const seed of [20261222, 77]) {
    const look = meadow(seed);
    assert.deepEqual(Object.keys(PONDS).filter((name) => look(...PONDS[name])), []);
  }
});

test('G5 Hinweis: Was offen ausläuft oder über einem Beet steht, wird gemeldet', () => {
  for (const seed of [20261222, 77]) {
    const look = meadow(seed);
    assert.deepEqual(Object.keys(FLOODS).filter((name) => !look(...FLOODS[name])), []);
  }
});

test('G5 Hinweis: Eine Quelle aus einer früheren Sitzung zählt nur noch über einem Beet', () => {
  const look = meadow();
  assert.deepEqual(Object.keys(FLOODS).filter((name) => look(...FLOODS[name], { old: true })), ['Quelle über einem Beet', 'Quelle im Becken über einem Beet']);
});

test('G5 Hinweis: Ein Kanal bis an den Bach läuft nicht über, eine Quelle auf dem Ufer schon', () => {
  const g = partie({ seed: 20261222 }), w = g.world(), before = g.st().blockEdits, bank = [-12, 19, 11];
  const pond = box(-14, 19, 6, -8, 19, 10);
  assert.ok([...pond, bank].every(([x, y, z]) => w.getBlock(x, y, z) === 'block.grass' && w.getBlock(x, y + 1, z) === AIR), 'Wiese am Bach');
  assert.equal(w.getBlock(-12, 19, 12), 'block.water', 'Bach');
  const look = (air, spring) => {
    g.edit((s) => { s.blockEdits = [...before, ...air.filter((c) => c.join() !== spring.join()).map((pos) => ({ pos, blockId: AIR })), { pos: spring, blockId: 'block.water' }]; });
    const world = g.world(), water = createWater({ world, blocks, sources: sourcesOf({ world, places: g.st().places, edits: world.edits() }) });
    water.settle();
    return spillOf({ world, water });
  };
  assert.equal(look([...pond, bank], [-12, 19, 8]), null);
  assert.deepEqual(look([], [-12, 20, 11]), [-12, 20, 11]);
});

// ---------------------------------------------------------------------------
// H2 · Stoff für den Ballon
// ---------------------------------------------------------------------------
const CLOTH = 'item.cloth', PLANK = 'block.plank';
const bag = (g, slot, item) => g.st().records.inventory[g.ids[slot]].items[item] ?? 0;
const setBag = (g, slot, item, n) => g.give(g.ids[slot], item, n - bag(g, slot, item));
const heard = (g, slot, id) => { const out = g.talk(g.ids[slot], id); return out === 'ok' ? g.said(g.ids[slot]) : out; };

test('H2 Geschenk: Mit dem Steinruf kommt genau ein Stück Stoff, Prüfung der Folge give', () => {
  const g = partie({ records: { story: atStep('kammgebirge', 'gabe'), ability: gifts, ...peaceful } });
  assert.deepEqual([bag(g, 0, CLOTH), bag(g, 1, CLOTH)], [0, 0]);
  assert.equal(g.solve().join(), 'ok,ok');
  const [first] = [...g.ids].sort();
  assert.deepEqual(g.ids.map((id) => g.st().records.inventory[id].items[CLOTH] ?? 0), g.ids.map((id) => (id === first ? 1 : 0)));
  assert.ok(g.st().records.inventory[first].bar.includes(CLOTH), 'liegt auf der Leiste');
  assert.equal(g.act(g.ids[0], 'story.agree', { chapterId: 'kammgebirge', stepId: 'gabe', purpose: 'step' }), 'locked');
  assert.equal(bag(g, 0, CLOTH) + bag(g, 1, CLOTH), 1, 'nicht zweimal');
  const places = [...storyWorld().places, ...REGIONS], base = STORY_CHAPTERS.kammgebirge;
  const broken = (then) => () => validateChapter({ ...base, steps: base.steps.map((s) => (s.id === 'gabe' ? { ...s, then } : s)) }, { blocks, places });
  const give = { op: 'give', itemId: CLOTH, count: 1 };
  assert.throws(broken([{ ...give, count: 0 }]), { reason: 'bad_effect' });
  assert.throws(broken([{ ...give, itemId: 'item.nichts' }]), { reason: 'unknown_item' });
  assert.throws(broken([give, give]), { reason: 'bad_effect' });
  assert.doesNotThrow(broken([give, { ...give, op: 'spend' }]));
});

test('H2 Beide Taschen: Der Ballon gelingt mit 1 + 1 Stoff, mit einem Stück nicht', () => {
  for (const [own, other, ok] of [[1, 1, true], [2, 0, true], [0, 2, true], [1, 0, false]]) {
    const g = partie({ records: { story: atStep('finale', 'ballon'), ability: gifts, ...peaceful } });
    [own, other].forEach((n, slot) => { setBag(g, slot, CLOTH, n); setBag(g, slot, PLANK, 3); });
    assert.equal(g.solve().join(), ok ? 'ok,ok' : 'locked,locked', `${own} + ${other}`);
    assert.equal(g.view().id, ok ? 'aufstieg' : 'ballon');
    if (ok) assert.deepEqual([0, 1].flatMap((slot) => [bag(g, slot, CLOTH), bag(g, slot, PLANK)]), [0, 0, 0, 0]);
  }
});

test('H2 Karte, Hedda und Ablehnung nennen die Quelle', () => {
  const step = STORY_CHAPTERS.finale.steps.find((s) => s.id === 'ballon');
  assert.match(step.text.both, /Stoff hat Fabius am 3., 8. und 12. Tag, oder ihr webt ihn/);
  assert.match(BALLOON.hedda.join(), /Fabius bringt welchen mit/);
  const view = { chapterId: 'finale', id: 'ballon' }, ask = { kind: 'story.agree', payload: { chapterId: 'finale', stepId: 'ballon', purpose: 'step' }, step, view };
  const says = (day, have) => storyReason('locked', { ...ask, have, season: calendarOf(day).season, fabius: fabiusReturn(day) });
  assert.equal(says(5, 1), 'Euch fehlt noch 1 Stoff. Fabius ist wieder am 8. da.');
  assert.equal(says(13, 0), 'Euch fehlt noch 2 Stoff. Fabius ist wieder am 3. der nächsten Jahreszeit da.');
  assert.equal(says(8, 1), 'Euch fehlt noch 1 Stoff. Fabius hat welchen, er ist heute in Lindhain.');
  assert.equal(storyReason('no_material', ask), 'Jede von euch braucht drei Planken.');
  const g = partie({ records: { story: atStep('finale', 'ballon'), ability: gifts, ...peaceful } });
  for (const slot of [0, 1]) { setBag(g, slot, CLOTH, 1); setBag(g, slot, PLANK, slot ? 1 : 3); }
  assert.deepEqual(g.solve(), ['ok', 'no_material']);
  assert.equal(bag(g, 0, CLOTH), 1, 'nichts abgezogen');
});

test('H2 Dorf: Hedda, Fabius und Jorin sprechen ab dem Ende des Kammgebirges vom Ballon, bis er geflickt ist', () => {
  const all = [...BALLOON.hedda, BALLOON.fabius, BALLOON.jorin];
  for (const text of all) assert.ok(text.length <= 170, text);
  const world = (chapter, step) => partie({ records: { story: atStep(chapter, step), ability: gifts, ...heddaDone } });
  const early = world('kammgebirge', 'heimkehr');
  at(early, 3, 13);
  for (const id of ['hedda', 'fabius', 'jorin']) assert.ok(!all.includes(heard(early, 0, id)), `${id} noch nicht`);
  const g = world('daemmermoor', 'auftakt');
  at(g, 3, 13);
  assert.equal(heard(g, 0, 'hedda'), BALLOON.hedda[0]);
  assert.equal(heard(g, 1, 'hedda'), BALLOON.hedda[0]);
  assert.equal(heard(g, 0, 'fabius'), BALLOON.fabius);
  assert.equal(heard(g, 0, 'jorin'), BALLOON.jorin);
  at(g, 4, 13);
  assert.equal(heard(g, 0, 'hedda'), linesOf('hedda').chapters.kammgebirge, 'dazwischen anderes');
  setBag(g, 1, CLOTH, 1);
  at(g, 5, 13);
  assert.equal(heard(g, 0, 'hedda'), BALLOON.hedda[1]);
  setBag(g, 0, CLOTH, 1);
  at(g, 7, 13);
  assert.ok(!all.includes(heard(g, 0, 'hedda')), 'zwei Stück zusammen: Hedda schweigt dazu');
  const late = world('finale', 'aufstieg');
  at(late, 3, 13);
  for (const id of ['hedda', 'fabius', 'jorin']) assert.ok(!all.includes(heard(late, 0, id)), `${id} nicht mehr`);
});

test('H2 Dorf im Finale: Erst Heddas Auftakt, dann im Wechsel Stoff und ihr Satz zum Kapitel', () => {
  const g = partie({ records: { story: atStep('finale', 'auftakt'), ability: gifts, ...heddaDone } });
  const { before, during } = linesOf('hedda').story;
  const said = [];
  for (let day = 2; day <= 8; day++) { at(g, day, 13); said.push(heard(g, 0, 'hedda')); }
  assert.deepEqual([said[0], said[1], said[3], said[5]], [before, BALLOON.hedda[0], during, BALLOON.hedda[0]]);
  for (const i of [2, 4, 6]) assert.ok(![before, during, ...BALLOON.hedda].includes(said[i]), said[i]);
});

test('H2 Auftrag und Nebengeschichte nehmen aus beiden Taschen, zuerst aus der eigenen: sechs Planken mit 4 + 2', () => {
  // Heddas Nebengeschichte verlangt sechs Planken
  const step = sideStoryOf('hedda').steps[1];
  assert.deepEqual([step.kind, step.request.itemId, step.request.count], ['bring', PLANK, 6]);
  const tale = (own, other) => {
    const g = partie({ records: { story: atStep('folgejahr', 'jahr'), villageReputation: { hedda: { value: 99 } }, sideStory: { hedda: { step: step.id, done: [sideStoryOf('hedda').steps[0].id] } } } });
    at(g, 3, 13);
    setBag(g, 0, PLANK, own); setBag(g, 1, PLANK, other);
    g.beside('hedda');
    return { g, out: g.act(g.ids[0], 'village.side', { personId: 'hedda', stepId: step.id }) };
  };
  for (const [own, other, left] of [[4, 2, [0, 0]], [4, 5, [0, 3]], [7, 5, [1, 5]], [0, 6, [0, 0]]]) {
    const { g, out } = tale(own, other);
    assert.equal(out, 'ok', `${own} + ${other}`);
    assert.deepEqual([bag(g, 0, PLANK), bag(g, 1, PLANK)], left);
  }
  const poor = tale(4, 1);
  assert.equal(poor.out, 'no_material');
  assert.deepEqual([bag(poor.g, 0, PLANK), bag(poor.g, 1, PLANK)], [4, 1]);
  assert.equal(takeShared(poor.g.st(), poor.g.ids[0], PLANK, 6), null);
  // jeder Auftrag: alles bis auf ein Stück in der eigenen Tasche
  for (const { id, quest: { request, reward } } of PEOPLE) {
    const g = partie({ records: { villageQuest: { [id]: { stage: 'accepted', day: 3 } } } });
    at(g, 3, 13);
    setBag(g, 0, request.itemId, request.count - 1); setBag(g, 1, request.itemId, 1);
    const had = bag(g, 0, reward.itemId) - (reward.itemId === request.itemId ? request.count - 1 : 0);
    g.beside(id);
    assert.equal(g.act(g.ids[0], 'village.quest.complete', { personId: id }), 'ok', id);
    assert.equal(bag(g, 1, request.itemId), 0, id);
    assert.equal(bag(g, 0, reward.itemId), had + reward.count, `${id}: Belohnung bei der, die abgibt`);
  }
});
