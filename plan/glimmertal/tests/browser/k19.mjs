// k19.mjs — Handy quer, Abspann, Hilfe im Baumeister und Kleinigkeiten der Eingabe (Korrekturen B15, B21, B22, B23).
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k19.mjs [quer andere partie abbruch hilfen finale vorn abspann baumeister eingabe suche]
// Ohne Angabe laufen alle Teile. „partie“, „abbruch“, „hilfen“, „finale“ und „vorn“ brauchen zwei Profile. Abgebrochene Berührungen und das fehlende Loslassen am Mac schickt die
// Prüfung als Ereignisse in die Seite, denn beides löst nur das Betriebssystem aus.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, closeAll, closeApp, desktop, devApp, inApp, launch, mod, openContext, runDir, sleep, storeInstall, sysOpen, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, stateIs, way } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { playedWorld, sceneWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));

await assertServer();
const run = runDir('k19');
const t = tally();
const J = JSON.stringify;
const metrics = {};
const pick = process.argv.slice(2);
const browser = await launch();
const logs = [];
const TURN = `${WIN} .glim-turn`;
const APP = 'assets/js/os/store/apps/glimmer';

async function part(name, fn) {
  if (pick.length && !pick.includes(name)) return;
  console.log(`\n${name}`);
  try { await fn(); } catch (err) { t.check(`${name} · ohne Abbruch`, false, err.stack || String(err)); }
}
const open = async (form) => { const c = await openContext(browser, form); c.page.setDefaultTimeout(15000); return c; };
const done = async (...list) => { for (const c of list) { logs.push(...c.logs); await c.close(); } };
const size = async (c, width, height) => { await c.page.setViewportSize({ width, height }); await sleep(600); };
const board = (c) => c.page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return null;
  const box = el.querySelector('.glim-panel-box'), b = box.querySelector('button').getBoundingClientRect(), r = box.getBoundingClientRect(), g = el.closest('.glim').getBoundingClientRect();
  return { text: box.querySelector('p').textContent, passt: r.top >= g.top && r.bottom <= g.bottom && b.height >= 44, flaeche: [g.width, g.height].map(Math.round), fokus: el.contains(document.activeElement) };
}, TURN);
const shot = (c, name) => c.shot(path.join(run.dir, `${name}.png`));

// ---------- B15 ----------
await part('quer', async () => {
  for (const [w, h, touch, want] of [[844, 390, true, true], [667, 375, true, true], [390, 844, true, false], [1024, 768, true, false], [1180, 820, true, false], [844, 390, false, false], [1280, 800, false, false]]) {
    const c = await open({ width: w, height: h, hasTouch: touch });
    await devApp(c.page);
    await sleep(500);
    const b = await board(c);
    t.check(`B15 · ${w} × ${h} ${touch ? 'mit Touch' : 'mit Maus'}: ${want ? 'Tafel steht ganz im Bild' : 'keine Tafel'}`, want ? !!b?.passt && b.fokus && b.text === 'Halte das Handy bitte hochkant. Quer ist zu wenig Platz für die Tasten.' : !b, J(b));
    if (want) await shot(c, `b15-${w}x${h}`);
    if (w === 1024 || w === 1280) {
      // kleinstes Fenster auf großer Fläche
      const el = await c.page.evaluate(async (s) => {
        const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href);
        const win = sys.wm.byApp('glimmer')[0];
        Object.assign(win.el.style, { width: '640px', height: '440px' });
        await new Promise((r) => setTimeout(r, 400));
        const g = document.querySelector(`${s} .glim`);
        return [g.clientWidth, g.clientHeight];
      }, WIN);
      t.check(`B15 · ${w} × ${h}: auch im kleinsten Fenster keine Tafel`, el[1] <= 420 && !(await board(c)), J(el));
    }
    await done(c);
  }
  // Eingabe übersteht das Drehen
  const c = await open({ width: 1000, height: 800, hasTouch: true });
  await desktop(c.page);
  await storeInstall(c.page);                 // der App Store braucht für seine Seitenleiste mehr Breite als das Handy
  await size(c, 390, 844);
  await c.page.locator(way('open')).tap();
  const field = `${WIN} [data-field="world-name"]`;
  await c.page.fill(field, 'Unser halber Na');
  await c.page.evaluate((s) => document.querySelector(s).setSelectionRange(3, 7), field);
  const look = () => c.page.evaluate((s) => { const f = document.querySelector(s); return { text: f.value, von: f.selectionStart, bis: f.selectionEnd, fokus: document.activeElement === f, offen: !!f.offsetHeight }; }, field);
  const before = await look();
  await size(c, 844, 390);
  const during = await board(c);
  const under = await c.page.evaluate((s) => { const f = document.querySelector(s); f.focus(); return document.activeElement === f; }, field);
  await c.page.keyboard.press('Tab');
  await c.page.keyboard.press('Tab');
  const kept = (await board(c))?.fokus;
  await size(c, 390, 844);
  t.check('B15 · Startmenü: Beim Drehen steht die Tafel, zurückgedreht sind Name, Markierung und Fokus wie zuvor', !!during && !(await board(c)) && J(before) === J(await look()) && before.fokus, J([before, await look()]));
  t.check('B15 · Unter der Tafel ist nichts bedienbar, Tab bleibt auf ihr', !under && kept);
  await size(c, 844, 390);
  await c.page.locator(`${TURN} [data-act="sideways"]`).tap();
  const gone = !(await board(c));
  await size(c, 390, 844);
  await size(c, 844, 390);
  const again = !(await board(c));
  await shot(c, 'b15-trotzdem');
  await c.page.evaluate((s) => document.querySelector(`${s} .wc.close`).click(), WIN);
  await sleep(700);
  await sysOpen(c.page, 'glimmer');
  await sleep(900);
  t.check('B15 · „Trotzdem weiter“ gilt auch nach dem nächsten Drehen, nach dem Neuöffnen steht die Tafel wieder', gone && again && !!(await board(c)), J([gone, again]));
  await done(c);
});

// Notizen liegen über Glimmertal: Die Tafel erscheint dahinter, geschrieben wird weiter in den Notizen
await part('andere', async () => {
  const c = await open({ width: 390, height: 844, hasTouch: true });
  await devApp(c.page);
  await sysOpen(c.page, 'notes');
  const area = '.win[data-app="notes"] .notes-area';
  await c.page.waitForSelector(area);
  await sleep(500);
  await c.page.focus(area);
  await c.page.keyboard.type('Ein');
  const there = () => c.page.evaluate((s) => document.activeElement === document.querySelector(s), area);
  const seen = [await there()];
  await size(c, 844, 390);
  const up = !!(await board(c));
  seen.push(await there());
  await c.page.keyboard.type('kauf');
  await size(c, 390, 844);
  const down = !(await board(c));
  seen.push(await there());
  await c.page.keyboard.type('en');
  const text = await c.page.inputValue(area);
  t.check('B15 · Notizen vorn: Drehen lässt Fokus und Eingabe dort, hin wie zurück', up && down && seen.every(Boolean) && text.endsWith('Einkaufen'), J({ up, down, seen, text }));
  await done(c);
});

await part('partie', async () => {
  const A = await open({ width: 1280, height: 800, tag: 'A: ' });
  const B = await open({ width: 390, height: 844, hasTouch: true, tag: 'B: ' });
  await devApp(A.page);
  await devApp(B.page);
  await newWorld(A, 'Drehprobe');
  await B.page.locator(way('join')).tap();
  await stateIs(B, 'lobby');
  await size(B, 844, 390);
  const lobby = !!(await board(B));
  await size(B, 390, 844);
  t.check('B15 · Lobby: Tafel quer, hochkant wieder weg', lobby && !(await board(B)));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(B);
  await sleep(1500);
  await shot(B, 'b23-handy-hochkant');
  const texts = await B.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-touch-btn.mid`)].map((b) => {
    const s = b.lastElementChild, r = s.getBoundingClientRect(), o = b.getBoundingClientRect();
    return { name: s.textContent, schrift: getComputedStyle(s).fontSize, text: Math.round(r.width * 10) / 10, breit: b.clientWidth, h: o.height, links: Math.round((r.left - o.left) * 10) / 10 };
  }), WIN);
  metrics.flaechen = texts;
  t.check('B23 · Kleine Touch-Flächen: Schrift 11 Pixel, mindestens 60 breit, jeder Name passt hinein', texts.length >= 7 && texts.every((x) => x.schrift === '11px' && x.h >= 60 && x.text <= x.breit), J(texts));

  // Laufen, mitten im Lauf kippen
  const cdp = await B.ctx.newCDPSession(B.page);
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const me = async () => { const m = await dbg(B, (d) => d.me()); return { pos: m.pos, yaw: m.yaw }; };
  const from = await me();
  await finger('touchStart', [[130, 500, 1]]);
  await finger('touchMove', [[130, 455, 1]]);
  await sleep(700);
  const walked = await me();
  await size(B, 844, 390);
  await sleep(400);
  const still = await me();
  await finger('touchMove', [[135, 300, 1]]);
  await sleep(500);
  const later = await me();
  const states = await Promise.all([stateIs(A, 'playing', 500), stateIs(B, 'playing', 500)]);
  const clock = () => Promise.all([A, B].map((p) => dbg(p, (d) => d.tick())));
  const t0 = await clock();
  await sleep(600);
  const t1 = await clock();
  const b = await board(B);
  await shot(B, 'b15-partie');
  await finger('touchEnd', []);
  await size(B, 390, 844);
  const back = await me();
  const far = (p, q) => Math.hypot(p.pos[0] - q.pos[0], p.pos[2] - q.pos[2]);
  t.check('B15 · Partie: Mitten im Lauf gekippt bleibt die Figur stehen, zurückgedreht steht sie noch dort', !!b && far(from, walked) > 0.5 && far(still, later) < 0.05 && far(still, back) < 0.05 && still.yaw === back.yaw, J({ from, walked, still, later, back }));
  t.check('B15 · Partie: Die Welt läuft auf beiden Geräten weiter', states.every(Boolean) && t1.every((n, i) => n > t0[i]), J([states, t0, t1]));
  const p1 = await me();
  await finger('touchStart', [[130, 500, 2]]);
  await finger('touchMove', [[130, 545, 2]]);
  await sleep(700);
  await finger('touchEnd', []);
  t.check('B15 · Partie: danach läuft sie wieder', !(await board(B)) && far(p1, await me()) > 0.5);
  // Offenes Inventar
  await B.page.locator(`${WIN} .glim-touch-btn[data-act="inventory"]`).tap();
  await sleep(300);
  const inv = () => B.page.evaluate((w) => { const n = document.querySelector(`${w} [data-view="inventory"]`); return !!n && n.offsetHeight > 0; }, WIN);
  const was = await inv();
  await size(B, 844, 390);
  await size(B, 390, 844);
  t.check('B15 · Partie: Ein offenes Inventar ist nach dem Drehen noch offen', was && await inv());
  await B.page.keyboard.press('Escape');

  // Schnellleiste am Computer
  const keys = await A.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-hud-key`)].map((n) => getComputedStyle(n).fontSize), WIN);
  t.check('B23 · Ziffern der Schnellleiste: 11 Pixel', keys.length === 9 && keys.every((x) => x === '11px'), J(keys));
  await A.page.locator(`${WIN} .glim-hud-bar`).screenshot({ path: path.join(run.dir, 'b23-leiste.png') });
  await size(A, 700, 700);
  await A.page.locator(`${WIN} .glim-hud-bar`).screenshot({ path: path.join(run.dir, 'b23-leiste-schmal.png') });
  await size(A, 1280, 800);
  for (const theme of ['dark', 'light']) {
    await A.page.evaluate((x) => { document.documentElement.dataset.theme = x; }, theme);
    const c = await kbd(A);
    metrics[`kbd-${theme}`] = c;
    t.check(`B23 · Tasten in der Partie, Thema ${theme}: Kontrast mindestens 4,5`, c.some((x) => x.text === 'J') && c.every((x) => x.kontrast >= 4.5), J(c));
    await A.page.locator(`${WIN} .glim-hud-journal`).screenshot({ path: path.join(run.dir, `b23-tagebuch-${theme}.png`) });
  }
  // Quer gekippt, während die Grafik weg ist (D9): Was bedienbar ist, folgt der Tafel, die gerade oben liegt
  const free = () => B.page.evaluate((w) => { const g = document.querySelector(`${w} .glim`), d = g.querySelector('.glim-panel.graphics'); return [!!g.querySelector('.glim-turn'), !!d, g.querySelector('.glim-stage').inert, g.querySelector('.glim-over').inert, !!d?.contains(document.activeElement)].map(Number).join(''); }, WIN);
  await size(B, 844, 390);
  const layers = [await free()];
  await dbg(B, (d) => { window.k19lose = d.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.k19lose.loseContext(); return true; });
  await sleep(4500);
  layers.push(await free());
  await size(B, 390, 844);
  layers.push(await free());
  await size(B, 844, 390);
  await B.page.evaluate(() => window.k19lose.restoreContext());
  await sleep(1500);
  layers.push(await free());
  await size(B, 390, 844);
  layers.push(await free());
  t.check('B15 · Tafel und „Das Bild ist weg“ zugleich: Darunter bleibt alles gesperrt, am Ende ist alles wieder bedienbar', J(layers) === J(['10110', '11110', '01101', '10110', '00000']), J(layers));
  // „Trotzdem weiter“ quer: nur Zeichen, die Namen bleiben für Vorlesehilfen
  await size(B, 844, 390);
  await B.page.locator(`${TURN} [data-act="sideways"]`).tap();
  await sleep(200);
  const signs = await B.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-touch-btn.mid`)].map((b) => ({ name: b.getAttribute('aria-label'), text: b.lastElementChild.getBoundingClientRect().width, zeichen: b.querySelector('svg').getBoundingClientRect().width, breit: b.offsetWidth })), WIN);
  t.check('B23 · Handy quer: Kleine Flächen zeigen nur das Zeichen, der Name steht im aria-label', signs.length >= 7 && signs.every((x) => x.name && x.text === 0 && x.zeichen >= 20 && x.breit >= 44), J(signs));
  await shot(B, 'b23-handy-quer');
  await size(B, 820, 1180);
  await shot(B, 'b23-ipad-hochkant');
  await size(B, 1180, 820);
  await shot(B, 'b23-ipad-quer');
  await done(A, B);
});

// Unter der Tafel endet die Verbindung
await part('abbruch', async () => {
  const A = await open({ width: 1280, height: 800, tag: 'A: ' });
  const B = await open({ width: 390, height: 844, hasTouch: true, tag: 'B: ' });
  await devApp(A.page);
  await devApp(B.page);
  await newWorld(A, 'Abbruchprobe');
  await B.page.locator(way('join')).tap();
  await stateIs(B, 'lobby');
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(B);
  await size(B, 844, 390);
  const up = !!(await board(B));
  await closeApp(A.page);
  const paused = await stateIs(B, 'paused');
  await sleep(300);
  const over = (await board(B))?.fokus;
  await size(B, 390, 844);
  const at = await B.page.evaluate((w) => { const a = document.activeElement; return { pause: !!a.closest(`${w} .glim-over .glim-panel`), wo: a.className || a.tagName }; }, WIN);
  t.check('B15 · Verbindung endet unter der Tafel: Der Fokus bleibt auf ihr, hochkant liegt er auf der Pause', up && paused && over && !(await board(B)) && at.pause, J({ up, paused, over, at }));
  await done(A, B);
});

// Was k08 und k10 dazugebracht haben: Frage nach der Figur, Figuren-Editor beim ersten Betreten, Hinweiskasten, Seite „Steuerung“
await part('hilfen', async () => {
  const A = await open({ width: 1280, height: 800, tag: 'A: ' });
  const B = await open({ width: 390, height: 844, hasTouch: true, tag: 'B: ', hints: true });
  await devApp(A.page);
  await devApp(B.page);
  /** Kippen und zurück: Deckt die Tafel alles in Glimmertal ab (Mitteilungen von fableOS dürfen darüberliegen), und ist die Fläche danach samt Fokus wie zuvor? */
  const tilt = async (name, sel, extra = () => null) => {
    const look = () => B.page.evaluate(([w, s]) => { const e = document.querySelector(`${w} ${s}`), a = document.activeElement; return { da: !!e?.getClientRects().length, fokus: !!e?.contains(a) && (a.dataset.act || a.dataset.field || a.tagName), text: e?.innerText ?? '' }; }, [WIN, sel]);
    const before = { ...await look(), extra: await extra() };
    await size(B, 844, 390);
    const free = await B.page.evaluate((w) => {
      const g = document.querySelector(`${w} .glim`).getBoundingClientRect(), out = [];
      for (let i = 1; i < 12; i += 1) for (let k = 1; k < 8; k += 1) { const e = document.elementsFromPoint(g.x + g.width * i / 12, g.y + g.height * k / 8).find((n) => n.closest('.glim')); if (!e?.closest('.glim-turn')) out.push(e?.className || e?.tagName); }
      return out;
    }, WIN);
    const b = await board(B);
    const under = await look();
    await shot(B, `b15-ueber-${name}`);
    await size(B, 390, 844);
    const after = { ...await look(), extra: await extra() };
    return { ok: before.da && !!b?.passt && b.fokus && !free.length && !(await board(B)) && J(before) === J(after), under, seen: { before, b, free, after } };
  };
  await B.page.locator(`${WIN} [data-act="controls"]`).tap();
  const menu = await tilt('steuerung-menue', '.glim-controls');
  t.check('B15 · Seite „Steuerung“ im Startmenü: Die Tafel deckt sie ganz ab, danach ist sie samt Fokus wie zuvor', menu.ok, J(menu.seen));
  await B.page.locator(`${WIN} .glim-controls [data-act="done"]`).tap();
  // Welt aus einer Datei geöffnet (S6)
  const world = playedWorld('altwald', 'bruecke');
  await B.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'probe.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
  await B.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).tap();
  await B.page.waitForSelector(`${WIN} .glim-over [data-act="figure-1"]`);
  const who = await tilt('frage', '.glim-over .glim-panel');
  t.check('B15 · Frage nach der Figur: Die Tafel deckt sie ganz ab, danach ist sie samt Fokus wie zuvor', who.ok && who.seen.after.text.includes('Welche Figur spielst du'), J(who.seen));
  await B.page.locator(`${WIN} .glim-over .glim-panel [data-act="menu"]`).tap();
  await stateIs(B, 'menu');
  await newWorld(A, 'Hilfenprobe');
  await B.page.locator(way('join')).tap();
  await stateIs(B, 'lobby');
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(B);
  await B.page.waitForSelector(`${WIN} .glim-av`);
  await sleep(500);
  const name = `${WIN} .glim-av input`;
  await B.page.fill(name, 'Halb');
  const figure = await tilt('figur', '.glim-av', () => B.page.inputValue(name));
  t.check('B15 · Figuren-Editor: Die Tafel deckt ihn ganz ab, danach sind Name und Fokus wie zuvor', figure.ok && figure.seen.after.extra === 'Halb', J(figure.seen));
  await B.page.locator(`${WIN} .glim-av [data-act="cancel"]`).tap();
  await B.page.waitForSelector(`${WIN} [data-glim-teach]:not([hidden])`);
  const hint = await tilt('hinweis', '[data-glim-teach]', () => dbg(B, (d) => d.teach().step));
  t.check('B15 · Hinweiskasten: Unter der Tafel ist er weg, seine Zeit steht, danach zeigt er denselben Hinweis', hint.ok && !hint.under.da && !!hint.seen.after.text, J(hint));
  await B.page.locator(`${WIN} .glim-touch-btn[data-act="menu"]`).tap();
  await B.page.locator(`${WIN} .glim-panel [data-act="controls"]`).tap();
  const page = await tilt('steuerung', '.glim-controls');
  t.check('B15 · Seite „Steuerung“ in der Partie: Die Tafel deckt sie ganz ab, danach ist sie samt Fokus wie zuvor', page.ok, J(page.seen));
  await done(A, B);
});

// Der Abspann beginnt noch unter der Schlussblende der letzten Szene: unter der Tafel wartet er trotzdem
await part('finale', async () => {
  const { SCENES, allScenes } = await import(mod('glimmer/scene/list.js'));
  const A = await H.profile(browser, 'A', 'computer'), B = await H.profile(browser, 'B', 'hoch');
  await H.play(A, B, sceneWorld(SCENES.find((s) => s.id === 'finale.tal'), { scenes: allScenes() }));
  if (!(await H.both([A, B], (p) => H.plays(p, 'finale.tal'))).every(Boolean)) throw new Error('finale.tal beginnt nicht');
  const credits = (p) => p.page.evaluate((w) => { const e = document.querySelector(`${w} [data-view="credits"]`); return { offen: e.dataset.open === 'true', seite: e.dataset.page, fokus: e.contains(document.activeElement) }; }, WIN);
  const opened = (p) => p.page.waitForSelector(`${WIN} [data-view="credits"][data-open="true"]`, { timeout: 20000 }).then(() => true, () => false);
  await H.skip(B);
  await size(B, 844, 390);
  const up = await board(B);
  // A schreibt gerade in den Notizen: Der Abspann öffnet sich dahinter und blättert, ohne den Fokus zu nehmen
  const NOTES = '.win[data-app="notes"] .notes-area';
  await sysOpen(A.page, 'notes');
  await A.page.waitForSelector(NOTES);
  await sleep(500);
  await A.page.focus(NOTES);
  await A.page.keyboard.type('Milch');
  await A.page.evaluate((w) => document.querySelector(`${w} .glim-scene [data-act="skip"]`).click(), WIN);
  const other = await opened(A);
  const notes = () => A.page.evaluate((s) => document.activeElement === document.querySelector(s), NOTES);
  const behind = [await notes()];
  await H.over(B);
  await sleep(9000);
  behind.push(await notes());
  await A.page.keyboard.type(' und Brot');
  const list = await A.page.inputValue(NOTES), paged = await credits(A);
  t.check('Fokus · Der Abspann öffnet sich und blättert hinter den Notizen: Er bleibt dort, geschrieben wird weiter', behind.every(Boolean) && list.endsWith('Milch und Brot') && paged.offen && Number(paged.seite) > 0 && !paged.fokus, J({ behind, list, paged }));
  await sysOpen(A.page, 'glimmer');
  await sleep(300);
  t.check('Fokus · Glimmertal wieder vorn: Der offene Abspann bekommt ihn', (await credits(A)).fokus, J(await credits(A)));
  const under = await credits(B), still = await board(B);
  await shot(B, 'b15-abspann-wartet');
  await size(B, 390, 844);
  await opened(B);
  const after = await credits(B);
  await shot(B, 'b15-abspann-danach');
  t.check('B15 · Abspann nach der letzten Szene: Unter der Tafel bleibt er zu, am Computer der anderen ist er offen', !!up?.fokus && other && !under.offen && !!still?.fokus, J({ up, other, under, still }));
  t.check('B15 · Zurückgedreht öffnet er sich auf der ersten Seite, mit dem Fokus darin', after.offen && after.seite === '0' && after.fokus, J(after));
  // Mitten im Abspann gekippt: Auch dann blättert er nicht ungesehen
  await size(B, 844, 390);
  await sleep(9000);
  const held = await credits(B);
  await size(B, 390, 844);
  const back = await credits(B);
  await sleep(8500);
  const later = await credits(B);
  t.check('B15 · Offener Abspann: Unter der Tafel bleibt die Seite stehen, danach blättert er samt Fokus weiter', held.offen && held.seite === '0' && back.seite === '0' && back.fokus && later.seite === '1' && later.fokus, J({ held, back, later }));
  await done(A, B);
});

// Eine Tafel erscheint, während die Notizen vorn liegen: Sie lässt ihnen den Fokus und bekommt ihn, sobald Glimmertal wieder vorn ist
await part('vorn', async () => {
  const A = await open({ width: 1280, height: 800, tag: 'A: ' });
  const B = await open({ width: 1280, height: 800, tag: 'B: ' });
  await devApp(A.page);
  await devApp(B.page);
  await newWorld(A, 'Fokusprobe');
  await B.page.click(way('join'));
  await stateIs(B, 'lobby');
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(B);
  const area = '.win[data-app="notes"] .notes-area';
  await sysOpen(B.page, 'notes');
  await B.page.waitForSelector(area);
  await sleep(500);
  const at = () => B.page.evaluate(([w, a]) => {
    const f = document.activeElement, box = document.querySelector(`${w} .glim-over > .glim-panel:last-child .glim-panel-box`);
    return { tafel: box?.querySelector('h2').textContent ?? '', fokus: f === document.querySelector(a) ? 'notizen' : box?.contains(f) ? (f.dataset.act ?? 'tafel') : f.className || f.tagName };
  }, [WIN, area]);
  const write = async (text) => { await B.page.focus(area); await B.page.keyboard.type(text); return (await B.page.inputValue(area)).endsWith(text); };
  /** Dasselbe Notizfenster wieder nach vorn. sysOpen() öffnete jedes Mal ein neues, und Alt mit der Taste unter Esc holte dann dieses. */
  const toNotes = async () => {
    await B.page.evaluate(async () => { const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href); sys.wm.focus(sys.wm.byApp('notes')[0]); });
    await B.page.focus(area);
    await sleep(300);
  };
  /** Klick auf ein sichtbares Stück der Titelleiste */
  const bar = async () => {
    const p = await B.page.evaluate((w) => {
      const b = document.querySelector(`${w} .win-bar`), r = b.getBoundingClientRect();
      for (let x = r.left + 100; x < r.right - 10; x += 10) { const e = document.elementFromPoint(x, r.top + 6); if (e && b.contains(e) && !e.closest('button')) return [x, r.top + 6]; }
      return null;
    }, WIN);
    if (!p) throw new Error('Titelleiste verdeckt');
    await B.page.mouse.click(...p);
  };
  const ways = [['Alt und die Taste unter Esc', () => B.page.keyboard.press('Alt+Backquote')], ['Titelleiste', bar], ['Symbol', () => sysOpen(B.page, 'glimmer')]];
  const away = (hidden) => A.page.evaluate((x) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (x ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  const probe = async (title) => {
    const first = await at(), typed = await write('Einkaufen');
    t.check(`Fokus · „${title}“ erscheint, während die Notizen vorn liegen: Er bleibt dort, geschrieben wird weiter`, first.tafel === title && first.fokus === 'notizen' && typed, J({ first, typed }));
    for (const [name, go] of ways) {
      await toNotes();
      const before = await at();
      await go();
      await sleep(300);
      const after = await at();
      t.check(`Fokus · „${title}“, Glimmertal nach vorn über ${name}: Die Tafel bekommt ihn`, before.fokus === 'notizen' && after.fokus === 'tafel', J({ before, after }));
    }
    await toNotes();
  };
  await write('Milch');
  await away(true);
  if (!(await stateIs(B, 'paused'))) throw new Error('keine Pause');
  await sleep(300);
  await probe('Kurze Pause');
  await away(false);
  if (!(await stateIs(B, 'playing'))) throw new Error('es geht nicht weiter');
  await sleep(500);
  t.check('Fokus · Die Pause endet hinter den Notizen: Er bleibt dort', (await at()).fokus === 'notizen', J(await at()));
  await dbg(B, (d) => { window.k19lose = d.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.k19lose.loseContext(); return true; });
  await sleep(4500);
  await probe('Das Bild ist weg');
  await B.page.evaluate(() => window.k19lose.restoreContext());
  await sleep(1500);
  t.check('Fokus · Das Bild kommt hinter den Notizen zurück: Er bleibt dort', J(await at()) === J({ tafel: '', fokus: 'notizen' }), J(await at()));
  await done(A, B);
});

/** Kontrast der sichtbaren Tasten gegen ihre eigene deckende Fläche. */
function kbd(c) {
  return c.page.evaluate((w) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (s) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = s; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    return [...document.querySelectorAll(`${w} kbd`)].filter((n) => n.getClientRects().length).map((n) => {
      const s = getComputedStyle(n), bg = rgb(s.backgroundColor), fg = rgb(s.color);
      const [hi, lo] = [lum(bg), lum(fg)].sort((x, y) => y - x);
      return { text: n.textContent, kontrast: bg[3] < 250 ? 0 : Math.round((hi + 0.05) / (lo + 0.05) * 100) / 100 };
    });
  }, WIN);
}

// ---------- B21 ----------
await part('abspann', async () => {
  const c = await open({ width: 1000, height: 760 });
  await c.page.goto(`${BASE}/os.html?auto=1`);
  const start = () => c.page.evaluate(async (app) => {
    const { mountCredits, creditsData } = await import(new URL(`${app}/ui/credits.js`, document.baseURI).href);
    const { STORY_CHAPTERS } = await import(new URL(`${app}/content/catalog.js`, document.baseURI).href);
    window.k19?.credits.dispose();
    document.querySelector('#k19')?.remove();
    const root = document.createElement('div');
    root.id = 'k19';
    root.className = 'glim';
    root.style.cssText = 'position:fixed;inset:0;z-index:99999';
    document.body.append(root);
    window.k19 = { credits: mountCredits(root) };
    window.k19.credits.play(creditsData({ chapters: STORY_CHAPTERS }));
  }, APP);
  const page = () => c.page.evaluate(() => window.k19.credits.page());
  await start();
  await sleep(6300);
  const early = await page();
  await sleep(1300);
  t.check('B21 · Ohne Eingabe blättert der Abspann nach 7 Sekunden', early === 0 && await page() === 1, `${early} → ${await page()}`);
  await c.page.click('#k19 [data-act="prev"]');
  const prev = await page();
  await sleep(15000);
  t.check('B21 · „Zurück“ gedrückt: Nach 15 Sekunden steht dieselbe Seite', prev === 0 && await page() === 0, `${await page()}`);
  for (const [name, go] of [['„Weiter“', () => c.page.click('#k19 [data-act="next"]')], ['Pfeil', () => c.page.keyboard.press('ArrowRight')]]) {
    await start();
    await go();
    await sleep(8000);
    t.check(`B21 · ${name}: danach blättert er nicht mehr von selbst`, await page() === 1, `${await page()}`);
  }
  await c.page.emulateMedia({ reducedMotion: 'reduce' });
  await start();
  await sleep(8500);
  t.check('B21 · Mit reduzierter Bewegung steht schon die erste Seite', await page() === 0, `${await page()}`);
  await done(c);
});

// ---------- B22 ----------
const ED = `${WIN} .glim-ed`;
const builder = async (c) => {
  await c.page.evaluate((s) => document.querySelector(s).click(), way('build'));
  await c.page.click(`${WIN} [data-act="weidenhang"]`);
  await c.page.waitForSelector(`${WIN} .glim-play[data-view="builder"][data-state="ready"]`);
  await sleep(600);
};
const help = (c) => c.page.evaluate((s) => {
  const el = document.querySelector(`${s} .glim-ed-help`), ui = document.querySelector(s).getBoundingClientRect(), r = el.getBoundingClientRect();
  if (!r.height) return null;
  const p = [...el.children].filter((n) => n.offsetHeight);
  return { text: p.map((n) => n.textContent).join('|'), innen: r.left >= ui.left && r.right <= ui.right && r.top >= ui.top && r.bottom <= ui.bottom, unterLeiste: r.top >= document.querySelector(`${s} .glim-ed-bar`).getBoundingClientRect().bottom, schrift: getComputedStyle(p[0]).fontSize };
}, ED);
const labels = (c) => c.page.evaluate((s) => Object.fromEntries(['test', 'back', 'export'].map((a) => {
  const b = document.querySelector(`${s} [data-act="${a}"]`), n = b.lastElementChild, r = b.getBoundingClientRect();
  const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return [a, n.getClientRects().length && b.contains(hit) ? n.textContent : ''];
})), ED);
await part('baumeister', async () => {
  for (const [name, w, h, touch] of [['iPad quer', 1180, 820, true], ['iPad quer klein', 1024, 768, true], ['iPad hochkant', 820, 1180, true], ['iPad mini hochkant', 744, 1133, true], ['Computer', 1280, 860, false], ['Computer schmal', 900, 760, false]]) {
    const c = await open({ width: w, height: h, hasTouch: touch });
    await desktop(c.page);
    await storeInstall(c.page);
    await builder(c);
    const first = await help(c);
    const named = await labels(c);
    t.check(`B22 · ${name}: „Testwelt“ und „Zurück“ sind lesbar`, named.test === 'Testwelt' && named.back === 'Zurück', J(named));
    if (first) await c.page.click(`${ED} [data-act="help"]`);
    const shut = !(await help(c));
    await c.page.click(`${ED} [data-act="help"]`);
    const shown = await help(c);
    const flag = await c.page.getAttribute(`${ED} [data-act="help"]`, 'aria-expanded');
    t.check(`B22 · ${name}: „?“ öffnet die Hilfe mit dem passenden Text${name === 'Computer' ? ', dort steht sie von Anfang an' : ''}`,
      shut && !!shown?.innen && flag === 'true' && !!first === (name === 'Computer') && (touch ? shown.text.startsWith('Links ziehen: bewegen. Rechts ziehen: umsehen.') && shown.text.endsWith('dann zwei Ecken setzen.') && shown.unterLeiste : shown.text.startsWith('Klick links abbauen') && !shown.text.includes('|')), J({ first: !!first, shown, flag }));
    if (!touch) {
      const frei = await c.page.evaluate((s) => { const a = document.querySelector(`${s} .glim-ed-help`).getBoundingClientRect(), b = document.querySelector('.glim-hud-bar').getBoundingClientRect(); return a.bottom <= b.top || a.right <= b.left; }, ED);
      t.check(`B22 · ${name}: Die Hilfe verdeckt keinen Platz der Schnellleiste`, frei);
    }
    await sleep(200);
    await shot(c, `b22-${name.toLowerCase().replace(/ /g, '-')}`);
    // Meldung und Auswahlleiste verdecken die Hilfe nicht
    await c.page.click(`${ED} [data-act="select"]`);
    await sleep(400);
    const apart = await c.page.evaluate((s) => {
      const r = (q) => document.querySelector(`${s} ${q}`).getBoundingClientRect(), a = r('.glim-ed-help'), hits = (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return { meldung: document.querySelector(`${s} .glim-ed-msg`).classList.contains('is-on'), deckt: [hits(r('.glim-ed-msg')), hits(r('.glim-ed-selbar'))] };
    }, ED);
    t.check(`B22 · ${name}: Meldung und Auswahlleiste liegen neben der Hilfe`, !apart.deckt.some(Boolean), J(apart));
    if (touch) await shot(c, `b22-${name.toLowerCase().replace(/ /g, '-')}-auswahl`);
    if (name === 'Computer') {
      for (const theme of ['dark', 'light']) {
        await c.page.evaluate((x) => { document.documentElement.dataset.theme = x; }, theme);
        const k = await kbd(c);
        t.check(`B23 · Tasten in der Hilfe des Baumeisters, Thema ${theme}: Kontrast mindestens 4,5`, k.length > 10 && k.every((x) => x.kontrast >= 4.5), J(k.map((x) => x.kontrast)));
        await c.page.locator(`${ED} .glim-ed-help`).screenshot({ path: path.join(run.dir, `b23-hilfe-${theme}.png`) });
      }
    }
    await done(c);
  }
  // Auf dem Handy bleibt der Baumeister eng, „?“ und die Hilfe sind trotzdem erreichbar
  const phone = await open({ width: 390, height: 844, hasTouch: true });
  await devApp(phone.page);
  await builder(phone);
  await phone.page.locator(`${ED} [data-act="help"]`).tap();
  const small = await help(phone);
  await shot(phone, 'b22-handy');
  await phone.page.locator(`${ED} [data-act="help"]`).tap();
  t.check('B22 · Handy hochkant: „?“ öffnet und schließt die Hilfe, sie liegt ganz im Bild', !!small?.innen && !(await help(phone)), J(small));
  // Mitten im Flug kippen: Knüppel und „Hoch“ sind noch gehalten
  const cdp = await phone.ctx.newCDPSession(phone.page);
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  const eye = () => inApp(phone.page, (x) => x.session.editor.debug.pose().pos);
  const far = (p, q) => Math.hypot(...p.map((v, i) => v - q[i]));
  const rise = await phone.page.evaluate((w) => { const r = document.querySelector(`${w} .glim-touch-btn[data-act="up"]`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, WIN);
  for (const [name, start, move] of [['Knüppel', [130, 500], [130, 455]], ['„Hoch“', rise, null]]) {
    await size(phone, 390, 844);
    // Wer nur wischt, hat nirgends den Fokus: Dann löst ihn auch keine Tafel, und die Eingabe endet nicht nebenbei
    await phone.page.evaluate(() => document.activeElement.blur());
    const from = await eye();
    await finger('touchStart', [[...start, 1]]);
    if (move) await finger('touchMove', [[...move, 1]]);
    await sleep(500);
    const flown = await eye();
    await size(phone, 844, 390);
    const up = !!(await board(phone));
    const still = await eye();
    await sleep(700);
    const later = await eye();
    await finger('touchEnd', []);
    await size(phone, 390, 844);
    const back = await eye();
    await finger('touchStart', [[...start, 2]]);
    if (move) await finger('touchMove', [[...move, 2]]);
    await sleep(500);
    await finger('touchEnd', []);
    t.check(`B15 · Baumeister: ${name} gehalten und gekippt, die Kamera bleibt stehen und fliegt danach wieder`, up && far(from, flown) > 0.5 && far(still, later) < 0.01 && far(still, back) < 0.01 && far(back, await eye()) > 0.5, J({ up, from, flown, still, later, back }));
  }
  await done(phone);
  for (const [w, h, touch, want] of [[390, 844, true, true], [820, 1180, true, false], [1280, 800, false, false]]) {
    const c = await open({ width: w, height: h, hasTouch: touch });
    await devApp(c.page);
    const note = await c.page.evaluate((s) => { const b = document.querySelector(s), n = b.querySelector('.glim-start-needs'); n.scrollIntoView(); return { text: n.getClientRects().length ? n.textContent : '', an: !b.disabled }; }, way('build'));
    t.check(`B22 · Startmenü bei ${w} Pixeln: ${want ? 'Hinweis am Baumeister, der Knopf bleibt drückbar' : 'kein Hinweis'}`, note.an && note.text === (want ? 'Braucht ein Tablet oder einen Computer.' : ''), J(note));
    if (want) { await c.page.locator(way('build')).scrollIntoViewIfNeeded(); await shot(c, 'b22-startmenue-390'); }
    await done(c);
  }
});

// ---------- B23 Eingabe ----------
await part('eingabe', async () => {
  const c = await open({ width: 900, height: 700, hasTouch: true });
  await c.page.goto(`${BASE}/os.html?auto=1`);
  const r = await c.page.evaluate(async (app) => {
    const { attachInput } = await import(new URL(`${app}/ui/input.js`, document.baseURI).href);
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;inset:0;z-index:99999';
    document.body.append(root);
    const acts = [], looks = [];
    let move = null;
    const input = attachInput(root, { onMove: (m) => { move = m; }, onLook: (l) => looks.push(l), onAction: (a) => acts.push(a) }, { touch: true, lock: false });
    const layer = root.querySelector('.glim-touch');
    const btn = (a) => root.querySelector(`[data-act="${a}"]`);
    const send = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    const key = (type, code, o = {}) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true, ...o }));
    const out = {};
    // Lauf-Daumen hält, Finger auf „Abbauen“ bricht ab
    send(layer, 'pointerdown', 1, 200, 400);
    send(layer, 'pointermove', 1, 200, 340);
    send(btn('break'), 'pointerdown', 2, 700, 600);
    const down = btn('break').classList.contains('is-down');
    send(btn('break'), 'pointercancel', 2, 700, 600);
    out.flaeche = { down, danach: btn('break').classList.contains('is-down'), acts: [...acts], move: { ...move } };
    // Blickfinger bricht ab, Daumen läuft, „Springen“ bleibt gehalten
    send(btn('jump'), 'pointerdown', 3, 800, 600);
    send(layer, 'pointerdown', 4, 600, 300);
    send(layer, 'pointercancel', 4, 600, 300);
    const n = looks.length;
    send(layer, 'pointermove', 4, 640, 300);
    out.blick = { move: { ...move }, blick: looks.length - n };
    send(btn('jump'), 'pointercancel', 3, 800, 600);
    out.sprung = { ...move };
    send(layer, 'pointercancel', 1, 200, 340);
    out.daumen = { ...move };
    // macOS: W halten, Cmd drücken, W loslassen (kommt nicht an), Cmd loslassen
    key('keydown', 'KeyW');
    const geht = move.forward;
    key('keydown', 'MetaLeft', { metaKey: true });
    const mitCmd = move.forward;
    key('keyup', 'MetaLeft');
    const danach = move.forward;
    key('keydown', 'KeyW', { repeat: true });
    out.cmd = { geht, mitCmd, danach, wiederholung: move.forward };
    key('keyup', 'KeyW');
    input();
    root.remove();
    return out;
  }, APP);
  const go = (m) => m.forward > 0.9;
  t.check('B23 · Abbruch auf einer Fläche: Sie ist nicht mehr gedrückt, löst nichts aus, der Daumen läuft weiter', r.flaeche.down && !r.flaeche.danach && !r.flaeche.acts.length && go(r.flaeche.move), J(r.flaeche));
  t.check('B23 · Abbruch des Blickfingers: Er dreht nicht mehr, Laufen und Springen bleiben', !r.blick.blick && go(r.blick.move) && r.blick.move.jump, J(r.blick));
  t.check('B23 · Abbruch auf „Springen“ und zuletzt des Daumens: jeweils nur das endet', !r.sprung.jump && go(r.sprung) && r.daumen.forward === 0, J([r.sprung, r.daumen]));
  t.check('B23 · W losgelassen, während Cmd gedrückt ist: Mit dem Loslassen von Cmd steht die Figur, eine gehaltene Taste läuft weiter', r.cmd.geht === 1 && r.cmd.danach === 0 && r.cmd.wiederholung === 1, J(r.cmd));
  await done(c);
});

// ---------- Nachtrag zu S7: „held“ ----------
await part('suche', async () => {
  const c = await open({ width: 1280, height: 800 });
  await desktop(c.page);
  const HELD = 'Ein anderes Fenster von fableOS nutzt noch die alte Version. Schließe es und suche dann noch einmal.';
  const ERROR = 'Die Suche war gerade nicht möglich';
  await c.page.evaluate(async () => {
    const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href);
    sys.pwa.state.supported = true;
    sys.pwa.state.updateReady = false;
    sys.pwa.check = async () => window.k19found;
  });
  for (const [app, tab, button] of [['settings', 'Allgemein', 'Nach Updates suchen'], ['store', 'Updates', 'Suchen']]) {
    await sysOpen(c.page, app);
    const win = c.page.locator(`.win[data-app="${app}"]`);
    await win.locator(`nav button:has(span:text-is("${tab}"))`).click();
    const seen = {};
    for (const found of ['held', 'error']) {
      await c.page.evaluate((f) => { window.k19found = f; }, found);
      await win.locator(`button:text-is("${button}")`).click();
      await sleep(400);
      const text = await win.innerText();
      seen[found] = [text.includes(HELD), text.includes(ERROR)];
    }
    t.check(`S7 · ${app}: Hält ein altes Fenster das Update auf, steht nur dieser Grund da, der Fehlersatz nur beim Fehler`, J(seen) === J({ held: [true, false], error: [false, true] }), J(seen));
  }
  await done(c);
});

await closeAll(browser);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'BERICHT.md'), `# k19 · Handy quer, Abspann, Hilfe im Baumeister, Kleinigkeiten\n\nLauf ${run.id} · ${WHERE} · ${BASE} · ${browser.version()} · Teile: ${pick.join(', ') || 'alle'}\n\n\`\`\`text\n${t.lines.join('\n')}\n\`\`\`\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
