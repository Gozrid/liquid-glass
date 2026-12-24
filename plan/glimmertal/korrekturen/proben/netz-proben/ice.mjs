// Probe zu NETZ-01: eine Browserinstanz, eine Seite, zwei rohe RTCPeerConnection. Vermittler bildet BEIDE Router nach:
// ein Paket kommt nur herein, wenn von innen in den letzten HALTE Sekunden etwas an die Gegenseite hinausging.
import dgram from 'node:dgram'; import os from 'node:os';
import { launch, BASE, sleep, closeAll } from '../../../tests/lib.mjs';
const kind = process.argv[2] || 'chromium', delays = (process.argv[3] || '2,20,60').split(',').map(Number), variants = (process.argv[4] || 'V0,V1,V2,V3,V4').split(','), KEEP = Number(process.env.HALTE || 30) * 1000;
const LAN = Object.values(os.networkInterfaces()).flat().find((i) => i.family === 'IPv4' && !i.internal).address;
const pw = await import('../../../tests/node_modules/playwright/index.mjs');
const browser = kind === 'chromium' ? await launch() : await pw[kind].launch({ headless: true, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } });
const page = await browser.newPage(); await page.goto(`${BASE}/404.html`);
await page.evaluate(() => {
  window.S = {};
  const gather = (pc) => new Promise((r) => { if (pc.iceGatheringState === 'complete') r(); else pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && r()); });
  const cands = (sdp) => sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate:')).map((l) => l.slice(2));
  const strip = (sdp) => sdp.split(/\r?\n/).filter((l) => !/^a=(candidate|end-of-candidates)/.test(l)).join('\r\n');
  const ufrag = (sdp) => /a=ice-ufrag:(\S+)/.exec(sdp)[1];
  const mk = (x, n) => { const pc = new RTCPeerConnection(); x[n] = pc; x.log[n] = []; const t0 = performance.now(); const L = (s) => x.log[n].push(`${((performance.now() - t0) / 1000).toFixed(1)}:${s}`);
    pc.onconnectionstatechange = () => L(pc.connectionState); pc.oniceconnectionstatechange = () => L('ice-' + pc.iceConnectionState);
    const ch = pc.createDataChannel('r', { negotiated: true, id: 0 }); ch.onopen = () => { x.open[n] = true; L('OFFEN'); }; return pc; };
  const feed = (x, n, sdp, v) => { let k = 0; const list = cands(sdp), uf = ufrag(sdp);
    const go = () => { if (x.open[n] || x[n].signalingState === 'closed') return; k++;
      for (const c of list) { let t = c; if (v !== 'V2') { const f = c.split(' '); f[0] = `candidate:${100 + k}`; f[3] = String(Math.max(1, Number(f[3]) - k * 256)); t = f.join(' '); }
        x[n].addIceCandidate({ candidate: t, sdpMid: '0', sdpMLineIndex: 0, usernameFragment: uf }).catch((e) => { x.err[n] = String(e); }); } };
    if (v === 'V4') go(); x.iv.push(setInterval(go, 5000)); };
  window.offer = async (id) => { const x = S[id] = { log: {}, open: {}, err: {}, iv: [] }; const h = mk(x, 'h'); await h.setLocalDescription(await h.createOffer()); await gather(h); return h.localDescription.sdp; };
  window.answer = async (id, sdp, v) => { const x = S[id]; const g = mk(x, 'g'); await g.setRemoteDescription({ type: 'offer', sdp: v === 'V4' ? strip(sdp) : sdp }); await g.setLocalDescription(await g.createAnswer()); await gather(g); if (['V2', 'V3', 'V4'].includes(v)) feed(x, 'g', sdp, v); return g.localDescription.sdp; };
  window.accept = async (id, sdp, v) => { const x = S[id]; await x.h.setRemoteDescription({ type: 'answer', sdp: v === 'V4' ? strip(sdp) : sdp }); if (['V2', 'V3', 'V4'].includes(v)) feed(x, 'h', sdp, v); };
});
const udp = () => new Promise((r) => { const s = dgram.createSocket('udp4'); s.on('error', () => {}); s.bind(0, LAN, () => r(s)); });
const swap = (sdp, port) => { const ls = sdp.split(/\r?\n/); const c = ls.filter((l) => l.startsWith('a=candidate:')).map((l) => l.split(' ')).find((f) => f[2].toLowerCase() === 'udp' && f[4] === LAN && f[1] === '1'); const real = { a: c[4], p: Number(c[5]) }; const m = [...c]; m[5] = String(port); let put = false;
  return { real, sdp: ls.flatMap((l) => l.startsWith('a=candidate:') ? (put ? [] : (put = true, [m.join(' ')])) : [l]).join('\r\n') }; };
console.log(kind, browser.version(), `Router halten ${KEEP / 1000} s offen`);
await Promise.all(variants.flatMap((v) => delays.map(async (d) => { const id = `${v}-${d}`; try {
  const [hs, gs] = await Promise.all([udp(), udp()]); let hOut = -1e9, gOut = -1e9, gr = null;   // hs steht für die Gastgeberin, gs für den Gast
  const h = swap(await page.evaluate((i) => offer(i), id), hs.address().port); let g = null; let nG = 0, nH = 0;
  hs.on('message', (m, r) => { gOut = Date.now(); nG++; gr = r; if (Date.now() - hOut < KEEP) gs.send(m, h.real.p, h.real.a); });
  gs.on('message', (m) => { hOut = Date.now(); nH++; if (Date.now() - gOut < KEEP && g) hs.send(m, g.real.p, g.real.a); });
  g = swap(await page.evaluate(([i, s, w]) => answer(i, s, w), [id, h.sdp, v]), gs.address().port);
  await sleep(d * 1000); await page.evaluate(([i, s, w]) => accept(i, s, w), [id, g.sdp, v]); const t = Date.now();
  let ok = false; while (Date.now() - t < 30000 && !ok) { await sleep(200); ok = await page.evaluate((i) => S[i].open.h && S[i].open.g, id); }
  const x = await page.evaluate((i) => ({ log: S[i].log, err: S[i].err }), id);
  console.log(`${id.padEnd(8)} ${ok ? `offen nach ${((Date.now() - t) / 1000).toFixed(1)} s` : 'NICHT verbunden'} | Pakete Gast ${nG} Gastg. ${nH} | Gast ${x.log.g.join(' ')} | Gastg. ${x.log.h.join(' ')} ${JSON.stringify(x.err)}`);
  await page.evaluate((i) => { S[i].iv.forEach(clearInterval); S[i].h.close(); S[i].g.close(); }, id); hs.close(); gs.close(); } catch (e) { console.log(id, 'Fehler', String(e).slice(0, 300)); } })));
await closeAll(browser); process.exit(0);
