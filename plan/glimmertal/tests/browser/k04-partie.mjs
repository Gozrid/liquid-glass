// k04-partie.mjs — Glimmertal, Korrekturen B11, B2, B20 und B5 in einer echten Partie zu zweit (Computer und Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8104 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k04-partie.mjs [b2] [gegenprobe] [b20] [b5]
//
// Ohne Angabe laufen alle Teile. „gegenprobe“ spielt B2 noch einmal ohne Angleichen (k04-hilfen.mjs) und zeigt die verlorenen Klicks.
// B2 misst wie das Review vom 22.12.2026 (bedienung/skripte/05-karte.mjs und 08-tafeln.mjs): je 20 Klicks mit 40, 80, 150 und 250 ms.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, closeAll, devApp, launch, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, stateIs, until, way } from './1i-licht-mess.mjs';
import { withoutPatch } from './k04-hilfen.mjs';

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
  } else await newWorld(A, 'Tafelprobe');
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  const replaced = await A.page.evaluate(async () => (await import('/assets/js/os/store/apps/glimmer/ui/patch.js')).keyOf(document.body) === '');
  if (replaced !== old) throw new Error(`Angleichen ${replaced ? 'fehlt' : 'ist an'}, erwartet war das Gegenteil`);
  return [A, B];
}
async function part(name, args, fn) {
  let pair = [];
  try { pair = await match(...args); await fn(...pair); } catch (err) {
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
      ['Herstellen', () => dbg(A, (d) => { d.look(0, 1.5); }).then(() => sleep(300)).then(() => key(A, 'KeyQ')), '[data-view="craft"]'],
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

const failed = t.done(logs);
if (measured.length) fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify({ browser: browser.version(), node: process.version, klicks: measured }, null, 1)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k04/${run.id}/`);
process.exit(failed ? 1 : 0);
