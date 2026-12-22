// Kontraste im hellen Thema von fableOS: Startmenü, Baumeister, Spielbild, Tafeln, Figuren-Editor.
import { launch, closeAll, sleep, partie, geraet, devApp, WIN, MUSTER, messen } from './hilfen.mjs';
const b = await launch();
const init = () => { try { localStorage.setItem('fableos.settings', JSON.stringify({ firstRun: false, saverAfter: 0, theme: 'light' })); } catch { /* egal */ } };
const zeig = async (p, n) => { const m = await messen(p, `${WIN} .glim`); const l = [...new Map(m.texte.filter((x) => x.k < 4.5 && !x.dis).map((x) => [x.cls + x.k + x.px, x])).values()]; console.log(`${n}: ${m.texte.length} Texte, unter 4,5: ${l.map((x) => `${x.k} ${x.px}px „${x.t}“ (${x.cls})`).join(' | ') || 'keine'}`); };
try {
  const e = await geraet(b, 'gross', { init }); await devApp(e.page); await sleep(1200); await zeig(e, 'Start');
  await e.page.locator(`${WIN} [data-way="build"]`).click(); await sleep(400); await e.page.locator(`${WIN} [data-act="weidenhang"]`).click(); await sleep(3000); await zeig(e, 'Baumeister'); await e.shot('bau-hell'); await e.close();
  const [A] = await partie(b, { a: 'gross', b: 'quer', welt: MUSTER, init });
  await zeig(A, 'Spielbild');
  await A.page.keyboard.press('KeyE'); await sleep(500); await zeig(A, 'Inventar'); await A.page.keyboard.press('KeyE'); await sleep(300); await A.page.keyboard.press('Escape'); await sleep(300);
  if (await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).isVisible().catch(() => false)) await A.page.locator(`${WIN} .glim-over [data-act="resume"]`).click();
  await A.page.keyboard.press('KeyJ'); await sleep(600);
  
  await A.page.keyboard.press('Escape'); await sleep(300); await A.page.keyboard.press('Escape'); await sleep(400); await zeig(A, 'Menü'); await A.page.locator(`${WIN} .glim-over [data-act="avatar"]`).click(); await sleep(700); await zeig(A, 'Figuren-Editor'); await A.shot('avatar-hell');
} catch (e) { console.log('FEHLER', e.stack.slice(0, 900)); }
await closeAll(b); process.exit(0);
