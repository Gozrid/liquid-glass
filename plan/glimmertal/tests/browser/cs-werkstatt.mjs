// cs-werkstatt.mjs — Tor der Szenenwerkstatt (technik.md 17.10): laden, spulen, abspielen, Bildformate, freier Flug, Kamera übernehmen,
// Einblendungen, Fehler mit Stelle, Neuladen bei Änderung, Musterwelt. Dauer: etwa eine Minute.
//
//   GLIMMER_URL=… GLIMMER_PLAYWRIGHT=… python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-werkstatt.mjs
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, assertServer, closeAll, launch, openContext, runDir, sleep, tally } from '../lib.mjs';

await assertServer();
const run = runDir('cs-werkstatt'), t = tally(), browser = await launch(), J = JSON.stringify;
const { page, logs, shot } = await openContext(browser, { width: 1500, height: 950 });
const url = (h) => `${BASE}/plan/glimmertal/werkstatt/index.html#${new URLSearchParams(h)}`;
const ready = () => page.waitForFunction(() => window.werkstatt?.fertig, null, { timeout: 60000 });
const stand = () => page.evaluate(() => window.werkstatt.stand());
const loaded = () => page.waitForFunction(() => window.werkstatt.stand().geladen, null, { timeout: 40000 }).then(() => sleep(300));
const near = (a, b, e = 0.12) => a.every((v, i) => Math.abs(v - b[i]) < e);
try {
  await page.goto(url({ szene: 'probe.alles', folge: '0' }));
  await ready();
  let s = await stand();
  t.check('Probeszene steht in ihrer Prüfwelt', s.szene === 'probe.alles' && s.abschnitte === 12 && !!s.kamera, J(s));
  t.check('keine Fehler gemeldet', (await page.evaluate(() => window.werkstatt.meldungen())).every((m) => m.art === 'gut'));
  const lanes = await page.locator('.spur > b').allTextContents();
  t.check('Spuren für Kamera, Figuren, Text und Klang', ['Abschnitt', 'Kamera', 'ich', 'du', 'jorin', 'wurzelwaechter', 'Text', 'Klang', 'Musik', 'Bild'].every((x) => lanes.includes(x)), lanes.join(', '));

  // Spulen: gleiche Stelle, gleiches Bild
  await page.evaluate(() => window.werkstatt.springe(6, 2.5));
  await sleep(120);
  const a = (await stand()).kamera;
  await page.evaluate(() => window.werkstatt.springe(9, 1));
  await sleep(120);
  await page.evaluate(() => window.werkstatt.springe(6, 2.5));
  await sleep(120);
  t.check('vor und zurück ergibt dasselbe Bild', near(a.eye, (await stand()).kamera.eye, 1e-6));
  await loaded();
  await shot(path.join(run.dir, '1-werkstatt.jpg'));
  await page.locator('.spur').first().locator('span').nth(4).click();
  t.check('ein Klick auf die Zeitleiste springt zum Abschnitt', (await stand()).abschnitt === 4, J(await stand()));

  // Abspielen, anhalten, Ton
  await page.locator('#ton').check();
  await page.locator('#start').click();
  await sleep(1500);
  s = await stand();
  await page.locator('#start').click();
  t.check('abspielen und anhalten', s.lauf && s.t > 0.8 && !(await stand()).lauf, J(s.t));
  await page.evaluate(() => window.werkstatt.springe(4, 99));
  await page.locator('#start').click();
  await page.waitForFunction(() => window.werkstatt.stand().abschnitt >= 5, null, { timeout: 8000 });
  t.check('nach einem Text läuft es weiter', true);
  await page.locator('#start').click();
  await page.locator('#ton').uncheck();

  // Bildformate
  for (const [format, w, h] of [['hoch', 390, 844], ['quer', 832, 220], ['vollquer', 844, 390], ['tablet', 1180, 820]]) {
    await page.locator('#format').selectOption(format);
    await sleep(200);
    const box = await page.locator('#rahmen').boundingBox();
    t.check(`Bildausschnitt ${format}`, Math.abs(box.width / box.height - w / h) < 0.02, `${Math.round(box.width)} × ${Math.round(box.height)}`);
    if (format === 'hoch') { await page.evaluate(() => window.werkstatt.springe(2, 3)); await loaded(); await shot(path.join(run.dir, '2-hoch.jpg')); }
  }
  await page.locator('#format').selectOption('computer');

  // Freier Flug, übernehmen, dieselbe Stelle als Szene
  await page.evaluate(() => window.werkstatt.springe(1, 0.2));
  await sleep(100);
  for (const id of ['anker', 'wege', 'bahn']) await page.locator(`#${id}`).check();
  await page.locator('h1').click();
  await page.keyboard.press('KeyF');
  const before = (await stand()).flug;
  await page.keyboard.down('KeyS'); await sleep(700); await page.keyboard.up('KeyS');
  const r = await page.locator('#schau').boundingBox();
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down(); await page.mouse.move(r.x + r.width / 2 + 60, r.y + r.height / 2 + 10); await page.mouse.up();
  const after = (await stand()).flug;
  t.check('frei fliegen: laufen und drehen', !!before && Math.hypot(...after.eye.map((v, i) => v - before.eye[i])) > 2 && Math.abs(after.yaw - before.yaw) > 0.1, J(after));
  await loaded();
  t.check('Anker, Laufwege und Kamerabahn sind eingeblendet', await page.evaluate(() => document.querySelectorAll('#ueber text').length > 3 && document.querySelectorAll('#ueber path').length > 10));
  await shot(path.join(run.dir, '3-flug.jpg'));
  await page.keyboard.press('KeyK');
  const line = await page.locator('#zeile').inputValue(), clip = await page.evaluate(() => navigator.clipboard.readText());
  t.check('Kamera übernehmen: fertige Zeile in der Zwischenablage', /^camera: \{ shot: 'fest', at: \['[a-z.\-0-9]+', \[.*\]\], look: .* \}$/.test(line) && clip === line, line);
  const same = await page.evaluate(async (text) => {
    const base = new URL('../../../assets/js/os/store/apps/glimmer/', location.href), { compileScene, sceneAt } = await import(new URL('scene/timeline.js', base).href), { sceneEnv } = await import(new URL('scene/setting.js', base).href);
    const { sceneWorld, open } = await import(new URL('../tests/szenen/welt.mjs', location.href).href), { PROBE } = await import(new URL('../tests/szenen/probe.js', location.href).href);
    const camera = Function(`return ({ ${text} }).camera`)(), st = sceneWorld(PROBE[0], { scenes: PROBE }), q = open(st, { scenes: PROBE });
    const c = compileScene({ ...PROBE[0], beats: [{ camera }] }, sceneEnv({ world: q.world, anchor: q.anchor, records: st.records, actors: st.actors, actorId: q.ids[0] }));
    return sceneAt(c, 0, 0).camera;
  }, line);
  t.check('die Zeile ergibt in einer Szene dieselbe Kamera', near(same.eye, after.eye, 0.15) && Math.abs(Math.atan2(Math.sin(same.yaw - after.yaw), Math.cos(same.yaw - after.yaw))) < 0.05, J([same.eye, after.eye]));
  await page.locator('#bezug').selectOption('figur:ich');
  t.check('Bezug auf eine Figur', /at: \['ich', \[/.test(await page.evaluate(() => window.werkstatt.uebernimm('fest'))));
  t.check('Fahrt aus Anfang und Ende', /shot: 'fahrt', from: \['ich'.*to: .*look: .*time: 4/.test(await page.evaluate(() => { window.werkstatt.uebernimm('von'); return window.werkstatt.uebernimm('bis'); })));
  await page.locator('#flug').uncheck();

  // Änderung an der Datei: lädt von selbst neu und nennt die Stelle
  await page.locator('#folge').check();
  await sleep(2000);
  await page.route('**/szenen/probe.js', async (route) => { const res = await route.fetch(); await route.fulfill({ response: res, body: (await res.text()).replace("camera: { shot: 'nah', on: 'wurzelwaechter' }", "camera: { shot: 'nah', on: 'niemand' }") }); });
  await page.waitForFunction(() => window.werkstatt?.meldungen?.().some((m) => m.art === 'fehler'), null, { timeout: 30000 });
  const bad = await page.evaluate(() => window.werkstatt.meldungen().filter((m) => m.art === 'fehler'));
  t.check('geänderte Datei lädt neu, der Fehler nennt die Stelle', bad.some((m) => m.text.startsWith('beats[2].camera.on: „niemand“')), J(bad.map((m) => m.text)));
  await shot(path.join(run.dir, '4-fehler.jpg'));
  await page.unroute('**/szenen/probe.js');
  await page.waitForFunction(() => window.werkstatt?.meldungen?.().length && window.werkstatt.meldungen().every((m) => m.art === 'gut'), null, { timeout: 30000 });
  t.check('nach der Berichtigung ist sie wieder in Ordnung', (await stand()).szene === 'probe.alles');
  await page.locator('#folge').uncheck();

  // Bildprüfung und Musterwelt
  await page.locator('#pruefen').click();
  t.check('Bildprüfung in allen Formaten', (await page.evaluate(() => window.werkstatt.meldungen())).at(-1).text.startsWith('Bild in allen vier'));
  await page.locator('#welt').selectOption('lindhain-nach-dem-abspann-0.95');
  await sleep(2500);
  t.check('Musterwelt laden', (await stand()).abschnitte === 12 && !(await page.evaluate(() => window.werkstatt.fehler)));
} catch (err) { t.check('Ablauf ohne Abbruch', false, err.message.split('\n')[0]); await shot(path.join(run.dir, 'abbruch.jpg')); }
const bad = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${t.lines.join('\n').replaceAll(process.env.HOME, '~')}\n`);
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
