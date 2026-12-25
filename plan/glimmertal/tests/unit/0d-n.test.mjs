// 0D-N · Verbindung — reine Prüfungen:  node --test plan/glimmertal/tests/unit/0d-n.test.mjs
// Protokollprüfung, Einladungscodes hin und zurück, falsche Zuordnung; Abgleich über den steuerbaren Testtransport mit einem
// kleinen flüchtigen Speicher (Schnittstelle aus technik.md 8.7): neuer Gast, gleicher Kopf, anderer Kopf, Trennung mitten in
// der Teilübertragung, beschädigter Teil, verspätete Rückmeldung, unverträgliche Fassung, onReady erst nach beidseitigem ready.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { checkpointFor } from '../fixtures/index.mjs';
import { createTransportPair } from '../fixtures/transport.mjs';

const protocol = await import(mod('glimmer/net/protocol.js'));
const invite = await import(mod('glimmer/net/invite.js'));
const { createSync, splitUtf8, utf8Length, assignActors } = await import(mod('glimmer/net/sync.js'));
const versions = await import(mod('glimmer/versions.js'));
const { hasWayOut } = await import(mod('glimmer/net/peer.js'));

// ---------- Hilfen ----------
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v);
async function sha(cp) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(canon(cp))));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
/** Flüchtiger Speicher mit der store-Schnittstelle aus 8.7. gate(name) kann exportState anhalten. */
async function memoryStore({ checkpoint = null, actorId = null, gate = null } = {}) {
  let state = checkpoint ? structuredClone(checkpoint) : null;
  let head = state ? { worldId: state.worldId, rev: state.rev, hash: await sha(state) } : null;
  const calls = { export: 0, import: 0 };
  return {
    calls,
    get state() { return state; },
    head: () => (head ? { ...head } : null),
    actorId: () => actorId,
    async exportState() { calls.export += 1; if (gate) await gate('export'); return structuredClone(state); },
    async importState(cp) { calls.import += 1; state = structuredClone(cp); head = { worldId: cp.worldId, rev: cp.rev, hash: await sha(cp) }; return { ...head }; },
    hash: sha,
  };
}
/** Großer Zwischenstand: Prüfwelt plus Füllsatz mit Umlauten und Emoji, damit die Übertragung viele Teile braucht. */
function bigCheckpoint(rev = 0) {
  const cp = checkpointFor();
  cp.rev = rev;
  cp.records.probe = {};
  for (let i = 0; i < 300; i++) cp.records.probe[`p${i}`] = { text: `Glimmerstein Nr. ${i} – Grüße aus dem Tal ✨🌾 `.repeat(4) };
  if (rev) cp.blockEdits = [{ pos: [0, 0, 0], blockId: 'block.stone' }];
  return cp;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
async function until(fn, ms = 3000) {
  const end = Date.now() + ms;
  while (!fn()) { if (Date.now() > end) throw new Error(`Zeitüberschreitung: ${fn}`); await tick(); }
}
/** Zwei Sitzungsenden über den Testtransport. Die „Sitzung“ beginnt den Abgleich bei 'open' und reicht Zustände weiter. */
function harness({ hostStore, guestStore, hostVersions, guestVersions, auto = true }) {
  const pair = createTransportPair({ auto });
  const ev = { host: [], guest: [] };
  const side = (name, role, store, v) => {
    const s = {};
    s.end = pair.end(name, {
      onMessage: (ch, m) => { if (!s.sync.receive(ch, m)) ev[role].push(['game', ch, m]); },
      onState: (st) => { s.sync.connection(st); if (st === 'open') s.sync.begin(role); },
    });
    s.sync = createSync({ peer: s.end, store, versions: v, onReady: (r) => ev[role].push(['ready', r]), onPause: (p) => ev[role].push(['pause', p]) });
    return s;
  };
  const host = side('a', 'host', hostStore, hostVersions);
  const guest = side('b', 'guest', guestStore, guestVersions);
  const of = (role, kind) => ev[role].filter((e) => e[0] === kind).map((e) => e[1]);
  const sent = (type, from) => pair.log.filter((e) => e.message.type === type && (!from || e.from === from));
  return { pair, host, guest, ev, of, sent };
}

// ---------- Protokoll ----------
const HEAD = { worldId: 'w-test-0001', rev: 3, hash: 'ab12' };
const VALID = {
  hello: { protocol: 1, format: 1, generator: 1, actorId: null, head: null },
  ready: { head: HEAD },
  bye: { reason: 'version' },
  action: { actorId: 'a', actionId: 1, kind: 'block.set', payload: { pos: [1, 2, 3], blockId: 'block.plank' } },
  delta: { worldId: 'w', prevRev: 0, rev: 1, cause: { actorId: 'a', actionId: 1 }, blocks: [{ pos: [1, 2, 3], blockId: 'block.plank' }], records: [{ collection: 'inventory', id: 'a', value: null }] },
  result: { actorId: 'a', actionId: 1, accepted: false, rev: null, reason: 'stale_action' },
  history: { head: HEAD, ancestors: [] },
  request: { from: null, to: 3, mode: 'full' },
  syncBegin: { id: 'x-1', head: HEAD, bytes: 100, parts: 1 },
  syncPart: { id: 'x-1', index: 0, data: '{}' },
  syncEnd: { id: 'x-1' },
  saveAt: { head: HEAD },
  saved: { head: HEAD },
  away: { away: true },
  move: { seq: 4, axes: { right: 0, forward: 1, jump: false }, yaw: 0.5, pitch: -0.1 },
  pose: { tick: 20, actors: { a: { pos: [0, 20, 0], yaw: 0, pitch: 0 } } },
};

test('Protokoll: jede Art aus 8.7 ist bekannt und einem Kanal zugeordnet', () => {
  for (const t of ['hello', 'ready', 'action', 'delta', 'result', 'history', 'request', 'syncBegin', 'syncPart', 'syncEnd', 'saveAt', 'saved', 'move', 'pose']) {
    assert.ok(protocol.TYPES.includes(t), t);
  }
  // 1N: ping und pong (Herzschlag) laufen ebenfalls über den schnellen Kanal
  const FAST = ['move', 'pose', 'ping', 'pong'];
  for (const t of FAST) assert.equal(protocol.channelOf(t), 'fast', t);
  for (const t of protocol.TYPES.filter((x) => !FAST.includes(x))) assert.equal(protocol.channelOf(t), 'reliable', t);
  assert.equal(protocol.channelOf('nope'), null);
  assert.equal(protocol.channelOf('constructor'), null);
});

test('Protokoll: gültige Nachrichten bestehen, auf dem falschen Kanal nicht', () => {
  for (const [type, body] of Object.entries(VALID)) {
    const r = protocol.check({ type, ...body });
    assert.deepEqual(r, { ok: true, type, channel: protocol.CHANNEL[type] }, type);
    const wrong = protocol.CHANNEL[type] === 'fast' ? 'reliable' : 'fast';
    assert.equal(protocol.check({ type, ...body }, wrong).error, 'wrong_channel', type);
  }
});

test('Protokoll: fehlerhafte Nachrichten nennen Fehler und Feld', () => {
  assert.deepEqual(protocol.check(null), { ok: false, error: 'not_object', field: null });
  assert.deepEqual(protocol.check([1]), { ok: false, error: 'not_object', field: null });
  assert.equal(protocol.check({ type: 'quatsch' }).error, 'unknown_type');
  assert.equal(protocol.check({ type: 'toString' }).error, 'unknown_type');
  const bad = [
    ['hello', { ...VALID.hello, protocol: '1' }, 'protocol'],
    ['hello', { ...VALID.hello, head: { worldId: 'w', rev: -1, hash: 'x' } }, 'head'],
    ['ready', { head: null }, 'head'],
    ['action', { ...VALID.action, actionId: 1.5 }, 'actionId'],
    ['delta', { ...VALID.delta, blocks: [{ pos: [1, 2], blockId: 'x' }] }, 'blocks'],
    ['result', { ...VALID.result, accepted: 'ja' }, 'accepted'],
    ['request', { ...VALID.request, mode: 'alles' }, 'mode'],
    ['syncBegin', { ...VALID.syncBegin, parts: 0 }, 'parts'],
    ['syncPart', { id: 'x', index: 0 }, 'data'],
    ['syncEnd', {}, 'id'],
    ['away', {}, 'away'],
    ['away', { away: 1 }, 'away'],
    ['move', { ...VALID.move, yaw: Number.NaN }, 'yaw'],
  ];
  // S11: Namen aus Object.prototype, wie sie JSON.parse liefert
  for (const [collection, id] of [['__proto__', 'x'], ['constructor', 'x'], ['field', '__proto__'], ['field', 'toString']]) {
    bad.push(['delta', { ...VALID.delta, records: [{ collection, id, value: { a: 1 } }] }, 'records']);
  }
  for (const [type, body, field] of bad) assert.deepEqual(protocol.check({ type, ...body }), { ok: false, error: 'bad_field', field }, `${type}.${field}`);
});

test('Protokoll: hello trägt die Fassungen aus versions.js', () => {
  const m = protocol.hello({ actorId: 'a', head: HEAD });
  assert.deepEqual(m, { type: 'hello', protocol: versions.VERSIONS.protocol, format: versions.VERSIONS.world, generator: versions.VERSIONS.generator, actorId: 'a', head: HEAD });
  assert.ok(protocol.check(m).ok);
  assert.ok(versions.compatible(m).ok);
});

// ---------- Codes ----------
const FP = Array.from({ length: 32 }, (_, i) => ((i * 37 + 11) & 255).toString(16).padStart(2, '0').toUpperCase()).join(':');
const SDP = (setup, ufrag) => ['v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0',
  'a=candidate:1467250027 1 udp 2122260223 192.168.1.20 52341 typ host generation 0 network-id 1 network-cost 10',
  'a=candidate:3253129410 1 udp 2122194687 fd00::1 60123 typ host generation 0 network-id 2 network-cost 10',
  `a=ice-ufrag:${ufrag}`, 'a=ice-pwd:Zr8kWq0y2mVt7bN4xQp1sL6e', 'a=ice-options:trickle', `a=fingerprint:sha-256 ${FP}`, `a=setup:${setup}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');

test('Codes: Einladung und Antwort hin und zurück, einzeilig, mit Präfix, Fassung, Art und ID', async () => {
  const id = invite.newInviteId();
  assert.match(id, /^[a-z0-9]{8}$/);
  const inv = await invite.encodeCode({ kind: 'invite', id, sdp: SDP('actpass', 'h0st') });
  const ans = await invite.encodeCode({ kind: 'answer', id, sdp: SDP('active', 'gu3s') });
  assert.match(inv, new RegExp(`^GLIM${versions.VERSIONS.protocol}-E-${id}-[dj][A-Za-z0-9_-]+=$`));
  assert.match(ans, new RegExp(`^GLIM${versions.VERSIONS.protocol}-A-${id}-[dj][A-Za-z0-9_-]+=$`));
  assert.ok(inv.length < SDP('actpass', 'h0st').length, `gepackt ${inv.length} Zeichen`);
  const a = await invite.decodeCode(inv, { expect: 'invite' });
  assert.deepEqual(a, { kind: 'invite', id, version: versions.VERSIONS.protocol, sdp: SDP('actpass', 'h0st') });
  const b = await invite.decodeCode(ans, { expect: 'answer' });
  assert.equal(b.sdp, SDP('active', 'gu3s'));
  assert.deepEqual(invite.matchAnswer(b, id), b);
  // Messenger: Umbrüche, Leerzeichen, Text drumherum
  const wrapped = `Hier mein Code:\n${ans.slice(0, 40)}\n ${ans.slice(40, 90)}  ${ans.slice(90)} \nBis gleich!`;
  assert.equal((await invite.decodeCode(wrapped, { expect: 'answer' })).sdp, SDP('active', 'gu3s'));
  assert.deepEqual(invite.peekCode(wrapped), { version: versions.VERSIONS.protocol, kind: 'answer', id });
});

test('Codes: fehlerhafte, fremde, vertauschte und unpassende Codes liefern benannte Fehler', async () => {
  const id = 'abcd1234';
  const inv = await invite.encodeCode({ kind: 'invite', id, sdp: SDP('actpass', 'h0st') });
  const ans = await invite.encodeCode({ kind: 'answer', id, sdp: SDP('active', 'gu3s') });
  const code = async (text, expect) => { try { await invite.decodeCode(text, { expect }); return 'ok'; } catch (e) { assert.ok(e.message.length > 20, e.message); return e.code; } };
  assert.equal(await code('', 'invite'), 'empty');
  assert.equal(await code('   \n', 'invite'), 'empty');
  assert.equal(await code('Hallo, wie geht es?', 'invite'), 'foreign');
  assert.equal(await code('SZ1-dAbCdEf=', 'answer'), 'foreign');
  assert.equal(await code(inv.slice(0, -12), 'invite'), 'broken');                 // abgeschnitten, ohne „=“
  assert.equal(await code(inv.slice(0, 60) + 'QQQQ' + inv.slice(64), 'invite'), 'broken');   // verfälscht
  assert.equal(await code(inv.replace(`-${id}-`, '-zzzz9999-'), 'invite'), 'broken');      // Kopf passt nicht zum Inhalt
  assert.equal(await code(inv.replace(/^GLIM\d+/, 'GLIM99'), 'invite'), 'version');
  assert.equal(await code(ans, 'invite'), 'kind');
  assert.equal(await code(inv, 'answer'), 'kind');
  const err = await invite.decodeCode(inv.replace(/^GLIM\d+/, 'GLIM99'), { expect: 'invite' }).catch((e) => e);
  assert.equal(err.update, 'self');
  const decoded = await invite.decodeCode(ans, { expect: 'answer' });
  assert.throws(() => invite.matchAnswer(decoded, 'other123'), (e) => e.code === 'mismatch');
});

// ---------- Hilfen des Abgleichs ----------
test('Teilung: Stücke ≤ 12 KiB UTF-8, an Zeichengrenzen, verlustfrei', () => {
  const text = JSON.stringify(bigCheckpoint());
  const parts = splitUtf8(text, protocol.PART_BYTES);
  assert.ok(parts.length >= 5, `${parts.length} Teile`);
  for (const p of parts) assert.ok(utf8Length(p) <= protocol.PART_BYTES);
  assert.equal(parts.join(''), text);
  assert.equal(utf8Length(text), new TextEncoder().encode(text).length);
  assert.deepEqual(splitUtf8('', 10), ['']);
  assert.deepEqual(splitUtf8('a🌾b', 4), ['a', '🌾', 'b']);
});

test('Figuren: Gastgeberin aus hello, Gast behält freie Figur, sonst die andere', () => {
  const actors = checkpointFor().actors;
  assert.deepEqual(assignActors(actors, 'a', null), { host: 'a', guest: 'b' });
  assert.deepEqual(assignActors(actors, 'b', null), { host: 'b', guest: 'a' });
  assert.deepEqual(assignActors(actors, 'b', 'a'), { host: 'b', guest: 'a' });
  assert.deepEqual(assignActors(actors, 'a', 'a'), { host: 'a', guest: 'b' });
  assert.deepEqual(assignActors(actors, null, 'zz'), { host: 'a', guest: 'b' });
});

// ---------- Abgleich ----------
test('Abgleich: neuer Gast (head null) erhält den Zwischenstand in Teilen und übernimmt die andere Figur', async () => {
  const cp = bigCheckpoint();
  const hostStore = await memoryStore({ checkpoint: cp, actorId: 'a' });
  const guestStore = await memoryStore();
  const h = harness({ hostStore, guestStore });
  h.pair.connect();
  await until(() => h.of('host', 'ready').length && h.of('guest', 'ready').length);
  const [hr] = h.of('host', 'ready');
  const [gr] = h.of('guest', 'ready');
  // 1N: onReady nennt zusätzlich, wie abgeglichen wurde und ob dieses Gerät einen Stand übernommen hat, S3 ob die Gegenseite dauerhaft speichert
  assert.deepEqual(hr, { role: 'host', head: hostStore.head(), actorId: 'a', how: 'full', received: false, lasting: true });
  assert.deepEqual(gr, { role: 'guest', head: hostStore.head(), actorId: 'b', how: 'full', received: true, lasting: true });
  assert.deepEqual(guestStore.head(), hostStore.head());
  assert.deepEqual(guestStore.state, cp);
  const begin = h.sent('syncBegin')[0].message;
  const parts = h.sent('syncPart');
  assert.equal(parts.length, begin.parts);
  assert.ok(begin.parts >= 5, `${begin.parts} Teile`);
  for (const p of parts) assert.ok(utf8Length(p.message.data) <= 12 * 1024);
  assert.equal(begin.bytes, new TextEncoder().encode(JSON.stringify(cp)).length);
  assert.deepEqual(h.sent('request', 'b').map((e) => e.message), [{ type: 'request', from: null, to: 0, mode: 'full' }]);
  assert.equal(guestStore.calls.import, 1);
  assert.equal(h.of('host', 'pause').length + h.of('guest', 'pause').length, 0);
  // Reihenfolge auf dem zuverlässigen Kanal
  const order = h.pair.log.map((e) => `${e.from}:${e.message.type}`).filter((x, i, all) => x !== all[i - 1]);
  assert.deepEqual(order, ['a:hello', 'b:hello', 'b:request', 'a:syncBegin', 'a:syncPart', 'a:syncEnd', 'b:ready', 'a:ready']);
  // Nach dem Abgleich gehen Spielnachrichten an die Sitzung, auf beiden Kanälen
  h.host.end.send('reliable', { type: 'result', actionId: 1, accepted: true, rev: 1, reason: null });
  h.guest.end.send('fast', { type: 'move', seq: 1, axes: { right: 0, forward: 1 }, yaw: 0, pitch: 0 });
  await until(() => h.of('guest', 'game').length && h.of('host', 'game').length);
  assert.equal(h.of('guest', 'game')[0], 'reliable');
  assert.equal(h.of('host', 'game')[0], 'fast');
});

test('Abgleich: gleicher Kopf – keine Übertragung, Gast behält seine Figur', async () => {
  const cp = checkpointFor();
  const hostStore = await memoryStore({ checkpoint: cp, actorId: 'b' });
  const guestStore = await memoryStore({ checkpoint: cp, actorId: 'a' });
  const h = harness({ hostStore, guestStore });
  h.pair.connect();
  await until(() => h.of('host', 'ready').length && h.of('guest', 'ready').length);
  assert.equal(h.sent('syncBegin').length + h.sent('request').length, 0);
  assert.equal(guestStore.calls.import, 0);
  assert.equal(h.of('host', 'ready')[0].actorId, 'b');
  assert.equal(h.of('guest', 'ready')[0].actorId, 'a');
  assert.deepEqual(h.of('guest', 'ready')[0].head, hostStore.head());
});

test('Abgleich: anderer Kopf – der Gast erhält den Stand der Gastgeberin', async () => {
  const hostStore = await memoryStore({ checkpoint: bigCheckpoint(5), actorId: 'a' });
  const guestStore = await memoryStore({ checkpoint: bigCheckpoint(0), actorId: 'b' });
  assert.notDeepEqual(hostStore.head(), guestStore.head());
  const h = harness({ hostStore, guestStore });
  h.pair.connect();
  await until(() => h.of('host', 'ready').length && h.of('guest', 'ready').length);
  assert.deepEqual(h.sent('request', 'b')[0].message, { type: 'request', from: 0, to: 5, mode: 'full' });
  assert.deepEqual(guestStore.head(), hostStore.head());
  assert.equal(guestStore.state.rev, 5);
  assert.equal(h.of('guest', 'ready')[0].actorId, 'b');
});

test('Abgleich: Trennung mitten in der Teilübertragung, dann neu beginnen', async () => {
  const hostStore = await memoryStore({ checkpoint: bigCheckpoint(), actorId: 'a' });
  const guestStore = await memoryStore();
  const h = harness({ hostStore, guestStore });
  h.pair.cutAfter(3, (item) => item.message.type === 'syncPart');
  h.pair.connect();
  await until(() => h.of('host', 'pause').length && h.of('guest', 'pause').length);
  assert.deepEqual(h.of('host', 'pause'), [{ reason: 'closed' }]);
  assert.deepEqual(h.of('guest', 'pause'), [{ reason: 'closed' }]);
  assert.equal(guestStore.head(), null, 'nichts installiert');
  assert.equal(guestStore.calls.import, 0);
  assert.equal(h.of('host', 'ready').length + h.of('guest', 'ready').length, 0);
  const firstId = h.sent('syncBegin')[0].message.id;
  await tick();
  h.pair.connect();
  await until(() => h.of('host', 'ready').length && h.of('guest', 'ready').length);
  const ids = h.sent('syncBegin').map((e) => e.message.id);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[1], firstId);
  assert.equal(guestStore.calls.import, 1);
  assert.deepEqual(guestStore.head(), hostStore.head());
  assert.equal(h.host.sync.status.run, 2);
});

test('Abgleich: beschädigter Teil fällt am Fingerabdruck auf, die Übertragung wird wiederholt', async () => {
  const hostStore = await memoryStore({ checkpoint: bigCheckpoint(), actorId: 'a' });
  const guestStore = await memoryStore();
  const h = harness({ hostStore, guestStore, auto: false });
  h.pair.connect();
  let spoiled = false;
  for (let i = 0; i < 400 && !(h.of('host', 'ready').length && h.of('guest', 'ready').length); i++) {
    if (!spoiled) {
      const victim = h.pair.pending().find((e) => e.message.type === 'syncPart' && e.message.index === 1);
      if (victim) { victim.message.data = victim.message.data.replace('Tal', 'Tak'); spoiled = true; }
    }
    h.pair.pump(1);
    await tick();
  }
  assert.ok(spoiled);
  assert.equal(h.sent('request', 'b').length, 2, 'zweite Anforderung nach dem Fehler');
  assert.equal(h.sent('syncBegin').length, 2);
  assert.equal(guestStore.calls.import, 1, 'nur der geprüfte Stand wird installiert');
  assert.deepEqual(guestStore.head(), hostStore.head());
});

test('Abgleich: verspätete Rückmeldung eines früheren Durchlaufs verfällt', async () => {
  const waits = [];
  const gate = () => new Promise((r) => waits.push(r));
  const hostStore = await memoryStore({ checkpoint: bigCheckpoint(), actorId: 'a', gate });
  const guestStore = await memoryStore();
  const h = harness({ hostStore, guestStore });
  h.pair.connect();
  await until(() => waits.length === 1);                     // Durchlauf 1 wartet auf exportState
  h.pair.disconnect();
  h.pair.connect();
  await until(() => waits.length === 2);                     // Durchlauf 2 wartet ebenfalls
  waits[0]();                                                // alte Rückmeldung kommt zu spät
  await tick(); await tick();
  assert.equal(h.sent('syncBegin').length, 0, 'Durchlauf 1 sendet nichts mehr');
  waits[1]();
  await until(() => h.of('host', 'ready').length && h.of('guest', 'ready').length);
  assert.equal(h.sent('syncBegin').length, 1);
  assert.equal(guestStore.calls.import, 1);
});

test('Abgleich: unverträgliche Fassung – beide zurück zur Lobby mit benanntem Grund', async () => {
  const cp = checkpointFor();
  // Die Gegenstelle spricht eine Protokollfassung weiter als diese Arbeitskopie.
  const P = versions.VERSIONS.protocol;
  const newer = {
    VERSIONS: { ...versions.VERSIONS, protocol: P + 1 },
    compatible: (t) => (t.protocol === P + 1 ? { ok: true } : { ok: false, field: 'protocol', mine: [P + 1], theirs: t.protocol }),
  };
  const h = harness({ hostStore: await memoryStore({ checkpoint: cp, actorId: 'a' }), guestStore: await memoryStore(), guestVersions: newer });
  h.pair.connect();
  await until(() => h.of('host', 'pause').length && h.of('guest', 'pause').length);
  await tick();
  assert.deepEqual(h.of('host', 'pause'), [{ reason: 'version', field: 'protocol', mine: [P], theirs: P + 1, update: 'self' }]);
  assert.deepEqual(h.of('guest', 'pause'), [{ reason: 'version', field: 'protocol', mine: [P + 1], theirs: P, update: 'other' }]);
  assert.equal(h.sent('syncBegin').length + h.sent('ready').length, 0);
  assert.equal(h.of('host', 'ready').length + h.of('guest', 'ready').length, 0);
});

test('Abgleich: nur eine Seite erkennt die Unverträglichkeit – die andere erfährt den Grund über bye', async () => {
  const lenient = { VERSIONS: { ...versions.VERSIONS, protocol: versions.VERSIONS.protocol + 1 }, compatible: () => ({ ok: true }) };
  const h = harness({ hostStore: await memoryStore({ checkpoint: checkpointFor(), actorId: 'a' }), guestStore: await memoryStore(), guestVersions: lenient });
  h.pair.connect();
  await until(() => h.of('host', 'pause').length && h.of('guest', 'pause').length);
  assert.equal(h.of('host', 'pause')[0].update, 'self');
  const g = h.of('guest', 'pause')[0];
  assert.equal(g.reason, 'version');
  assert.equal(g.remote, true);
  assert.equal(g.update, 'other');
  assert.equal(h.of('guest', 'ready').length, 0);
});

test('Abgleich: onReady erst nach beidseitiger Bestätigung', async () => {
  const hostStore = await memoryStore({ checkpoint: bigCheckpoint(), actorId: 'a' });
  const guestStore = await memoryStore();
  const h = harness({ hostStore, guestStore, auto: false });
  h.pair.connect();
  const delivered = (from, type) => h.pair.log.some((e) => e.from === from && e.message.type === type && e.delivered);
  let steps = 0;
  while (!(h.of('host', 'ready').length && h.of('guest', 'ready').length)) {
    assert.ok(steps++ < 500, 'Abgleich endet');
    if (h.of('host', 'ready').length) assert.ok(delivered('b', 'ready'), 'Gastgeberin meldet erst nach dem ready des Gastes');
    if (h.of('guest', 'ready').length) assert.ok(delivered('a', 'ready'), 'Gast meldet erst nach dem ready der Gastgeberin');
    h.pair.pump(1);
    await tick();
  }
  assert.ok(delivered('b', 'ready') && delivered('a', 'ready'));
  // Ein Gast, der nie bestätigt, macht die Gastgeberin nie bereit
  const h2 = harness({ hostStore: await memoryStore({ checkpoint: checkpointFor(), actorId: 'a' }), guestStore: await memoryStore(), auto: false });
  h2.pair.connect();
  for (let i = 0; i < 200; i++) { h2.pair.drop((e) => e.message.type === 'ready'); h2.pair.pump(1); await tick(); }
  assert.equal(h2.of('host', 'ready').length + h2.of('guest', 'ready').length, 0);
});

test('Abgleich: receive verbraucht nur Abgleichnachrichten; dispose ist wiederholbar', async () => {
  const store = await memoryStore({ checkpoint: checkpointFor(), actorId: 'a' });
  const sent = [];
  const sync = createSync({ peer: { send: (c, m) => { sent.push([c, m]); return true; } }, store });
  assert.equal(sync.receive('reliable', { type: 'action', ...VALID.action }), false);
  assert.equal(sync.receive('fast', { type: 'move', ...VALID.move }), false);
  assert.equal(sync.receive('reliable', { type: 'hello', protocol: 'x' }), true, 'kaputtes hello wird verbraucht');
  sync.begin('host');
  assert.equal(sent[0][0], 'reliable');
  assert.equal(sent[0][1].type, 'hello');
  sync.dispose();
  sync.dispose();
  assert.equal(sync.receive('reliable', { type: 'hello', ...VALID.hello }), false);
});

// ---------- Weg ins Internet (Korrektur N6) ----------
test('hasWayOut: erkennt am eigenen Code, ob ein Weg ins Internet führt', async () => {
  const way = (address, type = 'typ host') => `a=candidate:1 1 udp 2113937151 ${address} 50000 ${type} generation 0 network-cost 999`;
  const pc = (...ways) => ({ localDescription: { sdp: ['v=0', 'a=ice-options:trickle', ...ways, 'a=end-of-candidates', ''].join('\r\n') } });
  const REFLEX = way('203.0.113.7', 'typ srflx raddr 192.168.1.20 rport 50000');
  const yes = [['STUN', way('192.168.1.20'), REFLEX], ['STUN hinter verborgener Adresse', way('7f0a1b2c-1111-4222-8333-444455556666.local'), way('203.0.113.7', 'typ srflx raddr 0.0.0.0 rport 0')],
    ['Vermittler', way('203.0.113.9', 'typ relay raddr 0.0.0.0 rport 0')], ['öffentliche IPv6-Adresse', way('192.168.1.20'), way('2a02:8108:1234::1')], ['öffentliche IPv4-Adresse', way('93.184.216.34')]];
  for (const [name, ...ways] of yes) assert.equal(hasWayOut(pc(...ways)), true, name);
  const no = [['nur WLAN', way('192.168.1.20')], ['verborgene Adresse', way('7f0a1b2c-1111-4222-8333-444455556666.local')], ['10er-Netz', way('10.8.0.2')], ['172.16 bis 172.31', way('172.16.0.4'), way('172.31.9.9')],
    ['Netz des Anbieters', way('100.64.0.1'), way('100.127.255.1')], ['VPN-Tunnel', way('198.18.0.1')], ['ohne Netz', way('169.254.10.10'), way('127.0.0.1')],
    ['IPv6 im Haus', way('fd00::1'), way('fe80::1'), way('::1')], ['kein Weg']];
  for (const [name, ...ways] of no) assert.equal(hasWayOut(pc(...ways)), false, name);
  assert.equal(hasWayOut({ localDescription: null }), false);
  // Auch nach dem Weg durch einen echten Code bleibt die Aussage gleich
  const code = await invite.encodeCode({ kind: 'invite', id: 'abcd1234', sdp: pc(way('192.168.1.20'), REFLEX).localDescription.sdp });
  assert.equal(hasWayOut({ localDescription: await invite.decodeCode(code, { expect: 'invite' }) }), true);
});
