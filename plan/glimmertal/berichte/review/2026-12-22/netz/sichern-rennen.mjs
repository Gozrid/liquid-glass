// NETZ: Gemeinsam sichern, während das Gastgerät weiterarbeitet (Gast schickt laufend Wünsche, die Gastgeberin sichert 25-mal).
import { pair, ses, sleep, closeAll } from './hilfen.mjs';
const { browser, A, B, c } = await pair({ name: 'Rennen' });
console.log('verbunden', JSON.stringify(c));
await sleep(2500);
for (const every of [0, 120, 250]) {
  await B.page.evaluate((ms) => {
    const s = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session;
    clearInterval(window.__t); if (!ms) return;
    let n = 0; window.__t = setInterval(() => { const d = s.play?.debug; if (!d || d.pending()) return; const bar = d.bar(); d.request('inventory.bar', { bar: n++ % 2 ? bar : [...bar.slice(1), bar[0]] }); }, ms);
  }, every);
  await sleep(500);
  const res = []; const spur = [];
  for (let i = 0; i < 25; i++) {
    res.push(await ses(A, async (s) => {
      const t0 = performance.now(); const ok = await s.saveTogether();
      return { ok, ms: Math.round(performance.now() - t0), text: document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent || '' };
    }));
    spur.push(await ses(A, async (s) => (await s.net.store.ancestors(99)).length)); await sleep(150 + Math.random() * 120);
  }
  console.log('  Vorgängerbelege der Gastgeberin nach jeder Sicherung:', spur.join(' '));
  const bad = res.filter((r) => !r.ok);
  console.log(`Gast ${every ? `handelt alle ${every} ms` : 'ruht'}: ${res.length - bad.length} von ${res.length} gesichert, Dauer ${Math.min(...res.map((r) => r.ms))}–${Math.max(...res.map((r) => r.ms))} ms`, bad.length ? `Meldung bei Fehlschlag: „${[...new Set(bad.map((r) => r.text))].join('“ „')}“` : '');
}
await B.page.evaluate(() => clearInterval(window.__t)); await sleep(500);
const read = (s) => s.play.debug.sim.readState();
const [x, y] = [await ses(A, read), await ses(B, read)];
const beleg = async (s) => ({ belege: (await s.net.store.ancestors(99)).length, gemeinsam: s.net.store.confirmed()?.rev ?? null, rev: s.net.store.status().rev });
console.log('Speicher danach: Gastgeberin', JSON.stringify(await ses(A, beleg)), 'Gast', JSON.stringify(await ses(B, beleg)));
const strip = (z) => JSON.stringify({ ...z });
console.log('Bestätigte Stände danach gleich:', strip(x) === strip(y), x.rev, y.rev);
console.log('Konsole', JSON.stringify([...new Set([...A.logs, ...B.logs])].slice(0, 6)));
await closeAll(browser); process.exit(0);
