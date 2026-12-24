// Prüfung des nachgebildeten Routers (tests/router.mjs):  node --test plan/glimmertal/tests/unit/router.test.mjs
// Zwei UDP-Anschlüsse spielen Gastgeberin und Gast. Der Router muss sperren, bis von innen etwas hinausging.
import test from 'node:test';
import assert from 'node:assert/strict';
import dgram from 'node:dgram';
import { createRouter } from '../router.mjs';
import { mod, sleep } from '../lib.mjs';

const { decodeCode, encodeCode } = await import(mod('glimmer/net/invite.js'));
const LAN = '127.0.0.1';
const sdp = (port) => ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', `a=candidate:1 1 udp 2122260223 ${LAN} ${port} typ host`,
  `a=candidate:2 1 tcp 1518280447 ${LAN} 9 typ host tcptype active`, 'a=ice-ufrag:abcd', ''].join('\r\n');
const port = (code, kind) => decodeCode(code, { expect: kind }).then((c) => {
  const ways = c.sdp.split('\r\n').filter((l) => l.startsWith('a=candidate:'));
  assert.equal(ways.length, 1, 'nur der Weg über den Router bleibt im Code');
  return Number(ways[0].split(' ')[5]);
});
async function peer() {
  const s = dgram.createSocket('udp4');
  await new Promise((r) => s.bind(0, LAN, r));
  const got = [];
  s.on('message', (m) => got.push(String(m)));
  return { s, got, port: s.address().port, send: (text, to) => new Promise((r) => s.send(text, to, LAN, r)) };
}

test('Router: sperrt, bis die eigene Seite gesendet hat, vergisst nach der Haltezeit und lässt sich trennen', async () => {
  const keep = 1000;
  const r = await createRouter({ keep, lan: LAN });
  const [host, guest] = await Promise.all([peer(), peer()]);
  try {
    const toHost = await port(await r.invite(await encodeCode({ kind: 'invite', id: 'abcd1234', sdp: sdp(host.port) })), 'invite');
    const toGuest = await port(await r.answer(await encodeCode({ kind: 'answer', id: 'abcd1234', sdp: sdp(guest.port) })), 'answer');
    await guest.send('zu früh', toHost); await sleep(60);
    assert.deepEqual(host.got, [], 'die Gastgeberin hat noch nichts gesendet');
    await host.send('hallo', toGuest); await sleep(60);
    assert.deepEqual(guest.got, ['hallo'], 'der Router des Gasts ist noch offen');
    await guest.send('jetzt', toHost); await sleep(60);
    assert.deepEqual(host.got, ['jetzt']);
    r.cut(true); await host.send('weg', toGuest); await sleep(60); r.cut(false);
    assert.deepEqual(guest.got, ['hallo'], 'getrennt kommt nichts an');
    await sleep(keep + 50);
    await guest.send('zu spät', toHost); await sleep(60);
    assert.deepEqual(host.got, ['jetzt'], 'nach der Haltezeit ist der Router wieder zu');
    assert.deepEqual(r.stats, { host: 2, guest: 3, dropped: 3 });
  } finally { r.close(); host.s.close(); guest.s.close(); }
});
