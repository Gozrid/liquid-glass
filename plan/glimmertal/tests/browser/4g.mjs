import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, closeAll, runDir, tally } from '../lib.mjs';

await assertServer();
const run = runDir('4g-szene');
const checks = tally();
const logs = [];
const metrics = {};
const browser = await launch({ headless: true });
const url = BASE + '/plan/glimmertal/tests/browser/pages/4g.html';

async function play(peaceful) {
  const name = peaceful ? 'friedlich' : 'abwechselnd';
  const profile = await openContext(browser, { tag: name + ' · ', width: 1200, height: 900 });
  const { page } = profile;
  const click = (slot, action) => page.locator('[data-slot="' + slot + '"] [data-action="' + action + '"]').click();
  const ready = () => page.waitForFunction(() => window.scene4g);
  const state = () => page.evaluate(() => window.scene4g.state());
  const step = () => page.locator('#objective').getAttribute('data-step');
  const screenshot = (label) => page.screenshot({ path: path.join(run.dir, name + '-' + label + '.png') });
  const expect = (label, got, wanted) => {
    assert.deepEqual(got, wanted, label);
    checks.check(name + ' · ' + label, true);
  };
  async function accepted(slot, action) {
    await click(slot, action);
    const feedback = page.locator('#result');
    assert.equal(await feedback.getAttribute('data-accepted'), 'true', await feedback.textContent());
  }
  async function reject(slot, action, reason) {
    await click(slot, action);
    const feedback = page.locator('#result');
    assert.equal(await feedback.getAttribute('data-accepted'), 'false', await feedback.textContent());
    if (reason) assert.equal(await feedback.getAttribute('data-reason'), reason);
  }
  async function travel(station = 'ziel') {
    await page.selectOption('#station', station);
    await click(1, 'arrive');
    await click(2, 'arrive');
  }
  async function mapCell(dx, dz) {
    // Die Zelle des ausgewählten Ortsankers liegt in der Mitte des Rasters (Spalte 10, Zeile 5).
    const bounds = await page.locator('#map').boundingBox();
    const scale = Math.min(bounds.width / 640, bounds.height / 320);
    await page.locator('#map').click({ position: {
      x: bounds.width / 2 + (dx + .5) * 32 * scale,
      y: bounds.height / 2 + (dz + .5) * 32 * scale,
    } });
  }
  async function both(action) {
    await accepted(1, action);
    await accepted(2, action);
  }

  try {
    await page.goto(url);
    await ready();
    if (!peaceful) await page.uncheck('#peaceful');
    expect('Startet am Landeplatz', await step(), 'bruchlandung');
    await travel();
    const beforeMove = await state();
    await click(1, 'east');
    const afterMove = await state();
    const first = Object.values(afterMove.actors).find((actor) => actor.slot === 1).id;
    assert.ok(afterMove.actors[first].pos[0] > beforeMove.actors[first].pos[0], 'Ost-Taste bewegt erste Figur');
    await both('start');
    expect('Nach Zustimmung beider kommt die erste Saat', await step(), 'saat');
    await travel();
    await accepted(1, 'sow');
    expect('Die erste Saat schickt beide ins Dorf', await step(), 'ankunft');
    await travel('hedda');
    await accepted(1, 'quest-accept');
    await accepted(1, 'quest-complete');
    expect('Echter Dorfauftrag abgeschlossen', (await state()).records.villageQuest.hedda.stage, 'completed');
    await travel();
    await both('step');
    expect('Danach flackert der Glimmstein', await step(), 'glimmerfaden');
    await travel();
    await reject(1, 'step', 'locked');
    await click(1, 'evening');
    await both('step');
    expect('Faden ist gemeinsam freigeschaltet', !!(await state()).records.ability.thread, true);
    expect('Prolog abgeschlossen, der Altwald beginnt bei Jorin', await step(), 'auftakt');
    await travel('person');
    await accepted(1, 'talk');
    expect('Nach dem Gespräch ist der Altwald freigegeben', await step(), 'start');
    await travel();

    if (peaceful) {
      await mapCell(0, 0);
      await accepted(1, 'build');
      await reject(1, 'start', 'occupied');
      await page.locator('#set-target').click();
      await both('relocate');
      const moved = (await state()).records.story.altwald.stone;
      expect('Beide rufen den eingelassenen Stein zu einem freien Platz', Array.isArray(moved), true);
      expect('Einmauerung bleibt als Steinblock erhalten', await page.evaluate(() => window.scene4g.block([-20, 20, 1])), 'block.stone');
      await screenshot('stein-versetzt');
      await travel();
    }

    await both('start');
    expect('Brückenreparatur ist das nächste Ziel', await step(), 'bruecke');
    if (!peaceful) {
      await travel();
      await click(1, 'west');
      await click(1, 'west');
      await page.check('#floor');
      for (const dx of [-3, -4, -5]) {
        await mapCell(dx, 0);
        await accepted(1, 'build');
      }
      await page.uncheck('#floor');
      for (let i = 0; i < 9; i++) await click(1, 'west');
      assert.ok((await state()).actors[first].pos[0] < -32, 'Figur ist über den eigenen Weg zur Schreinseite gelaufen');
      expect('Auf dem selbst gebauten Weg bleibt das Ziel die Brücke', await step(), 'bruecke');
      await screenshot('eigener-uebergang');
    }
    await travel('schrein');
    await reject(1, 'step', 'out_of_reach');
    expect('Vorzeitiger Schreinbesuch gibt den Formstab nicht frei', await page.locator('#ability').getAttribute('data-formstab'), 'false');
    await travel();
    await both('step');
    expect('Brücke hergestellt, Schrein ist das nächste Ziel', await step(), 'schrein');
    expect('Planken erschienen in der Brückenlücke', await page.evaluate(() => window.scene4g.block([-27, 19, 2])), 'block.plank');
    if (!peaceful) expect('Eigene Steinblöcke bleiben bei der Reparatur erhalten',
      await page.evaluate(() => window.scene4g.block([-27, 19, 1])), 'block.stone');
    await travel();
    await reject(2, 'step', 'locked');
    await accepted(1, 'hold');
    await both('step');
    expect('Wurzelwächter erreicht', await step(), 'waechter');
    await travel();
    if (peaceful) {
      await accepted(1, 'verbinden');
      await accepted(2, 'trennen');
      expect('Abweichende Entscheidungen lassen das Rätsel offen', await step(), 'waechter');
      assert.match(await page.locator('[data-slot="1"]').textContent(), /Wahl der anderen Figur · trennen/);
      await screenshot('abweichende-wahl');
      const pending = await state();
      await page.locator('#resume').click();
      await ready();
      expect('Unterbrechung erhält Revision, Figuren und Einzelwahlen', await state(), pending);
      await accepted(2, 'verbinden');
      expect('Die richtige Antwort führt zur Handlung, noch nicht weiter', [await step(), (await state()).records.story.altwald.encounter.calm], ['waechter', { n: 0 }]);
      await page.evaluate(() => window.waechter.calm());
    } else {
      await reject(2, 'strike', 'not_ready');
      await page.evaluate(() => window.waechter.fight(1));
      expect('Eine Runde ist gewonnen', [await step(), (await state()).records.story.altwald.encounter.hits], ['waechter', 1]);
      await page.evaluate(() => window.waechter.fight());
    }

    expect('Nur der Wächterabschluss öffnet die gemeinsame Annahme', await step(), 'gabe');
    await accepted(1, 'step');
    expect('Einzelne Zustimmung gibt den Formstab nicht frei', await page.locator('#ability').getAttribute('data-formstab'), 'false');
    await accepted(2, 'step');
    expect('Formstab ist gemeinsam freigegeben', await page.locator('#ability').getAttribute('data-formstab'), 'true');
    expect('Danach geht es mit dem Formstab an den Hof', await step(), 'probe');
    const completed = await state();
    await click(2, 'repeat');
    expect('Wiederholte Zustimmung erzeugt keine neue Revision', await state(), completed);
    expect('Gabe erscheint genau einmal im Kapitelabschluss', completed.records.story.altwald.done.filter((id) => id === 'gabe').length, 1);
    await page.locator('#resume').click();
    await ready();
    expect('Neuladen nach Freigabe ergibt denselben Stand', await state(), completed);
    await screenshot('formstab');
    await travel();
    await accepted(2, 'form');
    expect('Danach wartet Jorin auf die Heimkehr', await step(), 'heimkehr');
    await travel('person');
    await accepted(2, 'talk');
    expect('Das zweite Gespräch mit Jorin schließt das Kapitel', (await state()).records.story.altwald.step, 'frei');
    metrics[name] = { revision: completed.rev, tick: completed.clock.tick, finished: completed.records.story, abilities: completed.records.ability };
  } catch (error) {
    checks.check(name + ' · Lauf', false, error.message);
    await screenshot('fehler').catch(() => {});
    throw error;
  } finally {
    logs.push(...profile.logs);
    await profile.close();
  }
}

try {
  for (const peaceful of [true, false]) {
    try { await play(peaceful); } catch (error) { checks.note(error.stack); }
  }
} finally {
  await closeAll(browser);
}

const failed = checks.done(logs);
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  'Aufruf: GLIMMER_URL=' + BASE + ' node plan/glimmertal/tests/browser/4g.mjs',
  'Arbeitskopie ' + WHERE + ' · HEAD ' + commit,
  'Node ' + process.version + ' · ' + os.platform() + ' ' + os.arch() + ' · Chromium ' + browser.version() + ' headless',
  ...checks.lines,
  '',
].join('\n'));
process.exitCode = failed ? 1 : 0;
