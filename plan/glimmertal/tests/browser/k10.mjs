// k10.mjs — Glimmertal, Korrekturen B17, B9, B12, B4, B10 und B7 in einer echten Partie zu zweit (Computer und Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8110 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k10.mjs [b17] [b9] [b12] [b4] [b10] [b7]
//
// Ohne Angabe laufen alle Teile. Hinweise und Figuren-Editor sehen nur Kontexte mit hints: true (lib.mjs). Den Blick am Computer stellt debug.look, das
// Abbauen dort debug.act, weil der Zeigerfang im Browser ohne Fenster nicht verlässlich ist. Alles andere geht über Tasten, Klicks und Berührungen.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, answerFigure, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, ses, stateIs, until, way } from './1i-licht-mess.mjs';
import { playedWorld, sceneWorld } from '../szenen/welt.mjs';
import * as H from './szene-hilfen.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
const { SCENES, allScenes } = await import(mod('glimmer/scene/list.js'));
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
let TEACH, TEACH_END;                    // aus der Seite gelesen, ui/controls.js braucht einen Browser
await assertServer();
const want = process.argv.slice(2);
const on = (name) => !want.length || want.includes(name);
const run = runDir('k10');
const t = tally();
const logs = [];
const J = JSON.stringify;
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 80 });
const key = (p, code) => p.page.keyboard.press(code).then(() => sleep(300));
const face = (p, act) => p.page.locator(`${WIN} .glim-touch-btn[data-act="${act}"]`).tap();
const q = (p, sel, fn = (e) => !!e) => p.page.evaluate(([w, s, f]) => { const e = document.querySelector(`${w} ${s}`); return new Function('e', `return (${f})(e)`)(e); }, [WIN, sel, fn.toString()]);
const shown = (p, sel) => p.page.locator(`${WIN} ${sel}`).first().isVisible();
const clickOn = (p, sel) => p.page.locator(`${WIN} ${sel}`).first().click({ timeout: 6000 });
/** Der sichtbare Text einer Fläche */
const textOf = (p, sel) => q(p, sel, (e) => e?.innerText ?? '');

/** Zwei Geräte im Startmenü. Ein Gerät = { width, height, hasTouch }. */
async function menus({ a = {}, b = {}, hints = false, scenes = false } = {}) {
  const A = await openContext(browser, { width: 1280, height: 800, tag: 'A: ', hints, scenes, hasTouch: !!a.hasTouch });
  const B = await openContext(browser, { width: 1180, height: 820, hasTouch: true, tag: 'B: ', hints, scenes });
  await Promise.all([devApp(A.page), devApp(B.page)]);
  for (const p of [A, B]) { p.page.setDefaultTimeout(15000); await stateIs(p, 'menu'); await p.page.evaluate((w) => document.querySelector(`${w} button.wc.max`).click(), WIN); await sleep(400); }
  // Geöffnet wird in Computergröße, das volle Fenster folgt dann der Bildgröße (wie szene-hilfen.mjs)
  for (const [p, size] of [[A, a], [B, b]]) if (size.width) { await p.page.setViewportSize({ width: size.width, height: size.height }); await sleep(400); }
  return [A, B];
}
/** Eine Welt aus einer Datei fragt beim ersten Öffnen nach der Figur (S6): A spielt die auf dem Platz `slot`. asked(): läuft, solange die Frage dasteht. */
async function together(A, B, world = null, { slot = 1, asked = null } = {}) {
  if (typeof world === 'string') await A.page.locator(`${WIN} .glim-world[data-world="${world}"] [data-act="open-world"]`).click({ timeout: 30000 });
  else if (world) {
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'probe.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).click({ timeout: 30000 });
    if (asked) { await A.page.locator(`${WIN} .glim-panel [data-act="figure-1"]`).waitFor(); await asked(); }
    if (!await answerFigure(A.page, slot)) throw new Error('Frage nach der Figur fehlt');
  } else await newWorld(A, 'Lernprobe');
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
}
async function reload(A, B, worldId) {
  await Promise.all([A, B].map(async (p) => { await p.page.reload(); await devApp(p.page); await stateIs(p, 'menu'); }));
  await together(A, B, worldId);
}
async function part(name, opt, fn) {
  if (!on(name)) return;
  let pair = [];
  try { pair = await menus(opt); if (opt.world !== null) await together(...pair, opt.world); await fn(...pair); } catch (err) {
    t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack);
    for (const [i, p] of pair.entries()) await shot(p, `abbruch-${name}-${'ab'[i]}`).catch(() => {});
  }
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

// ---------- B4 ----------
const teach = (p) => q(p, '[data-glim-teach]', (e) => (e && !e.hidden && e.getClientRects().length ? { id: e.dataset.id, done: e.dataset.done, text: e.querySelector('p').textContent } : null));
const plainText = (s) => s.replaceAll('**', '');
async function hintIs(p, id, timeout = 6000) {
  const end = Date.now() + timeout;
  for (;;) { const now = await teach(p); if (now?.id === id || Date.now() > end) return now; await sleep(40); }
}
const later = (p) => q(p, '.glim-av [data-act="cancel"]', (e) => { e?.click(); return !!e; });
const walked = async (p) => { const now = await teach(p); return !now || now.id !== 'laufen' || now.done === 'true'; };
/** Führt die sechs Handlungen aus, wie der Kasten sie nennt, und schaut dabei nach Reihe, Text und Fläche. */
async function lesson(p, touch, name) {
  const lap = [];
  const [w, hgt] = [p.page.viewportSize().width, p.page.viewportSize().height];
  const does = {
    async laufen() {
      if (touch) {
        const box = await p.page.locator(`${WIN} .glim-play`).boundingBox();
        await p.page.evaluate(([w]) => { window.__pt = (type, id, x, y) => { const el = document.querySelector(`${w} .glim-touch`); el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true })); }; }, [WIN]);
        const pt = (...a) => p.page.evaluate((x) => window.__pt(...x), a);
        const [x, y] = [box.x + 120, box.y + box.height * 0.6];
        await pt('pointerdown', 7, x, y); await pt('pointermove', 7, x, y - 60);
        // Startplatz am Haus: Wischen dreht den Blick, bis der Weg frei ist
        const x2 = box.x + box.width * 0.62;
        for (let i = 0; i < 12 && !(await walked(p)); i++) {
          await sleep(900);
          await pt('pointerdown', 8, x2, y); for (let k = 1; k <= 12; k++) await pt('pointermove', 8, x2 - k * 12, y); await pt('pointerup', 8, x2 - 144, y);
        }
        await pt('pointerup', 7, x, y - 60);
      } else {
        for (let i = 0; i < 12 && !(await walked(p)); i++) {
          await p.page.keyboard.down('KeyW'); await sleep(900); await p.page.keyboard.up('KeyW');
          await dbg(p, (d) => d.look(d.me().yaw + 0.8, 0));
        }
      }
    },
    async springen() {
      if (!touch) { await p.page.keyboard.down('Space'); await sleep(150); await p.page.keyboard.up('Space'); return; }
      await face(p, 'jump');
    },
    async bauen() {
      await dbg(p, (d) => d.look(d.me().yaw, -1.2)); await sleep(400);
      if (touch) await face(p, 'break'); else await dbg(p, (d) => d.act('break'));
    },
    async benutzen() {
      // Wiese lässt sich hacken. Liegt keine in Reichweite, geht die Figur ein Stück weiter
      for (let i = 0; i < 8; i++) {
        for (const pitch of [-1.2, -0.9, -0.6]) for (const turn of [0, 1.5, 3, 4.5]) {
          await dbg(p, (d, [a, b]) => d.look(b, a), [pitch, turn]); await sleep(150);
          if (!await dbg(p, (d) => !!d.use() && !d.use().none)) continue;
          if (touch) await face(p, 'use'); else await key(p, 'KeyQ');
          await sleep(400); await dbg(p, (d) => d.closeViews());
          return;
        }
        await dbg(p, (d, y) => { d.look(y, 0); d.move(0, 1); }, i * 0.8); await sleep(900); await dbg(p, (d) => d.move(0, 0));
      }
      throw new Error('kein Ziel für „Benutzen“');
    },
    async inventar() { if (touch) await face(p, 'inventory'); else await key(p, 'KeyE'); await sleep(400); t.check(`B4 · ${name}: das offene Inventar verdeckt den Kasten`, await teach(p) === null); await clickOn(p, '.glim-inv [data-act="done"]'); },
    async tagebuch() { if (touch) await clickOn(p, '.glim-hud-journal'); else await key(p, 'KeyJ'); await sleep(400); await p.page.locator(`${WIN} [data-view="journal"] button[aria-label*="chlie"]`).first().click(); },
  };
  for (const step of TEACH) {
    const now = await hintIs(p, step.id);
    lap.push(now?.id);
    t.check(`B4 · ${name}: Hinweis „${step.id}“ steht da, im Wortlaut`, now?.id === step.id && now.text === plainText(step[touch ? 'touch' : 'key']), J(now));
    if (step.id === 'bauen') t.check(`B4 · ${name}: der Kasten verdeckt weder Uhr noch Kompass, Datum, Schritt oder Fläche`, await q(p, '.glim-hud-teach', (el) => {
      const a = el.getBoundingClientRect();
      return [...el.closest('.glim-play').querySelectorAll('.glim-hud-pill, .glim-hud-step, .glim-touch button')].every((x) => { const b = x.getBoundingClientRect(); return !b.width || b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top; });
    }));
    if (step.id === 'laufen' || step.id === 'bauen') await shot(p, `b4-${name}-${step.id}`);
    await does[step.id]();
    const ok = await hintIs(p, step.id, 200);
    if (ok?.done !== 'true' && ok?.id === step.id) await sleep(300);
  }
  const end = await hintIs(p, 'schluss');
  t.check(`B4 · ${name}: am Ende nennt der Schluss die Seite „Steuerung“`, end?.text === plainText(TEACH_END[touch ? 'touch' : 'key']), J(end));
  t.note(`${name}: ${lap.join(' → ')} (${w} × ${hgt})`);
}
await part('b4', { hints: true }, async (A, B) => {
  ({ TEACH, TEACH_END } = await A.page.evaluate(() => import('/assets/js/os/store/apps/glimmer/ui/controls.js').then((m) => ({ TEACH: m.TEACH, TEACH_END: m.TEACH_END }))));
  for (const p of [A, B]) await until(p, (d) => d.views().avatar, null, 6000).then(() => later(p));
  await lesson(A, false, 'Computer');
  await lesson(B, true, 'Tablet');
  await sleep(9000);
  t.check('B4 · nach acht Sekunden ist der Kasten weg', await teach(A) === null && await teach(B) === null);
  const worldId = await dbg(A, (d) => d.sim.readState().worldId);
  await reload(A, B, worldId);
  await sleep(3000);
  t.check('B4 · nach dem Neuladen kommen die Hinweise nicht wieder', await teach(A) === null && await teach(B) === null, J(await dbg(A, (d) => d.teach())));
  // Bauvorschlag der anderen
  await dbg(B, (d) => { d.look(d.me().yaw, -0.9); d.suggest(true); }); await sleep(400);
  await dbg(B, (d) => { const b = d.bar().findIndex((x) => x?.startsWith('block.')); d.slot(Math.max(0, b)); d.act('place'); });
  const ghost = await hintIs(A, 'ghost');
  t.check('B4 · der erste Bauvorschlag der anderen erklärt sich', /schlägt dir etwas zum Bauen vor\. R nimmt es an\.$/.test(ghost?.text ?? ''), J(ghost));
  await clickOn(A, '[data-act="teach-off"]');
  t.check('B4 · „Hinweise aus“ gilt sofort und für dieses Gerät', await teach(A) === null && (await A.page.evaluate(() => JSON.parse(localStorage.getItem('glimmer.hilfe')).off)) === true);

  // Seite „Steuerung“: Spielmenü, Esc, Fokus, später
  await key(A, 'Escape');
  await clickOn(A, '.glim-over [data-act="controls"]');
  const page = await textOf(A, '[data-view="controls"]');
  t.check('B4 · die Seite „Steuerung“ steht im Spielmenü und zeigt am Computer Tasten', /W A S D oder Pfeiltasten/.test(page) && !/links ziehen/.test(page));
  t.check('B4 · der Glimmerfaden trägt vor dem Prolog den Zusatz „später“', /aufhelfen\s*später/.test(page), page.match(/Glimmerfaden[^\n]*\n?[^\n]*/)?.[0]);
  await shot(A, 'b4-seite-computer');
  const pos = J(await dbg(A, (d) => d.me().pos));
  await A.page.keyboard.down('KeyW'); await sleep(500); await A.page.keyboard.up('KeyW');
  t.check('B4 · hinter der Seite bewegt sich nichts', J(await dbg(A, (d) => d.me().pos)) === pos);
  await key(A, 'Escape');
  t.check('B4 · Esc schließt sie, der Fokus liegt auf der Spielfläche', !(await shown(A, '[data-view="controls"]')) && await q(A, '.glim-play', (e) => e.contains(document.activeElement)));
  await face(B, 'menu');
  await clickOn(B, '.glim-over [data-act="controls"]');
  const touchPage = await textOf(B, '[data-view="controls"]');
  t.check('B4 · am Tablet zeigt sie die Flächen', /links ziehen/.test(touchPage) && !/Leertaste/.test(touchPage));
  await shot(B, 'b4-seite-tablet');
  await clickOn(B, '[data-view="controls"] [data-act="done"]');
});
await part('b4', { world: null, a: { width: 390, height: 844, hasTouch: true }, b: { width: 844, height: 390 } }, async (A, B) => {
  for (const [p, name] of [[A, 'hoch'], [B, 'quer']]) {
    if (name === 'quer') await clickOn(p, '.glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
    await clickOn(p, '.glim-start [data-act="controls"]');
    t.check(`B4 · Handy ${name}: „Steuerung“ steht im Startmenü`, await shown(p, '[data-view="controls"]'));
    await shot(p, `b4-seite-${name}`);
    await clickOn(p, '[data-view="controls"] [data-act="done"]');
    t.check(`B4 · Handy ${name}: danach steht das Startmenü wieder da, der Fokus auf dem Knopf`, await q(p, '.glim-start', (e) => document.activeElement?.dataset.act === 'controls' && e.contains(document.activeElement)));
  }
  // Ein Tablet mit Tastatur und Maus: Der Browser meldet hier keinen feinen Zeiger, deshalb gibt ihn die Prüfung vor
  await A.page.evaluate(() => { const real = window.matchMedia.bind(window); window.matchMedia = (x) => (/any-pointer/.test(x) ? { matches: true } : real(x)); });
  await clickOn(A, '.glim-start [data-act="controls"]');
  const touchFirst = /links ziehen/.test(await textOf(A, '[data-view="controls"]'));
  await clickOn(A, '[data-view="controls"] [data-id="key"]');
  t.check('B4 · kann das Gerät beides, schaltet ein Knopf auf „Tastatur“ um', touchFirst && /Leertaste/.test(await textOf(A, '[data-view="controls"]')));
  await shot(A, 'b4-seite-umschalter');
});
await part('b4', { world: playedWorld('altwald', 'bruecke') }, async (A, B) => {
  await sleep(1500);
  const chip = (p) => q(p, '[data-glim-step]', (e) => e && { control: e.dataset.control, text: e.querySelector('.glim-hud-step-ctl')?.innerText.replace(/\s+/g, ' ').trim(), step: e.dataset.step });
  const a = await chip(A), b = await chip(B);
  t.check('B4 · Altwald, Schritt 3: am Computer steht „T Faden“ neben dem Schritt', a?.control === 'thread' && a.text === 'T Faden', J(a));
  t.check('B4 · am Tablet steht dort die Fläche „Faden“', b?.control === 'thread' && b.text === 'Faden', J(b));
  await shot(A, 'b4-altwald');
  await key(A, 'KeyJ'); await clickOn(A, '[data-key="tab-chapter"]');
  await A.page.locator(`${WIN} [data-view="journal"] [data-ability="thread"]`).scrollIntoViewIfNeeded().catch(() => {});
  t.check('B4 · Gaben am Computer: „Freigeschaltet · Taste T“', (await textOf(A, '[data-ability="thread"] b')).toLowerCase() === 'freigeschaltet · taste t', await textOf(A, '[data-ability="thread"] b'));
  await clickOn(B, '.glim-hud-journal'); await clickOn(B, '[data-key="tab-chapter"]'); await sleep(300);
  t.check('B4 · Gaben am Tablet: „Freigeschaltet · Fläche „Faden““', (await textOf(B, '[data-ability="thread"] b')).toLowerCase() === 'freigeschaltet · fläche „faden“', await textOf(B, '[data-ability="thread"] b'));
});

// ---------- B17 ----------
await part('b17', { world: playedWorld('altwald', 'bruecke') }, async (A, B) => {
  const bad = [];
  const scan = async (name) => {
    const text = await q(B, '.glim', (e) => [...e.querySelectorAll('*')].flatMap((n) => {
      const style = getComputedStyle(n);
      if (!n.getClientRects().length || style.visibility === 'hidden') return [];
      return [...n.childNodes].filter((c) => c.nodeType === 3 && c.data.trim()).map((c) => c.data.trim());
    }));
    for (const s of text) if (/\bEsc\b|\([A-Z]\)|\bTaste|[Ll]inksklick|[Rr]echtsklick/.test(s)) bad.push(`${name}: ${s}`);
    t.note(`${name}: ${text.length} Texte`);
  };
  await scan('Spielbild');
  for (const [name, open, close] of [
    ['Inventar', () => face(B, 'inventory'), '.glim-inv [data-act="done"]'],
    ['Gestenrad', () => face(B, 'gesture'), '[data-view="gestures"] [data-act="close"]'],
    ['Herstellen', async () => { await face(B, 'inventory'); await clickOn(B, '.glim-inv [data-act="craft"]'); }, '[data-view="craft"] [data-act="done"]'],
    ['Spielmenü', () => face(B, 'menu'), '.glim-over [data-act="resume"]'],
    ['Figur gestalten', async () => { await face(B, 'menu'); await clickOn(B, '.glim-over [data-act="avatar"]'); }, '.glim-av [data-act="cancel"]'],
    ['Steuerung', async () => { await face(B, 'menu'); await clickOn(B, '.glim-over [data-act="controls"]'); }, '[data-view="controls"] [data-act="done"]'],
    ['Tagebuch', () => clickOn(B, '.glim-hud-journal'), null],
  ]) { await open(); await sleep(400); await scan(name); if (close) { await clickOn(B, close); await sleep(200); } }
  t.check('B17 · mit Touch nennt kein sichtbarer Text eine Taste', bad.length === 0, bad.join(' | '));
});

// ---------- B9 ----------
// Nach dem Hofweg: Am Landeplatz gäbe es überall ein Ziel, dort stimmt „Benutzen“ dem ersten Schritt zu (Korrekturen G1)
const kitchen = playedWorld('prolog', 'glimmerfaden', { day: 1, hour: 10 });
kitchen.lastActions = {};
for (const id of Object.keys(kitchen.actors)) { const inv = kitchen.records.inventory[id]; inv.items = { ...inv.items, 'item.crop.wheat': 4, 'block.dirt': 9 }; }
await part('b9', { world: kitchen }, async (A, B) => {
  const board = '[data-view="craft"][data-open="true"]';
  const open = (p) => p.page.locator(`${WIN} ${board}`).count().then((n) => n > 0);
  let tries = 0;
  for (const [pitch, yaw] of [[1.3, 0], [0.2, 0], [0.2, 1.6], [-0.3, 3.1], [-1, 0], [-0.8, 1.6]]) {
    await dbg(A, (d, [a, b]) => d.look(b, a), [pitch, yaw]); await sleep(150);
    if (await dbg(A, (d) => { const u = d.use(); return !u || !!u.none; })) { tries++; await key(A, 'KeyQ'); if (await open(A)) break; }
  }
  t.check('B9 · Q ohne Ziel öffnet nichts', tries > 0 && !(await open(A)), `${tries} Blicke ohne Ziel`);
  await key(A, 'KeyC');
  t.check('B9 · C öffnet „Von Hand herstellen“', await open(A));
  const make = async (p, recipe, item) => {
    const before = await dbg(p, (d, id) => d.items()[id] ?? 0, item);
    await clickOn(p, `${board} [data-recipe="${recipe}"]`); await clickOn(p, `${board} [data-act="make"]`);
    return until(p, (d, [id, n]) => (d.items()[id] ?? 0) > n, [item, before], 5000);
  };
  t.check('B9 · Futter lässt sich herstellen', await make(A, 'recipe.feed.wheat', 'item.feed'));
  t.check('B9 · Dünger lässt sich herstellen', await make(A, 'recipe.fertilizer', 'item.fertilizer'));
  await key(A, 'KeyC');
  t.check('B9 · ein zweites C schließt die Tafel', !(await open(A)));
  await face(B, 'inventory'); await clickOn(B, '.glim-inv [data-act="craft"]');
  t.check('B9 · am Tablet öffnet sie der Knopf im Inventar', await until(B, (d) => d.panel()?.kind === 'craft'));
  await shot(B, 'b9-tablet');
});

// ---------- B12 ----------
await part('b12', {}, async (A, B) => {
  const photos = (p) => p.page.evaluate(async () => { const { vfs, HOME } = await import('/assets/js/os/vfs.js'); return (vfs.list(`${HOME}/Bilder/Glimmertal`) ?? []).map((f) => ({ name: f.name, data: vfs.read(`${HOME}/Bilder/Glimmertal/${f.name}`) })); });
  await face(B, 'menu');
  await shot(B, 'b12-menue-tablet');
  await clickOn(B, '.glim-over [data-act="photo"]');
  await sleep(1500);
  const list = await photos(B);
  t.check('B12 · Tablet: Menü, „Foto aufnehmen“ legt ein Bild unter ~/Bilder/Glimmertal/ ab', list.length === 1 && /^data:image\/png/.test(list[0].data), list.map((f) => f.name).join());
  if (list[0]) fs.writeFileSync(path.join(run.dir, 'b12-foto.png'), Buffer.from(list[0].data.split(',')[1], 'base64'));
  t.check('B12 · die Meldung nennt den Ort', /App Fotos unter „Glimmertal“/.test(await textOf(B, '.glim-hud-status')), await textOf(B, '.glim-hud-status'));
  await key(A, 'KeyP'); await sleep(1200);
  t.check('B12 · P arbeitet wie bisher', (await photos(A)).length === 1);
});

// ---------- B10 ----------
const editor = (p, ms = 7000) => until(p, (d) => d.views().avatar, null, ms);
await part('b10', { hints: true }, async (A, B) => {
  t.check('B10 · neue Welt: beide sehen den Figuren-Editor', await editor(A) && await editor(B));
  await sleep(300);
  t.check('B10 · mit eigenem Text, „Später“ und dem Fokus im Namensfeld', /So sieht dich die andere\. Du kannst das später im Menü unter „Figur gestalten“ ändern\./.test(await textOf(A, '.glim-av'))
    && await textOf(A, '.glim-av [data-act="cancel"]') === 'Später' && await q(A, '.glim-av [data-field="name"]', (e) => document.activeElement === e));
  t.check('B10 · die Hinweise warten so lange', await teach(A) === null);
  await shot(A, 'b10-computer'); await shot(B, 'b10-tablet');
  await clickOn(A, '.glim-av [data-act="cancel"]');
  await B.page.locator(`${WIN} .glim-av [data-field="name"]`).fill('Mira');
  await clickOn(B, '.glim-av [data-act="save"]');
  t.check('B10 · danach beginnen die Hinweise', (await hintIs(A, 'laufen'))?.id === 'laufen' && (await hintIs(B, 'laufen'))?.id === 'laufen');
  t.check('B10 · der Name kommt bei der anderen an', await until(A, (d) => d.records().look[d.otherId]?.name === 'Mira'));
  const worldId = await dbg(A, (d) => d.sim.readState().worldId);
  await reload(A, B, worldId);
  t.check('B10 · nach „Später“ oder „Speichern“ und dem Neuladen kommt er nicht wieder', !(await editor(A, 5000)) && !(await editor(B, 500)));
});
await part('b10', { hints: true, world: playedWorld('prolog', 'bruchlandung') }, async (A, B) => {
  t.check('B10 · eine Welt mit gewähltem Namen öffnet ihn nie', !(await editor(A, 5000)) && !(await editor(B, 500)));
});
// Welt aus einer Datei, noch ohne eigenes Aussehen: erst „Welche Figur spielst du …“ (S6), dann in der Partie der Editor für genau diese Figur
await part('b10', { hints: true, world: null }, async (A, B) => {
  const world = playedWorld('prolog', 'bruchlandung', { names: {} });
  await together(A, B, world, { slot: 2, asked: async () => {
    const figure = (e) => e.contains(document.activeElement) && document.activeElement !== document.body;
    await A.page.locator(`${WIN} .glim-panel [data-act="figure-2"]`).focus();
    await ses(A, (x) => x.showControls());
    const inHelp = await q(A, '[data-view="controls"]', figure);
    await key(A, 'Escape');
    t.check('B10 · „Steuerung“ über der Figurenfrage: Esc schließt nur die Seite, der Fokus kehrt zur Frage zurück',
      inHelp && !(await q(A, '[data-view="controls"]')) && await q(A, '.glim-panel [data-act="figure-2"]', (e) => document.activeElement === e));
  } });
  t.check('B10 · Welt aus einer Datei: Nach der Figurenfrage sehen beide den Editor', await editor(A) && await editor(B));
  await sleep(300);
  t.check('B10 · der Fokus liegt im Namensfeld, von der Frage ist nichts mehr da', await q(A, '.glim-av [data-field="name"]', (e) => document.activeElement === e) && !(await q(A, '.glim-panel')));
  await A.page.locator(`${WIN} .glim-av [data-field="name"]`).fill('Ada');
  await clickOn(A, '.glim-av [data-act="save"]');
  await clickOn(B, '.glim-av [data-act="cancel"]');
  const own = await until(A, (d) => d.records().look[d.actorId]?.name === 'Ada' && { id: d.actorId, slot: d.sim.readState().actors[d.actorId].slot });
  t.check('B10 · er gestaltet die gewählte Figur, die andere bleibt ohne Namen', own?.slot === 2 && await dbg(A, (d) => !d.records().look[d.otherId]?.name), J(own));
  await Promise.all([A, B].map(async (p) => { await p.page.reload(); await devApp(p.page); await stateIs(p, 'menu'); }));
  await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).click({ timeout: 30000 });
  t.check('B10 · beim zweiten Öffnen fragt niemand mehr nach der Figur', !(await answerFigure(A.page)));
  await B.page.click(way('join'));
  if (!(await connect(A, B)).ok) throw new Error('keine gemeinsame Partie');
  await loaded(A); await loaded(B);
  t.check('B10 · auch der Editor kommt nicht wieder, A spielt weiter dieselbe Figur', !(await editor(A, 5000)) && !(await editor(B, 500)) && await dbg(A, (d) => d.actorId) === own?.id);
});
await part('b10', { hints: true, scenes: true, world: sceneWorld(SCENES.find((s) => s.id === 'prolog.absturz'), { scenes: allScenes(), names: {} }) }, async (A, B) => {
  const seen = await H.plays(A, 'prolog.absturz');
  t.check('B10 · die Ankunftsszene kommt zuerst, ohne Editor und Hinweis darüber', !!seen && !(await dbg(A, (d) => d.views().avatar)) && await teach(A) === null);
  for (let i = 0; i < 20 && (await H.film(A))?.live; i++) { await H.skip(A).catch(() => {}); await H.skip(B).catch(() => {}); await sleep(400); }
  await H.over(A); await H.over(B);
  t.check('B10 · nach der Szene öffnet er sich bei beiden', await editor(A) && await editor(B));
});

// ---------- B7 ----------
const night = playedWorld(null, null, { day: 1, hour: 19 });
const beds = [[-5, 20, -11], [-5, 20, -9]];
Object.keys(night.actors).sort((a, b) => night.actors[a].slot - night.actors[b].slot).forEach((id, i) => { night.actors[id].pos = [beds[i][0] + 1.8, 20, beds[i][2] + 0.5]; });
const card = (p) => shown(p, '[data-glim-summary]');
const asleep = async (p, i) => { await dbg(p, (d, pos) => d.request('rest.start', { pos }), beds[i]); return until(p, (d) => d.records().rest[d.actorId]); };
await part('b7', { world: night }, async (A, B) => {
  // Karte bei offenem Spielmenü
  if (!await asleep(A, 0)) t.note(J(await dbg(A, (d) => ({ pos: d.me().pos, last: d.lastResult() }))));
  await sleep(500); await key(A, 'Escape');
  await sleep(500);
  await asleep(B, 1);
  await until(B, (d) => d.day() === 2, null, 10000);
  await B.page.locator(`${WIN} [data-glim-summary]`).waitFor({ timeout: 8000 });
  await sleep(700);
  const menu = () => A.page.locator(`${WIN} .glim-over .glim-panel`).count();
  t.check('B7 · bei offenem Spielmenü wartet die Morgenkarte', await menu() === 1 && !(await card(A)));
  await A.page.evaluate((w) => document.querySelector(`${w} .glim-over [data-act="resume"]`).focus(), WIN);
  await key(A, 'ArrowDown');
  t.check('B7 · das Menü behält die Tasten', await A.page.evaluate(() => document.activeElement?.dataset.act) === 'save');
  await key(A, 'Escape');
  await A.page.locator(`${WIN} [data-glim-summary]`).waitFor({ timeout: 4000 }).catch(() => {});
  t.check('B7 · danach erscheint sie', await card(A) && await menu() === 0);
  await clickOn(A, '[data-glim-summary] [data-act="close"]');
  t.check('B7 · „Los geht’s“ schließt sofort, der Fokus liegt auf der Spielfläche', !(await card(A)) && await q(A, '.glim-play', (e) => e.contains(document.activeElement)));
  await B.page.locator(`${WIN} [data-glim-summary]`).waitFor({ state: 'hidden', timeout: 15000 });

  // Zweite Nacht: gefangene Maus, gehaltenes W
  await dbg(A, (d, tick) => d.setClock(tick), tickAt(2, 19));
  await until(B, (d) => d.time().hour >= 19, null, 6000);
  await sleep(300);
  await asleep(B, 1);
  await dbg(A, (d) => d.look(0, -0.6));
  await A.page.mouse.click(640, 400); await sleep(400);
  const locked = await A.page.evaluate(() => !!document.pointerLockElement);
  t.note(`Zeiger vorher gefangen: ${locked}`);
  // W geht in dem Bild herunter, in dem die Karte kommt, und bleibt gehalten
  await A.page.evaluate((w) => {
    const send = (repeat) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w', bubbles: true, cancelable: true, repeat }));
    const id = setInterval(() => { if (!document.querySelector(`${w} [data-glim-summary]`)) return; clearInterval(id); send(false); window.__hold = setInterval(() => send(true), 40); }, 4);
  }, WIN);
  await asleep(A, 0);
  await A.page.locator(`${WIN} [data-glim-summary]`).waitFor({ timeout: 10000 });
  const before = await dbg(A, (d) => ({ last: d.lastResult()?.actionId, edits: JSON.stringify(d.sim.readState().blockEdits).length }));
  await sleep(2000);
  t.check('B7 · mit gehaltenem W steht die Karte nach zwei Sekunden noch', await card(A));
  t.check('B7 · der Zeiger ist frei', await A.page.evaluate(() => !document.pointerLockElement));
  await shot(A, 'b7-karte');
  await A.page.evaluate(() => clearInterval(window.__hold));
  await A.page.mouse.click(640, 400);
  await sleep(500);
  const after = await dbg(A, (d) => ({ last: d.lastResult()?.actionId, edits: JSON.stringify(d.sim.readState().blockEdits).length }));
  t.check('B7 · ein Klick auf die Karte schließt sie und ändert keinen Block', !(await card(A)) && J(before) === J(after), J([before, after]));
});
if (on('b7')) {
  let pair = [];
  try {
    pair = [await H.profile(browser, 'A', 'computer'), await H.profile(browser, 'B', 'computer')];
    const [A, B] = pair;
    await H.play(A, B, sceneWorld(SCENES.find((s) => s.id === 'finale.tal'), { scenes: allScenes() }));
    const open = '[data-view="credits"][data-open="true"]';
    await H.plays(A, 'finale.tal');
    for (let i = 0; i < 60 && !(await A.page.locator(`${WIN} ${open}`).count()); i++) { await Promise.all(pair.map((p) => H.skip(p).catch(() => {}))); await sleep(300); }
    await sleep(1200);
    t.check('B7 · der Abspann öffnet sich nach der Szene, der Zeiger ist frei', await shown(A, open) && await A.page.evaluate(() => !document.pointerLockElement));
    const page = await q(A, open, (e) => e.dataset.page);
    await clickOn(A, `${open} [data-act="next"]`);
    t.check('B7 · er ist mit der Maus bedienbar', await q(A, open, (e) => e.dataset.page) !== page);
    await clickOn(A, `${open} [data-act="skip"]`);
    await sleep(300);
    t.check('B7 · nach dem Abspann liegt der Fokus auf der Spielfläche', await q(A, '.glim-play', (e) => e.contains(document.activeElement)), await A.page.evaluate(() => document.activeElement?.tagName));
  } catch (err) { t.check('b7: Abspann ohne Abbruch', false, err.stack); if (pair[0]) await shot(pair[0], 'abbruch-abspann'); }
  for (const p of pair) { logs.push(...p.logs); await p.close(); }
}

// ---------- Ende ----------
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k10/${run.id}/`);
process.exit(failed ? 1 : 0);
