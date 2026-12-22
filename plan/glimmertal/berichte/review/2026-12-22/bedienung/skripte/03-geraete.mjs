// Vollversionswelt je Touch-Gerät frisch geöffnet: Spielbild und alle Tafeln, Bilder und Messwerte. Aufruf: 03-geraete.mjs <gerät> [neu]
import { launch, closeAll, sleep, partie, messen, kurz, WIN, MUSTER } from './hilfen.mjs';
const g = process.argv[2]; const welt = process.argv[3] === 'neu' ? 'neu' : MUSTER;
const b = await launch();
try {
  const [A, B] = await partie(b, { b: g, a: 'klein', welt });
  const tap = async (sel) => { try { await B.page.locator(`${WIN} ${sel}`).first().tap({ timeout: 5000 }); await sleep(700); return true; } catch (e) { console.log('!! nicht antippbar', sel, e.message.split('\n').slice(0, 9).join(' / ').slice(0, 500)); return false; } };
  const see = async (n) => { await B.shot(`${g}-${n}`); console.log(`\n== ${g} ${n}\n` + kurz(await messen(B))); };
  await see('hud');
  if (await tap('.glim-touch [data-act="menu"], [data-act="menu"]')) { await see('menue'); await tap('.glim-over [data-act="resume"]'); }
  if (await tap('[data-act="inventory"]')) { await see('inventar'); await tap('[data-view="inventory"][data-open="true"] [data-act="done"]'); }
  if (await tap('[data-act="gesture"]')) { await see('gesten'); await tap('.mid[data-act="close"], [data-act="close"]'); }
  if (await tap('[data-act="journal"]')) {
    const keys = await B.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="journal"] [data-key^="tab-"]`)].map((n) => n.dataset.key), WIN);
    console.log(keys.join(' '));
    for (const k of keys) if (await tap(`[data-view="journal"] [data-key="${k}"]`)) await see('tagebuch-' + k);
  }
  console.log(B.logs.slice(0, 8));
} catch (e) { console.log('FEHLER', e.message.slice(0, 600)); }
await closeAll(b);
process.exit(0);
