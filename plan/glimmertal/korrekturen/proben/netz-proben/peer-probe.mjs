// Probe zu NETZ-01 und NETZ-04 mit dem Entwurf aus patch.mjs. Eine Browserinstanz, eine Seite, beide Router nachgebildet.
// node peer-probe.mjs <browser> einloesen 2,60,300   · Antwortcode nach N s einlösen
// node peer-probe.mjs <browser> schlaf 60,120        · Gast hält 3 s nach der Antwort an (kein Zeitgeber), wacht 20 s nach dem Einlösen auf
// FEED=1000 MEHR=3: Nachschub jede Sekunde, drei tote Wege zusätzlich (Dauerlast wie 15 Minuten Warten)
// node peer-probe.mjs <browser> ausfall 10,30,60,100 · laufende Verbindung, N s kommt nichts durch; danach muss jede Nachricht ankommen
import dgram from 'node:dgram'; import os from 'node:os'; import fs from 'node:fs';
import { launch, BASE, sleep, closeAll, mod, APPS } from '../../../tests/lib.mjs'; import { patch } from './patch.mjs';
const { decodeCode, encodeCode } = await import(mod('glimmer/net/invite.js'));
const [, , kind = 'chromium', what = 'einloesen', list = '2,60'] = process.argv; const KEEP = Number(process.env.HALTE || 30) * 1000;
const LAN = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal).address;
const pw = await import('../../../tests/node_modules/playwright/index.mjs');
const browser = kind === 'chromium' ? await launch() : await pw[kind].launch({ headless: true, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } });
const page = await browser.newPage(); const src = fs.readFileSync(`${APPS}/glimmer/net/peer.js`, 'utf8');
if (!process.env.ALT) await page.route('**/net/peer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: patch(src) }));
await page.goto(`${BASE}/404.html`);
await page.evaluate(async (feed) => {
  window.P = {}; window.log = {}; window.got = {}; window.halt = {}; const real = window.setTimeout.bind(window); let ctx = null;
  window.setTimeout = (f, ms, ...a) => { const me = ctx; const run = () => { if (me && halt[me]) { real(run, 200); return; } const old = ctx; ctx = me; try { f(...a); } finally { ctx = old; } }; return real(run, ms); };
  const { createPeer } = await import('/assets/js/os/store/apps/glimmer/net/peer.js');
  window.as = (k, fn) => { const old = ctx; ctx = k; try { return fn(); } finally { ctx = old; } };
  window.mk = (k) => { const t0 = performance.now(); log[k] = []; got[k] = []; return P[k] = as(k, () => createPeer({ timeouts: feed ? { feed } : {}, onMessage: (c, m) => got[k].push(m.n), onState: (s, i) => log[k].push(`${((performance.now() - t0) / 1000).toFixed(1)}:${s}${i?.code || i?.reason ? '(' + (i.code || i.reason) + ')' : ''}`) })); };
}, Number(process.env.FEED || 0));
const udp = () => new Promise((r) => { const s = dgram.createSocket('udp4'); s.on('error', () => {}); s.bind(0, LAN, () => r(s)); });
const swap = (sdp, port) => { const ls = sdp.split(/\r?\n/); const c = ls.filter((l) => l.startsWith('a=candidate:')).map((l) => l.split(' ')).find((f) => f[2].toLowerCase() === 'udp' && f[4] === LAN && f[1] === '1'); const m = [...c]; m[5] = String(port); let put = false;
  return { real: { a: c[4], p: Number(c[5]) }, sdp: ls.flatMap((l) => l.startsWith('a=candidate:') ? (put ? [] : (put = true, [m.join(' '), ...Array.from({ length: Number(process.env.MEHR || 0) }, (_, i) => { const x = [...m]; x[0] = `a=candidate:${900 + i}`; x[3] = String(Number(m[3]) - 7 - i); x[5] = String(9 + i); return x.join(' '); })])) : [l]).join('\r\n') }; };
console.log(kind, browser.version(), what, process.env.ALT ? 'AUSGELIEFERT' : 'ENTWURF', `Router halten ${KEEP / 1000} s`);
await Promise.all(list.split(',').map(Number).map(async (d) => { try {
  const [hs, gs] = await Promise.all([udp(), udp()]); let hOut = -1e9, gOut = -1e9, gr = null, g = null, block = false; const A = `h${d}`, B = `g${d}`;
  const inv = await decodeCode(await page.evaluate((k) => mk(k).createInvite(), A), { expect: 'invite' }); const h = swap(inv.sdp, hs.address().port);
  hs.on('message', (m) => { gOut = Date.now(); if (!block && Date.now() - hOut < KEEP) gs.send(m, h.real.p, h.real.a); });
  gs.on('message', (m) => { hOut = Date.now(); if (!block && g && Date.now() - gOut < KEEP) hs.send(m, g.real.p, g.real.a); });
  const ans = await decodeCode(await page.evaluate(([k, c]) => as(k, () => mk(k).join(c)), [B, await encodeCode({ kind: 'invite', id: inv.id, sdp: h.sdp })]), { expect: 'answer' }); g = swap(ans.sdp, gs.address().port);
  if (what === 'schlaf') { await sleep(3000); await page.evaluate((k) => { halt[k] = true; }, B); }
  await sleep((what === 'ausfall' ? 1 : d) * 1000); const t = Date.now(); if (what === 'schlaf') setTimeout(() => page.evaluate((k) => { halt[k] = false; }, B), 20000);
  const res = await page.evaluate(([k, c]) => P[k].acceptAnswer(c).then(() => 'verbunden', (e) => e.code), [A, await encodeCode({ kind: 'answer', id: inv.id, sdp: g.sdp })]); let extra = `${((Date.now() - t) / 1000).toFixed(1)} s nach dem Einlösen`;
  if (what === 'ausfall') { await page.evaluate(([x, y]) => { let n = 0; window['iv' + x] = setInterval(() => { P[x].send('reliable', { n }); P[y].send('reliable', { n: n++ }); }, 100); }, [A, B]); await sleep(1500); block = true; await sleep(d * 1000); block = false; const t1 = Date.now(); const n0 = await page.evaluate((k) => got[k].length, B);
    let back = null; while (Date.now() - t1 < 45000 && back === null) { await sleep(200); if (await page.evaluate((k) => got[k].length, B) > n0) back = Date.now() - t1; } await sleep(1500);
    const r = await page.evaluate(([x, y]) => { clearInterval(window['iv' + x]); return [x, y].map((k) => ({ n: got[k].length, luecke: got[k].some((v, i) => v !== i) })); }, [A, B]); extra += `; Ausfall ${d} s, wieder da nach ${back === null ? 'NIE' : (back / 1000).toFixed(1) + ' s'}, ${JSON.stringify(r)}`; }
  await sleep(300); const L = await page.evaluate((ks) => ks.map((k) => log[k].join(' ')), [A, B]); console.log(`${String(d).padStart(4)} s: ${res}, ${extra} | Gastgeberin ${L[0]} | Gast ${L[1]}`);
  await page.evaluate((ks) => ks.forEach((k) => P[k].close()), [A, B]); await sleep(400); hs.close(); gs.close(); } catch (e) { console.log(d, 'Fehler', String(e).slice(0, 400)); } }));
await closeAll(browser); process.exit(0);
