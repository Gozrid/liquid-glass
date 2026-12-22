// NETZ: wie sichern-rennen, aber mit der Musterwelt der Vollversion, dazu Vorgängerbelege und gemeinsamer Kopf auf beiden Geräten.
import fs from 'node:fs';
import { pair, ses, sleep, closeAll, connect, stateIs } from './hilfen.mjs';
const file = new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url);
const { browser, A, B } = await pair({ join: false });
await A.page.click('.glim-lobby [data-act="back"]'); await stateIs(A, 'menu');
const id = await ses(A, async (s, t) => { const l = await s.library(); await l.importWorld(t); return (await l.list()).find((w) => w.name !== 'Probe').worldId; }, fs.readFileSync(file, 'utf8'));
await ses(A, (s, w) => s.openWorld(w), id); console.log('verbunden', JSON.stringify(await connect(A, B))); await sleep(2500);
await B.page.evaluate(() => { const s = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session; let n = 0; setInterval(() => { const d = s.play?.debug; if (!d || d.pending()) return; const bar = d.bar(); d.request('inventory.bar', { bar: [...bar.slice(1), bar[0]] }); }, 150); });
const proof = async (s) => ({ belege: (await s.net.store.ancestors(999)).length, gemeinsam: s.net.store.confirmed()?.rev ?? null });
let bad = 0, lostA = 0, lostB = 0, last = [await ses(A, proof), await ses(B, proof)];
for (let i = 0; i < 60; i++) {
  const ok = await ses(A, (s) => s.saveTogether()); if (!ok) bad++; await sleep(120 + Math.random() * 150);
  const now = [await ses(A, proof), await ses(B, proof)];
  if (now[0].belege < last[0].belege) { lostA++; console.log('Sicherung', i, 'Gastgeberin verliert Verlauf', JSON.stringify(last[0]), '→', JSON.stringify(now[0])); }
  if (now[1].belege < last[1].belege) { lostB++; console.log('Sicherung', i, 'Gast verliert Verlauf', JSON.stringify(last[1]), '→', JSON.stringify(now[1])); }
  last = now;
}
console.log(`60 Sicherungen, Gast handelt alle 150 ms: ${bad} mal „Stände stimmen nicht überein“, Verlauf verloren: Gastgeberin ${lostA}, Gast ${lostB}`);
console.log([...new Set([...A.logs, ...B.logs])].map((l) => l.split('\n')[0]).slice(0, 6).join('\n'));
await closeAll(browser); process.exit(0);
