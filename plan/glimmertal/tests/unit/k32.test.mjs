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

// ---------- G21 ----------
const { FEST_SHARE, festGifts, festLight, momentText, sortsOf, withoutWell } = await im('content/people/festbeitrag.js');
const { itemDef } = await im('content/items.js');
const FEST = [['spring', 'blossom', 'item.crop.tulip'], ['summer', null, 'item.food.corn_bread'], ['autumn', null, 'item.crop.wheat'], ['winter', null, 'block.lantern']]
  .map(([season, , own], i) => ({ season, own, i, event: PP.FESTIVALS[i], day: i * 14 + 12, hour: PP.FESTIVALS[i].from + 1 }));
const bag = (g, id) => g.st().records.inventory[id].items;
const have = (g, id, item) => bag(g, id)[item] ?? 0;
/** Beide auf der Platzmitte, zur Festzeit, beide mit denselben Sachen. */
function fest({ day, hour, own }, { done = false, items = { [own]: 4 }, year = 1, records = {} } = {}) {
  const g = partie({ records: { story: after(done ? 'finale' : 'prolog'), ability: done ? { thread: { from: 'prolog' } } : {}, ...records } });
  g.edit((s) => { for (const id of g.ids) s.records.inventory[id] = { items: { ...items } }; });
  g.tick(CL.tickAt(day + (year - 1) * 56, hour));
  const m = g.village().marketAt();
  g.stand({ [g.ids[0]]: m, [g.ids[1]]: [m[0], m[1], m[2] + 1] });
  g.note = () => g.st().records.villageFestival?.[PP.FESTIVALS[Math.floor((day - 1) / 14)].id];
  g.join = (i, itemId) => g.act(g.ids[i], 'village.festival', itemId ? { itemId } : {});
  g.system = () => { const out = V.festSystem.run({ state: g.st(), world: g.world(), config: { village: g.village() } }); if (out) g.edit((s) => { for (const { collection, id, value } of out.records) (s.records[collection] ??= {})[id] = clone(value); }); return !!out; };
  g.rep = () => V.villageReputation(g.st(), 'hedda');
  return g;
}

test('G21: ein Beitrag zählt das Fest und nimmt den Gegenstand, der zweite bringt den gemeinsamen Moment und das Andenken', () => {
  const keep = { spring: ['block.painting', 1], summer: ['block.hay', 2], autumn: ['item.crop.pumpkin', 2], winter: ['block.lantern', 2] };
  for (const f of FEST) {
    assert.equal(itemDef(f.own)?.id ?? f.own, f.own);
    const g = fest(f), [a, b] = g.ids, need = FEST_SHARE[f.season].count, rep = g.rep();
    assert.equal(g.join(0, f.own), 'ok', f.season);
    assert.equal(have(g, a, f.own), 4 - need);
    assert.deepEqual([g.note().by, g.note().shared], [{ [a]: f.own }, undefined]);
    assert.equal(g.rep(), rep + 1, 'der erste Beitrag bringt Ruf');
    assert.equal(g.join(0, f.own), 'not_needed', 'zweimal gibt nichts doppelt');
    assert.match(V.festShare(g.st(), a).missing, /fehlt noch/);
    assert.match(V.festShare(g.st(), b).missing, /hat schon etwas gebracht/);
    const before = [have(g, a, keep[f.season][0]), have(g, b, keep[f.season][0])];
    assert.equal(g.join(1, f.own), 'ok');
    assert.equal(g.rep(), rep + 1, 'der zweite nicht noch einmal');
    assert.ok(Number.isSafeInteger(g.note().shared), f.season);
    const [item, count] = keep[f.season], spent = item === f.own ? need : 0;
    assert.deepEqual([have(g, a, item), have(g, b, item)], [before[0] + count, before[1] - spent + count], `${f.season}: Andenken für jede`);
    const end = clone(g.st().records.inventory);
    for (const i of [0, 1]) assert.equal(g.join(i, f.own), 'not_needed');
    assert.equal(g.system(), false);
    assert.deepEqual(g.st().records.inventory, end);
    assert.equal(V.festShare(g.st(), a).shared, true);
  }
});

test('G21: falscher Gegenstand, zu wenig dabei, leere Hände und die Leihgabe', () => {
  for (const f of FEST) {
    const g = fest(f, { items: { 'block.dirt': 9 } }), { lend, count } = FEST_SHARE[f.season];
    assert.equal(g.join(0, 'block.dirt'), 'invalid', f.season);
    assert.equal(g.act(g.ids[0], 'village.festival', { itemId: 4 }), 'invalid');
    assert.equal(g.act(g.ids[0], 'village.festival', { itemId: f.own, n: 1 }), 'invalid');
    assert.equal(g.join(0, f.own), 'no_material');
    if (count > 1) { g.give(g.ids[0], f.own, count - 1); assert.equal(g.join(0, f.own), 'no_material', 'zwei von drei'); g.give(g.ids[0], f.own, 1 - count); }
    assert.deepEqual(V.festShare(g.st(), g.ids[0]).options, []);
    assert.equal(g.note(), undefined);
    const before = clone(g.st().records.inventory);
    assert.equal(g.join(0), 'ok');
    assert.equal(g.note().by[g.ids[0]], lend.itemId);
    assert.deepEqual(g.st().records.inventory, before, 'die Leihgabe war nie im Inventar');
    assert.ok(FEST_SHARE[f.season].fits(lend.itemId) && PP.personDef(lend.personId));
  }
  assert.deepEqual(FEST.map((f) => FEST_SHARE[f.season].lend.personId), ['rosweth', 'gerda', 'jorin', 'brannik']);
});

test('G21: Sommertafel tauscht die Teller, das Erntefest zählt die Sorten', () => {
  const summer = fest(FEST[1], { items: { 'item.food.corn_bread': 1, 'item.food.carrot_soup': 1 } }), [a, b] = summer.ids;
  summer.edit((s) => { s.records.energy = { [a]: { value: 10 }, [b]: { value: 10 } }; });
  const read = (id) => { const e = summer.st().records.energy[id]; return typeof e === 'number' ? e : e.value ?? e.energy; };
  const start = [read(a), read(b)];
  summer.join(0, 'item.food.corn_bread'); summer.join(1, 'item.food.carrot_soup');
  assert.deepEqual([read(a) - start[0], read(b) - start[1]], [itemDef('item.food.carrot_soup').energy, itemDef('item.food.corn_bread').energy].map((n) => Math.min(n, 90)), 'jede isst das Gericht der anderen');
  const strong = fest(FEST[1], { items: { 'item.food.moon_tea': 1 } });
  strong.join(0, 'item.food.moon_tea'); strong.join(1);
  assert.equal(strong.st().records.buff[strong.ids[1]].kind, itemDef('item.food.moon_tea').buff.kind, 'mit der Stärke dieses Gerichts');
  const g = fest(FEST[2], { items: { 'item.crop.wheat': 1, 'item.crop.corn': 1, 'item.crop.apple': 5 } });
  g.join(0, 'item.crop.apple');
  assert.equal(new Set(g.note().sorts[g.ids[0]]).size, 3, 'möglichst verschiedene');
  g.edit((s) => { s.records.inventory[g.ids[1]] = { items: { 'item.crop.pumpkin': 2, 'item.crop.tulip': 1 } }; });
  g.join(1, 'item.crop.pumpkin');
  assert.equal(sortsOf(g.note()), 5);
  assert.equal(momentText('autumn', { sorts: 5 }), 'Hedda: „Fünf Sorten in zwei Körben! Das schreibe ich auf.“');
});

test('G21: Lichterabend, der Moment kommt mit dem Faden auf die große Laterne', () => {
  const f = FEST[3], g = fest(f, { records: { ability: { thread: { from: 'prolog' } } } }), [a, b] = g.ids;
  g.join(0, f.own);
  assert.equal(g.system(), false);
  g.join(1, f.own);
  assert.equal(g.note().shared, undefined);
  assert.match(V.festShare(g.st(), a).missing, /Faden auf die große Laterne/);
  // Ältere Welten ohne Brunnen: Kein Satz schickt dorthin
  assert.match(V.festShare(g.st(), a, { well: false }).missing, /Faden auf die große Laterne auf dem Marktplatz\.$/);
  for (const x of FEST) assert.doesNotMatch(JSON.stringify(V.festShare(fest(x).st(), a, { well: false })), /Brunnen/);
  // Auch die Beschreibungen und Festsätze nicht, vor und nach dem Finale, im ersten und in den folgenden Jahren
  const texts = [...PP.FESTIVALS.map((f) => f.description), ...Object.values(PP.FESTIVALS_AFTER).flatMap((f) => [f.description, f.again?.description, ...Object.values(f.lines), ...Object.values(f.again?.lines ?? {})])].filter(Boolean);
  assert.ok(texts.filter((x) => /Brunnen/.test(x)).length >= 7);
  for (const x of texts) { const y = withoutWell(x); assert.doesNotMatch(y, /Brunnen/); if (!/Brunnen/.test(x)) assert.equal(y, x); }
  assert.equal(withoutWell(PP.FESTIVALS[0].description), 'Wir schmücken den Marktplatz mit den ersten Blüten.');
  const spring = fest(FEST[0]), greet = (opt) => V.villageConversation(spring.st(), 'rosweth', spring.ids[0], opt).text;
  assert.match(greet(), /Brunnen/);
  assert.match(greet({ well: false }), /Marktplatz/);
  assert.equal(g.system(), false, 'ohne Faden bleibt es dunkel');
  const light = festLight({ market: g.village().marketAt(), well: true });
  // Wer das Dach des Brunnens trifft, meint die Laterne darüber; ein Punkt anderswo auf dem Platz zählt nicht
  const m = g.village().marketAt();
  g.edit((s) => { s.actors[b].pos = [m[0] - 0.5, m[1], m[2] + 0.5]; });
  assert.equal(g.act(b, 'thread.hold', { target: [m[0] - 3, m[1] + 0.05, m[2] + 0.5] }), 'ok');
  assert.equal(g.system(), false, 'irgendwohin zählt nicht');
  g.act(b, 'thread.release', {});
  assert.equal(g.act(b, 'thread.hold', { target: [light[0] - 1.51, m[1] + 3.5, m[2] + 0.5] }), 'ok');
  assert.equal(g.system(), true);
  assert.ok(Number.isSafeInteger(g.note().shared));
  assert.equal(have(g, a, 'block.lantern'), 3 + 2);
  assert.equal(g.system(), false, 'nur einmal');
});

test('G21: Kommt nur eine, zählt das Fest trotzdem, das Andenken oder die Gabe kommt am nächsten Morgen, einmal', () => {
  for (const f of FEST) for (const done of [false, true]) {
    const g = fest(f, { done }), after1 = PP.FESTIVALS_AFTER[f.season];
    g.join(0, f.own);
    const { itemId, count } = done ? after1.gift : FEST_SHARE[f.season].keepsake, before = g.ids.map((id) => have(g, id, itemId));
    assert.equal(g.system(), false, 'am selben Tag noch nicht');
    assert.ok(!g.st().records.story.folgejahr?.done?.includes(after1.marker));
    g.tick(CL.tickAt(f.day + 1, 6));
    assert.equal(g.system(), true);
    assert.deepEqual(g.ids.map((id) => have(g, id, itemId)), before.map((n) => n + count), `${f.season}, ${done ? 'nach' : 'vor'} dem Finale`);
    assert.equal(!!g.st().records.story.folgejahr?.done?.includes(after1.marker), done);
    assert.ok(dayNotes(f.day + 1, g.st().records, { village: true }).some((t) => /aufgehoben/.test(t)));
    assert.ok(!dayNotes(f.day + 2, g.st().records, { village: true }).some((t) => /aufgehoben/.test(t)));
    assert.equal(g.system(), false);
    // im Jahr darauf geht es wieder von vorn, nach dem Finale ohne zweite Gabe
    g.edit((s) => { for (const id of g.ids) s.records.inventory[id] = { items: { [f.own]: 4 } }; delete s.records.ability.thread; });
    g.tick(CL.tickAt(f.day + 56, f.hour));
    assert.deepEqual([g.join(0, f.own), g.join(1, f.own)], ['ok', 'ok']);
    const left = 4 - FEST_SHARE[f.season].count + (itemId === f.own ? 0 : -4 + FEST_SHARE[f.season].count);
    assert.equal(have(g, g.ids[0], itemId), left + (done ? 0 : count), `${f.season}: zweites Jahr`);
  }
});

test('G21: alte Festvermerke ohne by gelten als besucht', () => {
  for (const f of FEST) {
    const g = fest(f, { records: { villageFestival: { [f.event.id]: { year: 1, day: f.day } } } });
    assert.equal(g.join(0, f.own), 'not_needed');
    assert.deepEqual([V.festShare(g.st(), g.ids[0]).old, V.festShare(g.st(), g.ids[0]).missing], [true, '']);
    g.tick(CL.tickAt(f.day + 1, 6));
    assert.equal(g.system(), false, 'und bekommen am Morgen nichts nach');
  }
});

test('G21: Am Lichterabend gehen alle erst arbeiten und stehen von 17 bis 22 Uhr auf dem Platz', () => {
  for (const length of [10, 14, 20]) for (const done of [false, true]) {
    const g = fest(FEST[3], { done, records: { world: { info: { dayLength: length } } } }), records = { ...g.st().records, world: { info: { ...g.st().records.world.info, dayLength: length } } };
    const at = (h, m = 0) => g.village().peopleAt(CL.tickAt(54, h, m, length), records);
    assert.equal(at(12).length, 12);
    assert.ok(at(10).filter((p) => p.activity === 'work').length >= 10);
    for (const [h, m] of [[17, 0], [19, 30], [21, 59]]) assert.ok(at(h, m).every((p) => p.activity === 'festival'), `${length} Minuten, ${h}:${m}`);
    assert.ok(at(1).every((p) => p.activity === 'door'));
  }
});

test('G21: Bild der Beiträge: beide am Brunnen, am Lichterabend erst dunkel, dann hell', () => {
  const g = fest(FEST[3]), market = g.village().marketAt(), [a, b] = g.ids;
  for (const f of FEST) {
    const saved = { by: { [a]: f.own, [b]: FEST_SHARE[f.season].lend.itemId } };
    const none = festGifts({ season: f.season, saved: null, order: g.ids, market, well: true });
    const quiet = festGifts({ season: f.season, saved, order: g.ids, market, well: true }), lit = festGifts({ season: f.season, saved, order: g.ids, market, well: true, age: 2 });
    assert.equal(quiet.props.length - none.props.length, 2, f.season);
    assert.equal(new Set(quiet.props.map((p) => p.id)).size, quiet.props.length);
    assert.ok(lit.props.length > quiet.props.length, 'der Moment bringt Teilchen');
    assert.equal(festGifts({ season: f.season, saved, order: g.ids, market, well: true, age: 20 }).props.length, quiet.props.length);
    assert.ok(momentText(f.season, { dish: 'Rübensuppe', other: 'Bo' }).length < 110);
  }
  const glow = (age) => festGifts({ season: 'winter', saved: { by: {} }, order: g.ids, market, well: true, age }).props.find((p) => p.id === 'fest.licht').glow;
  assert.ok(glow(null) < 0.2 && glow(3) > 1);
});

// Himmel am Lichterabend: was play.js zeigt, aus Spieltag und Uhr
const { lanternMinute, skyAt, NIGHT_LIGHT } = await im('render/sky.js');
const skyOn = (day, m) => skyAt(V.darkEarly(day) ? lanternMinute(m % 1440) : m % 1440);
test('G21: Nur am Tag des Lichterabends dunkelt der Himmel früher, um 17 Uhr ist Nacht', () => {
  const dark = [];
  for (let day = 1; day <= 112; day += 1) {
    if (V.darkEarly(day)) { dark.push(day); continue; }
    for (let m = 360; m < 1560; m += 20) assert.deepEqual(skyOn(day, m), skyAt(m), `Tag ${day}, Minute ${m}`);
  }
  assert.deepEqual(dark, [54, 110], 'Tag 12 im Winter, in jedem Jahr');
  for (const day of [53, 55]) assert.ok(skyOn(day, 1020).light === 1 && skyOn(day, 1020).stars === 0, 'Tag davor und danach: um 17 Uhr heller Tag');
  for (let m = 360; m <= 840; m += 5) assert.deepEqual(skyOn(54, m), skyAt(m), 'bis 14 Uhr wie immer');
  const four = skyOn(54, 960);
  assert.ok(four.sun && four.light > 0.6 && four.light < 0.9 && four.tint[0] > four.tint[2], '16 Uhr: warmes Abendlicht');
  for (let m = 1020; m < 1560; m += 1) {
    const s = skyOn(54, m);
    assert.ok(s.light === NIGHT_LIGHT && s.stars === 1 && s.sun === null && s.moon, `Minute ${m}: Nacht mit Sternen und Mond, ohne Sonne`);
  }
});

test('G21: Der Himmel am Lichterabend läuft stetig und nie rückwärts, auch um 17 und 22 Uhr und am Ende des Tags', () => {
  let last = 359.5, prev = skyOn(54, 359.99);
  for (let m = 360; m < 1560; m += 0.25) {
    const shown = lanternMinute(m % 1440), abs = shown < 360 ? shown + 1440 : shown, s = skyOn(54, m);
    assert.ok(abs > last && abs - last < 1, `Minute ${m}: ${last} → ${abs}`);
    assert.ok(Math.abs(s.light - prev.light) < 0.012 && Math.abs(s.stars - prev.stars) < 0.03, `Minute ${m}`);
    for (const k of ['color', 'zenith', 'tint']) assert.ok(s[k].every((v, i) => Math.abs(v - prev[k][i]) < 0.015), `${k}, Minute ${m}`);
    for (const k of ['sun', 'moon']) if (s[k] && prev[k]) assert.ok(Math.hypot(...s[k].map((v, i) => v - prev[k][i])) < 0.01, `${k}, Minute ${m}`);
    last = abs; prev = s;
  }
  assert.ok(Math.abs(lanternMinute(119.99) - 119.99) < 0.01, 'um 02:00 zeigt er wieder die Uhrzeit');
});

// ---------- G23 ----------
const { FRIEND_UNLOCKS } = await im('content/people/unlocks.js');
const { findCircle } = await im('sim/finds.js');
const DAILY = (id) => PP.personDef(id).gift.itemId;

test('G23: Reden bringt je Person einmal in der Woche Ruf, ein Geschenk einmal in der Woche zwei, beide Lieblingsgeschenke zählen zusammen', () => {
  const g = partie({ records: { story: after('prolog') } }), [a, b] = g.ids, rep = () => V.villageReputation(g.st(), 'lotte'), person = PP.personDef('lotte');
  for (const id of g.ids) { g.give(id, person.gift.itemId, 5); g.give(id, person.alsoLikes.itemId, 5); }
  const give = (id, item) => { g.beside('lotte'); return g.act(id, 'village.gift', { personId: 'lotte', itemId: item }); };
  g.tick(CL.tickAt(1, 9));
  assert.equal(g.talk(a, 'lotte'), 'ok');
  assert.equal(V.villageConversation(g.st(), 'lotte', a).giftOpen, true);
  assert.equal(give(a, person.gift.itemId), 'ok');
  assert.equal(rep(), 3);
  assert.equal(V.villageConversation(g.st(), 'lotte', b).giftOpen, false, 'die Karte sagt es beiden vorher');
  for (const [id, item] of [[a, person.alsoLikes.itemId], [b, person.gift.itemId]]) assert.equal(give(id, item), 'not_needed');
  const heard = new Set();
  for (let day = 2; day <= 7; day += 1) {
    g.tick(CL.tickAt(day, 9));
    assert.equal(g.talk(a, 'lotte'), 'ok', 'jeden Tag ein neuer Satz bleibt');
    heard.add(g.said(a));
    assert.equal(give(b, person.alsoLikes.itemId), 'not_needed', `Tag ${day}`);
  }
  assert.ok(heard.size >= 5);
  assert.equal(rep(), 3, 'die ganze Woche nichts dazu');
  g.tick(CL.tickAt(8, 9));
  assert.deepEqual([g.talk(b, 'lotte'), give(b, person.alsoLikes.itemId), rep()], ['ok', 'ok', 6]);
  g.tick(CL.tickAt(15, 9));
  assert.equal(g.talk(b, 'lotte'), 'ok');
  assert.equal(rep(), 7, 'die Wochen laufen über die Jahreszeit weiter');
});

test('G23: Jahresskript, ohne Geschichte höchstens Ruf 12 nach zwei Wochen, die dritte Stufe frühestens in der vierten', () => {
  const run = (withStory) => {
    const g = partie({ records: { story: after('finale'), villagePace: { main: { day: 1 } }, sideStory: Object.fromEntries(ALL.map((id) => [id, { step: PP.SIDE_END, done: [] }])) } });
    const [a, b] = g.ids, log = [];
    if (withStory) g.edit((s) => { s.records.villageReputation = reps(3 + 3 + 1); });                 // Dank eines Kapitels, eine Nebengeschichte, ein Abspann
    for (let day = 1; day <= 56; day += 1) {
      const f = PP.FESTIVALS.find((x, i) => day === i * 14 + 12);
      for (const id of ALL) {
        g.tick(CL.tickAt(day, 9));
        if (!g.village().peopleAt(g.st().clock.tick).some((p) => p.id === id)) continue;
        const { quest } = PP.personDef(id);
        g.edit((s) => { s.records.inventory[a].items = { [DAILY(id)]: 1, [quest.request.itemId]: quest.request.count + 1 }; });
        g.talk(a, id); g.beside(id);
        g.act(a, 'village.gift', { personId: id, itemId: DAILY(id) });
        if (day <= 2 || id === 'fabius') { g.act(a, 'village.quest.accept', { personId: id }); g.act(a, 'village.quest.complete', { personId: id }); }
      }
      if (f) {
        g.tick(CL.tickAt(day, f.from + 1));
        const m = g.village().marketAt();
        g.stand({ [a]: m, [b]: [m[0], m[1], m[2] + 1] });
        g.act(a, 'village.festival', {}); g.act(b, 'village.festival', {});
      }
      log.push(Object.fromEntries(ALL.map((id) => [id, V.villageReputation(g.st(), id)])));
    }
    return log;
  };
  const plain = run(false), most = (day) => Math.max(...Object.values(plain[day - 1]));
  assert.ok(most(14) <= 12, `Tag 14: ${most(14)}`);
  assert.ok(most(14) >= 10, 'wer alles mitnimmt, kommt voran');
  const first = (log) => log.findIndex((r) => Object.values(r).some((v) => v >= 20)) + 1;
  assert.ok(first(plain) >= 22, `ohne Geschichte Stufe 3 am Tag ${first(plain)}`);
  const told = run(true);
  assert.ok(first(told) >= 15, `mit Geschichte Stufe 3 am Tag ${first(told)}`);
  assert.ok(first(plain) > 0, 'im ersten Jahr zu schaffen');
});

test('G23: Dritte Stufe je Person, die alte Hilfe bleibt oder wächst', () => {
  const third = FRIEND_UNLOCKS.filter((u) => u.stage === 3);
  assert.equal(third.length, 12);
  assert.ok(third.every((u) => u.kind === 'help' && u.reputation === 20));
  const help = (id, kind, value = 20) => V.friendHelps({ villageReputation: { [id]: { value } } }, kind).find((u) => u.personId === id);
  const world = { getBlock: (x, y, z) => (y === 19 ? 'block.soil_sown' : 'block.trough') };
  const run = (id, day, value = 20) => {
    const field = Object.fromEntries(Array.from({ length: 12 }, (_, x) => [`${x},19,0`, { pos: [x, 19, 0], tilled: 0, crop: { id: 'crop.carrot', sown: 0, by: 'a', days: 1 } }]));
    const records = { villageReputation: { [id]: { value } }, calendar: { main: { day } }, friendHelp: { main: { day: day - 1 } }, field, trough: { '9,20,9': { pos: [9, 20, 9], feed: 0 } } };
    return V.friendshipSystem.run({ world, state: { seed: 277, records, clock: { tick: 0 }, actors: {} } }).records;
  };
  /** Was in 60 Tagen in der Kiste lag: { Sache: [Tage, Stück je Mal] } */
  const box = (id, value) => { const out = {}; for (let day = 1; day <= 56; day += 1) for (const r of run(id, day, value)) if (r.collection === 'delivery') for (const [k, n] of Object.entries(r.value.items)) { out[k] ??= [0, n]; out[k][0] += 1; } return out; };
  assert.deepEqual(box('brannik'), { 'item.ingot.iron': [14, 1] });
  assert.deepEqual(box('lotte'), { 'item.food.strawberry_cake': [14, 1] });
  assert.deepEqual(box('anselm'), { 'item.honey': [14, 1] });
  assert.deepEqual(box('gerda'), { 'item.food.beet_stew': [14, 1] });
  assert.deepEqual(box('pim'), { 'item.seed.sunflower': [14, 2], 'item.glimmer.funke': [14, 2] });
  assert.equal(box('mira')['item.food.moon_tea'][1], 1);
  assert.equal(box('jorin')['block.log'][1], 6);
  assert.deepEqual([box('fabius', 8), box('fabius')], [{ 'item.cloth': [4, 1] }, { 'item.cloth': [12, 1] }]);
  assert.ok(Object.keys(box('hedda')).every((k) => k.startsWith('item.seed') || k.startsWith('item.feed')), 'Heddas Saat bleibt');
  assert.equal(help('hedda', 'wishes').limit, 3);
  assert.equal(run('ole', 5).find((r) => r.collection === 'trough').value.feed, 4);
  const dry = [5, 6, 7, 9, 10].map((d) => [run('rosweth', d, 8), run('rosweth', d)].map((x) => x.filter((r) => r.collection === 'field').length)).find(([n]) => n);
  assert.deepEqual(dry, [4, 8]);
  // Selma: genau statt Kreis
  const find = { find: { main: { n: 3, pos: [4, 20, -9] } } };
  assert.ok(findCircle(find, 1).radius > 0);
  assert.deepEqual(findCircle(find, 1, !!help('selma', 'find')), { pos: [4, 20, -9] });
  assert.equal(help('selma', 'find', 19), undefined);
});

test('G23: Gespeicherte Welten behalten ihren Ruf und jede Freischaltung', () => {
  for (const id of ['tal-frueh-1.1', 'tal-mitte-1.1', 'tal-weit-1.1']) {
    const before = saved(id), g = partie({ state: before });
    for (const u of FRIEND_UNLOCKS) assert.equal(V.friendUnlocked(g.st().records, u.id), (before.records.villageReputation?.[u.personId]?.value ?? 0) >= u.reputation, `${id} ${u.id}`);
    const rep = (p) => V.villageReputation(g.st(), p), was = Object.fromEntries(ALL.map((p) => [p, rep(p)]));
    for (const p of ALL) if (g.village().peopleAt(g.st().clock.tick).some((x) => x.id === p)) g.talk(g.ids[0], p);
    assert.ok(ALL.every((p) => rep(p) >= was[p] && rep(p) <= was[p] + 1));
  }
});

test('H19 · An vollen Tagen fällt nichts Einmaliges von der Morgenkarte: Fest, Geschichte und Fund gehen vor „In drei Tagen …“', () => {
  for (const day of [26, 54]) {
    const records = { find: { main: { n: (day + 2) / 4, pos: [0, 20, 0] } }, villagePace: { news: { day, fresh: ['jorin'], known: [] } }, story: { prolog: { step: 'frei', done: ['hof'] } } };
    const quiet = dayNotes(day, { ...records, villagePace: {} }, { village: true });
    assert.deepEqual(quiet.map((n) => n.split(' ')[0]), ['Heute', 'In', 'In'], `Tag ${day}: alle drei passen`);
    const full = dayNotes(day, records, { village: true, shadows: true });
    assert.equal(full.length, 3);
    for (const sign of [/^Heute ist/, /^Jorin hat etwas mit euch vor/, /gefunkelt/]) assert.ok(full.some((n) => sign.test(n)), `Tag ${day}: ${sign} in ${full.join(' | ')}`);
  }
});
