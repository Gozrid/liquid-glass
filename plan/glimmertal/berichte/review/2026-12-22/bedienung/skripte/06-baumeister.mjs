// Baumeister je Gerät: Bilder, Flächen, und was mit ungesicherten Änderungen bei „Testwelt“, „Zurück“ und Fenster schließen geschieht.
import { launch, devApp, closeAll, sleep, geraet, messen, kurz, WIN } from './hilfen.mjs';
const b = await launch();
const ed = (p, fn, arg) => p.page.evaluate(([src, w, a]) => { const d = document.querySelector(`${w} .glim`)?._glimmer?.session?.editor?.debug; return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null; }, [fn.toString(), WIN, arg]);
const auf = async (p) => { await p.page.locator(`${WIN} [data-way="build"]`)[p.touch ? 'tap' : 'click'](); await sleep(500); await p.page.locator(`${WIN} [data-act="weidenhang"]`)[p.touch ? 'tap' : 'click'](); await sleep(3500); };
for (const g of ['gross', 'klein', 'quer', 'hoch', 'handy', 'handyquer']) {
  const p = await geraet(b, g);
  try {
    await devApp(p.page); await sleep(1200); await auf(p);
    await p.shot(`bau-${g}`); console.log(`\n== ${g}\n` + kurz(await messen(p)));
    if (g === 'gross') {
      console.log('debug:', await ed(p, (d) => Object.keys(d).join(' ')));
      const cv = p.page.locator(`${WIN} canvas`).first(); const r = await cv.boundingBox();
      await p.page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await sleep(700);
      console.log('Zeiger', await p.page.evaluate(() => !!document.pointerLockElement));
      await dbgLook(p);
      for (let i = 0; i < 3; i++) { await p.page.mouse.down(); await sleep(60); await p.page.mouse.up(); await sleep(300); }
      console.log('Stand:', await ed(p, (d) => ({ dirty: d.draft?.dirty ?? null, n: d.draft?.toPlace?.()?.cells?.length ?? null })), (await p.page.evaluate((w) => document.querySelector(`${w} .glim`).innerText.slice(0, 300), WIN)).replace(/\n/g, ' | '));
      await p.page.keyboard.press('Escape'); await p.page.evaluate(() => document.exitPointerLock()); await sleep(500);
      await p.shot('bau-geaendert');
      await p.page.locator(`${WIN} button:has-text("Testwelt"), ${WIN} [data-act="test"]`).first().click(); await sleep(2500);
      console.log('nach Testwelt:', (await p.page.evaluate((w) => document.querySelector(`${w} .glim`).innerText.slice(0, 200), WIN)).replace(/\n/g, ' | '));
      await p.page.locator(`${WIN} button:has-text("Zurück")`).first().click(); await sleep(1500); await auf(p);
      console.log('wieder im Baumeister:', (await p.page.evaluate((w) => document.querySelector(`${w} .glim`).innerText.slice(0, 300), WIN)).replace(/\n/g, ' | '));
      await p.shot('bau-wieder');
    }
    console.log(p.logs.slice(0, 4));
  } catch (e) { console.log('FEHLER', g, e.message.slice(0, 500)); }
  await p.close();
}
async function dbgLook(p) { await p.page.mouse.move(700, 500); await p.page.mouse.move(700, 640, { steps: 8 }); await sleep(300); }
await closeAll(b); process.exit(0);
