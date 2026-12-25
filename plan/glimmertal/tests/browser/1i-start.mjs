// 1I · Startmenü mit Weltliste — Browserprüfung der Integration:
//   GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/1i-start.mjs
// Testseite browser/pages/1i-start.html lädt ui/start.js dieser Arbeitskopie in ein nachgebildetes fableOS-Fenster.
// Geprüft: Verhalten ohne Weltliste wie in Phase 0, Liste (lädt, leer, gefüllt), öffnen, Datei sichern, löschen mit Rückfrage,
// neue Welt mit Namen, Welt aus Datei, Meldung, Aufräumen, Maße der Knöpfe für Touch.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1i-start.html`;
const J = JSON.stringify;

await assertServer();
const { dir, id } = runDir('1i');
const t = tally();
const browser = await launch();
const A = await openContext(browser, { width: 820, height: 1180 });
const { page } = A;
await page.goto(PAGE);
await page.waitForFunction(() => window.glimReady === true);
const calls = () => page.evaluate(() => window.glim.calls());
const sel = (s) => `#root ${s}`;

try {
  console.log(`\n== 1 Ohne Weltliste: wie in Phase 0`);
  await page.evaluate(() => window.glim.mount('plain'));
  t.check('drei Wege, keine Liste', J(await page.$$eval(sel('[data-way]'), (b) => b.map((x) => [x.dataset.way, x.disabled]))) === J([['open', false], ['join', false], ['build', false]])
    && !(await page.isVisible(sel('.glim-worlds'))));
  await page.click(sel('[data-way="open"]'));
  await page.click(sel('[data-way="join"]'));
  await page.click(sel('[data-way="build"]'));
  t.check('jeder Weg meldet sich einmal', J(await calls()) === J([['open'], ['join'], ['build']]));

  console.log(`\n== 1b Hofprobe (1K): der Weg erscheint nur mit Rückruf`);
  const waysOf = () => page.$$eval(sel('[data-way]'), (b) => b.map((x) => [x.dataset.way, x.disabled, x.querySelector('span').textContent, x.querySelector('small').textContent]));
  await page.evaluate(() => window.glim.mount('plain', null, { probe: true }));
  const plainWays = await waysOf();
  t.check('ohne Weltliste: „Hofprobe“ steht nach „Welt öffnen“', J(plainWays.map((w) => w[0])) === J(['open', 'probe', 'join', 'build']) && plainWays[1][1] === false, J(plainWays));
  await page.evaluate(() => window.glim.mount('list', [], { probe: true }));
  const listWays = await waysOf();
  t.check('mit Weltliste: „Hofprobe“ steht nach „Neue Welt“ und sagt, dass eine neue Welt entsteht',
    J(listWays.map((w) => w[0])) === J(['open', 'probe', 'join', 'build']) && listWays[1][2] === 'Hofprobe' && /neue Welt/.test(listWays[1][3]), J(listWays));
  await page.click(sel('[data-way="probe"]'));
  await page.click(sel('[data-way="probe"]'));
  t.check('jeder Klick meldet sich einmal', J(await calls()) === J([['probe'], ['probe']]));
  const fit = async () => page.$eval(sel('[data-way="probe"]'), (b) => { const r = b.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height), over: b.scrollWidth > b.clientWidth + 1 }; });
  const wide = await fit();
  await A.shot(path.join(dir, '1b-hofprobe.png'));
  await page.setViewportSize({ width: 390, height: 700 });
  const slim = await fit();
  await A.shot(path.join(dir, '1b-hofprobe-schmal.png'));
  await page.setViewportSize({ width: 820, height: 1180 });
  t.check('der Knopf fasst seinen Erklärsatz, auch auf schmaler Fläche', !wide.over && !slim.over && wide.h >= 48 && slim.h >= 48, J({ wide, slim }));

  console.log(`\n== 2 Weltliste`);
  await page.evaluate(() => window.glim.mount('list', null));
  t.check('lädt: Hinweis statt Liste', (await page.textContent(sel('.glim-worlds'))).includes('werden geladen'));
  await page.evaluate(() => window.glim.setWorlds([]));
  t.check('leer: Hinweis auf neue Welt und Beitritt', (await page.textContent(sel('.glim-world-empty'))).includes('Noch keine Welt'));
  const worlds = [
    { worldId: 'w-eins', name: 'Unser Hof', savedAt: Date.UTC(2026, 11, 2, 13, 30), shared: true },
    { worldId: 'w-zwei', name: 'Testwelt mit einem ziemlich langen Namen, der gekürzt wird', savedAt: Date.UTC(2026, 11, 1, 9, 5), shared: false },
  ];
  await page.evaluate((w) => window.glim.setWorlds(w), worlds);
  const rows = await page.$$eval(sel('.glim-world'), (els) => els.map((el) => ({ id: el.dataset.world, name: el.querySelector('b').textContent, sub: [...el.querySelectorAll('small')].map((x) => x.textContent).join(' · '), shared: el.querySelector('[data-where]').dataset.where === 'both' })));
  t.check('zwei Welten in der gegebenen Reihenfolge mit Name und Sicherungsstand', rows.length === 2 && rows[0].id === 'w-eins' && rows[0].name === 'Unser Hof'
    && rows[0].sub.includes('auf beiden Geräten') && rows[0].shared && rows[1].sub.includes('auf diesem Gerät') && !rows[1].shared && rows[0].sub.includes('2026'), J(rows));
  t.check('der Weg heißt jetzt „Neue Welt“', (await page.textContent(sel('[data-way="open"] span'))) === 'Neue Welt');
  await page.click(sel('[data-world="w-zwei"] [data-act="open-world"]'));
  await page.click(sel('[data-world="w-eins"] [data-act="export-world"]'));
  t.check('Öffnen und Datei melden die Welt', J(await calls()) === J([['world', 'w-zwei'], ['export', 'w-eins']]));
  await A.shot(path.join(dir, '1-weltliste.png'));

  console.log(`\n== 3 Löschen mit Rückfrage`);
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-world"]'));
  t.check('Rückfrage nennt die Welt, noch nichts gemeldet', (await page.textContent(sel('[data-world="w-zwei"] b'))).includes('löschen?') && (await calls()).length === 0);
  const ask3 = (id) => page.evaluate((w) => ({ text: document.querySelector(`#root [data-world="${w}"] small`).textContent, acts: [...document.querySelectorAll(`#root [data-world="${w}"] button`)].map((b) => `${b.dataset.act}:${b.textContent}`) }), id);
  const withFile = ['remove-first-export:Erst als Datei sichern', 'remove-yes:Löschen', 'remove-no:Behalten'];
  const only = await ask3('w-zwei');
  t.check('nie geteilt: Die Frage nennt die einzige Kopie und bietet vor „Löschen“ die Datei an', only.text === 'Das ist die einzige Kopie. Danach ist die Welt für immer weg.' && J(only.acts) === J(withFile), J(only));
  await A.shot(path.join(dir, '3-loeschen-einzige-kopie.png'));
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-first-export"]'));
  await page.evaluate((w) => window.glim.setWorlds(w), worlds);                         // wie nach jeder neuen Liste: Die Frage bleibt offen
  t.check('„Erst als Datei sichern“ sichert, die Welt ist noch da und die Frage bleibt offen', J(await calls()) === J([['export', 'w-zwei']]) && J(await ask3('w-zwei')) === J(only));
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-no"]'));
  await page.click(sel('[data-world="w-eins"] [data-act="remove-world"]'));
  const twin = await ask3('w-eins');
  t.check('auf beiden Geräten: Die Frage sagt es, ohne Knopf für die Datei', twin.text === 'Die Welt verschwindet nur von diesem Gerät. Beim letzten Sichern lag sie auch auf dem anderen.' && J(twin.acts) === J(withFile.slice(1)), J(twin));
  await page.evaluate((w) => window.glim.setWorlds(w), [{ ...worlds[0], shared: false, sharedBefore: true }, worlds[1]]);
  const later = await ask3('w-eins');
  t.check('geteilt und danach hier weitergespielt: Die Frage nennt den älteren Stand und bietet die Datei an', later.text === 'Auf dem anderen Gerät liegt nur ein älterer Stand. Was danach kam, gibt es nur hier.' && J(later.acts) === J(withFile), J(later));
  await page.click(sel('[data-world="w-eins"] [data-act="remove-no"]'));
  await page.evaluate((w) => window.glim.setWorlds(w), worlds);
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-world"]'));
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-no"]'));
  t.check('„Behalten“ stellt die Zeile wieder her', (await page.isVisible(sel('[data-world="w-zwei"] [data-act="open-world"]'))) && (await calls()).length === 0);
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-world"]'));
  await page.click(sel('[data-world="w-zwei"] [data-act="remove-yes"]'));
  t.check('„Löschen“ meldet die Welt einmal', J(await calls()) === J([['remove', 'w-zwei']]));
  await page.evaluate((w) => window.glim.setWorlds(w), worlds.slice(0, 1));
  t.check('nach dem Löschen steht eine Welt in der Liste', (await page.$$(sel('.glim-world'))).length === 1);

  console.log(`\n== 3b Löschfrage nach frisch gelesener Liste`);
  const stale = { ...worlds[0], seen: { stamp: 1 } };
  const now = { ...stale, shared: false, sharedBefore: true, seen: { stamp: 2 } };
  await page.evaluate(([w, fresh]) => window.glim.mount('list', w, { fresh }), [[stale], [now]]);
  await page.click(sel('[data-act="remove-world"]'));
  await page.waitForSelector(sel('[data-act="remove-yes"]'));
  t.check('die Frage liest erst frisch und nennt dann den neuen Stand samt Datei', J(await calls()) === J([['ask', 'w-eins']]) && J(await ask3('w-eins')) === J(later), J(await ask3('w-eins')));
  await page.click(sel('[data-act="remove-yes"]'));
  t.check('„Löschen“ meldet den Stand, den die Frage gezeigt hat', J(await calls()) === J([['remove', 'w-eins', now.seen]]));
  const early = await page.evaluate(() => { window.glim.ask('w-eins'); document.querySelector('#root [data-act="remove-yes"]').click(); return window.glim.calls(); });
  await page.waitForTimeout(700);
  await page.click(sel('[data-act="remove-yes"]'));
  t.check('erneut gestellt nimmt sie den zweiten Klick eines Doppelklicks nicht an, danach schon', early.length === 0 && (await calls()).length === 1);
  await page.evaluate((w) => window.glim.mount('list', w, { fresh: [] }), [stale]);
  await page.click(sel('[data-act="remove-world"]'));
  await page.waitForFunction(() => document.querySelector('#root .glim-worlds').dataset.count === '0');
  t.check('ist die Welt inzwischen weg, kommt keine Frage', !(await page.$(sel('[data-act="remove-yes"]'))));
  await calls();
  await page.evaluate((w) => window.glim.mount('list', w), worlds.slice(0, 1));

  console.log(`\n== 4 Neue Welt`);
  t.check('Formular ist anfangs zu', !(await page.isVisible(sel('.glim-new'))));
  await page.click(sel('[data-way="open"]'));
  const form = await page.evaluate(() => ({ value: document.querySelector('#root [data-field="world-name"]').value, focus: document.activeElement?.dataset?.field, def: window.glim.DEFAULT_WORLD_NAME }));
  t.check('Formular mit Vorgabename im Fokus, der Weg weicht', form.value === form.def && form.focus === 'world-name' && !(await page.isVisible(sel('[data-way="open"]'))), J(form));
  await page.keyboard.press('Enter');
  // 7N: onNew erhält als zweite Angabe die gewählte Tageslänge, ohne Wahl die Vorgabe 14 (ui/start.js · onNew(name, { dayLength }))
  const DAY = { dayLength: 14 };
  t.check('Eingabe legt mit dem Vorgabenamen an', J(await calls()) === J([['new', 'Unser Hof', DAY]]) && !(await page.isVisible(sel('.glim-new'))));
  await page.click(sel('[data-way="open"]'));
  await page.fill(sel('[data-field="world-name"]'), '   Lindenhof  ');
  await page.click(sel('[data-act="create"]'));
  t.check('Name ohne Leerraum am Rand', J(await calls()) === J([['new', 'Lindenhof', DAY]]));
  await page.click(sel('[data-way="open"]'));
  await page.fill(sel('[data-field="world-name"]'), '   ');
  await page.click(sel('[data-act="create"]'));
  t.check('leerer Name fällt auf die Vorgabe zurück', J(await calls()) === J([['new', 'Unser Hof', DAY]]));
  await page.click(sel('[data-way="open"]'));
  const max = await page.evaluate(() => { const f = document.querySelector('#root [data-field="world-name"]'); return [f.maxLength, window.glim.WORLD_NAME_MAX]; });
  await page.click(sel('[data-act="create-cancel"]'));
  t.check('Länge begrenzt, Abbrechen schließt ohne Meldung', max[0] === max[1] && max[1] === 40 && (await calls()).length === 0 && (await page.isVisible(sel('[data-way="open"]'))));

  console.log(`\n== 5 Welt aus Datei und Meldung`);
  const tmp = path.join(dir, 'beispiel.glimmertal.world');
  fs.writeFileSync(tmp, '{"type":"glimmertal.world","format":1,"world":{}}');
  await page.setInputFiles(sel('[data-field="world-file"]'), tmp);
  await page.waitForFunction(() => window.glim.pending() > 0, null, { timeout: 5000 }).catch(() => {});
  const imp = await calls();
  t.check('Datei wird gelesen und mit Namen gemeldet', imp.length === 1 && imp[0][0] === 'import' && imp[0][1].includes('glimmertal.world') && imp[0][2] === 'beispiel.glimmertal.world', J(imp));
  fs.rmSync(tmp);
  await page.evaluate(() => window.glim.notice('Diese Datei ist keine Glimmertal-Welt.', 'error'));
  t.check('Meldung erscheint als Fehler', (await page.textContent(sel('.glim-start-note'))) === 'Diese Datei ist keine Glimmertal-Welt.' && (await page.getAttribute(sel('.glim-start-note'), 'data-kind')) === 'error');
  await page.evaluate(() => window.glim.notice(''));
  t.check('leere Meldung blendet aus', !(await page.isVisible(sel('.glim-start-note'))));

  console.log(`\n== 6 Maße und Aufräumen`);
  const sizes = await page.$$eval(sel('button'), (bs) => bs.filter((b) => b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return [b.dataset.way || b.dataset.act, Math.round(r.width), Math.round(r.height)]; }));
  t.check('alle sichtbaren Knöpfe sind mindestens 40 Pixel hoch und 44 breit', sizes.length >= 6 && sizes.every((s) => s[2] >= 40 && s[1] >= 44), J(sizes));
  const over = await page.evaluate(() => { const b = document.querySelector('#root .glim-start-box').getBoundingClientRect(); return [...document.querySelectorAll('#root .glim-world')].every((w) => { const r = w.getBoundingClientRect(); return r.left >= b.left - 1 && r.right <= b.right + 1; }); });
  t.check('lange Namen sprengen die Zeile nicht', over);
  await page.setViewportSize({ width: 390, height: 700 });
  const narrow = await page.evaluate(() => document.querySelector('#root .glim-start').scrollWidth <= document.querySelector('#root .glim-start').clientWidth + 1);
  t.check('auf schmaler Fläche ohne waagerechtes Rollen', narrow);
  await A.shot(path.join(dir, '2-schmal.png'));
  await page.evaluate(() => { window.glim.dispose(); window.glim.dispose(); });
  t.check('dispose räumt alles ab, auch doppelt', (await page.evaluate(() => window.glim.left())) === 0);
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${err?.message || err}`, false);
} finally {
  await closeAll(browser);
}
const failed = t.done(A.logs);
fs.writeFileSync(path.join(dir, 'protokoll.txt'), `Arbeitskopie ${WHERE}, Adresse ${BASE}\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${id}: ${path.relative(process.cwd(), dir)}`);
process.exit(failed ? 1 : 0);
