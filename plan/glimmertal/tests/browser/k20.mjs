// Korrekturen K20 · Anzeigen und Touch-Flächen am Handy hochkant, auch im niedrigen Fenster. Ein Profil, ohne Partie, unter einer Minute:
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8120 node plan/glimmertal/tests/browser/k20.mjs
//
// Testseite browser/pages/k20.html hängt ui/hud.js und ui/input.js in die Maße des fableOS-Fensters am Handy. In jeder Größe, mit jeder Gabe und je mit
// Hinweis am Fadenkreuz, langer Meldung und „… schlägt dir etwas zum Bauen vor“:
//   tippbar    Über der Mitte jeder Touch-Fläche, von „Tagebuch“ und jedem Knopf der Gabe liegt nichts, was die Berührung abfängt. Mit einer Gabe
//              lösen echte Berührungen „Faden“, „Vorschlag“ und „Setzen“ genau einmal aus.
//   sichtbar   Ab 390 × 664 liegt keine Anzeige auf einer anderen oder auf einer Fläche: weder der lange Schritt ohne Gabe auf „Geste“,
//              noch der Hinweis des ersten Spielens auf „Ablegen“. Darunter (360 × 640, 320 × 568) genügt tippbar.
//   Tablet     Ein sehr langer Schritt unter der Zeile der Gabe endet über „Geste“, sein Name bleibt.
//   Schritt    Der Name bleibt zu sehen, ohne Gabe auch „bereit“ und die Richtung, und am hohen Handy der Text.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, assertServer, closeAll, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';

const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
await assertServer();
const run = runDir('k20'), t = tally(), J = JSON.stringify, metrics = {};
const browser = await launch();
const { page, logs } = await openContext(browser, { width: 390, height: 844, hasTouch: true });
await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/k20.html`);
await page.waitForFunction(() => window.k20, null, { timeout: 15000 });
const { title, text } = STORY_CHAPTERS.daemmermoor.steps.find((s) => s.id === 'gabe');
await page.evaluate(([title, text]) => {
  k20.hud.setStep({ chapterId: 'daemmermoor', chapterName: 'Dämmermoor', id: 'gabe', index: 4, count: 5, title, text, role: null, control: 'use', ready: 'other', partner: 'Lena' });
  k20.hud.setWay('31 Blöcke Richtung Südwesten');
}, [title, text.both]);
await sleep(2500);                                             // der frische Schritt gleitet herein

const SAY = 'Rosweth: Wenn ihr Steine sucht, legen wir euch jeden dritten Morgen acht Stück Bruchstein in die Kiste am Hof.';
const GIFTS = { 'ohne Gabe': null, Steinruf: { gift: 'steinruf' }, Bauwerk: { gift: 'freiform', freeform: { mode: 'place', id: 'b', text: 'Gartenhaus mit Wintertür', turn: 0, ready: true } } };
const EXTRAS = ['allein', 'Hinweis', 'Meldung', 'Bauvorschlag'];
const set = (gift, extra) => page.evaluate(([gift, extra, say]) => {
  const { hud, giftView, NEWS } = k20;
  hud.setGift(gift && giftView({ ...gift, touch: true }));
  hud.setHint(extra === 'Hinweis' ? { text: 'Ansprechen · Fabius', control: 'use' } : null);
  hud.setStatus(extra === 'Meldung' ? say : '', null, 20000);
  hud.setTeach(extra === 'Bauvorschlag' ? { id: 'ghost', text: NEWS.ghost.touch.replace('{Name}', 'Lena'), done: false } : null);
}, [gift, extra, SAY]).then(() => sleep(300));
const measure = () => page.evaluate(() => {
  const play = document.querySelector('.glim-play'), name = (e) => e.dataset.act || e.className.replaceAll('glim-hud-', '');
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).visibility !== 'hidden'; };
  const all = (sel) => [...play.querySelectorAll(sel)].filter(seen);
  const faces = all('.glim-touch-btn, .glim-hud-journal, .glim-hud-form button'), boxes = all('.glim-hud-pill, .glim-hud-journal, .glim-hud-step, .glim-hud-hint, .glim-hud-status.is-on, .glim-hud-teach');
  const blocked = faces.filter((e) => { const r = e.getBoundingClientRect(), at = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !e.contains(at); }).map(name);
  const laps = [], list = [...new Set([...boxes, ...faces])];
  for (const [i, a] of list.entries()) for (const b of list.slice(i + 1)) {
    if (a.contains(b) || b.contains(a)) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) laps.push(`${name(a)} auf ${name(b)}`);
  }
  const rect = (sel) => all(sel).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })[0] ?? null;
  return { blocked, laps, step: ['title', 'text', 'ready', 'way'].filter((k) => all(`.glim-hud-step-${k}`).length),
    at: { schritt: rect('.glim-hud-step'), gabe: rect('.glim-hud-form'), hinweis: rect('.glim-hud-hint'), meldung: rect('.glim-hud-status.is-on'), lernen: rect('.glim-hud-teach'), geste: rect('[data-act="gesture"]'), faden: rect('[data-act="thread"]') } };
});

for (const [width, height] of [[390, 844], [375, 812], [430, 740], [390, 740], [390, 664], [360, 640], [320, 568]]) {
  await page.setViewportSize({ width, height });
  const size = `${width} × ${height}`, clear = width >= 375;
  for (const [gift, hand] of Object.entries(GIFTS)) for (const extra of EXTRAS) {
    await set(hand, extra);
    const m = await measure(), what = `${size} · ${gift} · ${extra}`;
    metrics[what] = m;
    t.check(`${what}: alles ist zu tippen`, !m.blocked.length, J(m.blocked));
    if (clear) t.check(`${what}: nichts liegt aufeinander`, !m.laps.length, J([m.laps, m.at]));
    if (clear && !hand) t.check(`${what}: Name, „bereit“ und Richtung des Schritts sind zu sehen${height > 800 ? ', der Text auch' : ''}`,
      ['title', 'ready', 'way', ...(height > 800 ? ['text'] : [])].every((k) => m.step.includes(k)), J(m.step));
    if (['390 × 664', '390 × 844'].includes(size)) await page.screenshot({ path: path.join(run.dir, `${width}x${height}-${gift}-${extra}.jpg`.replaceAll(' ', '-')), type: 'jpeg', quality: 76 });
  }
  for (const gift of ['Steinruf', 'Bauwerk']) {
    await set(GIFTS[gift], 'allein');
    await page.evaluate(() => { k20.hits.length = 0; });
    for (const act of ['thread', 'suggest', 'place']) {
      const b = await page.locator(`.glim-touch-btn[data-act="${act}"]`).boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await sleep(120);
    }
    const hits = await page.evaluate(() => [...k20.hits]);
    t.check(`${size} · ${gift}: „Faden“, „Vorschlag“ und „Setzen“ lösen je einmal aus`, J(hits) === J(['thread', 'suggest', 'place']), J(hits));
  }
}
// Tablet: der längste Schritt dreimal hintereinander, darüber die höchste Zeile einer Gabe
await page.evaluate(([title, text]) => k20.hud.setStep({ chapterId: 'daemmermoor', chapterName: 'Dämmermoor', id: 'lang', index: 4, count: 5, title, text, role: null, control: 'use', ready: 'other', partner: 'Lena' }), [title, Array(3).fill(text.both).join(' ')]);
await sleep(2500);
for (const [width, height] of [[820, 1180], [820, 900], [1180, 820]]) {
  await page.setViewportSize({ width, height });
  for (const gift of Object.keys(GIFTS)) {
    await set(GIFTS[gift], 'allein');
    const m = await measure(), what = `Tablet ${width} × ${height} · ${gift} · langer Schritt`, laps = m.laps.filter((x) => /step/.test(x));
    metrics[what] = m;
    t.check(`${what}: liegt auf keiner Fläche, der Name ist zu sehen`, !laps.length && m.step.includes('title'), J([laps, m.step, m.at]));
  }
}
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J({ ...metrics, zeilen: t.lines }, null, 1)}\n`);
const failed = t.done(logs);
await closeAll(browser);
console.log(run.dir);
process.exit(failed ? 1 : 0);
