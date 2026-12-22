// NETZ: Antwortcode mit Verzögerung einlösen, wenn das Netz der Gastgeberin (Router, Firewall) Pakete des Gasts erst durchlässt,
// nachdem sie selbst gesendet hat. Genau das ist die Lage über zwei Internetanschlüsse. Nachgebildet mit einem örtlichen UDP-Vermittler,
// keine fremden Dienste. Aufruf: GLIMMER_URL=http://127.0.0.1:8051 node …/antwort-hinter-nat.mjs [chromium|firefox] [Sekunden,…]
import dgram from 'node:dgram';
import os from 'node:os';
import { launch, closeAll, BASE, sleep, mod } from '../../../../tests/lib.mjs';
const { decodeCode, encodeCode } = await import(mod('glimmer/net/invite.js'));
const LAN = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal)?.address || '127.0.0.1';
const kind = process.argv[2] || 'chromium';
const pw = await import('../../../../tests/node_modules/playwright/index.mjs');
const browser = kind === 'chromium' ? await launch() : await pw[kind].launch({ headless: true, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } });
const ctx = await Promise.all([0, 1].map(() => browser.newContext()));
const [A, B] = await Promise.all(ctx.map((c) => c.newPage()));
// VARIANTE=1: Gegenprobe zum Vorschlag. „failed“ zählt beim Gast nicht, solange er auf das Einlösen wartet (nur im Prüfbrowser ersetzt).
if (process.env.VARIANTE) for (const c of ctx) await c.route('**/net/peer.js', async (route) => {
  const res = await route.fetch();
  const from = "if (state === 'open') lost(at); else fail(";
  const body = await res.text();
  if (!body.includes(from)) throw new Error('Stelle nicht gefunden');
  await route.fulfill({ response: res, body: body.replace(from, "if (state === 'open') lost(at); else if (at.role === 'guest' && at.step === 'answer' && s === 'failed') return; else fail(") });
});
for (const p of [A, B]) {
  await p.goto(`${BASE}/404.html`);
  await p.evaluate(async () => {
    const { createPeer } = await import('/assets/js/os/store/apps/glimmer/net/peer.js');
    window.peers = {}; window.log = {};
    window.mk = (k) => { const t0 = performance.now(); log[k] = []; peers[k] = createPeer({ onState: (s, i) => log[k].push([Math.round((performance.now() - t0) / 100) / 10, s, i?.code || i?.reason || '', i?.step || '']) }); return peers[k]; };
  });
}
const udp = () => new Promise((r) => { const s = dgram.createSocket('udp4'); s.on('error', () => {}); s.bind(0, LAN, () => r(s)); });
/** Erster UDP-Kandidat mit IPv4 → Adresse; alle Kandidaten durch einen auf den Vermittler ersetzen. */
function swap(sdp, port) {
  const lines = sdp.split('\r\n');
  const c = lines.filter((l) => l.startsWith('a=candidate:')).map((l) => l.split(' ')).find((f) => f[2].toLowerCase() === 'udp' && /^\d+\.\d+\.\d+\.\d+$/.test(f[4]) && f[4] === LAN);
  if (!c) throw new Error('kein Kandidat: ' + sdp);
  const real = { address: c[4], port: Number(c[5]) };
  const mine = [...c]; mine[4] = LAN; mine[5] = String(port);
  const out = []; let put = false;
  for (const l of lines) { if (l.startsWith('a=candidate:')) { if (!put) { out.push(mine.join(' ')); put = true; } } else out.push(l); }
  return { real, sdp: out.join('\r\n') };
}
console.log(kind, browser.version(), new Date().toISOString());
const delays = (process.argv[3] || '2,10,15,20,25,30,40,60,90').split(',').map(Number);
const out = await Promise.all(delays.map(async (d) => {
  const [hostSide, guestSide] = await Promise.all([udp(), udp()]);   // hostSide = „Adresse der Gastgeberin“, guestSide = „Adresse des Gasts“
  let open = false, dropped = 0;
  try {
    const inv = await decodeCode(await A.evaluate((k) => mk(k).createInvite(), d), { expect: 'invite' });
    const h = swap(inv.sdp, hostSide.address().port);
    let guestReal = null;
    hostSide.on('message', (m, r) => { guestReal = r; if (open) guestSide.send(m, h.real.port, h.real.address); else dropped++; });
    guestSide.on('message', (m) => { open = true; if (guestReal) hostSide.send(m, guestReal.port, guestReal.address); });
    const ans = await decodeCode(await B.evaluate(([k, c]) => mk(k).join(c), [d, await encodeCode({ kind: 'invite', id: inv.id, sdp: h.sdp })]), { expect: 'answer' });
    const g = swap(ans.sdp, guestSide.address().port);
    await sleep(d * 1000);
    const before = await B.evaluate((k) => ({ state: peers[k].state, failure: peers[k].failure }), d);
    const res = await A.evaluate(([k, c]) => peers[k].acceptAnswer(c).then(() => 'verbunden', (e) => `Fehler ${e.code}: ${e.message}`), [d, await encodeCode({ kind: 'answer', id: inv.id, sdp: g.sdp })]);
    await sleep(500);
    return { sekunden: d, gastVorEinloesen: before.state, gastMeldung: before.failure?.message || '', gastgeberin: res, verworfen: dropped, gastVerlauf: await B.evaluate((k) => log[k], d) };
  } catch (e) { return { sekunden: d, fehler: String(e).slice(0, 300) }; } finally { hostSide.close(); guestSide.close(); }
}));
for (const o of out) console.log(JSON.stringify(o));
await closeAll(browser);
process.exit(0);
