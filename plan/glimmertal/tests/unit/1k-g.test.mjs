// 1K-G · Hofprobe: Weltvorlage und Schrittfolge — reine Prüfungen in Node (technik.md 10.4 und 10.8 „G“):
//   node --test plan/glimmertal/tests/unit/1k-g.test.mjs
// content/chapters/fadenprobe.js (Kapitel als Daten, Ort 'hofprobe') und sim/story.js (validateChapter, withChapter,
// chapterView). withChapter läuft über kleine Ersatzregeln, die genau die Gruppen aus 10.3 liefern, in der echten Simulation
// mit echter Welt, Kollision und Blickstrahl über die ganze Folge aus hofprobe-v1.json. Die Geometrie des Orts wird in der
// echten Welt aus worldPlaces() plus Ort nachgerechnet.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { hofprobe, hofprobeCheckpoint } from '../fixtures/index.mjs';

const { default: fadenprobe, HOFPROBE_ORIGIN } = await import(mod('glimmer/content/chapters/fadenprobe.js'));
const Story = await import(mod('glimmer/sim/story.js'));
const { createSimulation, baseRules, hasFields, isCell, checkTarget, AIR } = await import(mod('glimmer/sim/actions.js'));
const { inventoryOf, give, take, toBar, inventoryRecord, isBar } = await import(mod('glimmer/sim/inventory.js'));
const { eyeOf } = await import(mod('glimmer/sim/movement.js'));
const { blockTable, worldPlaces, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { knownItem } = await import(mod('glimmer/content/items.js'));
const T = await import(mod('glimmer/content/thread.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast, solidAt } = await import(mod('glimmer/world/collision.js'));
const { validatePlace, placeAnchors } = await import(mod('glimmer/place-format.js'));

const blocks = blockTable();
const SEED = 'item.seed.carrot';
const clone = (v) => JSON.parse(JSON.stringify(v));

// ---------------------------------------------------------------------------
// Ersatzregeln mit den Gruppen aus technik.md 10.3 (bis zur Integration von S und F)
// ---------------------------------------------------------------------------
const INVALID = { reject: 'invalid' };
const point = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const ersatz = {
  'thread.hold'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['target']) || !point(payload.target)) return INVALID;
    if (!ctx.state.records.ability?.thread) return { reject: 'locked' };
    const eye = eyeOf(ctx.actor.pos, ctx.physics.BODY);
    const dir = payload.target.map((v, i) => v - eye[i]);
    const d = Math.hypot(...dir);
    if (d > T.THREAD_RANGE) return { reject: 'out_of_reach' };
    if (d > T.SIGHT_SLACK && ctx.physics.raycast(ctx.world, eye, dir, d - T.SIGHT_SLACK)) return { reject: 'no_sight' };
    return { records: [{ collection: 'thread', id: actorId, value: { target: [...payload.target], pos: [...ctx.actor.pos], tick: ctx.state.clock.tick } }], flush: true };
  },
  'thread.release'(ctx, { actorId }) {
    return ctx.state.records.thread?.[actorId] ? { records: [{ collection: 'thread', id: actorId, value: null }] } : {};
  },
  'seed.take'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return INVALID;
    const far = checkTarget(ctx, payload.pos);
    if (far) return { reject: far };
    if (ctx.world.getBlock(...payload.pos) !== 'block.seeds') return { reject: 'nothing_there' };
    const by = T.lightersOf(ctx.state.records, ctx.state.actors, payload.pos);
    if (!by.length) return { reject: 'not_lit' };
    const other = by.find((id) => id !== actorId);
    if (!other) return { reject: 'own_thread' };
    return {
      blocks: [{ pos: payload.pos, blockId: AIR }],
      records: [actorId, other].sort().map((id) => inventoryRecord(id, toBar(give(inventoryOf(ctx.state, id), SEED, 3), SEED))),
    };
  },
  'farm.till'(ctx, { payload }) {
    if (!hasFields(payload, ['pos']) || !isCell(payload.pos)) return INVALID;
    if (!ctx.state.records.ability?.farm) return { reject: 'locked' };
    const far = checkTarget(ctx, payload.pos);
    if (far) return { reject: far };
    const [x, y, z] = payload.pos;
    if (ctx.world.getBlock(x, y, z) !== 'block.grass' || ctx.world.getBlock(x, y + 1, z) !== AIR) return { reject: 'not_tillable' };
    return { blocks: [{ pos: payload.pos, blockId: 'block.soil' }], records: [{ collection: 'field', id: payload.pos.join(','), value: { pos: [...payload.pos], tilled: ctx.state.clock.tick } }] };
  },
  'farm.sow'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['pos', 'itemId']) || !isCell(payload.pos) || payload.itemId !== SEED) return INVALID;
    if (!ctx.state.records.ability?.farm) return { reject: 'locked' };
    const far = checkTarget(ctx, payload.pos);
    if (far) return { reject: far };
    const key = payload.pos.join(',');
    const field = ctx.state.records.field?.[key];
    if (ctx.world.getBlock(...payload.pos) !== 'block.soil' || !field) return { reject: 'not_soil' };
    const left = take(inventoryOf(ctx.state, actorId), SEED, 1);
    if (!left) return { reject: 'no_material' };
    return {
      blocks: [{ pos: payload.pos, blockId: 'block.soil_sown' }],
      records: [{ collection: 'field', id: key, value: { ...field, crop: { id: 'crop.carrot', sown: ctx.state.clock.tick, by: actorId } } }, inventoryRecord(actorId, left)],
    };
  },
  // wie S nach 10.3: die Leiste nimmt jede Kennung mit knownItem
  'inventory.bar'(ctx, { actorId, payload }) {
    const bar = payload?.bar;
    if (!hasFields(payload, ['bar']) || !isBar(bar) || !bar.every((id) => id === null || knownItem(ctx.blocks, id))) return INVALID;
    return { records: [inventoryRecord(actorId, { ...inventoryOf(ctx.state, actorId), bar })] };
  },
};

const physics = { moveBody, BODY, raycast };
const ORDER = fadenprobe.steps.map((s) => s.id);
const stepOf = (state) => state.records.story?.fadenprobe?.step ?? null;

/** Spielt eine Folge aus den Prüfdaten. check(entry, out) wird nach jeder Aktion gerufen. */
function play(fix, state, entries, check) {
  const world = createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks });
  const rules = Story.withChapter({ ...baseRules, ...ersatz }, fadenprobe);
  const start = (s) => createSimulation({ world, state: s, rules, config: fix.config, physics, blocks });
  let sim = start(state);
  for (const entry of entries) {
    if (entry.pos) {                                      // Figuren versetzen: neu anlegen, keine Revision
      const s = sim.readState();
      for (const [id, pos] of Object.entries(entry.pos)) s.actors[id].pos = [...pos];
      sim = start(s);
      continue;
    }
    const before = sim.readState();
    const out = sim.submitAction(entry.action);
    check(entry, { ...out, before, after: sim.readState(), world });
  }
  return sim;
}

// ---------------------------------------------------------------------------
// Kapitel als Daten
// ---------------------------------------------------------------------------
const isDeepFrozen = (v) => !(v && typeof v === 'object') || (Object.isFrozen(v) && Object.values(v).every(isDeepFrozen));

test('Kapitel: Form nach 10.4, tief eingefroren, bei jedem Laden identisch', async () => {
  assert.ok(isDeepFrozen(fadenprobe), 'tief eingefroren');
  const again = (await import(`${mod('glimmer/content/chapters/fadenprobe.js')}?neu=1`)).default;
  assert.notEqual(again, fadenprobe);
  assert.deepEqual(again, fadenprobe);
  assert.deepEqual(Object.keys(fadenprobe), ['id', 'format', 'name', 'world', 'steps']);
  assert.deepEqual([fadenprobe.id, fadenprobe.format, fadenprobe.name], ['fadenprobe', 1, 'Hofprobe']);
  assert.deepEqual([...HOFPROBE_ORIGIN], [-10, 13, 1]);
  const w = fadenprobe.world;
  assert.deepEqual([w.name, w.seed], ['Hofprobe', 20261203]);
  assert.deepEqual(w.startItems, { 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 });
  assert.deepEqual(w.abilities, ['thread', 'farm']);
  assert.equal(w.places.length, 1);
  assert.deepEqual(w.places[0].origin, [-10, 13, 1]);
  assert.deepEqual(fadenprobe.steps.map((s) => [s.id, s.title, s.next, s.mark ? `${s.mark.placeId}/${s.mark.anchorId}` : null]), [
    ['faden', 'Fadenlicht halten', 'holen', 'hofprobe/saatgut'],
    ['holen', 'Saatgut holen', 'beet', 'hofprobe/saatgut'],
    ['beet', 'Beet vorbereiten', 'saeen', 'hofprobe/beet'],
    ['saeen', 'Säen', 'frei', 'hofprobe/beet'],
    ['frei', 'Freies Bauen', null, null],
  ]);
  assert.deepEqual(fadenprobe.steps.map((s) => s.when), [
    { op: 'threadOn', blockId: 'block.seeds' },
    { op: 'hasItem', itemId: SEED, min: 1, who: 'both' },
    { op: 'count', collection: 'field', min: 6 },
    { op: 'count', collection: 'field', has: 'crop', min: 6 },
    null,
  ]);
  assert.equal('mark' in fadenprobe.steps[4], false, 'freies Bauen hat keine Marke');
});

test('Kapitel: Texte warm und knapp, höchstens 120 Zeichen, ohne Tastennamen, Rollentexte für faden und holen', () => {
  const KEYS = /(?<!\p{L})(Taste|Tasten|Leertaste|Shift|Strg|Ctrl|Alt|Enter|Maus|Klick|klicke|tippe|[A-Z])(?!\p{L})|\[|\]/u;
  for (const step of fadenprobe.steps) {
    const roles = Object.keys(step.text);
    assert.deepEqual(roles, ['faden', 'holen'].includes(step.id) ? ['both', 'light', 'fetch'] : ['both'], step.id);
    for (const [role, text] of Object.entries(step.text)) {
      assert.ok(text.length > 0 && text.length <= Story.TEXT_MAX, `${step.id}.${role}: ${text.length} Zeichen`);
      assert.doesNotMatch(text, KEYS, `${step.id}.${role} nennt eine Taste`);
      assert.equal(text, text.trim());
    }
  }
  assert.match(fadenprobe.steps[1].text.both, /^Das Licht ist erloschen/, 'holen ohne Faden: wie 10.4');
  assert.match(fadenprobe.steps[4].text.both, /[Bb]aut/, 'der Abschluss lädt zum freien Bauen ein');
});

// ---------------------------------------------------------------------------
// validateChapter
// ---------------------------------------------------------------------------
test('validateChapter: fadenprobe besteht, mit und ohne validatePlace, und kommt als dasselbe Objekt zurück', () => {
  assert.deepEqual(Story.STORY_OPS, ['threadOn', 'hasItem', 'count']);
  assert.ok(Object.isFrozen(Story.STORY_OPS));
  assert.equal(Story.validateChapter(fadenprobe, { blocks, validatePlace }), fadenprobe);
  assert.equal(Story.validateChapter(fadenprobe, { blocks }), fadenprobe);
  assert.throws(() => Story.validateChapter(fadenprobe, {}), TypeError);
  assert.throws(() => Story.validateChapter(fadenprobe, { blocks, validatePlace: 'ja' }), TypeError);
});

test('validateChapter: kaputte Kapitel nennen Feld und Grund', () => {
  const fails = (edit, field, reason) => {
    const ch = clone(fadenprobe);
    edit(ch);
    assert.throws(() => Story.validateChapter(ch, { blocks, validatePlace }), (err) => {
      assert.equal(err.name, 'ChapterError');
      assert.ok(err instanceof Story.ChapterError);
      assert.deepEqual([err.field, err.reason], [field, reason], err.message);
      assert.ok(Story.CHAPTER_REASONS.includes(reason) || reason === 'unknown_block', reason);
      return true;
    });
  };
  const s = (ch, i) => ch.steps[i];
  // Teilmenge: agree und then erst in Phase 4
  fails((ch) => { s(ch, 0).agree = 'both'; }, 'steps[0].agree', 'unsupported');
  fails((ch) => { s(ch, 3).then = [{ op: 'unlockAbility', id: 'thread' }]; }, 'steps[3].then', 'unsupported');
  // Kapitel und Weltvorlage
  assert.throws(() => Story.validateChapter(null, { blocks }), (e) => e.reason === 'not_object');
  fails((ch) => { ch.id = 'Faden Probe'; }, 'id', 'bad_id');
  fails((ch) => { ch.format = 2; }, 'format', 'unsupported_format');
  fails((ch) => { ch.name = ''; }, 'name', 'bad_name');
  fails((ch) => { ch.extra = 1; }, 'extra', 'unknown_field');
  fails((ch) => { ch.world.seed = -1; }, 'world.seed', 'bad_world');
  fails((ch) => { ch.world.startItems['block.glas'] = 2; }, 'world.startItems.block.glas', 'unknown_item');
  fails((ch) => { ch.world.startItems['block.plank'] = 0; }, 'world.startItems.block.plank', 'bad_items');
  fails((ch) => { ch.world.abilities.push('fly'); }, 'world.abilities[2]', 'unknown_ability');
  fails((ch) => { ch.world.abilities.push('farm'); }, 'world.abilities[2]', 'bad_abilities');
  fails((ch) => { ch.world.places.push(clone(ch.world.places[0])); }, 'world.places[1].place.id', 'duplicate_place');
  fails((ch) => { ch.world.places[0].origin = [0, 0]; }, 'world.places[0].origin', 'bad_place');
  fails((ch) => { ch.world.places[0].place.palette[1] = 'block.glas'; }, 'world.places[0].place.palette[1]', 'unknown_block');
  // IDs und Folgen
  fails((ch) => { ch.steps = []; }, 'steps', 'bad_steps');
  fails((ch) => { s(ch, 2).id = 'holen'; }, 'steps[2].id', 'duplicate_step');
  fails((ch) => { s(ch, 1).next = 'ernte'; }, 'steps[1].next', 'unknown_step');
  fails((ch) => { s(ch, 1).next = 'saeen'; }, 'steps[1].next', 'bad_next');
  fails((ch) => { s(ch, 4).next = 'faden'; }, 'steps[4].next', 'bad_next');
  fails((ch) => { s(ch, 4).when = { op: 'count', collection: 'field', min: 1 }; s(ch, 4).next = null; }, 'steps[4].when', 'bad_next');
  fails((ch) => { delete s(ch, 2).next; }, 'steps[2].next', 'bad_next');
  fails((ch) => { delete s(ch, 2).when; }, 'steps[2].when', 'bad_cond');
  // Operationen
  fails((ch) => { s(ch, 0).when = { op: 'bothAt', anchorId: 'saatgut' }; }, 'steps[0].when.op', 'unknown_op');
  fails((ch) => { s(ch, 0).when.blockId = 'block.glas'; }, 'steps[0].when.blockId', 'unknown_block');
  fails((ch) => { s(ch, 0).when.blockId = 'block.air'; }, 'steps[0].when.blockId', 'unknown_block');
  fails((ch) => { s(ch, 0).when.radius = 3; }, 'steps[0].when.radius', 'unknown_field');
  fails((ch) => { s(ch, 1).when.itemId = 'item.seed.kohl'; }, 'steps[1].when.itemId', 'unknown_item');
  fails((ch) => { s(ch, 1).when.who = 'alle'; }, 'steps[1].when.who', 'bad_cond');
  fails((ch) => { s(ch, 1).when.min = 0; }, 'steps[1].when.min', 'bad_cond');
  fails((ch) => { s(ch, 2).when.collection = 'actors'; }, 'steps[2].when.collection', 'bad_cond');
  fails((ch) => { delete s(ch, 2).when.min; }, 'steps[2].when.min', 'bad_cond');
  fails((ch) => { s(ch, 3).when.has = ''; }, 'steps[3].when.has', 'bad_cond');
  // Texte und Titel
  fails((ch) => { delete s(ch, 2).text.both; }, 'steps[2].text.both', 'bad_text');
  fails((ch) => { s(ch, 2).text.both = 'x'.repeat(121); }, 'steps[2].text.both', 'text_too_long');
  fails((ch) => { s(ch, 4).text.light = 'Du hältst noch Licht.'; }, 'steps[4].text.light', 'bad_text');
  fails((ch) => { s(ch, 0).text.other = 'Hallo'; }, 'steps[0].text.other', 'unknown_field');
  fails((ch) => { s(ch, 0).title = ''; }, 'steps[0].title', 'bad_title');
  // Verweise
  fails((ch) => { s(ch, 0).mark.placeId = 'weidenhang'; }, 'steps[0].mark.placeId', 'unknown_place');
  fails((ch) => { s(ch, 2).mark.anchorId = 'brunnen'; }, 'steps[2].mark.anchorId', 'unknown_anchor');
  fails((ch) => { s(ch, 2).mark = 'beet'; }, 'steps[2].mark', 'bad_mark');
  // hasItem ohne min gilt mit min 1
  const ch = clone(fadenprobe);
  delete ch.steps[1].when.min;
  assert.equal(Story.validateChapter(ch, { blocks, validatePlace }), ch);
});

// ---------------------------------------------------------------------------
// withChapter über die ganze Folge der Prüfdaten
// ---------------------------------------------------------------------------
test('withChapter: Schritt nach jedem Eintrag der Folge wie erwartet, in derselben Revision, nie zurück', () => {
  const fix = hofprobe();
  let last = ORDER.indexOf('faden');
  let moves = 0;
  let actions = 0;
  play(fix, hofprobeCheckpoint(fix), fix.steps, (entry, { result, delta, before, after, world }) => {
    const e = entry.expect;
    actions += 1;
    assert.deepEqual([result.accepted, result.reason, result.rev], [e.accepted, e.reason, e.rev], entry.name);
    assert.equal(delta.rev, e.rev, `${entry.name}: das Delta trägt die Revision`);
    assert.equal(stepOf(after), e.step, `${entry.name}: Schritt`);
    const idx = ORDER.indexOf(stepOf(after));
    assert.ok(idx >= last, `${entry.name}: Schritt fällt zurück`);
    const story = delta.records.filter((r) => r.collection === 'story');
    if (stepOf(after) !== stepOf(before)) {
      moves += 1;
      assert.equal(story.length, 1, `${entry.name}: story steht im Delta der auslösenden Aktion`);
      assert.deepEqual(story[0], { collection: 'story', id: 'fadenprobe', value: after.records.story.fadenprobe });
      assert.ok(e.accepted, 'nur eine angenommene Gruppe rückt vor');
      assert.deepEqual(after.records.story.fadenprobe.done, ORDER.slice(0, idx), 'done nennt alle erledigten Schritte in Reihenfolge');
    } else {
      assert.equal(story.length, 0, `${entry.name}: ohne Schrittwechsel kein story-Datensatz`);
    }
    last = idx;
    // die Ersatzregeln liefern die erwarteten Gruppen (Blöcke, Bestände, Datensätze)
    for (const [key, id] of Object.entries(e.blocks || {})) assert.equal(world.getBlock(...key.split(',').map(Number)), id, `${entry.name}: Block ${key}`);
    for (const [actor, items] of Object.entries(e.items || {})) assert.deepEqual(after.records.inventory[actor].items, items, `${entry.name}: Bestand ${actor}`);
    for (const [collection, byId] of Object.entries(e.records || {})) {
      for (const [id, value] of Object.entries(byId)) assert.deepEqual(after.records[collection]?.[id], value, `${entry.name}: ${collection}/${id}`);
    }
  });
  assert.equal(actions, 30, 'alle Aktionen der Folge');
  assert.equal(moves, 4, 'faden → holen → beet → saeen → frei');
  assert.equal(last, ORDER.indexOf('frei'));
});

test('withChapter: reguläre Welt ohne story-Datensatz läuft unverändert durch', () => {
  const fix = hofprobe();
  let n = 0;
  play(fix, hofprobeCheckpoint(fix, { locked: true }), fix.locked, (entry, { result, delta, after }) => {
    n += 1;
    assert.deepEqual([result.accepted, result.reason, result.rev], [entry.expect.accepted, entry.expect.reason, entry.expect.rev], entry.name);
    assert.equal(stepOf(after), entry.expect.step);
    assert.equal(delta.records.some((r) => r.collection === 'story'), false);
  });
  assert.equal(n, 2);
});

test('withChapter: mehrere Schritte in einem Zug, flush bleibt, Ablehnungen und Ergebnisse ohne Wechsel sind dieselben Objekte', () => {
  const calls = [];
  const group = { records: [{ collection: 'thread', id: 'a', value: { target: [12.5, 1.5, 2], pos: [10.5, 1, 4.5], tick: 3 } }], flush: true };
  const rules = {
    hold: (ctx, action) => { calls.push(action.kind); return group; },
    nope: () => ({ reject: 'locked' }),
    empty: () => undefined,
    note: 'kein Regelwerk',
  };
  const wrapped = Story.withChapter(rules, fadenprobe);
  assert.ok(Object.isFrozen(wrapped));
  assert.deepEqual(Object.keys(wrapped), Object.keys(rules));
  assert.equal(wrapped.note, 'kein Regelwerk');

  const seedsAt = (x, y, z) => (x === 12 && y === 1 && z === 1 ? 'block.seeds' : 'block.air');
  const fields = Object.fromEntries([1, 2, 3].flatMap((x) => [1, 2].map((z) => [`${x},0,${z}`, { pos: [x, 0, z], tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: 'b' } }])));
  const ctx = (records) => ({
    world: { getBlock: seedsAt },
    state: { actors: { a: { pos: [10.5, 1, 4.5] }, b: { pos: [13.5, 1, 3.5] } }, clock: { tick: 3 }, records },
  });
  const inv = { a: { items: { [SEED]: 1 } }, b: { items: { [SEED]: 2 } } };
  // alles schon erfüllt: ein Faden auf das Bündel trägt das Kapitel bis zum Ende, flush bleibt
  const full = wrapped.hold(ctx({ story: { fadenprobe: { step: 'faden', done: [] } }, inventory: inv, field: fields }), { kind: 'hold' });
  assert.equal(full.flush, true);
  assert.deepEqual(full.records, [...group.records, { collection: 'story', id: 'fadenprobe', value: { step: 'frei', done: ['faden', 'holen', 'beet', 'saeen'] } }]);
  assert.equal(group.records.length, 1, 'die Gruppe der Regel bleibt unverändert');
  // nur die ersten beiden Bedingungen erfüllt: bis beet
  const two = wrapped.hold(ctx({ story: { fadenprobe: { step: 'faden', done: [] } }, inventory: inv }), { kind: 'hold' });
  assert.deepEqual(two.records.at(-1).value, { step: 'beet', done: ['faden', 'holen'] });
  // keine Bedingung erfüllt: genau das Ergebnis der Regel
  assert.equal(wrapped.hold(ctx({ story: { fadenprobe: { step: 'holen', done: ['faden'] } } }), { kind: 'hold' }), group);
  // nie zurück: steht das Kapitel auf saeen, ändert ein Zustand mit erfüllten früheren Bedingungen nichts
  assert.equal(wrapped.hold(ctx({ story: { fadenprobe: { step: 'saeen', done: ['faden', 'holen', 'beet'] } }, inventory: inv }), { kind: 'hold' }), group);
  // Ende, ohne story, unbekannter Schritt, Ablehnung: unverändert
  assert.equal(wrapped.hold(ctx({ story: { fadenprobe: { step: 'frei', done: ORDER.slice(0, 4) } }, inventory: inv, field: fields }), { kind: 'hold' }), group);
  assert.equal(wrapped.hold(ctx({ inventory: inv, field: fields }), { kind: 'hold' }), group);
  assert.equal(wrapped.hold(ctx({ story: { fadenprobe: { step: 'ernte', done: [] } } }), { kind: 'hold' }), group);
  assert.deepEqual(wrapped.nope(ctx({ story: { fadenprobe: { step: 'faden', done: [] } }, inventory: inv, field: fields })), { reject: 'locked' });
  // leere Gruppe einer Regel: ohne Wechsel undefined wie die Regel, mit erfüllter Bedingung ein story-Datensatz
  assert.equal(wrapped.empty(ctx({ story: { fadenprobe: { step: 'holen', done: ['faden'] } } }), { kind: 'empty' }), undefined);
  assert.deepEqual(wrapped.empty(ctx({ story: { fadenprobe: { step: 'holen', done: ['faden'] } }, inventory: inv }), { kind: 'empty' }),
    { records: [{ collection: 'story', id: 'fadenprobe', value: { step: 'beet', done: ['faden', 'holen'] } }] });
  assert.equal(calls.length, 7, 'jede Regel genau einmal je Aufruf');
});

test('withChapter: Sicht danach – Blöcke der Gruppe überlagern die Welt, value null entfernt, hasItem any und both', () => {
  const wrapped = Story.withChapter({
    take: () => ({ blocks: [{ pos: [12, 1, 1], blockId: 'block.air' }], records: [{ collection: 'inventory', id: 'b', value: { items: { [SEED]: 3 } } }] }),
    drop: () => ({ records: [{ collection: 'field', id: '1,0,1', value: null }] }),
  }, fadenprobe);
  const thread = { a: { target: [12.5, 1.5, 2], pos: [10.5, 1, 4.5], tick: 0 } };
  const ctx = (records, getBlock = () => 'block.seeds') => ({ world: { getBlock }, state: { actors: { a: { pos: [10.5, 1, 4.5] }, b: { pos: [13.5, 1, 3.5] } }, clock: { tick: 0 }, records } });
  // das Bündel verschwindet in derselben Gruppe: threadOn sieht es nicht mehr, nur Nachbarzellen mit Bündel zählen
  const only = (x, y, z) => (x === 12 && y === 1 && z === 1 ? 'block.seeds' : 'block.air');
  assert.equal(wrapped.take(ctx({ story: { fadenprobe: { step: 'faden', done: [] } }, thread }, only)).records.length, 1);
  // die Halterin ist weitergegangen: kein aktiver Faden, kein Wechsel
  const gone = ctx({ story: { fadenprobe: { step: 'faden', done: [] } }, thread });
  gone.state.actors.a.pos = [14, 1, 4.5];
  assert.equal(wrapped.take(gone).records.length, 1);
  // hasItem both: nur b hat Saat → kein Wechsel; mit Saat bei a → Wechsel
  assert.equal(wrapped.take(ctx({ story: { fadenprobe: { step: 'holen', done: ['faden'] } } })).records.length, 1);
  assert.equal(wrapped.take(ctx({ story: { fadenprobe: { step: 'holen', done: ['faden'] } }, inventory: { a: { items: { [SEED]: 1 } } } })).records.at(-1).value.step, 'beet');
  // count: ein entferntes Feld zählt nicht mehr
  const six = Object.fromEntries([1, 2, 3].flatMap((x) => [1, 2].map((z) => [`${x},0,${z}`, { pos: [x, 0, z], tilled: 0 }])));
  assert.equal(wrapped.drop(ctx({ story: { fadenprobe: { step: 'beet', done: ['faden', 'holen'] } }, field: six })).records.length, 1);
  const seven = { ...six, '4,0,1': { pos: [4, 0, 1], tilled: 0 } };
  assert.equal(wrapped.drop(ctx({ story: { fadenprobe: { step: 'beet', done: ['faden', 'holen'] } }, field: seven })).records.at(-1).value.step, 'saeen');
  assert.throws(() => Story.withChapter(null, fadenprobe), TypeError);
  assert.throws(() => Story.withChapter({}, { id: 'x' }), TypeError);
});

// ---------------------------------------------------------------------------
// chapterView
// ---------------------------------------------------------------------------
test('chapterView: Formen wie views in den Prüfdaten, Rolle aus dem aktiven Faden', () => {
  const fix = hofprobe();
  const actors = { a: { pos: [10.5, 1, 4.5] }, b: { pos: [13.5, 1, 3.5] } };
  const at = (step, thread = {}) => ({ records: { story: { fadenprobe: { step, done: [] } }, thread }, actors });
  const text = (id, role) => fadenprobe.steps.find((s) => s.id === id).text[role ?? 'both'];
  const got = [
    Story.chapterView(fadenprobe, at('faden'), 'a'),
    Story.chapterView(fadenprobe, at('holen', fix.threadRecord), 'a'),
    Story.chapterView(fadenprobe, at('holen', fix.threadRecord), 'b'),
    Story.chapterView(fadenprobe, at('frei'), 'b'),
  ];
  got.forEach((view, i) => {
    const want = fix.views[i];
    assert.deepEqual(Object.keys(view), Object.keys(want), 'Felder und Reihenfolge');
    assert.deepEqual({ ...view, text: null }, { ...want, text: null }, want.id);
    assert.equal(view.text, text(want.id, want.role));
  });
  // Halterin weggegangen: Faden erloschen, beide sehen text.both
  const away = { records: at('holen', fix.threadRecord).records, actors: { ...actors, a: { pos: [14, 1, 4.5] } } };
  for (const id of ['a', 'b']) {
    const v = Story.chapterView(fadenprobe, away, id);
    assert.equal(v.role, null);
    assert.match(v.text, /^Das Licht ist erloschen/);
  }
  // Schritte ohne Rollentext fallen auf both zurück
  assert.equal(Story.chapterView(fadenprobe, at('beet', fix.threadRecord), 'a').text, text('beet'));
  assert.equal(Story.chapterView(fadenprobe, at('beet', fix.threadRecord), 'a').role, 'light');
  assert.equal(Story.chapterView(fadenprobe, { records: {}, actors }, 'a'), null, 'ohne story-Datensatz');
  assert.equal(Story.chapterView(fadenprobe, at('ernte'), 'a'), null, 'unbekannter Schritt');
  assert.equal(Story.chapterView(fadenprobe, {}, 'a'), null);
});

// ---------------------------------------------------------------------------
// Geometrie in der echten Welt
// ---------------------------------------------------------------------------
const meta = { seed: fadenprobe.world.seed, generator: WORLD.generator, bounds: WORLD.bounds };
const realWorld = () => createWorld({ meta, places: [...worldPlaces(), ...fadenprobe.world.places], blocks });
const A = Object.fromEntries(placeAnchors(fadenprobe.world.places[0].place, HOFPROBE_ORIGIN).map((a) => [a.id, a.pos]));
const BUNDLE = [4, 13, 12];
const foot = (cell) => [cell[0] + 0.5, cell[1], cell[2] + 0.5];

test('Ort hofprobe: besteht validatePlace in Normalform, Anker und Bündel an den Stellen aus 10.4', () => {
  const { place, origin } = fadenprobe.world.places[0];
  assert.deepEqual(validatePlace(place, blocks), clone(place));
  assert.deepEqual([place.id, place.size, place.palette], ['hofprobe', [23, 8, 12], ['block.air', 'block.seeds']]);
  assert.deepEqual(place.cells.map(([x, y, z, p]) => [[x + origin[0], y + origin[1], z + origin[2]], place.palette[p]]), [[BUNDLE, 'block.seeds']]);
  assert.deepEqual(A, { beet: [-10, 20, 1], licht: [12, 13, 11], saatgut: [5, 13, 12] });
  assert.ok(place.anchors.every((a) => a.kind === 'path'));
});

test('Echte Welt: Bündel in der Nische auf festem Boden, ohne Faden dunkel, Griffweite von saatgut', () => {
  const world = realWorld();
  const bare = createWorld({ meta, places: worldPlaces(), blocks });
  assert.equal(bare.getBlock(...BUNDLE), 'block.air', 'ohne den Ort ist die Zelle freier Raum der Nische');
  assert.equal(world.getBlock(...BUNDLE), 'block.seeds');
  assert.ok(BUNDLE[0] >= 4 && BUNDLE[0] <= 8 && BUNDLE[2] >= 9 && BUNDLE[2] <= 14, 'in der Nische x 4…8, z 9…14');
  assert.ok(solidAt(world, BUNDLE[0], BUNDLE[1] - 1, BUNDLE[2]), 'fester Boden unter dem Bündel');
  assert.equal(world.getBlock(BUNDLE[0] - 1, BUNDLE[1], BUNDLE[2]), 'block.stone', 'an der Westwand');
  // Nische ohne Faden: jede freie Zelle Himmels- und lokales Licht 0
  let cells = 0;
  for (let y = 13; y <= 16; y++) for (let z = 9; z <= 14; z++) for (let x = 4; x <= 8; x++) {
    if (world.getBlock(x, y, z) !== 'block.air') continue;
    cells += 1;
    assert.deepEqual(world.lightAt(x, y, z), { sky: 0, local: 0 }, `Nische ${x},${y},${z}`);
  }
  assert.equal(cells, 5 * 6 * 4 - 1, 'die Nische ist frei bis auf das Bündel');
  // saatgut: Standplatz, Bündel in Griffweite
  const stand = (c) => !solidAt(world, c[0], c[1], c[2]) && !solidAt(world, c[0], c[1] + 1, c[2]) && solidAt(world, c[0], c[1] - 1, c[2]);
  for (const id of ['saatgut', 'licht', 'beet']) assert.ok(stand(A[id]), `Anker ${id} ist ein Standplatz`);
  const eye = eyeOf(foot(A.saatgut), BODY);
  const reach = Math.hypot(BUNDLE[0] + 0.5 - eye[0], BUNDLE[1] + 0.5 - eye[1], BUNDLE[2] + 0.5 - eye[2]);
  assert.ok(reach <= WORLD.config.reach, `Griffweite ${reach.toFixed(2)}`);
  assert.ok(Math.abs(reach - 1.5) < 0.01, reach.toFixed(3));
  const sim = { world, actor: { pos: foot(A.saatgut) }, physics: { BODY }, config: WORLD.config };
  assert.equal(checkTarget(sim, BUNDLE), null, 'checkTarget wie seed.take');
});

test('Echte Welt: vom Anker licht reicht die Sichtlinie auf die Ostseite des Bündels, der Faden beleuchtet es', () => {
  const world = realWorld();
  const pos = foot(A.licht);
  const eye = eyeOf(pos, BODY);
  const target = [BUNDLE[0] + 1, BUNDLE[1] + 0.5, BUNDLE[2] + 0.5];          // Mitte der Ostseite
  const dir = target.map((v, i) => v - eye[i]);
  const d = Math.hypot(...dir);
  assert.ok(d < T.THREAD_RANGE, `Abstand ${d.toFixed(2)}`);
  assert.ok(Math.abs(d - 7.65) < 0.01, `Abstand ${d.toFixed(3)} (10.4: 7,7)`);
  assert.equal(raycast(world, eye, dir, d - T.SIGHT_SLACK), null, 'nichts verdeckt die Sicht (wie thread.hold)');
  const hit = raycast(world, eye, dir, d + 1);
  assert.deepEqual([hit.hit, hit.blockId, hit.normal], [BUNDLE, 'block.seeds', [1, 0, 0]], 'der Blick trifft die Ostseite des Bündels');
  // der Blickpunkt als Ziel: der Faden beleuchtet das Bündel, solange die Halterin steht
  const aim = eye.map((v, i) => v + (dir[i] / d) * hit.distance);
  const record = { target: aim, pos, tick: 0 };
  assert.ok(T.lightsCell(record, pos, BUNDLE));
  assert.ok(!T.lightsCell(record, [pos[0] + 1.2, pos[1], pos[2]], BUNDLE), 'weggegangen: erloschen');
  // und withChapter erkennt das in der echten Welt: faden → holen
  const out = Story.withChapter({ hold: () => ({ records: [{ collection: 'thread', id: 'a', value: record }] }) }, fadenprobe)
    .hold({ world, state: { actors: { a: { pos }, b: { pos: foot(A.saatgut) } }, clock: { tick: 0 }, records: { story: { fadenprobe: { step: 'faden', done: [] } } } } }, {});
  assert.deepEqual(out.records.at(-1).value, { step: 'holen', done: ['faden'] });
});

test('Echte Welt: am Anker beet liegen mindestens sechs hackbare Grasfelder mit Luft darüber', () => {
  const world = realWorld();
  const tillable = [];
  for (let z = -1; z <= 4; z++) for (let x = -12; x <= -8; x++) {
    if (world.getBlock(x, 19, z) === 'block.grass' && world.getBlock(x, 20, z) === 'block.air') tillable.push([x, 19, z]);
  }
  assert.equal(tillable.length, 30, 'das ganze Beet: 5 × 6 Felder');
  assert.equal(world.getBlock(A.beet[0], A.beet[1] - 1, A.beet[2]), 'block.grass', 'der Anker steht auf dem Beet');
  const eye = eyeOf(foot(A.beet), BODY);
  const near = tillable.filter(([x, y, z]) => Math.hypot(x + 0.5 - eye[0], y + 0.5 - eye[1], z + 0.5 - eye[2]) <= WORLD.config.reach);
  assert.ok(near.length >= 6, `${near.length} Felder vom Anker aus in Reichweite`);
});

test('Echte Welt: vom Startplatz über den Hofweg in den Stollen bis zur Nische begehbar', () => {
  const world = realWorld();
  const stand = (x, y, z) => !solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z) && solidAt(world, x, y - 1, z);
  const spawn = world.anchors().find((a) => a.placeId === 'weidenhang' && a.id === 'spawn.1').pos;
  assert.ok(stand(...spawn));
  const seen = new Map([[spawn.join(','), null]]);
  const queue = [spawn];
  while (queue.length) {
    const [x, y, z] = queue.shift();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const dy of [0, 1, -1]) {
      const c = [x + dx, y + dy, z + dz];
      if (Math.abs(c[0]) > 40 || Math.abs(c[2]) > 40 || !stand(...c) || (dy === 1 && solidAt(world, x, y + 2, z))) continue;
      if (!seen.has(c.join(','))) { seen.set(c.join(','), [x, y, z].join(',')); queue.push(c); }
    }
  }
  for (const id of ['beet', 'licht', 'saatgut']) assert.ok(seen.has(A[id].join(',')), `${id} ist vom Startplatz aus erreichbar`);
  // der Weg zur Nische führt durch das Tor des Stollens
  const path = [];
  for (let k = A.saatgut.join(','); k; k = seen.get(k)) path.push(k);
  assert.ok(path.some((k) => k.startsWith('18,')), 'durch das Tor bei x 18');
  assert.ok(path.length > 30, `Weglänge ${path.length} Zellen`);
});
