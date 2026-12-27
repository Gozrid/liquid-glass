// 1N · Dauerhafte Wiederaufnahme — reine Prüfungen:  node --test plan/glimmertal/tests/unit/1n.test.mjs
// Abgleich über den Verlauf mit dem Speicherersatz (fixtures/memory-store.mjs, technik.md 9.2) und dem steuerbaren
// Testtransport: gleiche Köpfe, Gast ohne Welt, Gast oder Gastgeberin liegt zurück (Deltas in beide Richtungen), fehlendes
// Journal, Abstammung nur über hashAt, auseinandergelaufene Stände mit gleicher, verschiedener und gleichzeitiger Wahl,
// unterbrochene Teilübertragung eines großen Stands, falscher Kopf nach Deltas, gemeinsames Sichern (Erfolg, Frist, anderer
// Kopf, Fehler, besetzt, Bitte des Gastgeräts), Herzschlag mit gesteuerter Zeit, mit und ohne onQuiet, flüchtiger Speicher wie in Phase 0.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { checkpointFor } from '../fixtures/index.mjs';
import { createTransportPair } from '../fixtures/transport.mjs';
import { createMemoryProfile, createMemoryLibrary } from '../fixtures/memory-store.mjs';
import { sampleDeltas } from '../fixtures/store-contract.mjs';

const protocol = await import(mod('glimmer/net/protocol.js'));
const { createSync, hasHistory, utf8Length } = await import(mod('glimmer/net/sync.js'));
const { applyDeltas, hashState, headOf, createVolatileStore } = await import(mod('glimmer/state.js'));
const versions = await import(mod('glimmer/versions.js'));

// ---------- Hilfen ----------
let serial = 0;
/** Prüfwelt mit eigener Welt-ID; big: Füllsatz mit Umlauten und Emoji, bis der Stand mindestens `big` Bytes hat. */
function world({ big = 0 } = {}) {
  const cp = checkpointFor();
  cp.worldId = `w-1n-${++serial}`;
  cp.records.world = { info: { name: 'Unser Hof' } };
  if (big) {
    cp.records.probe = {};
    for (let i = 0; utf8Length(JSON.stringify(cp)) < big; i++) cp.records.probe[`p${i}`] = { text: `Glimmerstein Nr. ${i} – Grüße aus dem Tal ✨🌾 `.repeat(20) };
  }
  return cp;
}
const library = (profile = createMemoryProfile()) => createMemoryLibrary({ profile, applyDeltas, hashState });
/** Ein Profil mit der Welt `cp`, deren Journal `deltas` enthält; die Bibliothek wird neu geöffnet (Kopf an der letzten Revision). */
async function profileWith(cp, deltas = [], actorId = 'a') {
  const profile = createMemoryProfile();
  const first = library(profile);
  const s = await first.create(cp, { actorId });
  for (const d of deltas) s.append(d);
  await s.flush();
  first.close();
  return { profile, lib: library(profile) };
}
/** Ein abweichendes Delta (anderer Inhalt an derselben Revision). */
const otherDelta = (cp, rev, actorId = 'b') => ({ worldId: cp.worldId, prevRev: rev - 1, rev, cause: { actorId, actionId: 900 + rev }, blocks: [{ pos: [3, 21, -3], blockId: 'block.stone' }], records: [{ collection: 'note', id: 'abzweig', value: { text: `Abzweig ${rev}` } }] });
/** Zählt Aufrufe einzelner Speichermethoden. */
function spy(store, names) {
  const calls = Object.fromEntries(names.map((n) => [n, []]));
  for (const n of names) {
    const fn = store[n].bind(store);
    store[n] = (...args) => { calls[n].push(args); return fn(...args); };
  }
  store.calls = calls;
  return store;
}

const tick = () => new Promise((r) => setTimeout(r, 0));
async function until(fn, ms = 4000) {
  const end = Date.now() + ms;
  while (!fn()) { if (Date.now() > end) throw new Error(`Zeitüberschreitung: ${fn}`); await tick(); }
}
/** Steuerbare Zeit: set/clear wie setTimeout, advance(ms) lässt fällige Zeitgeber in Reihenfolge laufen, jump(ms) springt. */
function fakeClock() {
  let now = 0;
  let id = 0;
  const timers = new Map();
  const clock = {
    now: () => now,
    set(fn, ms) { const k = ++id; timers.set(k, { at: now + ms, fn }); return k; },
    clear(k) { timers.delete(k); },
    pending: () => timers.size,
    async run(target) {
      for (;;) {
        let next = null;
        for (const [k, t] of timers) if (t.at <= target && (!next || t.at < next[1].at)) next = [k, t];
        if (!next) break;
        timers.delete(next[0]);
        now = Math.max(now, next[1].at);
        next[1].fn();
        await tick();
      }
      now = target;
    },
    advance: (ms) => clock.run(now + ms),
    /** Eigener Aussetzer: die Uhr springt, erst danach laufen die überfälligen Zeitgeber (alle zur neuen Zeit). */
    async jump(ms) {
      now += ms;
      for (const t of timers.values()) if (t.at < now) t.at = now;
      await clock.run(now);
    },
  };
  return clock;
}
/** Beide Uhren gemeinsam in Schritten vorstellen; die Zustellung läuft dazwischen. */
async function advanceBoth(clocks, ms, step = 500) {
  for (let t = 0; t < ms; t += step) { for (const c of clocks) await c.advance(Math.min(step, ms - t)); await tick(); }
}

/**
 * Zwei Sitzungsenden über den Testtransport. Die „Sitzung“ beginnt den Abgleich bei 'open' und reicht Zustände weiter.
 * opts je Seite: { store, versions, clock, choice: true (onChoice vorhanden), saveAt(head) → Promise<Head>, saveAsk, describe }
 */
function harness({ host, guest, auto = true, sync = {} }) {
  const pair = createTransportPair({ auto });
  const ev = { host: [], guest: [] };
  const side = (name, role, o) => {
    const s = { store: o.store };
    s.end = pair.end(name, {
      onMessage: (ch, m) => { if (!s.sync.receive(ch, m)) ev[role].push(['game', ch, m]); },
      onState: (st) => { s.sync.connection(st); if (st === 'open') s.sync.begin(role); },
    });
    s.sync = createSync({
      peer: s.end, store: o.store, versions: o.versions, clock: o.clock, ...sync,
      onReady: (r) => ev[role].push(['ready', r]),
      onPause: (p) => ev[role].push(['pause', p]),
      onQuiet: o.quiet ? (q) => ev[role].push(['quiet', q]) : null,
      onChoice: o.choice === false ? null : (c) => ev[role].push(['choice', c]),
      onSaveAt: o.saveAt || null,
      onSaved: (x) => ev[role].push(['saved', x]),
      onSaveAsk: o.saveAsk || null,
      describe: o.describe || null,
    });
    return s;
  };
  const h = side('a', 'host', host);
  const g = side('b', 'guest', guest);
  const of = (role, kind) => ev[role].filter((e) => e[0] === kind).map((e) => e[1]);
  const sent = (type, from) => pair.log.filter((e) => e.message.type === type && (!from || e.from === from));
  const order = () => pair.log.filter((e) => e.channel === 'reliable').map((e) => `${e.from}:${e.message.type}`).filter((x, i, all) => x !== all[i - 1]);
  const bothReady = () => until(() => of('host', 'ready').length && of('guest', 'ready').length);
  return { pair, host: h, guest: g, ev, of, sent, order, bothReady };
}

// ---------- Protokoll ----------
test('Protokoll: neue Arten choose, saveAsk, ping und pong samt Kanal und Feldprüfung', () => {
  const H = { worldId: 'w', rev: 3, hash: 'ab' };
  const ok = (m, ch) => assert.ok(protocol.check(m, ch).ok, JSON.stringify(m));
  const bad = (m, field) => assert.deepEqual(protocol.check(m), { ok: false, error: 'bad_field', field }, JSON.stringify(m));
  assert.equal(protocol.channelOf('choose'), 'reliable');
  assert.equal(protocol.channelOf('saveAsk'), 'reliable');
  assert.equal(protocol.channelOf('ping'), 'fast');
  assert.equal(protocol.channelOf('pong'), 'fast');
  for (const t of ['choose', 'saveAt', 'saved', 'saveAsk', 'ping', 'pong', 'history', 'request']) assert.ok(protocol.SYNC_TYPES.includes(t), t);
  ok({ type: 'choose', pick: 'host', n: 1, seen: 0 }, 'reliable');
  ok({ type: 'saveAsk' }, 'reliable');
  ok({ type: 'ping', t: 12.5 }, 'fast');
  assert.equal(protocol.check({ type: 'ping', t: 1 }, 'reliable').error, 'wrong_channel');
  bad({ type: 'choose', pick: 'beide', n: 1, seen: 0 }, 'pick');
  bad({ type: 'choose', pick: 'guest', n: 0, seen: 0 }, 'n');
  bad({ type: 'pong', t: 'jetzt' }, 't');
  ok({ type: 'history', head: H, ancestors: [{ rev: 3, hash: 'ab' }], actorId: null });
  bad({ type: 'history', head: H, ancestors: [{ rev: -1, hash: 'ab' }] }, 'ancestors');
  bad({ type: 'history', head: H, ancestors: Array.from({ length: protocol.MAX_ANCESTORS + 1 }, (_, i) => ({ rev: i, hash: 'x' })) }, 'ancestors');
  for (const info of [{ savedAt: 1.5, day: 12, chapter: 'daemmermoor' }, { savedAt: null, day: null, chapter: null }, {}]) ok({ type: 'history', head: H, ancestors: [], info });
  for (const info of [null, 'heute', { savedAt: 'heute' }, { day: 0 }, { day: 1.5 }, { chapter: 3 }]) bad({ type: 'history', head: H, ancestors: [], info }, 'info');
  ok({ type: 'syncBegin', id: 'x', head: H, bytes: 9, parts: 1 });
  ok({ type: 'syncBegin', id: 'x', head: H, bytes: 9, parts: 1, mode: 'delta', from: 1 });
  bad({ type: 'syncBegin', id: 'x', head: H, bytes: 9, parts: 1, mode: 'teil' }, 'mode');
  bad({ type: 'syncBegin', id: 'x', head: H, bytes: 9, parts: 1, mode: 'full', ancestors: 'alle' }, 'ancestors');
  ok({ type: 'saved', head: H, error: 'write' });
  bad({ type: 'saved', head: H, error: '' }, 'error');
  bad({ type: 'hello', protocol: 1, format: 1, generator: 1, actorId: null, head: null, history: 'ja' }, 'history');
  assert.equal(protocol.hello({ head: H, history: true }).history, true);
  assert.equal('history' in protocol.hello({ head: H }), false, 'ohne Verlauf bleibt hello wie in Phase 0');
});

test('Speicher: hasHistory erkennt den Speicher aus 9.2 und den flüchtigen Speicher', async () => {
  assert.equal(hasHistory(library().guest()), true);
  assert.equal(hasHistory(createVolatileStore()), false);
});

// ---------- Abgleich über den Verlauf ----------
test('Verlauf: gleiche Köpfe – history in beide Richtungen, keine Übertragung, how same', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 6);
  const A = await profileWith(cp, deltas, 'b');
  const B = await profileWith(cp, deltas, 'a');
  const h = harness({ host: { store: await A.lib.open(cp.worldId) }, guest: { store: B.lib.guest() } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(h.order(), ['a:hello', 'b:hello', 'a:history', 'b:history', 'b:ready', 'a:ready']);
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  assert.deepEqual([hr.how, hr.received, hr.actorId, gr.how, gr.received, gr.actorId], ['same', false, 'b', 'same', false, 'a']);
  assert.equal(hr.head.rev, 6);
  assert.equal(h.sent('hello')[0].message.history, true);
  assert.equal(h.sent('syncBegin').length + h.sent('request').length, 0);
});

test('Verlauf: Gast ohne Welt – store.use findet nichts, vollständiger Stand samt Vorgängern, Gast erhält die andere Figur', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 5);
  const A = await profileWith(cp, deltas);
  const gLib = library();
  const guest = spy(gLib.guest(), ['use', 'importState']);
  const host = await A.lib.open(cp.worldId);
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(guest.calls.use, [[cp.worldId]]);
  assert.deepEqual(h.sent('request', 'b').map((e) => e.message), [{ type: 'request', from: null, to: 5, mode: 'full' }]);
  const begin = h.sent('syncBegin')[0].message;
  assert.equal(begin.mode, 'full');
  assert.deepEqual(begin.ancestors, await host.ancestors());
  assert.deepEqual(guest.head(), host.head());
  assert.deepEqual(await guest.ancestors(), await host.ancestors(), 'die Vorgänger der Gastgeberin gehören jetzt zum Verlauf des Gasts');
  assert.equal(guest.calls.importState.length, 1);
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  assert.deepEqual([hr.role, hr.how, hr.received, hr.actorId], ['host', 'full', false, 'a']);
  assert.deepEqual([gr.role, gr.how, gr.received, gr.actorId], ['guest', 'full', true, 'b']);
  assert.equal((await gLib.list())[0].name, 'Unser Hof', 'die Welt steht in der Bibliothek des Gastprofils');
});

test('Verlauf: Gast liegt zurück – er erhält nur die fehlenden Deltas', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 12);
  const A = await profileWith(cp, deltas, 'a');
  const B = await profileWith(cp, deltas.slice(0, 5), 'b');
  const host = spy(await A.lib.open(cp.worldId), ['deltas', 'exportState']);
  const guest = spy(B.lib.guest(), ['importDeltas', 'importState']);
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(h.order(), ['a:hello', 'b:hello', 'a:history', 'b:history', 'b:request', 'a:syncBegin', 'a:syncPart', 'a:syncEnd', 'b:ready', 'a:ready']);
  assert.deepEqual(h.sent('request', 'b')[0].message, { type: 'request', from: 5, to: 12, mode: 'delta' });
  const begin = h.sent('syncBegin')[0].message;
  assert.deepEqual([begin.mode, begin.from, begin.head], ['delta', 5, host.head()]);
  assert.deepEqual(host.calls.deltas, [[5, 12]]);
  assert.equal(guest.calls.importState.length, 0, 'kein vollständiger Stand');
  assert.equal(JSON.stringify(guest.calls.importDeltas[0][0]), JSON.stringify(deltas.slice(5)), 'genau die Revisionen 6 bis 12');
  assert.deepEqual(guest.head(), host.head());
  assert.deepEqual(await guest.exportState(), applyDeltas(cp, deltas));
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  assert.deepEqual([hr.how, hr.received, gr.how, gr.received, gr.actorId], ['delta', false, 'delta', true, 'b']);
});

test('Verlauf: Gastgeberin liegt zurück – sie erhält den neueren Stand und bleibt Gastgeberin', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 14);
  const A = await profileWith(cp, deltas.slice(0, 4), 'a');      // älteres Profil eröffnet
  const B = await profileWith(cp, deltas, 'b');
  const host = await A.lib.open(cp.worldId);
  const guest = B.lib.guest();
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(h.order(), ['a:hello', 'b:hello', 'a:history', 'b:history', 'a:request', 'b:syncBegin', 'b:syncPart', 'b:syncEnd', 'a:ready', 'b:ready']);
  assert.deepEqual(h.sent('request', 'a')[0].message, { type: 'request', from: 4, to: 14, mode: 'delta' });
  assert.equal(h.sent('syncBegin', 'b')[0].message.mode, 'delta');
  assert.equal(host.head().rev, 14);
  assert.deepEqual(host.head(), guest.head());
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  assert.deepEqual([hr.role, hr.how, hr.received, hr.actorId], ['host', 'delta', true, 'a'], 'Gastgeberin übernimmt und bleibt Gastgeberin');
  assert.deepEqual([gr.role, gr.how, gr.received, gr.actorId], ['guest', 'delta', false, 'b']);
  assert.equal((await A.lib.list())[0].head.rev, 14, 'der neuere Stand steht im Profil der Gastgeberin');
});

test('Verlauf: Journal fehlt – vollständiger Stand samt Vorgängern, auch wenn Deltas erbeten wurden', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 12);
  const A = await profileWith(cp, [], 'a');
  const host = await A.lib.open(cp.worldId);
  await host.put(applyDeltas(cp, deltas));                          // Schnappschuss hinter dem Journal: das Journal ist leer
  assert.equal(await host.deltas(0, 12), null);
  const B = await profileWith(cp, [], 'b');
  const guest = spy(B.lib.guest(), ['importState', 'importDeltas']);
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.equal(h.sent('request', 'b')[0].message.mode, 'delta');
  const begin = h.sent('syncBegin')[0].message;
  assert.equal(begin.mode, 'full');
  assert.deepEqual(begin.ancestors, [{ rev: 12, hash: host.head().hash }, { rev: 0, hash: await hashState(cp) }]);
  assert.equal(guest.calls.importDeltas.length, 0);
  assert.deepEqual(guest.calls.importState[0][1], { ancestors: begin.ancestors });
  assert.deepEqual(guest.head(), host.head());
  assert.ok((await guest.ancestors()).some((a) => a.rev === 0), 'der gemeinsame Ursprung bleibt als Vorgänger belegt');
  assert.equal(h.of('guest', 'ready')[0].how, 'full');
});

test('Verlauf: Abstammung nur über hashAt belegbar (Schnappschüsse an verschiedenen Revisionen)', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 12);
  const A = await profileWith(cp, deltas, 'a');                    // Schnappschüsse an 0 und 12, Journal 1…12
  const B = library();
  await B.create(applyDeltas(cp, deltas.slice(0, 7)), { actorId: 'b' });   // Schnappschuss nur an 7
  const host = spy(await A.lib.open(cp.worldId), ['hashAt']);
  const guest = spy(B.guest(), ['hashAt']);
  const hostAnc = await host.ancestors();
  assert.ok(!hostAnc.some((a) => a.rev === 7), 'Revision 7 steht nicht in den Vorgängern der Gastgeberin');
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(host.calls.hashAt, [[7]], 'die Gastgeberin führt den Nachweis über hashAt');
  assert.equal(guest.calls.hashAt.length, 0, 'der Gast hat die niedrigere Revision und braucht keinen Nachweis');
  assert.equal(h.sent('syncBegin')[0].message.mode, 'delta');
  assert.deepEqual(guest.head(), host.head());
  assert.equal(h.of('host', 'pause').length + h.of('guest', 'pause').length, 0);
});

test('Verlauf: höheres rev ohne Beleg beweist nichts – andere Welt-ID desselben Profils wird nicht verwechselt', async () => {
  const cp = world();
  const A = await profileWith(cp, sampleDeltas(cp, 3), 'a');
  const other = world();
  const B = await profileWith(other, sampleDeltas(other, 9), 'b');  // Gastprofil kennt nur eine andere Welt
  const guest = B.lib.guest();
  const h = harness({ host: { store: await A.lib.open(cp.worldId) }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.equal(guest.head().worldId, cp.worldId);
  assert.equal((await B.lib.list()).length, 2, 'die andere Welt bleibt im Gastprofil');
});

// ---------- Auseinandergelaufene Stände ----------
async function divergedPair({ hostChoice = true, guestChoice = true, auto = true, describe = {} } = {}) {
  const cp = world();
  const common = sampleDeltas(cp, 3);
  const A = await profileWith(cp, [...common, ...sampleDeltas(cp, 3, 3)], 'a');       // Gastgeberin: Revision 6
  const B = await profileWith(cp, [...common, otherDelta(cp, 4)], 'b');               // Gast: anderer Zweig an Revision 4
  const host = spy(await A.lib.open(cp.worldId), ['fork']);
  const guest = spy(B.lib.guest(), ['fork']);
  const h = harness({ host: { store: host, choice: hostChoice, describe: describe.host }, guest: { store: guest, choice: guestChoice, describe: describe.guest }, auto });
  return { cp, A, B, host, guest, h, hostHead: host.head() };
}
const lastChoice = (h, role) => h.of(role, 'choice').at(-1);

test('Auseinandergelaufen: Beide sehen dieselben Angaben zu beiden Ständen, ein Gerät ohne Angaben stört nicht', async () => {
  const infoOf = { host: { savedAt: 1766430840000, day: 12, chapter: 'daemmermoor' }, guest: { savedAt: null, day: 3, chapter: null } };
  const seen = async (describe) => {
    const { h } = await divergedPair({ describe });
    h.pair.connect();
    await until(() => h.of('host', 'choice').length && h.of('guest', 'choice').length);
    const [a, b] = [lastChoice(h, 'host'), lastChoice(h, 'guest')];
    assert.deepEqual([a.mineInfo, a.theirsInfo], [b.theirsInfo, b.mineInfo], 'beide Geräte sehen dasselbe');
    return { a, h };
  };
  const both = await seen({ host: () => infoOf.host, guest: () => infoOf.guest });
  assert.deepEqual([both.a.mineInfo, both.a.theirsInfo], [infoOf.host, infoOf.guest]);
  const old = await seen({ host: () => infoOf.host });                                    // die andere Seite spielt noch mit 1.0.1
  assert.deepEqual([old.a.mineInfo, old.a.theirsInfo], [infoOf.host, null]);
  assert.equal('info' in old.h.sent('history', 'b')[0].message, false);
  const broken = await seen({ host: () => { throw new Error('Absicht'); }, guest: () => infoOf.guest });
  assert.deepEqual([broken.a.mineInfo, broken.a.theirsInfo], [null, infoOf.guest], 'eine misslungene Beschreibung hält den Abgleich nicht auf');
});

test('Auseinandergelaufen: beide erhalten onChoice, gleiche Wahl – das unterlegene Gastgerät bewahrt seinen Stand als Kopie', async () => {
  const d = await divergedPair();
  const { h } = d;
  const before = await d.B.lib.open(d.cp.worldId);
  const guestHead = before.head();
  const guestState = await before.exportState();
  h.pair.connect();
  await until(() => h.of('host', 'choice').length && h.of('guest', 'choice').length);
  assert.deepEqual(h.sent('request').map((e) => e.from).sort(), ['a', 'b'], 'beide melden, dass sie nicht vorn liegen');
  assert.deepEqual(lastChoice(h, 'host'), { role: 'host', mine: d.hostHead, theirs: guestHead, mineInfo: null, theirsInfo: null, picked: { mine: null, theirs: null }, agreed: false });
  assert.deepEqual(lastChoice(h, 'guest'), { role: 'guest', mine: guestHead, theirs: d.hostHead, mineInfo: null, theirsInfo: null, picked: { mine: null, theirs: null }, agreed: false });
  assert.equal(h.host.sync.status.phase, 'choice');
  assert.equal(h.host.sync.choose('host'), true);
  await until(() => lastChoice(h, 'guest').picked.theirs === 'host');
  assert.equal(h.of('host', 'ready').length, 0, 'eine Wahl allein überträgt nichts');
  assert.equal(h.guest.sync.choose('host'), true);
  await h.bothReady();
  assert.equal(lastChoice(h, 'host').agreed, true);
  assert.equal(lastChoice(h, 'guest').agreed, true);
  assert.equal(d.host.calls.fork.length, 0);
  assert.equal(d.guest.calls.fork.length, 1, 'nur das unterlegene Gerät bewahrt seinen Stand');
  assert.deepEqual(d.guest.head(), d.hostHead);
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  assert.deepEqual([hr.how, hr.received, gr.how, gr.received], ['chosen', false, 'chosen', true]);
  const list = await d.B.lib.list();
  const copy = list.find((w) => w.worldId !== d.cp.worldId);
  assert.equal(list.length, 2, 'beide Stände stehen in der Bibliothek des Gastprofils');
  assert.ok(copy && copy.head.rev === 4 && /Kopie/.test(copy.name) && copy.actorId === 'b', JSON.stringify(copy));
  const kept = await (await d.B.lib.open(copy.worldId)).exportState();
  assert.deepEqual([kept.blockEdits, kept.records.note], [guestState.blockEdits, guestState.records.note], 'die Kopie enthält den bisherigen Zweig des Gasts');
  assert.equal((await d.A.lib.list()).length, 1, 'die Gastgeberin behält nur ihre Welt');
  const fork = h.pair.log.findIndex((e) => e.from === 'b' && e.message.type === 'request' && e.message.mode === 'full');
  assert.ok(fork > 0, 'nach der Kopie fordert das Gastgerät den gewählten Stand vollständig an');
  assert.equal(h.sent('syncBegin', 'a')[0].message.mode, 'full');
});

test('Auseinandergelaufen: verschiedene Wahl bleibt sichtbar, dann Einigung auf den Gaststand – die Gastgeberin übernimmt', async () => {
  const d = await divergedPair();
  const { h } = d;
  h.pair.connect();
  await until(() => h.of('host', 'choice').length && h.of('guest', 'choice').length);
  h.host.sync.choose('host');
  h.guest.sync.choose('guest');
  await until(() => lastChoice(h, 'host').picked.theirs === 'guest' && lastChoice(h, 'guest').picked.theirs === 'host');
  await tick(); await tick();
  assert.deepEqual(lastChoice(h, 'host').picked, { mine: 'host', theirs: 'guest' });
  assert.deepEqual(lastChoice(h, 'guest').picked, { mine: 'guest', theirs: 'host' });
  assert.equal(h.of('host', 'ready').length + h.of('guest', 'ready').length + d.host.calls.fork.length + d.guest.calls.fork.length, 0, 'keine Übertragung, keine Kopie');
  assert.equal(h.host.sync.choose('guest'), true);
  await h.bothReady();
  assert.equal(d.host.calls.fork.length, 1);
  assert.equal(d.guest.calls.fork.length, 0);
  assert.equal(d.host.head().rev, 4, 'die Gastgeberin spielt mit dem Stand des Gasts weiter');
  assert.deepEqual(d.host.head(), d.guest.head());
  const [hr] = h.of('host', 'ready');
  assert.deepEqual([hr.role, hr.how, hr.received], ['host', 'chosen', true]);
  assert.equal((await d.A.lib.list()).length, 2, 'die Kopie der Gastgeberin bleibt in ihrer Bibliothek');
});

test('Auseinandergelaufen: gleichzeitige Wahlen – gekreuzte Umentscheidung einigt sich nicht, gleichzeitige gleiche Wahl schon', async () => {
  const d = await divergedPair({ auto: false });
  const { h } = d;
  h.pair.connect();
  const settle = async () => { for (let i = 0; i < 200; i++) { h.pair.pump(); await tick(); } };
  await settle();
  assert.ok(h.of('host', 'choice').length && h.of('guest', 'choice').length);
  h.host.sync.choose('host');
  h.guest.sync.choose('guest');
  await settle();
  h.host.sync.choose('guest');                                         // beide entscheiden sich gleichzeitig um …
  h.guest.sync.choose('host');
  await settle();
  assert.equal(lastChoice(h, 'host').agreed || lastChoice(h, 'guest').agreed, false, '… und sind sich wieder nicht einig');
  assert.equal(d.host.calls.fork.length + d.guest.calls.fork.length, 0);
  assert.equal(h.guest.sync.choose('host'), false, 'der Gast steht schon auf host');
  h.host.sync.choose('host');                                          // die Gastgeberin schließt sich an: Einigung über die Antworten
  await settle();
  assert.equal(lastChoice(h, 'host').agreed, true);
  assert.equal(lastChoice(h, 'guest').agreed, true);
  assert.ok(h.of('host', 'ready').length && h.of('guest', 'ready').length);
  assert.deepEqual(d.guest.head(), d.hostHead);
  assert.equal(h.host.sync.choose('guest'), false, 'nach der Einigung ist die Wahl gesperrt');

  // gleichzeitig dieselbe Wahl, bevor eine Seite die andere gesehen hat
  const e = await divergedPair({ auto: false });
  e.h.pair.connect();
  for (let i = 0; i < 200; i++) { e.h.pair.pump(); await tick(); }
  e.h.host.sync.choose('guest');
  e.h.guest.sync.choose('guest');
  for (let i = 0; i < 300; i++) { e.h.pair.pump(); await tick(); }
  assert.ok(e.h.of('host', 'ready').length && e.h.of('guest', 'ready').length);
  assert.equal(e.host.calls.fork.length, 1);
  assert.deepEqual(e.host.head(), e.guest.head());
});

test('Auseinandergelaufen: ohne onChoice endet der Abgleich mit diverged auf beiden Seiten', async () => {
  const d = await divergedPair({ hostChoice: false, guestChoice: true });
  d.h.pair.connect();
  await until(() => d.h.of('host', 'pause').length && d.h.of('guest', 'pause').length);
  assert.deepEqual(d.h.of('host', 'pause'), [{ reason: 'diverged' }]);
  assert.equal(d.h.of('guest', 'pause')[0].reason, 'diverged');
  assert.equal(d.h.of('guest', 'pause')[0].remote, true);
  assert.equal(d.host.calls.fork.length + d.guest.calls.fork.length, 0);
});

// ---------- Übertragung ----------
test('Großer Stand (≥ 1 MiB): Teilübertragung unterbrochen, nichts installiert, nach dem Wiederverbinden neu', async () => {
  const cp = world({ big: 1024 * 1024 + 4096 });
  const A = await profileWith(cp, sampleDeltas(cp, 2), 'a');
  const gLib = library();
  const host = await A.lib.open(cp.worldId);
  const guest = spy(gLib.guest(), ['importState']);
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.cutAfter(40, (item) => item.message.type === 'syncPart');
  h.pair.connect();
  await until(() => h.of('host', 'pause').length && h.of('guest', 'pause').length);
  const first = h.sent('syncBegin')[0].message;
  assert.ok(first.bytes >= 1024 * 1024 && first.parts >= 86, `${first.bytes} Bytes in ${first.parts} Teilen`);
  assert.deepEqual(h.of('guest', 'pause'), [{ reason: 'closed' }]);
  assert.equal(guest.calls.importState.length, 0);
  assert.equal(guest.head(), null);
  assert.deepEqual(await gLib.list(), [], 'nichts Halbes in der Bibliothek');
  const cut = h.guest.sync.status.transfer;
  assert.ok(cut.dir === 'in' && cut.done > 0 && cut.done < first.parts && cut.ms === null, `abgebrochen nach ${cut.done} von ${cut.parts} Teilen`);
  await tick();
  h.pair.connect();
  await h.bothReady();
  const ids = h.sent('syncBegin').map((e) => e.message.id);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[1], first.id);
  assert.equal(h.sent('syncPart').filter((e) => e.message.id === ids[1]).length, first.parts, 'alle Teile neu gesendet');
  assert.equal(guest.calls.importState.length, 1);
  assert.deepEqual(guest.head(), host.head());
  const t = h.guest.sync.status.transfer;
  assert.deepEqual([t.dir, t.mode, t.parts, t.done], ['in', 'full', first.parts, first.parts]);
});

test('Deltas: Kopf passt danach nicht – einmal der vollständige Stand, danach mismatch', async () => {
  const cp = world();
  const deltas = sampleDeltas(cp, 9);
  const A = await profileWith(cp, deltas, 'a');
  const B = await profileWith(cp, deltas.slice(0, 2), 'b');
  const host = await A.lib.open(cp.worldId);
  const guest = spy(B.lib.guest(), ['importDeltas', 'importState']);
  const h = harness({ host: { store: host }, guest: { store: guest }, auto: false });
  h.pair.connect();
  let spoiled = false;
  for (let i = 0; i < 600 && !(h.of('host', 'ready').length && h.of('guest', 'ready').length); i++) {
    if (!spoiled) {
      const begin = h.pair.log.find((e) => e.message.type === 'syncBegin');
      const victim = begin && h.pair.pending().find((e) => e.message.type === 'syncPart' && e.message.id === begin.message.id);
      if (victim && /Eintrag/.test(victim.message.data)) { victim.message.data = victim.message.data.replace('Eintrag', 'Eintrog'); spoiled = true; }
    }
    h.pair.pump(1);
    await tick();
  }
  assert.ok(spoiled);
  assert.deepEqual(h.sent('request', 'b').map((e) => e.message.mode), ['delta', 'full']);
  assert.deepEqual(h.sent('syncBegin').map((e) => e.message.mode), ['delta', 'full']);
  assert.equal(guest.calls.importDeltas.length, 1);
  assert.equal(guest.calls.importState.length, 1);
  assert.deepEqual(guest.head(), host.head());
  assert.deepEqual([h.of('guest', 'ready')[0].how, h.of('guest', 'ready')[0].received], ['full', true]);

  // Ein Speicher, der nach den Deltas und nach dem vollständigen Stand einen falschen Kopf meldet
  const B2 = await profileWith(cp, deltas.slice(0, 2), 'b');
  const liar = B2.lib.guest();
  const realDeltas = liar.importDeltas.bind(liar);
  liar.importDeltas = async (list) => ({ ...(await realDeltas(list)), hash: 'falsch' });
  const realState = liar.importState.bind(liar);
  liar.importState = async (cp2, o) => ({ ...(await realState(cp2, o)), hash: 'auch-falsch' });
  const h2 = harness({ host: { store: await (await profileWith(cp, deltas, 'a')).lib.open(cp.worldId) }, guest: { store: liar } });
  h2.pair.connect();
  await until(() => h2.of('host', 'pause').length || h2.of('guest', 'pause').length);
  await tick();
  assert.deepEqual(h2.sent('request', 'b').map((e) => e.message.mode), ['delta', 'full']);
  const paused = [...h2.of('host', 'pause'), ...h2.of('guest', 'pause')].map((p) => p.reason);
  assert.ok(paused.includes('mismatch'), paused.join());
  assert.equal(h2.of('host', 'ready').length + h2.of('guest', 'ready').length, 0);
});

test('Gast: Ein Fehler des Speichers beim Binden der Welt beendet den Abgleich mit seinem Code (S4)', async () => {
  const cp = world();
  const A = await profileWith(cp, [], 'a');
  const guest = library().guest();
  guest.use = async () => { throw Object.assign(new Error('offen'), { code: 'open_elsewhere' }); };
  const h = harness({ host: { store: await A.lib.open(cp.worldId) }, guest: { store: guest } });
  h.pair.connect();
  await until(() => h.of('guest', 'pause').length);
  assert.deepEqual(h.of('guest', 'pause'), [{ reason: 'store', error: 'offen', code: 'open_elsewhere' }]);
});

// ---------- Gemeinsam sichern ----------
async function readyPair(o = {}) {
  const cp = world();
  const deltas = sampleDeltas(cp, 4);
  const A = await profileWith(cp, deltas, 'a');
  const B = await profileWith(cp, deltas, 'b');
  const host = await A.lib.open(cp.worldId);
  const guest = B.lib.guest();
  const h = harness({ host: { store: host, clock: o.hostClock, quiet: o.quiet, saveAsk: o.saveAsk && (() => o.saveAsk(h)) }, guest: { store: guest, clock: o.guestClock, quiet: o.quiet, saveAt: o.saveAt && ((head) => o.saveAt(head, guest)) } });
  h.pair.connect();
  await h.bothReady();
  return { cp, deltas, host, guest, h };
}

test('Gerät ohne dauerhaften Speicher (S3): hello trägt durable: false, die Gegenseite erfährt es mit onReady', async () => {
  const cp = world();
  const run = async (hostStore) => {
    const h = harness({ host: { store: hostStore }, guest: { store: (await profileWith(cp, [], 'b')).lib.guest() } });
    h.pair.connect();
    await h.bothReady();
    return { h, lasting: [h.of('host', 'ready')[0].lasting, h.of('guest', 'ready')[0].lasting], hello: h.sent('hello', 'a')[0].message };
  };
  const fleeting = createVolatileStore();
  await fleeting.put(cp);
  const a = await run(fleeting);
  assert.deepEqual([a.lasting, a.hello.durable, 'durable' in a.h.sent('hello', 'b')[0].message], [[true, false], false, false]);
  const b = await run(await (await profileWith(cp, [], 'a')).lib.open(cp.worldId));
  assert.deepEqual([b.lasting, 'durable' in b.hello], [[true, true], false], 'ohne das Feld (auch Fassung 1.0.1) gilt das Gerät als dauerhaft');
  assert.equal(protocol.check({ ...b.hello, durable: 'nein' }).field, 'durable');
});

test('Gemeinsam sichern: beide schreiben, save löst mit dem Kopf auf, der Gast meldet onSaved, danach bestätigen beide', async () => {
  const seen = [];
  const r = await readyPair({ saveAt: async (head, guest) => { seen.push(head); return guest.put(applyDeltas(await guest.exportState(), sampleDeltas(await guest.exportState(), 1))); } });
  const next = applyDeltas(await r.host.exportState(), sampleDeltas(await r.host.exportState(), 1));
  const head = await r.host.put(next);                                // die Gastgeberin schreibt zuerst
  const got = await r.h.host.sync.save(head);
  assert.deepEqual(got, head);
  assert.deepEqual(seen, [head], 'onSaveAt erhält den Kopf der Gastgeberin');
  await until(() => r.h.of('guest', 'saved').length);
  assert.deepEqual(r.h.of('guest', 'saved'), [{ head }]);
  assert.equal(r.h.of('host', 'saved').length, 0, 'auf dem Gerät mit save() meldet das Versprechen den Erfolg');
  assert.deepEqual(r.h.order().slice(-3), ['a:saveAt', 'a:saved', 'b:saved']);
  await r.host.confirm(got);                                         // so ruft es die Sitzung
  await r.guest.confirm(r.h.of('guest', 'saved')[0].head);
  assert.deepEqual(r.host.confirmed(), r.guest.confirmed());
  assert.equal(r.host.confirmed().rev, 5);
});

test('Gemeinsam sichern: Frist, abweichender Kopf, Schreibfehler, besetzt und ohne Verbindung', async () => {
  // Frist: das Gastgerät antwortet nie
  const clock = fakeClock();
  const slow = await readyPair({ hostClock: clock, saveAt: () => new Promise(() => {}) });
  const head = slow.host.head();
  const p = slow.h.host.sync.save(head);
  assert.equal(slow.h.host.sync.save(head), p, 'derselbe Kopf liefert dasselbe Versprechen');
  await assert.rejects(slow.h.host.sync.save({ ...head, rev: head.rev + 1 }), (e) => e.code === 'save_busy');
  const failed = p.catch((e) => e);
  await clock.advance(9999);
  assert.equal(await Promise.race([failed, tick().then(() => 'offen')]), 'offen', 'vor Ablauf der Frist offen');
  await clock.advance(1);
  assert.equal((await failed).code, 'save_timeout');

  // abweichender Kopf
  const odd = await readyPair({ saveAt: async (h2, guest) => guest.put(applyDeltas(await guest.exportState(), [otherDelta(await guest.exportState(), h2.rev)])) });
  const next = applyDeltas(await odd.host.exportState(), sampleDeltas(await odd.host.exportState(), 1));
  const err = await odd.h.host.sync.save(await odd.host.put(next)).catch((e) => e);
  assert.equal(err.code, 'save_mismatch');
  assert.equal(err.theirs.rev, 5);
  await tick();
  assert.equal(odd.h.of('guest', 'saved').length, 0, 'ohne gleiche Köpfe kein onSaved');

  // Schreibfehler auf dem Gastgerät
  const broken = await readyPair({ saveAt: async () => { const e = new Error('Platte voll'); e.code = 'write'; throw e; } });
  const err2 = await broken.h.host.sync.save(broken.host.head()).catch((e) => e);
  assert.deepEqual([err2.code, err2.remote], ['save_failed', 'write']);

  // Gastgerät ohne dauerhaften Speicher (S3): der Grund kommt an, bestätigt wird auf keiner Seite etwas
  const fleeting = await readyPair({ saveAt: async () => { throw Object.assign(new Error('kein Speicher'), { code: 'volatile' }); } });
  const err3 = await fleeting.h.host.sync.save(fleeting.host.head()).catch((e) => e);
  assert.deepEqual([err3.code, err3.remote], ['save_failed', 'volatile']);
  await tick();
  assert.equal(fleeting.h.of('guest', 'saved').length, 0, 'das Gastgerät meldet kein gemeinsames Sichern');
  assert.equal(createVolatileStore().durable, false, 'daran erkennt die Sitzung den flüchtigen Speicher');

  // nach Verbindungsverlust und vor ready
  const gone = await readyPair({ saveAt: () => new Promise(() => {}) });
  const pending = gone.h.host.sync.save(gone.host.head()).catch((e) => e);
  gone.h.pair.disconnect();
  assert.equal((await pending).code, 'save_closed');
  assert.equal((await gone.h.host.sync.save(gone.host.head()).catch((e) => e)).code, 'save_closed');
});

test('Gemeinsam sichern auf Bitte des Gastgeräts: saveAsk → onSaveAsk, danach der normale Ablauf mit beiden Quittungen', async () => {
  const asks = [];
  const r = await readyPair({
    saveAsk: async (h) => {
      asks.push(Date.now());
      const head = await h.host.store.put(await h.host.store.exportState());
      h.result = await h.host.sync.save(head);
    },
    saveAt: async (head, guest) => guest.put(await guest.exportState()),
  });
  assert.equal(r.h.host.sync.askSave(), false, 'auf der Gastgeberin passiert nichts');
  assert.equal(r.h.guest.sync.askSave(), true);
  await until(() => r.h.result && r.h.of('guest', 'saved').length);
  assert.equal(asks.length, 1);
  assert.deepEqual(r.h.result, r.host.head());
  assert.deepEqual(r.h.of('guest', 'saved'), [{ head: r.host.head() }]);
  assert.deepEqual(r.h.order().slice(-4), ['b:saveAsk', 'a:saveAt', 'a:saved', 'b:saved']);
  r.h.pair.disconnect();
  assert.equal(r.h.guest.sync.askSave(), false, 'ohne Verbindung false');
});

// ---------- Herzschlag ----------
test('Herzschlag: ping/pong über den schnellen Kanal, Stille der Gegenseite pausiert nach silence', async () => {
  const hc = fakeClock();
  const gc = fakeClock();
  const r = await readyPair({ hostClock: hc, guestClock: gc });
  await advanceBoth([hc, gc], 6000);
  const pings = r.h.sent('ping');
  assert.ok(pings.length >= 4 && pings.every((e) => e.channel === 'fast'), `${pings.length} ping`);
  assert.ok(r.h.sent('pong').length >= 4);
  assert.equal(r.h.of('host', 'game').length + r.h.of('guest', 'game').length, 0, 'receive verbraucht ping und pong');
  assert.equal(r.h.of('host', 'pause').length + r.h.of('guest', 'pause').length, 0);
  r.h.pair.hold();                                                    // ab jetzt kommt nichts mehr an
  await advanceBoth([hc, gc], 6500);
  assert.equal(r.h.of('host', 'pause').length, 0, 'vor Ablauf der Stille keine Pause');
  await advanceBoth([hc, gc], 1000);
  assert.deepEqual(r.h.of('host', 'pause'), [{ reason: 'closed', silent: true }]);
  assert.deepEqual(r.h.of('guest', 'pause'), [{ reason: 'closed', silent: true }]);
  assert.equal(hc.pending() + gc.pending(), 0, 'nach der Pause läuft kein Zeitgeber mehr');
});

test('Herzschlag: ein eigener Aussetzer (angehaltener Tab) zählt nicht als Stille der Gegenseite', async () => {
  const hc = fakeClock();
  const gc = fakeClock();
  const r = await readyPair({ hostClock: hc, guestClock: gc });
  await advanceBoth([hc, gc], 3000);
  await hc.jump(12000);                                               // nur die Gastgeberin stand 12 s still
  await tick();
  assert.equal(r.h.of('host', 'pause').length, 0, '12 s ohne Nachricht, aber selbst angehalten');
  await advanceBoth([hc, gc], 10000);
  assert.equal(r.h.of('host', 'pause').length + r.h.of('guest', 'pause').length, 0, 'danach läuft der Herzschlag weiter');
  // dieselbe Lücke ohne eigenen Aussetzer: die Gegenseite schweigt wirklich
  r.h.pair.hold();
  for (let i = 0; i < 16; i++) { await hc.advance(500); await tick(); }
  assert.deepEqual(r.h.of('host', 'pause'), [{ reason: 'closed', silent: true }]);
});

test('Stille mit onQuiet: einmal true statt der Pause, der Herzschlag schlägt weiter, die nächste Nachricht meldet false (Korrektur N4)', async () => {
  const hc = fakeClock();
  const gc = fakeClock();
  const r = await readyPair({ hostClock: hc, guestClock: gc, quiet: true });
  const { of, pair, sent } = r.h;
  await advanceBoth([hc, gc], 6000);
  assert.deepEqual(of('host', 'quiet').concat(of('guest', 'quiet')), [], 'solange Nachrichten kommen, ist nichts still');
  pair.hold();
  await advanceBoth([hc, gc], 6500);
  assert.deepEqual(of('host', 'quiet'), []);
  await advanceBoth([hc, gc], 1000);
  const pings = sent('ping', 'a').length;
  await advanceBoth([hc, gc], 60000);
  assert.deepEqual([of('host', 'quiet'), of('guest', 'quiet')], [[true], [true]], 'eine Minute Stille, eine Meldung');
  assert.equal(of('host', 'pause').length + of('guest', 'pause').length, 0);
  assert.ok(sent('ping', 'a').length - pings >= 29, 'alle zwei Sekunden ein Lebenszeichen');
  await hc.jump(30000);                                               // ein eigener Aussetzer ist noch kein Lebenszeichen der anderen
  assert.deepEqual(of('host', 'quiet'), [true]);
  // Die Meldung kommt vor der Nachricht, die sie auslöst
  r.h.guest.end.send('reliable', { type: 'away', away: true });
  pair.release();
  await until(() => of('host', 'game').length && of('guest', 'quiet').length === 2);
  assert.deepEqual([of('host', 'quiet'), of('guest', 'quiet')], [[true, false], [true, false]]);
  assert.ok(r.h.ev.host.findIndex((e) => e[0] === 'quiet' && !e[1]) < r.h.ev.host.findIndex((e) => e[0] === 'game'));
  // Danach zählt die Frist von vorn, und das Ende der Verbindung ist wieder eine Pause
  pair.hold();
  await advanceBoth([hc, gc], 7500);
  assert.deepEqual(of('host', 'quiet'), [true, false, true]);
  pair.disconnect();
  assert.deepEqual(of('host', 'pause'), [{ reason: 'closed' }]);
  await advanceBoth([hc, gc], 20000);
  assert.equal(hc.pending() + gc.pending(), 0, 'nach der Pause läuft kein Zeitgeber mehr');
});

// ---------- Abschied (Korrektur N8 und N5) ----------
test('Abschied: bye nach ready beendet die Partie der Gegenseite mit seinem Grund', async () => {
  for (const [from, to, reason] of [['host', 'guest', 'left'], ['guest', 'host', 'left'], ['guest', 'host', 'start_failed']]) {
    const r = await readyPair({});
    assert.equal(r.h[from].sync.leave(reason), true);
    await until(() => r.h.of(to, 'pause').length);
    assert.deepEqual(r.h.of(to, 'pause').map((p) => ({ reason: p.reason, remote: p.remote })), [{ reason, remote: true }]);
    assert.equal(r.h.of(from, 'pause').length, 0, 'wer geht, bekommt keine eigene Pause gemeldet');
    r.h[from].sync.leave('left');                                     // ein zweiter Abschied ändert den Grund nicht mehr
    await tick(); await tick();
    assert.equal(r.h.of(to, 'pause').length, 1);
    assert.equal(r.h.of(to, 'game').length, 0, 'der Abgleich verbraucht bye');
  }
});
test('Abschied: ein laufendes gemeinsames Sichern endet, ohne Verbindung geht kein Abschied hinaus', async () => {
  const r = await readyPair({ saveAt: () => new Promise(() => {}) });
  const saving = r.h.host.sync.save(r.host.head());
  r.h.guest.sync.leave('left');
  await assert.rejects(saving, { code: 'save_closed' });
  assert.equal(r.h.of('host', 'pause')[0].reason, 'left');
  r.h.guest.sync.dispose();
  assert.equal(r.h.guest.sync.leave('left'), false);
});
test('away gehört der Sitzung: der Abgleich reicht es durch', async () => {
  const r = await readyPair({});
  r.h.host.end.send('reliable', { type: 'away', away: true });
  await until(() => r.h.of('guest', 'game').length);
  assert.deepEqual(r.h.ev.guest.filter((e) => e[0] === 'game'), [['game', 'reliable', { type: 'away', away: true }]]);
});

// ---------- Flüchtiger Speicher (Rückwärtsverträglichkeit) ----------
test('Flüchtiger Speicher: Abgleich wie in Phase 0, ohne history; die Gastgeberin überträgt bei ungleichen Köpfen', async () => {
  const cp = world();
  const later = applyDeltas(cp, sampleDeltas(cp, 6));
  const host = createVolatileStore({ actorId: 'a' });
  await host.put(cp);                                                  // die Gastgeberin hat den älteren Stand …
  const guest = createVolatileStore({ actorId: 'b' });
  await guest.put(later);                                              // … das Gastgerät den neueren
  const h = harness({ host: { store: host }, guest: { store: guest } });
  h.pair.connect();
  await h.bothReady();
  assert.deepEqual(h.order(), ['a:hello', 'b:hello', 'b:request', 'a:syncBegin', 'a:syncPart', 'a:syncEnd', 'b:ready', 'a:ready']);
  assert.equal('history' in h.sent('hello')[0].message, false);
  assert.equal(h.sent('history').length, 0);
  assert.deepEqual(guest.head(), await headOf(cp), 'wie in Phase 0 gilt der Stand der Gastgeberin');
  assert.deepEqual(h.of('guest', 'ready')[0], { role: 'guest', head: await headOf(cp), actorId: 'b', how: 'full', received: true, lasting: false });

  // gemischt: Gastgeberin mit Verlauf, Gast flüchtig → ebenfalls Phase 0, der vollständige Stand trägt die Vorgänger mit
  const A = await profileWith(cp, sampleDeltas(cp, 3), 'a');
  const g2 = createVolatileStore();
  const h2 = harness({ host: { store: await A.lib.open(cp.worldId) }, guest: { store: g2 } });
  h2.pair.connect();
  await h2.bothReady();
  assert.equal(h2.sent('history').length, 0);
  assert.equal(h2.sent('syncBegin')[0].message.ancestors.length, 2);
  assert.equal(g2.head().rev, 3);

  // flüchtig und auseinandergelaufen: kein onChoice nötig, die Gastgeberin setzt sich durch
  const v1 = createVolatileStore({ actorId: 'a' });
  await v1.put(applyDeltas(cp, sampleDeltas(cp, 2)));
  const v2 = createVolatileStore({ actorId: 'b' });
  await v2.put(applyDeltas(cp, [otherDelta(cp, 1)]));
  const h3 = harness({ host: { store: v1, choice: false }, guest: { store: v2, choice: false } });
  h3.pair.connect();
  await h3.bothReady();
  assert.deepEqual(v2.head(), v1.head());
});

test('Fassung: der Abgleich hängt nicht an der Protokollnummer (eigenes versions-Modul mit Protokoll 2)', async () => {
  const v2 = {
    VERSIONS: { ...versions.VERSIONS, protocol: 2 },
    compatible: (t) => (t.protocol === 2 ? { ok: true } : { ok: false, field: 'protocol', mine: [2], theirs: t.protocol }),
  };
  const cp = world();
  const A = await profileWith(cp, sampleDeltas(cp, 5), 'a');
  const h = harness({ host: { store: await A.lib.open(cp.worldId), versions: v2 }, guest: { store: library().guest(), versions: v2 } });
  h.pair.connect();
  await h.bothReady();
  assert.equal(h.sent('hello')[0].message.protocol, 2);
  assert.equal(h.of('guest', 'ready')[0].how, 'full');
});
