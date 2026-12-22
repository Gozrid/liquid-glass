// Karte im Tagebuch, während die andere läuft: Wie viele Klicks und Berührungen kommen an? Dann Morgenkarte bei
// eingefangenem Zeiger und Figuren-Editor beim Sichern der anderen.
import { launch, closeAll, sleep, partie, WIN, MUSTER, dbg } from './hilfen.mjs';
const b = await launch();
const pos = (p) => dbg(p, (d) => d.me().pos.map((v) => +v.toFixed(2)));
const open = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view], ${w} [data-glim-summary], ${w} .glim-credits, ${w} .glim-av`)].filter((n) => n.dataset.open === 'true' || (n.dataset.open === undefined && n.getClientRects().length)).map((n) => n.dataset.view || n.className), WIN);
const zaehler = (p) => p.page.evaluate(() => { window.__k = []; document.addEventListener('click', (e) => window.__k.push(e.target.closest?.('[data-key]')?.dataset.key ?? 'daneben'), true); });
const lauf = async (p, an) => {
  if (an) { await dbg(p, (d) => { window.__dreh = setInterval(() => d.look((performance.now() / 700) % 6.28, 0), 50); }); await p.page.keyboard.down('KeyW'); }
  else { await p.page.keyboard.up('KeyW'); await dbg(p, () => clearInterval(window.__dreh)); }
};
const karte = async (p) => { await p.page.locator(`${WIN} [data-view="journal"] [data-key="tab-map"]`).click(); await sleep(400); };
async function quote(p, key, n, halten) {
  let ok = 0;
  const cdp = p.touch ? await p.ctx.newCDPSession(p.page) : null;
  for (let i = 0; i < n; i++) {
    if (!await p.page.locator(`${WIN} [data-view="journal"] [data-key="${key}"]`).count()) await karte(p);
    const at = await p.page.evaluate(([w, k]) => { const e = document.querySelector(`${w} [data-view="journal"] [data-key="${k}"]`); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); window.__k.length = 0; return [r.x + r.width / 2, r.y + r.height / 2]; }, [WIN, key]);
    if (cdp) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at[0], y: at[1] }] }); await sleep(halten); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    else { await p.page.mouse.move(...at); await p.page.mouse.down(); await sleep(halten); await p.page.mouse.up(); }
    await sleep(180);
    if (await p.page.evaluate((k) => window.__k.includes(k), key)) ok++;
  }
  return `${ok}/${n}`;
}
try {
  const [A, B] = await partie(b, { a: 'gross', b: 'quer', welt: MUSTER });
  await zaehler(A); await zaehler(B);
  await A.page.keyboard.press('KeyJ'); await sleep(700); await karte(A);
  for (const ms of [80, 150]) console.log(`Maus ${ms} ms, andere steht: map-here`, await quote(A, 'map-here', 20, ms));
  await lauf(B, true); await sleep(500); const q = await pos(B); await sleep(500); console.log('B', q, await pos(B));
  for (const ms of [40, 80, 150, 250]) console.log(`Maus ${ms} ms, andere läuft: map-here`, await quote(A, 'map-here', 20, ms));
  console.log('Maus 150 ms, andere läuft: Reiter', await quote(A, 'tab-map', 20, 150), '· umbenennen', await quote(A, 'map-rename-m212', 20, 150));
  await lauf(B, false); await A.page.keyboard.press('Escape'); await sleep(400);
  await B.page.locator(`${WIN} .glim-hud-journal`).tap(); await sleep(700); await karte(B);
  console.log('Finger 100 ms, andere steht:', await quote(B, 'map-here', 20, 100));
  await lauf(A, true); await sleep(500); console.log('A', await pos(A));
  for (const ms of [60, 100, 150]) console.log(`Finger ${ms} ms, andere läuft:`, await quote(B, 'map-here', 20, ms));
  await lauf(A, false);
  await B.page.locator(`${WIN} [data-view="journal"] [data-key="close"]`).tap(); await sleep(400);
  console.log('--- Figuren-Editor');
  await A.page.keyboard.press('Escape'); await sleep(400); await A.page.locator(`${WIN} .glim-over [data-act="avatar"]`).click(); await sleep(900);
  await A.shot('avatar-gross'); console.log('offen', await open(A));
  await B.page.locator(`${WIN} button[data-act="menu"]`).first().tap(); await sleep(500);
  await B.page.locator(`${WIN} .glim-over [data-act="save"]`).tap(); await sleep(2500);
  console.log('nach Sichern der anderen:', await open(A)); await A.shot('avatar-nach-sichern');
  await A.page.keyboard.press('Escape'); await sleep(300); if (await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).isVisible().catch(() => false)) await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).click();
  console.log('--- Morgenkarte');
  await A.page.locator(`${WIN} .glim-play canvas[aria-label="Spielwelt"]`).click({ position: { x: 500, y: 300 } }); await sleep(800);
  console.log('Zeiger eingefangen:', await A.page.evaluate(() => !!document.pointerLockElement));
  await dbg(A, async (d) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day + 1, 6, 0) - 30); });
  for (let i = 0; i < 60 && !(await open(A)).length; i++) await sleep(250);
  console.log('offen', await open(A), 'Zeiger', await A.page.evaluate(() => !!document.pointerLockElement)); await A.shot('morgenkarte');
  const st = () => dbg(A, (d) => ({ last: d.lastResult()?.actionId ?? null, hit: d.target()?.hit ?? null, block: d.target()?.hit ? d.block(...d.target().hit) : null }));
  const z = await st(); await A.page.mouse.down(); await sleep(80); await A.page.mouse.up(); await sleep(900);
  console.log('Klick:', JSON.stringify(z), '→', JSON.stringify(await st()), 'alte Zelle', z.hit && await dbg(A, (d, c) => d.block(...c), z.hit), 'offen', await open(A));
  console.log(A.logs.slice(0, 6), B.logs.slice(0, 6));
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b);
process.exit(0);
