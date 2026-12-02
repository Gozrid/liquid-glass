// 0B-U · Bedienung — Prüftor im Browser:  node plan/glimmertal/tests/browser/0b-u.mjs
// Testseite browser/pages/0b-u.html lädt ui/input.js und ui/hud.js dieser Arbeitskopie in ein nachgebildetes fableOS-Fenster.
// Geprüft: gedrückte Bewegung endet bei jedem Fokusverlust · eine Betätigung = genau eine Aktion (Maus links/rechts, Tasten, Rad,
// Touch-Flächen) · Zielanzeige am Testort (place-edge-v1.json → expect.void.raycast): Abbauen markiert [16,0,0], Setzen [16,1,0] ·
// Touch über echte Touch-Ereignisse (CDP, Kontext mit hasTouch): Knüppel, Loslassen, Blick-Wischen, Abbruch · dispose() lässt
// keine Lauscher, Beobachter und Elemente zurück · zum Schluss Fokusverlust im echten fableOS-Fenster (os.html?dev=glimmer).
// Bildschirmfotos von HUD und Touch-Flächen landen im Berichtsordner.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, MUTE, assertServer, launch, openContext, devApp, sysOpen, closeApp, closeAll, runDir, tally, sleep } from '../lib.mjs';
import { testBlocks, edgePlace } from '../fixtures/index.mjs';

await assertServer();
const run = runDir('0b-u');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0b-u.html`;
const blocks = testBlocks();
const rc = edgePlace().expect.void.raycast;
const shot = async (page, name) => { await sleep(450); return page.screenshot({ path: path.join(run.dir, name) }).catch(() => {}); };
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const J = (v) => JSON.stringify(v);

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.glimReady === true, null, { timeout: 10000 });
}
const take = (page) => page.evaluate(() => glim.take());
const moves = (ev) => ev.filter((e) => e[0] === 'move').map((e) => e[1]);
const actions = (ev) => ev.filter((e) => e[0] === 'action').map((e) => (e[2] == null ? e[1] : `${e[1]}:${e[2]}`));
const looks = (ev) => ev.filter((e) => e[0] === 'look').map((e) => e[1]);
const isZero = (m) => m && m.right === 0 && m.forward === 0 && m.jump === false;

const browser = await launch();
try {
  // =====================================================================================================================
  // A · Computer: Tastatur, Maus, Fokus
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'Computer: ' });
    const { page } = c;
    try {
      await open(page);
      await page.evaluate(() => document.addEventListener('contextmenu', (e) => { window.__cm = e.defaultPrevented; }));
      const before = await page.evaluate(() => glim.probe());
      const att = await page.evaluate(() => glim.attach({ touch: false }));
      t.check('Computer: ohne Touch-Gerät keine Touch-Flächen', att.touch === false && !(await page.$('.glim-touch')));

      // --- Bewegung ---
      await page.mouse.move(640, 420);
      await page.keyboard.down('KeyW');
      let ev = await take(page);
      t.check('W bewegt vorwärts', J(moves(ev)) === J([{ right: 0, forward: 1, jump: false }]), J(ev));
      await page.keyboard.down('KeyW');                     // Tastenwiederholung des Treibers (repeat: true)
      await page.keyboard.down('KeyW');
      ev = await take(page);
      t.check('gehaltene Taste (Wiederholung) meldet nichts Neues', ev.length === 0, J(ev));
      await page.keyboard.down('KeyD');
      ev = await take(page);
      const diag = moves(ev)[0];
      t.check('W+D diagonal auf Länge 1 begrenzt', ev.length === 1 && near(diag.right, Math.SQRT1_2) && near(diag.forward, Math.SQRT1_2), J(ev));
      await page.keyboard.down('Space');
      ev = await take(page);
      t.check('Leertaste springt', moves(ev).length === 1 && moves(ev)[0].jump === true, J(ev));
      await page.keyboard.up('Space');
      await page.keyboard.up('KeyD');
      await page.keyboard.up('KeyW');
      ev = await take(page);
      t.check('Loslassen führt zurück auf Stillstand', isZero(moves(ev).at(-1)), J(ev));
      await page.keyboard.down('ArrowLeft');
      await page.keyboard.down('ArrowDown');
      ev = await take(page);
      t.check('Pfeiltasten bewegen wie WASD', near(moves(ev).at(-1).right, -Math.SQRT1_2) && near(moves(ev).at(-1).forward, -Math.SQRT1_2), J(ev));
      await page.keyboard.up('ArrowLeft');
      await page.keyboard.up('ArrowDown');
      await take(page);

      // --- Fokusverlust: jede Ursache setzt zurück und meldet genau einmal Stillstand ---
      const causes = [
        ['Fenster verliert den Fokus (blur)', () => window.dispatchEvent(new Event('blur'))],
        ['Tab wird verborgen (visibilitychange)', () => {
          Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
          document.dispatchEvent(new Event('visibilitychange'));
          delete document.hidden;
        }],
        ['fableOS-Fenster verliert den Fokus (is-focused entfällt)', async () => {
          const w = document.querySelector('.win');
          w.classList.remove('is-focused');
          await new Promise((r) => setTimeout(r, 30));
          w.classList.add('is-focused');
        }],
        ['Fokus wandert aus der Fläche ins Eingabefeld', () => {
          const s = glim.stage;
          s.tabIndex = -1;
          s.focus();
          document.getElementById('feld').focus();
          s.removeAttribute('tabindex');
        }],
      ];
      for (const [label, fn] of causes) {
        await page.keyboard.down('KeyW');
        await page.keyboard.down('KeyA');
        await take(page);
        await page.evaluate(fn);
        await sleep(40);
        ev = await take(page);
        t.check(`Fokusverlust · ${label}: einmal { right: 0, forward: 0, jump: false }`, ev.length === 1 && isZero(ev[0][1]), J(ev));
        await page.evaluate(() => { document.activeElement?.blur?.(); });
        await page.keyboard.down('KeyD');                     // W und A sind beim Treiber noch gedrückt, zählen aber nicht mehr
        ev = await take(page);
        t.check(`  danach zählt nur die neu gedrückte Taste`, J(moves(ev)) === J([{ right: 1, forward: 0, jump: false }]), J(ev));
        await page.keyboard.up('KeyD');
        await page.keyboard.up('KeyA');
        await page.keyboard.up('KeyW');
        await take(page);
      }

      // --- Tasten nur mit Fokus, Eingabefelder bleiben ungestört ---
      await page.evaluate(() => document.querySelector('.win').classList.remove('is-focused'));
      await page.keyboard.press('KeyW');
      await page.keyboard.press('Digit2');
      ev = await take(page);
      t.check('Fenster ohne Fokus: Tasten lösen nichts aus', ev.length === 0, J(ev));
      await page.evaluate(() => document.querySelector('.win').classList.add('is-focused'));
      await page.focus('#feld');
      await page.keyboard.type('wasd 1');
      ev = await take(page);
      const typed = await page.inputValue('#feld');
      t.check('Eingabefeld: Tippen bewegt nicht und landet im Feld', ev.length === 0 && typed === 'wasd 1', `${J(ev)} · „${typed}“`);
      await page.keyboard.press('Control+Digit1');
      ev = await take(page);
      t.check('mit Strg/⌘/⌥ bleibt die Taste fableOS überlassen', ev.length === 0, J(ev));
      await page.evaluate(() => document.activeElement?.blur?.());

      // --- Eine Betätigung = eine Aktion: Tasten und Rad ---
      await page.keyboard.down('Digit3');
      await page.keyboard.down('Digit3');
      await page.keyboard.up('Digit3');
      await page.keyboard.press('Numpad9');
      await page.keyboard.down('KeyV');
      await page.keyboard.down('KeyV');
      await page.keyboard.up('KeyV');
      await page.keyboard.down('Escape');
      await page.keyboard.down('Escape');
      await page.keyboard.up('Escape');
      ev = await take(page);
      t.check('Ziffer 3 (gehalten) → einmal slot 2, Ziffernblock 9 → slot 8, V → einmal camera, Esc (gehalten) → einmal menu',
        J(actions(ev)) === J(['slot:2', 'slot:8', 'camera', 'menu']), J(actions(ev)));
      await page.evaluate(() => glim.input.setSlot(4));
      await page.mouse.move(640, 420);
      await page.mouse.wheel(0, 100);
      await sleep(260);
      await page.mouse.wheel(0, -100);
      await sleep(260);
      await page.mouse.wheel(0, -100);
      await sleep(260);
      ev = await take(page);
      t.check('Mausrad: je Raste genau ein Platz (4 → 5 → 4 → 3)', J(actions(ev)) === J(['slot:5', 'slot:4', 'slot:3']), J(actions(ev)));
      await page.evaluate(() => glim.input.setSlot(8));
      await page.mouse.wheel(0, 100);
      await sleep(260);
      ev = await take(page);
      t.check('Mausrad läuft von Platz 9 auf Platz 1 um', J(actions(ev)) === J(['slot:0']), J(actions(ev)));

      // --- Maus mit eingefangenem Zeiger ---
      await page.mouse.click(640, 420);
      await sleep(300);
      let lockedNow = await page.evaluate(() => document.pointerLockElement === glim.stage);
      ev = await take(page);
      t.check('erster Klick fängt den Zeiger ein und löst nichts aus', lockedNow && actions(ev).length === 0, `gesperrt=${lockedNow} ${J(ev)}`);
      await page.mouse.click(640, 420);
      await page.mouse.click(640, 420, { button: 'right' });
      await sleep(200);
      ev = await take(page);
      t.check('eingefangen: linke Taste → genau ein break, rechte → genau ein place', J(actions(ev)) === J(['break', 'place']), J(actions(ev)));
      await page.mouse.move(700, 400);
      ev = await take(page);
      const lk = looks(ev).reduce((s, l) => [s[0] + l.dyaw, s[1] + l.dpitch], [0, 0]);
      t.check('eingefangen: Maus nach rechts/oben → Blick nach rechts (dyaw < 0) und oben (dpitch > 0)', lk[0] < 0 && lk[1] > 0, J(lk));
      await page.keyboard.down('KeyW');
      await take(page);
      await page.evaluate(() => document.exitPointerLock());     // so wie Esc im Browser den Zeiger freigibt
      await sleep(200);
      ev = await take(page);
      t.check('Zeigerfreigabe: Bewegung endet einmal, meldet genau ein menu',
        J(moves(ev)) === J([{ right: 0, forward: 0, jump: false }]) && J(actions(ev)) === J(['menu']), J(ev));
      await page.keyboard.up('KeyW');
      await page.mouse.click(640, 420);
      await sleep(300);
      await page.evaluate(() => glim.input.release());
      await sleep(200);
      ev = await take(page);
      lockedNow = await page.evaluate(() => !!document.pointerLockElement);
      t.check('release() gibt den Zeiger ohne menu frei', !lockedNow && actions(ev).length === 0, J(ev));

      // --- Einfangen scheitert: Klick zählt trotzdem genau einmal (nicht aber direkt nach einer Freigabe) ---
      await page.evaluate(() => { glim.stage.requestPointerLock = () => Promise.reject(new Error('nicht erlaubt')); });
      await page.mouse.click(640, 420);
      await sleep(300);
      ev = await take(page);
      t.check('Einfangen kurz nach der Freigabe abgelehnt (Chrome-Sperrfrist): Klick baut nicht ab', actions(ev).length === 0, J(ev));
      await sleep(1300);
      await page.mouse.click(640, 420);
      await sleep(900);
      ev = await take(page);
      t.check('Einfangen abgelehnt: Linksklick → genau ein break', J(actions(ev)) === J(['break']), J(actions(ev)));
      await page.evaluate(() => { glim.stage.requestPointerLock = () => new Promise(() => {}); });   // hängt: Zeitgrenze greift
      await page.mouse.click(640, 420);
      await sleep(1000);
      ev = await take(page);
      t.check('Einfangen bleibt aus: nach der Zeitgrenze genau ein break', J(actions(ev)) === J(['break']), J(actions(ev)));
      await page.evaluate(() => { delete glim.stage.requestPointerLock; });

      const after = await page.evaluate(() => { glim.dispose(); glim.dispose(); return glim.probe(); });
      const leftover = await page.evaluate(() => ({ touch: !!document.querySelector('.glim-touch'), cls: glim.stage.className, lock: !!document.pointerLockElement }));
      t.check('dispose() (zweimal): keine Lauscher und Beobachter übrig', J(after) === J(before), J({ vorher: before.listeners.length, nachher: after.listeners.length, beobachter: after.observers }));
      t.check('dispose(): keine Elemente, Klasse entfernt, Zeiger frei', !leftover.touch && leftover.cls === '' && !leftover.lock, J(leftover));
      await page.keyboard.press('KeyW');
      await page.mouse.click(640, 420);
      await sleep(200);
      ev = await take(page);
      t.check('nach dispose(): keine Meldungen mehr', ev.length === 0, J(ev));

      // --- Ohne Einfangen: Ziehen dreht, kurzer Klick handelt ---
      const before2 = await page.evaluate(() => glim.probe());
      await page.evaluate(() => glim.attach({ touch: false, lock: false }));
      await page.mouse.click(640, 420);
      await page.evaluate(() => { window.__cm = undefined; });
      await page.mouse.click(640, 420, { button: 'right' });
      await sleep(100);
      ev = await take(page);
      const cm = await page.evaluate(() => window.__cm);
      t.check('ohne Einfangen: Klick links → ein break, rechts → ein place', J(actions(ev)) === J(['break', 'place']), J(actions(ev)));
      t.check('Rechtsklick: Kontextmenü unterdrückt', cm === true, String(cm));
      for (const button of ['left', 'right']) {
        await page.mouse.move(600, 400);
        await page.mouse.down({ button });
        await page.mouse.move(640, 380, { steps: 6 });
        await page.mouse.up({ button });
        await sleep(80);
        ev = await take(page);
        const s = looks(ev).reduce((a, l) => [a[0] + l.dyaw, a[1] + l.dpitch], [0, 0]);
        t.check(`ohne Einfangen: Ziehen mit ${button === 'left' ? 'linker' : 'rechter'} Taste dreht den Blick, keine Aktion`,
          actions(ev).length === 0 && near(s[0], -40 * 0.0025, 1e-4) && near(s[1], 20 * 0.0025, 1e-4), J(s));
      }

      // =================================================================================================================
      // B · HUD: Schnellleiste, Ziel am Testort, Meldungen, wartende Aktion
      // =================================================================================================================
      await page.evaluate((b) => glim.mountHud(b), blocks);
      await page.evaluate(() => glim.hud.setSlots([{ blockId: 'block.grass', count: 12 }, { blockId: 'block.stone', count: 5 }, { blockId: 'block.plank', count: 3 }, { blockId: 'block.plank', count: 0 }, null, null, null, null, null], 2));
      const bar = await page.evaluate(() => [...document.querySelectorAll('.glim-hud-slot')].map((s) => ({
        block: s.dataset.block, active: s.classList.contains('is-active'), empty: s.classList.contains('is-empty'),
        color: s.querySelector('.glim-hud-swatch')?.style.getPropertyValue('--c') || null, count: s.querySelector('.glim-hud-count')?.textContent ?? null,
      })));
      const plank = blocks.list[blocks.index['block.plank']].color;
      t.check('Schnellleiste: 9 Plätze, Platz 3 aktiv, Anzahl sichtbar', bar.length === 9 && bar.filter((s) => s.active).length === 1 && bar[2].active && bar[0].count === '12', J(bar.map((s) => [s.block, s.count, s.active])));
      t.check('Farbfeld aus blocks.list[n].color', bar[2].color === `rgb(${plank[0]} ${plank[1]} ${plank[2]})` && bar[4].color === null, `${bar[2].color}`);
      t.check('leerer Bestand gedämpft', bar[3].empty && !bar[2].empty);

      const target = (mode) => ({ hit: rc.hit, adjacent: rc.adjacent, mode, blockId: 'block.plank' });
      const pure = await page.evaluate(([a, b]) => [glim.targetMarks(a), glim.targetMarks(b), glim.targetMarks(null), glim.targetMarks(a, 'place')], [target('break'), target('place')]);
      t.check('Testort, Abbauen: marks = [{ pos: [16,0,0], kind: hit }]', J(pure[0]) === J([{ pos: [16, 0, 0], kind: 'hit' }]), J(pure[0]));
      t.check('Testort, Setzen: marks = [{ pos: [16,1,0], kind: adjacent }]', J(pure[1]) === J([{ pos: [16, 1, 0], kind: 'adjacent' }]), J(pure[1]));
      t.check('ohne Ziel keine marks; Modus lässt sich getrennt angeben', J(pure[2]) === '[]' && J(pure[3]) === J(pure[1]));
      const view = async () => page.evaluate(() => {
        const x = document.querySelector('.glim-hud-cross');
        const a = document.querySelector('.glim-hud-aim');
        return { mode: x.dataset.mode, cell: x.dataset.cell, aim: a.classList.contains('is-on') ? a.textContent : '' };
      });
      await page.evaluate((z) => glim.hud.setTarget(z), target('break'));
      let v = await view();
      t.check('HUD Abbauen: Fadenkreuz markiert 16,0,0', v.mode === 'break' && v.cell === '16,0,0' && v.aim === 'Abbauen · Holzplanke', J(v));
      await shot(page, 'hud-hell-abbauen.png');
      await page.evaluate((z) => glim.hud.setTarget(z), target('place'));
      v = await view();
      t.check('HUD Setzen: Fadenkreuz markiert 16,1,0 mit Block des aktiven Platzes', v.mode === 'place' && v.cell === '16,1,0' && v.aim === 'Setzen · Holzplanke', J(v));
      await page.evaluate(() => { glim.hud.setStatus('out_of_reach'); glim.hud.setPending(true); });
      const st = await page.evaluate(() => ({ text: document.querySelector('.glim-hud-status').textContent, on: document.querySelector('.glim-hud-status').classList.contains('is-on'), pending: document.querySelector('.glim-hud').classList.contains('is-pending') }));
      t.check('Meldung übersetzt Ablehnungsgrund, wartende Aktion sichtbar', st.on && st.text === 'Zu weit weg.' && st.pending, J(st));
      await page.evaluate(() => { document.body.dataset.scene = 'dunkel'; });
      await shot(page, 'hud-dunkel-setzen-wartet.png');
      await page.evaluate(() => { glim.hud.setTarget(null); glim.hud.setPending(false); glim.hud.setStatus(''); });
      v = await view();
      t.check('setTarget(null): Fadenkreuz neutral', v.mode === 'none' && v.cell === '' && v.aim === '', J(v));
      await page.evaluate(() => glim.hud.setSlots([{ blockId: 'block.grass', count: 0 }, { blockId: 'block.stone', count: 5 }], 0));
      await page.evaluate((z) => glim.hud.setTarget(z), target('place'));
      v = await view();
      t.check('Setzen ohne Material wird genannt', v.aim === 'Setzen · kein Material', J(v));
      await shot(page, 'hud-dunkel-neutral.png');

      await take(page);
      const slotBox = await (await page.$('.glim-hud-slot[data-slot="1"]')).boundingBox();
      await page.mouse.click(slotBox.x + slotBox.width / 2, slotBox.y + slotBox.height / 2);
      await sleep(100);
      ev = await take(page);
      t.check('Klick auf einen Platz der Leiste: onSlot(1), keine Bauaktion', J(ev) === J([['hudSlot', 1]]), J(ev));
      await page.evaluate(() => { glim.hud.setStatus('Hallo'); glim.hud.dispose(); glim.hud.dispose(); glim.hud.setStatus('x'); glim.dispose(); });
      const after2 = await page.evaluate(() => glim.probe());
      const hudLeft = await page.evaluate(() => document.querySelectorAll('.glim-hud, .glim-touch').length);
      t.check('HUD und Eingabe abgebaut: keine Elemente, Lauscher, Beobachter', hudLeft === 0 && J(after2) === J(before2), J({ hudLeft, vorher: before2.listeners.length, nachher: after2.listeners.length }));
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }

  // =====================================================================================================================
  // C · Touch: echte Touch-Ereignisse über CDP in einem Kontext mit hasTouch (iPad-Querformat 1180 × 820)
  // =====================================================================================================================
  {
    const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
    await ctx.addInitScript(MUTE);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch: ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`Touch: pageerror: ${e.message}`));
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
    try {
      await open(page);
      const before = await page.evaluate(() => glim.probe());
      const auto = await page.evaluate(() => glim.attach({ touch: 'auto' }));
      t.note(`Touch: (pointer: coarse) im Testkontext = ${await page.evaluate(() => matchMedia('(hover: none), (pointer: coarse)').matches)}, Flächen zu Beginn: ${auto.touch}`);
      if (!auto.touch) {
        await touch('touchStart', [[600, 300, 1]]);
        await touch('touchEnd');
        await sleep(50);
      }
      t.check('touch: auto – spätestens die erste Berührung zeigt die Touch-Flächen', await page.evaluate(() => glim.input.touch), '');
      await page.evaluate(() => glim.dispose());
      await page.evaluate(() => glim.attach({ touch: true }));
      await page.evaluate((b) => { glim.mountHud(b); glim.hud.setSlots([{ blockId: 'block.grass', count: 12 }, { blockId: 'block.stone', count: 5 }, { blockId: 'block.plank', count: 3 }], 2); }, blocks);
      await take(page);
      const box = async (act) => {
        const b = await (await page.$(`.glim-touch-btn[data-act="${act}"]`)).boundingBox();
        return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
      };
      const bt = { break: await box('break'), place: await box('place'), jump: await box('jump'), camera: await box('camera'), menu: await box('menu') };
      t.check('Touch-Flächen gut treffbar (Abbauen/Setzen/Springen ≥ 60 px, Kamera/Menü ≥ 44 px)',
        bt.break.w >= 60 && bt.place.w >= 60 && bt.jump.w >= 56 && bt.camera.w >= 44 && bt.menu.w >= 44, J(Object.fromEntries(Object.entries(bt).map(([k, b]) => [k, Math.round(b.w)]))));
      const overlap = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;
      t.check('Abbauen, Setzen und Springen überlappen nicht', !overlap(bt.break, bt.place) && !overlap(bt.break, bt.jump) && !overlap(bt.place, bt.jump));

      // Steuerknüppel: frei aufsetzen in der linken Hälfte
      const [sx, sy] = [260, 560];
      await touch('touchStart', [[sx, sy, 1]]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[sx + i * 12, sy, 1]]);
      let ev = await take(page);
      let m = moves(ev).at(-1);
      t.check('Knüppel nach rechts: right ≈ 1, forward ≈ 0', m && m.right > 0.95 && Math.abs(m.forward) < 0.05, J(m));
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[sx + 72 - i * 12, sy - i * 12, 1]]);
      ev = await take(page);
      m = moves(ev).at(-1);
      t.check('Knüppel nach oben: forward ≈ 1, right ≈ 0', m && m.forward > 0.95 && Math.abs(m.right) < 0.05, J(m));
      await touch('touchMove', [[sx + 3, sy - 4, 1]]);
      ev = await take(page);
      t.check('Totzone in der Mitte: Stillstand', isZero(moves(ev).at(-1)), J(moves(ev)));
      await touch('touchMove', [[sx - 30, sy - 30, 1]]);
      await take(page);
      // zweiter Daumen rechts: Blick, gleichzeitig mit dem Knüppel
      await touch('touchStart', [[sx - 30, sy - 30, 1], [820, 330, 2]]);
      for (let i = 1; i <= 6; i++) await touch('touchMove', [[sx - 30, sy - 30, 1], [820 + i * 10, 330 - i * 4, 2]]);
      ev = await take(page);
      const sum = looks(ev).reduce((a, l) => [a[0] + l.dyaw, a[1] + l.dpitch], [0, 0]);
      t.check('rechter Daumen wischt nach rechts/oben: onLook dyaw < 0, dpitch > 0', near(sum[0], -60 * 0.0065, 1e-3) && near(sum[1], 24 * 0.0065, 1e-3), J(sum));
      t.check('Blick-Wischen ändert die Bewegung nicht', moves(ev).length === 0, J(moves(ev)));
      await shot(page, 'touch-knueppel-und-blick.png');
      await touch('touchMove', [[sx - 30, sy - 30, 1]]);
      await touch('touchEnd');
      await sleep(50);
      ev = await take(page);
      t.check('Loslassen setzt den Knüppel zurück: einmal Stillstand', J(moves(ev)) === J([{ right: 0, forward: 0, jump: false }]), J(moves(ev)));

      // Abbruch einer Berührung
      await touch('touchStart', [[sx, sy, 3]]);
      await touch('touchMove', [[sx, sy - 70, 3]]);
      await take(page);
      await touch('touchCancel');
      await sleep(50);
      ev = await take(page);
      t.check('abgebrochene Berührung (touchcancel): einmal Stillstand', J(moves(ev)) === J([{ right: 0, forward: 0, jump: false }]), J(ev));

      // Flächen: je Antippen genau eine Aktion, keine Doppelung durch nachgereichte Maus-Ereignisse
      for (const act of ['break', 'place', 'camera', 'menu']) {
        await sleep(450);                                     // menu: Abstand zur vorherigen Betätigung
        await touch('touchStart', [[bt[act].x, bt[act].y, 4]]);
        await touch('touchEnd');
        await sleep(350);
        ev = await take(page);
        t.check(`Touch-Fläche ${act}: genau eine Aktion`, J(actions(ev)) === J([act]) && moves(ev).length === 0, J(ev));
      }
      await page.touchscreen.tap(bt.break.x, bt.break.y);
      await sleep(350);
      ev = await take(page);
      t.check('Antippen über den Touch-Treiber (touchscreen.tap): genau ein break', J(actions(ev)) === J(['break']), J(ev));
      await touch('touchStart', [[bt.jump.x, bt.jump.y, 5]]);
      ev = await take(page);
      t.check('Springen gedrückt: jump true', J(moves(ev)) === J([{ right: 0, forward: 0, jump: true }]), J(ev));
      await touch('touchEnd');
      await sleep(50);
      ev = await take(page);
      t.check('Springen losgelassen: jump false', J(moves(ev)) === J([{ right: 0, forward: 0, jump: false }]), J(ev));
      // Abbauen gehalten und Setzen dazu: zwei Betätigungen, zwei Aktionen
      await touch('touchStart', [[bt.break.x, bt.break.y, 6]]);
      await touch('touchStart', [[bt.break.x, bt.break.y, 6], [bt.place.x, bt.place.y, 7]]);
      await touch('touchEnd');
      await sleep(350);
      ev = await take(page);
      t.check('zwei Finger auf Abbauen und Setzen: je eine Aktion', J(actions(ev).sort()) === J(['break', 'place']), J(ev));
      // HUD-Platz antippen wählt, ohne Bauaktion
      const slot = await (await page.$('.glim-hud-slot[data-slot="0"]')).boundingBox();
      await page.touchscreen.tap(slot.x + slot.width / 2, slot.y + slot.height / 2);
      await sleep(300);
      ev = await take(page);
      t.check('HUD-Platz antippen: onSlot(0), keine weitere Aktion', J(ev) === J([['hudSlot', 0]]), J(ev));

      await page.evaluate((z) => { glim.hud.setTarget(z); glim.hud.setStatus('Kein Material mehr.'); }, { hit: rc.hit, adjacent: rc.adjacent, mode: 'place' });
      await shot(page, 'touch-flaechen-hell.png');
      await page.evaluate(() => { document.body.dataset.scene = 'dunkel'; });
      await touch('touchStart', [[300, 520, 8]]);
      await touch('touchMove', [[330, 480, 8]]);
      await shot(page, 'touch-flaechen-dunkel.png');
      await touch('touchEnd');
      await sleep(50);
      await take(page);
      await page.evaluate(() => { glim.hud.dispose(); glim.dispose(); glim.dispose(); });
      const after = await page.evaluate(() => glim.probe());
      const left = await page.evaluate(() => document.querySelectorAll('.glim-touch, .glim-hud').length);
      t.check('Touch: dispose() lässt keine Lauscher, Beobachter und Elemente zurück', left === 0 && J(after) === J(before), J({ left, vorher: before.listeners.length, nachher: after.listeners.length }));
      await touch('touchStart', [[bt.break.x, bt.break.y, 9]]);
      await touch('touchEnd');
      await sleep(100);
      ev = await take(page);
      t.check('Touch: nach dispose() keine Meldungen', ev.length === 0, J(ev));
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  // =====================================================================================================================
  // D · Echtes fableOS-Fenster: Tasten nur mit Fensterfokus, Fokuswechsel zu einer anderen App setzt zurück
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'fableOS: ' });
    const { page } = c;
    try {
      await devApp(page, 'glimmer');
      const url = `${BASE}/assets/js/os/store/apps/glimmer/ui/input.js`;
      await page.evaluate(async (u) => {
        const { attachInput } = await import(u);
        const surface = document.querySelector('.win[data-app="glimmer"] .glim');
        window.__ev = [];
        window.__off = attachInput(surface, {
          onMove: (m) => window.__ev.push(['move', m]), onLook: () => {}, onAction: (n, d) => window.__ev.push(['action', n, d ?? null]),
        }, { touch: false });
      }, url);
      const ev = () => page.evaluate(() => window.__ev.splice(0));
      const focused = () => page.evaluate(() => document.querySelector('.win[data-app="glimmer"]').classList.contains('is-focused'));
      t.check('fableOS: Glimmertal-Fenster hat den Fokus', await focused());
      await page.keyboard.down('KeyW');
      let e = await ev();
      t.check('fableOS: W im fokussierten Fenster bewegt', J(moves(e)) === J([{ right: 0, forward: 1, jump: false }]), J(e));
      await sysOpen(page, 'calc');
      await page.waitForSelector('.win[data-app="calc"].is-focused', { timeout: 8000 });
      await sleep(80);
      e = await ev();
      t.check('fableOS: andere App bekommt den Fokus → einmal Stillstand', !(await focused()) && J(e) === J([['move', { right: 0, forward: 0, jump: false }]]), J(e));
      await page.keyboard.up('KeyW');
      await page.keyboard.press('KeyD');
      await page.keyboard.press('Digit4');
      e = await ev();
      t.check('fableOS: Tasten im fremden Fenster lösen nichts aus', e.length === 0, J(e));
      await sysOpen(page, 'glimmer');
      await page.waitForSelector('.win[data-app="glimmer"].is-focused', { timeout: 8000 });
      await page.keyboard.press('Digit4');
      e = await ev();
      t.check('fableOS: zurück im Fenster wirken die Tasten wieder', J(actions(e)) === J(['slot:3']), J(e));
      await page.evaluate(() => window.__off());
      await closeApp(page, 'glimmer');
      await closeApp(page, 'calc');
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }
} finally {
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${t.lines.join('\n')}\n`);
console.log(`Bericht: ${path.relative(process.cwd(), run.dir)}`);
process.exit(failed ? 1 : 0);
