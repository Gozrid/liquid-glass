// Zu zweit am Computer, nur mit Maus, Tasten und Klicks (Korrektur P1, sichert B2):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-maus.mjs
// Beide laden Glimmertal aus dem Store, tauschen Codes, laufen vom Startplatz auf die Hofwiese, setzen je zwei Blöcke und bauen einen ab. Danach läuft
// die eine im Kreis, während die andere 20-mal „An meiner Position“ auf der Karte und 20-mal einen Gegenstand im Inventar drückt, je 150 ms lang.
// Alle 40 Klicks müssen ankommen. Ein Klick wird nie wiederholt.
// Gegenprobe: GLIMMER_GEGENPROBE=ohne ersetzt ui/patch.js durch einen Neubau der Tafeln wie vor B2 und muss rot enden.

import path from 'node:path';
import { assertServer, closeAll, launch, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { withoutPatch } from './k04-hilfen.mjs';
import { WIN, allSee, breakBlock, circle, finish, free, fromStore, hit, player, press, read, seen, setBlock, sleep, together, turnMouse, view, walkKeys } from './echt.mjs';

const CLICKS = 20, HELD = 150;
const REDRAWN = 8;                                  // So viele Klicks auf die Karte müssen mindestens in ein Neuzeichnen fallen, sonst prüft das Tor nichts
const COUNTER = process.env.GLIMMER_GEGENPROBE || '';
await assertServer();
const run = runDir('echt-maus');
const t = tally(), J = JSON.stringify, logs = [], metrics = { gegenprobe: COUNTER || null, klicks: {} };
if (COUNTER) t.note(`GEGENPROBE (${COUNTER}): Dieser Lauf muss rot sein.`);

/**
 * Drückt CLICKS-mal auf einen Knopf der Tafel, während die andere läuft. arrived(vorher) wartet auf die Wirkung.
 * Zwischen den Klicks liegt eine wechselnde Pause: Das Tagebuch zeichnet alle 10 Bilder neu, ein Klick dauert 9. Ohne Pause rastet das ein, jeder
 * Klick passt genau zwischen zwei Neuzeichnungen, und das Tor bliebe auch ohne B2 grün.
 * → { angekommen, gelaufen: so oft war die andere seit dem letzten Klick an einem neuen Ort, neuGezeichnet: so oft änderte sich die Tafel während des Drucks }
 */
async function clicks(p, selector, state, arrived) {
  let ok = 0, moved = 0, redrawn = 0, last = await read(p, (d) => d.other().pos);
  await p.page.evaluate((sel) => {
    window.echtGezeichnet = 0;
    new MutationObserver(() => { window.echtGezeichnet += 1; }).observe(document.querySelector(sel).closest('[data-view]'), { childList: true, characterData: true, subtree: true });
  }, selector);
  const drawn = () => p.page.evaluate(() => window.echtGezeichnet);
  for (let i = 0; i < CLICKS; i++) {
    await sleep((i * 7) % CLICKS * 9);
    // Ort in einem Zug lesen: Vor B2 war das Element schon einen Augenblick später ausgetauscht, das soll den Klick kosten und nicht den Lauf
    const at = await p.page.evaluate((sel) => { const el = document.querySelector(sel); el.scrollIntoView({ block: 'nearest' }); const r = el.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
    const before = await state();
    await p.page.mouse.move(...at);
    await p.page.mouse.down();
    const from = await drawn();
    await sleep(HELD);
    if (await drawn() > from) redrawn += 1;
    await p.page.mouse.up();
    if (await arrived(before)) ok += 1; else t.note(`Klick ${i + 1} ging verloren: ${selector.replace(`${WIN} `, '')}`);
    const now = await read(p, (d) => d.other().pos);
    if (Math.hypot(now[0] - last[0], now[2] - last[2]) > 0.05) moved += 1;
    last = now;
  }
  return { angekommen: ok, gelaufen: moved, neuGezeichnet: redrawn, von: CLICKS };
}
const settles = (p, fn, arg) => p.page.waitForFunction(fn, arg, { timeout: 3000 }).then(() => true, () => false);

const browser = await launch();
const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B' });
const both = [A, B];
try {
  if (COUNTER === 'ohne') await Promise.all(both.map(async (p) => {
    await p.page.route('**/ui/patch.js', withoutPatch);
    await p.page.addInitScript(() => { navigator.serviceWorker.register = () => Promise.reject(new Error('Gegenprobe ohne Service Worker')); });
  }));
  await Promise.all(both.map(fromStore));
  await together(A, B, 'Mausprobe');
  t.check('Beide laden Glimmertal aus dem Store und spielen nach dem Codetausch zusammen', true);

  // Vom Startplatz auf die Wiese östlich des Wegs
  const from = await Promise.all(both.map((p) => read(p, (d) => d.me().pos)));
  const goals = [[6, 20, -2], [10, 20, -2]];
  const ends = await Promise.all(both.map((p, i) => walkKeys(p, goals[i])));
  t.check('Beide laufen mit W und der gefangenen Maus auf die Hofwiese', ends.every((e, i) => Math.hypot(e.pos[0] - from[i][0], e.pos[2] - from[i][2]) > 6), J(ends.map((e) => e.pos.map((v) => Number(v.toFixed(2))))));

  // Je zwei Blöcke setzen, einen abbauen
  const built = await Promise.all(both.map(async (p, i) => {
    const [x] = goals[i], one = await setBlock(p, [x, 19, 0], 'block.plank'), two = await setBlock(p, [x + 1, 19, 0], 'block.stone');
    await breakBlock(p, one);
    return { one, two };
  }));
  for (const [i, { one, two }] of built.entries()) {
    t.check(`${both[i].name}: zwei Blöcke gesetzt, einen abgebaut, beide Geräte zeigen dasselbe`, await allSee(both, one, 'block.air') && await allSee(both, two, 'block.stone'), J([one, two]));
  }
  await A.shot(path.join(run.dir, '1-gebaut.png'));

  // Esc öffnet das Menü
  await turnMouse(A, [12, 21, -2]);
  await press(A, 'menu');
  t.check('Esc öffnet das Menü und gibt die Maus frei', await view(A, 'menu', 4000) && await settles(A, () => !document.pointerLockElement));
  await free(A);
  t.check('„Weiter“ schließt das Menü', !await view(A, 'menu'));

  // Die eine läuft im Kreis, die andere klickt
  const stop = await circle(B);
  try {
    await press(A, 'journal');
    if (!await view(A, 'journal', 5000)) throw new Error('Das Tagebuch geht nicht auf');
    await hit(A, `${WIN} [data-view="journal"] [data-key="tab-map"]`);
    const here = `${WIN} [data-view="journal"] [data-key="map-here"]`;
    // Die Wirkung (Markierung am eigenen Ort) ist nach dem ersten Klick da, die übrigen zählt ein Lauscher
    await A.page.evaluate(() => { window.echtKlicks = 0; addEventListener('click', (e) => { if (e.target.closest?.('[data-key="map-here"]')) window.echtKlicks += 1; }, true); });
    const map = metrics.klicks.karte = await clicks(A, here, () => A.page.evaluate(() => window.echtKlicks), (n) => settles(A, (n) => window.echtKlicks === n + 1, n));
    const pin = await A.page.locator(`${WIN} [data-view="journal"] .glim-journal-pin[data-kind="spot"]`).count();
    t.check('Karte: 20 von 20 Klicks auf die eigene Position kommen an, während die andere läuft', map.angekommen === CLICKS && pin === 1, J(map));
    t.check(`Die Karte zeichnete sich bei mindestens ${REDRAWN} dieser Klicks während des Drucks neu`, map.neuGezeichnet >= REDRAWN, `${map.neuGezeichnet} von ${CLICKS}`);
    await A.shot(path.join(run.dir, '2-karte.png'));
    await free(A);
    await press(A, 'inventory');
    if (!await view(A, 'inventory', 5000)) throw new Error('Das Inventar geht nicht auf');
    const item = `${WIN} [data-view="inventory"] [data-act="item"][data-item="block.stone"]`;
    const pressed = () => A.page.locator(item).getAttribute('aria-pressed');
    const bag = metrics.klicks.inventar = await clicks(A, item, pressed, (was) => settles(A, ([sel, was]) => document.querySelector(sel)?.getAttribute('aria-pressed') !== was, [item, was]));
    t.check('Inventar: 20 von 20 Klicks auf einen Gegenstand wählen um, während die andere läuft', bag.angekommen === CLICKS, J(bag));
    t.check('Die andere lief dabei ohne Pause', map.gelaufen >= CLICKS - 1 && bag.gelaufen >= CLICKS - 1, `${map.gelaufen} und ${bag.gelaufen} von ${CLICKS}`);
    await A.shot(path.join(run.dir, '3-inventar.png'));
  } finally { await stop(); }
  await free(A);
  t.check('Danach haben beide denselben Stand', !!await sameLive(A, B, 15000) && await seen(B, (d) => !d.pending()));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack || String(err));
  for (const p of both) await p.shot(path.join(run.dir, `abbruch-${p.name}.png`));
}
logs.push(...both.flatMap((p) => p.logs).filter((l) => !(COUNTER && l.includes('Gegenprobe ohne Service Worker'))));
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, `${COUNTER ? `GLIMMER_GEGENPROBE=${COUNTER} ` : ''}node plan/glimmertal/tests/browser/echt-maus.mjs`) ? 1 : 0);
