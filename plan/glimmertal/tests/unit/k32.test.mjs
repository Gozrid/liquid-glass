// Korrekturen k32: G22 Nebengeschichten im ersten Jahr und verteilt danach · G21 Feste zu zweit · G23 Ruf je Woche und dritte Stufe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';
import { atStep, partie } from '../fixtures/geschichte.mjs';

const im = (file) => import(mod(`glimmer/${file}`));
const V = await im('sim/village.js'), CL = await im('sim/clock.js'), PP = await im('content/people/index.js');
const { STORY_CHAPTERS, blockTable } = await im('content/catalog.js');
const { decodeWorld } = await im('save/codec.js'), { validatePlace } = await im('place-format.js');
// Oberfläche nur für die reine Zusammenstellung: Kern und Baukasten der Shell brauchen einen Browser
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = { '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };"),
  '/assets/js/os/kit.js': source('export const style = () => {};') };
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context), file = Object.keys(stubs).find((f) => result.url.endsWith(f));
  return file ? { url: stubs[file], format: 'module', shortCircuit: true } : result;
} });
const { journalStories } = await im('ui/journal.js');
hook.deregister();
const { dayNotes } = await im('sim/farm.js');
const { WARDROBE, keepsakesOf } = await im('content/looks.js');

const blocks = blockTable(), clone = (v) => JSON.parse(JSON.stringify(v));
const saved = (id) => clone(decodeWorld(readFileSync(new URL(`../fixtures/saves/${id}.glimmertal.world`, import.meta.url), 'utf8'), { blocks, validatePlace }));
const story = (id) => PP.sideStoryOf(id);
const ALL = PP.PEOPLE.map((p) => p.id);
const reps = (value) => Object.fromEntries(ALL.map((id) => [id, { value }]));
/** Stand mit abgeschlossenen Kapiteln bis einschließlich chapter ('' = keines). */
const after = (chapter) => {
  const ids = Object.keys(STORY_CHAPTERS), next = ids[ids.indexOf(chapter) + 1];
  return atStep(next, STORY_CHAPTERS[next].steps[0].id);
};
const stateOf = (records, day = 9) => ({ records, clock: { tick: CL.tickAt(day, 10) }, actors: { a: {}, b: {} } });
const stage = (records, id, day) => V.villageSideStory(stateOf(records, day), id)?.stage ?? null;
const morning = (state) => V.paceSystem.run({ state })?.records ?? [];

// ---------- G22 ----------
const BEFORE_CHAPTER = [['pim', 'prolog'], ['jorin', 'altwald'], ['ole', 'spiegelsee'], ['brannik', 'kammgebirge'], ['rosweth', 'daemmermoor'], ['mira', 'daemmermoor']];
const AFTER_FINALE = [['hedda', 0], ['gerda', 0], ['lotte', 5], ['anselm', 10], ['selma', 15], ['fabius', 20]];

test('G22: jede Zeile der Tabelle, vorher und nachher', () => {
  assert.deepEqual([...BEFORE_CHAPTER, ...AFTER_FINALE].map(([id]) => id).sort(), [...ALL].sort());
  for (const [id, chapter] of BEFORE_CHAPTER) {
    const open = after(chapter), steps = STORY_CHAPTERS[chapter].steps, last = steps.at(-2).id;
    const wait = atStep(chapter, last);
    assert.equal(stage({ story: wait, villageReputation: reps(9) }, id), null, `${id}: Kapitel noch nicht auf frei`);
    assert.equal(stage({ story: open, villageReputation: reps(9) }, id), 'active', id);
    assert.equal(stage({ story: open }, id), 'locked', `${id}: Ruf fehlt`);
    // Zu früh lehnt auch die Regel ab
    const [ctx, act] = [{ state: stateOf({ story: wait, villageReputation: reps(9) }), config: {} }, { actorId: 'a', payload: { personId: id, stepId: story(id).steps[0].id } }];
    assert.ok(V.villageRules['village.side'](ctx, act).reject);
  }
  const done = { story: after('finale'), villageReputation: reps(4), villagePace: { main: { day: 30 } } };
  for (const [id, days] of AFTER_FINALE) {
    assert.equal(stage({ story: atStep('finale', 'abspann'), villageReputation: reps(9) }, id, 60), null, `${id} vor dem Abspann`);
    if (days) assert.equal(stage(done, id, 30 + days - 1), null, `${id} am Tag davor`);
    assert.equal(stage(done, id, 30 + days), 'active', id);
  }
  assert.equal(Math.max(...AFTER_FINALE.map(([, n]) => n)), 20, 'die letzte frühestens 20 Tage nach dem Abspann');
});

test('G22: Worauf eine Geschichte wartet, steht auf der Dorfseite', () => {
  const r = { story: after('altwald'), villageReputation: { jorin: { value: 1 }, pim: { value: 3 } } };
  const list = journalStories(r, { day: 9 }), text = Object.fromEntries(list.rows.map((x) => [x.personId, x.text]));
  assert.deepEqual([list.told, list.count], [0, 12]);
  assert.match(text.jorin, /noch 2 Herzen$/);
  assert.match(text.ole, /nach dem Spiegelsee$/);
  assert.match(text.hedda, /nach dem Finale$/);
  assert.match(text.pim, /Schritt 1 von 3/);
  assert.equal(list.rows[0].personId, 'pim', 'die offene steht vorn');
  assert.equal(journalStories({ story: atStep('prolog', 'ankunft') }, { day: 1 }).count, 0, 'vor der ersten keine Zeilen');
  const late = { story: after('finale'), villageReputation: reps(4), villagePace: { main: { day: 30 } } };
  assert.match(journalStories(late, { day: 32 }).rows.find((x) => x.personId === 'lotte').text, /in 3 Tagen$/);
  assert.match(journalStories(late, { day: 34 }).rows.find((x) => x.personId === 'lotte').text, /morgen$/);
});

test('G22: Wer nur der Geschichte folgt, findet nach jedem Kapitel eine offene Nebengeschichte und nach dem Abspann keine ohne Ruf', () => {
  const g = partie({ records: { storySettings: { main: { peaceful: true } } }, items: { 'block.plank': 40, 'item.cloth': 4, 'item.crop.carrot': 20, 'item.seed.carrot': 4, 'block.log': 20, 'block.ore_glimmer': 2, 'item.ore.glimmer': 2 } });
  const [a] = g.ids, open = () => ALL.filter((id) => V.villageSideStory(g.st(), id)?.stage === 'active');
  g.until('prolog', 'ankunft');
  g.beside('hedda');
  for (const stage of ['accept', 'complete']) assert.equal(g.act(a, `village.quest.${stage}`, { personId: 'hedda' }), 'ok', stage);
  for (const chapter of ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale']) {
    const ids = Object.keys(STORY_CHAPTERS), next = ids[ids.indexOf(chapter) + 1];
    g.until(next, STORY_CHAPTERS[next].steps[0].id);
    assert.equal(g.st().records.story[chapter].step, 'frei', chapter);
    if (chapter === 'prolog') continue;
    // Das Gespräch zum Auftakt des nächsten Kapitels und die Heimkehr haben gereicht: niemand wurde sonst besucht
    const expect = { altwald: 'jorin', spiegelsee: 'ole', kammgebirge: 'brannik', daemmermoor: 'mira' }[chapter];
    if (expect) assert.ok(open().includes(expect), `${chapter}: ${open()} · Ruf ${JSON.stringify(g.st().records.villageReputation)}`);
  }
  const { records, clock } = g.st(), day = CL.timeOf(clock.tick).day;
  assert.equal(records.villagePace.main.day, day, 'der Tag des Abspanns');
  for (const id of ALL) assert.ok(V.villageReputation(g.st(), id) >= V.FINALE_REPUTATION, id);
  for (let d = day; d <= day + 20; d += 1) for (const id of ALL) {
    const view = V.villageSideStory({ ...g.st(), clock: { tick: CL.tickAt(d, 10) } }, id);
    assert.notEqual(view?.stage, 'locked', `${id} an Tag ${d}`);
    if (d === day + 20) assert.equal(view.stage, 'active', id);
  }
  assert.equal(g.st().records.story.folgejahr.step, 'jahr');
  assert.equal(g.talk(a, 'gerda'), 'ok');
  assert.equal(g.st().records.story.folgejahr.step, 'geschichten');
});

test('G22: Vor dem Finale spricht in diesen Geschichten niemand vom leuchtenden Baum oder den Inseln', () => {
  for (const [id] of BEFORE_CHAPTER) {
    const s = story(id), all = [s.done, ...Object.values(s.doneBy ?? {}), ...s.steps.flatMap((x) => [x.text, x.reply, x.until?.text ?? ''])].join(' ');
    assert.doesNotMatch(all, /Leuchtbaum|Baum wieder|Leuchten|Himmelsinsel|eure Inseln|Sturmwächter/, id);
  }
});

test('G22: Miras Zusatz gilt, bis der Ballon geflickt ist. Der Stoff lässt sich trotzdem abgeben', () => {
  const at = (chapters) => V.villageSideStory(stateOf({ story: chapters, sideStory: { mira: { step: 'stoff', done: ['zeichen'] } } }), 'mira').text;
  assert.match(at(after('daemmermoor')), /Erst euer Ballon, dann meine Zettel\./);
  assert.doesNotMatch(at(atStep('finale', STORY_CHAPTERS.finale.steps[STORY_CHAPTERS.finale.steps.findIndex((s) => s.id === 'ballon') + 1].id)), /Erst euer Ballon/);
  assert.doesNotMatch(at(after('finale')), /Erst euer Ballon/);
  const g = partie({ records: { story: after('daemmermoor'), sideStory: { mira: { step: 'stoff', done: ['zeichen'] } } }, items: { 'item.cloth': 1 } });
  g.beside('mira');
  assert.equal(g.act(g.ids[0], 'village.side', { personId: 'mira', stepId: 'stoff' }), 'ok');
  assert.equal(g.st().records.sideStory.mira.step, 'lesen');
});

test('G22: Jorins Wahl zählt erst, wenn beide dasselbe wählen, und bestimmt Schlusssatz und Ort', () => {
  for (const [choice, other, end] of [['hof', 'dorf', /Hofweg jetzt jede Woche/], ['dorf', 'hof', /Pim misst die Linden/]]) {
    const g = partie({ records: { story: after('altwald'), sideStory: { jorin: { step: 'wahl', done: ['linden', 'zaun'] } } } });
    const [a, b] = g.ids, send = (id, c) => g.act(id, 'village.side', { personId: 'jorin', stepId: 'wahl', ...(c ? { choice: c } : {}) });
    g.beside('jorin');
    assert.equal(send(a), 'invalid');
    assert.equal(send(a, 'moor'), 'invalid');
    assert.equal(send(a, other), 'ok');
    const side = (id) => V.villageConversation(g.st(), 'jorin', id).side.step;
    assert.deepEqual([side(a).mine, side(a).theirs, side(b).mine, side(b).theirs], [other, null, null, other]);
    assert.equal(send(b, choice), 'ok');
    assert.equal(V.villageSideStory(g.st(), 'jorin').stage, 'active', 'noch uneins');
    assert.equal(send(b, choice), 'not_needed');
    assert.equal(send(a, choice), 'ok', 'umentschieden');
    const rec = g.st().records.sideStory.jorin;
    assert.deepEqual([rec.step, rec.choice, rec.votes], [PP.SIDE_END, choice, undefined]);
    assert.match(V.villageSideStory(g.st(), 'jorin').text, end);
    assert.equal(send(b, choice), 'not_needed');
  }
  // Alter Schluss ohne Wahl: erzählt, keine Frage mehr
  const old = { story: after('finale'), sideStory: { jorin: { step: PP.SIDE_END, done: ['linden', 'zaun'], reward: { itemId: 'block.log', count: 10, by: 'a', day: 3 } } } };
  assert.equal(stage(old, 'jorin'), 'completed');
});

test('G22: Ankündigung am nächsten Morgen, einmal, und nie nachträglich in alten Welten', () => {
  const put = (state, list) => { for (const { collection, id, value } of list) (state.records[collection] ??= {})[id] = value; return state; };
  const at = (day, records) => ({ ...stateOf(records, day), records: { calendar: { main: { day } }, ...records } });
  let s = put(at(5, { story: atStep('altwald', 'heimkehr') }), []);
  put(s, morning(s));
  assert.deepEqual(s.records.villagePace.news.fresh, []);
  s = at(6, { ...s.records, story: after('altwald'), villageReputation: { jorin: { value: 4 } }, calendar: { main: { day: 6 } } });
  put(s, morning(s));
  assert.equal(V.paceNote(6, s.records), 'Jorin hat etwas mit euch vor.');
  assert.ok(dayNotes(6, s.records, { village: true }).includes('Jorin hat etwas mit euch vor.'));
  assert.equal(morning(s).length, 0, 'einmal je Tag');
  assert.equal(V.paceNote(7, s.records), '');
  s = at(7, { ...s.records, calendar: { main: { day: 7 } } });
  put(s, morning(s));
  assert.deepEqual(s.records.villagePace.news.fresh, [], 'kein zweites Mal');
  // Mehrere auf einmal
  s = at(8, { ...s.records, story: after('daemmermoor'), villageReputation: reps(6), calendar: { main: { day: 8 } } });
  put(s, morning(s));
  assert.match(V.paceNote(8, s.records), /^In Lindhain warten 5 neue Geschichten auf euch\.$/);
  // Welt aus 1.1 nach dem Finale
  const old = at(40, { story: after('finale'), villageReputation: reps(6), calendar: { main: { day: 40 } } });
  put(old, morning(old));
  assert.deepEqual([old.records.villagePace.news.fresh, old.records.villagePace.news.known.length], [[], 12]);
});

test('G22: Welten aus 1.1 behalten alles, Begonnenes schließt sich nie, und jede Geschichte lässt sich zu Ende spielen', () => {
  // beendetes Finale ohne villagePace: alle offen
  for (const id of ALL) assert.equal(stage({ story: after('finale'), villageReputation: reps(6) }, id, 1), 'active', id);
  // begonnen, obwohl das Kapitel nach neuer Ordnung noch fehlte, und ohne Ruf
  for (const id of ALL) assert.equal(stage({ story: atStep('altwald', 'auftakt'), sideStory: { [id]: { step: story(id).steps[1].id, done: [story(id).steps[0].id] } } }, id), 'active', id);
  for (const id of ['tal-frueh-1.1', 'tal-mitte-1.1', 'tal-weit-1.1', 'lindhain-nach-dem-abspann-0.95', 'glimmertal-vollversion-1.0']) {
    const state = saved(id), had = clone(state.records.sideStory ?? {});
    const finale = V.finaleDone(state.records);
    for (const person of ALL) {
      const view = V.villageSideStory(state, person);
      if (had[person]?.reward) assert.equal(view.stage, 'completed', `${id}/${person}`);
      else if (had[person]) assert.equal(view.stage, 'active', `${id}/${person}`);
      else if (finale) assert.ok(view, `${id}/${person} bleibt offen`);
    }
    if (!finale) continue;
    // alles zu Ende spielen, von jedem Zwischenstand aus
    state.records.villageReputation = reps(6);
    state.records.villageTalk = {}; state.records.villageDaily = {};
    const length = CL.dayLengthOf(state.records), { day } = CL.timeOf(state.clock.tick, length);
    state.clock.tick = CL.tickAt(day - CL.calendarOf(day).dayOfSeason + 14 + 3, 10, 0, length);   // Fabius ist da
    const g = partie({ state, items: {} }), [a, b] = g.ids;
    for (const s of PP.SIDE_STORIES) for (const step of s.steps) if (step.request) g.give(a, step.request.itemId, step.request.count);
    if (g.st().records.story.folgejahr?.step === 'jahr' || !g.st().records.story.folgejahr) assert.equal(g.talk(a, 'hedda'), 'ok');
    for (const person of ALL) for (let i = 0; i < 4 && V.villageSideStory(g.st(), person).stage !== 'completed'; i += 1) {
      const { step } = V.villageSideStory(g.st(), person), choice = step.choices ? { choice: 'hof' } : {};
      g.beside(person);
      assert.equal(g.act(a, 'village.side', { personId: person, stepId: step.id, ...choice }), 'ok', `${id}/${person}/${step.id}`);
      if (step.choices) assert.equal(g.act(b, 'village.side', { personId: person, stepId: step.id, ...choice }), 'ok');
    }
    assert.ok(ALL.every((person) => V.villageSideStory(g.st(), person).stage === 'completed'), id);
    if (g.st().records.story.folgejahr?.step !== 'frei') { g.edit((st) => { st.records.villageDaily = {}; }); g.talk(a, 'hedda'); }
    assert.equal(g.st().records.story.folgejahr.step, 'frei', `${id}: Ein Jahr danach endet`);
  }
});

test('G22: „Ein Jahr danach“ aus jedem gespeicherten Stand', () => {
  const all = Object.fromEntries(PP.SIDE_STORIES.map((s) => [s.personId, { step: PP.SIDE_END, done: s.steps.map((x) => x.id), reward: { ...s.reward, by: 'x', day: 3 } }]));
  for (const [step, done, told, end] of [['jahr', [], {}, 'geschichten'], ['jahr', ['fest.spring'], {}, 'geschichten'], ['jahr', [], all, 'frei'], ['geschichten', ['jahr'], {}, 'geschichten'], ['frei', ['jahr', 'geschichten'], all, 'frei']]) {
    const g = partie({ records: { story: { ...after('finale'), folgejahr: { step, done } }, sideStory: told } });
    assert.equal(g.talk(g.ids[0], 'gerda'), 'ok');
    assert.equal(g.st().records.story.folgejahr.step, end, `${step}/${Object.keys(told).length}`);
    assert.deepEqual(g.st().records.story.folgejahr.done.filter((x) => x.startsWith('fest')), done.filter((x) => x.startsWith('fest')));
  }
});

test('G22: Abendrot ist der Lohn von Fabius, auch für Welten, in denen seine Geschichte früher endete', () => {
  const piece = WARDROBE.find((p) => p.id === 'abendrot');
  assert.equal(story('fabius').reward.itemId, piece.item);
  assert.deepEqual([...piece.unlocks].sort(), ['bottomColor.16', 'topColor.16']);
  const old = { story: after('finale'), sideStory: { fabius: { step: PP.SIDE_END, done: ['pass', 'laterne'], reward: { itemId: 'item.seed.tomato', count: 4, by: 'a', day: 3 } } } };
  assert.ok(JSON.stringify(keepsakesOf(old)).includes('abendrot'));
  assert.ok(!JSON.stringify(keepsakesOf({ story: after('finale') })).includes('abendrot'));
});
