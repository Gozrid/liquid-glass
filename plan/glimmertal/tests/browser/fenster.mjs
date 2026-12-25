// fenster.mjs — Fenster von fableOS beim Drehen und Verkleinern der Fläche (Korrektur B3, assets/js/os/wm.js).
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/fenster.mjs
// Teil 1: ein Profil am iPad, Glimmertal im Startmenü und Notizen daneben: drehen, ziehen, einrasten, Handyfläche, Neustart.
// Teil 2: laufende Partie, Gast am iPad: Nach jedem Drehen liegen alle Touch-Flächen frei im Bild und über dem Dock.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, closeAll, desktop, devApp, launch, openContext, runDir, sleep, storeInstall, sysOpen, tally } from '../lib.mjs';
import { WIN, connect, loaded, newWorld, way } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('fenster');
const t = tally();
const J = JSON.stringify;
const metrics = {};
const QUER = { width: 1180, height: 820 }, HOCH = { width: 820, height: 1180 }, HANDY = { width: 390, height: 844 }, HANDYQUER = { width: 844, height: 390 }, LAPTOP = { width: 1280, height: 610 };
const NOTES = '.win[data-app="notes"]';

const turn = async (p, size) => { await p.page.setViewportSize(size); await sleep(500); };
const rect = (p, win = WIN) => p.page.evaluate((sel) => {
  const el = document.querySelector(sel), r = el.getBoundingClientRect(), dock = document.getElementById('dock').getBoundingClientRect(), bar = document.getElementById('menubar').getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), max: el.classList.contains('is-max'),
    innen: r.left >= 0 && r.right <= innerWidth && r.top >= bar.bottom - 1 && r.bottom <= dock.top + 1 };
}, win);
const saved = (p, app = 'glimmer') => p.page.evaluate((id) => { window.dispatchEvent(new Event('pagehide')); return JSON.parse(localStorage.getItem('fableos.session')).find((w) => w.app === id); }, app);
const size = (r) => `${r.w}×${r.h}`;
/** Alle sichtbaren Knöpfe der Spielfläche, die nicht frei im Bild liegen. */
const hidden = (p) => p.page.evaluate((w) => {
  const dock = document.getElementById('dock').getBoundingClientRect();
  const all = [...document.querySelectorAll(`${w} .glim-touch-btn, ${w} .glim-hud button`)].filter((n) => n.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && n.getClientRects().length);
  return { n: all.length, aus: all.filter((n) => {
    const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || r.bottom > dock.top || !(hit && (hit === n || n.contains(hit)));
  }).map((n) => n.dataset.act || n.getAttribute('aria-label') || n.className) };
}, WIN);

const browser = await launch();
const logs = [];
try {
  // ---------- 1 · Schreibtisch ----------
  const p = await openContext(browser, { ...QUER, hasTouch: true, tag: 'Tisch: ' });
  await desktop(p.page);
  await storeInstall(p.page);
  const wm = (fn) => p.page.evaluate(async (src) => { const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href); new Function('wm', `return (${src})(wm)`)(sys.wm); }, fn.toString());
  await wm((w) => w.byApp('store')[0].close());
  await sysOpen(p.page, 'notes');
  await sleep(700);
  const start = await rect(p), notes = await rect(p, NOTES);
  t.check('quer geöffnet: Glimmertal 1100 breit, Notizen in eigener Größe', start.w === 1100 && !start.max && notes.w === 740, `${size(start)} · ${size(notes)}`);
  await turn(p, HOCH);
  const up = await rect(p);
  t.check('hochkant: Glimmertal ist schmaler und liegt ganz im Bild', up.innen && up.w === 804 && up.h === 720 && !up.max, J(up));
  t.check('hochkant: Notizen ändern sich nicht', J(await rect(p, NOTES)) === J({ ...notes, innen: (await rect(p, NOTES)).innen }), size(notes));
  t.check('hochkant: Die Sitzung merkt sich die gewünschte Größe', (await saved(p)).rect.w === 1100, J((await saved(p)).rect));
  await p.shot(path.join(run.dir, '01-hoch.png'));
  await turn(p, QUER);
  const again = await rect(p);
  t.check('zurückgedreht: wieder 1100 breit an der alten Stelle, Notizen unverändert', J(again) === J(start) && J(await rect(p, NOTES)) === J(notes), J(again));

  // Verschieben behält die Wunschgröße, Größe ziehen ersetzt sie
  const drag = async (from, to) => { await p.page.mouse.move(...from); await p.page.mouse.down(); await p.page.mouse.move(...to, { steps: 6 }); await p.page.mouse.up(); await sleep(200); };
  await sysOpen(p.page, 'glimmer');
  await turn(p, HOCH);
  let r = await rect(p);
  await drag([r.x + r.w / 2, r.y + 14], [r.x + r.w / 2, r.y + 114]);
  const low = await rect(p);
  await turn(p, QUER);
  t.check('hochkant verschoben: zurückgedreht gilt trotzdem die alte Größe', low.y === r.y + 100 && size(await rect(p)) === size(start), `${low.y} statt ${r.y}`);
  await turn(p, HOCH);
  r = await rect(p);
  await drag([r.x + r.w + 2, r.y + r.h / 2], [r.x + r.w - 98, r.y + r.h / 2]);
  const own = await rect(p);
  await turn(p, QUER);
  const mine = await rect(p);
  t.check('hochkant selbst schmaler gezogen: Diese Größe bleibt', own.w === r.w - 100 && mine.w === own.w, `${own.w}`);

  // Vergrößert gedreht und dann verkleinert: passt in die Fläche
  const zoom = async () => { await p.page.locator(`${WIN} button.wc.max`).click(); await p.page.mouse.move(5, 400); await sleep(700); };
  await drag([mine.x + mine.w + 2, mine.y + mine.h / 2], [mine.x + mine.w + 302, mine.y + mine.h / 2]);
  const wide = await rect(p);
  await zoom();
  await turn(p, HOCH);
  await zoom();
  const small = await rect(p);
  await turn(p, QUER);
  t.check('quer vergrößert, hochkant verkleinert: ganz im Bild, zurückgedreht wieder so breit wie zuvor', wide.w === mine.w + 300 && small.innen && small.w === 804 && (await rect(p)).w === wide.w, J({ wide: wide.w, small, back: (await rect(p)).w }));

  // Kleine Fläche: vergrößert, danach zurück an die alte Stelle, auch eingerastet
  const before = [await rect(p), await rect(p, NOTES)];
  for (const [name, form] of [['Handy hochkant', HANDY], ['Handy quer', HANDYQUER]]) {
    await turn(p, form);
    t.check(`${name}: beide Fenster vergrößert`, (await rect(p)).max && (await rect(p, NOTES)).max && (await rect(p)).innen, J(await rect(p)));
    t.check(`${name}: gesichert bleibt die normale Lage`, !(await saved(p)).snapped && (await saved(p)).rect.w === before[0].w);
  }
  await turn(p, QUER);
  t.check('Fläche wieder groß: beide Fenster wie zuvor', J([await rect(p), await rect(p, NOTES)]) === J(before), J([await rect(p), before[0]]));
  await sysOpen(p.page, 'glimmer');
  await wm((w) => w.byApp('glimmer')[0].snap('left'));
  await sleep(700);
  const left = await rect(p);
  await turn(p, HANDY);
  await turn(p, QUER);
  t.check('links eingerastet: nach der Handyfläche wieder links', J(await rect(p)) === J(left) && (await saved(p)).snapped === 'left' && !left.max, J(left));
  await wm((w) => w.byApp('glimmer')[0].toggleMax());
  await sleep(700);

  // Neustart hochkant: Die gewünschte Größe übersteht ihn
  await turn(p, HOCH);
  await p.page.reload();
  await p.page.waitForSelector(WIN, { timeout: 20000 });
  await sleep(800);
  const reopened = await rect(p);
  await turn(p, QUER);
  t.check('hochkant neu gestartet, dann quer: wieder die alte Größe', reopened.innen && reopened.w === 804 && (await rect(p)).w === before[0].w, `${reopened.w} → ${(await rect(p)).w}`);

  // Neu geöffnet auf der Handyfläche quer
  await wm((w) => w.closeAll());
  await turn(p, HANDYQUER);
  await sysOpen(p.page, 'notes');
  await sleep(700);
  const tiny = await rect(p, NOTES);
  await turn(p, QUER);
  t.check('im Handy-Querformat geöffnet: vergrößert, auf großer Fläche in eigener Größe', tiny.max && size(await rect(p, NOTES)) === size(notes) && (await rect(p, NOTES)).innen, J([tiny, await rect(p, NOTES)]));

  // Flacher Laptop: normale Fenster wie vor B3, ganz im Bild
  await wm((w) => w.closeAll());
  await turn(p, LAPTOP);
  await sysOpen(p.page, 'notes');
  await sysOpen(p.page, 'glimmer');
  await sleep(700);
  const flat = [await rect(p), await rect(p, NOTES)];
  await turn(p, { ...LAPTOP, height: 560 });
  await turn(p, LAPTOP);
  t.check('1280 × 610: Fenster öffnen in eigener Größe und nicht vergrößert, auch nach einer Änderung der Höhe', flat.every((x) => !x.max && x.innen) && flat[1].w === notes.w && J([await rect(p), await rect(p, NOTES)]) === J(flat), J(flat));
  logs.push(...p.logs);
  await p.close();

  // ---------- 2 · Partie am iPad ----------
  const a = await openContext(browser, { width: 1440, height: 900, tag: 'A: ' });
  const b = await openContext(browser, { ...QUER, hasTouch: true, tag: 'B: ' });
  await devApp(a.page);
  await devApp(b.page);
  await newWorld(a, 'Drehprobe');
  await b.page.locator(way('join')).tap();
  if (!(await connect(a, b)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(b);
  await sleep(1500);
  metrics.touch = {};
  for (const [name, form] of [['quer', QUER], ['hochkant', HOCH], ['zurückgedreht', QUER], ['wieder hochkant', HOCH]]) {
    await turn(b, form);
    await sleep(700);
    const found = await hidden(b), at = await rect(b);
    metrics.touch[name] = { ...found, fenster: at };
    t.check(`Partie ${name}: alle Touch-Flächen frei im Bild und über dem Dock`, found.n >= 9 && !found.aus.length && at.innen, `${found.n} Flächen, Fenster ${size(at)}${found.aus.length ? `, nicht frei: ${found.aus}` : ''}`);
    if (name !== 'wieder hochkant') await b.shot(path.join(run.dir, `02-partie-${name}.png`));
  }
  logs.push(...a.logs, ...b.logs);
} catch (err) {
  t.check('Prüfung ohne Abbruch', false, err.stack || String(err));
} finally {
  await closeAll(browser);
}
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/fenster.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
