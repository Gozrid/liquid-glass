// 7N · Namen, Kleidung und Tageslänge (technik.md 16.6).
//   node --test plan/glimmertal/tests/unit/7n.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { mod, PLAN } from '../lib.mjs';
import { snapshot } from '../fixtures/uhr-vergleich.mjs';
import { Hofpaar, startWorld, nearBlock, codec, codecOptions } from '../fixtures/jahr.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const clock = await load('sim/clock.js');
const looks = await load('content/looks.js');
const people = await load('content/people/index.js');
const folgejahr = await load('content/people/folgejahr.js');
const { linesOf } = await load('content/people/lines.js');
const { createVillage, villageFestival, villageConversation, playerNames } = await load('sim/village.js');
const { WORLD, blockTable, worldPlaces } = await load('content/catalog.js');
const { createWorld } = await load('world/chunks.js');
const { BODY, moveBody, solidAt } = await load('world/collision.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { craftRules } = await load('sim/crafting.js');
const { shopRules } = await load('sim/trade.js');
const { SHOPS, recipeOf } = await load('content/recipes.js');
const { itemDef } = await load('content/items.js');
const { hashState, applyDeltas } = await load('state.js');
const { actorParts } = await load('render/actors.js');
const { default: lindhain, LINDHAIN_ORIGIN } = await load('content/places/lindhain.js');

const { DAY_LENGTHS, clockFor, dayLengthOf, applyDayLength, timeOf, tickAt, dayOf } = clock;
const { LOOKS, DEFAULT_LOOKS, WARDROBE, validateLook, cleanName, lockKey, lockedKeys, openKeys, keepsakesOf, pieceOf, NAME_MAX } = looks;
const { PEOPLE, FESTIVALS_AFTER, addressText, ADDRESS } = people;
const blocks = blockTable();
const TICK_RATE = WORLD.config.tickRate;

// ---------------------------------------------------------------------------
// Tageslänge
// ---------------------------------------------------------------------------
test('Tageslänge 14: Uhr, Kalender, Tageswege, Feste und drei Hofnächte wie am Basis-Commit', async () => {
  // uhr-vergleich-basis.json: Basis-Commit 75abb99 vor der ersten Änderung. uhr-vergleich-int.json: Integrationsstand 48998d0
  // ohne 7N, aufgenommen vor dem Zusammenführen. Uhr, Kalender, Wege und Feste sind in beiden gleich; die Hofnächte haben sich
  // durch die Integration (Inhalt, Protokoll) geändert und werden gegen den Integrationsstand verglichen.
  const read = (name) => JSON.parse(readFileSync(join(PLAN, `tests/fixtures/${name}`), 'utf8'));
  const base = read('uhr-vergleich-basis.json');
  const int = read('uhr-vergleich-int.json');
  const { hof: _, ...clockPart } = base;
  const plain = await snapshot();
  assert.deepEqual(plain, int, 'Aufruf wie am Integrationsstand');
  assert.deepEqual({ ...plain, hof: undefined }, { ...clockPart, hof: undefined }, 'Uhr, Kalender, Wege, Feste wie am Basis-Commit');
  const explicit = await snapshot({ dayLength: 14 });
  assert.deepEqual({ ...explicit, dayLength: null }, int, 'Tageslänge 14 ausdrücklich');
  // minuteAt entspricht der bisherigen Himmelsrechnung in play.js
  const c = clockFor(14);
  for (const t of [0, 1, 16799, 16800, 123457]) for (const part of [0, 0.25, 0.999]) {
    assert.equal(c.minuteAt(t, part), clock.DAY_START + ((t % clock.DAY_TICKS) + part) / clock.TICKS_PER_MINUTE);
  }
});

test('Tageslänge 10 und 20: Schritte je Tag, Umkehrung, echte Minuten', () => {
  assert.deepEqual([...DAY_LENGTHS], [10, 14, 20]);
  for (const n of DAY_LENGTHS) {
    const c = clockFor(n);
    assert.equal(c.dayTicks, 1200 * n);
    assert.equal(c.dayTicks / TICK_RATE / 60, n, `${n} Minuten echter Zeit je Spieltag`);
    assert.deepEqual(c.timeOf(0), { day: 1, minute: 360, hour: 6, min: 0, label: '06:00', phase: 0 });
    assert.equal(c.timeOf(c.dayTicks - 1).label, '01:59');
    assert.equal(c.timeOf(c.dayTicks).day, 2);
    assert.equal(c.tickAt(1, 2), c.tickAt(2, 6));
    assert.throws(() => c.tickAt(1, 3), RangeError);
    for (let m = 360; m < 1560; m += 7) {
      const t = c.tickAt(3, Math.floor(m / 60) % 24, m % 60);
      assert.equal(c.timeOf(t).minute, m);
      assert.equal(c.timeOf(t + n - 1).minute, m, 'eine Spielminute dauert dayLength Schritte');
    }
  }
  assert.throws(() => clockFor(12), RangeError);
  assert.throws(() => timeOf(5, 15), RangeError);
});

test('Tageslänge im Spielstand: alte Welten 14, neue Welten tragen sie, Codec und Kopie behalten sie', (t) => {
  for (const source of [undefined, null, {}, { records: {} }, { records: { world: { info: { name: 'x' } } } },
    { records: { world: { info: { name: 'x', dayLength: 13 } } } }, { records: { world: { info: { name: 'x', dayLength: '20' } } } }]) {
    assert.equal(dayLengthOf(source), 14);
  }
  const fresh = startWorld(t.mock);
  const copy = JSON.parse(JSON.stringify(fresh));
  assert.equal(applyDayLength(copy, 14), copy);
  assert.deepEqual(copy, fresh, '14 ändert die neue Welt nicht');
  for (const n of [10, 20]) {
    const cp = applyDayLength(JSON.parse(JSON.stringify(fresh)), n);
    assert.deepEqual(cp.records.world.info, { ...fresh.records.world.info, dayLength: n });
    assert.equal(dayLengthOf(cp), n);
    assert.equal(dayLengthOf(cp.records), n);
    const back = codec.decodeWorld(codec.encodeWorld(codec.validateWorld(cp, codecOptions)), codecOptions);
    assert.equal(dayLengthOf(back), n);
  }
  assert.throws(() => applyDayLength(JSON.parse(JSON.stringify(fresh)), 30), RangeError);
});

/** Hofpaar mit Tageslänge: ein Tag läuft Schritt für Schritt ab, Gastgeberin und Gast lesen dieselbe Uhr. */
for (const n of [10, 20]) {
  test(`Tageslänge ${n}: ein Tag dauert ${1200 * n} Schritte, beide Geräte haben dieselbe Uhr, Schlafen springt auf 06:00`, async (t) => {
    const c = clockFor(n);
    const pair = new Hofpaar(applyDayLength(startWorld(t.mock), n));
    // Das Gastgerät liest den Schritt aus pose.tick und die Tageslänge aus seinem eigenen Stand.
    const guestClock = (tick) => clockFor(dayLengthOf(pair.guest.sim.readState())).timeOf(tick);
    // Der ganze erste Tag: jeder Schritt einzeln, der Kalender wechselt genau beim Schritt dayTicks
    let flipped = null;
    for (let i = 0; i < c.dayTicks + 2; i++) {
      pair.step();
      if (flipped === null && pair.records.calendar?.main?.day === 2) flipped = pair.tick;
      if (i % 2999 === 0) {
        assert.deepEqual(guestClock(pair.tick), c.timeOf(pair.tick), `Gast und Gastgeberin bei ${pair.tick}`);
        await pair.compare();
        assert.equal(pair.guest.sim.readState().clock.tick, pair.tick);
        assert.equal(dayOf(pair.guest.sim.readState()), dayOf(pair.state));
      }
    }
    assert.equal(flipped, c.dayTicks, 'Tageswechsel genau nach einem Spieltag');
    assert.equal(dayOf(pair.state), 2);
    await pair.compare();
    // Abend und Schlaf: Uhr auf 06:00 des nächsten Tags
    const beds = ['bed.1', 'bed.2'].map((id) => nearBlock(pair, 'block.bed', pair.anchor(id)));
    pair.approach(pair.a, beds[0], true);                 // erst hingehen: Laufen kostet Schritte und damit Spielzeit
    pair.jumpClock(c.tickAt(2, 11, 59));
    pair.act(pair.a, 'rest.start', { pos: beds[0] }, 'too_early');
    pair.jumpClock(c.tickAt(2, 18));
    pair.act(pair.a, 'rest.start', { pos: beds[0] });
    pair.use(pair.b, 'rest.start', { pos: beds[1] });
    pair.step();
    assert.equal(pair.tick, c.tickAt(3, 6) + 1);
    assert.equal(c.timeOf(pair.tick).label, '06:00');
    assert.equal(pair.records.calendar.main.day, 3);
    assert.equal(clock.energyOf(pair.state, pair.a).value, 100);
    const { hash } = await pair.compare();
    assert.equal(await hashState(pair.guest.sim.readState()), hash);
    // Gastgeberwechsel: der Gast übernimmt und rechnet mit derselben Tageslänge weiter
    await pair.resume('Rollen');
    pair.jumpClock(c.tickAt(3, 0));
    assert.equal(c.timeOf(pair.tick).label, '00:00');
    assert.equal(clockFor(dayLengthOf(pair.guest.sim.readState())).timeOf(pair.tick).label, '00:00');
    assert.equal(dayOf(pair.state), 3);
  });
}

function villageSetup(seed = 277) {
  const places = [...worldPlaces().filter(({ place }) => place.id !== 'lindhain'), { origin: LINDHAIN_ORIGIN, place: lindhain }];
  const world = createWorld({ meta: { ...WORLD, seed }, places, blocks });
  return { world, places };
}

for (const n of [10, 20]) {
  test(`Tageslänge ${n}: Tageswege und Feste folgen der Spieluhr`, () => {
    const c = clockFor(n);
    const { world, places } = villageSetup();
    const village = createVillage({ world, places, dayLength: n });
    const viaRecords = createVillage({ world, places });
    const records = { world: { info: { name: 'Hof', dayLength: n } } };
    const anchors = new Map(world.anchors().filter((a) => a.placeId === 'lindhain').map((a) => [a.id, a.pos]));
    const floor = (p) => p.map(Math.floor);
    for (const day of [1, 3, 12]) {
      const first = c.tickAt(day, 6);
      const festival = villageFestival(c.tickAt(day, 12), records);
      assert.equal(Boolean(festival), day === 12);
      assert.equal(villageFestival(c.tickAt(day, 12), null, n)?.id, festival?.id);
      for (const person of village.peopleAt(first)) {
        const { id } = person;
        const goal = (tick) => floor(village.personAt(id, tick).pos);
        assert.deepEqual(floor(person.pos), anchors.get(`door.${id}`), id);
        if (!festival) assert.deepEqual(goal(c.tickAt(day, 10)), anchors.get(`work.${id}`), `${id} um 10 Uhr bei der Arbeit`);
        else assert.equal(village.personAt(id, c.tickAt(day, 12)).activity, 'festival', `${id} feiert um 12 Uhr`);
        assert.deepEqual(goal(c.tickAt(day, 22)), anchors.get(`door.${id}`), `${id} um 22 Uhr zu Hause`);
        let previous = person.pos;
        for (let tick = first; tick < first + c.dayTicks; tick += 5) {
          const now = village.personAt(id, tick).pos;
          assert.ok(Math.hypot(...now.map((v, i) => v - previous[i])) <= 0.500000001, `${id} springt bei ${tick}`);
          const [x, y, z] = floor(now);
          assert.ok(solidAt(world, x, y - 1, z), `${id} ohne Boden bei ${tick}`);
          previous = now;
        }
        for (const tick of [first, c.tickAt(day, 12, 30), c.tickAt(day, 19)]) {
          assert.deepEqual(viaRecords.personAt(id, tick, records), village.personAt(id, tick), 'Tageslänge aus den Datensätzen');
        }
      }
    }
  });
}

// ---------------------------------------------------------------------------
// Namen
// ---------------------------------------------------------------------------
test('Namen: Länge und Zeichen werden geprüft und bereinigt', () => {
  for (const [input, out] of [['Lena', 'Lena'], ['  Lena   Marie ', 'Lena Marie'], ['Zoë', 'Zoë'], ["O'Neil", "O'Neil"],
    ['Jean-Luc', 'Jean-Luc'], ['Anna2', 'Anna2'], ['Ünal', 'Ünal'], ['Dr. Mo', 'Dr. Mo'], ['', ''], ['   ', ''], ['x'.repeat(NAME_MAX), 'x'.repeat(NAME_MAX)]]) {
    assert.equal(cleanName(input), out, JSON.stringify(input));
  }
  for (const [input, reason] of [['x'.repeat(NAME_MAX + 1), 'name_too_long'], ['@lex', 'name_chars'], ['Tom & Jerry', 'name_chars'],
    ['{Lena}', 'name_chars'], ['Le|na', 'name_chars'], ['<b>', 'name_chars'], ['1Anna', 'name_chars'], ['Lena\u{1F600}', 'name_chars'],
    ['Le‍na', 'name_chars'], [7, 'bad_name'], [null, 'bad_name']]) {
    assert.throws(() => cleanName(input), (err) => err.reason === reason && err.field === 'name', JSON.stringify(input));
  }
  assert.deepEqual(validateLook({ ...DEFAULT_LOOKS[1], name: '  Lena ' }), { ...DEFAULT_LOOKS[1], name: 'Lena' });
  assert.deepEqual(validateLook({ ...DEFAULT_LOOKS[1], name: '' }), { ...DEFAULT_LOOKS[1] });
  assert.deepEqual(validateLook({ ...DEFAULT_LOOKS[1], extra: 'ohne' }), { ...DEFAULT_LOOKS[1] });
  assert.throws(() => validateLook({ ...DEFAULT_LOOKS[1], name: 'x'.repeat(40) }), /höchstens/);
  assert.throws(() => validateLook({ ...DEFAULT_LOOKS[1], hut: 1 }), (err) => err.reason === 'unknown_field');
  assert.ok(looks.sameLook({ ...DEFAULT_LOOKS[1] }, { ...DEFAULT_LOOKS[1], extra: 'ohne' }));
  assert.ok(!looks.sameLook({ ...DEFAULT_LOOKS[1] }, { ...DEFAULT_LOOKS[1], name: 'Lena' }));
});

test('Namen: look.set speichert, beide Geräte lesen gleich, Gastgeberwechsel und Datei behalten ihn', async (t) => {
  const pair = new Hofpaar(startWorld(t.mock));
  const { a, b } = pair;
  pair.act(a, 'look.set', { look: { ...DEFAULT_LOOKS[1], name: ' Lena ' } });
  pair.act(b, 'look.set', { look: { ...DEFAULT_LOOKS[2], name: 'Zoë' } });
  pair.act(b, 'look.set', { look: { ...DEFAULT_LOOKS[2], name: 'x'.repeat(NAME_MAX + 1) } }, 'invalid');
  pair.act(b, 'look.set', { look: { ...DEFAULT_LOOKS[2], name: 'A&B' } }, 'invalid');
  await pair.compare();
  const host = pair.state, guest = pair.guest.sim.readState();
  assert.deepEqual(playerNames(host, a), { self: 'Lena', other: 'Zoë' });
  assert.deepEqual(playerNames(guest, a), playerNames(host, a));
  assert.deepEqual(playerNames(guest, b), { self: 'Zoë', other: 'Lena' });
  assert.equal(looks.nameOf(guest.records.look[b]), 'Zoë');
  await pair.resume('Rollen');
  assert.equal(pair.state.records.look[a].name, 'Lena');
  await pair.resume('Datei');
  assert.equal(pair.state.records.look[b].name, 'Zoë');
  // Name entfernen
  pair.act(a, 'look.set', { look: { ...DEFAULT_LOOKS[1], name: '' } });
  assert.equal(pair.state.records.look[a].name, undefined);
  assert.deepEqual(playerNames(pair.state, b), { self: 'Zoë', other: '' });
});

// ---------------------------------------------------------------------------
// Anrede in den Dorftexten
// ---------------------------------------------------------------------------
function villageTexts() {
  const out = [];
  for (const p of PEOPLE) {
    out.push(['greeting', p.id, p.greeting], ['familiar', p.id, p.familiar], ['gift', p.id, p.gift.text], ['gift', p.id, p.alsoLikes.text],
      ['quest', p.id, p.quest.text], ['quest', p.id, p.quest.done]);
  }
  for (const story of folgejahr.SIDE_STORIES) {
    for (const step of story.steps) out.push(['side', story.personId, step.text], ['side', story.personId, step.reply]);
    out.push(['side', story.personId, story.done]);
  }
  for (const fest of Object.values(FESTIVALS_AFTER)) {
    out.push(['festival', fest.season, fest.description]);
    for (const [id, line] of Object.entries(fest.lines)) out.push(['festival', id, line]);
    if (fest.again.description) out.push(['festival', fest.season, fest.again.description]);
    for (const [id, line] of Object.entries(fest.again.lines ?? {})) out.push(['festival', id, line]);
  }
  for (const p of PEOPLE) {                                   // G8, G4: Vorrat aus content/people/lines.js
    const { hello, daily, seasons, rain, snow, chapters, after, story } = linesOf(p.id);
    for (const text of [hello, ...daily, ...Object.values(seasons), rain, snow, ...Object.values(chapters), ...after, story?.before, story?.during, story?.home]) {
      if (text) out.push(['line', p.id, text]);
    }
  }
  for (const fest of people.FESTIVALS) out.push(['festival', fest.id, fest.description]);
  return out;
}

const LONG = { self: 'Abcdefghijklmnop', other: 'Qrstuvwxyzäöüßab' };
function wellFormed(text, where) {
  assert.ok(!/[{}|@&]/.test(text), `${where}: Platzhalter übrig: ${text}`);
  assert.ok(!/ {2}|\s[,.!?;:]|^\s|\s$|,[.!?]|\.\./.test(text), `${where}: Leerraum oder Satzzeichen: ${text}`);
  assert.ok(/^[A-ZÄÖÜ„]/.test(text), `${where}: Satzanfang: ${text}`);
  assert.ok(/[.!?“]$/.test(text), `${where}: Satzende: ${text}`);
}

test('Anrede: jeder Text mit Anrede ist mit und ohne Namen geprüft', () => {
  const texts = villageTexts();
  const counts = {};
  for (const [kind, id, text] of texts) {
    const where = `${kind}/${id}`;
    // außerhalb der Stellen keine Steuerzeichen, jede Stelle nennt einen Namen
    const rest = text.replace(ADDRESS, '');
    assert.ok(!/[{}|@&]/.test(rest), `${where}: Stelle falsch geschrieben: ${text}`);
    const places = [...text.matchAll(ADDRESS)];
    for (const [, named] of places) assert.ok(/[@&]/.test(named), `${where}: Stelle ohne Namen: ${text}`);
    if (places.length) counts[kind] = (counts[kind] ?? 0) + 1;
    const variants = [{}, { self: 'Lena' }, { other: 'Tom' }, { self: 'Lena', other: 'Tom' }, LONG];
    const filled = variants.map((names) => addressText(text, names));
    for (const out of filled) wellFormed(out, where);
    if (!places.length) { assert.ok(filled.every((out) => out === text)); continue; }
    assert.equal(filled[0], addressText(text), 'ohne Namen');
    assert.notEqual(filled[3], filled[0], `${where}: mit beiden Namen anders als ohne`);
    if (places.some(([, named]) => named.includes('@') && !named.includes('&'))) assert.ok(filled[1].includes('Lena'), `${where}: eigener Name`);
    if (places.some(([, named]) => named.includes('&'))) assert.ok(!filled[1].includes('Lena') || places.some(([, n]) => !n.includes('&')), `${where}: ohne Partnerin keine halbe Stelle`);
    assert.ok(filled[4].length <= 170, `${where}: mit langen Namen zu lang (${filled[4].length})`);
  }
  // nicht in jedem Satz, aber in jeder Art von Gespräch
  for (const [kind, least] of Object.entries({ greeting: 4, familiar: 2, gift: 4, quest: 4, side: 5, festival: 5 })) {
    assert.ok((counts[kind] ?? 0) >= least, `${kind}: ${counts[kind] ?? 0} Texte mit Anrede`);
  }
  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  assert.ok(total < texts.length / 2, `höchstens die Hälfte der Texte mit Anrede (${total} von ${texts.length})`);
});

test('Anrede im Gespräch: villageConversation füllt mit Namen, Datensätze behalten den Text', () => {
  const state = (names, extra = {}) => ({
    actors: { a: {}, b: {} },
    records: { look: { a: { ...DEFAULT_LOOKS[1], ...(names.a ? { name: names.a } : {}) }, b: { ...DEFAULT_LOOKS[2], ...(names.b ? { name: names.b } : {}) } }, ...extra },
  });
  const fabius = people.personDef('fabius');
  const said = Object.fromEntries(['a', 'b'].map((id) => [id, { personId: 'fabius', text: fabius.greeting, tick: 0 }]));   // heute gehört (G8)
  assert.equal(villageConversation(state({ a: 'Lena' }), 'fabius', 'a').text, linesOf('fabius').hello, 'vor dem Reden steht der Gruß');
  assert.equal(villageConversation(state({ a: 'Lena', b: 'Tom' }, { villageTalk: said }), 'fabius', 'a').text, addressText(fabius.greeting, { self: 'Lena', other: 'Tom' }));
  assert.ok(villageConversation(state({ a: 'Lena' }, { villageTalk: said }), 'fabius', 'a').text.startsWith('Ah, Lena! Ich bin'));
  assert.ok(villageConversation(state({}, { villageTalk: said }), 'fabius', 'a').text.startsWith('Ich bin am dritten'));
  assert.ok(villageConversation(state({ a: 'Lena', b: 'Tom' }, { villageTalk: said }), 'fabius', 'b').text.startsWith('Ah, Tom!'), 'die Fragende wird angesprochen');
  const lotte = people.personDef('lotte');
  assert.equal(villageConversation(state({ a: 'Lena', b: 'Tom' }), 'lotte', 'a').gift.text, 'Der kommt auf den noch warmen Kuchen. Bleibt in der Nähe, Lena und Tom.');
  assert.equal(villageConversation(state({ a: 'Lena' }), 'lotte', 'a').gift.text, 'Der kommt auf den noch warmen Kuchen. Bleibt in der Nähe.');
  assert.equal(lotte.gift.text.includes('{'), true);
  // gespeicherte Antwort (villageTalk) mit Platzhaltern wird beim Lesen gefüllt
  const talk = { villageTalk: { a: { personId: 'pim', text: people.personDef('pim').quest.text, tick: 5 } } };
  assert.equal(villageConversation(state({ a: 'Lena', b: 'Tom' }, talk), 'pim', 'a').text,
    'Habt ihr zwei Möhren, Lena und Tom? Eine für den Hinweg und eine, falls ich mich verirre.');
  // Nebengeschichte nach dem Finale
  const after = { story: { finale: { step: 'frei', done: ['abspann'] } }, villageReputation: { hedda: { value: 5 } },
    sideStory: { hedda: { step: 'frei', done: ['chronik', 'holen', 'glocke'], reward: { itemId: 'block.lantern', count: 3, by: 'a', day: 3 } } } };
  assert.equal(villageConversation(state({ a: 'Lena', b: 'Tom' }, after), 'hedda', 'a').side.text,
    'Die Tafel hängt gerade, seit Brannik sie nachgemessen hat. „Lena und Tom“ kann man trotzdem kaum lesen. Gut so.');
  assert.equal(villageConversation(state({}, after), 'hedda', 'a').side.text,
    'Die Tafel hängt gerade, seit Brannik sie nachgemessen hat. Eure Namen kann man trotzdem kaum lesen. Gut so.');
});

// ---------------------------------------------------------------------------
// Kleidung
// ---------------------------------------------------------------------------
test('Kleiderschrank: Tabellen nur angehängt, jedes Stück mit Herkunft, Gegenstand, Rezept oder Laden', () => {
  assert.deepEqual(LOOKS.top.slice(0, 5).map((f) => f.id), ['hemd', 'latzhose', 'pulli', 'kleid', 'jacke']);
  assert.equal(LOOKS.topColor.length, 21);
  assert.equal(LOOKS.bottomColor.length, 21);
  for (const slot of [1, 2]) assert.deepEqual(lockedKeys(DEFAULT_LOOKS[slot], {}), []);
  for (const p of PEOPLE) assert.deepEqual(lockedKeys(p.look, {}), [], p.id);
  const keys = new Set();
  for (const [field, list] of [['top', LOOKS.top], ['topColor', LOOKS.topColor], ['bottomColor', LOOKS.bottomColor], ['extra', LOOKS.extra]]) {
    list.forEach((entry, i) => {
      const key = lockKey(field, field === 'top' || field === 'extra' ? entry.id : i);
      if (!key) return;
      keys.add(key);
      assert.ok(pieceOf(key), `${key} hat ein Stück`);
    });
  }
  assert.deepEqual(new Set(WARDROBE.flatMap((p) => p.unlocks)), keys, 'jedes neue Teil gehört zu genau einem Stück');
  const kinds = { shop: 0, loom: 0, chapter: 0, side: 0 };
  for (const p of WARDROBE) {
    kinds[p.source.kind]++;
    assert.ok(p.hint && p.hint.length <= 48, p.id);
    if (p.source.kind === 'chapter') { assert.equal(p.item, undefined); continue; }
    assert.ok(itemDef(p.item), p.item);
    assert.equal(itemDef(p.item).sell, undefined, 'Kleidung ist nicht zum Verkauf');
    if (p.source.kind === 'loom') {
      const r = recipeOf(p.source.recipeId);
      assert.equal(r.station, 'loom');
      assert.deepEqual(r.out, { [p.item]: 1 });
    } else if (p.source.kind === 'side') {
      assert.equal(people.sideStoryOf(p.source.personId).reward.itemId, p.item, 'Lohn der Nebengeschichte (G22)');
    } else {
      assert.ok(SHOPS[p.source.personId].buy.some((o) => o.itemId === p.item && o.price > 0), p.id);
    }
  }
  assert.ok(kinds.shop >= 2 && kinds.loom >= 3, JSON.stringify(kinds));
  assert.deepEqual(WARDROBE.filter((p) => p.source.kind === 'chapter').map((p) => p.source.chapter),
    ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale', 'folgejahr'], 'je Kapitel ein Andenken');
});

test('Kleiderschrank: neue Oberteile, Zubehör und Farben zeichnen sich unterscheidbar', () => {
  const sig = (parts) => JSON.stringify(parts.map((p) => [Array.from(p.m).map((v) => v.toFixed(3)), p.color.map((v) => v.toFixed(3)), p.glow]));
  const figure = (look) => actorParts({ id: 'x', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0, look: { ...DEFAULT_LOOKS[1], ...look } });
  for (const field of ['top', 'extra']) {
    const seen = new Set(LOOKS[field].map(({ id }) => sig(figure({ [field]: id }))));
    assert.equal(seen.size, LOOKS[field].length, field);
  }
  assert.equal(sig(figure({ extra: 'ohne' })), sig(figure({})));
  assert.ok(figure({ extra: 'grubenlampe' }).some((p) => p.glow === 1), 'die Grubenlampe leuchtet');
});

function wardrobeFixture(records = {}) {
  const meta = { seed: 7, generator: 0, bounds: { min: [-16, 0, -16], max: [32, 16, 32] } };
  const loom = [3, 1, 2];
  const cp = {
    ...meta, format: 1, worldId: 'w-7n', rev: 0, places: [], clock: { tick: 2000 }, records, lastActions: {},
    blockEdits: [{ pos: loom, blockId: 'block.loom' }],
    actors: Object.fromEntries(['a', 'b'].map((id, i) => [id, { id, slot: i + 1, pos: [1.5 + i, 1, 1.5], yaw: 0, pitch: 0 }])),
  };
  const world = createWorld({ meta, places: [], blocks, edits: cp.blockEdits });
  const village = { personAt: (id) => ({ id, pos: [2.4, 1, 2.7] }) };
  const config = { reach: 5, village };
  const sim = createSimulation({ world, state: cp, rules: { ...baseRules, ...craftRules, ...shopRules }, config, physics: { moveBody, BODY } });
  const guest = createSimulation({ world, state: JSON.parse(JSON.stringify(cp)), rules: {}, config, physics: { moveBody, BODY } });
  const deltas = [];
  const act = (actorId, kind, payload) => {
    const actionId = (sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    const { result, delta } = sim.submitAction({ actorId, actionId, kind, payload });
    if (delta) { deltas.push(delta); guest.applyDelta(JSON.parse(JSON.stringify(delta))); }
    return result;
  };
  return { sim, guest, act, loom, deltas, init: cp, state: () => sim.readState() };
}
const inv = (items) => ({ inventory: { a: { items }, b: { items: {} } } });
const reason = (r) => (r.accepted ? null : r.reason);

test('Kleiderschrank: gesperrt abgelehnt, nach Kauf, Weben und Kapitelabschluss angenommen, für beide offen', async () => {
  const f = wardrobeFixture({ ...inv({ 'item.cloth': 4 }), purse: { main: { coins: 1000 } } });
  const look = (more) => ({ look: { ...DEFAULT_LOOKS[1], ...more } });
  for (const more of [{ top: 'weste' }, { top: 'mantel' }, { topColor: 15 }, { bottomColor: 12 }, { extra: 'strohhut' }, { extra: 'fliegerbrille' }, { top: 'umhang' }]) {
    assert.equal(reason(f.act('a', 'look.set', look(more))), 'locked', JSON.stringify(more));
  }
  assert.equal(f.state().records.look, undefined);
  // Kauf bei Fabius
  assert.equal(reason(f.act('a', 'shop.buy', { personId: 'fabius', itemId: 'item.wear.weste', count: 1 })), null);
  assert.equal(f.state().records.purse.main.coins, 1000 - 240);
  assert.equal(reason(f.act('a', 'look.set', look({ top: 'weste', name: 'Lena' }))), null);
  let s = f.state();
  assert.equal(s.records.look.a.top, 'weste');
  assert.equal(s.records.inventory.a.items['item.wear.weste'], undefined, 'das Stück ist angezogen');
  assert.deepEqual(s.records.wardrobe.main.open, ['top.weste']);
  assert.equal(reason(f.act('b', 'look.set', look({ top: 'weste' }))), null, 'die Partnerin trägt sie ohne eigenes Stück');
  assert.equal(reason(f.act('a', 'look.set', look({ top: 'hemd' }))), null);
  assert.equal(reason(f.act('a', 'look.set', look({ top: 'weste' }))), null, 'offen bleibt offen');
  // Weben am Webstuhl
  assert.equal(reason(f.act('a', 'craft.make', { recipeId: 'recipe.wear.mantel', pos: f.loom })), null);
  assert.equal(f.state().records.inventory.a.items['item.cloth'], 1);
  assert.equal(reason(f.act('b', 'look.set', look({ top: 'mantel' }))), 'locked', 'das Stück liegt bei der anderen');
  assert.equal(reason(f.act('a', 'look.set', look({ top: 'mantel' }))), null);
  assert.deepEqual(f.state().records.wardrobe.main.open, ['top.mantel', 'top.weste']);
  // Farbe: ein Stück öffnet die Farbe oben und unten
  assert.equal(reason(f.act('a', 'shop.buy', { personId: 'fabius', itemId: 'item.wear.glimmerblau', count: 1 })), null);
  assert.equal(reason(f.act('a', 'look.set', look({ topColor: 15, bottomColor: 15 }))), null);
  s = f.state();
  assert.deepEqual(s.records.wardrobe.main.open, ['bottomColor.15', 'top.mantel', 'top.weste', 'topColor.15']);
  assert.equal(s.records.inventory.a.items['item.wear.glimmerblau'], undefined, 'ein Stück für beide Farben');
  // Mehrere gesperrte Teile: fehlt eines, ändert sich nichts
  assert.equal(reason(f.act('a', 'shop.buy', { personId: 'rosweth', itemId: 'item.wear.strohhut', count: 1 })), null);
  assert.equal(reason(f.act('a', 'look.set', look({ extra: 'strohhut', top: 'kittel' }))), 'locked');
  assert.equal(f.state().records.inventory.a.items['item.wear.strohhut'], 1);
  // Gast liest denselben Stand
  assert.deepEqual(f.guest.readState(), f.state());
  assert.equal(await hashState(applyDeltas(f.init, f.deltas)), await hashState(f.state()));
});

test('Kleiderschrank: Andenken folgen den Kapiteln, auch in älteren Welten ohne wardrobe', () => {
  const story = (entries) => ({ story: Object.fromEntries(entries) });
  assert.deepEqual(keepsakesOf({}), []);
  assert.deepEqual(keepsakesOf(story([['prolog', { step: 'ankunft', done: ['bruchlandung', 'glimmerfaden'] }]])), []);
  assert.deepEqual(keepsakesOf(story([['prolog', { step: 'frei', done: ['bruchlandung', 'glimmerfaden', 'ankunft'] }]])).map((p) => p.id), ['fliegerbrille']);
  assert.deepEqual(keepsakesOf(story([['finale', { step: 'frei', done: ['abspann'] }], ['altwald', { step: 'frei', done: [] }]])).map((p) => p.id), ['blattkranz', 'umhang']);
  const f = wardrobeFixture(story([['prolog', { step: 'frei', done: [] }], ['finale', { step: 'abspann', done: [] }]]));
  const look = (more) => ({ look: { ...DEFAULT_LOOKS[2], ...more } });
  assert.equal(reason(f.act('b', 'look.set', look({ extra: 'fliegerbrille', top: 'umhang' }))), null);
  assert.equal(f.state().records.wardrobe, undefined, 'Andenken brauchen keinen Eintrag');
  assert.equal(reason(f.act('b', 'look.set', look({ extra: 'blattkranz' }))), 'locked');
  assert.ok(openKeys(f.state().records).has('top.umhang'));
});

test('Musterwelten laden unverändert und ihre Figuren sind gültig', () => {
  const dir = join(PLAN, 'tests/fixtures/saves');
  const files = readdirSync(dir).filter((name) => name.endsWith('.glimmertal.world'));
  assert.ok(files.length >= 4);
  for (const name of files) {
    const text = readFileSync(join(dir, name), 'utf8');
    const cp = codec.decodeWorld(text, codecOptions);
    // Die Musterwelt der Vollversion (7Q) hat Tageslänge 20 und nennt das in ihrer .expect.json, alle älteren 14
    const expectFile = join(dir, name.replace(/\.glimmertal\.world$/, '.expect.json'));
    let expected = 14;
    try { expected = JSON.parse(readFileSync(expectFile, 'utf8')).dayLength ?? 14; } catch { /* ohne .expect.json: 14 */ }
    assert.equal(dayLengthOf(cp), expected, name);
    for (const [id, look] of Object.entries(cp.records.look ?? {})) {
      assert.deepEqual(validateLook(look), look, `${name}: ${id}`);
      assert.deepEqual(lockedKeys(look, cp.records), [], `${name}: ${id}`);
    }
  }
});
