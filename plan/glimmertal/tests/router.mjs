// router.mjs — zwei nachgebildete Internet-Router zwischen Gastgeberin und Gast, nur mit örtlichen UDP-Anschlüssen (keine fremden Dienste).
//
// Jede Seite bekommt eine „öffentliche“ Adresse. Wie bei echten Anschlüssen kommt dort ein Paket nur herein, wenn von innen in den
// letzten `keep` ms etwas an die Gegenseite hinausging. Genau daran scheiterte der Codetausch über zwei Internetanschlüsse (NETZ-01).
// Die Codes laufen durch invite() und answer(): Sie ersetzen alle Verbindungswege darin durch die Adresse des Routers.
//
// createRouter({ keep = 30000, lan }) → Promise<{ invite(code), answer(code), cut(an), stats, close() }>
//   invite(code) → Promise<Code>   Einladung der Gastgeberin, wie der Gast sie erhält
//   answer(code) → Promise<Code>   Antwort des Gasts, wie die Gastgeberin sie erhält
//   cut(true | false)              trennt die Leitung und schließt sie wieder an
//   stats → { host, guest, dropped }   Pakete, die Gastgeberin und Gast losgeschickt haben, und die davon verworfenen
import dgram from 'node:dgram';
import { mod } from './lib.mjs';

const { decodeCode, encodeCode } = await import(mod('glimmer/net/invite.js'));

/**
 * Die IPv4-Adresse, über die dieser Rechner ins Netz geht. Browser bieten genau diese an, auch bei WLAN und Kabel zugleich.
 * `connect` fragt nur die Wegetabelle, es geht kein Paket hinaus. Die Schleife 127.0.0.1 bieten Browser nicht als Weg an.
 */
export const lanAddress = () => new Promise((resolve) => {
  const s = dgram.createSocket('udp4');
  const done = (address) => { s.close(); resolve(address); };
  s.once('error', () => done(null));
  s.connect(9, '192.0.2.1', () => done(s.address().address));
});

/** Ersetzt alle Verbindungswege durch einen einzigen mit dem Anschluss `port` → { real, sdp }, real = wirkliche Adresse des Browsers. */
export function reroute(sdp, lan, port) {
  const lines = sdp.split(/\r?\n/);
  const way = lines.filter((l) => l.startsWith('a=candidate:')).map((l) => l.split(' ')).find((f) => f[1] === '1' && f[2].toLowerCase() === 'udp' && f[4] === lan);
  if (!way) throw new Error(`Der Code enthält keinen UDP-Weg über ${lan}:\n${sdp}`);
  const mine = [...way];
  mine[5] = String(port);
  let put = false;
  const out = lines.flatMap((l) => {
    if (!l.startsWith('a=candidate:')) return [l];
    if (put) return [];
    put = true;
    return [mine.join(' ')];
  });
  return { real: { address: way[4], port: Number(way[5]) }, sdp: out.join('\r\n') };
}

const udp = (address) => new Promise((resolve, reject) => {
  const s = dgram.createSocket('udp4');
  s.once('error', reject);
  s.bind(0, address, () => { s.off('error', reject); s.on('error', () => {}); resolve(s); });
});

export async function createRouter({ keep = 30000, lan = null } = {}) {
  lan ??= await lanAddress();
  if (!lan) throw new Error('Kein Netz: Der Router braucht eine IPv4-Adresse außer 127.0.0.1.');
  const stats = { host: 0, guest: 0, dropped: 0 };
  // Der Anschluss `host` steht für die öffentliche Adresse der Gastgeberin: Dorthin schickt der Gast. `guest` umgekehrt.
  const side = { host: { socket: await udp(lan), real: null, sent: -Infinity }, guest: { socket: await udp(lan), real: null, sent: -Infinity } };
  let off = false;
  const wire = (from, to) => side[to].socket.on('message', (packet) => {
    const now = Date.now();
    stats[from] += 1;
    side[from].sent = now;                                        // öffnet den eigenen Router für Antworten der Gegenseite
    if (off || !side[to].real || now - side[to].sent >= keep) { stats.dropped += 1; return; }
    side[from].socket.send(packet, side[to].real.port, side[to].real.address);
  });
  wire('guest', 'host');
  wire('host', 'guest');
  const pass = (kind, who) => async (code) => {
    const { id, sdp } = await decodeCode(code, { expect: kind });
    const r = reroute(sdp, lan, side[who].socket.address().port);
    side[who].real = r.real;
    return encodeCode({ kind, id, sdp: r.sdp });
  };
  return {
    stats,
    invite: pass('invite', 'host'),
    answer: pass('answer', 'guest'),
    cut(on) { off = !!on; },
    close() { for (const s of Object.values(side)) { try { s.socket.close(); } catch { /* schon zu */ } } },
  };
}
