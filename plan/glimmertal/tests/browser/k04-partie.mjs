// k04-partie.mjs — Glimmertal, Korrekturen B11, B2, B20 und B5 in einer echten Partie zu zweit (Computer und Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8104 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k04-partie.mjs [b2] [gegenprobe] [b20] [b5] [sichern] [szene] [abspann]
//
// Ohne Angabe laufen alle Teile. „gegenprobe“ spielt B2 noch einmal ohne Angleichen (k04-hilfen.mjs) und zeigt die verlorenen Klicks.
// B2 misst wie das Review vom 22.12.2026 (bedienung/skripte/05-karte.mjs und 08-tafeln.mjs): je 20 Klicks mit 40, 80, 150 und 250 ms.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally, answerFigure } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { withoutPatch } from './k04-hilfen.mjs';
import * as H from './szene-hilfen.mjs';
import { sceneWorld } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';

await assertServer();
const want = process.argv.slice(2);
const on = (name) => !want.length || want.includes(name);
const run = runDir('k04');
const t = tally();
const logs = [];
const J = JSON.stringify;
const browser = await launch();
const MUSTER = path.join(PLAN, 'tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world');
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
const view = (p, name) => p.page.evaluate(([w, n]) => document.querySelector(`${w} .glim-stage [data-view="${n}"]`)?.dataset.open === 'true', [WIN, name]);
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(300));

async function match(world = null, old = false) {
  const A = await openContext(browser, { width: 1440, height: 900, tag: 'A: ' });
  const B = await openContext(browser, { width: 1180, height: 820, hasTouch: true, tag: 'B: ' });
  if (old) {
    await A.page.route('**/ui/patch.js', withoutPatch);
    // Der Service Worker von fableOS holt Module an page.route vorbei
    await A.page.addInitScript(() => { navigator.serviceWorker.register = () => Promise.reject(new Error('Gegenprobe ohne Service Worker')); });
  }
  await Promise.all([devApp(A.page), devApp(B.page)]);
  for (const p of [A, B]) { p.page.setDefaultTimeout(15000); await stateIs(p, 'menu'); }
  if (world) {
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'muster.glimmertal.world', mimeType: 'application/json', buffer: fs.readFileSync(world) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click({ timeout: 30000 });
    await answerFigure(A.page);                      // Welt aus einer Datei (S6): Figur 1
  } else await newWorld(A, 'Tafelprobe');
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  const replaced = await A.page.evaluate(async () => (await import('/assets/js/os/store/apps/glimmer/ui/patch.js')).keyOf(document.body) === '');
  if (replaced !== old) throw new Error(`Angleichen ${replaced ? 'fehlt' : 'ist an'}, erwartet war das Gegenteil`);
  return [A, B];
}
async function part(name, args, fn, open = match) {
  let pair = [];
  try { pair = await open(...args); await fn(...pair); } catch (err) {
    t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack);
    for (const [i, p] of pair.entries()) await shot(p, `abbruch-${'ab'[i]}`).catch(() => {});
  }
  for (const p of pair) { logs.push(...p.logs.filter((l) => !l.includes('Gegenprobe ohne Service Worker'))); await p.close(); }
}

// ---------- B2 ----------
/** n Klicks auf ein Element der Tafel, ms lang gedrückt. → so oft kam der Klick am Element an */
async function clicks(p, selector, n, ms) {
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const at = await p.page.evaluate(([w, sel]) => {
      const e = document.querySelector(`${w} .glim-stage ${sel}`);
      e.scrollIntoView({ block: 'nearest' });
      window.__got = 0;
      window.__ear ??= addEventListener('click', (ev) => { if (ev.target.closest?.(window.__sel)) window.__got++; }, true) ?? true;
      window.__sel = sel;
      window.__first ??= addEventListener('mousedown', (ev) => { const q = ev.target.closest?.('button')?.getBoundingClientRect(); window.__down = q && [q.x, q.y]; }, true) ?? true;
      const r = e.getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, [WIN, selector]);
    await p.page.mouse.move(...at); await p.page.mouse.down(); await sleep(ms); await p.page.mouse.up(); await sleep(60);
    if (await p.page.evaluate(() => window.__got === 1)) ok++;
    else t.note(`verloren: ${J(await p.page.evaluate(([w, sel]) => { const r = document.querySelector(`${w} .glim-stage ${sel}`)?.getBoundingClientRect(); return { gedrueckt: window.__down, jetzt: r && [r.x, r.y], klicks: window.__got }; }, [WIN, selector]))}`);
  }
  return ok;
}
const run2 = async (p, go) => {
  if (go) { await dbg(p, (d) => { window.__turn = setInterval(() => d.look((performance.now() / 700) % 6.28, 0), 50); }); await p.page.keyboard.down('KeyW'); }
  else { await p.page.keyboard.up('KeyW'); await dbg(p, () => clearInterval(window.__turn)); }
};
/** Die Partnerin baut ab und setzt im Wechsel, bis stop() */
function build(p) {
  let going = true;
  const job = (async () => { while (going) { for (const act of ['break', 'place']) { await p.page.locator(`${WIN} .glim-touch-btn[data-act="${act}"]`).tap().catch(() => {}); await sleep(130); } } })();
  return () => { going = false; return job; };
}
const measured = [];
async function b2(A, B, old) {
  const tag = old ? 'B2 · Gegenprobe ohne Angleichen' : 'B2';
  const times = old ? [150] : [40, 80, 150, 250];
  const verdict = (name, ms, ok) => {
    measured.push({ fall: name, angleichen: !old, ms, angekommen: ok, von: 20 });
    t.check(`${tag} · ${name}, ${ms} ms gedrückt: ${old ? 'Klicks gehen verloren' : '20 von 20 Klicks kommen an'}`, old ? ok < 20 : ok === 20, `${ok} von 20`);
  };
  await key(A, 'KeyJ');
  await A.page.click(`${WIN} [data-key="tab-map"]`);
  await run2(B, true);
  await sleep(500);
  const from = await dbg(A, (d) => d.other().pos);
  await A.page.evaluate((w) => { window.__field = document.querySelector(`${w} [data-key="map-mark-name"]`); }, WIN);
  await A.page.evaluate((w) => { window.__draws = 0; new MutationObserver(() => { window.__draws++; }).observe(document.querySelector(`${w} .glim-journal-body`), { childList: true, subtree: true, attributes: true, characterData: true }); }, WIN);
  const since = Date.now(), first = await dbg(A, (d) => d.frames());
  for (const ms of times) verdict('Karte „An meiner Position“, die andere läuft', ms, await clicks(A, '[data-key="map-here"]', 20, ms));
  const s = (Date.now() - since) / 1000;
  t.note(`Karte ${((await A.page.evaluate(() => window.__draws)) / s).toFixed(1)}-mal je Sekunde neu gezeichnet, ${((await dbg(A, (d) => d.frames()) - first) / s).toFixed(0)} Bilder je Sekunde`);
  const to = await dbg(A, (d) => d.other().pos);
  t.check(`${tag} · die andere lief dabei wirklich`, from.some((v, i) => Math.abs(v - to[i]) > 0.05), J([from, to]));
  if (!old) {
    verdict('Reiter „Karte“, die andere läuft', 150, await clicks(A, '[data-key="tab-map"]', 20, 150));
    await A.page.click(`${WIN} [data-key="map-mark-name"]`);
    await A.page.keyboard.type('Erdbeeren am Bach', { delay: 60 });
    await sleep(3000);
    const field = await A.page.evaluate((w) => { const f = document.querySelector(`${w} [data-key="map-mark-name"]`); return { same: f === window.__field, focus: document.activeElement === f, value: f.value, caret: f.selectionStart }; }, WIN);
    t.check('B2 · das Namensfeld bleibt dasselbe Element, mit Text, Cursor und Fokus', field.same && field.focus && field.value === 'Erdbeeren am Bach' && field.caret === 17, J(field));
    await shot(A, 'b2-karte');
    await A.page.keyboard.press('Enter');
    const mark = await until(A, (d) => Object.values(d.records().mapMark ?? {}).at(-1) ?? null);
    t.check('B2 · die Eingabetaste setzt die Markierung', mark?.name === 'Erdbeeren am Bach', J(mark));
    // Mitlaufender Punkt: dasselbe Element, andere Stelle
    const dot = await A.page.evaluate(async (w) => { const pick = () => document.querySelector(`${w} .glim-journal-frame [data-kind="other"]`); const a = pick(), s = a.dataset.pos; for (let i = 0; i < 60 && pick().dataset.pos === s; i++) await new Promise((r) => setTimeout(r, 100)); return { same: a === pick(), moved: pick().dataset.pos !== s }; }, WIN);
    t.check('B2 · der Punkt der anderen wandert als dasselbe Element', dot.same && dot.moved, J(dot));
  }
  await run2(B, false);
  await key(A, 'Escape');

  await dbg(B, (d) => d.look(0.3, -0.8));
  await sleep(400);
  await key(A, 'KeyE');
  // Zählt, wie oft das Inventar neu gezeichnet wird, wenn nur die andere baut
  await A.page.evaluate((w) => { window.__draws = 0; new MutationObserver(() => { window.__draws++; }).observe(document.querySelector(`${w} .glim-inv-items`), { childList: true, subtree: true, attributes: true, characterData: true }); }, WIN);
  const rev = await dbg(A, (d) => d.rev());
  const stop = build(B);
  await sleep(600);
  const quiet = await A.page.evaluate(() => { const n = window.__draws; window.__draws = 0; return n; });
  const t0 = Date.now();
  if (old) await sleep(3000); else for (const ms of times) verdict('Inventar, die andere baut', ms, await clicks(A, '.glim-inv [data-act="item"]', 20, ms));
  const revs = await dbg(A, (d) => d.rev()) - rev;
  t.check(`${tag} · die andere baute dabei wirklich`, revs > 8, `${revs} Änderungen, ${(revs / ((Date.now() - t0) / 1000)).toFixed(1)} je Sekunde`);
  t.check(`${tag} · Blöcke der anderen zeichnen das eigene Inventar nicht neu`, quiet === 0, `${quiet} Änderungen am Bild`);
  // Eigene Änderungen im Takt: hier zeichnet das Inventar wirklich zwischen Drücken und Loslassen neu
  {
    await A.page.evaluate((w) => { const d = document.querySelector(`${w} .glim`)._glimmer.session.play.debug; let i = 0; window.__own = setInterval(() => { const bar = d.bar(); i++; d.request('inventory.bar', { bar: [...bar.slice(1), bar[0]] }); }, 90); }, WIN);
    verdict('Inventar, der eigene Bestand ändert sich', 150, await clicks(A, '.glim-inv [data-act="item"]', 20, 150));
    await A.page.evaluate(() => clearInterval(window.__own));
  }
  await stop();
  await key(A, 'Escape');
}
if (on('b2')) await part('B2', [MUSTER], (A, B) => b2(A, B, false));
if (on('gegenprobe')) await part('Gegenprobe', [MUSTER, true], (A, B) => b2(A, B, true));

// ---------- B20, B5 ----------
const MENU = '.glim-over .glim-panel';
const menuOpen = (p) => p.page.locator(`${WIN} ${MENU}`).count().then((n) => n === 1);
/** Was die Tasten nicht ändern dürfen: Ort, Blick, Platz, offene Flächen, Vorschlagsart, Kamera, letzte Aktion. */
const calmState = (p) => p.page.evaluate((w) => {
  const el = document.querySelector(`${w} .glim`), d = el._glimmer.session.play.debug, me = d.me();
  return JSON.stringify({ pos: me.pos.map((v) => Math.round(v * 100)), yaw: me.yaw, pitch: me.pitch, slot: el.querySelector('.glim-hud-slot.is-active')?.dataset.slot, camera: d.stage.camera.mode, suggest: d.suggest(),
    open: [...el.querySelectorAll('.glim-stage [data-view][data-open="true"], .glim-av')].map((n) => n.dataset.view), last: d.lastResult()?.actionId ?? null });
}, WIN);
async function tabs(p, root) {
  let away = 0;
  for (const press of ['Tab', 'Shift+Tab']) for (let i = 0; i < 60; i++) {
    await p.page.keyboard.press(press);
    if (!(await p.page.evaluate((sel) => { const box = document.querySelector(sel); return !!box && box !== document.activeElement && box.contains(document.activeElement); }, `${WIN} ${root}`))) away++;
  }
  return away;
}
if (on('b20') || on('b5')) await part('B20 und B5', [], async (A, B) => {
  if (on('b20')) {
    for (const [name, open, root] of [['Inventar', () => key(A, 'KeyE'), '[data-view="inventory"]'], ['Gestenrad', () => key(A, 'KeyG'), '[data-view="gestures"]'], ['Tagebuch', () => key(A, 'KeyJ'), '[data-view="journal"]'],
      ['Herstellen', () => dbg(A, (d) => { d.look(0, 1.5); }).then(() => sleep(300)).then(() => key(A, 'KeyC')), '[data-view="craft"]'],
      ['Figuren-Editor', () => dbg(A, (d) => d.openAvatar()).then(() => sleep(500)), '[data-view="avatar"]'], ['Spielmenü', () => key(A, 'Escape'), MENU]]) {
      await open();
      const away = await tabs(A, root);
      t.check(`B20 · Partie · ${name}: 120-mal Tab und Umschalt+Tab bleiben in der Tafel`, away === 0, `${away}-mal außerhalb`);
      await sleep(400);
      await key(A, 'Escape');
    }
    t.check('B20 · danach ist alles zu', !(await menuOpen(A)) && J(JSON.parse(await calmState(A)).open) === '[]');
  }
  if (!on('b5')) return;

  const still = async (label) => {
    const before = await calmState(A);
    for (const code of ['KeyW', 'KeyQ', 'KeyE', 'Digit3', 'KeyA', 'KeyS', 'KeyD', 'KeyV', 'KeyF', 'KeyR', 'KeyT', 'KeyG', 'KeyJ', 'KeyP']) { await A.page.keyboard.down(code); await sleep(code === 'KeyW' ? 700 : 90); await A.page.keyboard.up(code); }
    await sleep(300);
    const after = await calmState(A);
    t.check(`B5 · ${label}: W, Q, E, 3 und die übrigen Spieltasten ändern hinter dem Menü nichts`, before === after && await menuOpen(A), before === after ? '' : `${before} → ${after}`);
  };
  const round = async (label) => {
    await key(A, 'Escape');
    t.check(`B5 · ${label}: Esc öffnet das Menü, der Fokus steht auf „Weiter“`, await menuOpen(A) && await A.page.evaluate(() => document.activeElement?.dataset.act) === 'resume');
    await sleep(300);
    await still(label);
    await key(A, 'Escape');
    t.check(`B5 · ${label}: Esc schließt es, der Fokus liegt wieder auf der Spielfläche`, !(await menuOpen(A)) && await A.page.evaluate((w) => document.querySelector(`${w} .glim-play`).contains(document.activeElement), WIN));
    const from = (await dbg(A, (d) => d.me())).pos;
    await A.page.keyboard.down('KeyS'); await sleep(500); await A.page.keyboard.up('KeyS');
    const to = (await dbg(A, (d) => d.me())).pos;
    t.check(`B5 · ${label}: danach läuft die Figur wieder`, Math.hypot(to[0] - from[0], to[2] - from[2]) > 0.4, J([from, to]));

    await A.page.keyboard.down('KeyW'); await sleep(350);
    await A.page.keyboard.press('Escape');
    await sleep(350);                                          // Auslauf der Bewegung
    const stand = (await dbg(A, (d) => d.me())).pos;
    await sleep(700);
    const later = (await dbg(A, (d) => d.me())).pos;
    await A.page.keyboard.up('KeyW');
    t.check(`B5 · ${label}: W halten, Esc drücken: Die Figur steht`, await menuOpen(A) && Math.hypot(later[0] - stand[0], later[2] - stand[2]) < 0.02, J([stand, later]));
    await A.page.keyboard.press('Space');
    await sleep(300);
    t.check(`B5 · ${label}: die Leertaste auf „Weiter“ schließt`, !(await menuOpen(A)));
    await sleep(700);
    const quiet = (await dbg(A, (d) => d.me())).pos;
    t.check(`B5 · ${label}: die Figur steht danach weiter und ist nicht gesprungen`, Math.hypot(quiet[0] - later[0], quiet[2] - later[2]) < 0.02 && Math.abs(quiet[1] - later[1]) < 0.02, J([later, quiet]));
  };
  await round('Fenster');
  await A.page.keyboard.press('Escape');
  await sleep(100);
  await A.page.keyboard.press('Escape');
  await sleep(200);
  t.check('B5 · Esc innerhalb von 400 ms nach dem Öffnen zählt nicht', await menuOpen(A));
  await sleep(300);
  await key(A, 'ArrowDown');
  t.check('B5 · Pfeil nach unten wandert zum nächsten Knopf', await A.page.evaluate(() => document.activeElement?.dataset.act) === 'save');
  await shot(A, 'b5-menue');
  const sound = `${WIN} ${MENU} [data-act="sound"]`;
  const loud = await A.page.textContent(sound);
  await A.page.click(sound);
  t.check('B5 · Lautstärke stellt um, das Menü bleibt offen, der Fokus auf dem Knopf', await A.page.textContent(sound) !== loud && await A.page.evaluate(() => document.activeElement?.dataset.act) === 'sound');
  await key(A, 'Escape');
  t.check('B5 · danach schließt Esc sofort', !(await menuOpen(A)));

  // Der Zeiger ist gefangen: Der Browser gibt ihn bei Esc selbst frei, erst danach kommt die Taste
  await A.page.mouse.click(640, 300);
  const caught = await A.page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 3000 }).then(() => true, () => false);
  await sleep(300);
  await A.page.evaluate(() => document.exitPointerLock());
  await A.page.waitForFunction(() => !document.pointerLockElement);
  await sleep(60);
  await A.page.keyboard.press('Escape');
  await sleep(300);
  t.check('B5 · Zeigerfreigabe und Esc einer Betätigung öffnen das Menü genau einmal', caught && await menuOpen(A), J({ caught }));
  await sleep(300);
  await A.page.click(`${WIN} ${MENU} [data-act="fullscreen"]`);
  await A.page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
  await sleep(500);
  await round('Vollbild');
  t.check('B5 · das Vollbild blieb dabei an', await A.page.evaluate(() => !!document.fullscreenElement));

  // Touch: Knüppel gehalten, Menü auf
  const cdp = await B.ctx.newCDPSession(B.page);
  const finger = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id })) });
  await finger('touchStart', [[250, 600, 1]]);
  await finger('touchMove', [[250, 560, 1]]);
  await sleep(500);
  const walked = (await dbg(B, (d) => d.me())).pos;
  await B.page.keyboard.press('Escape');                       // zwei Finger kann das Prüfwerkzeug nicht einzeln heben, die Taste öffnet dasselbe Menü
  await sleep(500);
  const open = await menuOpen(B);
  const at = (await dbg(B, (d) => d.me())).pos;
  for (let i = 0; i < 8; i++) { await finger('touchMove', [[250 + i, 540 + i, 1]]); await sleep(80); }
  const then = (await dbg(B, (d) => d.me())).pos;
  await finger('touchEnd', []);
  t.check('B5 · Tablet: Mit dem Daumen auf dem Knüppel bleibt die Figur hinter dem Menü stehen', open && Math.hypot(then[0] - at[0], then[2] - at[2]) < 0.05, J({ open, walked, at, then }));
  await B.page.locator(`${WIN} ${MENU} [data-act="resume"]`).tap();
  await sleep(200);
  t.check('B5 · Tablet: „Weiter“ schließt, beide spielen', !(await menuOpen(B)) && await stateIs(A, 'playing', 1000) && await stateIs(B, 'playing', 1000));
});

// ---------- B5 beim gemeinsamen Sichern ----------
/** Wo der Fokus liegt: menu:<Knopf>, szene, szene:<Knopf>, spiel oder das Element. */
const focusAt = (p) => p.page.evaluate((w) => {
  const e = document.activeElement, id = e?.dataset?.act ?? e?.dataset?.answer ?? e?.tagName, root = document.querySelector(w);
  if (root.querySelector('.glim-over')?.contains(e)) return `menu:${id}`;
  const scene = root.querySelector('.glim-scene');
  return e === scene ? 'szene' : scene?.contains(e) ? `szene:${id}` : e?.matches?.('.glim-play canvas') ? 'spiel' : String(id);
}, WIN);
/** Läuft die Figur auf W, S, A oder D? */
const walks = async (p) => {
  const from = (await dbg(p, (d) => d.me())).pos;
  for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { await p.page.keyboard.down(code); await sleep(500); await p.page.keyboard.up(code); const to = (await dbg(p, (d) => d.me())).pos; if (Math.hypot(to[0] - from[0], to[2] - from[2]) > 0.2) return true; }
  return false;
};
/** Der Speicher von p antwortet erst nach ms: So lange dauert das Sichern. 0 stellt ihn zurück. */
const slow = (p, ms) => ses(p, (s, ms) => { const st = s.net.store, put = st.__put ??= st.put; st.put = ms ? async (cp) => (await Promise.all([put.call(st, cp), new Promise((r) => setTimeout(r, ms))]))[0] : put; }, ms);
/** Seite verdecken oder wieder zeigen (wie k02.mjs, ohne die Bildschleife). */
const hide = (p, on) => p.page.evaluate((on) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (on ? 'hidden' : 'visible') });
  document.dispatchEvent(new Event('visibilitychange'));
}, on);
if (on('sichern')) await part('Sichern', [], async (A, B) => {
  const act = (id) => `${WIN} ${MENU} [data-act="${id}"]`;
  const saved = (p) => p.page.waitForFunction((w) => /Auf beiden Geräten gesichert/.test(document.querySelector(`${w} .glim-hud-status`)?.textContent ?? ''), WIN, { timeout: 8000 }).then(() => true, () => false);
  const onlyMenu = async () => await menuOpen(A) && await A.page.locator(act('resume')).count() === 1;
  /** B sichert über ihr Spielmenü, A hat das Menü schon offen. */
  const ask = async (ms) => {
    await A.page.locator(`${WIN} .glim-play canvas`).first().focus();
    await slow(B, ms);
    await key(A, 'Escape');
    await key(A, 'ArrowDown');
    if (!(await onlyMenu())) throw new Error('Menü geht nicht auf');
    await key(B, 'Escape');
    await B.page.click(act('save'));
    if (!await stateIs(A, 'saving', 3000)) throw new Error('Sichern beginnt nicht');
  };
  await ask(8500);
  t.check('B5 · Die andere sichert: Das Menü der Gastgeberin bleibt offen, der Fokus auf seinem Knopf', await onlyMenu() && await focusAt(A) === 'menu:save', await focusAt(A));
  await shot(A, 'sichern-menue-offen');
  const quiet = await calmState(A), away = await tabs(A, MENU);
  for (const code of ['KeyQ', 'KeyE', 'Digit3', 'KeyW']) await key(A, code);
  t.check('B5 · Während des Sicherns bleibt Tab im Menü, dahinter ändert sich nichts', !away && await calmState(A) === quiet && await onlyMenu(), `${away}-mal außerhalb`);
  const loud = await A.page.textContent(act('sound'));
  await A.page.click(act('sound'));
  t.check('B5 · Während des Sicherns stellt sich die Lautstärke um, das Menü bleibt offen', await onlyMenu() && await A.page.textContent(act('sound')) !== loud);
  await key(A, 'Escape');
  const shut = !(await menuOpen(A)), focus = await focusAt(A);
  await key(A, 'Escape');
  await sleep(300);
  t.check('B5 · Während des Sicherns schließt und öffnet Esc das Menü, der Fokus lag dazwischen auf der Spielfläche', shut && focus === 'spiel' && await onlyMenu() && await stateIs(A, 'saving', 100), J({ shut, focus }));
  t.check('B5 · Das Sichern gelingt, das Menü ist danach noch offen', await saved(A) && await stateIs(A, 'playing', 2000) && await onlyMenu());
  await key(A, 'Escape');
  t.check('B5 · Danach schließt Esc das Menü, und die Figur läuft', !(await menuOpen(A)) && await focusAt(A) === 'spiel' && await walks(A));

  // Kurze Pause: Während des Sicherns verdeckt die andere ihre Seite
  await ask(2500);
  await hide(B, true);
  await sleep(300);
  const during = await onlyMenu();
  const paused = await stateIs(A, 'paused', 8000);
  t.check('B5 · Folgt auf das Sichern eine Pause, geht das Menü zu, nur die Pausentafel steht da', during && paused && await A.page.locator(`${WIN} ${MENU}`).count() === 1 && await A.page.locator(act('resume')).count() === 0 && await A.page.locator(act('again')).count() === 1, J({ during, paused }));
  await hide(B, false);
  const goes = await stateIs(A, 'playing', 5000) && await stateIs(B, 'playing', 5000), clear = !(await menuOpen(A)), runs = await walks(A);
  await key(A, 'Escape');
  t.check('B5 · Nach der Pause geht es ohne Menü weiter, die Figur läuft, Esc öffnet das Menü', goes && clear && runs && await onlyMenu(), J({ goes, clear, runs }));
  await sleep(300);
  await key(A, 'Escape');

  // Die andere verlässt das Spiel während des Sicherns
  await ask(4000);
  await sleep(400);                                            // zwei Esc binnen 400 ms gelten als eine Betätigung (ui/input.js)
  await key(B, 'Escape');
  await B.page.click(act('menu'));
  const ended = await stateIs(A, 'paused', 8000);
  t.check('B5 · Endet die Verbindung beim Sichern, geht das Menü zu, nur die Tafel zum Ende steht da', ended && await A.page.locator(`${WIN} ${MENU}`).count() === 1 && await A.page.locator(act('resume')).count() === 0 && await A.page.locator(act('again')).count() === 1);
  await stateIs(B, 'menu');
  await A.page.click(act('again'));
  await B.page.click(way('join'));
  const again = (await connect(A, B)).ok, free = !(await menuOpen(A)), moves = await walks(A);
  await key(A, 'Escape');
  t.check('B5 · Nach dem neuen Verbinden läuft die Figur, Esc öffnet das Menü', again && free && moves && await onlyMenu(), J({ again, free, moves }));
  await sleep(300);
  await key(A, 'Escape');

  // Die Gastgeberin geht selbst, über das Menü und während des Sicherns
  await ask(4000);
  await A.page.click(act('menu'));
  t.check('B5 · „Zum Startmenü“ während des Sicherns führt ins Startmenü, kein Spielmenü bleibt', await stateIs(A, 'menu', 5000) && !(await menuOpen(A)));
  await stateIs(B, 'paused', 8000);
  await B.page.click(act('menu'));
  await stateIs(B, 'menu');
  await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click();
  await B.page.click(way('join'));
  const fresh = (await connect(A, B)).ok, walked = await walks(A);
  await key(A, 'Escape');
  t.check('B5 · In der wieder geöffneten Welt läuft die Figur, Esc öffnet das Menü', fresh && walked && await onlyMenu(), J({ fresh, walked }));
  // Zwei Sicherungen hat dieser Teil selbst abgebrochen (B geht, A geht). Genau diese zwei Meldungen sind erwartet, jede weitere fällt auf
  const cut = A.logs.filter((l) => l.includes('Gemeinsam sichern NetError: Die Verbindung ist getrennt'));
  t.check('Sichern · Die Konsole nennt genau die zwei abgebrochenen Sicherungen', cut.length === 2, `${cut.length} Meldungen`);
  for (const l of cut.slice(0, 2)) A.logs.splice(A.logs.indexOf(l), 1);
});

// ---------- B5 und B20 mit Szenen ----------
const filmOf = (p) => H.film(p).then(({ live, main }) => ({ id: live?.id, beat: live?.beat, full: live?.full, mine: live?.mine, skip: main?.skip ?? [], next: main?.next ?? [] }));
const actorOf = (p) => dbg(p, (d) => d.actorId);
async function scenePair() {
  const { allScenes } = await import(mod('glimmer/scene/list.js'));
  const scenes = allScenes([...PROBE]), pair = [await H.profile(browser, 'A', 'computer', [...PROBE]), await H.profile(browser, 'B', 'computer', [...PROBE])];
  const world = sceneWorld(scenes.find((s) => s.id === 'probe.alles'), { scenes });
  world.records.sceneSeen = { ...world.records.sceneSeen, 'probe.alles': { day: 3, how: 'alt' }, 'probe.kurz': { day: 3, how: 'alt' } };
  await H.play(...pair, world);
  await H.until(pair[0], (d) => d.film().known, null, 15000);
  return pair;
}
if (on('szene')) await part('Szenen', [], async (A, B) => {
  const pair = [A, B];
  const start = async (id) => { await dbg(A, (d, id) => d.startScene(id), id); if (!(await H.both(pair, (p) => H.plays(p, id))).every(Boolean)) throw new Error(`${id} beginnt nicht`); };
  const beat = async (b) => { if (!(await H.both(pair, (p) => until(p, (d, b) => { const l = d.film().live; return l?.phase === 'spielt' && l.beat === b && l.t > 0.3; }, b, 30000))).every(Boolean)) throw new Error(`Abschnitt ${b} fehlt`); };
  const end = async () => { for (const p of pair) if (!(await filmOf(p)).skip.includes(await actorOf(p))) await key(p, 'KeyX'); return (await H.both(pair, (p) => H.over(p))).every(Boolean); };
  const openMenu = async (p) => { await key(p, 'Escape'); if (!(await menuOpen(p))) throw new Error('Menü geht nicht auf'); await sleep(250); };

  // Vergleich: dieselbe Szene ohne Menü
  await H.both(pair, (p) => p.page.locator(`${WIN} .glim-play canvas`).first().focus());
  await start('probe.fern');
  const plain = await H.both(pair, focusAt);
  await beat(1);
  t.check('Szene ohne Menü: Der Fokus liegt auf der Szene', plain.every((f) => f === 'szene') && await end(), J(plain));
  const after = await H.both(pair, focusAt);
  t.check('Szene ohne Menü: Danach liegt der Fokus auf der Spielfläche, die Figur läuft', after.every((f) => f === 'spiel') && await walks(A) && await walks(B), J(after));
  // Vorher lag der Fokus auf der Seite, und beendet wird mit dem Knopf statt mit der Taste
  await H.both(pair, (p) => p.page.evaluate(() => document.activeElement.blur()));
  await start('probe.fern');
  await beat(1);
  await H.both(pair, (p) => H.skip(p));
  await H.both(pair, (p) => H.over(p));
  const clicked = await H.both(pair, focusAt);
  t.check('Szene ohne Menü, über den Knopf beendet: Der Fokus liegt auf der Spielfläche', clicked.every((f) => f === 'spiel'), J(clicked));

  for (const mode of ['Fenster', 'Vollbild']) for (const [p, o, who] of [[A, B, 'Gastgeberin'], [B, A, 'Gast']]) {
    const tag = `B5 · ${mode} · ${who}`;
    if (mode === 'Vollbild') {
      await openMenu(p);
      await p.page.click(`${WIN} ${MENU} [data-act="fullscreen"]`);
      await p.page.waitForFunction(() => !!document.fullscreenElement, null, { timeout: 5000 });
      await sleep(500);
    }
    // Menü offen, dann beginnt die Szene. Im Vollbild ist es über die Lautstärke neu entstanden, der Fokus steht auf diesem Knopf.
    await openMenu(p);
    if (mode === 'Vollbild') await p.page.click(`${WIN} ${MENU} [data-act="sound"]`);
    const was = await focusAt(p), loud = await dbg(p, (d) => d.audio().sounds.volume);
    await start('probe.fern');
    const now = await focusAt(p);
    t.check(`${tag}: Beginnt eine Szene, geht das offene Menü zu, der Fokus liegt wie ohne Menü auf der Szene`, was === (mode === 'Vollbild' ? 'menu:sound' : 'menu:resume') && !(await menuOpen(p)) && now === 'szene' && await focusAt(o) === 'szene', J([was, now]));
    await beat(1);
    if (mode === 'Fenster') await shot(p, `szene-nach-menue-${p.tag.toLowerCase()}`);
    await p.page.keyboard.press('Space');
    const next = await until(p, (d) => { const l = d.film().live; return l?.full || l?.mine; }, null, 2000);
    await key(p, 'Tab');
    const tabbed = await focusAt(p);
    await key(p, 'KeyX');
    const skipped = (await filmOf(p)).skip, me = await actorOf(p);
    t.check(`${tag}: Leertaste, Tab und X gelten der sichtbaren Szene`, !!next && tabbed.startsWith('szene:') && skipped.length === 1 && skipped[0] === me && await dbg(p, (d) => d.audio().sounds.volume) === loud, J({ next, tabbed, skipped }));
    await key(p, 'KeyX');                                       // „Doch ansehen“

    // Menü über der laufenden Szene
    const before = await filmOf(p);
    await openMenu(p);
    const first = await focusAt(p);
    const away = await tabs(p, MENU);
    for (const code of ['KeyX', 'Digit1', 'ArrowDown', 'ArrowUp', 'KeyW', 'KeyE']) await key(p, code);
    const held = await focusAt(p);
    t.check(`${tag}: Über der laufenden Szene geöffnet, behält das Menü Tasten und Fokus`, first === 'menu:resume' && !away && held.startsWith('menu:') && await menuOpen(p) && J(await filmOf(p)) === J(before), J({ first, away, held, before, jetzt: await filmOf(p) }));
    if (mode === 'Fenster') await shot(p, `menue-ueber-szene-${p.tag.toLowerCase()}`);
    await p.page.locator(`${WIN} ${MENU} [data-act="resume"]`).focus();
    await key(p, 'Space');
    const back = await focusAt(p), same = J(await filmOf(p)) === J(before);
    await key(p, 'KeyX');
    t.check(`${tag}: Die Leertaste auf „Weiter“ schließt nur das Menü, danach ist die Szene wieder bedienbar`, !(await menuOpen(p)) && back.startsWith('szene') && same && (await filmOf(p)).skip.includes(me), J({ back, same }));

    // Die Szene endet, während das Menü darüber offen ist
    await openMenu(p);
    await key(o, 'KeyX');
    const gone = (await H.both(pair, (q) => H.over(q))).every(Boolean), kept = await focusAt(p), stays = await menuOpen(p);
    await key(p, 'Escape');
    const last = await focusAt(p);
    t.check(`${tag}: Endet die Szene hinter dem Menü, bleibt es offen, danach liegt der Fokus auf der Spielfläche und die Figur läuft`, gone && stays && kept === 'menu:resume' && !(await menuOpen(p)) && last === 'spiel' && await walks(p), J({ gone, stays, kept, last }));
    if (mode === 'Vollbild') t.check(`${tag}: Das Vollbild blieb dabei an`, await p.page.evaluate(() => !!document.fullscreenElement));
  }

  // Eine Entscheidung erscheint, während beide das Menü offen haben
  await start('probe.alles');
  const list = (await H.film(A)).live.beats, at = list.findIndex((b) => b.choice);
  for (let b = 0; b < at; b++) if (list[b].stop && !list[b].off) { await beat(b); await H.both(pair, (p) => H.agree(p, b)); }
  await H.both(pair, (p) => until(p, (d, b) => d.film().live?.beat === b, at, 30000));
  const early = await H.both(pair, async (p) => { await p.page.keyboard.press('Escape'); return { menu: await menuOpen(p), choice: await p.page.locator(`${WIN} .glim-scene [data-answer]`).count() }; });
  const shown = await H.both(pair, (p) => p.page.waitForFunction((w) => document.querySelectorAll(`${w} .glim-scene [data-answer]`).length === 2, WIN, { timeout: 15000 }).then(() => true, () => false));
  await sleep(500);
  const focus = await H.both(pair, focusAt);
  await H.both(pair, (p) => key(p, 'Space'));
  const back = await H.both(pair, focusAt), votes = await dbg(A, (d) => d.records().story.altwald?.votes?.riddle ?? {});
  t.check('B5 · Erscheint eine Entscheidung hinter dem Menü, bleibt der Fokus im Menü, auf beiden Seiten', early.every((e) => e.menu && e.choice === 0) && shown.every(Boolean) && focus.every((f) => f === 'menu:resume'), J({ early, shown, focus }));
  t.check('B5 · Die Leertaste schließt das Menü, ohne zu antworten, danach steht der Fokus auf der ersten Antwort', !(await menuOpen(A)) && !(await menuOpen(B)) && !Object.keys(votes).length && back.every((f) => f === 'szene:verbinden'), J({ votes, back }));
  await H.both(pair, (p) => key(p, 'Space'));
  // Nach der richtigen Antwort beruhigen sie den Wächter noch gemeinsam (W2), deshalb zählt hier calm
  t.check('B5 · Danach lässt sich die Entscheidung mit der Leertaste treffen', !!await until(B, (d) => !!d.records().story.altwald?.encounter?.calm, null, 8000));
}, scenePair);

// ---------- B5 · Abspann ----------
if (on('abspann')) await part('Abspann', [], async (A, B) => {
  const open = `${WIN} [data-view="credits"][data-open="true"]`;
  if (!(await H.both([A, B], (p) => H.plays(p, 'finale.tal'))).every(Boolean)) throw new Error('finale.tal beginnt nicht');
  await key(A, 'KeyX');
  await key(A, 'Escape');
  const before = await menuOpen(A);
  await key(B, 'KeyX');
  const shown = await A.page.locator(open).waitFor({ timeout: 30000 }).then(() => true, () => false);
  await sleep(300);
  const inside = await A.page.evaluate((sel) => !!document.querySelector(sel)?.contains(document.activeElement), open);
  t.check('B5 · Beginnt der Abspann über dem offenen Menü, geht das Menü zu, der Fokus liegt im Abspann', before && shown && inside && !(await menuOpen(A)), J({ before, shown, inside }));
  await shot(A, 'abspann-nach-menue');
  await H.over(A);
  await key(A, 'Escape');
  await A.page.locator(open).waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  t.check('B5 · Nach dem Abspann steht kein Menü da, die Figur läuft', !(await A.page.locator(open).count()) && !(await menuOpen(A)) && await walks(A));
  await sleep(400);
  await key(A, 'Escape');
  t.check('B5 · Danach öffnet Esc das Menü wieder', await menuOpen(A));
}, async () => {
  const { SCENES, allScenes } = await import(mod('glimmer/scene/list.js'));
  const pair = [await H.profile(browser, 'A', 'computer'), await H.profile(browser, 'B', 'computer')];
  await H.play(...pair, sceneWorld(SCENES.find((s) => s.id === 'finale.tal'), { scenes: allScenes() }));
  return pair;
});

const failed = t.done(logs);
if (measured.length) fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify({ browser: browser.version(), node: process.version, klicks: measured }, null, 1)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k04/${run.id}/`);
process.exit(failed ? 1 : 0);
