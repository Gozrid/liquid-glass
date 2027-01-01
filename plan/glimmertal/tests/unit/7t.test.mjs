// 7T · Klang und Musik — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/7t.test.mjs
// technik.md 16.2 und Auftrag phase-7/7t.md: neue Klänge (bestimmt, nicht still, ohne Übersteuern, in der Längengrenze, unterscheidbar),
// Zuordnung jeder Aktionsart aus 8 bis 16, gleicher Klang auf Gastgeberin und Gastgerät für dasselbe Delta (echte Regeln aus sim/ und
// nachgebaute Deltas für Regeln, die erst mit Phase 6 und 7W kommen), Musik je Ort (Tonvorrat, Tempo, Klangfarbe, Dichte messbar
// verschieden, bestimmt, ohne kurze Schleife), sceneOf und placeAt, Überblendung zwischen Orten im Ersatzkontext.
// Kein Ton: Node hat keinen Audioausgang, gemessen wird an den gerechneten Puffern.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, mod } from '../lib.mjs';
import { actCalm, winFight } from '../waechter.mjs';
import { fakeAudioContext, valueAt } from '../fixtures/fake-audio.mjs';

const S = await import(mod('glimmer/audio/sounds.js'));
const M = await import(mod('glimmer/audio/music.js'));
const { fft } = await import(pathToFileURL(path.join(ROOT, 'assets/js/core/forge.js')).href);
const A = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));
const { craftRules } = await import(mod('glimmer/sim/crafting.js'));
const { tradeRules, shopRules, chestRules } = await import(mod('glimmer/sim/trade.js'));
const { villageRules } = await import(mod('glimmer/sim/village.js'));
const { blueprintRules } = await import(mod('glimmer/sim/building.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { createGuardianSystem } = await import(mod('glimmer/sim/encounters.js'));
const { withStory } = await import(mod('glimmer/sim/story.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const SR = 48000;
const OLD = 27;
const NEW = ['village.talk', 'shop.buy', 'village.gift', 'village.quest', 'village.festival',
  'story.agree', 'story.step', 'story.chapter', 'story.gift', 'story.strike', 'story.solve',
  'gift.form', 'gift.water', 'gift.stone', 'gift.light', 'blueprint.copy', 'blueprint.place',
  'balloon', 'cache.open', 'lore.read'];
/** Aktionsarten aus 12 bis 16 und ihr Klang (Abschnitte 8 bis 11 prüft 2t.test.mjs). */
const KINDS_7T = {
  'village.talk': 'village.talk', 'village.gift': 'village.gift', 'village.quest.accept': 'village.quest',
  'village.quest.complete': 'village.quest', 'village.festival': 'village.festival', 'village.side': 'village.quest',
  'shop.buy': 'shop.buy', 'shop.sell': 'coins', 'chest.put': 'ship.put', 'chest.take': 'ship.put',
  'story.agree': 'story.agree', 'story.strike': 'story.strike', 'story.peaceful': 'ui.tap', 'form.place': 'gift.form',
  'gift.water': 'gift.water', 'gift.stone': 'gift.stone', 'gift.light': 'gift.light',
  'story.travel': 'balloon', 'blueprint.copy': 'blueprint.copy', 'blueprint.place': 'blueprint.place', 'blueprint.remove': 'ui.tap',
  'cache.open': 'cache.open', 'lore.read': 'lore.read',
};
const peak = (a) => a.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function centroid(a, frames = Infinity) {
  const N = 4096;
  let num = 0, den = 0;
  for (let off = 0, f = 0; off < a.length && f < frames; off += N, f++) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (a[off + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); num += (m * k * SR) / N; den += m; }
  }
  return den ? num / den : 0;
}

// ---------- Klänge ----------
test('SOUNDS: bestehende Namen unverändert vorn, die 20 Klänge aus 7T als Block angehängt', () => {
  // 7A hängt hinter dem Block aus 7T weitere Klänge an (geprüft in unit/7a.test.mjs): hier nur, dass der 7T-Block unverändert folgt
  assert.ok(S.SOUNDS.length >= OLD + NEW.length);
  assert.deepEqual(S.SOUNDS.slice(OLD, OLD + NEW.length), NEW);
  assert.equal(S.SOUNDS[OLD - 1], 'water');
  assert.equal(new Set(S.SOUNDS).size, S.SOUNDS.length);
  assert.deepEqual([...S.LOOPS], ['rain', 'water'], 'keine neuen Dauerklänge');
});

test('neue Klänge: bestimmt, hörbar, ohne Übersteuern, in der Längengrenze der bestehenden Klänge, unterscheidbar', () => {
  const longest = Math.max(...S.SOUNDS.slice(0, OLD).filter((n) => !S.LOOPS.includes(n)).map((n) => S.renderSound(n, SR).length / SR));
  const feats = [];
  for (const name of NEW) {
    const a = S.renderSound(name, SR);
    assert.deepEqual(a, S.renderSound(name, SR), `${name}: nicht bestimmt`);
    assert.ok(a.every(Number.isFinite), name);
    const p = peak(a), r = rms(a), dur = a.length / SR;
    assert.ok(p > 0.25 && p <= 0.55, `${name}: Spitze ${p}`);
    assert.ok(r > 0.03, `${name}: zu leise (rms ${r.toFixed(4)})`);
    assert.ok(dur <= 1.3 && dur <= Math.max(1.3, longest), `${name}: ${dur.toFixed(2)} s`);
    assert.ok(Math.abs(a[0]) < 1e-3 && Math.abs(a[a.length - 1]) < 1e-3, `${name}: Rand nicht still`);
    const first = a.findIndex((v) => Math.abs(v) > 0.001);
    assert.ok(first >= 0 && first / SR < 0.03, `${name}: Einsatz zu spät (${(first / SR).toFixed(3)} s)`);
    feats.push({ name, dur, c: centroid(a), r });
  }
  // gegen alle bestehenden und untereinander: nicht zugleich in Dauer, Klangschwerpunkt und Pegel gleich (je innerhalb 8 %)
  for (const name of S.SOUNDS.slice(0, OLD)) { const a = S.renderSound(name, SR); feats.push({ name, dur: a.length / SR, c: centroid(a), r: rms(a) }); }
  const near = (x, y) => Math.abs(x - y) <= 0.08 * Math.max(x, y);
  for (let i = 0; i < NEW.length; i++) for (let j = i + 1; j < feats.length; j++) {
    const X = feats[i], Y = feats[j];
    assert.ok(!(near(X.dur, Y.dur) && near(X.c, Y.c) && near(X.r, Y.r)), `${X.name} und ${Y.name} sind kaum zu unterscheiden`);
  }
});

test('Zählen ohne Kontext: jeder neue Name zählt in stats(), keiner klingt', () => {
  const s = S.createSounds();
  for (const n of NEW) assert.equal(s.play(n), true, n);
  const st = s.stats();
  for (const n of NEW) assert.equal(st.played[n], 1, n);
  assert.equal(st.voices, 0);
  s.dispose();
});

// ---------- Zuordnung ----------
test('KIND_SOUND: jede Aktionsart der Regelmodule und aus 12 bis 16 hat eine Zuordnung, jeder Klang liegt in SOUNDS', () => {
  // seit der Integration mit den echten Regeln der Phase 6: Blaupausen (6S), Nebengeschichten (6D) und Ballonfahrt (6FIN)
  const rules = withStory({ ...A.baseRules, ...A.formRules, ...A.giftRules, ...blueprintRules, ...farmRules, ...craftRules, ...tradeRules,
    ...shopRules, ...chestRules, ...villageRules }, STORY_CHAPTERS);
  for (const kind of ['blueprint.copy', 'blueprint.place', 'blueprint.remove', 'village.side', 'story.travel']) assert.ok(Object.hasOwn(rules, kind), `Regel ${kind} fehlt`);
  for (const kind of Object.keys(rules)) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), `Regel ${kind} ohne Eintrag`);
  for (const [kind, name] of Object.entries(KINDS_7T)) {
    assert.equal(S.KIND_SOUND[kind], name, kind);
    assert.equal(S.soundOf({ actorId: 'a', actionId: 1 }, kind), name, kind);
  }
  for (const name of Object.values(S.KIND_SOUND)) assert.ok(name === null || S.SOUNDS.includes(name), name);
  for (const name of NEW.filter((n) => !S.MILESTONES.includes(n))) assert.ok(Object.values(S.KIND_SOUND).includes(name), `${name} hat keine Aktionsart`);
  for (const name of S.MILESTONES) assert.ok(S.SOUNDS.includes(name));
  for (const c of ['sys.content', 'content.3', 'content.4', 'content.5']) assert.equal(S.soundOf(c), null, c);
  for (const group of S.AMBIGUOUS) for (const kind of group) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), kind);
});

/** Gastgeberin (Art aus der Aktion) und Gastgerät (Art aus der Live-Nachricht, ältere Nachrichten ohne Art) wählen den Klang. */
function bothDevices(delta, kind, label) {
  const host = S.soundOfDelta(delta, kind);
  const guest = S.soundOfDelta(structuredClone(delta), kind);
  assert.equal(guest, host, `${label}: Gastgerät mit Art`);
  const blind = S.soundOfDelta(structuredClone(delta));
  if (blind !== host) {
    const derived = S.kindOfDelta(delta);
    assert.ok(S.AMBIGUOUS.some((g) => g.includes(kind) && g.includes(derived)), `${label}: ohne Art ${blind} statt ${host} (abgeleitet ${derived})`);
  }
  return { host, blind };
}

// ---------- echte Regeln: Gaben, Formstab, Bauen ----------
const blocks = blockTable();
const AIR = 'block.air', GRASS = 'block.grass', PLANK = 'block.plank';
function testWorld(edits = []) {
  const cells = new Map(edits.map(({ pos, blockId }) => [pos.join(','), blockId]));
  const inBounds = (x, y, z) => -16 <= x && x < 16 && 0 <= y && y < 16 && -16 <= z && z < 16;
  return {
    blocks, inBounds,
    getBlock: (...pos) => cells.get(pos.join(',')) ?? AIR,
    getIndex: (...pos) => blocks.index[cells.get(pos.join(',')) ?? AIR],
    applyChanges: (changes) => { for (const { pos, blockId } of changes) cells.set(pos.join(','), blockId); },
    edits: () => [...cells].map(([key, blockId]) => ({ pos: key.split(',').map(Number), blockId })),
  };
}
function pairOf(state, rules) {
  const ground = [];
  for (let x = -4; x <= 4; x++) for (let z = -4; z <= 4; z++) ground.push({ pos: [x, 1, z], blockId: GRASS });
  state.blockEdits = ground;
  const options = { state, rules, physics: { BODY: physics.BODY, moveBody: physics.moveBody, raycast: physics.raycast }, blocks };
  const host = A.createSimulation({ ...options, world: testWorld(ground) });
  const guest = A.createSimulation({ ...options, world: testWorld(ground) });
  return function send(actorId, kind, payload) {
    const actionId = (host.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    const out = host.submitAction({ actorId, actionId, kind, payload });
    assert.equal(out.result.accepted, true, `${kind} ${JSON.stringify(payload)}: ${out.result.reason}`);
    assert.equal(guest.applyDelta(structuredClone(out.delta)).applied, true);
    return out.delta;
  };
}

test('echte Regeln: Gaben, Formstab, Setzen und Abbauen ergeben auf beiden Geräten denselben Klang', () => {
  const state = {
    rev: 0, worldId: 'sieben-t', clock: { tick: 0 }, actors: { a: { pos: [-1.5, 2, 0.5] }, b: { pos: [1.5, 2, 1.5] } },
    records: {
      ability: { formstab: { from: 'altwald' }, wasserform: { from: 'spiegelsee' }, steinruf: { from: 'kammgebirge' }, lichtsaat: { from: 'daemmermoor' } },
      inventory: { a: { items: { [PLANK]: 8 } }, b: { items: {} } },
    },
  };
  const send = pairOf(state, { ...A.baseRules, ...A.formRules, ...A.giftRules });
  const cases = [
    ['gift.water', { pos: [0, 2, -1], mode: 'source' }, 'gift.water', false],
    ['gift.water', { pos: [0, 2, -1], mode: 'stop' }, 'gift.water', true],
    ['gift.stone', { pos: [1, 1, -1], mode: 'raise' }, 'gift.stone', false],
    ['gift.stone', { pos: [1, 2, -1], mode: 'lower' }, 'gift.stone', false],
    ['gift.light', { pos: [-1, 2, -1], mode: 'plant' }, 'gift.light', false],
    ['gift.light', { pos: [-1, 2, -1], mode: 'lift' }, 'gift.light', true],
    ['form.place', { from: [-1, 2, -2], to: [1, 2, -2], blockId: PLANK }, 'gift.form', false],
    ['block.set', { pos: [2, 2, -2], blockId: PLANK }, 'block.set', false],
    ['block.remove', { pos: [2, 2, -2] }, 'block.remove', false],
  ];
  for (const [kind, payload, expect, ambiguous] of cases) {
    const delta = send('a', kind, payload);
    const { host, blind } = bothDevices(delta, kind, `${kind} ${payload.mode ?? ''}`);
    assert.equal(host, expect, kind);
    assert.equal(blind === host, !ambiguous, `${kind} ${payload.mode ?? ''}: ohne Art ${ambiguous ? 'mehrdeutig' : 'eindeutig'}`);
  }
});

// ---------- echte Regeln: Geschichte ----------
const marks = { start: [0, 3, 0], prolog: [1, 3, -1], gate: [3, 3, 0] };
const anchor = (placeId, anchorId) => (placeId === 'test' ? marks[anchorId] : null);
const step = (id, next, extras = {}) => ({ id, next, title: id, text: { both: id }, when: null, ...extras });
const mark = (anchorId) => ({ placeId: 'test', anchorId });
const chapter = (id, steps, extras = {}) => ({ id, format: 2, name: id, world: { name: id, seed: 1, places: [], startItems: {}, abilities: [] }, steps, ...extras });
const CHAPTERS = {
  prolog: chapter('prolog', [
    step('faden', 'weiter', { agree: 'step', mark: mark('prolog'), then: [{ op: 'grant', abilityId: 'thread' }] }),
    step('weiter', 'frei', { agree: 'step', mark: mark('prolog') }),
    step('frei', null),
  ]),
  altwald: chapter('altwald', [
    step('start', 'bruecke', { agree: 'start', mark: mark('start') }),
    step('bruecke', 'waechter', { agree: 'step', mark: mark('start'), when: { op: 'hasItem', itemId: PLANK, min: 5, who: 'both' },
      then: [{ op: 'bridge', blockId: PLANK, costPerActor: 5, offsets: [[0, -2, 0], [1, -2, 0]] }] }),
    step('waechter', 'gabe', { agree: 'encounter', mark: mark('prolog'),
      encounter: { id: 'wurzelwaechter', hits: 2, choices: ['verbinden', 'trennen'], answer: 'verbinden' } }),
    step('gabe', 'frei', { agree: 'step', mark: mark('prolog'), then: [{ op: 'grant', abilityId: 'formstab' }] }),
    step('frei', null),
  ]),
  see: chapter('see', [
    step('schleuse', 'ende', { agree: 'together', mark: mark('start'), partnerMark: mark('prolog'),
      then: [{ op: 'openPassage', blockId: 'block.stone', offsets: [[3, 0, 0], [3, 1, 0]] }] }),
    step('ende', 'frei', { agree: 'step', mark: mark('start') }),
    step('frei', null),
  ]),
};

function storyPair(peaceful) {
  const state = {
    rev: 0, worldId: 'sieben-t-g', clock: { tick: 0 }, actors: { a: { pos: [-1.5, 2, 0.5] }, b: { pos: [1.5, 2, 1.5] } },
    records: {
      story: { prolog: { step: 'faden', done: [] }, altwald: { step: 'start', done: [] }, see: { step: 'schleuse', done: [] } },
      storySettings: { main: { peaceful } },
      inventory: { a: { items: { [PLANK]: 6 } }, b: { items: { [PLANK]: 5 } } },
    },
  };
  const world = testWorld([{ pos: [3, 3, 0], blockId: 'block.stone' }, { pos: [3, 4, 0], blockId: 'block.stone' }]);
  const options = { state, rules: withStory(A.baseRules, CHAPTERS, { anchor }), physics: { BODY: physics.BODY, moveBody: physics.moveBody, raycast: physics.raycast } };
  let host = A.createSimulation({ ...options, world });
  let guest = A.createSimulation({ ...options, world: testWorld(world.edits()) });
  const send = (actorId, kind, payload) => {
    const actionId = (host.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    const out = host.submitAction({ actorId, actionId, kind, payload });
    assert.equal(out.result.accepted, true, `${kind} ${JSON.stringify(payload)}: ${out.result.reason}`);
    assert.equal(guest.applyDelta(structuredClone(out.delta)).applied, true);
    assert.deepEqual(guest.readState(), host.readState());
    return out.delta;
  };  send.state = () => host.readState();
  send.edit = (change) => {
    const next = structuredClone(host.readState());
    change(next);
    host = A.createSimulation({ ...options, state: next, world: testWorld(next.blockEdits) });
    guest = A.createSimulation({ ...options, state: structuredClone(next), world: testWorld(next.blockEdits) });
  };
  send.strike = (actorId) => { send.last = send(actorId, 'story.strike', { chapterId: 'altwald', stepId: 'waechter', weapon: null }); send.first ??= send.last; };
  return send;
}
const guard = { system: createGuardianSystem({ chapters: CHAPTERS, anchor }), world: () => testWorld(), blocks, physics, ids: ['a', 'b'], chapterId: 'altwald', mark: anchor('test', 'prolog'), kind: 'faden' };

test('echte Regeln: Zustimmung, Schritt, Gabe, Wächtertreffer, Rätsel und Kapitelende klingen auf beiden Geräten gleich', () => {
  const send = storyPair(false);
  const agree = (who, chapterId, stepId, purpose = 'step', extra = {}) => send(who, 'story.agree', { chapterId, stepId, purpose, ...extra });
  const expect = (delta, kind, name, label) => assert.equal(bothDevices(delta, kind, label).host, name, label);
  expect(agree('a', 'prolog', 'faden'), 'story.agree', 'story.agree', 'erste Zustimmung');
  expect(agree('b', 'prolog', 'faden'), 'story.agree', 'story.gift', 'zweite Zustimmung mit Gabe');
  agree('a', 'prolog', 'weiter');
  expect(agree('b', 'prolog', 'weiter'), 'story.agree', 'story.chapter', 'Kapitel erreicht frei');
  agree('a', 'altwald', 'start', 'start');
  expect(agree('b', 'altwald', 'start', 'start'), 'story.agree', 'story.step', 'Startstein');
  agree('a', 'altwald', 'bruecke');
  expect(agree('b', 'altwald', 'bruecke'), 'story.agree', 'story.step', 'Brücke mit Planken');
  winFight(send, guard);
  expect(send.first, 'story.strike', 'story.strike', 'Wächtertreffer');
  expect(send.last, 'story.strike', 'story.step', 'letzter Treffer');
  agree('a', 'altwald', 'gabe');
  expect(agree('b', 'altwald', 'gabe'), 'story.agree', 'story.gift', 'Gabe und Kapitelende: die Gabe geht vor');
  expect(agree('a', 'see', 'schleuse', 'together', { station: 'mark' }), 'story.agree', 'story.agree', 'erster Ton');
  expect(agree('b', 'see', 'schleuse', 'together', { station: 'partnerMark' }), 'story.agree', 'story.solve', 'ein Akkord löst eine Reihe');
  agree('a', 'see', 'schleuse', 'together', { station: 'mark' });
  const passage = agree('b', 'see', 'schleuse', 'together', { station: 'partnerMark' });
  assert.ok(passage.blocks.some((b) => b.blockId === AIR));
  expect(passage, 'story.agree', 'story.solve', 'Rätsel für zwei öffnet den Durchgang');
  expect(send('a', 'story.peaceful', { enabled: true }), 'story.peaceful', 'ui.tap', 'Spielweise');
});

test('echte Regeln: friedliches Rätsel, falsche und richtige Antwort', () => {
  const send = storyPair(true);
  const agree = (who, stepId, purpose, extra = {}) => send(who, 'story.agree', { chapterId: 'altwald', stepId, purpose, ...extra });
  for (const who of ['a', 'b']) agree(who, 'start', 'start');
  for (const who of ['a', 'b']) agree(who, 'bruecke', 'step');
  assert.equal(bothDevices(agree('a', 'waechter', 'riddle', { choice: 'trennen' }), 'story.agree', 'falsch').host, 'story.agree');
  assert.equal(bothDevices(agree('b', 'waechter', 'riddle', { choice: 'trennen' }), 'story.agree', 'gemeinsam falsch').host, 'reject', 'beide hören das Kopfschütteln');
  agree('a', 'waechter', 'riddle', { choice: 'trennen' });
  assert.equal(bothDevices(agree('b', 'waechter', 'riddle', { choice: 'verbinden' }), 'story.agree', 'uneins').host, 'story.agree');
  assert.equal(bothDevices(agree('a', 'waechter', 'riddle', { choice: 'verbinden' }), 'story.agree', 'einig').host, 'story.agree');
  actCalm(send, guard);
  assert.equal(send.state().records.story.altwald.step, 'gabe');
});

// ---------- nachgebaute Deltas: Dorf, Laden, Truhe und Regeln aus Phase 6 und 7W ----------
const c = { actorId: 'b', actionId: 4 };
const d = (records = [], blocks = []) => ({ worldId: 'w', prevRev: 1, rev: 2, cause: c, blocks, records: [...records, r('lastActions', { actionId: 4, accepted: true, reason: null, rev: 2 })] });
const r = (collection, value, id = 'b') => ({ collection, id, value });
const inv = r('inventory', { items: { 'item.carrot': 2 } });
const talk = r('villageTalk', { personId: 'hedda', text: 'Hallo', tick: 9 });
const daily = r('villageDaily', { talkDay: 1 }, 'hedda');
const rep = r('villageReputation', { value: 3 }, 'hedda');
const flush = [r('clock', { tick: 30 }, 'world'), r('actors', { pos: [0, 20, 0] }, 'a'), r('actors', { pos: [1, 20, 0] }, 'b')];
const SYNTHETIC = [
  ['village.talk', d([...flush, talk, rep, daily]), 'village.talk'],
  ['village.gift', d([...flush, inv, rep, daily, talk]), 'village.gift'],
  ['village.quest.accept', d([...flush, r('villageQuest', { stage: 'accepted', day: 1 }, 'hedda'), talk]), 'village.quest'],
  ['village.quest.complete', d([...flush, inv, rep, r('villageQuest', { stage: 'completed', day: 2 }, 'hedda'), talk]), 'village.quest'],
  ['village.festival', d([...flush, r('villageFestival', { year: 1, day: 12 }, 'fest.spring'), rep]), 'village.festival'],
  ['village.side', d([...flush, r('sideStory', { step: 'zwei', done: ['eins'] }, 'hedda'), talk]), 'village.quest'],
  ['village.side', d([...flush, r('sideStory', { step: 'frei', done: ['eins', 'zwei'], reward: true }, 'hedda'), inv, talk]), 'story.step'],
  ['shop.buy', d([inv, r('purse', { coins: 40 }, 'main')]), 'shop.buy'],
  ['shop.sell', d([inv, r('purse', { coins: 90 }, 'main')]), 'coins'],
  ['chest.put', d([inv, r('chest', { items: { 'item.carrot': 1 } }, '1,2,3')]), 'ship.put'],
  ['chest.take', d([inv, r('chest', null, '1,2,3')]), 'ship.put'],
  ['story.travel', d(flush), 'balloon'],
  ['blueprint.copy', d([r('blueprint', { id: 'bp1', name: 'Turm', size: [1, 2, 1], cells: [[0, 0, 0, 'block.plank']], by: 'b', tick: 3 }, 'bp1')]), 'blueprint.copy'],
  ['blueprint.place', d([inv], [{ pos: [0, 20, 0], blockId: 'block.plank' }, { pos: [0, 21, 0], blockId: 'block.stone' }]), 'blueprint.place'],
  ['blueprint.place', d([inv], [{ pos: [0, 20, 0], blockId: 'block.plank' }, { pos: [0, 21, 0], blockId: 'block.plank' }]), 'blueprint.place'],
  ['blueprint.remove', d([r('blueprint', null, 'bp1')]), 'ui.tap'],
  ['cache.open', d([inv, r('cache', { by: 'b', tick: 40 }, '5,18,7')]), 'cache.open'],
  ['lore.read', d([r('lore', { by: 'b', tick: 41 }, 'lore.former.1')]), 'lore.read'],
];

test('nachgebaute Deltas: Dorf, Laden, Truhe, Ballon, Blaupausen, Schatzkiste, Inschrift', () => {
  for (const [kind, delta, name] of SYNTHETIC) assert.equal(bothDevices(delta, kind, kind).host, name, kind);
  // ohne Art: die Art aus dem Inhalt
  const derived = SYNTHETIC.map(([, delta]) => S.kindOfDelta(delta));
  assert.deepEqual(derived, ['village.talk', 'village.gift', 'village.quest.accept', 'village.quest.complete', 'village.festival', 'village.side',
    'village.side', 'shop.buy', 'shop.buy', 'chest.put', 'chest.put', 'story.travel', 'blueprint.copy', 'blueprint.place', 'form.place',
    'blueprint.remove', 'cache.open', 'lore.read']);
});

test('Meilensteine: Vorrang, Hofaktion mit Kapitelschritt, Folgejahr-Fest, Systemrevision und Ablehnung', () => {
  const story = (value, id = 'altwald') => r('story', value, id);
  const field = r('field', { pos: [0, 0, 0], tilled: 5 }, '0,0,0');
  // Hofaktion, die einen Schritt erfüllt: der Schritt klingt, nicht die Ernte
  const harvest = d([field, inv, story({ step: 'b', done: ['a'] })], [{ pos: [0, 0, 0], blockId: 'block.soil' }]);
  assert.equal(S.soundOfDelta(harvest, 'farm.harvest'), 'story.step');
  assert.equal(S.kindOfDelta(harvest), 'farm.harvest');
  assert.equal(S.milestoneOf(d([story({ step: 'frei', done: ['a', 'gabe'] }), r('ability', { from: 'altwald' }, 'formstab')])), 'story.gift');
  assert.equal(S.milestoneOf(d([story({ step: 'frei', done: ['a'] })], [{ pos: [1, 1, 1], blockId: AIR }])), 'story.chapter');
  assert.equal(S.milestoneOf(d([story({ step: 'b', done: ['a'], votes: { step: { a: true } } })])), null, 'Wahl');
  assert.equal(S.milestoneOf(d([story({ step: 'w', done: ['a'], encounter: { hits: 1, last: 'a' } })])), null, 'Treffer');
  assert.equal(S.milestoneOf(d([story({ step: 'start', done: [], stone: [1, 2, 3] })])), null, 'Startstein versetzt');
  assert.equal(S.soundOfDelta(d([story({ step: 'start', done: [], stone: [1, 2, 3] })])), 'story.agree');
  // Folgejahr: ein besuchtes Fest bleibt Fest
  const fest = d([...flush, r('villageFestival', { year: 2, day: 12 }, 'fest.spring'), story({ step: 'feste', done: ['fest.spring'] }, 'folgejahr')]);
  assert.equal(S.soundOfDelta(fest, 'village.festival'), 'village.festival');
  assert.equal(S.soundOfDelta(fest), 'village.festival');
  // Systemrevision: nie ein Meilenstein (Inhaltsstand trägt Kapitelstarts)
  assert.equal(S.soundOfDelta({ ...d([story({ step: 'start', done: ['x'] }, 'finale')]), cause: 'content.5' }), null);
  assert.equal(S.soundOfDelta({ ...d([story({ step: 'start', done: ['x'] }, 'finale')]), cause: 'sys.content' }), null);
  const rejected = { ...d(), records: [r('lastActions', { actionId: 4, accepted: false, reason: 'locked', rev: 2 })] };
  assert.equal(S.milestoneOf(rejected), null);
  assert.equal(S.soundOfDelta(rejected), null);
});

// ---------- Musik ----------
const PLACES = M.SCENES.filter((s) => s !== 'hof');
const sceneAt = (place, season = 'spring', extra = {}) => ({ place, season, weather: 'sun', night: false, ...extra });

test('sceneOf: Ort der Figur, Fest in Lindhain, Höhle, Abspann, Rückfall auf den Hof', () => {
  const cases = [
    [{}, 'hof'], [{ placeId: null }, 'hof'], [{ placeId: 'gibt.es.nicht' }, 'hof'], [{ placeId: 42 }, 'hof'],
    [{ placeId: 'weidenhang' }, 'hof'], [{ placeId: 'hof' }, 'hof'], [{ placeId: 'stollen' }, 'hoehle'],
    [{ placeId: 'lindhain' }, 'lindhain'], [{ placeId: 'altwald' }, 'altwald'], [{ placeId: 'spiegelsee' }, 'spiegelsee'],
    [{ placeId: 'kammgebirge' }, 'kammgebirge'], [{ placeId: 'daemmermoor' }, 'daemmermoor'], [{ placeId: 'himmelsinseln' }, 'himmelsinseln'],
    [{ placeId: 'fest' }, 'hof'], [{ placeId: 'abspann' }, 'hof'],
    [{ placeId: 'lindhain', festival: true }, 'fest'], [{ placeId: 'lindhain', festival: { id: 'fest.spring' } }, 'fest'],
    [{ placeId: 'weidenhang', festival: true }, 'hof'], [{ placeId: 'lindhain', festival: null }, 'lindhain'],
    [{ placeId: 'altwald', cave: true }, 'hoehle'], [{ placeId: null, cave: true }, 'hoehle'], [{ placeId: 'kammgebirge', cave: true }, 'kammgebirge'],
    [{ placeId: 'lindhain', festival: true, cave: true }, 'fest'],
    [{ placeId: 'lindhain', festival: true, credits: true }, 'abspann'], [{ placeId: 'himmelsinseln', credits: true }, 'abspann'],
  ];
  for (const [input, scene] of cases) assert.equal(M.sceneOf(input), scene, JSON.stringify(input));
  assert.equal(M.sceneOf(), 'hof');
  for (const scene of M.SCENES) assert.ok(scene === 'hof' || Object.hasOwn(M.PLACE_STYLES, scene), scene);
  assert.deepEqual(Object.keys(M.PLACE_STYLES).sort(), [...PLACES].sort());
});

test('placeAt: kleinster Ortskasten um die Position, sonst null', () => {
  const places = [
    { origin: [-96, 0, -96], place: { id: 'tal', size: [192, 64, 192] } },
    { origin: [-21, 12, -51], place: { id: 'lindhain', size: [40, 20, 30] } },
    { origin: [-16, 19, -16], place: { id: 'weidenhang', size: [32, 10, 32] } },
  ];
  assert.equal(M.placeAt(places, [0.5, 20, 0.5]), 'weidenhang');
  assert.equal(M.placeAt(places, [-10.2, 20, -40.7]), 'lindhain');
  assert.equal(M.placeAt(places, [80, 20, 80]), 'tal');
  assert.equal(M.placeAt(places, [500, 20, 0]), null);
  assert.equal(M.placeAt(places, [-16, 19, -16]), 'weidenhang', 'Ursprung gehört dazu');
  assert.equal(M.placeAt(places, [16, 19, -16]), 'tal', 'Ende gehört nicht dazu');
  assert.equal(M.placeAt(null, [0, 0, 0]), null);
  assert.equal(M.placeAt(places, [NaN, 0, 0]), null);
  assert.equal(M.sceneOf({ placeId: M.placeAt(places, [80, 20, 80]) }), 'hof', 'ein Ort ohne eigenes Stück klingt wie der Hof');
});

/** Melodie und Phrasen der ersten `seconds` Sekunden mit der Dichte der Stimmung. */
function piece(scene, seconds) {
  const st = M.styleOf(scene), mood = M.moodOf(scene), spb = 60 / st.bpm, sc = M.createScore(M.sceneSeed(scene), st);
  const out = [], chords = [];
  let played = 0;
  for (let t0 = 0; t0 < seconds; t0 += M.PHRASE_BEATS * spb) {
    const ph = sc.next();
    chords.push(ph.chord);
    for (const n of ph.notes) {
      if (n.part !== 'lead') continue;
      out.push({ t: +(t0 + n.beat * spb).toFixed(4), beat: ph.index * 8 + n.beat, midi: n.midi });
      if (n.first || n.k < mood.density) played += 1;
    }
  }
  return { out, chords, spb, st, perMinute: (played * 60) / seconds };
}

test('Ortsstücke: Hof unverändert, jeder Ort mit eigenem Tonvorrat, Tempo, Klangfarbe und Dichte', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    assert.equal(M.styleOf(sceneAt('hof', season)), M.STYLES[season], 'Hof: Stil der Jahreszeit');
    assert.deepEqual(M.moodOf(sceneAt('hof', season, { night: true, weather: 'rain' })), M.moodOf(sceneAt('weidenhang', season, { night: true, weather: 'rain' })));
  }
  const all = [...PLACES.map((p) => ({ key: p, ...piece(sceneAt(p), 600) })),
    ...['spring', 'summer', 'autumn', 'winter'].map((s) => ({ key: `hof.${s}`, ...piece(sceneAt('hof', s), 600) }))];
  const pcs = (x) => [...new Set(x.out.map((n) => n.midi % 12))].sort((a, b) => a - b).join(',');
  const rows = {};
  for (const x of all) {
    const st = x.st, set = new Set(st.mode.map((m) => (st.root + m) % 12));
    assert.ok(x.out.every((n) => set.has(n.midi % 12)), `${x.key}: Ton außerhalb des Tonvorrats`);
    rows[x.key] = { pcs: pcs(x), bpm: st.bpm, lead: st.lead, perMinute: Math.round(x.perMinute) };
  }
  // Tonvorrat: jeder Ort klingt in einem eigenen Tonvorrat, auch gegenüber jeder Jahreszeit des Hofs
  for (const p of PLACES) for (const q of Object.keys(rows)) if (p !== q) assert.notEqual(rows[p].pcs, rows[q].pcs, `${p} und ${q}: gleicher Tonvorrat`);
  // Tempo: mindestens 4 Schläge je Minute Abstand
  for (const p of PLACES) for (const q of Object.keys(rows)) if (p !== q) assert.ok(Math.abs(rows[p].bpm - rows[q].bpm) >= 4, `${p} ${rows[p].bpm} und ${q} ${rows[q].bpm}`);
  // Klangfarbe: eigene Melodiefarbe je Ort, gemessen an Schwerpunkt, Ausklingzeit und Einschwingzeit eines Tons
  const leads = PLACES.map((p) => M.PLACE_STYLES[p].lead);
  assert.equal(new Set([...leads, ...Object.values(M.STYLES).map((s) => s.lead)]).size, leads.length + 4);
  const color = (timbre) => {
    const a = M.renderNote(timbre, 72, SR), env = [];
    for (let i = 0; i < a.length; i += 480) env.push(peak(a.subarray(i, i + 480)));
    const top = Math.max(...env), at = env.indexOf(top);
    const ring = env.findIndex((v, i) => i > at && v < top / 10);
    return { c: centroid(a, 2), attack: (at + 1) * 10, ring: (ring < 0 ? env.length : ring) * 10 };
  };
  const colors = Object.fromEntries([...leads, 'harp', 'marimba', 'piano', 'bell'].map((t) => [t, color(t)]));
  const apart = (x, y) => Math.abs(x - y) > 0.15 * Math.max(x, y);
  for (const t of leads) for (const u of Object.keys(colors)) {
    if (t === u) continue;
    const X = colors[t], Y = colors[u];
    assert.ok(apart(X.c, Y.c) || apart(X.ring, Y.ring) || apart(X.attack, Y.attack), `${t} und ${u}: gleiche Klangfarbe ${JSON.stringify([X, Y])}`);
  }
  // Dichte: Höhle und Moor spärlich, Dorf und Fest dicht
  const per = (k) => rows[k].perMinute;
  assert.ok(per('hoehle') < per('hof.spring') && per('daemmermoor') < per('hof.spring'), JSON.stringify(rows));
  assert.ok(per('fest') > per('lindhain') && per('lindhain') > per('hof.spring'), JSON.stringify(rows));
  assert.ok(per('fest') > 3 * per('hoehle'));
});

test('Ortsstücke: bestimmt, keine kurze Schleife, Tonraum und Harmonie wandern (jede Szene, jede Jahreszeit)', () => {
  for (const place of M.SCENES) for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const scene = sceneAt(place, season), a = piece(scene, 240), b = piece(scene, 240);
    assert.deepEqual(a.out, b.out, `${place} ${season}: nicht bestimmt`);
    const line = new Map(a.out.map((n) => [n.beat, n.midi]));
    const total = Math.floor(240 / a.spb);
    for (let P = 1; P * a.spb <= 60; P += 0.5) {
      let same = true;
      for (const [beat, midi] of line) { if (beat + P >= total) continue; if (line.get(beat + P) !== midi) { same = false; break; } }
      assert.equal(same, false, `${place} ${season}: wiederholt sich nach ${(P * a.spb).toFixed(1)} s`);
    }
    const win = (t) => a.out.filter((n) => n.t >= t && n.t < t + 10).map((n) => `${(n.t - t).toFixed(2)}:${n.midi}`).join(' ');
    const windows = new Set();
    for (let t = 0; t < 180; t += 10) windows.add(win(t));
    assert.ok(windows.size >= 15, `${place} ${season}: nur ${windows.size} verschiedene Zehn-Sekunden-Fenster`);
    const centers = [0, 60, 120, 180].map((t) => { const xs = a.out.filter((n) => n.t >= t && n.t < t + 60).map((n) => n.midi); return xs.reduce((s, x) => s + x, 0) / xs.length; });
    assert.ok(Math.max(...centers) - Math.min(...centers) > 0.5, `${place} ${season}: Tonraum steht still`);
    assert.ok(new Set(a.chords).size >= 3, `${place} ${season}: zu wenig Harmonien`);
  }
  assert.notDeepEqual(piece(sceneAt('altwald'), 30).out, piece(sceneAt('altwald', 'winter'), 30).out, 'andere Jahreszeit, andere Tonfolge');
});

test('Färbung: Jahreszeit tönt die Ortsstücke, Wetter und Nacht wie am Hof, Höhle und Abspann bleiben, über den Wolken kein Wetter', () => {
  const summer = M.styleOf(sceneAt('altwald', 'summer')), winter = M.styleOf(sceneAt('altwald', 'winter'));
  assert.ok(summer.bpm > M.PLACE_STYLES.altwald.bpm && winter.bpm < M.PLACE_STYLES.altwald.bpm);
  assert.ok(M.moodOf(sceneAt('altwald', 'summer')).filter > M.moodOf(sceneAt('altwald', 'winter')).filter);
  assert.equal(M.styleOf(sceneAt('altwald', 'summer')), summer, 'getönter Stil bleibt dasselbe Objekt');
  for (const p of ['lindhain', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'fest']) {
    const day = M.moodOf(sceneAt(p)), night = M.moodOf(sceneAt(p, 'spring', { night: true })), rain = M.moodOf(sceneAt(p, 'spring', { weather: 'rain' }));
    assert.ok(night.gain < day.gain && night.density < day.density && night.filter < day.filter && !night.bass, p);
    assert.ok(rain.gain < day.gain && rain.density < day.density, p);
  }
  for (const p of ['hoehle', 'abspann']) {
    const base = M.moodOf(sceneAt(p));
    for (const extra of [{ night: true }, { weather: 'storm' }]) assert.deepEqual(M.moodOf(sceneAt(p, 'winter', extra)), base, `${p} ${JSON.stringify(extra)}`);
    assert.equal(M.styleOf(sceneAt(p, 'summer')).bpm, M.PLACE_STYLES[p].bpm);
  }
  const sky = M.moodOf(sceneAt('himmelsinseln'));
  assert.deepEqual(M.moodOf(sceneAt('himmelsinseln', 'spring', { weather: 'storm' })), sky, 'über den Wolken');
  assert.ok(M.moodOf(sceneAt('himmelsinseln', 'spring', { night: true })).gain < sky.gain);
  assert.equal(M.moodOf(sceneAt('himmelsinseln')).bass, false, 'Himmelsinseln ohne Bass');
});

test('renderNote: neue Klangfarben hörbar, ohne Übersteuern, weicher Einsatz, Flächen so lang wie verlangt', () => {
  for (const timbre of M.TIMBRES) {
    for (const midi of [40, 62, 76, 88]) {
      const a = M.renderNote(timbre, midi, SR, 3);
      assert.ok(a.every(Number.isFinite) && peak(a) > 0.5 && peak(a) <= 0.9 + 1e-6, `${timbre} ${midi}`);
      assert.ok(Math.abs(a[0]) < 1e-3 && Math.abs(a[a.length - 1]) < 1e-3, `${timbre} ${midi}: Rand`);
    }
  }
  for (const pad of ['drone', 'choir', 'strings']) assert.equal(M.renderNote(pad, 50, SR, 5).length, Math.round(6.2 * SR), pad);
  assert.deepEqual(M.renderNote('drop', 70, SR), M.renderNote('drop', 70, SR), 'bestimmt');
});

/** Alle Quellen, deren Ton über bus läuft (Melodie, Fläche, Bass und Schlagwerk hängen am Bus des Stücks). */
const busOf = (x) => x.connected[0]?.connected?.[0];
const endOf = (x) => ((x.stopped ?? Infinity) < x.started + x.buffer.duration ? x.stopped : x.started + x.buffer.duration);

test('Musik im Ersatzkontext: Ortswechsel blendet über zwei Sekunden, Stimmenzahl bleibt in der Grenze, auch beim Fest', () => {
  const ctx = fakeAudioContext();
  const m = M.createMusic({ context: ctx, timers: false });
  m.setScene(sceneAt('hof'));
  m.resume();
  const run = (from, to) => {
    for (let t = from; t < to; t += 0.1) {
      ctx.currentTime = t;
      m.pump();
      const live = ctx.sources.filter((x) => x.started <= t && endOf(x) > t).length;
      assert.ok(live <= M.MAX_VOICES, `${t.toFixed(1)} s: ${live} Stimmen`);
      assert.ok(m.stats().voices <= M.MAX_VOICES);
    }
  };
  run(0, 12);
  let prev = busOf(ctx.sources[0]);
  for (const [i, place] of ['lindhain', 'fest', 'hoehle', 'himmelsinseln', 'abspann'].entries()) {
    const t0 = ctx.currentTime;
    m.setScene(sceneAt(place));
    const st = m.stats();
    assert.equal(st.piece.place, place);
    assert.equal(st.piece.lead, M.PLACE_STYLES[place].lead);
    assert.equal(st.fading, 1, `${place}: altes Stück blendet aus`);
    const level = M.LEVEL * M.moodOf(sceneAt(i === 0 ? 'hof' : ['lindhain', 'fest', 'hoehle', 'himmelsinseln'][i - 1])).gain;
    assert.ok(Math.abs(valueAt(prev.gain, t0 + 1) - level / 2) < 1e-6, `${place}: alt nach 1 s halb`);
    assert.ok(valueAt(prev.gain, t0 + M.FADE) < 1e-9, `${place}: alt nach 2 s still`);
    assert.ok(ctx.sources.filter((x) => busOf(x) === prev).every((x) => endOf(x) <= t0 + M.FADE + 1e-9), `${place}: kein alter Ton nach der Blende`);
    const fresh = ctx.sources.filter((x) => busOf(x) !== prev && x.started >= t0 - 1e-9);
    assert.ok(fresh.length > 0, `${place}: neues Stück beginnt sofort`);
    const bus = busOf(fresh[0]);
    const target = M.LEVEL * M.moodOf(sceneAt(place)).gain;
    assert.ok(valueAt(bus.gain, t0) < 1e-9 && Math.abs(valueAt(bus.gain, t0 + M.FADE) - target) < 1e-9, `${place}: blendet ein`);
    run(t0, t0 + 14);
    assert.equal(m.stats().fading, 0);
    prev = bus;
  }
  // Schlagwerk nur beim Fest
  const perc = ctx.sources.filter((x) => x.buffer.duration === 0.5 || Math.abs(x.buffer.duration - 0.16) < 1e-9);
  assert.ok(perc.length > 10, `Fest mit Trommel und Schellen (${perc.length})`);
  m.dispose();
});

test('W2 und G10: Phasen des Wächters und seine Verneigung klingen, Ruhe und Warten nicht', () => {
  const sys = (encounter, more = [], step = 'waechter', done = ['a']) => S.soundOfDelta({ cause: 'sys.guardian', blocks: [], records: [{ collection: 'story', id: 'altwald', value: { step, done, ...(encounter ? { encounter } : {}) } }, ...more] });
  assert.deepEqual(['wartet', 'ruhe', 'warn', 'offen'].map((phase) => sys({ hits: 0, phase })), [null, null, 'guardian.warn', 'guardian.slam']);
  assert.equal(sys({ hits: 0, phase: 'offen' }, [{ collection: 'fight', id: 'a', value: { mut: 0, down: { tick: 1 } } }]), 'combat.fall');
  assert.deepEqual([sys({ hits: 0, calm: { n: 2 } }), sys({ hits: 0, calm: { n: 6, at: 9 } })], [null, 'story.agree']);
  assert.equal(sys(null, [], 'gabe', ['waechter']), 'story.step');
  for (const name of ['guardian.warn', 'guardian.slam', 'guardian.open']) { const a = S.renderSound(name, SR); assert.ok(peak(a) > 0.2 && a.length / SR < 1.4, name); }
});
