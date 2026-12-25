// Computer und Tablet zusammen, das Tablet nur mit Fingern (Korrektur P1, sichert B3):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-touch.mjs
// Die Gastgeberin spielt mit Maus und Tasten, der Gast an einem Tablet (1180 × 820) ohne Taste und ohne Maus: aus dem Store laden, am Knüppel vom Startplatz
// auf die Hofwiese laufen, sich umsehen, beides zugleich, setzen, abbauen, einen Vorschlag annehmen, die Versandkiste benutzen, Gegenstand wählen, Menü.
// Dann dreht der Gast das Gerät mitten in der Partie auf 820 × 1180 und zurück. Jedes Mal liegen alle Flächen frei im Bild und dasselbe geht noch einmal.

import path from 'node:path';
import { assertServer, closeAll, launch, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, aim, allSee, breakBlock, choose, faces, finish, free, fromStore, hit, player, press, read, seen, setBlock, together, tries, turnTouch, view, walkKeys, walkStick } from './echt.mjs';

const LYING = { width: 1180, height: 820 }, UPRIGHT = { width: 820, height: 1180 };
const CRATE = [-4, 20, -5];
await assertServer();
const run = runDir('echt-touch');
const t = tally(), J = JSON.stringify, logs = [], metrics = { drehen: {} };

const browser = await launch();
const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true, ...LYING });
const both = [A, B];
// Mitschrift: Am Tablet kommt nichts von einer Maus oder Tastatur. Nachgereichte Maus-Ereignisse einer Berührung zählen nicht.
await B.page.addInitScript(() => {
  window.echtFremd = [];
  for (const type of ['keydown', 'pointerdown']) addEventListener(type, (e) => { if (e.isTrusted && e.pointerType !== 'touch') window.echtFremd.push(`${type} ${e.code || e.pointerType}`); }, true);
});

/** Dreht das Gerät und wartet, bis das Fenster zur Ruhe gekommen ist. */
async function rotate(p, size) {
  await p.page.setViewportSize(size);
  await p.page.waitForFunction(([w, width]) => new Promise((resolve) => {
    if (innerWidth !== width) { resolve(false); return; }
    let last = '', calm = 0, n = 0;
    const step = () => {
      const r = document.querySelector(w).getBoundingClientRect(), now = [r.x, r.y, r.width, r.height].join();
      calm = now === last ? calm + 1 : 0;
      last = now;
      if (calm > 20 || (n += 1) > 300) resolve(calm > 20); else requestAnimationFrame(step);
    };
    step();
  }), [WIN, size.width]);
}
/** Laufen, setzen und abbauen am Tablet. goal ist die Zelle, vor der gebaut wird. */
async function playOn(label, goal) {
  const from = await read(B, (d) => d.me().pos);
  const { pos } = await walkStick(B, goal);
  t.check(`${label}: Der Gast läuft am Knüppel`, Math.hypot(pos[0] - from[0], pos[2] - from[2]) > 2, J(pos.map((v) => Number(v.toFixed(2)))));
  const cell = await setBlock(B, [goal[0], 19, goal[2] + 2], 'block.plank');
  t.check(`${label}: „Setzen“ setzt einen Block, beide sehen ihn`, await allSee(both, cell, 'block.plank'), J(cell));
  await breakBlock(B, cell);
  t.check(`${label}: „Abbauen“ nimmt ihn wieder weg, beide sehen es`, await allSee(both, cell, 'block.air'));
}

try {
  await Promise.all(both.map(fromStore));
  await together(A, B, 'Tabletprobe');
  t.check('Gast lädt am Tablet aus dem Store, Codes über „Kopieren“ und „Einfügen“, beide spielen', true);
  const first = await faces(B);
  t.check('Quer: alle Touch-Flächen und die Leiste liegen frei im Bild', first.flaechen >= 18 && !first.aus.length, J(first));

  await Promise.all([walkKeys(A, [10, 20, -2]), playOn('Quer', [6, 20, -2])]);

  // Umsehen mit dem rechten Daumen, dann laufen und umsehen zugleich
  const yaw = await read(B, (d) => d.me().yaw);
  await turnTouch(B, [6.5, 22, -12]);
  t.check('Der rechte Daumen dreht den Blick', Math.abs(await read(B, (d, was) => d.me().yaw - was, yaw)) > 0.5);
  const lap = await walkStick(B, [3, 20, -2], { sweep: true });
  t.check('Laufen und Umsehen gehen gleichzeitig', lap.umgesehen > 0.5, `${lap.umgesehen.toFixed(2)} rad auf dem Weg`);

  // Die Gastgeberin schlägt einen Stein vor, der Gast nimmt ihn an
  const ground = [8, 19, 0], ghost = [8, 20, 0];
  await choose(A, 'block.stone');
  await press(A, 'suggest');
  if (!await seen(A, (d) => d.suggest(), null, 4000)) throw new Error('A: Vorschlagsart geht nicht an');
  await tries('A: Stein vorschlagen', async () => {
    await aim(A, ground, [8.5, 20, 0.5]);
    await press(A, 'place');
    if (!await seen(B, (d, key) => d.records().ghost[key]?.blockId === 'block.stone', ghost.join(), 6000)) throw new Error('kein Vorschlag beim Gast');
  });
  await press(A, 'suggest');
  await walkStick(B, [6, 20, -2]);
  await tries('B: Vorschlag annehmen', async () => {
    if (await read(B, (d, c) => d.block(...c) === 'block.stone', ghost)) return;
    await turnTouch(B, ghost.map((v) => v + 0.5));
    await press(B, 'accept');
    if (!await seen(B, (d, c) => d.block(...c) === 'block.stone', ghost, 6000)) throw new Error(`nicht angenommen: ${J(await read(B, (d) => d.lastResult()))}`);
  });
  t.check('„Annehmen“ macht aus dem Vorschlag der anderen einen Block, beide sehen ihn', await allSee(both, ghost, 'block.stone'));
  await B.shot(path.join(run.dir, '1-quer.png'));

  // Versandkiste am Haus
  await walkStick(B, [CRATE[0], 20, CRATE[2] + 2]);
  await tries('B: Versandkiste öffnen', async () => {
    await aim(B, CRATE);
    await press(B, 'use');
    if (!await view(B, 'crate', 4000)) throw new Error(`geht nicht auf: ${J(await read(B, (d) => d.use()))}`);
  });
  t.check('„Benutzen“ öffnet die Versandkiste', true);
  await free(B);
  t.check('Die Kiste geht über ihren Knopf wieder zu', !await view(B, 'crate'));

  // Gegenstand wählen, Inventar, Menü
  await choose(B, 'block.lantern');
  t.check('Ein Tipp auf die Leiste nimmt die Laterne in die Hand', await seen(B, (d) => Object.values(d.held()).includes('block.lantern'), null, 4000));
  await press(B, 'inventory');
  t.check('„Inventar“ öffnet das Inventar', await view(B, 'inventory', 4000));
  await hit(B, `${WIN} [data-view="inventory"] [data-act="item"][data-item="block.stone"]`);
  t.check('Ein Tipp wählt dort einen Gegenstand', await B.page.locator(`${WIN} [data-view="inventory"] [data-item="block.stone"][aria-pressed="true"]`).count() === 1);
  await free(B);
  await press(B, 'menu');
  t.check('„Menü“ öffnet das Spielmenü', await view(B, 'menu', 4000));
  await free(B);

  // Drehen mitten in der Partie
  for (const [label, size, goal] of [['Hochkant', UPRIGHT, [2, 20, -3]], ['Wieder quer', LYING, [6, 20, -3]]]) {
    await rotate(B, size);
    const now = metrics.drehen[label] = await faces(B);
    await B.shot(path.join(run.dir, `${label === 'Hochkant' ? '2-hochkant' : '3-wieder-quer'}.png`));
    t.check(`${label}: alle Touch-Flächen und die Leiste liegen frei im Bild`, now.flaechen === first.flaechen && !now.aus.length, J(now));
    await playOn(label, goal);
  }
  t.check('Am Tablet kam nichts von Maus oder Tastatur', !(await B.page.evaluate(() => window.echtFremd)).length, J(await B.page.evaluate(() => window.echtFremd)));
  t.check('Danach haben beide denselben Stand', !!await sameLive(A, B, 15000));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack || String(err));
  for (const p of both) await p.shot(path.join(run.dir, `abbruch-${p.name}.png`));
}
logs.push(...both.flatMap((p) => p.logs));
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, 'node plan/glimmertal/tests/browser/echt-touch.mjs') ? 1 : 0);
