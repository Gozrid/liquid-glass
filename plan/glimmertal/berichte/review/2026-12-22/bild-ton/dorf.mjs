// Lauf im Dorf bei Tag: Bewegungstakt von Bewohnern, Partnerin und Gesten; Zeichenaufrufe; Zuweisungen; Ton (Start, Unterbrechung, Pause); Größenänderung (Kontextverlust: verlust.mjs)
import { pairUp, dbg, cam, settled, snap, last, sleep, clock, frames, ses, TMP, L } from './start.mjs';
const P = await pairUp({ edit: (w) => { const a = Object.values(w.actors).sort((x, y) => x.slot - y.slot); a[0].pos = [2.5, 20, -30.5]; a[0].yaw = 0.3; a[1].pos = [0.5, 20, -33.5]; a[1].yaw = 2.6; } });
const { A, B } = P; console.log('Last', await last());
await clock(P, 23, 11); await settled(A); await sleep(500);
await dbg(A, (d) => { const o = d.stage.draw; d.stage.draw = (f) => { window.__f?.push({ t: performance.now(), a: f.actors.map((a) => [a.id, a.pos[0], a.pos[2], a.yaw, a.gesture?.age ?? null]) }); return o(f); }; });
await A.shot(`${TMP}/dorf-schulter.png`);
// --- Bewegungstakt
await dbg(B, (d) => d.gesture('wave')).catch(() => {}); 
await B.page.evaluate(() => { let y = 0; window.__sp = setInterval(() => { const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug; y += 0.03; d.look(y, 0); }, 16); });
await sleep(300);
const rows = await A.page.evaluate(() => new Promise((r) => { window.__f = []; setTimeout(() => { const f = window.__f; window.__f = null; r(f); }, 3000); }));
await B.page.evaluate(() => clearInterval(window.__sp));
const n = rows.length, T = (rows.at(-1).t - rows[0].t) / 1000, ch = {};
for (let i = 1; i < n; i++) for (const a of rows[i].a) { const p = rows[i - 1].a.find((q) => q[0] === a[0]); if (!p) continue; const c = ch[a[0]] ??= { pos: 0, yaw: 0, age: 0, maxStep: 0 }; const s = Math.hypot(a[1] - p[1], a[2] - p[2]); if (s > 1e-6) { c.pos++; c.maxStep = Math.max(c.maxStep, +s.toFixed(3)); } if (Math.abs(a[3] - p[3]) > 1e-6) c.yaw++; if (a[4] !== p[4]) c.age++; }
console.log(`Bilder ${n} in ${T.toFixed(2)} s = ${(n / T).toFixed(1)}/s; Änderungen je Figur:`); console.log(Object.entries(ch).map(([k, v]) => `  ${k} ${JSON.stringify(v)}`).join('\n'));
const gl = await A.page.evaluate(() => new Promise((r) => { const a = { ...window.__gl }; let i = 0; const f = () => (++i <= 30 ? requestAnimationFrame(f) : r(['draws', 'tris', 'uni', 'buf', 'bufBytes'].map((k) => k + ' ' + Math.round((window.__gl[k] - a[k]) / 30)).join(', '))); requestAnimationFrame(f); }));
console.log('Zeichenaufrufe je Bild im Dorf:', gl, '· Figuren', rows[0].a.length);
// --- Zuweisungen
const cdp = await A.page.context().newCDPSession(A.page); await cdp.send('HeapProfiler.enable');
const f0 = await dbg(A, (d) => d.frames()); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 4096, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
await sleep(6000); const { profile } = await cdp.send('HeapProfiler.stopSampling'); const fr = (await dbg(A, (d) => d.frames())) - f0;
let sum = 0; const by = {}; const walk = (x) => { sum += x.selfSize; const k = `${x.callFrame.url.split('/').pop()}:${x.callFrame.functionName || '(anonym)'}:${x.callFrame.lineNumber + 1}`; by[k] = (by[k] || 0) + x.selfSize; x.children.forEach(walk); }; walk(profile.head);
console.log(`Zuweisungen: ${(sum / fr / 1024).toFixed(0)} KB je Bild (${fr} Bilder), größte:`); console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `  ${(v / fr / 1024).toFixed(1)} KB ${k}`).join('\n'));
// --- Ton: erste Eingabe
await A.page.evaluate(() => { window.__long = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }); });
const box = await A.page.locator(`${L.WIN} .glim-play canvas`).first().boundingBox();
await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(3000);
const au = () => A.page.evaluate(() => { const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug.audio(); return { ctx: window.__gl.acs.map((c) => c.state), t: window.__gl.acs.map((c) => +c.currentTime.toFixed(2)), awake: d.awake, scheduled: d.music.scheduled, voices: d.music.voices, place: d.music.scene?.place }; });
console.log('Nach erstem Klick', JSON.stringify(await au()), 'lange Aufgaben ms', JSON.stringify(await A.page.evaluate(() => window.__long.splice(0))));
// Unterbrechung wie durch das System
await A.page.evaluate(() => window.__gl.acs[0].suspend()); await sleep(300); console.log('Unterbrochen', JSON.stringify(await au()));
await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await A.page.keyboard.press('KeyW'); await sleep(1500); console.log('Nach Klick und Taste', JSON.stringify(await au()));
await A.page.keyboard.press('Escape'); await sleep(400); await A.page.locator(`${L.WIN} .glim-panel [data-act="resume"]`).click().catch((e) => console.log('Menü', e.message.split('\n')[0])); await sleep(800); console.log('Nach Spielmenü auf/zu', JSON.stringify(await au()));
await A.page.evaluate(() => window.__gl.acs[0].resume()); await sleep(300);
// --- Größenänderung: Inhalt der Zeichenfläche beim Malen
const flash = await dbg(A, (d) => new Promise((r) => { const c = d.stage.canvas, out = []; const t = document.createElement('canvas'); t.width = t.height = 8; const x = t.getContext('2d', { willReadFrequently: true }); const probe = () => { x.clearRect(0, 0, 8, 8); x.drawImage(c, 0, 0, 8, 8); const p = x.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < p.length; i += 4) s += p[i] + p[i + 1] + p[i + 2]; return Math.round(s / 192) + '/' + p[3]; };
  let i = 0; const ro = new ResizeObserver(() => out.push('RO ' + c.width + ' ' + probe())); ro.observe(d.stage.el); const w = d.el.closest('.win'); const step = () => { out.push('Bild ' + c.width + ' ' + probe()); if (++i < 5) { w.style.setProperty('width', (1200 - i * 10) + 'px', 'important'); requestAnimationFrame(step); } else { ro.disconnect(); w.style.setProperty('width', '100vw', 'important'); r(out); } }; requestAnimationFrame(step); }));
console.log('Größenänderung (mittlere Helligkeit/Alpha beim Malen):\n  ' + flash.join('\n  '));
// --- Pause durch Verbindungsverlust
await B.page.close(); const paused = await L.stateIs(A, 'paused', 30000); const p1 = await au(); await sleep(4000); const p2 = await au(); console.log('Pause', paused, JSON.stringify(p1), JSON.stringify(p2));
await P.done();
