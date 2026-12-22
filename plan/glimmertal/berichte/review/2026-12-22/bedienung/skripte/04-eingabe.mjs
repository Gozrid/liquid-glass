// Eingabe und Tafeln am Computer: Spielmenü (Esc, Leertaste, WASD, E), Karte während die andere läuft, Morgenkarte bei
// eingefangenem Zeiger, gemeinsames Sichern bei offenem Figuren-Editor.
import { launch, closeAll, sleep, partie, WIN, MUSTER, dbg, text } from './hilfen.mjs';
import { clockTo } from '../../../../../tests/browser/7q-hilfen.mjs';
const b = await launch();
const over = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-over .glim-panel`)?.innerText.split('\n')[0] ?? null, WIN);
const open = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view][data-open="true"], ${w} [data-glim-summary], ${w} .glim-credits:not([hidden])`)].map((n) => n.dataset.view || n.className), WIN);
const pos = (p) => dbg(p, (d) => d.me().pos.map((v) => +v.toFixed(2)));
const fokus = (p) => p.page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}[${a?.dataset?.act || a?.dataset?.key || a?.getAttribute?.('aria-label') || ''}]`; });
try {
  const [A, B] = await partie(b, { a: 'gross', b: 'quer', welt: MUSTER });
  const k = A.page.keyboard;
  console.log('--- 1 Spielmenü');
  await k.press('Escape'); await sleep(500); console.log('nach Esc:', await over(A), await fokus(A));
  const p0 = await pos(A); await k.down('KeyW'); await sleep(700); await k.up('KeyW'); await sleep(200); console.log('W bei offenem Menü:', p0, '→', await pos(A));
  await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).focus(); console.log('Fokus auf', await fokus(A));
  await k.press('Space'); await sleep(500); console.log('Leertaste auf „Weiter“: Menü noch da?', await over(A), 'Höhe', await pos(A));
  await k.press('KeyE'); await sleep(500); console.log('E bei offenem Menü: offen', await open(A), 'Menü', await over(A)); await A.shot('menue-ueber-inventar');
  await k.press('Escape'); await sleep(600); console.log('Esc: offen', await open(A), 'Menü', await over(A));
  await k.press('Escape'); await sleep(600); console.log('Esc: offen', await open(A), 'Menü', await over(A));
  await k.press('Escape'); await sleep(600); console.log('Esc: offen', await open(A), 'Menü', await over(A));
  if (await over(A)) await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).click();
  console.log('--- 2 Karte, andere läuft');
  await k.press('KeyJ'); await sleep(700);
  await A.page.locator(`${WIN} [data-view="journal"] [data-key="tab-map"]`).click(); await sleep(1500);
  console.log('Schlüssel', await A.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="journal"] [data-key]`)].map((n) => n.tagName[0] + ':' + n.dataset.key).join(' '), WIN));
  const versuch = async (n, halten) => {
    let ok = 0;
    const keys = await A.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="journal"] button[data-key^="icon-"], ${w} [data-view="journal"] button[data-key^="mark-icon"], ${w} [data-view="journal"] button[data-key^="symbol"]`)].map((x) => x.dataset.key), WIN);
    if (keys.length < 2) return 'keine Symbolknöpfe';
    for (let i = 0; i < n; i++) {
      const key = keys[i % keys.length];
      const l = A.page.locator(`${WIN} [data-view="journal"] [data-key="${key}"]`);
      await l.scrollIntoViewIfNeeded(); const r = await l.boundingBox();
      await A.page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await A.page.mouse.down(); await sleep(halten); await A.page.mouse.up(); await sleep(250);
      if (await l.getAttribute('aria-pressed') === 'true') ok++;
    }
    return `${ok} von ${n}`;
  };
  console.log('steht, 120 ms:', await versuch(20, 120));
  await B.page.keyboard.down('KeyA'); const bp = await pos(B); await sleep(400); console.log('B läuft', bp, await pos(B));
  await dbg(B, (d) => { window.__dreh = setInterval(() => d.look((performance.now() / 700) % 6.28, 0), 50); });
  await B.page.keyboard.up('KeyA'); await B.page.keyboard.down('KeyW'); await sleep(500);
  const x1 = await pos(B); await sleep(600); console.log('B läuft im Kreis', x1, await pos(B));
  console.log('andere läuft, 60 ms:', await versuch(20, 60)); console.log('andere läuft, 120 ms:', await versuch(20, 120)); console.log('andere läuft, 200 ms:', await versuch(20, 200));
  const feld = A.page.locator(`${WIN} [data-view="journal"] input[type="text"], ${WIN} [data-view="journal"] input:not([type])`).first();
  if (await feld.count()) {
    await feld.click(); await A.page.evaluate(() => { window.__feld = document.activeElement; });
    await k.type('Beerenstrauch am Bach', { delay: 90 });
    console.log('Feld:', await feld.inputValue(), '| noch dasselbe Element?', await A.page.evaluate(() => window.__feld?.isConnected), await fokus(A));
    const r = await A.page.evaluate(() => new Promise((res) => { let n = 0, last = document.activeElement; const t0 = performance.now(); const f = () => { if (document.activeElement !== last) { n++; last = document.activeElement; } performance.now() - t0 < 3000 ? requestAnimationFrame(f) : res(n); }; f(); }));
    console.log('Feld in 3 s ersetzt:', r, 'mal');
  }
  await B.page.keyboard.up('KeyW'); await dbg(B, () => clearInterval(window.__dreh));
  await k.press('Escape'); await sleep(400); console.log('offen', await open(A));
  console.log('--- 3 Sichern bei offenem Figuren-Editor');
  await k.press('Escape'); await sleep(400); await A.page.locator(`${WIN} .glim-over [data-act="avatar"]`).click(); await sleep(900); console.log('offen', await open(A)); await A.shot('avatar-gross');
  await B.page.locator(`${WIN} .glim-touch [data-act="menu"], ${WIN} [data-act="menu"]`).first().tap(); await sleep(500);
  await B.page.locator(`${WIN} .glim-over [data-act="save"]`).tap(); await sleep(2500);
  console.log('nach Sichern der anderen offen:', await open(A), (await text(A)).slice(0, 200).replace(/\n/g, ' | '));
  console.log('--- 4 Morgenkarte bei eingefangenem Zeiger');
  const cv = A.page.locator(`${WIN} .glim-play canvas[aria-label="Spielwelt"]`); await cv.click({ position: { x: 500, y: 300 } }); await sleep(800);
  console.log('Zeiger eingefangen:', await A.page.evaluate(() => !!document.pointerLockElement));
  const t = await dbg(A, (d) => d.time()); console.log('Zeit', t);
  await dbg(A, async (d, [dd]) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(dd, 5, 59)); }, [t.day + 1]);
  for (let i = 0; i < 40 && !(await open(A)).length; i++) await sleep(250);
  console.log('offen', await open(A), 'Zeiger', await A.page.evaluate(() => !!document.pointerLockElement)); await A.shot('morgenkarte');
  const z0 = await dbg(A, (d) => ({ last: d.lastResult(), hit: d.target()?.hit }));
  await A.page.mouse.down(); await sleep(80); await A.page.mouse.up(); await sleep(900);
  console.log('Klick:', JSON.stringify(z0), '→', JSON.stringify(await dbg(A, (d) => d.lastResult())), 'offen', await open(A));
  console.log(A.logs.slice(0, 6), B.logs.slice(0, 6));
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b);
process.exit(0);
