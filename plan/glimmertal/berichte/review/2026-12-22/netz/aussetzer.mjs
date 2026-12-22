// NETZ: Kurzer Netzausfall in der laufenden Verbindung (WLAN-Wechsel, Router). Nur net/peer.js, örtlicher UDP-Vermittler verwirft N Sekunden alles.
import dgram from 'node:dgram';
import os from 'node:os';
import { launch, closeAll, BASE, sleep, mod } from '../../../../tests/lib.mjs';
const { decodeCode, encodeCode } = await import(mod('glimmer/net/invite.js'));
const LAN = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address || '127.0.0.1';
const browser = await launch();
const [A, B] = await Promise.all((await Promise.all([0, 1].map(() => browser.newContext()))).map((c) => c.newPage()));
const LOST = process.env.LOST ? Number(process.env.LOST) : null;
for (const p of [A, B]) {
  await p.goto(`${BASE}/404.html`);
  await p.evaluate(async (lost) => {
    const { createPeer } = await import('/assets/js/os/store/apps/glimmer/net/peer.js');
    window.peers = {}; window.log = {}; window.zero = {}; window.got = {};
    window.mk = (k) => { log[k] = []; got[k] = 0; peers[k] = createPeer({ ...(lost ? { timeouts: { lost } } : {}), onMessage: () => { got[k]++; }, onState: (s, i) => log[k].push([zero[k] ? Math.round((performance.now() - zero[k]) / 100) / 10 : 'Aufbau', s, i?.reason || '']) }); return peers[k]; };
  }, LOST);
}
const udp = () => new Promise((r) => { const s = dgram.createSocket('udp4'); s.on('error', () => {}); s.bind(0, LAN, () => r(s)); });
function swap(sdp, port) {
  const lines = sdp.split('\r\n');
  const c = lines.filter((l) => l.startsWith('a=candidate:')).map((l) => l.split(' ')).find((f) => f[2].toLowerCase() === 'udp' && f[4] === LAN);
  const real = { address: c[4], port: Number(c[5]) }; const mine = [...c]; mine[5] = String(port); let put = false;
  return { real, sdp: lines.flatMap((l) => (l.startsWith('a=candidate:') ? (put ? [] : (put = true, [mine.join(' ')])) : [l])).join('\r\n') };
}
const out = await Promise.all((process.argv[2] || '3,5,6,7,8,10,15').split(',').map(Number).map(async (d) => {
  const [hs, gs] = await Promise.all([udp(), udp()]); let block = false, gr = null;
  const inv = await decodeCode(await A.evaluate((k) => mk(k).createInvite(), d), { expect: 'invite' });
  const h = swap(inv.sdp, hs.address().port);
  hs.on('message', (m, r) => { gr = r; if (!block) gs.send(m, h.real.port, h.real.address); });
  gs.on('message', (m) => { if (gr && !block) hs.send(m, gr.port, gr.address); });
  const ans = await decodeCode(await B.evaluate(([k, c]) => mk(k).join(c), [d, await encodeCode({ kind: 'invite', id: inv.id, sdp: h.sdp })]), { expect: 'answer' });
  const g = swap(ans.sdp, gs.address().port);
  await A.evaluate(([k, c]) => peers[k].acceptAnswer(c), [d, await encodeCode({ kind: 'answer', id: inv.id, sdp: g.sdp })]);
  await sleep(1500);
  for (const p of [A, B]) await p.evaluate((k) => { zero[k] = performance.now(); setInterval(() => peers[k].send('reliable', { t: 1 }), 200); }, d);
  block = true; await sleep(d * 1000); block = false; await sleep(9000);
  const r = { ausfall: d, gastgeberin: await A.evaluate((k) => [peers[k].state, log[k].filter((x) => x[0] !== 'Aufbau'), got[k]], d), gast: await B.evaluate((k) => [peers[k].state, log[k].filter((x) => x[0] !== 'Aufbau'), got[k]], d) };
  hs.close(); gs.close(); return r;
}));
console.log(LOST ? `Nachfrist ${LOST} ms` : 'Nachfrist wie ausgeliefert (3000 ms)'); for (const o of out) console.log(JSON.stringify(o));
await closeAll(browser); process.exit(0);
