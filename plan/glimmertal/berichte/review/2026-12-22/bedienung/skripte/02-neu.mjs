// Erste Minute einer neuen Welt: Was steht im Bild, auf jeder Geräteklasse? Dazu das Spielmenü (Esc / Menüfläche).
import { launch, closeAll, sleep, partie, messen, kurz, GERAETE, WIN, text, dbg } from './hilfen.mjs';
const b = await launch();
try {
  const [A, B] = await partie(b, { welt: process.argv[2] === 'muster' ? (await import('./hilfen.mjs')).MUSTER : 'neu' });
  const tag = process.argv[2] || 'neu';
  await sleep(3000);
  for (const g of ['gross', 'klein']) { await A.page.setViewportSize(GERAETE[g]); await sleep(1200); await A.shot(`${tag}-hud-${g}`); console.log(`\n== ${g}\n` + kurz(await messen(A))); }
  console.log('TEXT A:', await text(A));
  for (const g of ['quer', 'hoch', 'handy', 'handyquer']) { const { width, height } = GERAETE[g]; await B.page.setViewportSize({ width, height }); await sleep(1500); await B.shot(`${tag}-hud-${g}`); const m = await messen(B); console.log(`\n== ${g} coarse=${m.coarse}\n` + kurz(m)); if (g === 'quer') console.log(m.flaechen.map((f) => `${f.act}:${f.w}×${f.h}@${f.x},${f.y}${f.frei ? '' : ' VERDECKT'}`).join(' · ')); }
  console.log('TEXT B:', await text(B));
  await A.page.keyboard.press('Escape'); await sleep(600); await A.shot(`${tag}-menue`); console.log('MENÜ:', await A.page.evaluate((w) => document.querySelector(`${w} .glim-over`)?.innerText, WIN));
  console.log(A.logs.slice(0, 8), B.logs.slice(0, 8));
} catch (e) { console.log('FEHLER', e.message.slice(0, 600)); }
await closeAll(b);
process.exit(0);
