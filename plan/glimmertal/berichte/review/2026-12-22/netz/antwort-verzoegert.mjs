// NETZ: Wie lange darf der Weg des Antwortcodes durch den Messenger dauern? Nur net/peer.js, zwei Kontexte, viele Paare gleichzeitig.
//   GLIMMER_URL=http://127.0.0.1:8051 node …/antwort-verzoegert.mjs [chromium|firefox|webkit] [mdns]
import { launch, openContext, closeAll, BASE, sleep } from '../../../../tests/lib.mjs';
const kind = process.argv[2] || 'chromium';
const pw = await import('../../../../tests/node_modules/playwright/index.mjs');
const browser = kind === 'chromium' ? await launch() : await pw[kind].launch({ headless: true, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false, 'media.volume_scale': '0' } });
const ctx = await Promise.all([0, 1].map(() => browser.newContext()));
const [A, B] = await Promise.all(ctx.map((c) => c.newPage()));
for (const p of [A, B]) {
  await p.goto(`${BASE}/404.html`);
  await p.evaluate(async () => {
    const { createPeer } = await import('/assets/js/os/store/apps/glimmer/net/peer.js');
    window.peers = {}; window.log = {};
    window.mk = (k) => { const t0 = performance.now(); log[k] = []; peers[k] = createPeer({ onState: (s, i) => log[k].push([Math.round(performance.now() - t0), s, i?.code || i?.reason || '', i?.step || '']) }); return peers[k]; };
  });
}
console.log(kind, browser.version(), new Date().toISOString());
const delays = (process.argv[3] || '1,8,12,16,20,25,30,40,60,120').split(',').map(Number);
const out = await Promise.all(delays.map(async (d) => {
  try {
    const inv = await A.evaluate((k) => mk(k).createInvite(), d);
    const ans = await B.evaluate(([k, c]) => mk(k).join(c), [d, inv]);
    await sleep(d * 1000);
    const before = await B.evaluate((k) => ({ state: peers[k].state, failure: peers[k].failure }), d);
    const res = await A.evaluate(([k, c]) => peers[k].acceptAnswer(c).then(() => 'verbunden', (e) => `Fehler ${e.code}: ${e.message}`), [d, ans]);
    await sleep(500);
    return { sekunden: d, gastVorEinloesen: before.state, gastMeldung: before.failure?.message || '', ergebnis: res, gastVerlauf: await B.evaluate((k) => log[k], d) };
  } catch (e) { return { sekunden: d, fehler: String(e).slice(0, 300) }; }
}));
for (const o of out) console.log(JSON.stringify(o));
await closeAll(browser);
