// Prolog, Schritt 1: Was sieht die andere, wenn eine zustimmt? Dazu gehaltene Taste an der Morgenkarte, helles Thema, Esc im Namensfeld.
import { launch, closeAll, sleep, partie, WIN, dbg, messen, kurz } from './hilfen.mjs';
const b = await launch();
const hud = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-hud-status.is-on, ${w} [data-glim-step], ${w} .glim-hud-journal`)].map((n) => n.innerText.replace(/\n+/g, ' ')).join(' || '), WIN);
const j = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-view="journal"][data-open="true"]`)?.innerText.replace(/\n+/g, ' | ').slice(60, 420), WIN);
const card = (p) => p.page.locator(`${WIN} [data-glim-summary]`).isVisible().catch(() => false);
try {
  const [A, B] = await partie(b, { a: 'gross', b: 'quer', init: () => { try { const s = JSON.parse(localStorage.getItem('fableos.settings') || '{}'); if (!s.theme) localStorage.setItem('fableos.settings', JSON.stringify({ firstRun: false, saverAfter: 0, theme: 'light', dark: false, mode: 'light', appearance: 'light' })); } catch {} } });
  console.log('Thema', await A.page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.className, matchMedia('(prefers-color-scheme: dark)').matches].join(' ')));
  await A.shot('hell'); console.log('A vorher:', await hud(A));
  await B.page.locator(`${WIN} .glim-hud-journal`).tap(); await sleep(600); await B.page.locator(`${WIN} [data-view="journal"] [data-key="agree"]`).tap(); await sleep(300);
  for (const ms of [0, 500, 1500]) { await sleep(ms); console.log(`A nach ${ms} ms:`, await hud(A)); }
  console.log('B Tagebuch:', await j(B)); console.log('story', JSON.stringify(await dbg(A, (d) => d.records().story?.prolog)));
  await A.page.keyboard.press('KeyJ'); await sleep(600); console.log('A Tagebuch:', await j(A));
  await A.page.locator(`${WIN} [data-view="journal"] [data-key="agree"]`).click(); await sleep(900); console.log('nach beiden:', JSON.stringify(await dbg(A, (d) => d.records().story?.prolog)), '| A', await hud(A)); console.log('A Tagebuch jetzt:', await j(A));
  await A.page.locator(`${WIN} [data-view="journal"] [data-key="agree"]`).click().catch(() => {}); await sleep(900); console.log('Schritt 2, ohne Faden benutzt zu haben, stimmt A zu:', JSON.stringify(await dbg(A, (d) => d.records().story?.prolog)));
  await B.page.locator(`${WIN} [data-view="journal"] [data-key="agree"]`).tap().catch(() => {}); await sleep(900); console.log('B auch:', JSON.stringify(await dbg(A, (d) => d.records().story?.prolog)));
  await A.page.keyboard.press('Escape'); await sleep(400);
  await dbg(A, async (d) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(d.time().day + 1, 6, 0) - 30); });
  await A.page.keyboard.down('KeyA'); let t = 0, weg = 0; const t0 = Date.now();
  while (Date.now() - t0 < 15000) { await A.page.keyboard.down('KeyA'); const c = await card(A); if (c && !t) t = Date.now(); if (t && !c) { weg = Date.now(); break; } await sleep(33); }
  await A.page.keyboard.up('KeyA'); console.log('Morgenkarte bei gehaltener Lauftaste (Tastenwiederholung):', t ? (weg ? `${weg - t} ms sichtbar` : 'bleibt') : 'nie gesehen');
  await sleep(1500); console.log('Karte jetzt', await card(A));
  await A.page.keyboard.press('Escape'); await sleep(400); await A.page.locator(`${WIN} .glim-over [data-act="avatar"]`).click(); await sleep(700);
  await A.page.locator(`${WIN} [data-view="avatar"] input`).first().fill('Mara'); await A.page.locator(`${WIN} [data-view="avatar"] button:has-text("Zopf")`).first().click(); await A.page.locator(`${WIN} [data-view="avatar"] input`).first().click(); await A.page.keyboard.press('Escape'); await sleep(500);
  console.log('Esc im Namensfeld: Editor offen', await A.page.locator(`${WIN} [data-view="avatar"]`).isVisible().catch(() => false), 'gespeichert', JSON.stringify(await dbg(A, (d) => d.records().look?.[d.actorId])));
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b); process.exit(0);
