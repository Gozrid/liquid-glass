// Gegenprobe zu BILD-02: derselbe Weg Hof → Stollen einmal mit Musik, einmal mit Musik „aus“ (dann rechnet music.js keine Töne)
import { pairUp, dbg, settled, last, sleep, clock, L, Q } from './start.mjs';
for (const musik of [0.5, 0]) {
  const P = await pairUp({ edit: (w) => { const a = Object.values(w.actors).sort((x, y) => x.slot - y.slot); a[0].pos = [12.5, 20, -0.5]; } }); const { A } = P;
  await clock(P, 23, 11); await settled(A);
  await A.page.keyboard.press('Escape'); await sleep(500);
  const set = await A.page.evaluate(([s, v]) => { const r = [...document.querySelectorAll(s + ' .glim-panel button')].map((b) => b.dataset.act + ':' + b.textContent.trim()); window.__btn = r; return r; }, [L.WIN, musik]);
  if (musik === 0) { for (let i = 0; i < 5; i++) { const v = await dbg(A, (d) => d.audio().volume.music); if (v === 0) break; await A.page.evaluate((s) => [...document.querySelectorAll(s + ' .glim-panel button')].find((b) => /Musik/.test(b.textContent) || /music/.test(b.dataset.act || ''))?.click(), L.WIN); await sleep(200); } }
  await A.page.evaluate((s) => document.querySelector(s + ' .glim-panel [data-act="resume"]')?.click(), L.WIN); await sleep(500);
  const box = await A.page.locator(`${L.WIN} .glim-play canvas`).first().boundingBox(); await A.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await sleep(4000);
  await A.page.evaluate(() => { const d = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.play.debug; window.__gap = []; let l = performance.now(), pl = null; const f = () => { const n = performance.now(), now = d.audio().music.scene?.place; if (n - l > 40 || now !== pl) window.__gap.push([Math.round(n - l), pl === now ? now : pl + '→' + now]); pl = now; l = n; requestAnimationFrame(f); }; f(); });
  for (const t of [[17.5, 20, 1.5], [25.5, 13, 11.5], [8.5, 13, 11.5]]) await Q.go(A, t, { near: 1 }).catch((e) => console.log('Weg', e.message.slice(0, 160)));
  await sleep(2500); console.log('Last', await last(), 'Musik', JSON.stringify(await dbg(A, (d) => ({ v: d.audio().volume, ort: d.audio().music.scene?.place, geplant: d.audio().music.scheduled }))), 'Lücken > 40 ms', JSON.stringify(await A.page.evaluate(() => window.__gap)), musik === 0 ? '' : set.join(' | '));
  await P.done();
}
