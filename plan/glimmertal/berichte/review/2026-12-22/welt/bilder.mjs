// node bilder.mjs '[["name",seed,[x,y,z],[zielx,ziely,zielz],minute?]…]'   kopflos, stumm
import { openProfile, assertServer, sleep, BASE } from '../../../../tests/lib.mjs'; import { writeFileSync } from 'node:fs';
await assertServer(); const list = JSON.parse(process.argv[2]); const p = await openProfile('review-welt-bild', { fresh: true, headless: true }); let cur = null;
try { for (const [name, seed, from, to, minute] of list) {
  if (cur !== seed) { await p.page.goto(`${BASE}/plan/glimmertal/berichte/review/2026-12-22/welt/bild.html?seed=${seed}`); await p.page.waitForFunction(() => window.bild, null, { timeout: 60000 }); cur = seed; }
  const d = to.map((v, i) => v - from[i] - (i === 1 ? 1.62 : 0)); await p.page.evaluate(([a, y, q, m]) => window.bild.place(a, y, q, m), [from, Math.atan2(-d[0], -d[2]), Math.atan2(d[1], Math.hypot(d[0], d[2])), minute ?? 720]);
  await sleep(300); await p.page.waitForFunction(() => { const s = window.bild.stage.stats(); return s.pendingJobs === 0 && s.queued === 0 && s.triangles > 0; }, null, { timeout: 90000 }); await sleep(300);
  const png = await p.page.evaluate(async () => { const b = await window.bild.stage.capture({ maxWidth: 960 }); return [...new Uint8Array(await b.arrayBuffer())]; }); writeFileSync(new URL(`./${name}.png`, import.meta.url), Buffer.from(png)); console.log(name);
} } finally { await p.ctx.close(); }
