// b6-entwurf.mjs — „Testwelt“ und Fensterschließen verlieren keinen Entwurf (Korrektur B6). Ein Profil, echte Knöpfe:
//   node plan/glimmertal/tests/browser/b6-entwurf.mjs
// Prüfhilfe: Der Umbau selbst geht über debug.draft.apply des Baumeisters, der fehlgeschlagene Schreibvorgang über einen
// Zugriff auf IndexedDB, der einmal scheitert.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, closeAll, closeApp, desktop, launch, openContext, runDir, sleep, storeInstall, sysOpen, tally } from '../lib.mjs';
import { WIN, ses, stateIs, way } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('b6-entwurf');
const t = tally();
const J = JSON.stringify;
const CELL = [25, 1, 25];
const ED = `${WIN} .glim-ed`;
const browser = await launch();
const p = await openContext(browser, { width: 1280, height: 860, tag: '' });
const { page } = p;
page.setDefaultTimeout(15000);

const ed = (fn, arg) => ses(p, new Function('s', 'arg', `return (${fn})(s.editor.debug, arg)`), arg);
const open = async () => {
  await page.locator(way('build')).click();
  await page.locator(`${WIN} [data-act="weidenhang"]`).click();
  await page.waitForSelector(`${WIN} .glim-play[data-view="builder"][data-state="ready"]`);
};
const reopen = async () => { await sysOpen(page, 'glimmer'); await page.waitForSelector(way('build')); await open(); };
/** Setzt den Prüfblock, wie eine Spielerin ihn setzt: ein zurücknehmbarer Schritt, danach steht „geändert“. */
const build = (blockId) => ed((d, [pos, id]) => { d.draft.apply({ cells: [{ pos, blockId: id }] }); return d.dirty(); }, [CELL, blockId]);
const block = () => ed((d, pos) => d.cell(...pos), CELL);
const click = (act) => page.locator(`${ED} [data-act="${act}"]`).click();
const ask = () => page.evaluate((s) => {
  const el = document.querySelector(`${s} .glim-ed-ask`);
  return { offen: !el.hidden, text: el.querySelector('p').textContent, knoepfe: [...el.querySelectorAll('button')].map((b) => b.textContent) };
}, ED);
const toMenu = async () => {
  await stateIs(p, 'lobby');
  await page.locator(`${WIN} [data-act="back"]`).first().click();
  await stateIs(p, 'menu');
  await ses(p, (s) => s.settled());
};
const PLANK = 'block.plank', STONE = 'block.stone', GLASS = 'block.glass';

try {
  await desktop(page);
  await storeInstall(page);

  // Testwelt ohne Änderungen: keine Frage
  await open();
  const shipped = await block();
  await click('test');
  t.check('ohne Änderungen öffnet „Testwelt“ sofort', await stateIs(p, 'lobby'));
  await toMenu();

  // Testwelt mit Änderungen: die Frage, weiterbauen, sichern und testen
  await open();
  await build(PLANK);
  await click('test');
  const q = await ask();
  t.check('Umbauen, „Testwelt“: Die Frage kommt im Wortlaut', q.offen && await stateIs(p, 'builder')
    && q.text === 'Der Entwurf hat Änderungen, die noch nicht gesichert sind. In der Testwelt sind sie zu sehen, im Baumeister gehen sie sonst verloren.'
    && J(q.knoepfe) === J(['Weiterbauen', 'Ohne Sichern testen', 'Sichern und testen']), J(q));
  await p.shot(path.join(run.dir, '01-frage-testwelt.png'));
  await click('ask-cancel');
  t.check('„Weiterbauen“ bleibt im Baumeister, der Umbau steht noch', !(await ask()).offen && await stateIs(p, 'builder') && await block() === PLANK);
  await click('test');
  await click('ask-save');
  await stateIs(p, 'lobby');
  const inWorld = await ses(p, (s, pos) => {
    const place = s.net.store.peek().places.find((x) => x.place.id === 'weidenhang').place;
    const cell = place.cells.find((c) => c[0] === pos[0] && c[1] === pos[1] && c[2] === pos[2]);
    return cell ? place.palette[cell[3]] : null;
  }, CELL);
  await toMenu();
  await open();
  t.check('„Sichern und testen“: Umbau in der Testwelt und danach im Baumeister', inWorld === PLANK && await block() === PLANK && !await ed((d) => d.dirty()), J(inWorld));

  // Ohne Sichern testen
  await build(STONE);
  await click('test');
  await click('ask-discard');
  await toMenu();
  await open();
  t.check('„Ohne Sichern testen“: Im Baumeister liegt der gesicherte Stand', await block() === PLANK, String(await block()));

  // Verwerfen
  await build(STONE);
  await click('back');
  const back = await ask();
  t.check('„Menü“ fragt weiter mit den bisherigen Texten', J(back.knoepfe) === J(['Weiterbauen', 'Verwerfen', 'Sichern und zurück'])
    && back.text === 'Der Entwurf hat Änderungen, die noch nicht gesichert sind. Ohne Sichern gehen sie verloren.', J(back));
  await click('ask-discard');
  await stateIs(p, 'menu');
  await open();
  t.check('„Verwerfen“: Der alte Stand ist da', await block() === PLANK, String(await block()));

  // Fenster schließen, neu öffnen
  await build(STONE);
  await closeApp(page);
  await reopen();
  t.check('Umbauen, Fenster schließen, neu öffnen: Der Umbau ist da', await block() === STONE && !await ed((d) => d.dirty()), String(await block()));

  // Schließen, während gerade gesichert wird und danach noch etwas dazukam
  await build(PLANK);
  await ed((d, [pos, id]) => { d.save(); d.draft.apply({ cells: [{ pos, blockId: id }] }); }, [CELL, GLASS]);
  await closeApp(page);
  await reopen();
  t.check('Schließen mitten im Sichern: Der jüngste Stand gewinnt', await block() === GLASS, String(await block()));

  // Unverändert schließen schreibt nichts
  const savedAt = () => page.evaluate(() => new Promise((ok, no) => {
    const r = indexedDB.open('fableos-glimmer');
    r.onerror = () => no(r.error);
    r.onsuccess = () => { const g = r.result.transaction('drafts').objectStore('drafts').get('weidenhang'); g.onsuccess = () => { r.result.close(); ok(g.result.savedAt); }; };
  }));
  const at = await savedAt();
  await closeApp(page);
  await sleep(300);
  t.check('ohne Änderungen schreibt das Schließen nichts', await savedAt() === at);

  // Sichern scheitert: der Baumeister bleibt offen
  await reopen();
  await build(PLANK);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () { IDBObjectStore.prototype.put = put; throw new DOMException('Kein Platz', 'QuotaExceededError'); };
  });
  await click('test');
  await click('ask-save');
  await page.waitForFunction((s) => document.querySelector(`${s} .glim-ed-msg`)?.dataset.kind === 'error', ED);
  t.check('Sichern scheitert: Der Baumeister bleibt offen und meldet es', await stateIs(p, 'builder') && await ed((d) => d.dirty()) && await block() === PLANK, await page.textContent(`${ED} .glim-ed-msg`));
  await page.waitForFunction((s) => getComputedStyle(document.querySelector(`${s} .glim-ed-msg`)).opacity === '1', ED);
  await p.shot(path.join(run.dir, '02-sichern-scheitert.png'));
  await click('test');
  await click('ask-save');
  t.check('zweiter Versuch: Testwelt öffnet', await stateIs(p, 'lobby'));
  t.note(`Ausgangsstand der Prüfzelle: ${shipped}`);
} catch (err) {
  t.check('Prüfung ohne Abbruch', false, err.stack || String(err));
  await p.shot(path.join(run.dir, 'abbruch.png'));
} finally {
  await closeAll(browser);
}
const failed = t.done(p.logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/b6-entwurf.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
