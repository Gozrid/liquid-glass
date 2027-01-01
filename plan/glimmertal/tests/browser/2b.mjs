// 2B · Prüftor „Hofbauplan“ (technik.md 11.7) im Browser:
//   GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/2b.mjs
// Eigentümer: Baumeister (B). Zwei Teile:
//   E  Baumeister auf der Testseite browser/pages/0c-b.html (echte Ablage, echte Blocktabelle, Hof Fassung 2):
//      E1 Palette in Seiten, ohne block.soil/soil_sown/seeds, mit block.water
//      E2 Tastatur: Auswahl (F, Q, E, H), Vorschau schieben (I, U), Versetzen (Eingabe), ein Schritt zurück (Strg+Z) und vor,
//         Ziel außerhalb des Orts wird abgelehnt, Aufheben (X)
//      E3 Maus: Werkzeugknopf, Linksklick Ecke 1, Rechtsklick Ecke 2, Leiste „Bis oben“, Pfeile, „Versetzen“; Anker wandern mit
//      E4 Touch (echte Touch-Ereignisse): Abbauen/Setzen als Ecken, Leiste, Zurücknehmen/Wiederholen über die Touch-Flächen,
//         Testwelt mit dem versetzten Haus
//   K  Abnahme durch die im Store installierte App mit zwei dauerhaften Profilen (plan/glimmertal/.lokal/profile/2b-a, -b):
//      K1 Musterwelt aus Fassung 1 (fixtures/saves/world-v1) laden und im Koop spielen: Hof bleibt Fassung 1
//      K2 neue Welt mit dem vollen Hof, beide sehen Bach, Möbel, Stall, Steinbruch; Bildschirmfotos Tag und Nacht
//      K3 Baumeister: Haus samt Ankern versetzen, sichern, Testwelt, B tritt bei
//      K4 die Musterwelt steht weiter in der Liste und ist unverändert Fassung 1
// Den Blick richtet die Prüfung über die Prüfhaken aus (der kopflose Browser hat keinen Zeigerfang); Ecken, Schieben und
// Versetzen gehen über echte Tasten, Mausklicks und Touch-Ereignisse.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, PLAN, MUTE, assertServer, launch, openContext, openProfile, closeAll, desktop, storeInstall, runDir, answerFigure, tally, sleep, mod } from '../lib.mjs';
import { WIN, dbg, ses, until, frames, way, stateIs, newWorld, connect, head, sameLive, loaded } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('2b');
const t = tally();
const logs = [];
const J = (v) => JSON.stringify(v);
const T0 = Date.now();
const stamp = () => `${((Date.now() - T0) / 1000).toFixed(1)} s`;
const part = (n, title) => { t.note(''); t.note(`== ${n} · ${title}  (${stamp()})`); };
const { tickAt, timeOf } = await import(mod('glimmer/sim/clock.js'));

const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0c-b.html`;
const PLAY = '.glim-play[data-view="builder"]';
const ED = `${PLAY} .glim-ed`;
const O = [-16, 19, -16];                                    // WEIDENHANG_ORIGIN
const W = (l) => [l[0] + O[0], l[1] + O[1], l[2] + O[2]];    // lokal → Welt
const FIX = path.join(PLAN, 'tests/fixtures');
const V1 = JSON.parse(fs.readFileSync(path.join(FIX, 'places/weidenhang-v1.json'), 'utf8'));
const SAMPLE = JSON.parse(fs.readFileSync(path.join(FIX, 'saves/world-v1.expect.json'), 'utf8'));
const SAMPLE_TEXT = fs.readFileSync(path.join(FIX, 'saves', SAMPLE.file), 'utf8');

// Das Haus samt Dach, Dielen und Wegbeginn: Ecke 1 auf der Wiese vor der Nordwestecke, Ecke 2 auf dem Kies an der Tür,
// „Bis oben“ hebt die Auswahl bis zum First (lokal y 9). Versetzt wird um zwei Blöcke nach Norden.
const CORNER_A = [9, 0, 3];
const CORNER_B = [19, 0, 11];
const HOUSE = { min: [9, 0, 3], max: [19, 9, 11] };
const SHIFT = [0, 0, -2];
const MOVED_ANCHORS = { 'bed.1': [12, 1, 3], 'bed.2': [12, 1, 5], door: [14, 1, 8], 'path.start': [14, 1, 9] };
const STILL = { 'spawn.1': [13, 1, 13], 'spawn.2': [15, 1, 13], crate: [12, 1, 12], brook: [7, 1, 27], trough: [29, 1, 6], 'path.end': [31, 1, 17] };
/** Weltzellen, an denen das Versetzen zu sehen ist: Wegbeginn wandert, an der alten Stelle Wiese, Bett und Hausecke weiter nördlich. */
const MOVED_CELLS = [[-2, 19, -7], [-2, 19, -5], [-5, 20, -13], [-6, 20, -14], [-2, 20, -8]];
const MOVED_WANT = ['block.stone', 'block.grass', 'block.bed', 'block.stone', 'block.air'];
let SHIPPED_WANT = null;                                      // dieselben Zellen vor dem Versetzen, gelesen nach dem Laden

/**
 * Sucht eine Augenstellung, aus der der Editor genau auf `cell` zielt, und lässt den Blick dort. d = Prüfhaken des Editors.
 * Wird als Quelltext in die Seite gereicht (Testseite und App).
 */
async function SEEK(d, cell) {
  const raf = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
  const c = [cell[0] + 0.5, cell[1] + 0.5, cell[2] + 0.5];
  const tries = [];
  for (const hh of [3, 1.8, 5]) for (const r of [2.5, 4, 1.2]) for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; tries.push([c[0] + r * Math.sin(a), c[1] + hh, c[2] + r * Math.cos(a)]); }
  for (const eye of tries) {
    const v = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]];
    d.setPose({ pos: [eye[0], eye[1] - 1.62, eye[2]], yaw: Math.atan2(-v[0], -v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])) });
    await raf();
    const tg = d.target();
    if (tg && tg.hit.join() === cell.join()) return { eye, hit: tg.hit };
  }
  return null;
}
/** Überblick für Bildschirmfotos: Auge `eye`, Blick auf `at`. */
function POSE(d, [eye, at]) {
  const v = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]];
  d.setPose({ pos: [eye[0], eye[1] - 1.62, eye[2]], yaw: Math.atan2(-v[0], -v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])) });
  return true;
}
const OVERVIEW = [[18, 44, 34], [-1, 19, -2]];

// ---------- Testseite ----------
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const onT = (page, fn, arg) => page.evaluate(([src, a]) => new Function('d', 'arg', `return (${src})(d, arg)`)(T.d, a), [fn.toString(), arg]);
async function ready(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
  await ev(page, () => T.mount());
  await page.waitForFunction(() => { const s = T.d.stats(); return s.pendingJobs === 0 && s.queued === 0 && s.chunks > 0; }, null, { timeout: 30000 });
}
const shotTo = async (page, name) => { await sleep(400); return page.screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 70 }).catch(() => {}); };
const sel = (page) => ev(page, () => T.d.selection());
const raf = (page, n = 2) => ev(page, (k) => T.frames(k), n);
/** Stand des Editors: Bauplan, Weltzellen, Anker (lokal), Verlauf. */
const state = (page) => ev(page, (cells) => ({
  place: T.plain(T.d.draft.toPlace()), world: cells.map((c) => T.d.block(...c)),
  anchors: Object.fromEntries(T.d.draft.anchors().map((a) => [a.id, a.pos])), canUndo: T.d.draft.canUndo, canRedo: T.d.draft.canRedo,
}), MOVED_CELLS);
/** Bauplan nach dem Versetzen, unabhängig gerechnet mit draft.js (Einheitprüfung 2b.test.mjs prüft moveChange selbst). */
const expected = (page) => ev(page, async ([box, shift]) => {
  const { createDraft, moveChange } = await import(new URL('../../../../../assets/js/os/store/apps/glimmer/builder/draft.js', location.href).href);
  const dr = createDraft(T.weidenhang, T.blocks);
  dr.apply(moveChange(dr, box, shift));
  return { moved: T.plain(dr.toPlace()), shipped: T.plain(T.format.validatePlace(T.weidenhang, T.blocks)) };
}, [HOUSE, SHIFT]);
const selBar = (page) => ev(page, (ed) => {
  const bar = document.querySelector(`${ed} .glim-ed-selbar`);
  const info = bar?.querySelector('.glim-ed-selinfo');
  return { shown: !!bar && !bar.hidden && bar.getClientRects().length > 0, size: info?.dataset.size, shift: info?.dataset.shift, text: info?.textContent,
    pressed: document.querySelector(`${ed} [data-act="select"]`)?.getAttribute('aria-pressed'), move: bar?.querySelector('[data-act="sel-move"]')?.disabled };
}, ED);
const msg = (page) => ev(page, (ed) => document.querySelector(`${ed} .glim-ed-msg`)?.textContent || '', ED);
const anchorsOk = (anchors, moved) => Object.entries(moved ? MOVED_ANCHORS : {}).every(([id, p]) => J(anchors[id]) === J(p))
  && Object.entries(STILL).every(([id, p]) => J(anchors[id]) === J(p));

/** Gemeinsame Prüfung nach dem Versetzen in E2–E4. */
async function checkMoved(page, how, exp) {
  const s = await state(page);
  t.check(`${how}: Bauplan wie Haus um ${SHIFT} versetzt (draft.js unabhängig gerechnet)`, J(s.place) === J(exp.moved), `${s.place.cells.length} Zellen`);
  t.check(`${how}: Anker bed.1, bed.2, door, path.start wandern mit, die übrigen bleiben`, anchorsOk(s.anchors, true), J(s.anchors));
  t.check(`${how}: Welt zeigt das Haus an der neuen Stelle (Wegbeginn, Wiese, Bett, Hausecke, Tür)`, J(s.world) === J(MOVED_WANT), J(s.world));
  const marks = await ev(page, () => T.d.anchorMarks().map((m) => `${m.anchorKind}:${m.pos}`));
  t.check(`${how}: Ankermarke der Tür steht auf der neuen Türzelle`, marks.includes(`door:${W(MOVED_ANCHORS.door)}`) && !marks.includes(`door:${W([14, 1, 10])}`), marks.join(' · '));
  const sv = await sel(page);
  t.check(`${how}: die Auswahl wandert mit, Versatz wieder 0`, J(sv.box) === J({ min: [9, 0, 1], max: [19, 9, 9] }) && J(sv.shift) === J([0, 0, 0]), J(sv));
  return s;
}

const browser = await launch();
let exp = null;
try {
  // ===================================================================================================================
  part('E1', 'Palette in Seiten');
  // ===================================================================================================================
  const c = await openContext(browser, { tag: 'E: ' });
  const { page } = c;
  try {
    await ready(page);
    exp = await expected(page);
    const pal = await ev(page, () => {
      const want = T.blocks.list.filter((d) => d.id !== 'block.air' && (d.breakable || d.id === 'block.water')).map((d) => d.id);
      // 7A: Seiten je Blockgruppe (7B), pageIds = Blöcke je Seite in Gruppenfolge
      return { want, palette: [...T.d.palette], page: T.d.page(), pill: document.querySelector('.glim-ed-page')?.textContent, pageIds: T.d.pageIds() };
    });
    const pages = [];
    for (let i = 0; i < pal.pageIds.length + 1; i++) {      // 7A: mit 7B mehr als sechs Seiten
      const p = await ev(page, () => ({ page: T.d.page(), pill: document.querySelector('.glim-ed-page').textContent, slots: [...document.querySelectorAll('.glim-hud-slot')].map((s) => s.dataset.block).filter(Boolean) }));
      if (pages.some((q) => q.page === p.page)) break;
      pages.push(p);
      await page.click(`${ED} [data-act="page-next"]`);
      await raf(page);
    }
    const shown = pages.flatMap((p) => p.slots);
    const n = pal.pageIds.length;                              // 7A: Seiten je Gruppe statt ceil(Anzahl / 9)
    t.check('Palette = alle setzbaren Blöcke der Tabelle und block.water, in Tabellenfolge', J(pal.palette) === J(pal.want), `${pal.palette.length} Blöcke`);
    t.check('ohne block.soil, block.soil_sown, block.seeds und Luft; mit block.water', !['block.soil', 'block.soil_sown', 'block.seeds', 'block.air'].some((b) => pal.palette.includes(b)) && pal.palette.includes('block.water'));
    t.check(`Leiste „‹ ›“ blättert durch ${n} Seiten zu höchstens neun (je Blockgruppe), jede Seite zeigt ihre Blöcke`, pages.length === n && J(shown) === J(pal.pageIds.flat()) && J([...shown].sort()) === J([...pal.want].sort()) && pages.every((p, i) => p.pill === `Blöcke ${i + 1}/${n}`), J(pages.map((p) => `${p.pill}:${p.slots.length}`)));
    await ev(page, () => { T.d.setPage(0); T.d.stage.canvas.focus(); });
    await page.keyboard.press('KeyN');
    await raf(page);
    const afterN = await ev(page, () => T.d.page());
    await ev(page, () => T.d.pick('block.water'));
    const water = await ev(page, () => ({ sel: T.d.selected(), page: T.d.page() }));
    t.check('Taste N blättert weiter; Wasser lässt sich wählen', afterN === 1 && water.sel === 'block.water', J({ afterN, water }));
    await ev(page, () => T.d.setPage(0));

    // =================================================================================================================
    part('E2', 'Tastatur: Auswahl, Bis oben, Schieben, Versetzen, ein Schritt');
    // =================================================================================================================
    const s0 = await state(page);
    SHIPPED_WANT = s0.world;
    t.check('Ausgangsstand: mitgelieferter Hof Fassung 2, Weltzellen anders als nach dem Versetzen', J(s0.place) === J(exp.shipped) && SHIPPED_WANT.every((b, i) => b !== MOVED_WANT[i] || i === 4), J(s0.world));
    await ev(page, () => T.d.stage.canvas.focus());
    await page.keyboard.press('KeyF');
    await raf(page);
    let bar = await selBar(page);
    t.check('F schaltet das Werkzeug „Auswahl“ ein: Knopf gedrückt, Auswahlleiste sichtbar', bar.shown && bar.pressed === 'true', J(bar));
    const aimA = await onT(page, SEEK, W(CORNER_A));
    await page.keyboard.press('KeyQ');
    const aimB = await onT(page, SEEK, W(CORNER_B));
    await page.keyboard.press('KeyE');
    await raf(page);
    let sv = await sel(page);
    t.check('Q und E setzen die Ecken am Zielblock (Wiese vor dem Haus, Kies an der Tür)', !!aimA && !!aimB && J(sv.a) === J(CORNER_A) && J(sv.b) === J(CORNER_B), J({ sv, aimA, aimB }));
    await page.keyboard.press('KeyH');
    await raf(page);
    sv = await sel(page);
    bar = await selBar(page);
    t.check('H („Bis oben“) hebt die Auswahl bis zum First: Quader 11 × 10 × 9', J(sv.box) === J(HOUSE) && bar.size === '11x10x9', J({ box: sv.box, size: bar.size }));
    await ev(page, () => T.d.look(0, -0.3));                  // Blick nach Norden: „vor“ ist −z
    await page.keyboard.press('KeyI');
    await page.keyboard.press('KeyI');
    await raf(page);
    sv = await sel(page);
    const pv = await ev(page, () => T.d.selMarks());
    const ancPrev = pv.filter((m) => m.kind === 'anchor').map((m) => m.pos.join(','));
    const doorPrev = W(MOVED_ANCHORS.door).join(',');
    t.check('I I schiebt die Vorschau um zwei nach vorn (Norden); Entwurf unverändert', J(sv.shift) === J(SHIFT) && J((await state(page)).place) === J(exp.shipped), J(sv.shift));
    t.check('Vorschau zeigt Ecken der Auswahl (weiß), Ecken des Ziels (gelb) und die mitwandernden Anker',
      pv.filter((m) => m.kind === 'hit').length === 8 && pv.filter((m) => m.kind === 'adjacent').length === 8 && ancPrev.length === 4 && ancPrev.includes(doorPrev), J(ancPrev));
    await shotTo(page, 'e2-vorschau.jpg');
    await page.keyboard.press('Enter');
    await raf(page, 3);
    const k1 = await checkMoved(page, 'Tastatur', exp);
    t.check('Versetzen ist ein Schritt: Zurücknehmen möglich, Wiederholen nicht', k1.canUndo && !k1.canRedo);
    await shotTo(page, 'e2-versetzt.jpg');
    await page.keyboard.press('Control+KeyZ');
    await raf(page, 3);
    let s = await state(page);
    t.check('Strg+Z nimmt das ganze Versetzen in EINEM Schritt zurück (Bauplan, Welt, Anker)', J(s.place) === J(exp.shipped) && J(s.world) === J(SHIPPED_WANT) && anchorsOk(s.anchors, false) && !s.canUndo && s.canRedo, J(s.world));
    await page.keyboard.press('Control+Shift+KeyZ');
    await raf(page, 3);
    s = await state(page);
    t.check('Umschalt+Strg+Z wiederholt es genau', J(s.place) === J(exp.moved) && J(s.world) === J(MOVED_WANT) && anchorsOk(s.anchors, true), J(s.world));
    await page.keyboard.press('Control+KeyZ');
    await raf(page, 2);
    // Ziel außerhalb des Orts: Vorschau nach oben schieben, bis es nicht weitergeht (Höhe 24, Auswahl bis y 7 nach dem Zurücknehmen)
    const top = (await sel(page)).box.max[1];
    for (let i = 0; i < 30; i++) await page.keyboard.press('KeyU');
    await raf(page);
    sv = await sel(page);
    const said = await msg(page);
    t.check('Hoch (U) bis an den Rand: das Ziel bleibt im Ort, weiter geht es nicht (Meldung)', sv.shift[1] === 23 - top && /Weiter geht es nicht/.test(said), `${J(sv.shift)} · „${said}“`);
    const blocked = await ev(page, () => T.d.nudge('up'));
    t.check('nudge über den Rand → false, Entwurf unverändert', blocked === false && J((await state(page)).place) === J(exp.shipped));
    await page.keyboard.press('KeyX');
    await raf(page);
    sv = await sel(page);
    t.check('X hebt die Auswahl auf', sv.box === null && (await ev(page, () => T.d.selMarks().length)) === 0, J(sv));
    await page.keyboard.press('KeyF');
    await raf(page);
    bar = await selBar(page);
    t.check('F schaltet zurück auf Bauen, die Auswahlleiste verschwindet', !bar.shown && bar.pressed === 'false' && (await ev(page, () => T.d.tool())) === 'build', J(bar));

    // =================================================================================================================
    part('E3', 'Maus: Werkzeugknopf, Klicks als Ecken, Leiste');
    // =================================================================================================================
    await page.click(`${ED} [data-act="select"]`);
    await raf(page);
    t.check('Klick auf „Auswahl“ schaltet das Werkzeug ein', (await ev(page, () => T.d.tool())) === 'select');
    const box = await page.locator(`${PLAY} canvas`).first().boundingBox();
    const mid = [box.x + box.width / 2, box.y + box.height / 2];
    /** Klick in die Bildmitte, bis die Ecke sitzt (der erste Linksklick kann den Zeiger einfangen, dann zählt erst der zweite). */
    const clickCorner = async (button, which, want) => {
      let n = 0;
      for (; n < 3; n++) {
        await page.mouse.click(mid[0], mid[1], { button });
        await sleep(button === 'left' ? 900 : 300);
        if (J((await sel(page))[which]) === J(want)) return n + 1;
      }
      return 0;
    };
    await onT(page, SEEK, W(CORNER_A));
    const ca = await clickCorner('left', 'a', CORNER_A);
    await onT(page, SEEK, W(CORNER_B));
    const cb = await clickCorner('right', 'b', CORNER_B);
    t.check('Linksklick setzt Ecke 1, Rechtsklick Ecke 2', ca > 0 && cb > 0, `Klicks ${ca}/${cb}`);
    await ev(page, () => T.d.input?.release?.());                // Zeiger freigeben wie mit Esc, dann die Leiste
    const unchanged = J((await state(page)).place) === J(exp.shipped);
    t.check('Klicks im Auswahlwerkzeug bauen nichts ab und setzen nichts', unchanged);
    await page.click(`${ED} [data-act="sel-top"]`);
    await ev(page, () => T.d.look(0, -0.3));
    await page.click(`${ED} [data-act="sel-fwd"]`);
    await page.click(`${ED} [data-act="sel-fwd"]`);
    await raf(page);
    sv = await sel(page);
    t.check('Leiste: „Bis oben“ und zweimal „vor“ ergeben Quader und Versatz', J(sv.box) === J(HOUSE) && J(sv.shift) === J(SHIFT), J(sv));
    await page.click(`${ED} [data-act="sel-move"]`);
    await raf(page, 3);
    await checkMoved(page, 'Maus', exp);
    await page.click(`${ED} [data-act="undo"]`);
    s = await state(page);
    t.check('Leiste „Zurücknehmen“: ein Klick, alles zurück', J(s.place) === J(exp.shipped) && J(s.world) === J(SHIPPED_WANT));
    await page.click(`${ED} [data-act="redo"]`);
    s = await state(page);
    t.check('Leiste „Wiederholen“: wieder versetzt', J(s.place) === J(exp.moved));
    await ev(page, (pose) => { const d = T.d; const [eye, at] = pose; const v = [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]; d.setPose({ pos: [eye[0], eye[1] - 1.62, eye[2]], yaw: Math.atan2(-v[0], -v[2]), pitch: Math.atan2(v[1], Math.hypot(v[0], v[2])) }); }, OVERVIEW);
    await raf(page, 4);
    await shotTo(page, 'e3-maus-versetzt.jpg');
    await page.click(`${ED} [data-act="test"]`);
    await page.click(`${ED} [data-act="ask-save"]`);       // ungesicherter Entwurf: Die Testwelt fragt vorher (B6)
    await sleep(300);
    const tw = await ev(page, () => T.calls.test.map((p) => ({ id: p.id, door: p.anchors.find((a) => a.id === 'door')?.pos, ok: !!T.format.validatePlace(p, T.blocks) })));
    t.check('„Testwelt“ übergibt den geprüften Entwurf mit versetzter Tür', tw.length === 1 && tw[0].id === 'weidenhang' && J(tw[0].door) === J(MOVED_ANCHORS.door) && tw[0].ok, J(tw));
    await ev(page, () => T.unmount());
  } finally {
    logs.push(...c.logs);
    await c.close();
  }

  // ===================================================================================================================
  part('E4', 'Touch: Ecken über Abbauen/Setzen, Leiste, Zurücknehmen/Wiederholen');
  // ===================================================================================================================
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(MUTE);
  const tp = await ctx.newPage();
  tp.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch: ${m.type()}: ${m.text()}`); });
  tp.on('pageerror', (err) => logs.push(`Touch: pageerror: ${err.message}`));
  const cdp = await ctx.newCDPSession(tp);
  let tid = 20;
  const tap = async (sel_) => {
    const r = await (await tp.$(sel_)).boundingBox();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    tid += 1;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: tid, radiusX: 8, radiusY: 8, force: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(250);
  };
  try {
    await ready(tp);
    await tap(`${ED} [data-act="select"]`);
    t.check('Touch: „Auswahl“ in der Leiste antippen schaltet das Werkzeug ein', (await ev(tp, () => T.d.tool())) === 'select');
    await tp.touchscreen.tap(590, 470);                          // erste Berührung der Spielfläche: Touch-Flächen erscheinen
    await tp.waitForSelector(`${PLAY} .glim-touch`, { timeout: 5000 });
    await onT(tp, SEEK, W(CORNER_A));
    await tap(`${PLAY} .glim-touch-btn[data-act="break"]`);
    await onT(tp, SEEK, W(CORNER_B));
    await tap(`${PLAY} .glim-touch-btn[data-act="place"]`);
    let tv = await sel(tp);
    t.check('Touch: „Abbauen“ setzt Ecke 1, „Setzen“ Ecke 2', J(tv.a) === J(CORNER_A) && J(tv.b) === J(CORNER_B), J(tv));
    t.check('Touch: der Entwurf bleibt dabei unverändert', J((await state(tp)).place) === J(exp.shipped));
    await tap(`${ED} [data-act="sel-top"]`);
    await ev(tp, () => T.d.look(0, -0.3));
    await tap(`${ED} [data-act="sel-fwd"]`);
    await tap(`${ED} [data-act="sel-fwd"]`);
    tv = await sel(tp);
    t.check('Touch: „Bis oben“ und zweimal „vor“', J(tv.box) === J(HOUSE) && J(tv.shift) === J(SHIFT), J(tv));
    const lay = await ev(tp, (ed) => {
      const r = (e) => e.getBoundingClientRect();
      const bars = [...document.querySelectorAll(`${ed} .glim-ed-bar, ${ed} .glim-ed-selbar`)].map(r);
      const btns = [...document.querySelectorAll('.glim-touch-btn')].map((b) => ({ act: b.dataset.act, r: r(b) }));
      const hit = btns.filter((b) => bars.some((q) => b.r.left < q.right && b.r.right > q.left && b.r.top < q.bottom && b.r.bottom > q.top)).map((b) => b.act);
      const small = [...document.querySelectorAll(`${ed} .glim-ed-selbar [data-act]`)].filter((e) => r(e).width < 44 || r(e).height < 44).map((e) => e.dataset.act);
      return { hit, small };
    }, ED);
    t.check('Touch: Auswahlleiste verdeckt keine Touch-Fläche, alle Knöpfe ≥ 44 px', lay.hit.length === 0 && lay.small.length === 0, J(lay));
    await tap(`${ED} [data-act="sel-move"]`);
    await raf(tp, 3);
    await checkMoved(tp, 'Touch', exp);
    await shotTo(tp, 'e4-touch-versetzt.jpg');
    await tap(`${PLAY} .glim-touch-btn[data-act="undo"]`);
    let ts = await state(tp);
    t.check('Touch-Fläche „Zurücknehmen“: ein Schritt, alles zurück', J(ts.place) === J(exp.shipped) && J(ts.world) === J(SHIPPED_WANT) && anchorsOk(ts.anchors, false), J(ts.world));
    await tap(`${PLAY} .glim-touch-btn[data-act="redo"]`);
    ts = await state(tp);
    t.check('Touch-Fläche „Wiederholen“: wieder versetzt', J(ts.place) === J(exp.moved) && anchorsOk(ts.anchors, true));
    await ev(tp, () => T.unmount());
  } finally {
    await ctx.close().catch(() => {});
  }
} catch (err) {
  t.check(`Teil E ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
} finally {
  await closeAll(browser);
}

// =====================================================================================================================
// K · Abnahme im Store mit zwei Profilen
// =====================================================================================================================
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const panelBtn = (a) => `${WIN} .glim-panel button[data-act="${a}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
const rowSel = (id) => `${WIN} .glim-world[data-world="${id}"]`;
const shot = async (p, name) => { try { await p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 72 }); } catch { /* Fenster weg */ } };
const edv = (p, fn, arg) => p.page.evaluate(([src, a]) => {
  const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor?.debug;
  return d ? new Function('d', 'arg', `return (${src})(d, arg)`)(d, a) : null;
}, [fn.toString(), arg]);
async function toMenu(p) {
  const st = await p.page.evaluate((w) => document.querySelector(`${w} .glim`)?.dataset.state, WIN);
  if (st === 'playing') {
    await p.page.keyboard.press('Escape');
    await p.page.waitForSelector(panelBtn('menu'), { timeout: 5000 });
    await p.page.click(panelBtn('menu'));
  } else if (await p.page.$(panelBtn('menu'))) await p.page.click(panelBtn('menu'));
  else if (await p.page.$(btn('back'))) await p.page.click(btn('back'));
  return stateIs(p, 'menu');
}
const menuRows = (p) => p.page.evaluate((w) => [...document.querySelectorAll(`${w} .glim-world`)].map((r) => ({ worldId: r.dataset.world, name: r.querySelector('b')?.textContent })), WIN);
async function menuReady(p) {
  await p.page.waitForFunction((w) => { const x = document.querySelector(`${w} .glim-worlds`); return x && x.dataset.count !== ''; }, WIN, { timeout: 15000 }).catch(() => {});
  return menuRows(p);
}
async function openFromList(p, worldId) {
  await p.page.waitForSelector(`${rowSel(worldId)} [data-act="open-world"]`, { timeout: 15000 });
  await p.page.click(`${rowSel(worldId)} [data-act="open-world"]`);
  await answerFigure(p.page);
  await p.page.waitForFunction((s) => /=\s*$/.test(document.querySelector(s)?.value || ''), area('invite'), { timeout: 20000 });
}
async function join(A, B) {
  await B.page.click(way('join'));
  await stateIs(B, 'lobby');
  const r = await connect(A, B);
  if (r.ok) { await loaded(A); await loaded(B); }
  return r;
}
/** Blöcke und Anker des Hofs, wie das Gerät sie sieht. */
const hofView = (p, cells) => dbg(p, (d, list) => ({
  cells: list.map((c) => d.block(...c)),
  anchors: Object.fromEntries(d.world.anchors().filter((a) => a.placeId === 'weidenhang').map((a) => [a.id, a.pos])),
}), cells);
const BROOK = [[-10, 19, 12], [-15, 19, 12], [-6, 19, 13], [0, 19, 17], [-2, 19, 14]];
const FURNITURE = [[-5, 20, -11], [-5, 20, -9], [-5, 20, -10], [1, 20, -11], [-4, 20, -5], [3, 20, -11], [13, 20, -11], [-12, 20, -14]];
const FURN_WANT = ['block.bed', 'block.bed', 'block.table', 'block.stove', 'block.crate', 'block.workbench', 'block.trough', 'block.ore_copper'];
const HOUSE_CORNER = [-6, 20, -12];
const V1_ANCHORS = Object.fromEntries(V1.anchors.map((a) => [a.id, W(a.pos)]));
/** Fotos des Hofs aus der Sicht von p: vier Richtungen vom Startplatz. */
async function views(p, tag) {
  for (const [name, yaw, pitch] of [['nord', -0.35, -0.12], ['ost', -1.9, -0.1], ['sued', 2.8, -0.15], ['west', 1.25, -0.12]]) {
    await dbg(p, (d, [y, x]) => d.look(y, x), [yaw, pitch]);
    await frames(p, 6);
    await shot(p, `${tag}-${name}`);
  }
}

const PA = '2b-a';
const PB = '2b-b';
let A = null;
let B = null;
const keep = (p) => { if (p) { logs.push(...p.logs); p.logs.length = 0; } };
try {
  A = await openProfile(PA, { fresh: true, tag: 'A: ' });
  B = await openProfile(PB, { fresh: true, tag: 'B: ' });
  // ===================================================================================================================
  part('K1', 'Musterwelt aus Fassung 1 laden und im Koop spielen');
  // ===================================================================================================================
  await Promise.all([desktop(A.page), desktop(B.page)]);
  t.check('A und B: Glimmertal im frischen Profil aus dem Store geladen', (await storeInstall(A.page)) && (await storeInstall(B.page)));
  await menuReady(A);
  await A.page.setInputFiles(`${WIN} [data-field="world-file"]`, { name: SAMPLE.file, mimeType: 'application/json', buffer: Buffer.from(SAMPLE_TEXT) });
  await A.page.waitForSelector(rowSel(SAMPLE.worldId), { timeout: 10000 }).catch(() => {});
  const rows1 = await menuReady(A);
  t.check('A lädt die Musterwelt der Fassung 1 aus der Datei', rows1.some((r) => r.worldId === SAMPLE.worldId && r.name === SAMPLE.name), J(rows1));
  await openFromList(A, SAMPLE.worldId);
  const c1 = await join(A, B);
  t.check('A eröffnet die Musterwelt, B tritt bei', c1.ok, `${c1.ms} ms`);
  const place1 = await dbg(A, (d) => d.sim.readState().places);
  t.check('der gespeicherte Ortsbauplan bleibt bytegleich in Fassung 1',
    place1.length === 1 && J(place1[0].place.cells) === J(V1.cells) && J(place1[0].place.anchors) === J(V1.anchors));
  // Der Hof der Fassung 1 steigt beim Öffnen bis zum aktuellen Inhaltsstand (Phase 4: 3, Phase 5: 4).
  const { CONTENT } = await import(mod('glimmer/save/migrations.js'));
  const lifted = await dbg(A, (d) => d.sim.readState().records.world.info.content);
  t.check('beide Geräte erhalten den gehobenen Inhalt mit gleichem laufendem Fingerabdruck',
    lifted === CONTENT && !!(await sameLive(A, B)), `Inhaltsstand ${lifted}, erwartet ${CONTENT}`);
  for (const [p, who] of [[A, 'A'], [B, 'B']]) {
    const v = await hofView(p, [...BROOK, ...FURNITURE, HOUSE_CORNER]);
    const brook = v.cells.slice(0, BROOK.length);
    const furn = v.cells.slice(BROOK.length, BROOK.length + FURNITURE.length);
    t.check(`${who}: alter Hof mit nachgetragenem Bach, ursprünglichem Haus und Möbelbestand`, brook.every((b) => b === 'block.water') && furn.every((b) => b === 'block.air' || b === 'block.grass' || b === 'block.stone') && !furn.includes('block.bed') && v.cells.at(-1) === 'block.stone', J(v.cells));
    t.check(`${who}: nur die fünf Anker der Fassung 1`, J(v.anchors) === J(V1_ANCHORS), J(v.anchors));
  }
  t.check('gleicher Stand auf beiden Geräten', !!await sameLive(A, B), J(await head(A)));
  await shot(A, 'k1-musterwelt-A');
  t.check('beide zurück im Startmenü', (await toMenu(B)) && (await toMenu(A)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);

  // ===================================================================================================================
  part('K2', 'neue Welt mit dem vollen Hof, Tag und Nacht');
  // ===================================================================================================================
  await menuReady(A);
  await newWorld(A, 'Hof Fassung 2');
  const c2 = await join(A, B);
  t.check('A legt eine neue Welt an, B tritt bei', c2.ok, `${c2.ms} ms`);
  const hofAnchors = await ses(A, (s) => s.net.store.peek().places.find((x) => x.place.id === 'weidenhang')?.place.anchors.map((a) => a.id));
  for (const [p, who] of [[A, 'A'], [B, 'B']]) {
    const v = await hofView(p, [...BROOK, ...FURNITURE, HOUSE_CORNER]);
    t.check(`${who}: Bach aus Wasser`, v.cells.slice(0, BROOK.length).every((b) => b === 'block.water'), J(v.cells.slice(0, BROOK.length)));
    t.check(`${who}: Betten, Tisch, Kochherd, Versandkiste, Werkbank, Trog, Kupfererz`, J(v.cells.slice(BROOK.length, BROOK.length + FURNITURE.length)) === J(FURN_WANT), J(v.cells));
    t.check(`${who}: zehn Anker, darunter bed.1, bed.2, crate, trough, brook`, Object.keys(v.anchors).length === 10 && ['bed.1', 'bed.2', 'crate', 'trough', 'brook'].every((k) => v.anchors[k]), J(v.anchors));
  }
  t.check('die neue Welt trägt den Hof Fassung 2 in ihren Orten', hofAnchors?.length === 10, J(hofAnchors));
  t.check('gleicher Stand auf beiden Geräten', !!await sameLive(A, B));
  const lamp = await dbg(A, (d) => [d.light(17, 22, -13), d.light(5, 21, 16)]);
  t.check('Stalllaterne und Teichlaterne leuchten', lamp?.[0]?.local >= 12 && lamp?.[1]?.local >= 12, J(lamp));
  const time0 = await dbg(A, (d) => d.time());
  t.note(`Uhr: ${J(time0)}`);
  await views(A, 'k2-tag-A');
  await shot(B, 'k2-tag-B');
  const night = tickAt(time0.day, 0, 30);
  await dbg(A, (d, k) => d.setClock(k), night);
  const want = timeOf(night);
  const nightOk = await until(A, (d, w) => { const x = d.time(); return x.day === w.day && Math.abs(x.minute - w.minute) <= 3 ? x : null; }, want, 8000);
  const guestNight = await until(B, (d, w) => { const x = d.time(); return x.day === w.day && Math.abs(x.minute - w.minute) <= 3 ? x : null; }, want, 8000);
  t.check('Uhr auf Mitternacht gestellt (Gastgeberin), beide sehen die Nacht', !!nightOk && !!guestNight, J({ nightOk, guestNight }));
  await views(A, 'k2-nacht-A');
  await shot(B, 'k2-nacht-B');
  t.check('beide zurück im Startmenü', (await toMenu(B)) && (await toMenu(A)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);

  // ===================================================================================================================
  part('K3', 'Baumeister: Haus samt Ankern versetzen, Testwelt im Koop');
  // ===================================================================================================================
  await menuReady(A);
  await A.page.click(way('build'));
  await A.page.click('.glim-panel [data-act="weidenhang"]');
  await stateIs(A, 'builder');
  await A.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor?.debug?.isReady(), null, { timeout: 20000 });
  await A.page.waitForFunction(() => { const s = document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session.editor.debug.stats(); return s.pendingJobs === 0 && s.queued === 0 && s.chunks > 0; }, null, { timeout: 30000 });
  await edv(A, POSE, OVERVIEW);
  await frames(A, 6);
  await shot(A, 'k3-baumeister-vorher');
  await edv(A, (d) => d.stage.canvas.focus());
  await A.page.keyboard.press('KeyF');
  const ka = await edv(A, SEEK, W(CORNER_A));
  await A.page.keyboard.press('KeyQ');
  const kb = await edv(A, SEEK, W(CORNER_B));
  await A.page.keyboard.press('KeyE');
  await A.page.keyboard.press('KeyH');
  await edv(A, (d) => d.look(0, -0.3));
  await A.page.keyboard.press('KeyI');
  await A.page.keyboard.press('KeyI');
  const ks = await edv(A, (d) => d.selection());
  t.check('in der App: Auswahl mit F, Q, E, H und I I', !!ka && !!kb && J(ks.box) === J(HOUSE) && J(ks.shift) === J(SHIFT), J(ks));
  await edv(A, POSE, OVERVIEW);
  await frames(A, 6);
  await shot(A, 'k3-baumeister-vorschau');
  await A.page.keyboard.press('Enter');
  await frames(A, 4);
  const kd = await edv(A, (d) => ({ anchors: Object.fromEntries(d.draft.anchors().map((a) => [a.id, a.pos])), canUndo: d.draft.canUndo, state: d.state() }));
  t.check('in der App: Haus samt Ankern versetzt', anchorsOk(kd.anchors, true) && kd.canUndo, J(kd));
  await shot(A, 'k3-baumeister-versetzt');
  await A.page.click(`${WIN} .glim-ed [data-act="save"]`);
  await A.page.waitForFunction(() => document.querySelector('.win[data-app="glimmer"] .glim-ed-state')?.dataset.state === 'saved', null, { timeout: 10000 }).catch(() => {});
  t.check('Entwurf gesichert', (await A.page.getAttribute(`${WIN} .glim-ed-state`, 'data-state')) === 'saved');
  await A.page.click(`${WIN} .glim-ed [data-act="test"]`);
  t.check('„Testwelt“ öffnet die Lobby', await stateIs(A, 'lobby'));
  const c3 = await join(A, B);
  t.check('B tritt der Testwelt bei', c3.ok, `${c3.ms} ms`);
  const testName = await ses(A, (s) => s.net.store.peek().records.world?.info?.name);
  t.check('die Welt ist die Testwelt aus dem Baumeister', testName === 'Testwelt aus dem Baumeister', testName);
  for (const [p, who] of [[A, 'A'], [B, 'B']]) {
    const v = await hofView(p, MOVED_CELLS);
    t.check(`${who}: Haus steht zwei Blöcke weiter nördlich (Wegbeginn, Wiese, Bett, Hausecke, Tür)`, J(v.cells) === J(MOVED_WANT), J(v.cells));
    t.check(`${who}: Anker in der Testwelt mitgewandert`, Object.entries(MOVED_ANCHORS).every(([id, l]) => J(v.anchors[id]) === J(W(l))) && Object.entries(STILL).every(([id, l]) => J(v.anchors[id]) === J(W(l))), J(v.anchors));
  }
  t.check('gleicher Stand auf beiden Geräten', !!await sameLive(A, B));
  await views(A, 'k3-testwelt-A');
  t.check('beide zurück im Startmenü', (await toMenu(B)) && (await toMenu(A)));
  await Promise.all([ses(A, (s) => s.settled()), ses(B, (s) => s.settled())]);

  // ===================================================================================================================
  part('K4', 'Musterwelt bleibt Fassung 1');
  // ===================================================================================================================
  const rows4 = await menuReady(A);
  t.check('Liste: Musterwelt samt Kopie vor dem Update, neue Welt und Testwelt', rows4.some((r) => r.worldId === SAMPLE.worldId) && rows4.some((r) => r.name === 'Hof Fassung 2') && rows4.some((r) => r.name === 'Testwelt aus dem Baumeister') && rows4.some((r) => r.name === `${SAMPLE.name} (vor dem Update)`) && rows4.length === 4, J(rows4));
  await openFromList(A, SAMPLE.worldId);
  const c4 = await join(A, B);
  t.check('A eröffnet die Musterwelt erneut, B tritt bei', c4.ok, `${c4.ms} ms`);
  for (const [p, who] of [[A, 'A'], [B, 'B']]) {
    const v = await hofView(p, [...BROOK, HOUSE_CORNER, [-5, 20, -11]]);
    t.check(`${who}: beim Wiederöffnen weiter Bach, Haus an alter Stelle und fünf Anker des alten Hofs`, v.cells.slice(0, BROOK.length).every((b) => b === 'block.water') && v.cells.at(-2) === 'block.stone' && v.cells.at(-1) !== 'block.bed' && J(v.anchors) === J(V1_ANCHORS), J(v));
  }
  t.check('gleicher Stand auf beiden Geräten', !!await sameLive(A, B));
  await toMenu(B);
  await toMenu(A);
} catch (err) {
  t.check(`Teil K ohne Abbruch: ${String(err?.message || err).split('\n')[0]}`, false, (err?.stack || '').split('\n').slice(1, 3).join(' | '));
  if (A) await shot(A, 'abbruch-A');
  if (B) await shot(B, 'abbruch-B');
} finally {
  for (const p of [A, B]) keep(p);
  await A?.close();
  await B?.close();
}

const failed = t.done(logs);
const secs = Math.round((Date.now() - T0) / 1000);
const files = fs.readdirSync(run.dir).sort();
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  `Aufruf: GLIMMER_ROOT=${WHERE} GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/2b.mjs`,
  `Profile: plan/glimmertal/.lokal/profile/${PA}, ${PB} (dauerhaft, frisch angelegt)`,
  `Node ${process.version} · ${new Date().toISOString()} · ${secs} s`,
  `Belege: ${files.join(', ')}`,
  '',
  ...t.lines,
  '',
].join('\n'));
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
