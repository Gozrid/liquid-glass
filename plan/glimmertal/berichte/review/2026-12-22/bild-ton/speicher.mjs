// Speicherverlauf: Kameraflug durch viele Teilstücke, mehrfaches Verlassen und Öffnen der Welt; danach stirbt der Netz-Worker
import { pairUp, dbg, cam, settled, last, sleep, clock, stateIs, Q, L } from './start.mjs';
const P = await pairUp(); const { A, B, id } = P; console.log('Last', await last());
const cdp = await A.page.context().newCDPSession(A.page); await cdp.send('HeapProfiler.enable');
const mem = async (label) => { await cdp.send('HeapProfiler.collectGarbage'); await sleep(200); await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); const w = await A.page.evaluate(() => ({ ctx: window.__gl.refs.filter((r) => r.deref()).length + '/' + window.__gl.refs.length, worker: window.__gl.workers.filter((r) => r.deref()).length + '/' + window.__gl.workers.length, ton: window.__gl.acs.map((c) => c.state).join(',') })); const s = await dbg(A, (d) => { const s = d.stats(); return { chunks: s.chunks, gpu: s.gpu, gpuKB: s.gpuBytes >> 10, cpuKB: s.cpuBytes >> 10 }; });
  console.log(label.padEnd(22), `Heap ${(h.usedSize / 1048576).toFixed(1)} MB, Puffer ${((h.backingStorageSize ?? 0) / 1048576).toFixed(1)} MB`, JSON.stringify(w), 'Worker laufend', A.page.workers().length, JSON.stringify(s)); };
await clock(P, 23, 12); await settled(A); await mem('Start');
for (let r = 1; r <= (process.argv[2] ?? 3); r++) {
  await cam(A, { eye: [70, 34, 0], yaw: 0, pitch: 0 });
  const g = await A.page.evaluate((sel) => new Promise((done) => { const d = document.querySelector(sel + ' .glim')._glimmer.session.play.debug; const gaps = []; let l = performance.now(), t0 = l, last = l; const f = () => { const n = performance.now(); gaps.push(n - last); last = n; const t = (n - t0) / 1000; const a = t * 0.35; window.__cam = { eye: [Math.cos(a) * 70, 34, Math.sin(a) * 70], yaw: -a + Math.PI, pitch: -0.2 }; if (t < 18) requestAnimationFrame(f); else { gaps.sort((x, y) => x - y); done({ bilder: gaps.length, p50: +gaps[gaps.length >> 1].toFixed(1), p99: +gaps[Math.floor(gaps.length * 0.99)].toFixed(1), max: +gaps.at(-1).toFixed(1), ueber25: gaps.filter((x) => x > 25).length }); } }; requestAnimationFrame(f); }), L.WIN);
  await settled(A); console.log('Flug 24 Blöcke/s', JSON.stringify(g)); await mem(`nach Flug ${r}`);
}
for (let r = 1; r <= 5; r++) {
  await A.page.evaluate(() => document.exitPointerLock?.()); await sleep(300); await Q.leave(A); await sleep(300); if (await stateIs(B, ['paused', 'playing'], 8000)) await Q.leave(B).catch((e) => console.log('B', e.message.slice(0, 80)));
  if (r === 1) await mem('Startmenü');
  await Q.openSaved(A, id); await Q.pair(A, B); const box = await A.page.locator(`${L.WIN} .glim-play canvas`).first().boundingBox(); await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(1500); await settled(A); await mem(`Öffnen ${r}`);
}
// Worker beenden, wie es ein Browser unter Speicherdruck tun kann
const before = await dbg(A, (d) => ({ mode: d.stats().mode, meshed: d.stats().meshed })); await A.page.evaluate(() => window.__gl.workers.map((r) => r.deref()).filter(Boolean).at(-1)?.terminate());
await cam(A, { eye: [-70, 34, 60], yaw: 1, pitch: -0.3 }); await sleep(8000); console.log('Worker beendet', JSON.stringify(before), JSON.stringify(await dbg(A, (d) => { const s = d.stats(); return { mode: s.mode, meshed: s.meshed, inFlight: s.inFlight, pending: s.pendingJobs, queued: s.queued, chunks: s.chunks }; })));
await P.done();
