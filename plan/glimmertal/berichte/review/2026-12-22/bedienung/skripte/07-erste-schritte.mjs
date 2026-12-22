// Neue Welt ohne Vorwissen: Welche Rückmeldung kommt auf naheliegende Handlungen? Dann Morgenkarte bei eingefangenem Zeiger,
// Drehen des iPads mit normalem und vergrößertem Fenster, Tab-Folge.
import { launch, closeAll, sleep, partie, WIN, dbg, GERAETE, messen } from './hilfen.mjs';
const b = await launch();
const status = (p) => p.page.evaluate((w) => { const e = document.querySelector(`${w} .glim-hud-status`); return e?.classList.contains('is-on') ? e.textContent : ''; }, WIN);
const hinweis = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-glim-hint]`)?.dataset.text || document.querySelector(`${w} .glim-hud-target`)?.textContent || '', WIN);
const open = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view], ${w} .glim-credits`)].filter((n) => n.dataset.view !== 'play' && (n.dataset.open === 'true' || (n.dataset.open === undefined && n.getClientRects().length))).map((n) => n.dataset.view || n.className), WIN);
const tap = async (p, s) => { await p.page.locator(`${WIN} ${s}`).first()[p.touch ? 'tap' : 'click']({ timeout: 6000 }); await sleep(600); };
const jtext = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-view="journal"][data-open="true"]`)?.innerText.replace(/\n+/g, ' | ').slice(0, 900), WIN);
try {
  const [A, B] = await partie(b, { a: 'gross', b: 'quer' });
  console.log('Titelzeile Schritt:', await dbg(A, (d) => d.records().story?.prolog ?? null));
  for (const [n, k] of [['T Faden', 'KeyT'], ['F Vorschlag', 'KeyF'], ['R Annehmen', 'KeyR'], ['P Foto', 'KeyP'], ['V Kamera', 'KeyV'], ['H', 'KeyH'], ['F1', 'F1'], ['Tab', 'Tab']]) { await A.page.keyboard.press(k); await sleep(700); console.log(n, '→', await status(A), '| offen', await open(A)); }
  await A.page.keyboard.press('Escape'); await sleep(500); if (await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).isVisible().catch(() => false)) await tap(A, '.glim-over [data-act="resume"]');
  await A.page.keyboard.press('KeyF'); await sleep(300);
  for (const act of ['thread', 'use', 'suggest', 'accept', 'camera']) { await tap(B, `button[data-act="${act}"]:not([hidden]):visible`); console.log('Touch', act, '→', await status(B), await open(B)); if ((await open(B)).length) { await B.page.keyboard.press('Escape'); await sleep(400); } }
  await tap(B, '.glim-hud-journal'); console.log('Tagebuch B:', await jtext(B)); await B.shot('neu-tagebuch-quer');
  await tap(B, '[data-key="agree"]'); console.log('B stimmt zu →', await status(B), '| A sieht:', await status(A)); console.log('A HUD:', (await A.page.evaluate((w) => document.querySelector(`${w} .glim-hud, ${w} .glim-play`).innerText, WIN)).replace(/\n+/g, ' | ').slice(0, 400));
  await A.shot('neu-eine-stimmt-zu');
  await tap(B, '[data-key="close"]');
  console.log('--- Tab-Folge A'); await A.page.keyboard.press('KeyE'); await sleep(500); const f = []; for (let i = 0; i < 26; i++) { await A.page.keyboard.press('Tab'); f.push(await A.page.evaluate((w) => { const a = document.activeElement; return a.closest(`${w} [data-view="inventory"]`) ? 'i' : a.closest(w) ? 'S:' + (a.dataset.act || a.tagName) : 'X:' + (a.getAttribute('aria-label') || a.className || a.tagName); }, WIN)); } console.log(f.join(' ')); await A.page.evaluate((w) => document.querySelector(`${w} [data-view="inventory"] [data-act="done"]`).click(), WIN); await sleep(300);
  console.log('--- Morgenkarte');
  await A.page.locator(`${WIN} .glim-play canvas[aria-label="Spielwelt"]`).click({ position: { x: 560, y: 260 } }); await sleep(800);
  console.log('Zeiger', await A.page.evaluate(() => !!document.pointerLockElement), 'Zeit', JSON.stringify(await dbg(A, (d) => d.time())));
  await dbg(A, async (d) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day + 1, 6, 0) - 20); });
  await A.page.keyboard.down('KeyW'); // sie läuft gerade
  let seen = 0, gone = 0; const t0 = Date.now(); while (Date.now() - t0 < 14000) { const o = await open(A); if (o.includes('summary') && !seen) { seen = Date.now(); } if (seen && !o.includes('summary')) { gone = Date.now(); break; } await sleep(20); }
  await A.page.keyboard.up('KeyW');
  console.log('Zeit', JSON.stringify(await dbg(A, (d) => d.time())), 'Morgenkarte sichtbar', seen ? (gone ? gone - seen : 'bleibt') + ' ms, während W gehalten wird' : 'nie');
  await dbg(A, async (d) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day + 1, 6, 0) - 20); });
  for (let i = 0; i < 60 && !(await open(A)).includes('summary'); i++) await sleep(200);
  await A.shot('morgenkarte'); console.log('zweiter Morgen offen', await open(A), 'Zeiger', await A.page.evaluate(() => !!document.pointerLockElement));
  await dbg(A, (d) => d.look(0.4, -0.9)); await sleep(300);
  const st = () => dbg(A, (d) => ({ last: d.lastResult()?.actionId ?? null, hit: d.target()?.hit ?? null, block: d.target()?.hit ? d.block(...d.target().hit) : null }));
  const z = await st(); await A.page.mouse.down(); await sleep(90); await A.page.mouse.up(); await sleep(900);
  console.log('Klick', JSON.stringify(z), '→ Block', z.hit && await dbg(A, (d, c) => d.block(...c), z.hit), 'offen', await open(A));
  console.log('--- Drehen');
  await dbg(B, () => 0); for (let i = 0; i < 3 && (await open(B)).length; i++) { await B.page.touchscreen.tap(560, 400); await sleep(400); }
  const aus = async (n) => { const m = await messen(B); console.log(n, 'außerhalb:', m.flaechen.filter((x) => x.aus).map((x) => x.act || x.was).join(', ') || 'nichts'); };
  await aus('quer'); await B.page.setViewportSize({ width: 820, height: 1180 }); await sleep(1500); await aus('hoch gedreht'); await B.shot('gedreht-hoch');
  await B.page.setViewportSize({ width: 1180, height: 820 }); await sleep(800);
  await B.page.locator('.win[data-app="glimmer"] [aria-label="Zoomen"]').tap(); await sleep(1500); await B.shot('quer-gross'); await aus('quer, vergrößert');
  await B.page.setViewportSize({ width: 820, height: 1180 }); await sleep(1500); await aus('vergrößert und gedreht'); await B.shot('gedreht-hoch-gross');
  await B.page.setViewportSize({ width: 844, height: 390 }); await sleep(1500); await aus('Handy quer, vergrößert'); await B.shot('handyquer-gross');
  console.log(A.logs.slice(0, 6), B.logs.slice(0, 6));
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b); process.exit(0);
