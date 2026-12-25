// 0C-B Stufe 2 · Baumeister-Editor — Prüftor im Browser:  node plan/glimmertal/tests/browser/0c-b.mjs
// Testseite browser/pages/0c-b.html mountet builder/editor.js mit echter Ablage (openDb + createDrafts), echter Blocktabelle,
// dem Hof Weidenhang und WEIDENHANG_ORIGIN. Keine Ersatzmodule; nur putDraft lässt sich für den Fehlerfall einmal scheitern lassen.
//
// A  dauerhaftes Profil: Editor öffnet, Hofweg über Zielen + Abbauen/Setzen versetzen, Zurücknehmen/Wiederholen (Tastatur und
//    Leiste), Abbauen außerhalb der Ortsgröße, Anker versetzen, Sichern (Fehlschlag und Erfolg), Export als Download,
//    Zurück mit Nachfrage, Testwelt, Abräumen und neu mounten
// B  dasselbe Profil nach echtem Schließen des Browsers: gesicherter Stand, dispose() zweimal ohne Reste
// C  frischer Kontext: Import der Datei aus A über die Dateiauswahl, Import-Fehler, ungültiger gespeicherter Entwurf,
//    Rundgang mit echter Kollision, Bauart ohne Kollision
// D  Editor-Eingaben (attachInput mit editor: true) über Tastatur und echte Touch-Ereignisse: je Betätigung genau einmal

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, openProfile, closeAll, runDir, tally, sleep, MUTE } from '../lib.mjs';

await assertServer();
const run = runDir('0c-b');
const t = tally();
const logs = [];
const PAGE = `${BASE}/plan/glimmertal/tests/browser/pages/0c-b.html`;
const J = (v) => JSON.stringify(v);
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;
const O = [-16, 19, -16];                                    // WEIDENHANG_ORIGIN
const W = (l) => [l[0] + O[0], l[1] + O[1], l[2] + O[2]];    // lokal → Welt
const C = (c) => [c[0] + 0.5, c[1] + 0.5, c[2] + 0.5];       // Zellmitte
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const ED = '.glim-play[data-view="builder"] .glim-ed';
const shot = async (page, name) => { await sleep(500); return page.screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 42 }).catch(() => {}); };

async function ready(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 20000 });
}
const mount = (page) => page.evaluate(() => T.mount());
const ev = (page, fn, arg) => page.evaluate(fn, arg);
/** Auge bei `eye`, Blick auf `p`, dann zwei Bilder warten, bis die Zielanzeige nachgezogen hat. → Ziel */
async function aimAt(page, eye, p) {
  await ev(page, ([e, q]) => T.aim(e, q), [eye, p]);
  await ev(page, () => T.frames(3));
  return ev(page, () => T.d.target());
}
const snap = (page, cells) => ev(page, (list) => ({
  place: T.plain(T.d.draft.toPlace()), world: list.map((c) => T.d.block(...c)), canUndo: T.d.draft.canUndo, canRedo: T.d.draft.canRedo,
}), cells);
const stateText = (page) => ev(page, (sel) => { const s = document.querySelector(`${sel} .glim-ed-state`); return { state: s?.dataset.state, text: s?.textContent }; }, ED);
async function settle(page) {
  await page.waitForFunction(() => { const s = T.d.stats(); return s.pendingJobs === 0 && s.queued === 0 && s.chunks > 0; }, null, { timeout: 20000 });
}

const PATH_FROM = [14, 0, 12];                 // Wegstück, das wandert
const PATH_TO = [15, 0, 12];                   // dort lag Wiese des Geländes
const CELLS = [W(PATH_FROM), W(PATH_TO)];
let exported = null;
let exportedName = null;
let saved = null;                              // erwarteter gesicherter Bauplan

// =====================================================================================================================
// A · dauerhaftes Profil
// =====================================================================================================================
let a = await openProfile('0c-b-a', { fresh: true, tag: 'A: ' });
try {
  const { page } = a;
  await ready(page);
  await mount(page);
  await settle(page);
  const open = await ev(page, () => {
    const d = T.d;
    const st = d.stats();
    const bar = [...document.querySelectorAll('.glim-ed-bar [data-act], .glim-ed-bar [data-field="anchor"]')].map((e) => {
      const r = e.getBoundingClientRect();
      return { act: e.dataset.act || e.dataset.field, w: Math.round(r.width), h: Math.round(r.height), ui: !!e.closest('[data-glim-ui]') };
    });
    return {
      state: d.state(), mode: d.mode(), chunks: st.chunks, tris: st.triangles, gpu: st.gpu, mesher: st.mode,
      anchors: d.world.anchors().map((x) => `${x.id}:${x.kind}:${x.pos}`),
      marks: d.anchorMarks().map((m) => `${m.kind}:${m.anchorKind}:${m.pos}`),
      same: T.same(d.draft.toPlace(), T.format.validatePlace(T.weidenhang, T.blocks)),
      door: d.block(-2, 20, -6), pathStart: d.block(-2, 19, -5), corner: d.block(-6, 20, -12),
      bar, slots: [...document.querySelectorAll('.glim-hud-slot')].map((s) => `${s.dataset.block}${s.querySelector('.glim-hud-count') ? '#' : ''}`),
      undoOff: document.querySelector('.glim-ed [data-act="undo"]').disabled, redoOff: document.querySelector('.glim-ed [data-act="redo"]').disabled,
    };
  });
  t.note(`Netze im ${open.mesher}-Modus: ${open.chunks} Teilstücke, ${open.tris} Dreiecke, GPU ${J(open.gpu)}`);
  t.check('Editor öffnet mit dem Hof (ohne Entwurf: mitgelieferter Ort, Bauart)', open.state === 'clean' && open.mode === 'build' && open.same, `${open.state}, ${open.mode}`);
  t.check('Welt ist aufgebaut (stage.stats: Teilstücke, Dreiecke, keine offenen Aufträge)', open.chunks > 50 && open.tris > 1000, `${open.chunks} Teilstücke`);
  t.check('Hof steht in der Welt: Tür frei, Wegstart Stein, Hausecke Stein', open.door === 'block.air' && open.pathStart === 'block.stone' && open.corner === 'block.stone');
  t.check('alle zehn Anker der Welt (Hof Fassung 2, 2B) sind als Marken (kind anchor) mit Ankerart vorhanden',
    open.marks.length === 10 && open.anchors.every((x, i) => { const [id, kind, p] = x.split(':'); return open.marks.includes(`anchor:${kind}:${p}`) && id; }),
    open.marks.join(' · '));
  t.check('Werkzeugleiste vollständig, alle Ziele ≥ 44 px, als data-glim-ui gekennzeichnet',
    ['undo', 'redo', 'mode', 'anchor', 'save', 'export', 'import', 'reset', 'test', 'back'].every((k) => open.bar.some((x) => x.act === k))
      && open.bar.every((x) => x.w >= 44 && x.h >= 44 && x.ui), J(open.bar.map((x) => `${x.act}:${x.w}x${x.h}`)));
  // 2B (technik.md 11.7): Palette ohne die nicht setzbaren Blöcke, mit Wasser, in Seiten zu neun; hier die erste Seite.
  // 7A · 7B: Die Seiten folgen den Blockgruppen (Natur, Baustoff, Farbe, Möbel, Licht). Der Editor öffnet auf der Seite mit
  // Stein, das ist die erste der Gruppe Natur: Planke und Laterne stehen jetzt unter Baustoff und Licht.
  t.check('Palette: erste Seite der setzbaren Blöcke ohne Mengenzahl', J(open.slots) === J(['block.grass', 'block.stone', 'block.water', 'block.dirt', 'block.sand', 'block.gravel', 'block.log', 'block.leaves', 'block.ore_copper']), J(open.slots));
  t.check('Zurücknehmen und Wiederholen deaktiviert, solange nichts ansteht', open.undoOff && open.redoOff);

  // --- Hofweg versetzen über den Bedienweg ---
  const s0 = await snap(page, CELLS);
  let tg = await aimAt(page, add(C(W(PATH_FROM)), [0.3, 4, 2.5]), C(W(PATH_FROM)));
  t.check('Zielen auf das Wegstück lokal [14,0,12]', J(tg?.hit) === J(W(PATH_FROM)) && tg.blockId === 'block.stone', J(tg));
  let r = await ev(page, () => T.d.act('break'));
  const s1 = await snap(page, CELLS);
  t.check('Abbauen entfernt die Zelle des Bauplans, dort erscheint wieder Gras', r && s1.world[0] === 'block.grass' && (await ev(page, () => T.d.cell(14, 0, 12))) === null, J(s1.world));
  tg = await aimAt(page, add(C(W(PATH_TO)), [0.3, 4, 2.5]), C(W(PATH_TO)));
  t.check('Zielen auf die Wiese lokal [15,0,12] (nur Untergrund)', J(tg?.hit) === J(W(PATH_TO)) && tg.blockId === 'block.grass', J(tg));
  r = await ev(page, () => T.d.act('break'));
  const s2 = await snap(page, CELLS);
  t.check('Abbauen von Untergrund setzt eine ausdrückliche Luftzelle', r && s2.world[1] === 'block.air' && (await ev(page, () => T.d.cell(15, 0, 12))) === 'block.air', J(s2.world));
  const below = add(W(PATH_TO), [0, -1, 0]);
  tg = await aimAt(page, add(C(below), [0.1, 4, 0.3]), C(below));
  await ev(page, () => T.d.pick('block.stone'));
  t.check('Zielen auf den Boden der Lücke: Setzen trifft lokal [15,0,12]', J(tg?.hit) === J(below) && J(tg?.adjacent) === J(W(PATH_TO)) && tg.canPlace, J(tg));
  r = await ev(page, () => T.d.act('place'));
  const s3 = await snap(page, CELLS);
  const moved = await ev(page, () => ({ from: T.d.cell(14, 0, 12), to: T.d.cell(15, 0, 12), dirty: T.d.dirty(), state: T.d.state() }));
  t.check('Stein gesetzt: Welt und Entwurf zeigen den Weg an der neuen Stelle',
    r && J(s3.world) === J(['block.grass', 'block.stone']) && moved.from === null && moved.to === 'block.stone', `${J(s3.world)} ${J(moved)}`);
  t.check('Anzeige „geändert“', moved.dirty && (await stateText(page)).text === 'geändert', J(await stateText(page)));
  await shot(page, 'editor-hofweg-versetzt.jpg');

  // --- Zurücknehmen und Wiederholen: Tastatur und Leiste ---
  await ev(page, () => T.d.stage.canvas.focus());
  const back = async (key) => { await page.keyboard.press(key); await ev(page, () => T.frames(1)); };
  await back('Control+KeyZ');
  let x = await snap(page, CELLS);
  t.check('Strg+Z: Welt und Entwurf genau wie vor dem Setzen', T_same(x, s2), J(x.world));
  await back('Meta+KeyZ');
  x = await snap(page, CELLS);
  t.check('Cmd+Z: Welt und Entwurf genau wie vor dem zweiten Abbauen', T_same(x, s1), J(x.world));
  await page.click(`${ED} [data-act="undo"]`);
  x = await snap(page, CELLS);
  t.check('Leiste „Zurücknehmen“: Ausgangsstand, Wiederholen möglich', T_same(x, s0) && x.canRedo && !x.canUndo && !(await ev(page, () => T.d.dirty())), J(x.world));
  t.check('Zurücknehmen bis zum Anfang: „unverändert“, Zurücknehmen deaktiviert',
    (await stateText(page)).state === 'clean' && (await ev(page, () => document.querySelector('.glim-ed [data-act="undo"]').disabled)));
  await back('Control+Shift+KeyZ');
  x = await snap(page, CELLS);
  t.check('Umschalt+Strg+Z wiederholt den ersten Schritt genau', T_same(x, s1), J(x.world));
  await back('Control+KeyY');
  x = await snap(page, CELLS);
  t.check('Strg+Y wiederholt den zweiten Schritt genau', T_same(x, s2), J(x.world));
  await page.click(`${ED} [data-act="redo"]`);
  x = await snap(page, CELLS);
  t.check('Leiste „Wiederholen“: Weg wieder versetzt, Wiederholen danach deaktiviert',
    T_same(x, s3) && !x.canRedo && (await ev(page, () => document.querySelector('.glim-ed [data-act="redo"]').disabled)), J(x.world));

  // --- außerhalb der Ortsgröße ---
  const outside = [-20, 19, 0];
  tg = await aimAt(page, add(C(outside), [0.3, 4, 2.5]), C(outside));
  const before = await snap(page, [outside]);
  const outB = await ev(page, () => T.d.act('break'));
  const msgB = await ev(page, () => T.d.status());
  const outP = await ev(page, () => T.d.act('place'));
  const after = await snap(page, [outside]);
  t.check('Abbauen und Setzen außerhalb der Ortsgröße ändern nichts', tg && J(tg.hit) === J(outside) && !outB && !outP && T_same(after, before) && after.world[0] === 'block.grass', J(tg?.local));
  t.check('… und melden es verständlich', /Außerhalb des Orts/.test(msgB.text) && (await ev(page, (s) => document.querySelector(`${s} .glim-ed-msg`).classList.contains('is-on'), ED)), msgB.text);

  // --- Anker versetzen, zurücknehmen ---
  await page.selectOption(`${ED} [data-field="anchor"]`, 'spawn.2');
  const ground = W([20, 0, 14]);
  tg = await aimAt(page, add(C(ground), [0.3, 4, 2.5]), C(ground));
  await page.click(`${ED} [data-act="anchor"]`);
  const an = await ev(page, () => ({ a: T.d.draft.anchor('spawn.2'), w: T.d.world.anchors().find((x) => x.id === 'spawn.2'), m: T.d.anchorMarks().find((m) => m.active) }));
  t.check('Anker spawn.2 auf die Zelle über dem Zielblock versetzt (Entwurf, Welt, Marke)',
    J(an.a?.pos) === J([20, 1, 14]) && J(an.w?.pos) === J(W([20, 1, 14])) && J(an.m?.pos) === J(W([20, 1, 14])) && an.m?.anchorKind === 'spawn', J(an));
  await ev(page, () => T.d.stage.canvas.focus());
  await back('Control+KeyZ');
  const an2 = await ev(page, () => ({ a: T.d.draft.anchor('spawn.2'), w: T.d.world.anchors().find((x) => x.id === 'spawn.2') }));
  t.check('Anker zurückgenommen: wieder bei [15,1,13]', J(an2.a?.pos) === J([15, 1, 13]) && J(an2.w?.pos) === J(W([15, 1, 13])), J(an2));
  await page.click(`${ED} [data-act="redo"]`);
  t.check('Anker wiederholt: wieder bei [20,1,14]', J(await ev(page, () => T.d.draft.anchor('spawn.2').pos)) === J([20, 1, 14]));

  // --- Sichern: Fehlschlag, dann Erfolg ---
  await ev(page, () => T.fail('Speicher voll (Prüfung)'));
  await page.click(`${ED} [data-act="save"]`);
  await page.waitForFunction(() => T.d.state() !== 'saving', null, { timeout: 5000 });
  const failed = await ev(page, () => ({ state: T.d.state(), dirty: T.d.dirty(), msg: T.d.status() }));
  t.check('Sichern schlägt fehl: Entwurf bleibt „geändert“, Meldung nennt den Grund',
    failed.state === 'dirty' && failed.dirty && failed.msg.kind === 'error' && /Speicher voll \(Prüfung\)/.test(failed.msg.text) && (await stateText(page)).text === 'geändert', failed.msg.text);
  await page.click(`${ED} [data-act="save"]`);
  await page.waitForFunction(() => T.d.state() === 'saved', null, { timeout: 5000 });
  saved = await ev(page, async () => {
    const place = T.plain(T.d.draft.toPlace());
    const rec = await T.rawGet('weidenhang');
    return { place, stored: T.same(rec.place, place), dirty: T.d.dirty() };
  });
  t.check('Sichern: „Gesichert“ nach aufgelöstem putDraft, Ablage enthält genau den Entwurf',
    saved.stored && !saved.dirty && (await stateText(page)).text === 'Gesichert', J(await stateText(page)));
  saved = saved.place;

  // --- Export als Datei ---
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }), page.click(`${ED} [data-act="export"]`)]);
  exportedName = download.suggestedFilename();
  exported = fs.readFileSync(await download.path(), 'utf8');
  const exp = await ev(page, (text) => ({ same: T.same(T.format.decodePlace(text, T.blocks), T.d.draft.toPlace()), equal: text === T.d.exportText() }), exported);
  t.check('Export: Download mit Namen aus Orts-ID und PLACE_FILE, Inhalt ist encodePlace des Entwurfs',
    exportedName === 'weidenhang.glimmertal.place' && exp.same && exp.equal, `${exportedName}, ${exported.length} Zeichen`);
  fs.writeFileSync(path.join(run.dir, 'export-weidenhang.glimmertal.place'), exported);

  // --- Zurück mit Nachfrage ---
  await page.click(`${ED} [data-act="reset"]`);
  const rs = await ev(page, () => ({ shipped: T.same(T.d.draft.toPlace(), T.format.validatePlace(T.weidenhang, T.blocks)), dirty: T.d.dirty(), w: T.d.block(-1, 19, -4) }));
  t.check('Zurücksetzen auf den mitgelieferten Ort (ein Schritt, „geändert“)', rs.shipped && rs.dirty && rs.w === 'block.grass', J(rs));
  await page.click(`${ED} [data-act="back"]`);
  const asked = await ev(page, (s) => ({ open: !document.querySelector(`${s} .glim-ed-ask`).hidden, back: T.calls.back }), ED);
  t.check('Zurück bei ungesicherten Änderungen fragt nach (onBack noch nicht gerufen)', asked.open && asked.back === 0, J(asked));
  await page.click(`${ED} [data-act="ask-cancel"]`);
  const cancel = await ev(page, (s) => ({ open: !document.querySelector(`${s} .glim-ed-ask`).hidden, back: T.calls.back }), ED);
  t.check('„Weiterbauen“ schließt die Nachfrage ohne Rückweg', !cancel.open && cancel.back === 0, J(cancel));
  await page.click(`${ED} [data-act="back"]`);
  await page.click(`${ED} [data-act="ask-discard"]`);
  t.check('„Verwerfen“ ruft onBack genau einmal', (await ev(page, () => T.calls.back)) === 1);
  await ev(page, () => T.d.stage.canvas.focus());
  await back('Control+KeyZ');
  const clean = await ev(page, () => ({ dirty: T.d.dirty(), same: T.same(T.d.draft.toPlace(), T.plain(T.d.draft.toPlace())) }));
  await page.click(`${ED} [data-act="back"]`);
  t.check('ohne ungesicherte Änderungen führt Zurück direkt zurück', !clean.dirty && (await ev(page, () => T.calls.back)) === 2 && (await stateText(page)).text === 'Gesichert');
  // „Sichern und zurück“: eine Planke setzen, über die Nachfrage sichern, danach wieder entfernen und sichern
  tg = await aimAt(page, add(C(W([25, 0, 25])), [0.3, 4, 2.5]), C(W([25, 0, 25])));
  await ev(page, () => { T.d.pick('block.plank'); return T.d.act('place'); });
  await page.click(`${ED} [data-act="back"]`);
  await page.click(`${ED} [data-act="ask-save"]`);
  await page.waitForFunction(() => T.calls.back === 3, null, { timeout: 5000 });
  const viaAsk = await ev(page, async () => ({ state: T.d.state(), plank: (await T.rawGet('weidenhang')).place.cells.some((c) => c[0] === 25 && c[1] === 1 && c[2] === 25) }));
  t.check('„Sichern und zurück“ sichert erst, dann onBack', viaAsk.state === 'saved' && viaAsk.plank, J(viaAsk));
  await ev(page, () => T.d.stage.canvas.focus());
  await back('Control+KeyZ');
  await page.click(`${ED} [data-act="save"]`);
  await page.waitForFunction(() => T.d.state() === 'saved', null, { timeout: 5000 });
  t.check('Planke zurückgenommen und erneut gesichert: Ablage wie zuvor', await ev(page, async (want) => T.same((await T.rawGet('weidenhang')).place, want), saved));

  // --- Testwelt ---
  await page.click(`${ED} [data-act="test"]`);
  const tw = await ev(page, () => {
    const p = T.calls.test[0];
    let ok = false;
    try { ok = T.same(T.format.validatePlace(p, T.blocks), p); } catch { ok = false; }
    return { n: T.calls.test.length, ok, same: T.same(p, T.d.draft.toPlace()), indep: p !== T.d.draft.toPlace() };
  });
  t.check('Testwelt: onTestWorld erhält einen Ort, der validatePlace besteht und dem Entwurf entspricht', tw.n === 1 && tw.ok && tw.same, J(tw));

  // --- abräumen und neu mounten ---
  await ev(page, () => T.unmount());
  await mount(page);
  const re = await ev(page, () => ({ same: T.plain(T.d.draft.toPlace()), from: T.d.cell(14, 0, 12), to: T.d.cell(15, 0, 12), state: T.d.state(), dirty: T.d.dirty(), w: T.d.block(-1, 19, -4) }));
  t.check('neu gemountet: gesicherter Stand geladen, Weg an der versetzten Stelle, nicht „geändert“',
    J(re.same) === J(saved) && re.from === null && re.to === 'block.stone' && re.w === 'block.stone' && re.state === 'saved' && !re.dirty, `${re.state}`);
  await ev(page, () => T.unmount());
  logs.push(...a.logs);
} finally {
  await a.close();
}

// =====================================================================================================================
// B · dasselbe Profil nach echtem Schließen: gesicherter Stand, dispose() ohne Reste
// =====================================================================================================================
a = await openProfile('0c-b-a', { tag: 'A2: ' });
try {
  const { page } = a;
  await ready(page);
  const base = await ev(page, () => T.probe());
  await mount(page);
  await settle(page);
  const re = await ev(page, () => ({ place: T.plain(T.d.draft.toPlace()), state: T.d.state(), dirty: T.d.dirty(), w: [T.d.block(-2, 19, -4), T.d.block(-1, 19, -4)], spawn2: T.d.draft.anchor('spawn.2').pos }));
  t.check('nach Neustart des Browsers: gesicherter Entwurf geladen, Weg versetzt, Anker versetzt, „Gesichert“',
    J(re.place) === J(saved) && re.state === 'saved' && !re.dirty && J(re.w) === J(['block.grass', 'block.stone']) && J(re.spawn2) === J([20, 1, 14]), `${re.state} ${J(re.w)}`);

  // dispose zweimal
  const pre = await ev(page, () => { const s = T.d.stats(); return { gpu: s.gpu, chunks: s.chunks, frames: T.d.frames() }; });
  const disp = await ev(page, async () => {
    const d = T.d;
    T.ed.dispose();
    let again = true;
    try { T.ed.dispose(); } catch { again = false; }
    const f0 = d.frames();
    await new Promise((r) => setTimeout(r, 300));
    const s = d.stats();
    return {
      again, frozen: d.frames() === f0, disposed: s.disposed, gpu: s.gpu, chunks: s.chunks,
      left: document.querySelectorAll('.glim-play, .glim-ed, .glim-hud, .glim-touch, canvas').length, probe: T.probe(),
    };
  });
  t.note(`vor dem Abräumen: ${pre.chunks} Teilstücke, GPU ${J(pre.gpu)}`);
  t.check('dispose() zweimal aufrufbar, Bildschleife steht', disp.again && disp.frozen);
  t.check('keine Elemente bleiben zurück', disp.left === 0, `${disp.left}`);
  t.check('keine Lauscher an window/document und keine Beobachter bleiben zurück',
    J(disp.probe.global) === J(base.global) && disp.probe.observers === base.observers && disp.probe.connected === base.connected, J({ base, after: disp.probe }));
  t.check('GPU-Objekte freigegeben (stats().disposed, alle Zähler 0)',
    pre.gpu.buffers > 0 && disp.disposed && disp.gpu.buffers === 0 && disp.gpu.vaos === 0 && disp.gpu.textures === 0 && disp.gpu.programs === 0 && disp.gpu.boxes === 0 && disp.chunks === 0, J(disp.gpu));
  await ev(page, () => T.unmount());
  logs.push(...a.logs);
} finally {
  await a.close();
}

// =====================================================================================================================
// C · frischer Kontext: Import, Import-Fehler, ungültiger Entwurf, Rundgang
// =====================================================================================================================
const browser = await launch();
try {
  {
  const c = await openContext(browser, { tag: 'C: ' });
  const { page } = c;
  try {
    await ready(page);
    await mount(page);
    t.check('frischer Kontext beginnt ohne Entwurf mit dem mitgelieferten Ort', await ev(page, () => T.d.state() === 'clean' && T.same(T.d.draft.toPlace(), T.format.validatePlace(T.weidenhang, T.blocks))));
    const importFile = async (name, text) => {
      const n0 = await ev(page, () => T.d.status().n);
      const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.click(`${ED} [data-act="import"]`)]);
      await chooser.setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text, 'utf8') });
      await page.waitForFunction((n) => T.d.status().n > n, n0, { timeout: 5000 });
    };
    await importFile(exportedName, exported);
    const imp = await ev(page, (text) => {
      const want = T.format.decodePlace(text, T.blocks);
      const p = T.d.draft.toPlace();
      const air = (q) => q.cells.filter((cl) => q.palette[cl[3]] === 'block.air').length;
      return { same: T.same(p, want), anchors: T.same(p.anchors, want.anchors), air: air(p), airWant: air(want), w: T.d.block(-1, 19, -4), dirty: T.d.dirty(), msg: T.d.status().text };
    }, exported);
    t.check('Import in frischem Kontext: derselbe Bauplan wie exportiert', imp.same && J(await ev(page, () => T.plain(T.d.draft.toPlace()))) === J(saved), imp.msg);
    t.check('Import erhält Anker und ausdrückliche Luftzellen', imp.anchors && imp.air > 0 && imp.air === imp.airWant, `${imp.air} Luftzellen`);
    t.check('Import wirkt in der Welt und gilt als Änderung', imp.w === 'block.stone' && imp.dirty);
    const step = await ev(page, () => {
      const u = T.d.undo();
      const shipped = T.same(T.d.draft.toPlace(), T.format.validatePlace(T.weidenhang, T.blocks)) && !T.d.draft.canUndo;
      T.d.redo();
      return { u, shipped };
    });
    t.check('Import ist genau ein zurücknehmbarer Schritt', step.u && step.shipped);
    const keep = await ev(page, () => T.plain(T.d.draft.toPlace()));
    const bad = JSON.parse(exported);
    bad.place.palette.push('block.glimmerstein');
    bad.place.cells.push([0, 0, 0, bad.place.palette.length - 1]);
    await importFile('kaputt.glimmertal.place', JSON.stringify(bad));
    const badRes = await ev(page, (k) => ({ msg: T.d.status(), same: T.same(T.d.draft.toPlace(), k), shown: document.querySelector('.glim-ed-msg').textContent }), keep);
    t.check('Import mit unbekanntem Block: Meldung nennt die Kennung, Entwurf bleibt', badRes.same && badRes.msg.kind === 'error' && /block\.glimmerstein/.test(badRes.shown), badRes.shown);
    const foreign = exported.replace('"id": "weidenhang"', '"id": "anderer-hof"');
    await importFile('anderer.glimmertal.place', foreign);
    const forRes = await ev(page, (k) => ({ msg: T.d.status(), same: T.same(T.d.draft.toPlace(), k) }), keep);
    t.check('Import eines anderen Orts wird abgelehnt, Entwurf bleibt', forRes.same && /anderer-hof/.test(forRes.msg.text), forRes.msg.text);
    await shot(page, 'editor-import-fehler.jpg');

    // ungültiger gespeicherter Entwurf
    await ev(page, () => T.unmount());
    const broken = await ev(page, async () => {
      const place = T.plain(T.weidenhang);
      place.palette.push('block.lava');
      place.cells.push([0, 0, 0, place.palette.length - 1]);
      await T.raw({ placeId: 'weidenhang', savedAt: 1, place });
      await T.mount();
      const rec = await T.rawGet('weidenhang');
      return { msg: T.d.status(), shipped: T.same(T.d.draft.toPlace(), T.format.validatePlace(T.weidenhang, T.blocks)), kept: T.same(rec.place, place), state: T.d.state() };
    });
    t.check('ungültiger gespeicherter Entwurf: verständliche Meldung, Beginn mit dem mitgelieferten Ort, Datensatz bleibt liegen',
      broken.shipped && broken.kept && broken.msg.kind === 'error' && /nicht mehr gültig/.test(broken.msg.text) && /mitgelieferten Ort/.test(broken.msg.text), broken.msg.text);
    await ev(page, async () => { await T.unmount(); await T.raw({ placeId: 'weidenhang' }); await T.mount(); });
    await settle(page);

    // --- Rundgang ---
    await ev(page, () => T.d.setMode('walk', 'spawn'));
    await page.waitForFunction(() => T.d.pose().onGround, null, { timeout: 5000 });
    let p = await ev(page, () => T.d.pose());
    t.check('Rundgang: Figur steht am Anker spawn.1 auf dem Hofboden (y = 20), Schulterkamera',
      p.onGround && near(p.pos[1], 20) && near(p.pos[0], -2.5) && near(p.pos[2], -2.5) && p.camera === 'shoulder' && (await ev(page, () => T.d.mode())) === 'walk', J(p));
    await ev(page, () => { T.d.look(0, 0); T.d.move(0, 1, 0, false); });
    await sleep(500);
    const mid = await ev(page, () => T.d.pose());
    await sleep(1300);
    p = await ev(page, () => T.d.pose());
    await ev(page, () => T.d.move(0, 0, 0, false));
    t.check('Rundgang: Figur läuft (Richtung −z)', mid.pos[2] < -3.2, `z ${mid.pos[2].toFixed(2)}`);
    t.check('Rundgang: Hauswand hält die Figur (Wandfläche z = −5, Fußpunkt −4,7)',
      near(p.pos[2], -4.7, 1e-3) && near(p.pos[0], -2.5) && near(p.pos[1], 20) && (await ev(page, () => T.d.block(-3, 20, -6))) === 'block.plank', J(p.pos));
    await shot(page, 'rundgang-an-der-wand.jpg');
    await ev(page, () => { T.d.look(Math.PI, 0); T.d.move(0, 1, 0, false); });
    await sleep(450);
    // Ich-Sicht über die Taste V: der Zielstrahl bleibt in der Spalte der Figur, damit sie danach gegen den Block läuft
    await ev(page, () => { T.d.move(0, 0, 0, false); T.d.look(Math.PI, -0.62); T.d.pick('block.plank'); T.d.stage.canvas.focus(); });
    await page.keyboard.press('KeyV');
    await ev(page, () => T.frames(4));
    p = await ev(page, () => T.d.pose());
    t.check('Rundgang: V wechselt in die Ich-Sicht', p.camera === 'first', p.camera);
    const tgw = await ev(page, () => T.d.target());
    const placed = await ev(page, () => T.d.act('place'));
    const cell = tgw?.adjacent;
    const blockNow = cell ? await ev(page, (q) => T.d.block(...q), cell) : null;
    t.check('Rundgang: Block vor der Figur gesetzt', placed && blockNow === 'block.plank' && cell[2] > p.pos[2] + 0.3 && cell[1] === 20, `${J(cell)} Figur ${J(p.pos)}`);
    await ev(page, () => T.d.move(0, 1, 0, false));
    await sleep(900);
    const front = await ev(page, () => T.d.pose());
    await ev(page, () => T.d.move(0, 0, 0, false));
    t.check('Rundgang: Figur steht danach vor dem Block (läuft dagegen, steckt nicht darin)',
      front.onGround && near(front.pos[1], 20) && front.pos[2] <= cell[2] - 0.3 + 1e-6 && front.pos[2] > cell[2] - 1, J(front.pos));
    await page.keyboard.press('KeyV');
    await ev(page, () => T.d.look(Math.PI, -0.25));
    await shot(page, 'rundgang-block-gesetzt.jpg');
    // vorwärts springen, bis die Figur oben steht, dann anhalten
    await ev(page, () => new Promise((res) => {
      const t0 = performance.now();
      T.d.move(0, 1, 0, true);
      const f = () => {
        const q = T.d.pose();
        if ((q.onGround && q.pos[1] > 20.9) || performance.now() - t0 > 2500) { T.d.move(0, 0, 0, false); res(); } else requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }));
    await sleep(400);
    const top = await ev(page, () => T.d.pose());
    t.note(`Sprung auf den Block: Fußpunkt ${top.pos.map((v) => v.toFixed(2)).join(', ')}, auf dem Boden: ${top.onGround}`);
    t.check('Rundgang: Sprung nach vorn, die Figur steht danach auf dem Block', top.onGround && near(top.pos[1], 21) && top.pos[2] > cell[2] - 0.3 && top.pos[2] < cell[2] + 1.3, J(top.pos));

    await ev(page, () => T.d.setMode('build'));
    p = await ev(page, () => T.d.pose());
    await ev(page, () => T.d.move(0, 0, 1, false));
    await sleep(500);
    await ev(page, () => T.d.move(0, 0, 0, false));
    await sleep(300);
    const up = await ev(page, () => T.d.pose());
    t.check('zurück in der Bauart: Ich-Sicht, senkrechte Achse ohne Schwerkraft', up.camera === 'first' && (await ev(page, () => T.d.mode())) === 'build' && up.pos[1] > p.pos[1] + 2, `${p.pos[1].toFixed(2)} → ${up.pos[1].toFixed(2)}`);
    await ev(page, () => { T.d.setPose({ pos: [-2.5, 20, -3], yaw: 0, pitch: 0 }); T.d.move(0, 1, 0, false); });
    await sleep(1000);
    await ev(page, () => T.d.move(0, 0, 0, false));
    const through = await ev(page, () => T.d.pose());
    t.check('Bauart fliegt ohne Kollision durch die Hauswand', through.pos[2] < -6.5, `z ${through.pos[2].toFixed(2)}`);
    await ev(page, () => T.unmount());
    logs.push(...c.logs);
  } finally {
    await c.close();
  }
  }

  // ===================================================================================================================
  // D · Editor-Eingaben: Tastatur (Computer) und Touch
  // ===================================================================================================================
  const k = await openContext(browser, { tag: 'D: ' });
  try {
    const { page } = k;
    await ready(page);
    const take = () => ev(page, () => T.take());
    const acts = (e) => e.filter((x) => x[0] === 'action').map((x) => x[1]);
    const moves = (e) => e.filter((x) => x[0] === 'move').map((x) => x[1]);
    await ev(page, () => T.attachPad({ touch: false }));
    await page.keyboard.down('Space');
    await page.keyboard.press('Control+KeyZ');
    await page.keyboard.up('Space');
    let e = await take();
    t.check('ohne editor-Option: onMove ohne up, Strg+Z löst nichts aus',
      J(moves(e)) === J([{ right: 0, forward: 0, jump: true }, { right: 0, forward: 0, jump: false }]) && acts(e).length === 0, J(e));
    await ev(page, () => T.detachPad());
    await ev(page, () => T.attachPad({ touch: false, editor: true }));
    for (const [key, want] of [['Control+KeyZ', 'undo'], ['Meta+KeyZ', 'undo'], ['Control+Shift+KeyZ', 'redo'], ['Meta+Shift+KeyZ', 'redo'], ['Control+KeyY', 'redo'], ['KeyB', 'mode']]) {
      await page.keyboard.press(key);
      e = await take();
      t.check(`Tastatur ${key}: genau ein ${want}`, J(acts(e)) === J([want]), J(acts(e)));
    }
    await page.keyboard.down('Control');
    await page.keyboard.down('KeyZ');
    await page.keyboard.down('KeyZ');
    await page.keyboard.down('KeyZ');
    await page.keyboard.up('KeyZ');
    await page.keyboard.up('Control');
    e = await take();
    t.check('gehaltenes Strg+Z (Tastenwiederholung): genau ein undo', J(acts(e)) === J(['undo']), J(acts(e)));
    await page.keyboard.press('Tab');
    e = await take();
    t.check('Tab ohne eingefangenen Zeiger wechselt nicht die Art (Fokuswechsel bleibt möglich)', acts(e).length === 0, J(e));
    await ev(page, () => document.activeElement?.blur());
    await page.keyboard.down('Space');
    e = await take();
    t.check('Leertaste: up = 1 (und jump für den Rundgang), genau eine Meldung', J(moves(e)) === J([{ right: 0, forward: 0, jump: true, up: 1 }]), J(e));
    await page.keyboard.up('Space');
    e = await take();
    t.check('Leertaste los: up = 0', J(moves(e)) === J([{ right: 0, forward: 0, jump: false, up: 0 }]), J(e));
    await page.keyboard.down('ShiftLeft');
    e = await take();
    t.check('Umschalt links: up = −1', J(moves(e)) === J([{ right: 0, forward: 0, jump: false, up: -1 }]), J(e));
    await page.keyboard.up('ShiftLeft');
    e = await take();
    t.check('Umschalt los: up = 0', J(moves(e)) === J([{ right: 0, forward: 0, jump: false, up: 0 }]), J(e));
    await ev(page, () => T.detachPad());
    logs.push(...k.logs);
  } finally {
    await k.close();
  }

  // Touch: echte Touch-Ereignisse über CDP in einem Kontext mit hasTouch
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
  await ctx.addInitScript(MUTE);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`Touch: ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (err) => logs.push(`Touch: pageerror: ${err.message}`));
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, points = []) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
  try {
    await ready(page);
    const take = () => ev(page, () => T.take());
    const acts = (e) => e.filter((x) => x[0] === 'action').map((x) => x[1]);
    const moves = (e) => e.filter((x) => x[0] === 'move').map((x) => x[1]);
    await ev(page, () => T.attachPad({ touch: true, editor: true }));
    const box = async (act) => {
      const el = await page.$(`.glim-touch-btn[data-act="${act}"]`);
      if (!el) return null;
      const r = await el.boundingBox();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height };
    };
    const bt = {};
    for (const act of ['break', 'place', 'up', 'down', 'undo', 'redo', 'mode', 'camera', 'menu', 'jump']) bt[act] = await box(act);
    const overlap = (p, q) => Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < (p.h + q.h) / 2;
    const all = ['break', 'place', 'up', 'down', 'undo', 'redo', 'mode', 'camera', 'menu'];
    t.check('Touch im Editor: Flächen für Zurücknehmen, Wiederholen, Art, Hoch, Runter (statt Springen), alle ≥ 44 px',
      all.every((x) => bt[x] && bt[x].w >= 44 && bt[x].h >= 44) && bt.jump === null, J(Object.fromEntries(all.map((x) => [x, bt[x] && Math.round(bt[x].w)]))));
    t.check('Touch-Flächen überlappen nicht', all.every((x, i) => all.slice(i + 1).every((y) => !overlap(bt[x], bt[y]))));
    await take();
    let n = 10;
    for (const act of ['undo', 'redo', 'mode']) {
      await touch('touchStart', [[bt[act].x, bt[act].y, n]]);
      await touch('touchEnd');
      n += 1;
      await sleep(300);
      const e = await take();
      t.check(`Touch-Fläche ${act}: genau eine Aktion`, J(acts(e)) === J([act]) && moves(e).length === 0, J(e));
    }
    for (const [act, val] of [['up', 1], ['down', -1]]) {
      await touch('touchStart', [[bt[act].x, bt[act].y, n]]);
      let e = await take();
      t.check(`Touch-Fläche ${act} gehalten: up = ${val}`, J(moves(e)) === J([{ right: 0, forward: 0, jump: val > 0, up: val }]) && acts(e).length === 0, J(e));
      await touch('touchEnd');
      await sleep(50);
      e = await take();
      t.check(`Touch-Fläche ${act} losgelassen: up = 0`, J(moves(e)) === J([{ right: 0, forward: 0, jump: false, up: 0 }]), J(e));
      n += 1;
    }
    await ev(page, () => T.detachPad());
    t.check('Touch: nach dispose keine Touch-Ebene', !(await page.$('.glim-touch')));
    // Editor auf einem Touch-Gerät: die erste Berührung zeigt die Touch-Flächen, die Leiste verdeckt sie nicht
    await mount(page);
    await page.touchscreen.tap(590, 420);
    await page.waitForSelector('.glim-play[data-view="builder"] .glim-touch', { timeout: 5000 });
    const lay = await ev(page, () => {
      const r = (el) => el.getBoundingClientRect();
      const bar = r(document.querySelector('.glim-ed-bar'));
      const btns = [...document.querySelectorAll('.glim-touch-btn')].map((b) => ({ act: b.dataset.act, r: r(b) }));
      const hit = btns.filter((b) => b.r.left < bar.right && b.r.right > bar.left && b.r.top < bar.bottom && b.r.bottom > bar.top).map((b) => b.act);
      return { acts: btns.map((b) => b.act), hit };
    });
    t.check('Editor mit Touch: Flächen für Hoch/Runter/Zurücknehmen/Wiederholen/Art, Werkzeugleiste verdeckt keine davon',
      ['up', 'down', 'undo', 'redo', 'mode'].every((x) => lay.acts.includes(x)) && lay.hit.length === 0, J(lay));
    await shot(page, 'touch-editor.jpg');
    await ev(page, () => T.unmount());
  } finally {
    await ctx.close().catch(() => {});
  }
} finally {
  await closeAll(browser);
}

/** Zwei Stände gleich: Bauplan, Weltzellen und Verlaufszustand. */
function T_same(p, q) { return J(p.place) === J(q.place) && J(p.world) === J(q.world); }

const failed = t.done(logs);
const sizes = fs.readdirSync(run.dir).map((f) => `${f} (${Math.round(fs.statSync(path.join(run.dir, f)).size / 1024)} KB)`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), [
  `Aufruf: GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/0c-b.mjs`,
  `Arbeitskopie: ${WHERE}`,
  `Node ${process.version} · ${new Date().toISOString()}`,
  `Belege: ${sizes.join(', ')}`,
  '',
  ...t.lines,
  '',
].join('\n'));
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
