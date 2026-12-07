// 1U · Figuren und Oberfläche — Prüftor im Browser:  node plan/glimmertal/tests/browser/1u.mjs
// Testseite browser/pages/1u.html lädt ui/input.js, ui/hud.js und ui/avatar.js dieser Arbeitskopie in ein nachgebildetes
// fableOS-Fenster und hängt die Teile selbst zusammen. Das Foto läuft im echten fableOS (os.html) mit der Fotos-App aus dem Store.
// Geprüft (technik.md 9.10):
//   A Eingabe am Computer: G E P F R melden je Betätigung genau einmal gesture · inventory · photo · suggest · accept, mit und
//     ohne eingefangenen Zeiger; im Editor und mit optionen.off bleiben sie aus; bisherige Belegung unverändert; Fokus in einer
//     Fläche lässt die Bewegung los.
//   B Touch bei 1180 × 820 und 820 × 1180 (Kontext mit hasTouch, echte Touch-Ereignisse über CDP): Maße, keine Überdeckung mit
//     Leiste, Fadenkreuz, Hinweisen und untereinander, Daumenbereich, je Fläche genau eine Aktion, Ziehen von einer Fläche und
//     Blickdrehen bauen nicht, zwei Finger gleichzeitig, im Editor keine neuen Flächen. Bildschirmfotos beider Lagen.
//   C HUD: Uhr, Vorschlagsart, Sicherungsstand, neue Meldungen, Leiste mit leeren Plätzen und Menge 0.
//   D Inventar · E Figuren-Editor ohne und mit Ersatzvorschau · F Gestenrad mit Maus, Tastatur und Touch · G Foto in fableOS.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, MUTE, assertServer, launch, openContext, desktop, storeInstall, closeApp, closeAll, runDir, tally, sleep } from '../lib.mjs';

await assertServer();
const run = runDir('1u');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/1u.html`;
const J = (v) => JSON.stringify(v);
const shots = [];
const shot = async (page, name) => {
  await sleep(350);
  const file = path.join(run.dir, name);
  await page.screenshot({ path: file, type: 'jpeg', quality: 80 }).catch(() => {});
  if (fs.existsSync(file)) shots.push(`${name} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
};
async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.glimReady === true, null, { timeout: 10000 });
}
const take = (page) => page.evaluate(() => glim.take());
const actions = (ev) => ev.filter((e) => e[0] === 'action').map((e) => (e[2] == null ? e[1] : `${e[1]}:${e[2]}`));
const moves = (ev) => ev.filter((e) => e[0] === 'move').map((e) => e[1]);
const looks = (ev) => ev.filter((e) => e[0] === 'look');
const only = (ev, kind) => ev.filter((e) => e[0] === kind);
const NEW = [['KeyG', 'gesture'], ['KeyE', 'inventory'], ['KeyP', 'photo'], ['KeyF', 'suggest'], ['KeyR', 'accept']];
const BAR9 = ['block.grass', 'block.stone', null, 'block.plank', null, null, null, null, null];
const goodBar = (b) => Array.isArray(b) && b.length === 9 && new Set(b.filter(Boolean)).size === b.filter(Boolean).length;

const browser = await launch();
try {
  // =====================================================================================================================
  // A · Computer: neue Tasten, Editor, Abschalten, Fokus · C · HUD · D · Inventar · E · Figuren-Editor · F · Gestenrad
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'Computer: ', width: 1280, height: 800 });
    const { page } = c;
    try {
      await open(page);
      const before = await page.evaluate(() => glim.probe());
      await page.evaluate(() => glim.attach({ touch: false }));
      await page.mouse.move(640, 420);
      const press = async (code) => { await page.keyboard.down(code); await page.keyboard.down(code); await page.keyboard.up(code); };
      for (const lock of [false, true]) {
        if (lock) {
          await page.mouse.click(640, 420);
          await sleep(300);
          await take(page);
        }
        const locked = await page.evaluate(() => document.pointerLockElement === glim.stage);
        t.check(`A ${lock ? 'mit' : 'ohne'} eingefangenen Zeiger`, locked === lock, `gesperrt=${locked}`);
        for (const [code, act] of NEW) {
          await press(code);
          const ev = await take(page);
          t.check(`A ${lock ? 'eingefangen' : 'frei'}: ${code.slice(3)} (gehalten) → genau einmal ${act}`, J(actions(ev)) === J([act]) && moves(ev).length === 0, J(ev));
        }
      }
      await page.evaluate(() => glim.input.release());
      await sleep(200);
      await take(page);
      // bisherige Belegung
      await page.keyboard.down('KeyW');
      await page.keyboard.up('KeyW');
      await press('Digit3');
      await press('KeyV');
      await sleep(450);
      await press('Escape');
      let ev = await take(page);
      t.check('A bisherige Belegung unverändert: W bewegt, 3 → slot 2, V → camera, Esc → menu',
        J(moves(ev)) === J([{ right: 0, forward: 1, jump: false }, { right: 0, forward: 0, jump: false }]) && J(actions(ev)) === J(['slot:2', 'camera', 'menu']), J(ev));
      const keys = await page.evaluate(() => ({ keys: glim.KEYS, extra: glim.PLAY_ACTIONS }));
      t.check('A KEYS nennt die neuen Tasten (nach Lage), PLAY_ACTIONS die fünf Auslöser',
        keys.keys.gesture === 'KeyG' && keys.keys.inventory === 'KeyE' && keys.keys.photo === 'KeyP' && keys.keys.suggest === 'KeyF' && keys.keys.accept === 'KeyR'
        && J(keys.extra.slice(0, 5)) === J(NEW.map((x) => x[1])), J(keys));      // 1K hängt use und thread an (browser/1k-u.mjs)
      await page.evaluate(() => glim.detach());

      // Editor: keine neuen Auslöser, B bleibt Art
      await page.evaluate(() => glim.attach({ touch: false, editor: true }));
      for (const [code] of NEW) await press(code);
      await press('KeyB');
      ev = await take(page);
      t.check('A Editor: G E P F R lösen nichts aus, B wechselt weiter die Art', J(actions(ev)) === J(['mode']), J(ev));
      await page.evaluate(() => glim.detach());
      // Abschalten einzelner Auslöser
      await page.evaluate(() => glim.attach({ touch: false, off: ['photo', 'gesture'] }));
      for (const [code] of NEW) await press(code);
      ev = await take(page);
      t.check('A optionen.off = [photo, gesture]: nur inventory, suggest, accept', J(actions(ev)) === J(['inventory', 'suggest', 'accept']), J(ev));
      await page.evaluate(() => glim.detach());

      // =================================================================================================================
      // C · HUD
      // =================================================================================================================
      await page.evaluate(() => glim.attach({ touch: false }));
      await page.evaluate(() => glim.mountHud());
      await page.evaluate((bar) => glim.hud.setSlots(bar.map((id, i) => (id ? { blockId: id, count: i === 3 ? 0 : 7 } : null)), 2), BAR9);
      const hudBar = await page.evaluate(() => [...document.querySelectorAll('.glim-hud-slot')].map((s) => ({
        block: s.dataset.block, empty: s.classList.contains('is-empty'), count: s.querySelector('.glim-hud-count')?.textContent ?? null, active: s.classList.contains('is-active'),
      })));
      t.check('C Leiste: neun Plätze, leere (null) und Menge 0 sichtbar gedämpft, Zahl 0 steht da',
        hudBar.length === 9 && hudBar[2].empty && hudBar[2].active && hudBar[3].empty && hudBar[3].count === '0' && !hudBar[0].empty && hudBar[8].block === '', J(hudBar));
      const hudView = () => page.evaluate(() => {
        const q = (s) => document.querySelector(s);
        return {
          clock: q('.glim-hud-clock').hidden ? null : q('.glim-hud-clock').textContent, night: q('.glim-hud-clock').dataset.night,
          mode: q('.glim-hud-mode').hidden ? null : q('.glim-hud-mode').textContent, suggest: q('.glim-hud').classList.contains('is-suggest'),
          save: q('.glim-hud-save').hidden ? null : q('.glim-hud-save').textContent, saveState: q('.glim-hud-save').dataset.state,
          aim: q('.glim-hud-aim').classList.contains('is-on') ? q('.glim-hud-aim').textContent : '', aimColor: getComputedStyle(q('.glim-hud-cross')).getPropertyValue('--glim-aim').trim(),
          status: q('.glim-hud-status').classList.contains('is-on') ? q('.glim-hud-status').textContent : '',
        };
      });
      await page.evaluate(() => glim.hud.setClock({ label: '14:05', day: 3, night: false }));
      let hv = await hudView();
      t.check('C setClock: Uhrzeit und Tag', hv.clock === '14:05Tag 3' && hv.night === 'false', J(hv));
      await page.evaluate(() => glim.hud.setClock({ label: '23:40', day: 3, night: true }));
      hv = await hudView();
      t.check('C setClock nachts: Mond statt Sonne', hv.clock === '23:40Tag 3' && hv.night === 'true', J(hv));
      await page.evaluate(() => glim.hud.setTarget({ hit: [16, 0, 0], adjacent: [16, 1, 0], mode: 'place' }));
      hv = await hudView();
      t.check('C ohne Vorschlagsart: kein Hinweis, Zielanzeige „Setzen“ (aktiver Platz leer: kein Material)', hv.mode === null && !hv.suggest && hv.aim === 'Setzen · kein Material', J(hv));
      await page.evaluate(() => { glim.hud.setSlots([{ blockId: 'block.plank', count: 0 }], 0); glim.hud.setMode({ suggest: true }); });
      hv = await hudView();
      t.check('C setMode({ suggest: true }): Hinweis sichtbar, Fadenkreuz hellblau, „Vorschlagen“ auch ohne Material',
        hv.mode === 'Vorschlagsart anSetzen schlägt vor, Annehmen baut' && hv.suggest && hv.aimColor === '#9fd4ff' && hv.aim === 'Vorschlagen · Holzplanke', J(hv));
      await page.evaluate(() => glim.hud.setTarget({ hit: [16, 0, 0], adjacent: [16, 1, 0], mode: 'break', blockId: 'block.stone' }));
      hv = await hudView();
      t.check('C Vorschlagsart beim Abbauen: „Vorschlag entfernen“', hv.aim === 'Vorschlag entfernen · Stein', J(hv));
      const saves = [];
      for (const s of ['saving', 'local', 'both', 'error', 'idle', 'unsinn']) {
        await page.evaluate((x) => glim.hud.setSave(x), s);
        const v = await hudView();
        saves.push([s, v.save, v.saveState]);
      }
      t.check('C setSave: gesichert wird · dieses Gerät · beide Geräte · Fehler · idle blendet aus',
        J(saves) === J([['saving', 'Wird gesichert …', 'saving'], ['local', 'Auf diesem Gerät gesichert', 'local'], ['both', 'Auf beiden Geräten gesichert', 'both'],
          ['error', 'Sichern fehlgeschlagen', 'error'], ['idle', null, 'idle'], ['unsinn', null, 'idle']]), J(saves));
      const reasons = await page.evaluate(() => ['invalid', 'too_many', 'no_ghost', 'out_of_reach'].map((r) => glim.reasonText(r)));
      t.check('C reasonText kennt invalid, too_many, no_ghost', reasons.every((r, i) => r && r !== ['invalid', 'too_many', 'no_ghost', 'out_of_reach'][i]), J(reasons));
      await page.evaluate(() => glim.hud.setStatus('too_many'));
      hv = await hudView();
      t.check('C setStatus(too_many) zeigt die Meldung', hv.status === reasons[1], J(hv));
      await page.evaluate(() => { glim.hud.setSave('both'); glim.hud.setMode({ suggest: false }); glim.hud.setClock(null); });
      hv = await hudView();
      t.check('C setMode({ suggest: false }) und setClock(null) blenden aus', hv.mode === null && !hv.suggest && hv.clock === null && hv.aim === 'Abbauen · Stein', J(hv));
      await page.evaluate(() => {
        document.body.dataset.scene = 'dunkel';
        glim.hud.setSlots([{ blockId: 'block.grass', count: 12 }, { blockId: 'block.stone', count: 5 }, null, { blockId: 'block.plank', count: 0 }, { blockId: 'block.lantern', count: 4 }, null, null, null, null], 1);
        glim.hud.setClock({ label: '21:30', day: 2, night: true });
        glim.hud.setMode({ suggest: true });
        glim.hud.setSave('both');
        glim.hud.setStatus('no_ghost');
        glim.hud.setTarget({ hit: [16, 0, 0], adjacent: [16, 1, 0], mode: 'place' });
      });
      await shot(page, 'hud-dunkel.jpg');
      await page.evaluate(() => { document.body.dataset.scene = 'hell'; glim.hud.setStatus(''); });
      await take(page);

      // =================================================================================================================
      // D · Inventar
      // =================================================================================================================
      await page.evaluate(() => glim.mountInventory());
      const inv0 = { items: { 'block.grass': 12, 'block.stone': 5, 'block.plank': 0, 'block.lantern': 4 }, bar: ['block.grass', 'block.stone', null, null, null, null, null, null, null] };
      await page.keyboard.down('KeyW');
      await take(page);
      await page.evaluate((x) => glim.inv.open(x), inv0);
      await sleep(60);
      ev = await take(page);
      const st = () => page.evaluate(() => {
        const el = document.querySelector('.glim-inv');
        return {
          open: el.dataset.open, sel: el.dataset.sel, ui: el.hasAttribute('data-glim-ui'), view: el.dataset.view, focusIn: el.contains(document.activeElement),
          items: [...el.querySelectorAll('[data-act="item"]')].map((b) => `${b.dataset.item}:${b.querySelector('small').textContent}`),
          bar: [...el.querySelectorAll('[data-act="slot"]')].map((b) => (b.querySelector('.glim-inv-sw') ? b.getAttribute('aria-label') : null)),
        };
      });
      let is = await st();
      t.check('D open: Fläche [data-glim-ui][data-view=inventory] offen, Fokus darin, alle Gegenstände mit Menge, neun Plätze',
        is.open === 'true' && is.ui && is.view === 'inventory' && is.focusIn && is.items.length === 4 && is.items.includes('block.plank:0 Stück') && is.bar.length === 9, J(is));
      t.check('D Fokus wandert ins Inventar: gehaltenes W wird einmal losgelassen', J(moves(ev)) === J([{ right: 0, forward: 0, jump: false }]), J(ev));
      await page.keyboard.up('KeyW');
      await page.keyboard.press('KeyD');
      await page.keyboard.press('Space');
      ev = await take(page);
      t.check('D offen: Tasten gehen nicht an die Figur', moves(ev).length === 0 && actions(ev).length === 0, J(ev));
      const click = (sel) => page.click(`.glim-inv ${sel}`);
      await click('[data-act="item"][data-item="block.lantern"]');
      is = await st();
      t.check('D Gegenstand wählen markiert ihn', is.sel === 'item:block.lantern', is.sel);
      await click('[data-act="slot"][data-slot="2"]');
      ev = await take(page);
      let bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D Gegenstand auf Platz 3 legen: onBar mit neun Einträgen, Laterne auf Platz 3',
        bars.length === 1 && goodBar(bars[0]) && bars[0][2] === 'block.lantern' && bars[0][0] === 'block.grass', J(bars));
      await click('[data-act="slot"][data-slot="0"]');
      await click('[data-act="slot"][data-slot="2"]');
      ev = await take(page);
      bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D zwei Plätze tauschen (1 ↔ 3)', bars.length === 1 && goodBar(bars[0]) && bars[0][0] === 'block.lantern' && bars[0][2] === 'block.grass', J(bars));
      await click('[data-act="item"][data-item="block.stone"]');
      await click('[data-act="slot"][data-slot="8"]');
      ev = await take(page);
      bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D Gegenstand von der Leiste auf einen freien Platz: wandert, keine Kennung doppelt',
        bars.length === 1 && goodBar(bars[0]) && bars[0][8] === 'block.stone' && bars[0][1] === null, J(bars));
      await click('[data-act="slot"][data-slot="0"]');
      await click('[data-act="item"][data-item="block.stone"]');
      ev = await take(page);
      bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D erst Platz, dann Gegenstand: Stein von Platz 9 auf Platz 1, Laterne tauscht nach Platz 9',
        bars.length === 1 && goodBar(bars[0]) && bars[0][0] === 'block.stone' && bars[0][8] === 'block.lantern', J(bars));
      await page.focus('.glim-inv [data-act="item"][data-item="block.plank"]');
      await page.keyboard.press('Digit5');
      ev = await take(page);
      bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D Ziffer 5 auf fokussiertem Gegenstand (Menge 0): Platz 5, keine Platzwahl der Figur',
        bars.length === 1 && goodBar(bars[0]) && bars[0][4] === 'block.plank' && actions(ev).length === 0, J(ev));
      await click('[data-act="slot"][data-slot="4"]');
      await click('[data-act="clear"]');
      ev = await take(page);
      bars = only(ev, 'bar').map((e) => e[1]);
      t.check('D Platz leeren', bars.length === 1 && goodBar(bars[0]) && bars[0][4] === null, J(bars));
      await page.keyboard.press('ArrowRight');
      const focusAfterArrow = await page.evaluate(() => document.activeElement?.dataset.act || '');
      t.check('D Pfeiltasten bewegen den Fokus im Inventar', focusAfterArrow !== '', focusAfterArrow);
      await page.focus('.glim-inv [data-act="item"][data-item="block.grass"]');
      await page.keyboard.press('Enter');
      is = await st();
      t.check('D Eingabe wählt den fokussierten Gegenstand', is.sel === 'item:block.grass', is.sel);
      const confirmed = { items: { 'block.grass': 11, 'block.stone': 5, 'block.lantern': 4, 'block.plank': 0 }, bar: [null, 'block.grass', 'block.stone', null, null, null, null, null, 'block.lantern'] };
      await page.evaluate((x) => glim.inv.update(x), confirmed);
      is = await st();
      t.check('D update übernimmt Mengen und bestätigte Leiste', is.items.includes('block.grass:11 Stück · Platz 2') && is.bar[0] === null && /Gras, 11/.test(is.bar[1]) && /Laterne/.test(is.bar[8]), J(is));
      await page.evaluate(() => glim.inv.update({ items: { 'block.stone': 2, 'block.grass': 1 } }));
      is = await st();
      t.check('D update ohne bar: Gegenstände in Tabellenfolge', /Gras/.test(is.bar[0]) && /Stein/.test(is.bar[1]) && is.bar[2] === null, J(is.bar));
      await page.evaluate((x) => glim.inv.update(x), inv0);
      await page.click('.glim-inv [data-act="item"][data-item="block.lantern"]');
      await shot(page, 'inventar.jpg');
      await take(page);
      await page.keyboard.press('Escape');
      await sleep(450);
      ev = await take(page);
      is = await st();
      t.check('D Esc schließt: onClose einmal, kein menu, Fläche verborgen', J(ev) === J([['invClose']]) && is.open === 'false', J(ev));
      await page.evaluate((x) => glim.inv.open(x), inv0);
      await page.keyboard.press('KeyE');
      ev = await take(page);
      t.check('D E schließt das offene Inventar (ohne erneutes inventory)', J(ev) === J([['invClose']]) && !(await page.evaluate(() => glim.inv.isOpen())), J(ev));
      await page.evaluate((x) => glim.inv.open(x), inv0);
      await page.mouse.click(30, 60);
      ev = await take(page);
      t.check('D Tipp neben die Fläche schließt, ohne Bauaktion', J(ev) === J([['invClose']]), J(ev));
      await page.evaluate((x) => { glim.inv.open(x); glim.inv.close(); }, inv0);
      ev = await take(page);
      t.check('D close() schließt ohne Meldung', ev.length === 0 && !(await page.evaluate(() => glim.inv.isOpen())), J(ev));

      // =================================================================================================================
      // E · Figuren-Editor
      // =================================================================================================================
      const fields = await page.evaluate(() => Object.fromEntries(Object.entries(glim.LOOKS).map(([k, v]) => [k, v.length])));
      const av = () => page.evaluate(() => ({ look: glim.avatar.debug.look, preview: glim.avatar.debug.preview, changed: glim.avatar.debug.changed,
        open: !!document.querySelector('.glim-av[data-glim-ui][data-view="avatar"]') }));
      /**
       * Wählt in jeder Gruppe eine andere Möglichkeit → Liste der Fehler. 7N: Zubehör (extra) ist wahlfrei, „ohne“ und ein
       * fehlendes Feld sind gleich. Ohne Datensätze der Welt sind alle Stücke außer „ohne“ gesperrt (Garderobe, 7N): Diese
       * Gruppe bietet dann nichts anderes zum Wählen und muss ihre übrigen Knöpfe als gesperrt zeigen.
       */
      async function everyField() {
        const bad = [];
        for (const field of Object.keys(fields)) {
          const cur = (await av()).look[field];
          const val = await page.evaluate(([f, c]) => {
            const opts = [...document.querySelectorAll(`.glim-av [data-field="${f}"] [role="radio"]`)];
            const b = opts.find((o) => o.dataset.value !== String(c ?? (f === 'extra' ? 'ohne' : c)) && o.dataset.lock !== 'locked');
            return b ? b.dataset.value : null;
          }, [field, cur]);
          if (val === null && field === 'extra') {
            const locks = await page.evaluate(() => [...document.querySelectorAll('.glim-av [data-field="extra"] [role="radio"]')].map((o) => `${o.dataset.value}:${o.dataset.lock ?? ''}`));
            if (!locks.every((x) => x.startsWith('ohne:') || x.endsWith(':locked'))) bad.push(`extra: freie Stücke ohne Datensätze ${locks.join(' ')}`);
            continue;
          }
          await page.click(`.glim-av [data-field="${field}"] [role="radio"][data-value="${val}"]`);
          const now = (await av()).look[field];
          if (String(now) !== val) bad.push(`${field}: ${cur} → ${now} (erwartet ${val})`);
        }
        return bad;
      }
      await page.evaluate(() => glim.mountAvatar({ withFigure: false, slot: 2 }));
      let a = await av();
      const groups = await page.evaluate(() => [...document.querySelectorAll('.glim-av [role="radiogroup"]')].map((g) => `${g.dataset.field}:${g.children.length}`));
      // 7N: neunte Gruppe Zubehör (extra) hinter den acht Pflichtfeldern
      const ORDER = ['body', 'skin', 'hair', 'hairColor', 'eyes', 'top', 'topColor', 'bottomColor', 'extra'];
      t.check('E ohne figure: Vorschau aus Farbfeldern, Vorgabe des Platzes 2, alle Gruppen aus LOOKS (acht Pflichtfelder und Zubehör)',
        a.preview === 'swatches' && a.open && a.look.skin === 1 && a.look.topColor === 1 && J(groups) === J(Object.entries(fields).map(([k, n]) => `${k}:${n}`).sort((x, y) => ORDER.indexOf(x.split(':')[0]) - ORDER.indexOf(y.split(':')[0]))), J({ a, groups }));
      const swatchSize = await page.evaluate(() => { const r = document.querySelector('.glim-av [data-field="skin"] [role="radio"]').getBoundingClientRect(); return [r.width, r.height]; });
      t.check('E große Farbfelder (≥ 48 px)', swatchSize[0] >= 48 && swatchSize[1] >= 48, J(swatchSize));
      let bad = await everyField();
      a = await av();
      t.check('E jede Auswahl ändert das Aussehen (ohne figure)', bad.length === 0 && a.changed, bad.join(' · '));
      const doll = await page.evaluate((l) => {
        const c = (list, n) => `rgb(${glim.LOOKS[list][n].join(', ')})`;
        const st = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
        return { head: st('.glim-av-head') === c('skin', l.skin), hair: l.hair === 'glatze' || st('.glim-av-hair') === c('hairColor', l.hairColor), top: st('.glim-av-top') === c('topColor', l.topColor) };
      }, a.look);
      t.check('E Ersatzvorschau zeigt Hautton, Haar- und Oberteilfarbe', doll.head && doll.hair && doll.top, J(doll));
      await page.focus('.glim-av [data-field="body"] [aria-checked="true"]');
      const b0 = (await av()).look.body;
      await page.keyboard.press('ArrowRight');
      const b1 = (await av()).look.body;
      const focusB = await page.evaluate(() => document.activeElement?.dataset.value);
      t.check('E Pfeiltaste wählt in der Gruppe und hält den Fokus', b0 !== b1 && focusB === b1, `${b0} → ${b1}, Fokus ${focusB}`);
      const look0 = (await av()).look;
      await page.click('.glim-av [data-act="random"]');
      const lookR = (await av()).look;
      const validR = await page.evaluate((l) => glim.validLook(l), lookR);
      t.check('E Zufall liefert ein gültiges, anderes Aussehen', validR && J(lookR) !== J(look0), J(lookR));
      const rolls = await page.evaluate(() => Array.from({ length: 200 }, () => glim.randomLook()).every((l) => glim.validLook(l)));
      t.check('E randomLook: 200 Würfe, alle gültig', rolls);
      await shot(page, 'figur-farbfelder.jpg');
      await take(page);
      await page.click('.glim-av [data-act="save"]');
      ev = await take(page);
      t.check('E Speichern meldet das geprüfte Aussehen und schließt', ev.length === 1 && ev[0][0] === 'save' && J(ev[0][1]) === J(lookR)
        && await page.evaluate((l) => glim.validLook(l), ev[0][1]) && !(await page.$('.glim-av')), J(ev));
      await page.evaluate(() => glim.mountAvatar({ look: { body: 'schmal', skin: 4, hair: 'dutt', hairColor: 3, eyes: 2, top: 'kleid', topColor: 6, bottomColor: 9 } }));
      a = await av();
      t.check('E übergebenes Aussehen wird übernommen', J(a.look) === J({ body: 'schmal', skin: 4, hair: 'dutt', hairColor: 3, eyes: 2, top: 'kleid', topColor: 6, bottomColor: 9 }), J(a.look));
      await page.click('.glim-av [data-field="hair"] [data-value="locken"]');
      await page.click('.glim-av [data-act="cancel"]');
      ev = await take(page);
      t.check('E Abbrechen meldet kein Aussehen', J(ev) === J([['cancel']]) && !(await page.$('.glim-av')), J(ev));
      await page.evaluate(() => glim.mountAvatar({ look: { body: 'riesig' } }));
      a = await av();
      await page.keyboard.press('Escape');
      await sleep(450);
      ev = await take(page);
      t.check('E ungültiges Aussehen → Vorgabe; Esc bricht ab (kein menu)', a.look.body === 'mittel' && J(ev) === J([['cancel']]), J(ev));
      // mit Ersatzvorschau
      await page.evaluate(() => glim.mountAvatar({ withFigure: true, slot: 1 }));
      await sleep(100);
      a = await av();
      let fc = await page.evaluate(() => ({ ...glim.figureCalls }));
      t.check('E mit figure: Vorschau über die Funktion (einmal eingehängt, Platz übergeben)', a.preview === 'figure' && fc.mounted === 1 && fc.slot === 1, J(fc));
      bad = await everyField();
      await page.click('.glim-av [data-act="random"]');
      a = await av();
      fc = await page.evaluate(() => ({ ...glim.figureCalls }));
      t.check('E jede Auswahl ruft figure.setLook mit dem neuen Aussehen (8 Gruppen + Zufall)',
        bad.length === 0 && fc.setLook.length === 9 && J(fc.setLook.at(-1)) === J(a.look), `${fc.setLook.length} Aufrufe ${bad.join(' · ')}`);
      await page.evaluate(() => { document.querySelector('.glim-av').scrollTop = 0; });
      await shot(page, 'figur-vorschau.jpg');
      await page.click('.glim-av [data-act="save"]');
      ev = await take(page);
      fc = await page.evaluate(() => ({ ...glim.figureCalls }));
      t.check('E Speichern mit figure: geprüftes Aussehen, Vorschau freigegeben', ev.length === 1 && ev[0][0] === 'save' && J(ev[0][1]) === J(a.look) && fc.disposed === 1, J({ ev, fc: fc.disposed }));
      await page.evaluate(() => { glim.mountAvatar({ withFigure: true }); glim.avatar.dispose(); glim.avatar.dispose(); });
      ev = await take(page);
      fc = await page.evaluate(() => ({ ...glim.figureCalls }));
      t.check('E dispose() (zweimal): keine Meldung, Vorschau einmal freigegeben', ev.length === 0 && fc.disposed === 1 && !(await page.$('.glim-av')), J(fc));

      // =================================================================================================================
      // F · Gestenrad mit Maus und Tastatur
      // =================================================================================================================
      await page.evaluate(() => glim.mountWheel());
      const kinds = await page.evaluate(() => glim.GESTURES.map((g) => g.id));
      t.check('F neun Gesten aus GESTURES', kinds.length === 9, J(kinds));
      await page.evaluate(() => glim.wheel.open());
      const wheel = await page.evaluate(() => {
        const el = document.querySelector('.glim-wheel');
        return { ui: el.hasAttribute('data-glim-ui'), view: el.dataset.view, btns: [...el.querySelectorAll('[data-act="gesture"]')].map((b) => `${b.dataset.kind}:${b.textContent}`) };
      });
      t.check('F Rad [data-glim-ui][data-view=gestures] zeigt alle Gesten mit Zeichen und Namen', wheel.ui && wheel.view === 'gestures' && wheel.btns.length === 9 && wheel.btns.every((x) => x.length > 8), J(wheel));
      await shot(page, 'gestenrad.jpg');
      const picks = { maus: [], ziffer: [], pfeil: [] };
      for (const k of kinds) {
        await page.evaluate(() => glim.wheel.open());
        await page.click(`.glim-wheel [data-act="gesture"][data-kind="${k}"]`);
        await page.evaluate((x) => document.querySelector(`.glim-wheel [data-kind="${x}"]`).click(), k);   // Rad ist zu: darf nichts melden
        await sleep(30);
        const e = await take(page);
        picks.maus.push(J(only(e, 'pick')) === J([['pick', k]]) && !(await page.evaluate(() => glim.wheel.isOpen())));
      }
      t.check('F Maus: jede Geste wählbar, onPick genau einmal, Rad schließt', picks.maus.every(Boolean), J(picks.maus));
      for (const [i, k] of kinds.entries()) {
        await page.evaluate(() => glim.wheel.open());
        await page.keyboard.press(`Digit${i + 1}`);
        await page.keyboard.press(`Digit${i + 1}`);
        const e = await take(page);
        picks.ziffer.push(J(e.filter((x) => x[0] !== 'action' || x[1] === 'slot')) === J([['pick', k], ['action', 'slot', i]]));
      }
      t.check('F Ziffern 1–9: jede Geste, onPick genau einmal (die zweite Ziffer gehört wieder der Leiste)', picks.ziffer.every(Boolean), J(picks.ziffer));
      for (const [i, k] of kinds.entries()) {
        await page.evaluate(() => glim.wheel.open());
        for (let n = 0; n < i; n++) await page.keyboard.press('ArrowRight');
        await page.keyboard.press('Enter');
        const e = await take(page);
        picks.pfeil.push(J(e) === J([['pick', k]]));
      }
      t.check('F Pfeiltasten und Eingabe: jede Geste, onPick genau einmal, nichts an die Figur', picks.pfeil.every(Boolean), J(picks.pfeil));
      await page.evaluate(() => glim.wheel.open());
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Space');
      ev = await take(page);
      t.check('F Pfeil links vom ersten Knopf: letzte Geste, Leertaste wählt', J(ev) === J([['pick', kinds.at(-1)]]), J(ev));
      const closes = [];
      for (const how of ['Escape', 'KeyG', 'mitte', 'daneben']) {
        await page.evaluate(() => glim.wheel.open());
        if (how === 'mitte') await page.click('.glim-wheel [data-act="close"]');
        else if (how === 'daneben') await page.mouse.click(20, 60);
        else await page.keyboard.press(how);
        await sleep(450);
        closes.push(J(await take(page)));
      }
      t.check('F Esc, G, Mitte und daneben schließen: onClose einmal, keine Wahl, kein menu', closes.every((x) => x === J([['wheelClose']])), J(closes));
      await page.evaluate(() => { glim.wheel.open(); glim.wheel.close(); });
      ev = await take(page);
      t.check('F close() schließt ohne Meldung', ev.length === 0, J(ev));

      // Aufräumen
      await page.evaluate(() => { glim.wheel.dispose(); glim.wheel.dispose(); glim.inv.dispose(); glim.inv.dispose(); glim.hud.dispose(); glim.detach(); });
      const after = await page.evaluate(() => glim.probe());
      const left = await page.evaluate(() => document.querySelectorAll('.glim-hud, .glim-inv, .glim-wheel, .glim-av, .glim-touch').length);
      t.check('A–F abgebaut: keine Elemente, keine Lauscher an window und document', left === 0 && J(after) === J(before), J({ left, before, after }));
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }

  // =====================================================================================================================
  // B · Touch in beiden Lagen des iPad Air, dazu F · Gestenrad über Touch
  // =====================================================================================================================
  for (const [W, H, lage] of [[1180, 820, 'quer'], [820, 1180, 'hoch']]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
    await ctx.addInitScript(MUTE);
    const page = await ctx.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch ${lage}: ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => logs.push(`Touch ${lage}: pageerror: ${e.message}`));
    const cdp = await ctx.newCDPSession(page);
    const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
    const P = `B ${W}×${H}: `;
    try {
      await open(page);
      await page.evaluate(() => glim.attach({ touch: true }));
      await page.evaluate(() => {
        glim.mountHud();
        glim.hud.setSlots([{ blockId: 'block.grass', count: 12 }, { blockId: 'block.stone', count: 5 }, { blockId: 'block.plank', count: 3 }, null, { blockId: 'block.lantern', count: 0 }, null, null, null, null], 2);
        glim.hud.setClock({ label: '08:15', day: 1, night: false });
        glim.hud.setMode({ suggest: true });
        glim.hud.setSave('local');
        glim.hud.setStatus('Kein Material mehr.');
        glim.hud.setTarget({ hit: [16, 0, 0], adjacent: [16, 1, 0], mode: 'place' });
        glim.input.setSuggest(true);
      });
      await sleep(250);
      const lay = await page.evaluate(() => {
        const r = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
        const q = (s) => document.querySelector(s);
        return {
          stage: r(glim.stage),
          btns: Object.fromEntries([...document.querySelectorAll('.glim-touch-btn')].map((b) => [b.dataset.act, r(b)])),
          hud: { bar: r(q('.glim-hud-bar')), cross: r(q('.glim-hud-cross')), aim: r(q('.glim-hud-aim')), info: r(q('.glim-hud-info')), status: r(q('.glim-hud-status')) },
          suggestOn: q('.glim-touch-btn[data-act="suggest"]').classList.contains('is-on') && q('.glim-touch-btn[data-act="suggest"]').getAttribute('aria-pressed') === 'true',
        };
      });
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      const acts = Object.keys(lay.btns);
      const want = ['break', 'place', 'jump', 'camera', 'accept', 'suggest', 'use', 'thread', 'inventory', 'gesture', 'menu'];   // use, thread seit 1K
      t.check(`${P}Flächen für Geste, Inventar, Vorschlag, Annehmen, Kamera neben Abbauen, Setzen, Springen, Menü`, want.every((x) => acts.includes(x)) && acts.length === want.length, J(acts));
      const small = acts.filter((x) => lay.btns[x].w < 44 || lay.btns[x].h < 44);
      t.check(`${P}alle Flächen ≥ 44 × 44 CSS-Pixel`, small.length === 0, J(Object.fromEntries(acts.map((x) => [x, `${Math.round(lay.btns[x].w)}×${Math.round(lay.btns[x].h)}`]))));
      const pairs = [];
      for (const [i, x] of acts.entries()) for (const y of acts.slice(i + 1)) if (hit(lay.btns[x], lay.btns[y])) pairs.push(`${x}/${y}`);
      t.check(`${P}Flächen überdecken sich nicht`, pairs.length === 0, J(pairs));
      const cover = [];
      for (const x of acts) for (const [k, rect] of Object.entries(lay.hud)) if (rect.w > 0 && hit(lay.btns[x], rect)) cover.push(`${x}/${k}`);
      t.check(`${P}keine Fläche über Leiste, Fadenkreuz, Zielanzeige, Hinweisen oder Meldung`, cover.length === 0, J(cover));
      const out = acts.filter((x) => { const b = lay.btns[x]; return b.l < lay.stage.l || b.r > lay.stage.r || b.t < lay.stage.t || b.b > lay.stage.b; });
      t.check(`${P}alle Flächen ganz im Bild`, out.length === 0, J(out));
      const reach = acts.filter((x) => x !== 'menu').map((x) => {
        const b = lay.btns[x];
        const cx = (b.l + b.r) / 2;
        const cy = (b.t + b.b) / 2;
        return [x, Math.round(Math.min(cx - lay.stage.l, lay.stage.r - cx)), Math.round(lay.stage.b - cy)];
      });
      t.check(`${P}Daumenflächen im unteren Drittel bis zur Hälfte, höchstens 320 px vom Rand`, reach.every(([, dx, dy]) => dx <= 320 && dy <= lay.stage.h * 0.5), J(reach));
      t.check(`${P}setSuggest(true) zeigt die Vorschlagsart an der Fläche`, lay.suggestOn);
      await shot(page, `touch-${lage}.jpg`);
      await take(page);

      const center = (x) => [Math.round((lay.btns[x].l + lay.btns[x].r) / 2), Math.round((lay.btns[x].t + lay.btns[x].b) / 2)];
      let id = 1;
      for (const act of ['gesture', 'inventory', 'suggest', 'accept', 'camera', 'break', 'place']) {
        const [x, y] = center(act);
        await touch('touchStart', [[x, y, id]]);
        await touch('touchEnd');
        id += 1;
        await sleep(120);
        const e = await take(page);
        t.check(`${P}Antippen ${act}: genau eine Aktion`, J(actions(e)) === J([act]) && moves(e).length === 0, J(e));
      }
      for (const act of ['gesture', 'inventory', 'suggest', 'accept']) {
        const [x, y] = center(act);
        await page.touchscreen.tap(x, y);
        await sleep(150);
        const e = await take(page);
        t.check(`${P}touchscreen.tap ${act}: genau eine Aktion`, J(actions(e)) === J([act]), J(e));
      }
      {
        const [x, y] = center('break');
        await touch('touchStart', [[x, y, id]]);
        await touch('touchMove', [[x + 4, y - 5, id]]);
        await touch('touchEnd');
        id += 1;
        await sleep(100);
        const e = await take(page);
        t.check(`${P}Antippen mit kleinem Zittern (< 14 px): ein break`, J(actions(e)) === J(['break']), J(e));
      }
      for (const act of ['break', 'place', 'accept']) {
        const [x, y] = center(act);
        await touch('touchStart', [[x, y, id]]);
        for (let i = 1; i <= 8; i++) await touch('touchMove', [[x - i * 10, y - i * 4, id]]);
        await touch('touchEnd');
        id += 1;
        await sleep(100);
        const e = await take(page);
        const sum = looks(e).reduce((s, l) => s + l[1].dyaw, 0);
        t.check(`${P}Blick ziehen, auf ${act} angesetzt: dreht (dyaw > 0), baut nicht`, actions(e).length === 0 && sum > 0.3, `${actions(e)} dyaw=${sum.toFixed(3)}`);
      }
      {
        const lx = Math.round(lay.stage.l + lay.stage.w * 0.72);
        const ly = Math.round(lay.stage.t + lay.stage.h * 0.3);
        await touch('touchStart', [[lx, ly, id]]);
        for (let i = 1; i <= 10; i++) await touch('touchMove', [[lx + i * 9, ly + (i % 2 ? 3 : -3), id]]);
        await touch('touchEnd');
        id += 1;
        await sleep(100);
        const e = await take(page);
        t.check(`${P}Blickdrehen rechts im Bild: nur Blick, keine Aktion`, actions(e).length === 0 && looks(e).length >= 10 && moves(e).length === 0, `${looks(e).length} Blickmeldungen, ${J(actions(e))}`);
      }
      {
        const sx = Math.round(lay.stage.l + lay.stage.w * 0.22);
        const sy = Math.round(lay.stage.t + lay.stage.h * 0.62);
        const lx = Math.round(lay.stage.l + lay.stage.w * 0.66);
        const ly = Math.round(lay.stage.t + lay.stage.h * 0.32);
        const a = id;
        const b = id + 1;
        id += 2;
        await touch('touchStart', [[sx, sy, a]]);
        await touch('touchStart', [[sx, sy, a], [lx, ly, b]]);
        for (let i = 1; i <= 8; i++) await touch('touchMove', [[sx, sy - i * 9, a], [lx - i * 8, ly, b]]);
        let e = await take(page);
        const m = moves(e).at(-1);
        const sum = looks(e).reduce((s, l) => s + l[1].dyaw, 0);
        t.check(`${P}zwei Finger gleichzeitig: links vorwärts, rechts dreht, keine Aktion`, m && m.forward > 0.9 && sum > 0.3 && actions(e).length === 0, J({ m, sum }));
        await touch('touchEnd');
        await sleep(80);
        e = await take(page);
        t.check(`${P}beide losgelassen: einmal Stillstand`, J(moves(e)) === J([{ right: 0, forward: 0, jump: false }]) && actions(e).length === 0, J(e));
      }
      // Gestenrad über Touch (in der Querlage)
      if (lage === 'quer') {
        await page.evaluate(() => glim.mountWheel());
        const kinds = await page.evaluate(() => glim.GESTURES.map((g) => g.id));
        const okTap = [];
        for (const k of kinds) {
          await page.evaluate(() => glim.wheel.open());
          const bx = await (await page.$(`.glim-wheel [data-act="gesture"][data-kind="${k}"]`)).boundingBox();
          await page.touchscreen.tap(bx.x + bx.width / 2, bx.y + bx.height / 2);
          await sleep(120);
          const e = await take(page);
          okTap.push(J(e) === J([['pick', k]]) && bx.width >= 44);
        }
        t.check(`${P}Gestenrad über Touch: jede Geste, onPick genau einmal, keine Bauaktion`, okTap.every(Boolean), J(okTap));
        await page.evaluate(() => glim.wheel.dispose());
      }
      // Editor mit Touch: keine neuen Flächen
      await page.evaluate(() => { glim.detach(); glim.attach({ touch: true, editor: true }); });
      const edActs = await page.evaluate(() => [...document.querySelectorAll('.glim-touch-btn')].map((b) => b.dataset.act));
      t.check(`${P}Editor: keine Flächen für Geste, Inventar, Vorschlag, Annehmen`, !edActs.some((x) => ['gesture', 'inventory', 'suggest', 'accept'].includes(x)) && edActs.includes('undo'), J(edActs));
      await page.evaluate(() => { glim.detach(); glim.attach({ touch: true, off: ['suggest', 'accept'] }); });
      const offActs = await page.evaluate(() => [...document.querySelectorAll('.glim-touch-btn')].map((b) => b.dataset.act));
      t.check(`${P}optionen.off blendet die Flächen aus`, !offActs.includes('suggest') && !offActs.includes('accept') && offActs.includes('gesture'), J(offActs));
      await page.evaluate(() => { glim.detach(); glim.hud.dispose(); });
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  // =====================================================================================================================
  // G · Foto in fableOS: ablegen unter Bilder/Glimmertal/, in der Fotos-App öffnen
  // =====================================================================================================================
  {
    const c = await openContext(browser, { tag: 'fableOS: ', width: 1280, height: 800 });
    const { page } = c;
    try {
      await desktop(page);
      const loaded = await storeInstall(page, 'photos', 'Kreativ');
      t.note(`G Fotos-App aus dem Store ${loaded ? 'geladen' : 'war schon da'}`);
      await closeApp(page, 'photos');
      const res = await page.evaluate(async (base) => {
        const { savePhoto, PHOTO_DIR } = await import(`${base}/assets/js/os/store/apps/glimmer/ui/photo.js`);
        const { vfs, HOME } = await import(new URL('assets/js/os/vfs.js', document.baseURI).href);
        const cv = document.createElement('canvas');
        cv.width = 480;
        cv.height = 300;
        const g = cv.getContext('2d');
        const sky = g.createLinearGradient(0, 0, 0, 300);
        sky.addColorStop(0, '#8fc8ff');
        sky.addColorStop(0.6, '#e8f4ff');
        sky.addColorStop(0.61, '#7fbf5f');
        sky.addColorStop(1, '#4f8f3f');
        g.fillStyle = sky;
        g.fillRect(0, 0, 480, 300);
        g.fillStyle = '#ffd36b';
        g.beginPath(); g.arc(380, 70, 34, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ba8c56'; g.fillRect(120, 150, 60, 60); g.fillStyle = '#84888e'; g.fillRect(180, 150, 60, 60);
        g.fillStyle = '#1b2a36'; g.font = '600 26px system-ui'; g.fillText('Glimmertal · Probefoto', 24, 270);
        const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
        const now = new Date(2026, 11, 2, 14, 5, 33);
        const a = await savePhoto(blob, { now });
        const b = await savePhoto(blob, { now });
        const [x, y] = await Promise.all([savePhoto(blob, { now: now.getTime() + 1000 }), savePhoto(blob, { now: now.getTime() + 1000 })]);
        let rejected = '';
        try { await savePhoto(null); } catch (err) { rejected = err.message; }
        const files = vfs.list(PHOTO_DIR).map((s) => `${s.name}|${s.mime}`);
        return {
          dir: PHOTO_DIR, home: HOME, a, b, x, y, files, rejected,
          data: vfs.read(a.path).slice(0, 22), same: vfs.read(a.path) === vfs.read(b.path), size: blob.size,
        };
      }, BASE);
      t.check('G savePhoto legt die Aufnahme unter ~/Bilder/Glimmertal/ ab, Name mit Datum und Uhrzeit',
        res.dir === `${res.home}/Bilder/Glimmertal` && res.a.path === `${res.dir}/Glimmertal 2026-12-02 14.05.33.png` && res.a.name === 'Glimmertal 2026-12-02 14.05.33.png', J(res.a));
      t.check('G zwei Aufnahmen in derselben Sekunde überschreiben einander nicht', res.b.name === 'Glimmertal 2026-12-02 14.05.33 2.png' && res.same, J(res.b));
      t.check('G auch gleichzeitig gestartet: zwei Dateien', res.x.path !== res.y.path && res.files.length === 4, J(res.files));
      t.check('G als PNG-Data-URL mit Bildtyp gespeichert', res.data === 'data:image/png;base64,' && res.files.every((f) => f.endsWith('|image/png')), res.data);
      t.check('G ohne Bild: verständliche Ablehnung', res.rejected === 'Keine Aufnahme zum Sichern.', res.rejected);
      await page.evaluate(async (p) => {
        const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href);
        sys.openPath(p);
      }, res.a.path);
      await page.waitForSelector('.win[data-app="photos"] .photos-viewer:not([hidden]) .photos-stage img.is-on', { timeout: 10000 }).catch(() => {});
      await sleep(600);
      const shown = await page.evaluate(async (p) => {
        const { vfs } = await import(new URL('assets/js/os/vfs.js', document.baseURI).href);
        const img = document.querySelector('.win[data-app="photos"] .photos-viewer:not([hidden]) .photos-stage img.is-on');
        return { open: !!document.querySelector('.win[data-app="photos"]'), src: img ? img.src === vfs.read(p) : false, w: img?.naturalWidth || 0, h: img?.naturalHeight || 0 };
      }, res.a.path);
      t.check('G sys.openPath öffnet die Aufnahme in der Fotos-App und zeigt sie (480 × 300)', shown.open && shown.src && shown.w === 480 && shown.h === 300, J(shown));
      await shot(page, 'foto-in-fotos.jpg');
      const album = await page.evaluate(() => {
        const win = document.querySelector('.win[data-app="photos"]');
        return [...win.querySelectorAll('button')].some((b) => /Glimmertal/.test(b.textContent));
      });
      t.check('G Fotos zeigt den Ordner Glimmertal als Album', album);
    } finally {
      logs.push(...c.logs);
      await c.close();
    }
  }
} finally {
  await closeAll(browser);
}

t.note(`Bildschirmfotos: ${shots.join(', ')}`);
const failed = t.done(logs);
const head = `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/1u.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version} · ${new Date().toISOString()}\n\n`;
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${head}${t.lines.join('\n')}\n`);
console.log(`Bericht: ${path.relative(process.cwd(), run.dir)}`);
process.exit(failed ? 1 : 0);
