// Korrektur S2 · Dauerhafter Speicher und der Weg auf den Home-Bildschirm:
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/1i-dauerhaft.mjs
// Echte App im echten Fenster, navigator.storage und Browserkennung sind nachgestellt (Safari selbst läuft hier nicht).
// Geprüft: „Anlegen“, „Beitreten“ und „Welt aus Datei laden“ bitten je Sitzung einmal, der Hinweis steht nur in Safari und auf dem
// iPad, nur mit Welten, nur bei Nein und nicht in der installierten App, „Später“ gilt sieben Tage. Der echte iPad-Durchgang
// (Tab, Datei, Home-Bildschirm, laden, spielen) bleibt eine Geräteprüfung.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, WHERE, ROOT, assertServer, launch, openContext, desktop, storeInstall, runDir, tally, closeAll } from '../lib.mjs';

const WIN = '.win[data-app="glimmer"]';
const KEEP = `${WIN} [data-field="keep"]`;
const act = (id) => `${WIN} [data-act="${id}"]`;
const DAY = 24 * 60 * 60 * 1000;
const J = JSON.stringify;
const UA = {
  ipad: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 5 },   // so meldet sich ein iPad
  mac: { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15', platform: 'MacIntel', maxTouchPoints: 0 },
};
/** Vor der Seite: Browserkennung und navigator.storage. answer = Antwort auf persist(), 'none' heißt: Schnittstelle fehlt, 'throws': sie wirft. */
const fake = (o) => `(${((opt) => {
  const set = (k, v) => Object.defineProperty(Navigator.prototype, k, { configurable: true, get: () => v });
  for (const [k, v] of Object.entries(opt.ua || {})) set(k, v);
  if (opt.standalone) set('standalone', true);
  const seen = window.__persist = { asked: 0, granted: false };
  const fail = () => Promise.reject(new TypeError('Absicht'));
  set('storage', opt.answer === 'none' ? undefined : {
    persisted: () => (opt.answer === 'throws' ? fail() : Promise.resolve(seen.granted)),
    persist: () => { seen.asked += 1; if (opt.answer === 'throws') return fail(); seen.granted = opt.answer; return Promise.resolve(opt.answer); },
    estimate: () => Promise.resolve({ usage: 0, quota: 1e9 }),
  });
}).toString()})(${J(o)});`;

await assertServer();
const run = runDir('1i-dauerhaft');
const t = tally();
t.note(`Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1i-dauerhaft.mjs`);
const browser = await launch();
const logs = [];
const asked = (p) => p.page.evaluate(() => window.__persist.asked);
const hint = async (p) => { await p.page.waitForTimeout(500); return p.page.evaluate((s) => { const e = document.querySelector(s); return e && !e.hidden ? e.querySelector('p').textContent : null; }, KEEP); };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 }).catch(() => {});
const list = (p) => p.page.waitForFunction((w) => { const x = document.querySelector(`${w} .glim-worlds`); return x && x.dataset.count !== ''; }, WIN, { timeout: 15000 });
async function open(tag, opt, size = {}) {
  const p = await openContext(browser, { tag: `${tag}: `, init: fake(opt), ...size });
  await desktop(p.page);
  await storeInstall(p.page);
  await list(p);
  return p;
}
async function back(p) {
  await p.page.click(`${WIN} .glim-lobby [data-act="back"]`);
  await list(p);
}
async function create(p) {
  await p.page.click(`${WIN} [data-way="open"]`);
  await p.page.click(act('create'));
  await back(p);
}
const join = async (p) => { await p.page.click(`${WIN} [data-way="join"]`); await back(p); };
async function load(p, file) {
  await p.page.setInputFiles(`${WIN} [data-field="world-file"]`, file);
  await p.page.waitForSelector(`${WIN} .glim-world, ${WIN} .glim-panel`, { timeout: 10000 });
}
const close = async (p) => { logs.push(...p.logs); await p.close(); };
const later = (p, ago) => p.page.evaluate((ms) => localStorage.setItem('fableos.app.glimmer.keepLater', JSON.stringify(Date.now() - ms)), ago);
const PAD = { width: 820, height: 1180, hasTouch: true };
const TEXT = (where) => `Eure Welten können verloren gehen. Safari löscht Daten von Seiten, die du länger als eine Woche nicht besuchst. ${where} bleiben eure Welten erhalten.`;

try {
  t.note('== iPad, der Browser sagt Nein');
  const A = await open('A', { ua: UA.ipad, answer: false }, PAD);
  t.check('ohne Welten: kein Hinweis, die leere Liste nennt den Weg zurück', (await hint(A)) === null
    && (await A.page.textContent(`${WIN} .glim-world-empty`)) === 'Noch keine Welt auf diesem Gerät. Lege eine neue an. Habt ihr schon eine gemeinsame, lass dich von deiner Mitspielerin einladen, dann kommt sie zurück.');
  t.check('das Öffnen allein bittet um nichts', (await asked(A)) === 0);
  await create(A);
  t.check('„Anlegen“ bittet einmal um dauerhaften Speicher', (await asked(A)) === 1, `${await asked(A)}-mal`);
  t.check('bei Nein steht der Hinweis über der Weltliste', (await hint(A)) === TEXT('Als App auf dem Home-Bildschirm')
    && await A.page.evaluate((w) => !!(document.querySelector(`${w} [data-field="keep"]`).compareDocumentPosition(document.querySelector(`${w} .glim-worlds`)) & Node.DOCUMENT_POSITION_FOLLOWING), WIN), J(await hint(A)));
  await shot(A, '1-hinweis-ipad');
  await A.page.click(act('keep-how'));
  const how = await A.page.evaluate((s) => { const e = document.querySelector(s); return { title: e.querySelector('h3').textContent, intro: e.querySelectorAll('p')[1].textContent, steps: [...e.querySelectorAll('li')].filter((x) => x.offsetParent).map((x) => x.textContent) }; }, KEEP);
  t.check('„So geht’s“ nennt die fünf Schritte', how.title === 'Glimmertal auf den Home-Bildschirm' && how.intro === 'Die App hat einen eigenen Speicher und beginnt ohne Welten. Nimm sie deshalb mit:' && J(how.steps) === J([
    'Tippe hier in der Weltliste bei jeder Welt auf „Datei“.',
    'Tippe in Safari auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“.',
    'Öffne fableOS vom Home-Bildschirm und lade Glimmertal im App Store.',
    'Wähle „Welt aus Datei laden“. Oder tritt deiner Mitspielerin bei, dann kommt die gemeinsame Welt von selbst.',
    'Spiele ab jetzt nur noch dort. Der Safari-Tab bekommt neue Fortschritte nicht mit.']), J(how));
  await shot(A, '2-so-gehts-ipad');
  const [dl] = await Promise.all([A.page.waitForEvent('download', { timeout: 10000 }), A.page.click(act('export-world'))]);
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'glimmer-dauerhaft-')), 'hof.glimmertal.world');
  fs.copyFileSync(await dl.path(), file);
  t.check('„Datei“ geht, während die Schritte offen bleiben', await A.page.isVisible(`${KEEP} ol`));
  await A.page.setViewportSize({ width: 390, height: 780 });
  const fit = await A.page.evaluate((s) => { const e = document.querySelector(s); const m = e.closest('.glim-start'); return { wide: m.scrollWidth <= m.clientWidth + 1, small: [...e.querySelectorAll('button')].every((b) => b.getBoundingClientRect().height >= 44) }; }, KEEP);
  t.check('auch auf schmaler Fläche ohne waagerechtes Rollen, Knöpfe mindestens 44 Pixel hoch', fit.wide && fit.small, J(fit));
  await A.page.setViewportSize({ width: PAD.width, height: PAD.height });
  await create(A);
  await join(A);
  await load(A, file);
  t.check('weitere Welten, Beitreten und Laden bitten in derselben Sitzung nicht noch einmal', (await asked(A)) === 1, `${await asked(A)}-mal`);
  await A.page.click(act('menu')).catch(() => {});
  await list(A);
  await hint(A);
  await A.page.click(act('keep-later'));
  t.check('„Später“ blendet den Hinweis aus', (await hint(A)) === null);
  await join(A);
  t.check('… auch beim nächsten Startmenü', (await hint(A)) === null);
  await later(A, 7 * DAY - 60000);
  await join(A);
  t.check('kurz vor Ablauf von sieben Tagen bleibt er aus', (await hint(A)) === null);
  await later(A, 7 * DAY + 1000);
  await join(A);
  t.check('nach sieben Tagen steht er wieder da', (await hint(A)) !== null);
  await close(A);

  t.note('== iPad, der Browser sagt Ja');
  const B = await open('B', { ua: UA.ipad, answer: true }, PAD);
  await load(B, file);
  t.check('„Welt aus Datei laden“ bittet einmal, bei Ja steht kein Hinweis', (await hint(B)) === null && (await asked(B)) === 1 && !!(await B.page.$(`${WIN} .glim-world`)));
  await create(B);
  t.check('ist der Speicher schon dauerhaft, wird nicht gefragt', (await asked(B)) === 1 && (await hint(B)) === null);
  await close(B);

  t.note('== installierte App auf dem iPad');
  const C = await open('C', { ua: UA.ipad, answer: false, standalone: true }, PAD);
  await create(C);
  t.check('in der installierten App steht kein Hinweis, auch bei Nein', (await hint(C)) === null && !!(await C.page.$(`${WIN} .glim-world`)));
  await close(C);

  t.note('== Safari auf dem Mac');
  const D = await open('D', { ua: UA.mac, answer: false });
  await join(D);
  t.check('„Beitreten“ bittet einmal, ohne Welten steht kein Hinweis', (await asked(D)) === 1 && (await hint(D)) === null);
  await create(D);
  t.check('auf dem Mac heißt es „Als App im Dock“', (await hint(D)) === TEXT('Als App im Dock'), J(await hint(D)));
  await D.page.click(act('keep-how'));
  await shot(D, '3-so-gehts-mac');
  await close(D);

  t.note('== andere Browser, fehlende und fehlerhafte Schnittstelle');
  const E = await open('E', { answer: false });
  await create(E);
  t.check('Chrome: gefragt wird, einen Hinweis gibt es nicht', (await asked(E)) === 1 && (await hint(E)) === null);
  await close(E);
  for (const [tag, answer] of [['F', 'none'], ['G', 'throws']]) {
    const F = await open(tag, { ua: UA.ipad, answer }, PAD);
    await create(F);
    t.check(`navigator.storage ${answer === 'none' ? 'fehlt' : 'wirft'}: zählt als Nein, die Welt entsteht trotzdem`, (await hint(F)) !== null && !!(await F.page.$(`${WIN} .glim-world`)));
    await close(F);
  }
} catch (err) {
  t.check(`Lauf ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 4).join(' | '));
}
await closeAll(browser);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${new Date().toISOString()} · Node ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
