// Startmenü, Lobby und Baumeister je Geräteklasse: Bilder und Messwerte.
import { launch, devApp, closeAll, sleep, geraet, messen, kurz, GERAETE, WIN, assertServer } from './hilfen.mjs';
await assertServer();
const b = await launch();
for (const name of Object.keys(GERAETE)) {
  const p = await geraet(b, name);
  await devApp(p.page); await sleep(1500);
  await p.shot(`start-${name}`);
  console.log(`\n===== ${name} Startmenü\n` + kurz(await messen(p)));
  if (name === 'gross') console.log(await p.page.evaluate((w) => document.querySelector(w).innerText, WIN));
  await p.page.click(`${WIN} [data-way="open"]`); await sleep(700);
  await p.shot(`neu-${name}`);
  console.log(`-- neue Welt\n` + kurz(await messen(p)));
  if (name === 'gross') console.log(await p.page.evaluate((w) => document.querySelector(w).innerText, WIN));
  await p.page.fill(`${WIN} [data-field="world-name"]`, 'Unser Tal');
  await p.page.click(`${WIN} [data-act="create"]`); await sleep(4500);
  await p.shot(`lobby-${name}`);
  console.log(`-- Lobby\n` + kurz(await messen(p)));
  if (name === 'gross') console.log(await p.page.evaluate((w) => document.querySelector(w).innerText, WIN));
  console.log(p.logs.slice(0, 5));
  await p.close();
}
await closeAll(b);
