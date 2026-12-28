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
    at(g, day);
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
  assert.deepEqual(g.st().records.villageFestival[FESTIVALS[0].id], { year: 2, day: festDay(0, 2), first: 2 });
  assert.equal(villageFestival(tickAt(festDay(0, 3), NOON), g.st().records).description, spring.again.description);
});
