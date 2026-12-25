// k16-partie.mjs — Glimmertal, Korrekturen am Bild in der echten Partie: D9 Grafikverlust, D8 Sichtweite je Gerät. Zwei Profile mit echter
// Verbindung, stumm: A am Computer, B am nachgestellten Handy (390 × 844, grober Zeiger).
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8116 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k16-partie.mjs
//
// Verlust und Rückkehr stellt WEBGL_lose_context nach, den gescheiterten Neuaufbau ein Shader, der sich nicht übersetzen lässt, den Hintergrund
// ein gesetztes visibilityState. Die Bildrate auf einem echten Handy misst das hier nicht.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, closeAll, devApp, launch, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, dbg, loaded, ses, stateIs, until } from './1i-licht-mess.mjs';
import { importWorld, openSaved, pair } from './7q-hilfen.mjs';

await assertServer();
const run = runDir('k16-partie', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), logs = [], J = JSON.stringify;
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 }).catch(() => {});
const TAFEL = `${WIN} .glim-panel.graphics`;
const text = fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world'), 'utf8');
const worldId = JSON.parse(text).world.worldId;

const button = (p) => p.page.locator(`${WIN} .glim-panel [data-act="view"]`);
// Zwei Menütasten innerhalb von 400 ms zählen als eine (ui/input.js, Esc und Zeigerfreigabe), so schnell drückt nur die Prüfung
const menu = async (p) => { await sleep(450); await ses(p, () => document.querySelector('.win[data-app="glimmer"] .glim-play canvas').focus()); await p.page.keyboard.press('Escape'); await button(p).waitFor({ timeout: 5000 }); };
const resume = (p) => p.page.locator(`${WIN} .glim-panel [data-act="resume"]`).click();
const stats = (p) => dbg(p, (d) => { const s = d.stats(); return { view: s.view, shown: s.shown, chunks: s.chunks, triangles: s.triangles }; });
const lose = (p) => dbg(p, (d) => { window.__lose = d.stage.canvas.getContext('webgl2').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); return true; });
const back = (p) => p.page.evaluate(() => window.__lose.restoreContext());
const tafel = (p) => p.page.evaluate((s) => document.querySelector(s)?.innerText ?? null, TAFEL);
/** Wartet auf die Tafel. → Millisekunden bis dahin oder null */
const appears = async (p, limit) => { const t0 = Date.now(); while (Date.now() - t0 < limit) { if (await tafel(p)) return Date.now() - t0; await sleep(40); } return null; };
/** Wo der Fokus liegt: 'tafel' (Bild weg), 'pause' (andere Tafel), dahinter der Knopf, sonst 'spiel'. */
const focus = (p) => p.page.evaluate(() => { const e = document.activeElement, box = e?.closest('.glim-panel'); return `${box ? (box.classList.contains('graphics') ? 'tafel' : 'pause') : 'spiel'}${e?.dataset?.act ? `:${e.dataset.act}` : ''}`; });
/** Alle offenen Tafeln: Titel, ob bedienbar, ob oben liegend. */
const panels = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-panel`)].map((e) => { const b = e.querySelector('h2').getBoundingClientRect(); return [e.querySelector('h2').textContent, !e.inert, e.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2))]; }), WIN);
/** Klickt in die Welt, bis der Zeiger gefangen ist, wie beim Spielen. */
const held = (p) => p.page.evaluate(() => document.pointerLockElement?.className ?? null);
const grab = async (p) => { const b = await p.page.locator(`${WIN} .glim-play canvas`).boundingBox(); await p.page.mouse.click(b.x + b.width / 2, b.y + b.height / 3); for (let i = 0; i < 40 && !await held(p); i++) await sleep(50); return held(p); };
const see = (p, visible) => p.page.evaluate((v) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') });
  document.dispatchEvent(new Event('visibilitychange'));
}, visible);
/** Helligkeit und Streuung des nächsten Bilds, über den Aufnahmeweg der Fotos. */
const picture = (p) => dbg(p, async (d) => {
  const img = await createImageBitmap(await d.stage.capture({ maxWidth: 120 })), c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const a = g.getImageData(0, 0, c.width, c.height).data, lum = [];
  for (let i = 0; i < a.length; i += 4) lum.push((a[i] + a[i + 1] + a[i + 2]) / 3);
  const mean = lum.reduce((s, v) => s + v, 0) / lum.length;
  return { mean: Math.round(mean), spread: Math.round(Math.sqrt(lum.reduce((s, v) => s + (v - mean) ** 2, 0) / lum.length)) };
});
const status = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-hud`)?.innerText ?? '', WIN);
const says = async (p, want, limit = 5000) => { const t0 = Date.now(); while (Date.now() - t0 < limit) { if ((await status(p)).includes(want)) return true; await sleep(50); } return false; };

const A = await openContext(browser, { width: 1280, height: 800, tag: 'A: ' });
let B = null;
try {
  // Handy: Playwright setzt den groben Zeiger nur mit isMobile, das openContext nicht kennt
  B = await openContext({ newContext: (o) => browser.newContext({ ...o, isMobile: true }) }, { width: 390, height: 844, hasTouch: true, tag: 'B: ' });
  for (const p of [A, B]) p.page.setDefaultTimeout(15000);
  await Promise.all([devApp(A.page), devApp(B.page)]);
  await importWorld(A, 'muster.glimmertal.world', text);
  await A.page.waitForSelector(`${WIN} .glim-world[data-world="${worldId}"]`);
  await openSaved(A, worldId);
  await pair(A, B);
  await Promise.all([loaded(A), loaded(B)]);

  // ---------- D8 ----------
  const device = await B.page.evaluate(() => ({ coarse: matchMedia('(hover: none), (pointer: coarse)').matches, side: Math.min(screen.width, screen.height), saved: localStorage.getItem('glimmer.view') }));
  const first = { A: await stats(A), B: await stats(B) };
  metrics.d8 = { device, first };
  t.check('D8: das Handy startet mit vier Teilstücken, der Computer mit sechs', device.coarse && device.side < 600 && first.B.view === 4 && first.A.view === 6, J({ device, first }));
  t.check('D8: das Handy hält deutlich weniger Teilstücke', first.B.shown < first.A.shown * 0.7, `${first.B.shown} statt ${first.A.shown}`);
  await shot(B, 'handy-nah');

  // Szenen mit weitem Blick (wide: true): auf dem Handy sechs Teilstücke, danach wieder vier. Je Bild mitgeschrieben: Abschnitt der Szene, Schwärze, Sichtweite, Dunst
  const track = (p) => dbg(p, (d) => { const list = window.__weit = []; const f = () => { if (window.__weit !== list) return; const l = d.film().live, s = d.stats(); list.push([l?.phase ?? null, l?.black ?? 0, s.view, s.haze]); requestAnimationFrame(f); }; f(); return true; });
  const trace = (p) => p.page.evaluate(() => { const l = window.__weit; window.__weit = null; return l; });
  const view = (p) => dbg(p, (d) => { const s = d.stats(); return [s.view, s.haze]; });
  const live = (p, fn, arg, limit = 40000) => until(p, fn, arg, limit);
  const idle = (p) => live(p, (d) => !d.film().live && !d.film().main);
  const runs = (p, id) => live(p, (d, id) => { const l = d.film().live; return l?.id === id && l.phase === 'spielt' && l.t > 0.3; }, id);
  /** Spult ein Wiedersehen bis zu einem Abschnitt vor (null: bis zum Ende), wie jemand, der immer weitertippt. */
  const forward = async (p, beat) => { for (const end = Date.now() + 120000; Date.now() < end; await sleep(60)) if (await dbg(p, (d, b) => { const l = d.film().live; if (!l || (b !== null && l.beat >= b)) return true; d.player.next(); return false; }, beat)) return true; return false; };
  /** Wechsel der Sichtweite im Protokoll: [Schwärze dabei, vorher, nachher] */
  const turns = (list) => list.flatMap((x, i) => (i && (x[2] !== list[i - 1][2] || x[3] !== list[i - 1][3]) ? [[x[1], list[i - 1].slice(2), x.slice(2)]] : []));
  const FAR = [6, 6], NEAR = [4, 4], same = (a, b) => J(a) === J(b), wide = metrics.d8.szenen = {};

  await track(B);
  await dbg(B, (d) => d.viewScene('finale.tal'));
  await runs(B, 'finale.tal');
  wide.start = await view(B);
  await forward(B, 12);
  await live(B, (d) => d.film().live?.t > 4);
  await shot(B, 'handy-das-tal-leuchtet');
  await dbg(B, (d) => d.player.skip());
  await idle(B);
  wide.springen = turns(await trace(B));
  t.check('D8: „Das Tal leuchtet“ zeigt auf dem Handy sechs Teilstücke', same(wide.start, FAR), J(wide.start));
  t.check('D8: gewechselt wird hinter der Blende, nach dem Überspringen gilt der Gerätewert', wide.springen.length >= 2 && wide.springen.every((x) => x[0] >= 0.99) && same(wide.springen[0][1], NEAR) && same(wide.springen.at(-1)[2], NEAR), J(wide.springen));

  await dbg(B, (d) => d.viewScene('finale.ballonfahrt'));
  await runs(B, 'finale.ballonfahrt');
  wide.stop = [await view(B)];
  await dbg(B, (d) => d.player.stop());
  await sleep(200);
  wide.stop.push(await view(B));
  t.check('D8: auch ein Abbruch bringt den Gerätewert zurück', same(wide.stop, [FAR, NEAR]), J(wide.stop));

  await track(B);
  await dbg(B, (d) => d.viewScene('prolog.absturz'));
  await forward(B, null);
  await idle(B);
  await sleep(200);
  const soft = (await trace(B)).filter((x) => x[0] === 'zurueck').map((x) => x[3]);
  wide.weich = { bilder: soft.length, sprung: Math.max(...soft.slice(1).map((v, i) => Math.abs(v - soft[i]))), danach: await view(B) };
  t.check('D8: endet die Szene weich, gleitet der Dunst zurück', soft.length > 5 && soft.every((v, i) => !i || v <= soft[i - 1]) && wide.weich.sprung < 1 && same(wide.weich.danach, NEAR), J(wide.weich));

  const together = async () => { await dbg(A, (d) => d.startScene('finale.ballonfahrt')); await Promise.all([runs(A, 'finale.ballonfahrt'), runs(B, 'finale.ballonfahrt')]); return view(B); };
  const skipBoth = async () => { for (const p of [A, B]) await p.page.locator(`${WIN} .glim-scene [data-act="skip"]`).click(); await Promise.all([idle(A), idle(B)]); return view(B); };
  wide.gemeinsam = [await together()];
  await ses(B, (s) => s.play.view(5));
  wide.gemeinsam.push(await view(B));
  await ses(B, (s) => s.play.view(4));
  wide.gemeinsam.push(await skipBoth());
  t.check('D8: gemeinsame Szene, von beiden übersprungen: weit, danach der Gerätewert, auch wenn er währenddessen gestellt wird', same(wide.gemeinsam, [FAR, FAR, NEAR]), J(wide.gemeinsam));

  // Verbindung reißt in der Szene ab, B kommt zurück: Die Szene setzt weit fort und endet mit dem Gerätewert
  wide.abbruch = [await together()];
  await ses(A, (s) => s.net.peer.close());
  if (!(await Promise.all([stateIs(A, 'paused', 30000), stateIs(B, 'paused', 30000)])).every(Boolean)) throw new Error('Die Partie hält nach dem Abbruch nicht an');
  await B.page.locator(`${WIN} .glim-panel [data-act="menu"]`).click();
  await A.page.locator(`${WIN} .glim-panel [data-act="again"]`).click();
  await pair(A, B);
  await track(B);
  await runs(B, 'finale.ballonfahrt');
  wide.abbruch.push(await view(B), await skipBoth());
  wide.abbruch.push((await trace(B))[0].slice(2));
  t.check('D8: nach einem Verbindungsabbruch in der Szene gilt der Gerätewert, die fortgesetzte Szene ist wieder weit', same(wide.abbruch, [FAR, FAR, NEAR, NEAR]), J(wide.abbruch));
  t.check('D8: der gemerkte Wert ändert sich durch Szenen nicht', await B.page.evaluate(() => localStorage.getItem('glimmer.view')) === '4' && await ses(B, (s) => s.play.view()) === 4 && same(await view(A), FAR));
  await loaded(B);

  await menu(B);
  t.check('D8: das Spielmenü nennt die Sichtweite', await button(B).textContent() === 'Sichtweite: nah', await button(B).textContent());
  await shot(B, 'handy-menue');
  const acts = await B.page.locator(`${WIN} .glim-panel button`).evaluateAll((l) => l.map((b) => b.dataset.act));
  t.check('D8: der Knopf steht hinter der Musik', acts.indexOf('view') > acts.indexOf('music') && acts.indexOf('music') >= 0, acts.join(' '));
  const seen = [];
  for (const want of ['mittel', 'weit']) { await button(B).click(); await B.page.waitForFunction(([s, w]) => document.querySelector(s)?.textContent === `Sichtweite: ${w}`, [`${WIN} .glim-panel [data-act="view"]`, want]); seen.push([want, (await loaded(B), await stats(B)).shown]); }
  t.check('D8: der Fokus bleibt auf dem Knopf', await B.page.evaluate(() => document.activeElement?.dataset.act) === 'view');
  await resume(B);
  await shot(B, 'handy-weit');
  await menu(B);
  await button(B).click();
  await resume(B);
  await until(B, (d) => !d.stats().queued && !d.stats().pendingJobs);
  seen.push(['nah', (await stats(B)).shown]);
  metrics.d8.steps = seen;
  t.check('D8: die Sichtweite wirkt ohne Neuladen in beide Richtungen', seen[0][1] > first.B.shown && seen[1][1] > seen[0][1] && seen[2][1] === first.B.shown && await dbg(B, (d) => d.stats().view) === 4, J(seen));
  t.check('D8: A bleibt davon unberührt', (await stats(A)).view === 6);
  await menu(B); await button(B).click(); await resume(B);              // „mittel“ für den Neustart

  // ---------- D9 ----------
  const before = await picture(A);
  await lose(A);
  const quick = [];
  const photo = dbg(A, (d) => d.photo());
  t.check('D9: ein Foto während des Verlusts endet mit der Meldung', await says(A, 'Das Foto ließ sich nicht sichern.') && await photo === null);
  await sleep(700);
  await back(A);
  for (let i = 0; i < 50; i++) { quick.push(await tafel(A)); await sleep(80); }
  await loaded(A);
  const after = await picture(A);
  metrics.d9 = { before, after };
  t.check('D9: Rückkehr nach 1 s zeigt keine Tafel', quick.every((x) => x === null));
  t.check('D9: danach ist das volle Bild wieder da', Math.abs(after.mean - before.mean) < 12 && Math.abs(after.spread - before.spread) < 12, J({ before, after }));
  const saved = await dbg(A, (d) => d.photo());
  t.check('D9: das nächste Foto gelingt', !!saved?.name && await says(A, 'Foto gesichert'), J(saved?.name ?? null));

  const caught = await grab(A);
  await lose(A);
  const open = dbg(A, (d) => d.stage.capture().then(() => 'fertig', (err) => err.message));
  t.check('D9: capture lehnt ohne Kontext sofort ab', await open === 'renderer: Grafik verloren', await open);
  const ms = await appears(A, 8000), words = await tafel(A);
  metrics.d9.panelMs = ms;
  await shot(A, 'bild-weg');
  t.check('D9: bleibt die Grafik weg, erscheint die Tafel nach 3 s', ms > 2300 && ms < 4500, `${ms} ms`);
  t.check('D9: die Tafel sagt, was zu tun ist', /Das Bild ist weg/.test(words) && /Der Browser hat die Grafik angehalten\. Euer Stand wird gesichert, bevor die Seite neu lädt\./.test(words) && /Seite neu laden/.test(words), J(words));
  t.check('D9: die Tafel gibt den gefangenen Mauszeiger frei', /glim-play/.test(caught) && await held(A) === null, J([caught, await held(A)]));
  await sleep(450);
  await A.page.keyboard.press('Escape');
  await sleep(300);
  t.check('D9: Esc öffnet kein Spielmenü darunter', await A.page.locator(`${WIN} .glim-panel`).count() === 1);
  t.check('D9: B spielt derweil weiter', await stateIs(B, 'playing', 500) && await tafel(B) === null);
  await back(A);
  t.check('D9: kommt das Bild doch zurück, schließt sich die Tafel', await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 }).then(() => true, () => false) && (await picture(A)).spread > 10);

  // Zusammen mit dem Spielmenü und den Flächen der Partie (k04): Das Menü geht zu, Tab, Pfeile und Bewegung erreichen nichts darunter,
  // auch nicht, wenn das Tagebuch offen ist oder unter der Tafel eine Szene beginnt
  const under = metrics.d9.darunter = {};
  const press = async (...keys) => { const seen = []; for (const k of keys) { await A.page.keyboard.press(k); seen.push(await focus(A)); } return seen; };
  const spot = () => dbg(A, (d) => [...d.me().pos]);
  await menu(A);
  under.menue = [await lose(A) && await appears(A, 8000) !== null, (await panels(A)).map((x) => x[0]), await focus(A)];
  const stood = await spot();
  under.tasten = await press('Tab', 'Tab', 'ArrowDown');
  await A.page.keyboard.down('KeyW'); await sleep(700); await A.page.keyboard.up('KeyW');
  under.weg = Math.hypot(...(await spot()).map((v, i) => v - stood[i]));
  await back(A);
  await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });
  under.zu = [await panels(A), await focus(A)];
  await loaded(A);
  t.check('D9 und B2: Geht das Bild bei offenem Spielmenü verloren, weicht es der Tafel. Tab bleibt auf ihr, die Figur steht', same(under.menue, [true, ['Das Bild ist weg'], 'tafel']) && under.tasten.every((x) => x === 'tafel:reload') && under.weg < 0.05 && same(under.zu, [[], 'spiel']), J(under));

  const BOOK = `${WIN} .glim-journal[data-open="true"]`;
  await A.page.keyboard.press('KeyJ');
  await A.page.waitForSelector(BOOK, { timeout: 5000 });
  await lose(A);
  await appears(A, 8000);
  under.tagebuch = [...await press('Tab', 'ArrowRight', 'Escape'), await A.page.locator(BOOK).count() === 1];
  await dbg(A, (d) => d.viewScene('finale.tal'));
  await until(A, (d) => !!d.film().live, null, 5000);
  await sleep(200);
  under.szene = [...await press('Tab', 'Escape'), await dbg(A, (d) => !!d.film().live)];
  await dbg(A, (d) => d.player.stop());
  await back(A);
  await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });
  await loaded(A);
  if (await A.page.locator(BOOK).count()) await A.page.locator(`${BOOK} [data-act="close"]`).first().click();
  t.check('D9 und B2: Über Tagebuch und Szene behält die Tafel die Tasten', same(under.tagebuch, ['tafel:reload', 'tafel:reload', 'tafel:reload', true]) && same(under.szene, ['tafel:reload', 'tafel:reload', true]), J(under));

  // Zusammen mit der Pause aus N2: Die andere ist gerade nicht am Spiel. Erst Tafel, dann Pause darunter
  const DARK = 'Das Bild ist weg', REST = 'Kurze Pause', both = metrics.d9.pause = {};
  await lose(A);
  await appears(A, 8000);
  await see(B, false);
  await stateIs(A, 'paused', 10000);
  both.darunter = [await panels(A), await focus(A)];
  await shot(A, 'bild-weg-in-der-pause');
  await back(A);
  await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });
  both.danach = [await panels(A), await focus(A)];
  await see(B, true);
  both.weiter = [await stateIs(A, 'playing', 10000) && await stateIs(B, 'playing', 10000), await panels(A)];
  t.check('D9 und N2: Kommt die Pause zur offenen Tafel dazu, bleibt die Tafel oben und allein bedienbar', same(both.darunter, [[[REST, false, false], [DARK, true, true]], 'tafel']) || same(both.darunter, [[[DARK, true, true], [REST, false, false]], 'tafel']), J(both.darunter));
  t.check('D9 und N2: Ist das Bild wieder da, steht die Pause frei, danach geht es von selbst weiter', same(both.danach, [[[REST, true, true]], 'pause']) && same(both.weiter, [true, []]), J([both.danach, both.weiter]));
  // Erst Pause, dann Tafel
  await see(B, false);
  await stateIs(A, 'paused', 10000);
  await lose(A);
  await appears(A, 8000);
  both.darueber = [await panels(A), await focus(A)];
  await see(B, true);
  both.ohnePause = [await stateIs(A, 'playing', 10000), await panels(A), await focus(A)];
  await back(A);
  await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });
  both.ende = [await panels(A), (await picture(A)).spread > 10];
  t.check('D9 und N2: Geht das Bild in der Pause verloren, liegt die Tafel darüber und überdauert das Ende der Pause', same(both.darueber, [[[REST, false, false], [DARK, true, true]], 'tafel']) && same(both.ohnePause, [true, [[DARK, true, true]], 'tafel']) && same(both.ende, [[], true]), J(both));

  await see(A, false);
  await lose(A);
  t.check('D9: im Hintergrund zählt die Zeit nicht', await appears(A, 4500) === null);
  await see(A, true);
  const shownAfter = await appears(A, 6000);
  t.check('D9: sichtbar zählt sie wieder', shownAfter > 2300 && shownAfter < 4500, `${shownAfter} ms`);
  await back(A);
  await A.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });

  // Neuaufbau scheitert: Tafel sofort, der Knopf sichert und lädt neu. Gefangener Zeiger, echter Mausklick auf die Stelle des Knopfs
  const again = await grab(A);
  await lose(A);
  await sleep(200);
  await A.page.evaluate(() => { WebGL2RenderingContext.prototype.getShaderParameter = () => false; window.__alt = true; });
  await back(A);
  const failed = await appears(A, 2500);
  t.check('D9: scheitert der Neuaufbau, erscheint die Tafel gleich', failed !== null && failed < 1500, `${failed} ms`);
  const free = await held(A), knob = await A.page.locator(`${TAFEL} [data-act="reload"]`).boundingBox();
  await lose(B);
  t.check('D9: auch das Handy zeigt die Tafel', await appears(B, 8000) !== null);
  const was = await ses(A, (s) => ({ rev: s.play.debug.rev(), tick: s.play.debug.tick() }));
  await Promise.all([A.page.waitForFunction(() => !window.__alt && document.readyState === 'complete', null, { timeout: 20000 }), A.page.mouse.click(knob.x + knob.width / 2, knob.y + knob.height / 2)]);
  t.check('D9: der Mausklick aus dem Spiel heraus erreicht „Seite neu laden“', /glim-play/.test(again) && free === null, J([again, free]));
  await devApp(A.page);
  await A.page.waitForSelector(`${WIN} .glim-world[data-world="${worldId}"]`);
  const now = await ses(A, async (s, id) => { const st = await (await s.library()).open(id), cp = st.peek(), out = { rev: cp.rev, tick: cp.clock.tick }; await st.close?.(); return out; }, worldId);
  metrics.d9.reload = { was, now };
  t.check('D9: „Seite neu laden“ sichert den Stand und lädt neu', now.rev >= was.rev && now.tick >= was.tick, J({ was, now }));

  // Verbindung reißt bei offener Tafel ab (B hat keine Grafik mehr, A ist schon neu geladen): Die Pause darunter bekommt keinen Fokus
  const hidden = { state: await stateIs(B, 'paused', 30000), before: null, after: null };
  await B.page.locator(`${WIN} .glim-panel [data-act="again"]`).waitFor();
  hidden.before = await focus(B);
  await B.page.keyboard.press('Tab');
  hidden.tab = await focus(B);
  await back(B);
  await B.page.waitForSelector(TAFEL, { state: 'detached', timeout: 5000 });
  hidden.after = await focus(B);
  t.check('D9: reißt bei offener Tafel die Verbindung ab, bleibt der Fokus auf der Tafel und geht danach an die Pause', hidden.state && hidden.before === 'tafel' && hidden.tab === 'tafel:reload' && hidden.after === 'pause', J(hidden));

  // Neustart: Die Sichtweite von B ist noch „mittel“
  await devApp(B.page);
  await A.page.waitForTimeout(300);
  await openSaved(A, worldId);
  await pair(A, B);
  t.check('D8: die Wahl gilt nach dem Neustart weiter, der Computer bleibt bei seiner Vorgabe', (await stats(B)).view === 5 && (await stats(A)).view === 6, J([await stats(A), await stats(B)]));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack);
  await shot(A, 'abbruch-A'); if (B) await shot(B, 'abbruch-B');
}
logs.push(...A.logs, ...(B?.logs ?? []));
// Erwartet: die nachgestellten Verluste selbst, das abgelehnte Foto und der absichtlich gescheiterte Neuaufbau
const bad = t.done(logs, /WebGL warning|pointer lock|GPU stall due to ReadPixels|Automatic fallback to software WebGL|CONTEXT_LOST_WEBGL|\[glimmer\] Foto|Grafik ließ sich nicht wiederherstellen/);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${t.lines.join('\n')}\n`);
console.log(run.dir);
await closeAll(browser);
process.exit(bad ? 1 : 0);
