// k28 · Das Dorf hat etwas zu sagen: G8 Sätze und Auswahl, G4 Auftakt und Heimkehr, G11 nächstes Fest, G19 Feste ab dem zweiten Jahr
//   node --test plan/glimmertal/tests/unit/k28.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { atStep, partie } from '../fixtures/geschichte.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const { PEOPLE, FESTIVALS, FESTIVALS_AFTER, SIDE_STORIES, personDef } = await load('content/people/index.js');
const { CHAPTER_ORDER, FESTIVAL_EVE, linesOf } = await load('content/people/lines.js');
const { nextFestival, villageConversation, villageFestival, villageReputation } = await load('sim/village.js');
const { clockFor, tickAt, YEAR_DAYS } = await load('sim/clock.js');
const { weatherOf, wetsFields } = await load('content/farm.js');
const { STORY_CHAPTERS } = await load('content/catalog.js');

const NOON = 13;
const at = (g, day, hour = NOON) => g.tick(tickAt(day, hour));
const heard = (g, slot, id) => { const out = g.talk(g.ids[slot], id); return out === 'ok' ? g.said(g.ids[slot]) : out; };

// ---------------------------------------------------------------------------
// G8 · Sätze und Auswahl
// ---------------------------------------------------------------------------
test('G8 Sätze: 23 je Person, alle verschieden, höchstens 170 Zeichen', () => {
  const all = [];
  for (const person of PEOPLE) {
    const l = linesOf(person.id);
    const own = [l.hello, person.greeting, person.familiar, ...l.daily, ...Object.values(l.seasons), l.rain, l.snow, ...CHAPTER_ORDER.map((id) => l.chapters[id]), ...l.after];
    assert.equal(own.length, 23, person.id);
    all.push(...own, ...[l.story?.before, l.story?.during, l.story?.home].filter(Boolean));
  }
  assert.equal(new Set(all).size, all.length, 'kein Satz doppelt');
  for (const text of all) assert.ok(text.length >= 5 && text.length <= 170, text);
  assert.deepEqual(PEOPLE.filter((p) => linesOf(p.id).story).map((p) => linesOf(p.id).story.chapter).sort(), ['altwald', 'daemmermoor', 'finale', 'kammgebirge', 'spiegelsee']);
});

test('G8 Ansprechen und Reden: erst der Gruß, dann ein Satz je Tag, am nächsten Tag wieder der Gruß', () => {
  const g = partie();
  const [a, b] = g.ids;
  at(g, 1);
  const open = (id, who = 'gerda') => villageConversation(g.st(), who, id);
  assert.equal(open(a).text, linesOf('gerda').hello);
  assert.equal(open(a).talkOpen, true);
  const first = heard(g, 0, 'gerda');
  assert.equal(villageReputation(g.st(), 'gerda'), 1);
  assert.equal(open(a).talkOpen, false, 'heute schon geredet');
  assert.equal(open(b).talkOpen, true, 'die andere darf noch fragen');
  assert.equal(heard(g, 0, 'gerda'), 'not_needed');
  assert.equal(heard(g, 1, 'gerda'), first, 'am selben Tag hören beide denselben Satz');
  assert.equal(villageReputation(g.st(), 'gerda'), 1, 'der Ruf wächst einmal am Tag');
  assert.equal(g.st().records.villageDaily.gerda.n, 1);
  at(g, 2);
  assert.equal(open(a).text, linesOf('gerda').hello);
  assert.equal(open(a).talkOpen, true);
  assert.notEqual(heard(g, 0, 'gerda'), first);
  assert.equal(g.st().records.villageDaily.gerda.n, 2);
});

test('G8 Reihenfolge: Fest vor Auftrag vor Kapitel vor Vorrat', () => {
  const done = { villageQuest: { gerda: { stage: 'completed', day: 12, by: 'a' } }, story: atStep('altwald', 'start', []) };
  const g = partie({ records: done });
  at(g, 12);
  const fest = villageFestival(tickAt(12, NOON), g.st().records);
  assert.equal(heard(g, 0, 'gerda'), fest.description, '1. Fest');
  assert.equal(villageConversation(g.st(), 'gerda', g.ids[0]).text, fest.description);
  assert.equal(heard(g, 0, 'gerda'), 'not_needed');
  at(g, 12, 18);
  assert.equal(heard(g, 1, 'gerda'), personDef('gerda').quest.done, '2. Auftrag von heute');
  at(g, 13);
  assert.equal(heard(g, 0, 'gerda'), linesOf('gerda').chapters.prolog, '3. zuletzt abgeschlossenes Kapitel');
  assert.deepEqual(g.st().records.villageHeard.gerda, { chapter: 'prolog', day: 13 });
  at(g, 14);
  const stock = heard(g, 0, 'gerda');
  assert.ok(![personDef('gerda').quest.done, linesOf('gerda').chapters.prolog].includes(stock), '4. Vorrat');
  // Nebengeschichte heute abgeschlossen
  g.edit((s) => { s.records.sideStory = { pim: { step: 'frei', done: [], reward: { day: 14, by: 'a' } } }; });
  assert.equal(heard(g, 0, 'pim'), SIDE_STORIES.find((s) => s.personId === 'pim').done);
});

test('G8 Reihenfolge: Die Person des laufenden Kapitels spricht jeden zweiten Gesprächstag davon', () => {
  const g = partie({ records: { story: atStep('spiegelsee', 'start', []) } });
  const { during } = linesOf('ole').story;
  const said = [1, 2, 3, 4, 5].map((day) => { at(g, day); return heard(g, 0, 'ole'); });
  assert.deepEqual(said.map((text) => text === during), [true, false, true, false, true]);
  assert.equal(said[1], linesOf('ole').chapters.altwald, 'dazwischen das letzte Kapitel, das noch niemand ansprach');
  // eine andere Person weiß davon nichts
  assert.equal(heard(g, 0, 'jorin'), linesOf('jorin').chapters.altwald);
});

test('G8 Vorrat: Jahreszeit und Wetter passen zum Tag, neun Gesprächstage ohne Wiederholung, höchstens achtmal im Jahr', () => {
  for (const after of [false, true]) {
    const story = after ? { ...atStep('finale', 'frei'), folgejahr: { step: 'jahr', done: [] } } : undefined;
    const g = partie({ records: { ...(story ? { story } : {}), villageHeard: Object.fromEntries(PEOPLE.map((p) => [p.id, { chapter: after ? 'finale' : 'prolog', day: 1 }])) } });
    const said = Object.fromEntries(PEOPLE.map((p) => [p.id, []]));
    for (let day = 1; day <= YEAR_DAYS; day++) {
      at(g, day, 9);                                       // vor dem Fest
      for (const { id } of PEOPLE) {
        if (g.village().peopleAt(g.st().clock.tick).every((p) => p.id !== id)) continue;   // Fabius kommt nur an Markttagen
        const text = heard(g, 0, id);
        const l = linesOf(id);
        const weather = weatherOf(g.st().seed, day);
        if (text === l.rain) assert.ok(wetsFields(weather), `${id} Tag ${day}`);
        if (text === l.snow) assert.equal(weather, 'snow', `${id} Tag ${day}`);
        for (const [i, season] of ['spring', 'summer', 'autumn', 'winter'].entries()) if (text === l.seasons[season]) assert.equal(Math.floor((day - 1) / 14), i, `${id} Tag ${day}`);
        if (Object.values(FESTIVAL_EVE).includes(text)) { assert.equal(id, 'hedda'); assert.equal(text, FESTIVAL_EVE[nextFestival(day).inDays]); }
        if (l.after.includes(text)) assert.ok(after);
        said[id].push(text);
      }
    }
    for (const [id, list] of Object.entries(said)) {
      const counts = new Map();
      list.forEach((text, i) => {
        counts.set(text, (counts.get(text) ?? 0) + 1);
        if (!Object.values(FESTIVAL_EVE).includes(text)) assert.ok(!list.slice(Math.max(0, i - 8), i).includes(text), `${id} wiederholt sich nach weniger als neun Gesprächen: ${text}`);
      });
      assert.ok(Math.max(...counts.values()) <= 8, `${id}: ${Math.max(...counts.values())}`);
      if (id !== 'fabius') { assert.equal(list.length, YEAR_DAYS); assert.ok(counts.size >= 13, `${id}: ${counts.size} Sätze`); }
    }
  }
});

test('G8 ältere Welten: ohne n und villageHeard kommt zuerst der Satz zum letzten Kapitel, ältere holt niemand nach', () => {
  const g = partie({ records: {
    story: atStep('daemmermoor', 'start', []),
    villageDaily: { lotte: { talkDay: 3, giftDay: 3 } },
    villageTalk: { [partie().ids[0]]: { personId: 'lotte', text: 'Ein alter Satz.', tick: tickAt(3, 9) } },
  } });
  at(g, 3);
  assert.equal(villageConversation(g.st(), 'lotte', g.ids[0]).talkOpen, true, 'alter Tagesstand sperrt nicht');
  assert.equal(heard(g, 0, 'lotte'), linesOf('lotte').chapters.kammgebirge);
  assert.equal(g.st().records.villageDaily.lotte.giftDay, 3, 'das Geschenk von heute bleibt vermerkt');
  assert.equal(villageReputation(g.st(), 'lotte'), 0, 'der Ruf von heute war schon verbucht');
  at(g, 4);
  assert.ok(!Object.values(linesOf('lotte').chapters).includes(heard(g, 0, 'lotte')));
});

// ---------------------------------------------------------------------------
// G19 · Feste ab dem zweiten Jahr
// ---------------------------------------------------------------------------
const YEAR = YEAR_DAYS;
const festDay = (i, year = 1) => (year - 1) * YEAR + i * 14 + 12;
const finished = () => ({ ...atStep('finale', 'frei'), folgejahr: { step: 'jahr', done: [] } });

test('G19 Feste: im ersten Folgejahr die alten Sätze, auch nach dem Mitfeiern, ab dem zweiten die neuen', () => {
  const g = partie({ records: { story: finished(), villageQuest: { hedda: { stage: 'completed', day: 1, by: 'a' } } } });
  for (const [year, i] of [1, 2, 3].flatMap((y) => [0, 1, 2, 3].map((n) => [y, n]))) {
    const fest = Object.values(FESTIVALS_AFTER)[i];
    const day = festDay(i, year);
    at(g, day, FESTIVALS[i].from + 1);
    const say = (id) => (year > 1 && fest.again.lines?.[id]) || fest.lines[id] || (year > 1 && fest.again.description) || fest.description;
    const description = (year > 1 && fest.again.description) || fest.description;
    const [p, q, r] = [Object.keys(fest.again.lines ?? {})[0] ?? 'jorin', Object.keys(fest.lines).at(-1), PEOPLE.find(({ id }) => !fest.lines[id]).id];
    assert.equal(villageFestival(g.st().clock.tick, g.st().records).description, description, `${fest.name} Jahr ${year}`);
    assert.equal(heard(g, 0, p), say(p), `${p} Jahr ${year}, vor dem Mitfeiern`);
    g.beside('hedda');
    assert.equal(g.act(g.ids[0], 'village.festival', {}), 'ok');
    assert.equal(g.st().records.villageFestival[FESTIVALS[i].id].first, 1);
    assert.equal(villageFestival(g.st().clock.tick, g.st().records).description, description, 'nach dem Mitfeiern am selben Tag');
    assert.equal(heard(g, 1, p), say(p));
    for (const id of [q, r]) assert.equal(heard(g, 0, id), say(id), `${id} Jahr ${year}`);
  }
});

test('G19 ältere Welten ohne first: mit Festvermerk gilt das gespeicherte Jahr, sonst zählt erst das nächste Fest', () => {
  const spring = FESTIVALS_AFTER.spring;
  const with1 = { story: { ...finished(), folgejahr: { step: 'jahr', done: [spring.marker] } }, villageFestival: { [FESTIVALS[0].id]: { year: 1, day: 12 } } };
  assert.equal(villageFestival(tickAt(festDay(0), NOON), with1).description, spring.description);
  assert.equal(villageFestival(tickAt(festDay(0, 2), NOON), with1).description, spring.again.description);
  // Vor dem Finale gefeiert, kein Vermerk: das erste Fest danach klingt neu, erst das übernächste nach „wieder“
  const without = { story: finished(), villageFestival: { [FESTIVALS[0].id]: { year: 1, day: 12 } } };
  assert.equal(villageFestival(tickAt(festDay(0, 2), NOON), without).description, spring.description);
  const g = partie({ records: without });
  at(g, festDay(0, 2));
  g.beside('hedda');
  assert.equal(g.act(g.ids[0], 'village.festival', {}), 'ok');
  assert.deepEqual(g.st().records.villageFestival[FESTIVALS[0].id], { year: 2, day: festDay(0, 2), first: 2, by: { [g.ids[0]]: 'block.wild_daisy' } });
  assert.equal(villageFestival(tickAt(festDay(0, 3), NOON), g.st().records).description, spring.again.description);
});

// ---------------------------------------------------------------------------
// G11 · Das nächste Fest
// ---------------------------------------------------------------------------
const { dayNotes } = await load('sim/farm.js');
const { villageDates } = await load('sim/village.js');

for (const dayLength of [10, 14, 20]) {
  test(`G11 nächstes Fest: ein Jahr mit ${dayLength} Minuten Tageslänge, Ankündigung und Uhrzeit stimmen mit dem Fest überein`, () => {
    const clock = clockFor(dayLength);
    const records = { world: { info: { dayLength } } };
    const seen = [];
    for (let day = 1; day <= YEAR; day++) {
      const next = nextFestival(day, records);
      assert.ok(next.inDays >= 0 && next.inDays < 14 && next.day === day + next.inDays);
      const open = (d, hour, min = 0) => villageFestival(clock.tickAt(d, hour, min), records)?.id ?? null;
      assert.deepEqual([open(next.day, next.from - 1, 59), open(next.day, next.from), open(next.day, next.to - 1, 59), open(next.day, next.to)], [null, next.id, next.id, null]);
      for (let d = day; d < next.day; d++) assert.deepEqual([open(d, 12), open(d, 19)], [null, null]);
      const notes = dayNotes(day, records, { village: true }).filter((text) => /Marktplatz/.test(text));
      assert.equal(notes.length, [0, 2].includes(next.inDays) ? 1 : 0, `Tag ${day}`);
      if (next.inDays === 2) assert.equal(notes[0], `Übermorgen ist ${next.name}, ${next.from} bis ${next.to} Uhr auf dem Marktplatz.`);
      if (next.inDays === 0) { assert.equal(notes[0], `Heute ist ${next.name}! Ab ${next.from} Uhr auf dem Marktplatz in Lindhain.`); seen.push(next.name); }
      assert.deepEqual(dayNotes(day, records).filter((text) => /Marktplatz/.test(text)), [], 'ohne Dorf keine Ankündigung');
    }
    assert.deepEqual(FESTIVALS.map((f) => [f.from, f.to]), [[11, 17], [11, 17], [11, 17], [17, 22]], 'G21: der Lichterabend am Abend');
    assert.deepEqual(seen, FESTIVALS.map((f) => f.name));
  });
}

test('G11 Dorfseite und Name nach dem Finale', () => {
  assert.deepEqual(villageDates(7), { fest: 'Nächstes Fest: Blütenfest am 12. Frühling, in 5 Tagen, 11 bis 17 Uhr auf dem Marktplatz.', fabius: 'Fabius kommt am 3., 8. und 12. Tag jeder Jahreszeit.' });
  assert.match(villageDates(11).fest, /Frühling, morgen, 11/);
  assert.match(villageDates(12).fest, /Frühling, heute, 11/);
  assert.match(villageDates(13).fest, /Sommertafel am 12\. Sommer, in 13 Tagen/);
  const records = { story: finished() };
  assert.equal(nextFestival(20, records).name, 'Lange Sommertafel');
  assert.equal(dayNotes(24, records, { village: true })[0], 'Übermorgen ist Sommertafel, 11 bis 17 Uhr auf dem Marktplatz.');
});

test('G11 Hedda spricht an den zwei Tagen vor dem Fest davon', () => {
  const g = partie({ records: { villageHeard: { hedda: { chapter: 'prolog', day: 1 }, gerda: { chapter: 'prolog', day: 1 } } } });
  const said = [9, 10, 11].map((day) => { at(g, day); return [heard(g, 0, 'hedda'), heard(g, 0, 'gerda')]; });
  assert.ok(!Object.values(FESTIVAL_EVE).includes(said[0][0]));
  assert.deepEqual([said[1][0], said[2][0]], [FESTIVAL_EVE[2], FESTIVAL_EVE[1]]);
  assert.ok(said.every(([, gerda]) => !Object.values(FESTIVAL_EVE).includes(gerda)));
});

// ---------------------------------------------------------------------------
// G4 · Auftakt und Heimkehr
// ---------------------------------------------------------------------------
const { handsTo, validateChapter, withStory } = await load('sim/story.js');
const { blockTable, storyWorld, REGIONS } = await load('content/catalog.js');
const { createSceneRules } = await load('sim/scenes.js');
const PERSON = { altwald: 'jorin', spiegelsee: 'ole', kammgebirge: 'brannik', daemmermoor: 'mira', finale: 'hedda' };
const ORE = 'block.ore_glimmer';
const supplies = { 'block.plank': 40, 'item.cloth': 4, [ORE]: 1 };
const stepOf = (g, id) => g.st().records.story[id].step;

test('G4 did: Prüfung der Bedingung', () => {
  const blocks = blockTable();
  const places = [...storyWorld().places, ...REGIONS];
  const base = STORY_CHAPTERS.altwald;
  const with0 = (more) => ({ ...base, steps: [{ ...base.steps[0], ...more }, ...base.steps.slice(1)] });
  for (const chapter of Object.values(STORY_CHAPTERS)) assert.equal(validateChapter(chapter, { blocks, places }), chapter, chapter.id);
  assert.ok(validateChapter(with0({ when: { op: 'did', kind: 'gift.stone' } }), { blocks, places }), 'ohne Person');
  const fails = (more, field) => assert.throws(() => validateChapter(with0(more), { blocks, places }), (err) => err.field === field);
  fails({ when: { op: 'did' } }, 'steps[0].when.kind');
  fails({ when: { op: 'did', kind: 'Reden' } }, 'steps[0].when.kind');
  fails({ when: { op: 'did', kind: 'village.talk', personId: 'Ole!' } }, 'steps[0].when.personId');
  fails({ when: { op: 'did', kind: 'village.talk', who: 'both' } }, 'steps[0].when.who');
  fails({ when: { op: 'did', kind: 'village.talk' }, agree: 'step' }, 'steps[0].agree');
});

test('G4 did: Eine Tat zählt für einen Schritt, nur angenommen, nur mit dieser Person, auch ohne Marke', () => {
  const did = (id, next, personId) => ({ id, title: id, text: { both: id }, mark: { placeId: 'x', anchorId: 'y' }, when: { op: 'did', kind: 'probe.tat', ...(personId ? { personId } : {}) }, next });
  const chapter = { format: 2, id: 'probe', name: 'Probe', steps: [did('eins', 'zwei'), did('zwei', 'drei'), did('drei', 'frei', 'ole'), { id: 'frei', title: 'Ende', text: { both: 'Ende' }, when: null, next: null }] };
  let story = { probe: { step: 'eins', done: [] } };
  const rules = withStory({ 'probe.tat': (_, { payload }) => (payload.nein ? { reject: 'invalid' } : {}), 'probe.andere': () => ({}) }, [chapter]);
  const act = (kind, payload = {}) => {
    const out = rules[kind]({ state: { records: { story }, actors: {} }, world: { getBlock: () => 'block.air' } }, { actorId: 'a', kind, payload });
    for (const r of out.records ?? []) if (r.collection === 'story') story = { ...story, [r.id]: r.value };
    return story.probe.step;
  };
  assert.equal(act('probe.andere'), 'eins');
  assert.equal(act('probe.tat', { nein: true }), 'eins');
  assert.equal(act('probe.tat'), 'zwei');
  assert.equal(act('probe.tat'), 'drei');
  assert.equal(act('probe.tat', { personId: 'hedda' }), 'drei');
  assert.equal(act('probe.tat', { personId: 'ole' }), 'frei');
  assert.deepEqual(story.probe.done, ['eins', 'zwei', 'drei']);
});

test('G4 Durchlauf: Jedes Kapitel beginnt und endet mit einem Gespräch, die Sätze passen, Brannik bekommt das Erz', () => {
  const g = partie({ items: supplies, records: { villageQuest: { hedda: { stage: 'completed', day: 1, by: 'a' } }, storySettings: { main: { peaceful: true } } } });
  const [a, b] = g.ids;
  let day = 1;
  for (const [chapter, personId] of Object.entries(PERSON)) {
    const { chapters, story } = linesOf(personId);
    g.until(chapter, 'auftakt');
    assert.equal(STORY_CHAPTERS[chapter].steps[0].id, 'auftakt');
    at(g, ++day, 9);
    assert.equal(g.act(a, 'story.agree', { chapterId: chapter, stepId: 'start', purpose: 'start' }), 'locked', 'ohne Gespräch geht es nicht los');
    assert.equal(heard(g, 0, 'gerda'), g.said(a));
    assert.equal(stepOf(g, chapter), 'auftakt', 'Gerda schickt niemanden los');
    assert.equal(heard(g, 0, personId), story.before);
    assert.equal(stepOf(g, chapter), 'start');
    assert.equal(heard(g, 1, personId), story.before, 'die andere hört denselben Satz');
    if (story.steps?.includes('start') ?? true) { at(g, ++day, 9); assert.equal(heard(g, 0, personId), linesOf(personId).story.during); }
    if (chapter === 'finale') break;
    g.until(chapter, 'heimkehr');
    at(g, ++day, 9);
    if (chapter === 'kammgebirge') {
      assert.equal(heard(g, 0, 'brannik'), story.home);
      assert.equal(stepOf(g, chapter), 'heimkehr', 'Reden allein genügt nicht');
      assert.deepEqual(g.view().use, { verb: 'Geben', what: 'Glimmererz' });
      const step = STORY_CHAPTERS.kammgebirge.steps.find((s) => s.id === 'heimkehr'), goal = { kind: 'story.agree', payload: {} };
      const first = (person, at = goal, now = g.st()) => handsTo(step, person, at, now);
      assert.deepEqual([first('brannik'), first('ole'), first('brannik', null), first('brannik', { none: true })], [true, false, false, false], 'Geben geht dem Ansprechen vor');
      const poor = g.st(); for (const id of [a, b]) delete poor.records.inventory[id].items[ORE];
      assert.equal(first('brannik', goal, poor), false, 'ohne Erz wird er angesprochen');
      const count = () => [a, b].reduce((n, id) => n + (g.st().records.inventory[id].items[ORE] ?? 0), 0);
      const before = count();
      assert.deepEqual(g.solve(), ['ok', 'ok']);
      assert.equal(count(), before - 1, 'ein Stück Erz bleibt in der Schmiede');
      assert.equal(stepOf(g, chapter), 'frei');
      assert.equal(villageConversation(g.st(), 'brannik', a).talkOpen, true, 'sein Dank öffnet das Gespräch noch einmal');
      assert.equal(heard(g, 0, 'brannik'), chapters.kammgebirge);
      assert.equal(heard(g, 0, 'brannik'), 'not_needed');
    } else {
      assert.equal(heard(g, 1, personId), chapters[chapter]);
      assert.equal(stepOf(g, chapter), 'frei');
    }
    assert.deepEqual(g.st().records.villageHeard[personId], { chapter, day });
    assert.deepEqual(g.st().records.story[chapter].done, STORY_CHAPTERS[chapter].steps.slice(0, -1).map((s) => s.id));
  }
  g.until('folgejahr', 'jahr');
  assert.deepEqual(g.st().records.story.finale.done, STORY_CHAPTERS.finale.steps.slice(0, -1).map((s) => s.id));
});

test('G4 Fest: Am Festtag geht der Auftakt vor, danach kommt der Festsatz', () => {
  const g = partie({ records: { story: atStep('spiegelsee', 'auftakt', []) } });
  at(g, 12);
  assert.equal(heard(g, 0, 'ole'), linesOf('ole').story.before);
  assert.equal(heard(g, 0, 'ole'), villageFestival(g.st().clock.tick, g.st().records).description);
  assert.equal(heard(g, 0, 'ole'), 'not_needed');
});

test('G4 alte Welten: Laufende Kapitel gehen weiter, jedes Kapitel von jedem alten Schritt aus bis zum Ende', () => {
  const NEW = ['auftakt', 'probe', 'nacht', 'heimkehr'];   // probe und nacht: G5
  for (const [chapter, personId] of Object.entries(PERSON)) {
    const old = STORY_CHAPTERS[chapter].steps.map((s) => s.id).filter((id) => !NEW.includes(id));
    for (const step of old.slice(0, -1)) {
      // so schrieb es Fassung 1.1: ohne auftakt in done, spätere Kapitel auf start
      const story = atStep(chapter, step, old.slice(0, old.indexOf(step)));
      for (const id of Object.keys(PERSON)) {
        story[id].done = story[id].done.filter((s) => !NEW.includes(s));
        if (story[id].step === 'auftakt') story[id].step = 'start';
      }
      const g = partie({ items: supplies, records: { story, ability: { thread: { from: 'prolog' } }, storySettings: { main: { peaceful: true } } } });
      assert.equal(g.view().id, step, `${chapter}/${step} läuft weiter`);
      if (chapter !== 'finale') {
        g.until(chapter, 'heimkehr');
        assert.equal(stepOf(g, chapter), 'heimkehr', `${chapter}/${step}`);
        assert.deepEqual(g.solve().filter((x) => x !== 'ok'), []);
        const next = Object.keys(PERSON)[Object.keys(PERSON).indexOf(chapter) + 1];
        assert.deepEqual(g.st().records.story[next], { step: 'auftakt', done: [] }, `${next} beginnt mit dem Auftakt, obwohl start vermerkt war`);
        assert.equal(g.talk(g.ids[0], PERSON[next]), 'ok');
        assert.equal(stepOf(g, next), 'start');
      } else g.until('folgejahr', 'jahr');
      assert.equal(stepOf(g, chapter), 'frei');
      assert.ok(!g.st().records.story[chapter].done.includes('auftakt'), `${personId} schickt niemanden mehr los`);
    }
  }
});

test('G4 alte Welten: Was begonnen hat, bleibt. Ein Kapitel auf start nach fertigem Vorgänger überspringt den Auftakt', () => {
  const story = atStep('spiegelsee', 'start', []);
  const g = partie({ records: { story } });
  g.act(g.ids[0], 'story.peaceful', { enabled: true });
  assert.equal(heard(g, 0, 'hedda') !== 'not_needed', true);
  assert.deepEqual(g.st().records.story.spiegelsee, { step: 'start', done: [] });
  // gerufener Stein oder Zustimmung im nächsten Kapitel: nicht zurücksetzen
  for (const more of [{ stone: [1, 20, 1] }, { votes: { start: { a: true } } }]) {
    const h = partie({ records: { story: { ...atStep('altwald', 'heimkehr'), spiegelsee: { step: 'start', done: [], ...more } } } });
    assert.equal(h.talk(h.ids[0], 'jorin'), 'ok');
    assert.equal(stepOf(h, 'altwald'), 'frei');
    assert.deepEqual(h.st().records.story.spiegelsee, { step: 'start', done: [], ...more });
  }
});

test('G4 Marken: Jede Welt mit Lindhain hat alle zwölf Arbeitsplätze, auch die frühen Musterwelten', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const { decodeWorld } = await load('save/codec.js');
  const { validatePlace } = await load('place-format.js');
  const { createVillage } = await load('sim/village.js');
  const { createWorld } = await load('world/chunks.js');
  const dir = new URL('../fixtures/saves/', import.meta.url);
  const blocks = blockTable();
  let seen = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.world'))) {
    const state = decodeWorld(readFileSync(new URL(file, dir), 'utf8'), { blocks, validatePlace });
    const placed = state.places.find(({ place }) => place.id === 'lindhain');
    if (!placed) continue;
    seen += 1;
    const ids = new Set(placed.place.anchors.map((x) => x.id));
    for (const { id } of PEOPLE) assert.ok(ids.has(`work.${id}`), `${file}: work.${id}`);
    const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
    const people = createVillage({ world, places: state.places, records: () => state.records }).peopleAt(tickAt(1, NOON)).map((p) => p.id);
    for (const id of Object.values(PERSON)) assert.ok(people.includes(id), `${file}: ${id}`);
  }
  assert.equal(seen, 8);
});

test('G4 Szenen alter Welten: Heimkehr steht nach dem Ende des Kapitels als alt im Tagebuch und spielt nicht nach', () => {
  const scenes = [{ id: 'x.heimkehr', after: { chapter: 'altwald', step: 'heimkehr' }, beats: [] }, { id: 'x.gebiet', after: { region: 'spiegelsee' }, beats: [] }];
  const { past } = createSceneRules({ scenes, anchor: () => null, places: [] });
  const state = (altwald, spiegelsee) => ({ records: { story: { altwald, spiegelsee } } });
  assert.equal(past(scenes[0], state({ step: 'frei', done: ['start', 'gabe'] }, { step: 'start', done: [] }), {}), true);
  assert.equal(past(scenes[0], state({ step: 'heimkehr', done: ['start', 'gabe'] }, { step: 'start', done: [] }), {}), false);
  assert.equal(past(scenes[1], state({ step: 'frei', done: [] }, { step: 'start', done: ['auftakt'] }), {}), false, 'der Auftakt spielt nicht im Gebiet');
  assert.equal(past(scenes[1], state({ step: 'frei', done: [] }, { step: 'schleuse', done: ['auftakt', 'start'] }), {}), true);
});
