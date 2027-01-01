// Bedient das echte Tagebuch mit seinen HUD- und Story-Modulen in Desktop- und Touch-Kontexten.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { assertServer, BASE, launch, openContext, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('4u');
const tallying = tally();
const browser = await launch({ headless: true });
const logs = [];
const metrics = { platform: `${process.platform} ${process.arch}`, node: process.version, browser: browser.version(), screens: [] };
const check = (name, value) => assert.ok(tallying.check(name, value), name);
const base = '/assets/js/os/store/apps/glimmer';

try {
  for (const [mode, width, height, touch] of [['Desktop', 1024, 720, false], ['Touch hochkant', 390, 740, true], ['Touch quer', 740, 390, true]]) {
    const context = await openContext(browser, { width, height, hasTouch: touch, tag: `${mode}: ` });
    const { page } = context;
    await page.route(`${BASE}/journal-test`, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>body{margin:0}.glim{position:relative;display:block;width:100vw;height:100dvh}</style><main class="glim"></main>` }));
    await page.goto(`${BASE}/journal-test`);
    await page.evaluate(async (base) => {
      await import(`${base}/ui/theme.js`);
      const { mountHud } = await import(`${base}/ui/hud.js`);
      const { mountJournal } = await import(`${base}/ui/journal.js`);
      const { STORY_CHAPTERS: chapters, blockTable, storyWorld, WORLD } = await import(`${base}/content/catalog.js`);
      const { storyView } = await import(`${base}/sim/story.js`);
      const { createWorld } = await import(`${base}/world/chunks.js`);
      const blocks = blockTable();
      const world = createWorld({ meta: { ...WORLD, seed: 20261203 }, places: storyWorld().places, blocks });
      const root = document.querySelector('.glim');
      const actions = [];
      let forms = 0;
      let closes = 0;
      const actors = { a: { pos: [-21.5, 20, 2.5] }, b: { pos: [-20.5, 20, 2.5] } };
      const anchors = world.anchors();
      const anchor = (placeId, anchorId) => anchors.find(({ placeId: place, id }) => placeId === place && id === anchorId)?.pos;
      const data = { records: { story: { prolog: { step: 'frei', done: ['bruchlandung', 'glimmerfaden', 'ankunft'] },
        altwald: { step: 'start', done: [], stone: [-20, 20, 4], votes: { start: { b: true }, relocate: { b: [-20, 20, 3] } } } },
        ability: { thread: { from: 'prolog' } }, storySettings: { main: { peaceful: false } } },
        actorId: 'a', target: [-20, 20, 2], actors, chapters, anchors };
      const snapshot = () => {
        const { peaceful } = data.records.storySettings.main;
        // Auf dem ursprünglichen 4U-Stand akzeptiert storyView die Spielweise noch als Option.
        return { ...data, peaceful, view: storyView(chapters, data, data.actorId, { anchor, peaceful }) };
      };
      const journal = mountJournal(root, { onAct: (kind, payload) => actions.push({ kind, payload }),
        onClose: () => { closes++; }, onForm: () => { forms++; journal.close(); } });
      const hud = mountHud(root, { blocks, onJournal: () => journal.open(snapshot()) });
      hud.setClock({ label: '18:30', day: 1, night: false });
      hud.setEnergy({ value: 44, max: 80 });
      window.testJournal = { data, open: (recap) => journal.open({ ...snapshot(), recap }), update: () => journal.update(snapshot()),
        actions, forms: () => forms, closes: () => closes, dispose: () => { hud.dispose(); journal.dispose(); } };
    }, base);
    const at = (key) => page.locator(`[data-key="${key}"]`);
    const activate = (loc) => touch ? loc.tap() : loc.click();
    const open = page.getByRole('button', { name: 'Tagebuch', exact: true });
    const size = await open.boundingBox();
    check(`${mode} · HUD-Ziel hat mindestens 44 × 44 Pixel`, size.width >= 44 && size.height >= 44);
    await activate(open);
    const dialog = page.getByRole('dialog', { name: 'Tagebuch' });
    await dialog.waitFor();
    check(`${mode} · fremde und eigene Zustimmung getrennt`,
      (await page.locator('[aria-label="Zustimmungen"] [data-who="other"]').innerText()).includes('Zugestimmt') &&
      (await page.locator('[aria-label="Zustimmungen"] [data-who="self"]').innerText()).includes('Offen'));
    await activate(at('agree'));
    await activate(at('relocate'));
    await activate(at('relocate-other'));
    assert.deepEqual(await page.evaluate(() => window.testJournal.actions.splice(0)), [
      { kind: 'story.agree', payload: { chapterId: 'altwald', stepId: 'start', purpose: 'start' } },
      { kind: 'story.agree', payload: { chapterId: 'altwald', stepId: 'start', purpose: 'relocate', target: [-20, 20, 2] } },
      { kind: 'story.agree', payload: { chapterId: 'altwald', stepId: 'start', purpose: 'relocate', target: [-20, 20, 3] } },
    ]);
    check(`${mode} · Zustimmung und beide Rufaktionen übergeben die erwarteten Weltaktionen`, true);

    await activate(at('tab-map'));
    check(`${mode} · Karte zeigt den versetzten Stein, beide Figuren und den Wald`, await page.locator('.glim-journal-map [data-kind="goal"]').getAttribute('data-pos') === '-20,20,4' &&
      await page.locator('.glim-journal-map [data-kind="self"], .glim-journal-map [data-kind="other"]').count() === 2 &&
      (await page.locator('.glim-journal-legend').innerText()).includes('Altwald'));
    const box = await dialog.boundingBox();
    const overflow = await dialog.evaluate((el) => el.scrollWidth > el.clientWidth);
    check(`${mode} · Dialog liegt ohne horizontalen Überlauf im Fenster`, !overflow && box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height);
    metrics.screens.push({ mode, width, height, button: [size.width, size.height], dialog: [box.width, box.height] });
    if (mode === 'Touch hochkant') await page.screenshot({ path: path.join(run.dir, 'karte-touch.png') });

    await activate(at('tab-chapter'));
    await page.evaluate(() => {
      const test = window.testJournal;
      test.data.records.story.altwald = { step: 'waechter', done: ['start', 'bruecke', 'schrein'], encounter: { hits: 1, last: 'b' } };
      test.update();
    });
    const fightPage = await dialog.innerText();
    check(`${mode} · der Wächter zeigt die Runde und den Kampf in Worten, ohne Knopf zum Schlagen`, fightPage.includes('Runde 2 von 3.') && fightPage.includes('Lieber mit Köpfchen? Stellt auf Friedlich um.') && !await at('strike').count(), fightPage.slice(0, 300));
    await activate(at('peaceful'));
    assert.deepEqual(await page.evaluate(() => window.testJournal.actions.splice(0)), [
      { kind: 'story.peaceful', payload: { enabled: true } },
    ]);
    await page.evaluate(() => {
      const test = window.testJournal;
      test.data.records.storySettings.main.peaceful = true;
      test.data.records.story.altwald.votes = { riddle: { a: 'trennen', b: 'verbinden' } };
      test.update();
    });
    const own = page.locator('[aria-label="Eure Antworten"] [data-who="self"]');
    const other = page.locator('[aria-label="Eure Antworten"] [data-who="other"]');
    check(`${mode} · friedliches Rätsel zeigt abweichende Antworten`, (await own.innerText()).includes('Trennen') && (await other.innerText()).includes('Verbinden'));
    await activate(at('riddle-verbinden'));
    assert.deepEqual(await page.evaluate(() => window.testJournal.actions.splice(0)), [
      { kind: 'story.agree', payload: { chapterId: 'altwald', stepId: 'waechter', purpose: 'riddle', choice: 'verbinden' } },
    ]);
    if (mode === 'Desktop') {
      await page.screenshot({ path: path.join(run.dir, 'raetsel-desktop.png') });
      await at('close').focus();
      await page.keyboard.press('Shift+Tab');
      check(`${mode} · Umschalt-Tab bleibt im Dialog`, await page.evaluate(() => document.activeElement.dataset.key === 'peaceful'));
      await page.keyboard.press('Escape');
      check(`${mode} · Escape schließt und gibt der HUD-Taste den Fokus zurück`, !await dialog.isVisible() && await open.evaluate((el) => el === document.activeElement));
    } else await activate(at('close'));

    await page.evaluate(() => window.testJournal.open(true));
    check(`${mode} · Rückkehr bietet chronologische Wiederholung`, (await dialog.innerText()).includes('Erlebnisse wiederholen') &&
      await dialog.getByText('Zwei Hälften im Dunkeln', { exact: true }).isVisible());
    await page.evaluate(() => {
      const test = window.testJournal;
      test.data.records.story.altwald = { step: 'frei', done: ['start', 'bruecke', 'schrein', 'waechter', 'gabe'] };
      test.data.records.ability.formstab = { from: 'altwald' };
      test.update();
    });
    await activate(at('tab-chapter'));
    check(`${mode} · Formstab ist nach der Freigabe bedienbar`, await at('formstab').textContent() === 'Formstab benutzen');
    await activate(at('formstab'));
    check(`${mode} · Formstab kommt als eigener Bedienimpuls an`, !await dialog.isVisible() && await page.evaluate(() => window.testJournal.forms()) === 1);
    await page.evaluate(() => { window.testJournal.data.formActive = true; window.testJournal.open(false); });
    check(`${mode} · aktiver Formstab kann abgelegt werden`, await at('formstab').textContent() === 'Formstab ablegen');
    await page.evaluate(() => window.testJournal.dispose());
    check(`${mode} · Abbau entfernt HUD und Tagebuch`, !await dialog.isVisible() && !await open.isVisible());
    logs.push(...context.logs);
    await context.close();
  }
} catch (error) {
  logs.push(error.stack);
  process.exitCode = 1;
} finally {
  await browser.close();
  if (tallying.done(logs)) process.exitCode = 1;
  fs.writeFileSync(path.join(run.dir, 'browser.log'), tallying.lines.join('\n') + '\n');
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  console.log(run.id);
}
