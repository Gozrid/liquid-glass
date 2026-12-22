// Kontextverlust, Foto währenddessen, toter Worker, Größenänderung im Bildstrom des Browsers, gehende Bewohner, Ruckler durch Musik beim Betreten des Stollens
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { pairUp, dbg, settled, snap, last, sleep, clock, TMP, L, Q } from './start.mjs';
const P = await pairUp({ edit: (w) => { const a = Object.values(w.actors).sort((x, y) => x.slot - y.slot); a[0].pos = [12.5, 20, -0.5]; a[0].yaw = -1.6; a[1].pos = [0.5, 20, -33.5]; } });
const { A, B } = P; console.log('Last', await last());
await clock(P, 23, 7, 55); await settled(A);
// --- gehende Bewohner (ganzer Vormittag bis Arbeitsbeginn): Sprünge je Bild
await dbg(A, (d) => { const o = d.stage.draw; d.stage.draw = (f) => { window.__f?.push({ t: performance.now(), a: f.actors.filter((a) => /npc/.test(a.id)).map((a) => [a.id, ...a.pos]) }); return o(f); }; });
for (const [h, m] of [[8, 0], [9, 0], [18, 0]]) { await clock(P, 23, h, m); const w = await dbg(A, (d) => { const p = d.people(); return p.length + ' ' + JSON.stringify(p[0]); }); 
  const rows = await A.page.evaluate(() => new Promise((r) => { window.__f = []; setTimeout(() => { const f = window.__f; window.__f = null; r(f); }, 2500); }));
  const ch = {}; for (let i = 1; i < rows.length; i++) for (const a of rows[i].a) { const p = rows[i - 1].a.find((q) => q[0] === a[0]); const s = p ? Math.hypot(a[1] - p[1], a[3] - p[3]) : 0; if (s > 1e-6) { const c = ch[a[0]] ??= [0, 0]; c[0]++; c[1] = Math.max(c[1], +s.toFixed(3)); } } console.log(`${h}:${m} ${w} · Bilder ${rows.length} · bewegt [Bilder mit Sprung, größter Sprung]`, JSON.stringify(ch)); }
// --- Stollen: Musik wechselt, Bildlücken messen
const box = await A.page.locator(`${L.WIN} .glim-play canvas`).first().boundingBox(); await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(4000);
await A.page.evaluate(() => { const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug; window.__gap = []; let l = performance.now(), pl = null; const f = () => { const n = performance.now(); const now = d.audio().music.scene?.place; if (n - l > 40 || now !== pl) window.__gap.push([Math.round(n - l), pl === now ? now : pl + '→' + now]); pl = now; l = performance.now(); window.__g = requestAnimationFrame(f); }; f(); });
for (const t of [[17.5, 20, 1.5], [25.5, 13, 11.5], [8.5, 13, 11.5]]) await Q.go(A, t, { near: 1 }).catch((e) => console.log('Weg', e.message.slice(0, 200)));
await sleep(2500); console.log('Bildlücken > 40 ms und Ortswechsel', JSON.stringify(await A.page.evaluate(() => window.__gap)), JSON.stringify(await dbg(A, (d) => d.me().pos)));
await A.shot(`${TMP}/stollen-schulter.png`); await A.page.keyboard.press('KeyV'); await sleep(900); await A.shot(`${TMP}/stollen-ich.png`); await A.page.keyboard.press('KeyV');
// --- Größenänderung im Bildstrom
const cdp = await A.page.context().newCDPSession(A.page); const shots = []; cdp.on('Page.screencastFrame', (e) => { shots.push(e.data); cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, everyNthFrame: 1, maxWidth: 480 });
await A.page.evaluate((s) => new Promise((r) => { const w = document.querySelector(s); let i = 0; const f = () => { if (++i > 60) { w.style.setProperty('width', '100vw', 'important'); return r(); } if (i > 20) w.style.setProperty('width', 1280 - (i - 20) * 6 + 'px', 'important'); requestAnimationFrame(f); }; f(); }), L.WIN); await sleep(300); await cdp.send('Page.stopScreencast');
fs.rmSync(`${TMP}/cast`, { recursive: true, force: true }); fs.mkdirSync(`${TMP}/cast`); shots.forEach((s, i) => fs.writeFileSync(`${TMP}/cast/${String(i).padStart(3, '0')}.jpg`, Buffer.from(s, 'base64'))); console.log('Bildstrom', shots.length, 'Bilder; Bytes je Bild', shots.map((s) => Math.round(s.length / 1024)).join(' '));
// --- Kontextverlust
await A.page.setViewportSize({ width: 1280, height: 800 }); await settled(A); await sleep(300); await snap(A, 'verlust-vorher');
await dbg(A, (d) => { window.__lose = d.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }); await sleep(1500);
await A.shot(`${TMP}/verlust-waehrend.png`); console.log('Verlust', JSON.stringify(await dbg(A, (d) => { const s = d.stats(); return { v: s.contextLosses, chunks: s.chunks, frames: d.frames() }; })), 'Text im Bild:', await A.page.evaluate((s) => document.querySelector(s + ' .glim-hud')?.innerText.replace(/\s+/g, ' ').slice(0, 200), L.WIN));
await A.page.keyboard.press('KeyP').catch(() => {}); console.log('Foto während Verlust:', await dbg(A, (d) => Promise.race([d.stage.capture({ maxWidth: 200 }).then((b) => 'fertig ' + b?.size, (e) => 'abgelehnt ' + e.message), new Promise((r) => setTimeout(() => r('hängt nach 2 s'), 2000))])));
await dbg(A, () => window.__lose.restoreContext()); await sleep(3000); await settled(A); await snap(A, 'verlust-nachher'); console.log('Wieder da', JSON.stringify(await dbg(A, (d) => { const s = d.stats(); return { v: s.contextLosses, chunks: s.chunks, water: s.water, gpu: s.gpu, err: s.errors }; })));
await P.done();
