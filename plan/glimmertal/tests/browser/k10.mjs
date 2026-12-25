// k10.mjs — Glimmertal, Korrekturen B17, B9, B12, B4, B10 und B7 in einer echten Partie zu zweit (Computer und Tablet).
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8110 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k10.mjs [b17] [b9] [b12] [b4] [b10] [b7]
//
// Ohne Angabe laufen alle Teile. Hinweise und Figuren-Editor sehen nur Kontexte mit hints: true (lib.mjs). Den Blick stellt debug.look, weil der
// Zeigerfang im Browser ohne Fenster nicht verlässlich ist. Alles andere geht über Tasten, Klicks und Berührungen.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, stateIs, until, way } from './1i-licht-mess.mjs';
import { playedWorld, sceneWorld } from '../szenen/welt.mjs';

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
  const A = await openContext(browser, { width: 1280, height: 800, tag: 'A: ', hints, scenes, ...a });
  const B = await openContext(browser, { width: 1180, height: 820, hasTouch: true, tag: 'B: ', hints, scenes, ...b });
  await Promise.all([devApp(A.page), devApp(B.page)]);
  for (const p of [A, B]) { p.page.setDefaultTimeout(15000); await stateIs(p, 'menu'); }
  return [A, B];
}
async function together(A, B, world = null) {
  if (typeof world === 'string') await A.page.locator(`${WIN} .glim-world[data-world="${world}"] [data-act="open-world"]`).click({ timeout: 30000 });
  else if (world) {
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'probe.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"] [data-act="open-world"]`).click({ timeout: 30000 });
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
        await until(p, (d) => { window.__from ??= d.me().pos; const m = d.me().pos; return Math.hypot(m[0] - window.__from[0], m[2] - window.__from[2]) > 3.3; }, null, 9000);
        await pt('pointerup', 7, x, y - 60);
        const x2 = box.x + box.width * 0.62;
        await pt('pointerdown', 8, x2, y); for (let i = 1; i <= 12; i++) await pt('pointermove', 8, x2 - i * 12, y); await pt('pointerup', 8, x2 - 144, y);
      } else {
        await p.page.keyboard.down('KeyW'); await sleep(1300); await p.page.keyboard.up('KeyW');
        const yaw = await dbg(p, (d) => d.me().yaw);
        await dbg(p, (d, y) => d.look(y, 0), yaw + 0.7);
        await p.page.keyboard.down('KeyW'); await sleep(900); await p.page.keyboard.up('KeyW');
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
      // Der eigene Boden: Wiese lässt sich hacken
      for (const pitch of [-1.2, -1, -0.8, -0.6]) for (const turn of [0, 1.5, 3, 4.5]) { await dbg(p, (d, [a, b]) => d.look(b, a), [pitch, turn]); await sleep(120); if (await dbg(p, (d) => !!d.use() && !d.use().none)) { if (touch) await face(p, 'use'); else await key(p, 'KeyQ'); return; } }
      throw new Error('kein Ziel für „Benutzen“');
    },
    async inventar() { if (touch) await face(p, 'inventory'); else await key(p, 'KeyE'); await sleep(400); t.check(`B4 · ${name}: das offene Inventar verdeckt den Kasten`, await teach(p) === null); await clickOn(p, '.glim-inv [data-act="done"]'); },
    async tagebuch() { if (touch) await clickOn(p, '.glim-hud-journal'); else await key(p, 'KeyJ'); await sleep(400); await p.page.locator(`${WIN} [data-view="journal"] button[aria-label*="chlie"]`).first().click(); },
  };
  for (const step of TEACH) {
    const now = await hintIs(p, step.id);
    lap.push(now?.id);
    t.check(`B4 · ${name}: Hinweis „${step.id}“ steht da, im Wortlaut`, now?.id === step.id && now.text === plainText(step[touch ? 'touch' : 'key']), J(now));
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
  if (await shown(B, '[data-view="controls"] [data-id="key"]')) {
    await clickOn(B, '[data-view="controls"] [data-id="key"]');
    t.check('B4 · kann das Gerät beides, schaltet ein Knopf auf „Tastatur“ um', /Leertaste/.test(await textOf(B, '[data-view="controls"]')));
  } else t.note('Der Umschalter „Tastatur“/„Touch“ erscheint in diesem Kontext nicht (kein feiner Zeiger gemeldet)');
  await clickOn(B, '[data-view="controls"] [data-act="done"]');
});
await part('b4', { world: null, a: { width: 390, height: 844, hasTouch: true }, b: { width: 844, height: 390 } }, async (A, B) => {
  for (const [p, name] of [[A, 'hoch'], [B, 'quer']]) {
    await clickOn(p, '.glim-start [data-act="controls"]');
    t.check(`B4 · Handy ${name}: „Steuerung“ steht im Startmenü`, await shown(p, '[data-view="controls"]'));
    await shot(p, `b4-seite-${name}`);
    await clickOn(p, '[data-view="controls"] [data-act="done"]');
    t.check(`B4 · Handy ${name}: danach steht das Startmenü wieder da, der Fokus auf dem Knopf`, await q(p, '.glim-start', (e) => document.activeElement?.dataset.act === 'controls' && e.contains(document.activeElement)));
  }
});
await part('b4', { world: playedWorld('altwald', 'bruecke') }, async (A, B) => {
  await sleep(1500);
  const chip = (p) => q(p, '[data-glim-step]', (e) => e && { control: e.dataset.control, text: e.querySelector('.glim-hud-step-ctl')?.innerText.replace(/\s+/g, ' ').trim(), step: e.dataset.step });
  const a = await chip(A), b = await chip(B);
  t.check('B4 · Altwald, Schritt 3: am Computer steht „T Faden“ neben dem Schritt', a?.control === 'thread' && a.text === 'T Faden', J(a));
  t.check('B4 · am Tablet steht dort die Fläche „Faden“', b?.control === 'thread' && b.text === 'Faden', J(b));
  await shot(A, 'b4-altwald');
  await key(A, 'KeyJ');
  await A.page.locator(`${WIN} [data-view="journal"] [data-ability="thread"]`).scrollIntoViewIfNeeded().catch(() => {});
  t.check('B4 · Gaben am Computer: „Freigeschaltet · Taste T“', (await textOf(A, '[data-ability="thread"] b')).toLowerCase() === 'freigeschaltet · taste t', await textOf(A, '[data-ability="thread"] b'));
  await clickOn(B, '.glim-hud-journal'); await sleep(300);
  t.check('B4 · Gaben am Tablet: „Freigeschaltet · Fläche „Faden““', (await textOf(B, '[data-ability="thread"] b')).toLowerCase() === 'freigeschaltet · fläche „faden“', await textOf(B, '[data-ability="thread"] b'));
});

//TEILE
// ---------- Ende ----------
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Adresse ${BASE} · ${WHERE} · Node ${process.version} · Chromium ${browser.version()} · ${new Date().toISOString()}\n\n${t.lines.join('\n')}\n`);
await closeAll(browser);
console.log(`Belege: berichte/k10/${run.id}/`);
process.exit(failed ? 1 : 0);
