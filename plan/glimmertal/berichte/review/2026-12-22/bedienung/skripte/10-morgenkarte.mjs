// Morgenkarte, während eine Lauftaste gehalten wird (mit Tastenwiederholung): Wie lange steht sie?
import { launch, closeAll, sleep, partie, WIN, dbg } from './hilfen.mjs';
const b = await launch();
try {
  const [A] = await partie(b, { a: 'gross', b: 'quer' });
  await A.page.evaluate((w) => { window.__m = []; new MutationObserver((l) => { for (const m of l) { for (const n of m.addedNodes) if (n.dataset?.glimSummary !== undefined || n.querySelector?.('[data-glim-summary]')) window.__m.push(['da', performance.now()]); for (const n of m.removedNodes) if (n.dataset?.glimSummary !== undefined || n.querySelector?.('[data-glim-summary]')) window.__m.push(['weg', performance.now()]); } }).observe(document.querySelector(`${w} .glim`), { subtree: true, childList: true }); }, WIN);
  for (const halten of [false, true]) {
    await dbg(A, async (d) => { window.__m.length = 0; const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day + 1, 6, 0) - 30); });
    const t0 = Date.now(); while (Date.now() - t0 < 16000) { if (halten) await A.page.keyboard.down('KeyA'); await sleep(33); }
    if (halten) await A.page.keyboard.up('KeyA');
    console.log(halten ? 'Taste gehalten:' : 'keine Taste:', JSON.stringify(await A.page.evaluate(() => window.__m.map(([a, t], i, l) => i ? `${a} nach ${Math.round(t - l[i - 1][1])} ms` : a))));
  }
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b); process.exit(0);
