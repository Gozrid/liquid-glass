// Verbindungsaufbau ohne Browser (Korrekturen N1, N9, N6):  node --test plan/glimmertal/tests/unit/peer.test.mjs
// Eine nachgestellte RTCPeerConnection zeigt, was createPeer dem Browser anbietet und wann ein Versuch endet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod, sleep } from '../lib.mjs';

const { createPeer, TIMEOUTS } = await import(mod('glimmer/net/peer.js'));
const { encodeCode, decodeCode } = await import(mod('glimmer/net/invite.js'));

const WAYS = ['candidate:11 1 udp 2113937151 192.168.1.20 50000 typ host generation 0 network-cost 999', 'candidate:12 1 udp 300 203.0.113.7 50001 typ srflx raddr 0.0.0.0 rport 0 generation 0'];
const sdp = (ufrag, ways = WAYS) => ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', ...ways.map((w) => `a=${w}`), `a=ice-ufrag:${ufrag}`, 'a=ice-pwd:x', ''].join('\r\n');
let own = WAYS;                                      // Wege, die das eigene Gerät findet
let last = null;
class FakeConnection {
  constructor() { last = this; this.connectionState = 'new'; this.iceGatheringState = 'complete'; this.fed = []; this.channels = []; }
  createDataChannel() { const ch = { readyState: 'connecting', close() {} }; this.channels.push(ch); return ch; }
  async createOffer() { return { type: 'offer', sdp: sdp('mine', own) }; }
  async createAnswer() { return { type: 'answer', sdp: sdp('mine', own) }; }
  async setLocalDescription(d) { this.localDescription = d; }
  async setRemoteDescription(d) { this.remoteDescription = d; }
  async addIceCandidate(c) { this.fed.push(c); throw new Error('abgelehnt'); }      // Fehler dürfen den Versuch nicht stören
  close() {}
  go(state) { this.connectionState = state; this.onconnectionstatechange?.(); }
}
globalThis.RTCPeerConnection = FakeConnection;

const invite = () => encodeCode({ kind: 'invite', id: 'abcd1234', sdp: sdp('host') });
async function until(fn, what, ms = 3000) { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) throw new Error(`kam nicht: ${what}`); await sleep(2); } }

test('Fristen: Einladung und Antwort gelten gleich lang, der Aufbau hat 90 Sekunden', () => {
  assert.deepEqual({ ...TIMEOUTS }, { gather: 3000, invite: 900000, wait: 900000, connect: 90000, lost: 3000, feed: 5000 });
});

test('Nachschub beim Gast: jede Runde neue Kennung und Priorität, „failed“ beendet nichts, close() schon', async () => {
  const states = [];
  const peer = createPeer({ timeouts: { feed: 15 }, onState: (s) => states.push(s) });
  await peer.join(await invite());
  const pc = last;
  assert.ok(Math.abs(peer.info.until - Date.now() - TIMEOUTS.wait) < 2000, 'Ablauf des Antwortcodes');
  await until(() => pc.fed.length >= 6, 'drei Runden');
  const [a, b, c, d] = pc.fed;
  assert.equal(a.candidate, 'candidate:1001 1 udp 2113936895 192.168.1.20 50000 typ host generation 0 network-cost 999');
  assert.equal(b.candidate, 'candidate:1001 1 udp 44 203.0.113.7 50001 typ srflx raddr 0.0.0.0 rport 0 generation 0');
  assert.equal(c.candidate.split(' ').slice(0, 4).join(' '), 'candidate:1002 1 udp 2113936639');
  assert.equal(d.candidate.split(' ')[3], '1', 'Priorität bleibt mindestens 1');
  assert.deepEqual([a.sdpMid, a.sdpMLineIndex, a.usernameFragment], ['0', 0, 'host']);
  pc.go('failed');
  assert.equal(peer.state, 'joining', 'die Suche geht weiter');
  const n = pc.fed.length;
  await until(() => pc.fed.length > n, 'Nachschub nach „failed“');
  pc.go('connected');
  assert.equal(peer.state, 'connecting');
  const still = pc.fed.length;
  await sleep(60);
  assert.equal(pc.fed.length, still, 'verbunden setzt der Nachschub aus');
  pc.go('disconnected');
  await until(() => pc.fed.length > still, 'Nachschub nach einem Aussetzer');
  peer.close();
  const end = pc.fed.length;
  await sleep(60);
  assert.equal(pc.fed.length, end, 'nach close() läuft nichts weiter');
  assert.deepEqual(states, ['joining', 'connecting', 'closed']);
});

test('Gastgeberin: Nachschub ab der Antwort, erst die Frist beendet den Aufbau und nennt ihren Weg', async () => {
  const peer = createPeer({ timeouts: { feed: 15, connect: 600 } });
  const { id } = await decodeCode(await peer.createInvite(), { expect: 'invite' });
  const pc = last;
  assert.ok(Math.abs(peer.info.until - Date.now() - TIMEOUTS.invite) < 2000, 'Ablauf der Einladung');
  await sleep(40);
  assert.equal(pc.fed.length, 0, 'ohne Antwort gibt es nichts anzubieten');
  const done = peer.acceptAnswer(await encodeCode({ kind: 'answer', id, sdp: sdp('guest') }));
  done.catch(() => {});
  await until(() => pc.fed.length >= 2, 'Nachschub');
  assert.equal(pc.fed[0].usernameFragment, 'guest');
  assert.equal(peer.info.until, null, 'die Einladung ist eingelöst');
  pc.go('failed');
  assert.equal(peer.state, 'connecting');
  await assert.rejects(done, { code: 'failed', message: 'Die Verbindung kam nicht zustande (Schritt: Verbindung herstellen). Erstelle eine neue Einladung und versucht es noch einmal.' });
  assert.deepEqual([peer.state, peer.failure.step], ['failed', 'ice']);
});

test('Gast: Die Meldung sagt, was er selbst tun kann', async () => {
  const peer = createPeer();
  await peer.join(await invite());
  last.go('connected');
  last.channels[0].onclose();                         // die Gastgeberin ist weg, bevor beide Kanäle offen sind
  assert.equal(peer.state, 'failed');
  assert.equal(peer.failure.message, 'Die Verbindung kam nicht zustande (Schritt: Datenkanäle öffnen). Bitte um eine neue Einladung und füge sie hier ein.');
});

test('offene Verbindung: „failed“ beendet sie weiterhin', async () => {
  const states = [];
  const peer = createPeer({ onState: (s) => states.push(s) });
  await peer.join(await invite());
  last.go('connected');
  for (const ch of last.channels) ch.readyState = 'open';
  last.channels[0].onopen();
  last.go('failed');
  assert.deepEqual(states, ['joining', 'connecting', 'open', 'closed']);
});

test('Weg ins Internet: gemeldet mit STUN-Dienst, ohne iceServers nie', async () => {
  const home = [WAYS[0]];
  for (const [iceServers, ways, want] of [[[], home, null], [[{ urls: 'stun:x' }], home, 'local'], [[{ urls: 'stun:x' }], WAYS, 'internet']]) {
    own = ways;
    const host = createPeer({ iceServers });
    await host.createInvite();
    const guest = createPeer({ iceServers });
    await guest.join(await invite());
    assert.deepEqual([host.info.reach, guest.info.reach], [want, want], `${iceServers.length} Dienste, ${ways.length} Wege`);
    host.close(); guest.close();
    assert.equal(host.info.reach, null);
  }
  own = WAYS;
});
