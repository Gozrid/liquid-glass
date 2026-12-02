// 0C-B · Baumeister, Stufe 1 (Datenmodell) — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/0c-b.test.mjs
// Ortsprüfung (validatePlace), Export/Import, Entwurf mit Rücknahme (createDraft) und der Hof Weidenhang.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';
import { testBlocks, edgePlace, loadJson } from '../fixtures/index.mjs';

const PF = await import(mod('glimmer/place-format.js'));
const { createDraft } = await import(mod('glimmer/builder/draft.js'));
const HOF = await import(mod('glimmer/content/places/weidenhang.js'));
const { validatePlace, encodePlace, decodePlace, PlaceError, placeToWorld, worldToPlace, placeAnchors, placeCells } = PF;
// Ab Phase 2 (2B, technik.md 11.7) liefert weidenhang.js Fassung 2 mit Blöcken aus 11.1. Die Prüfungen des Datenmodells
// laufen weiter mit Fassung 1 (Prüfdatei) und der Testpalette, die Hofprüfungen unten mit der ausgelieferten Blocktabelle.
const weidenhang = loadJson('places/weidenhang-v1.json');
const hof2 = HOF.default;
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const realBlocks = createBlocks();

const blocks = testBlocks();
const key = (p) => p.slice(0, 3).join(',');
const SOLID = new Set(blocks.list.filter((b) => b.solid).map((b) => b.id));

/** Erwartet einen PlaceError mit field (und optional reason). */
function rejects(fn, field, reason) {
  let err;
  try { fn(); } catch (e) { err = e; }
  assert.ok(err, `Fehler für ${field} erwartet`);
  assert.ok(err instanceof PlaceError, `PlaceError erwartet, bekommen: ${err}`);
  assert.equal(err.field, field, err.message);
  if (reason) assert.equal(err.reason, reason, err.message);
  return err;
}

/** Lesbare Sicht auf einen Ort: Map 'x,y,z' → blockId. */
const cellMap = (place) => new Map(place.cells.map((c) => [key(c), place.palette[c[3]]]));

// ---------------------------------------------------------------------------
// validatePlace
// ---------------------------------------------------------------------------
test('validatePlace: Testort aus den Prüfdaten besteht, normalisierte und unabhängige Kopie', () => {
  const { place } = edgePlace();
  const out = validatePlace(place, blocks);
  assert.deepEqual(out.cells, [[0, 0, 0, 1], [1, 0, 0, 1], [2, 0, 0, 1], [0, 1, 0, 0]]);
  assert.deepEqual(out.anchors, place.anchors);
  out.cells[0][3] = 0; out.anchors[0].pos[0] = 2; out.palette.push('block.stone');
  assert.deepEqual(place.cells[0], [0, 0, 0, 1], 'Ausgabe teilt keine Felder mit der Eingabe');
  assert.deepEqual(place.anchors[0].pos, [1, 1, 0]);

  const messy = { ...edgePlace().place, extra: 1,
    cells: [[0, 1, 0, 0], [2, 0, 0, 1], [0, 0, 0, 1], [1, 0, 0, 1]],
    anchors: [{ id: 'zz', kind: 'spawn', pos: [0, 1, 0] }, { id: 'door', kind: 'door', pos: [1, 1, 0], note: 'x' }] };
  const norm = validatePlace(messy, blocks);
  assert.deepEqual(Object.keys(norm), ['format', 'id', 'size', 'palette', 'cells', 'anchors']);
  assert.deepEqual(norm.cells.map(key), ['0,0,0', '1,0,0', '2,0,0', '0,1,0'], 'Zellen nach y, z, x');
  assert.deepEqual(norm.anchors.map((a) => a.id), ['door', 'zz'], 'Anker nach ID');
  assert.deepEqual(norm.anchors[0], { id: 'door', kind: 'door', pos: [1, 1, 0] }, 'Zusatzfelder fallen weg');
  assert.throws(() => validatePlace(place, null), TypeError);
});

test('validatePlace: je Prüfregel ein Fall mit erwartetem field', () => {
  const base = () => edgePlace().place;
  const cases = [
    ['kein Objekt', () => 'text', 'place', 'not_object'],
    ['fremde Fassung', (p) => { p.format = 2; }, 'format', 'unsupported_format'],
    ['Fassung fehlt', (p) => { delete p.format; }, 'format', 'unsupported_format'],
    ['Orts-ID fehlt', (p) => { delete p.id; }, 'id', 'bad_id'],
    ['Orts-ID ungültig', (p) => { p.id = 'Hof Weidenhang'; }, 'id', 'bad_id'],
    ['Größe null', (p) => { p.size = [3, 0, 1]; }, 'size', 'bad_size'],
    ['Größe negativ', (p) => { p.size = [3, -2, 1]; }, 'size', 'bad_size'],
    ['Größe gebrochen', (p) => { p.size = [3, 2.5, 1]; }, 'size', 'bad_size'],
    ['Größe zweiachsig', (p) => { p.size = [3, 2]; }, 'size', 'bad_size'],
    ['Palette leer', (p) => { p.palette = []; }, 'palette', 'bad_palette'],
    ['Palette ohne Luft vorn', (p) => { p.palette = ['block.plank', 'block.air']; }, 'palette[0]', 'air_first'],
    ['Palette mit Zahl', (p) => { p.palette = ['block.air', 3]; }, 'palette[1]', 'bad_palette'],
    ['unbekannter Block', (p) => { p.palette = ['block.air', 'block.lava']; }, 'palette[1]', 'unknown_block'],
    ['doppelter Block', (p) => { p.palette = ['block.air', 'block.plank', 'block.plank']; }, 'palette[2]', 'duplicate_block'],
    ['Zellen fehlen', (p) => { delete p.cells; }, 'cells', 'bad_cell'],
    ['Zelle kurz', (p) => { p.cells[1] = [1, 0, 0]; }, 'cells[1]', 'bad_cell'],
    ['Zelle gebrochen', (p) => { p.cells[2] = [2, 0, 0.5, 1]; }, 'cells[2]', 'bad_cell'],
    ['Zelle außerhalb', (p) => { p.cells[2] = [3, 0, 0, 1]; }, 'cells[2]', 'out_of_size'],
    ['Zelle negativ', (p) => { p.cells[0] = [0, -1, 0, 1]; }, 'cells[0]', 'out_of_size'],
    ['Palettenindex zu groß', (p) => { p.cells[1] = [1, 0, 0, 2]; }, 'cells[1]', 'bad_palette_index'],
    ['Palettenindex negativ', (p) => { p.cells[1] = [1, 0, 0, -1]; }, 'cells[1]', 'bad_palette_index'],
    ['doppelte Position', (p) => { p.cells.push([1, 0, 0, 0]); }, 'cells[4]', 'duplicate_pos'],
    ['Anker fehlen', (p) => { delete p.anchors; }, 'anchors', 'bad_anchor'],
    ['Anker kein Objekt', (p) => { p.anchors = ['door']; }, 'anchors[0]', 'bad_anchor'],
    ['Anker-ID ungültig', (p) => { p.anchors[0].id = ''; }, 'anchors[0].id', 'bad_anchor'],
    ['doppelte Anker-ID', (p) => { p.anchors.push({ id: 'door', kind: 'door', pos: [0, 1, 0] }); }, 'anchors[1].id', 'duplicate_anchor'],
    ['unbekannte Ankerart', (p) => { p.anchors[0].kind = 'portal'; }, 'anchors[0].kind', 'unknown_kind'],
    ['Ankerposition kaputt', (p) => { p.anchors[0].pos = [1, 1]; }, 'anchors[0].pos', 'bad_anchor'],
    ['Anker außerhalb', (p) => { p.anchors[0].pos = [1, 2, 0]; }, 'anchors[0].pos', 'out_of_size'],
  ];
  for (const [name, edit, field, reason] of cases) {
    const p = base();
    const value = edit(p) ?? p;
    const err = rejects(() => validatePlace(value, blocks), field, reason);
    assert.ok(PF.REASONS.includes(err.reason), `${name}: Grund ${err.reason} steht in REASONS`);
  }
  const unknown = rejects(() => validatePlace({ ...base(), palette: ['block.air', 'block.lava'] }, blocks), 'palette[1]');
  assert.equal(unknown.blockId, 'block.lava');
  assert.match(unknown.message, /block\.lava/, 'unbekannte Blockkennung wird namentlich genannt');
});

// ---------------------------------------------------------------------------
// Export und Import
// ---------------------------------------------------------------------------
test('Export/Import: Testort und Weidenhang kommen tief gleich zurück, samt Ankern und Luftzellen', () => {
  for (const place of [edgePlace().place, weidenhang]) {
    const ref = validatePlace(place, blocks);
    const text = encodePlace(ref);
    assert.equal(typeof text, 'string');
    const doc = JSON.parse(text);
    assert.equal(doc.type, PF.PLACE_FILE);
    assert.equal(doc.format, 1);
    const back = decodePlace(text, blocks);
    assert.deepEqual(back, ref, place.id);
    assert.deepEqual(back.anchors, ref.anchors);
    const air = ref.cells.filter((c) => c[3] === 0).map(key);
    assert.ok(air.length > 0, `${place.id}: hat ausdrückliche Luftzellen`);
    assert.deepEqual(back.cells.filter((c) => back.palette[c[3]] === 'block.air').map(key), air, 'Luftzellen bleiben erhalten');
    assert.equal(encodePlace(back), text, 'Export ist stabil');
  }
  // Auch ein bloßes PlaceV1-Dokument lässt sich importieren.
  assert.deepEqual(decodePlace(JSON.stringify(edgePlace().place), blocks), validatePlace(edgePlace().place, blocks));
});

test('Import: kaputtes JSON, fremde Datei, fremde Fassung und unbekannter Block sind benannt; der Entwurf bleibt nutzbar', () => {
  const draft = createDraft(weidenhang, blocks);
  draft.apply({ cells: [{ pos: [0, 0, 0], blockId: 'block.stone' }] });
  const before = draft.toPlace();

  rejects(() => decodePlace('{ "type": "glimmertal.place", ', blocks), 'file', 'bad_json');
  rejects(() => decodePlace('[1,2,3]', blocks), 'file', 'not_place_file');
  rejects(() => decodePlace(JSON.stringify({ type: 'glimmertal.world', format: 1 }), blocks), 'type', 'not_place_file');
  rejects(() => decodePlace(JSON.stringify({ type: 'glimmertal.place', format: 7, place: edgePlace().place }), blocks), 'format', 'unsupported_format');
  rejects(() => decodePlace(JSON.stringify({ type: 'glimmertal.place', format: 1, place: { ...edgePlace().place, format: 3 } }), blocks), 'format', 'unsupported_format');

  const foreign = JSON.parse(encodePlace(validatePlace(weidenhang, blocks)));
  foreign.place.palette.push('block.glimmerstein');
  foreign.place.cells.push([0, 15, 0, foreign.place.palette.length - 1]);
  const err = rejects(() => decodePlace(JSON.stringify(foreign), blocks), 'palette[4]', 'unknown_block');
  assert.equal(err.blockId, 'block.glimmerstein');
  assert.match(err.message, /„block\.glimmerstein“/);

  assert.deepEqual(draft.toPlace(), before, 'Entwurf unverändert nach abgelehntem Import');
  assert.equal(draft.apply({ cells: [{ pos: [1, 0, 0], blockId: 'block.stone' }] }).changed, true, 'Entwurf weiter bearbeitbar');
  assert.equal(draft.undo().changed, true);
  assert.deepEqual(draft.toPlace(), before);
});

// ---------------------------------------------------------------------------
// Entwurf
// ---------------------------------------------------------------------------
/** Stein-Zellen der Bodenlage = Hofweg. */
const pathCells = (place) => place.cells.filter((c) => c[1] === 0 && place.palette[c[3]] === 'block.stone').map((c) => c.slice(0, 3));

test('Entwurf: Hofweg um einen Block versetzen, zurücknehmen, wiederholen – der Bauplan stimmt nach jedem Schritt', () => {
  const original = validatePlace(weidenhang, blocks);
  const draft = createDraft(weidenhang, blocks);
  assert.deepEqual(draft.toPlace(), original);
  assert.equal(draft.canUndo, false);
  assert.equal(draft.canRedo, false);
  assert.equal(draft.dirty, false);

  const oldPath = pathCells(original);
  assert.ok(oldPath.length >= 10);
  const newPath = oldPath.map(([x, y, z]) => [x, y, z + 1]);
  const oldKeys = new Set(oldPath.map(key)), newKeys = new Set(newPath.map(key));
  const shift = (a) => ({ id: a.id, kind: a.kind, pos: [a.pos[0], a.pos[1], a.pos[2] + 1] });
  const change = {
    cells: [
      ...oldPath.filter((p) => !newKeys.has(key(p))).map((pos) => ({ pos, blockId: null })),
      ...newPath.filter((p) => !oldKeys.has(key(p))).map((pos) => ({ pos, blockId: 'block.stone' })),
    ],
    anchors: original.anchors.filter((a) => a.kind === 'path').map(shift),
  };

  // Erwarteter Bauplan unabhängig vom Entwurf berechnen.
  const m = cellMap(original);
  for (const p of oldPath) m.delete(key(p));
  for (const p of newPath) m.set(key(p), 'block.stone');
  const expected = validatePlace({
    ...original,
    cells: [...m].map(([k, b]) => [...k.split(',').map(Number), original.palette.indexOf(b)]),
    anchors: original.anchors.map((a) => (a.kind === 'path' ? shift(a) : a)),
  }, blocks);

  const r1 = draft.apply(change);
  assert.equal(r1.changed, true);
  assert.equal(r1.cells.length, change.cells.length);
  for (const c of r1.cells) {
    const was = oldKeys.has(key(c.pos)), is = newKeys.has(key(c.pos));
    assert.deepEqual([c.before, c.after], [was ? 'block.stone' : null, is ? 'block.stone' : null], key(c.pos));
  }
  assert.deepEqual(r1.anchors.map((a) => a.id).sort(), ['path.end', 'path.start']);
  assert.deepEqual(r1.anchors.find((a) => a.id === 'path.start'), { id: 'path.start', before: { kind: 'path', pos: [14, 1, 11] }, after: { kind: 'path', pos: [14, 1, 12] } });
  assert.deepEqual(draft.toPlace(), expected, 'nach dem Versetzen');
  assert.equal(draft.dirty, true);
  assert.equal(draft.canUndo, true);

  const r2 = draft.undo();
  assert.equal(r2.changed, true);
  assert.deepEqual(r2.cells.map((c) => [key(c.pos), c.before, c.after]), r1.cells.map((c) => [key(c.pos), c.after, c.before]), 'Rücknahme meldet die Gegenrichtung');
  assert.deepEqual(draft.toPlace(), original, 'nach dem Zurücknehmen');
  assert.equal(draft.dirty, false, 'zurück auf dem Ausgangsstand');
  assert.equal(draft.canRedo, true);

  const r3 = draft.redo();
  assert.deepEqual(r3, r1, 'Wiederholen meldet dieselben Stellen wie das Anwenden');
  assert.deepEqual(draft.toPlace(), expected, 'nach dem Wiederholen');
  assert.equal(draft.canRedo, false);

  draft.markSaved();
  assert.equal(draft.dirty, false);
  draft.undo();
  assert.equal(draft.dirty, true, 'Rücknahme hinter den gesicherten Stand');
  draft.redo();
  assert.equal(draft.dirty, false);
  assert.deepEqual(validatePlace(draft.toPlace(), blocks), expected, 'toPlace besteht validatePlace');
});

test('Entwurf: Wirkungslose Änderung, Verlauf, Luftzelle, Palette und unabhängige Kopie', () => {
  const { place } = edgePlace();
  const draft = createDraft(place, blocks);
  const none = draft.apply({ cells: [{ pos: [1, 0, 0], blockId: 'block.plank' }], anchors: [{ id: 'door', kind: 'door', pos: [1, 1, 0] }] });
  assert.deepEqual(none, { changed: false, cells: [], anchors: [] }, 'Änderung ohne Wirkung');
  assert.equal(draft.canUndo, false, 'landet nicht im Verlauf');
  assert.deepEqual(draft.apply({}), none);

  // ausdrückliche Luft vs. entfernen
  let r = draft.apply({ cells: [{ pos: [2, 1, 0], blockId: 'block.air' }, { pos: [0, 1, 0], blockId: null }] });
  assert.deepEqual(r.cells, [
    { pos: [2, 1, 0], before: null, after: 'block.air' },
    { pos: [0, 1, 0], before: 'block.air', after: null },
  ]);
  assert.equal(draft.blockAt([2, 1, 0]), 'block.air');
  assert.equal(draft.blockAt([0, 1, 0]), null);

  // neue Blockkennung erweitert die Palette; unbenutzte Einträge fallen weg, Luft bleibt vorn
  draft.apply({ cells: [0, 1, 2].map((x) => ({ pos: [x, 0, 0], blockId: 'block.stone' })) });
  let out = draft.toPlace();
  assert.deepEqual(out.palette, ['block.air', 'block.stone'], 'Planke unbenutzt, Stein neu');
  assert.deepEqual(out.cells, [[0, 0, 0, 1], [1, 0, 0, 1], [2, 0, 0, 1], [2, 1, 0, 0]]);
  draft.apply({ cells: [{ pos: [2, 1, 0], blockId: null }] });
  assert.deepEqual(draft.toPlace().palette, ['block.air', 'block.stone'], 'block.air bleibt an Stelle 0, auch unbenutzt');

  // Rücknahme, dann neue Änderung: Wiederholen ist leer
  draft.undo();
  assert.equal(draft.canRedo, true);
  draft.apply({ cells: [{ pos: [1, 1, 0], blockId: 'block.grass' }] });
  assert.equal(draft.canRedo, false, 'neue Änderung leert Wiederholen');
  assert.deepEqual(draft.redo(), { changed: false, cells: [], anchors: [] });

  // Anker setzen, versetzen, entfernen
  r = draft.apply({ anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [0, 1, 0] }, { id: 'door', kind: 'door', pos: null }] });
  assert.deepEqual(r.anchors, [
    { id: 'spawn.1', before: null, after: { kind: 'spawn', pos: [0, 1, 0] } },
    { id: 'door', before: { kind: 'door', pos: [1, 1, 0] }, after: null },
  ]);
  assert.deepEqual(draft.toPlace().anchors, [{ id: 'spawn.1', kind: 'spawn', pos: [0, 1, 0] }]);
  draft.undo();
  assert.deepEqual(draft.anchor('door'), { id: 'door', kind: 'door', pos: [1, 1, 0] });
  assert.equal(draft.anchor('spawn.1'), null);

  // unabhängige Kopie
  out = draft.toPlace();
  out.cells.length = 0; out.anchors[0].pos[0] = 2; out.palette.push('x'); out.size[0] = 99;
  assert.notDeepEqual(draft.toPlace(), out);
  assert.ok(draft.toPlace().cells.length > 0);
  assert.deepEqual(draft.size, [3, 2, 1]);
  validatePlace(draft.toPlace(), blocks);
  // Eingabe-Ort bleibt unberührt
  assert.deepEqual(place, edgePlace().place);
});

test('Entwurf: ungültige Änderungen werden abgelehnt, der Entwurf bleibt unverändert', () => {
  const draft = createDraft(edgePlace().place, blocks);
  draft.apply({ cells: [{ pos: [1, 1, 0], blockId: 'block.stone' }] });
  const before = draft.toPlace();
  const cases = [
    [{ cells: [{ pos: [0, 1, 0], blockId: 'block.stone' }, { pos: [3, 0, 0], blockId: 'block.stone' }] }, 'cells[1].pos', 'out_of_size'],
    [{ cells: [{ pos: [0, -1, 0], blockId: null }] }, 'cells[0].pos', 'out_of_size'],
    [{ cells: [{ pos: [0, 0], blockId: null }] }, 'cells[0].pos', 'bad_cell'],
    [{ cells: [{ pos: [0, 1, 0], blockId: 'block.stone' }, { pos: [2, 1, 0], blockId: 'block.lava' }] }, 'cells[1].blockId', 'unknown_block'],
    [{ cells: [{ pos: [0, 1, 0], blockId: 'block.stone' }, { pos: [0, 1, 0], blockId: 'block.plank' }] }, 'cells[1].pos', 'duplicate_pos'],
    [{ cells: [{ pos: [0, 1, 0], blockId: 'block.stone' }], anchors: [{ id: 'door', kind: 'door', pos: [1, 2, 0] }] }, 'anchors[0].pos', 'out_of_size'],
    [{ anchors: [{ id: 'x', kind: 'portal', pos: [0, 0, 0] }] }, 'anchors[0].kind', 'unknown_kind'],
    [{ anchors: [{ id: 'door', kind: 'door', pos: [0, 1, 0] }, { id: 'door', kind: 'door', pos: null }] }, 'anchors[1].id', 'duplicate_anchor'],
    [{ cells: 'nein' }, 'cells', 'bad_cell'],
    [null, 'change', 'bad_change'],
  ];
  for (const [change, field, reason] of cases) {
    const err = rejects(() => draft.apply(change), field, reason);
    if (reason === 'unknown_block') assert.equal(err.blockId, 'block.lava');
    assert.deepEqual(draft.toPlace(), before, `${field}: Entwurf unverändert`);
    assert.equal(draft.canRedo, false);
  }
  draft.undo();
  assert.deepEqual(draft.toPlace(), validatePlace(edgePlace().place, blocks), 'der Verlauf enthält nur die gültige Änderung');
  assert.equal(draft.canUndo, false);
  rejects(() => createDraft({ ...edgePlace().place, palette: ['block.air', 'block.lava'] }, blocks), 'palette[1]', 'unknown_block');
});

test('Entwurf ohne Blocktabelle: Ausgangskennungen bekannt, neue nur nach Schreibweise', () => {
  const draft = createDraft(edgePlace().place);
  assert.equal(draft.apply({ cells: [{ pos: [0, 1, 0], blockId: 'block.stone' }] }).changed, true);
  rejects(() => draft.apply({ cells: [{ pos: [1, 1, 0], blockId: 'Stein' }] }), 'cells[0].blockId', 'unknown_block');
});

// ---------------------------------------------------------------------------
// Helfer
// ---------------------------------------------------------------------------
test('Helfer: Ortszelle ↔ Weltposition, Anker und Zellen in Weltkoordinaten', () => {
  const { origin, place, expect } = edgePlace();
  assert.deepEqual(placeToWorld(origin, place.anchors[0].pos), expect.void.anchor.world);
  assert.deepEqual(worldToPlace(origin, [16, 1, 0]), [1, 1, 0]);
  assert.deepEqual(placeAnchors(place, origin), [{ placeId: 'test.edge', id: 'door', kind: 'door', pos: [16, 1, 0] }]);
  const cells = placeCells(validatePlace(place, blocks), origin);
  assert.deepEqual(cells.map((c) => [c.pos, c.blockId]), [[[15, 0, 0], 'block.plank'], [[16, 0, 0], 'block.plank'], [[17, 0, 0], 'block.plank'], [[15, 1, 0], 'block.air']]);
  for (const e of expect.void.blocks.filter((b) => cells.some((c) => key(c.pos) === key(b.pos)))) {
    assert.equal(cells.find((c) => key(c.pos) === key(e.pos)).blockId, e.blockId);
  }
  assert.equal(PF.inSize([3, 2, 1], [2, 1, 0]), true);
  assert.equal(PF.inSize([3, 2, 1], [3, 1, 0]), false);
  assert.equal(PF.comparePos([5, 0, 1], [0, 1, 0]) < 0, true);
});

// ---------------------------------------------------------------------------
// Weidenhang
// ---------------------------------------------------------------------------
const W = validatePlace(hof2, realBlocks);
const WM = cellMap(W);
const SOLID2 = new Set(realBlocks.list.filter((b) => b.solid).map((b) => b.id));
const at = (x, y, z) => WM.get(`${x},${y},${z}`) ?? null;      // null = keine Zelle (Gelände)
/** Fest im Ort? Fehlende Zellen ab y = 1 sind auf dem Hofplateau Luft, auf y = 0 die Grasdecke. */
const solidAt = (x, y, z) => { const b = at(x, y, z); return b === null ? y <= 0 : SOLID2.has(b); };
/** Freies Bodenfeld: fester Grund auf y = 0, Fuß- und Kopfhöhe (y = 1, 2) frei. */
const standable = (x, z) => x >= 0 && z >= 0 && x < W.size[0] && z < W.size[2] && solidAt(x, 0, z) && !solidAt(x, 1, z) && !solidAt(x, 2, z);
const anchor = (id) => W.anchors.find((a) => a.id === id);
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function bfs(from, ok) {
  const seen = new Set([`${from[0]},${from[1]}`]);
  const queue = [from];
  while (queue.length) {
    const [x, z] = queue.shift();
    for (const [dx, dz] of N4) {
      const k = `${x + dx},${z + dz}`;
      if (!seen.has(k) && ok(x + dx, z + dz)) { seen.add(k); queue.push([x + dx, z + dz]); }
    }
  }
  return seen;
}

test('Weidenhang: besteht die Prüfung, passt in [48,24,48], bei jedem Laden identisch', async () => {
  assert.equal(W.id, 'weidenhang');
  assert.ok(W.size.every((n, i) => n <= [48, 24, 48][i]), `Größe ${W.size}`);
  assert.deepEqual(HOF.WEIDENHANG_ORIGIN, [-16, 19, -16]);
  assert.deepEqual(validatePlace(hof2, realBlocks), W);
  assert.deepEqual(hof2.cells, W.cells, 'Modul liefert schon die Normalform');
  assert.ok(Object.isFrozen(hof2) && Object.isFrozen(hof2.cells[0]), 'Ortsdaten sind eingefroren');
  const again = (await import(`${mod('glimmer/content/places/weidenhang.js')}?neu=1`)).default;
  assert.notEqual(again, hof2);
  assert.deepEqual(again, hof2, 'neu ausgewertetes Modul liefert denselben Ort');
  assert.ok(W.palette.every((b) => Object.hasOwn(realBlocks.index, b)));
  // Alle Zellen liegen auf der Plateau-Fläche (Umkreis 28 um 0,0) beim Ursprung
  const o = HOF.WEIDENHANG_ORIGIN;
  for (const [x, , z] of W.cells) assert.ok(Math.hypot(o[0] + x, o[2] + z) <= 28, `Zelle ${x},${z} liegt auf dem Hofplateau`);
});

test('Weidenhang: zehn Anker, Startplätze und Tür frei, Weg durchgehend, Tür vom Spawn erreichbar', () => {
  assert.deepEqual(W.anchors.map((a) => [a.id, a.kind]), [['bed.1', 'path'], ['bed.2', 'path'], ['brook', 'path'], ['crate', 'path'], ['door', 'door'],
    ['path.end', 'path'], ['path.start', 'path'], ['spawn.1', 'spawn'], ['spawn.2', 'spawn'], ['trough', 'path']]);

  const s1 = anchor('spawn.1').pos, s2 = anchor('spawn.2').pos, door = anchor('door').pos;
  for (const p of [s1, s2]) {
    assert.equal(p[1], 1, 'Spawn auf lokal y = 1');
    assert.ok(standable(p[0], p[2]), `Spawn ${p} steht frei auf festem Grund`);
    assert.equal(at(p[0], 0, p[2]) === null || at(p[0], 0, p[2]) === 'block.grass', true, 'Spawn im Freien auf Wiese');
    for (let y = 3; y < W.size[1]; y++) assert.equal(solidAt(p[0], y, p[2]), false, `Spawn ${p} unter freiem Himmel`);
  }
  assert.equal(Math.abs(s1[0] - s2[0]) + Math.abs(s1[2] - s2[2]), 2, 'Spawns zwei Zellen auseinander');

  assert.equal(door[1], 1);
  assert.ok(standable(door[0], door[2]), 'Tür frei auf Fuß- und Kopfhöhe');
  assert.equal(solidAt(door[0], 3, door[2]), true, 'Tür ist 2 hoch (Sturz darüber)');
  assert.ok(solidAt(door[0] - 1, 1, door[2]) && solidAt(door[0] + 1, 1, door[2]), 'Tür ist 1 breit');

  // Innenraum: hinter der Tür mindestens 3 Zellen lichte Höhe, darüber Dach
  const inside = [door[0], door[2] - 1];
  let clear = 0;
  while (!solidAt(inside[0], 1 + clear, inside[1])) clear++;
  assert.ok(clear >= 3, `lichte Höhe ${clear}`);
  assert.equal(at(inside[0], 1 + clear, inside[1]) !== null, true, 'Dach über dem Innenraum');
  const room = bfs(inside, (x, z) => standable(x, z) && at(x, 0, z) === 'block.plank');
  assert.ok(room.size >= 9, `Innenraum begehbar (${room.size} Felder)`);
  assert.ok(room.has(`${door[0]},${door[2]}`), 'Innenraum hängt an der Tür');

  // Hofweg: Stein in der Bodenlage, durchgehend von path.start bis path.end, endet am Rand
  const ps = anchor('path.start').pos, pe = anchor('path.end').pos;
  const isPath = (x, z) => at(x, 0, z) === 'block.stone';
  assert.ok(isPath(ps[0], ps[2]) && isPath(pe[0], pe[2]), 'Anker liegen auf dem Weg');
  assert.equal(ps[1], 1); assert.equal(pe[1], 1);
  const way = bfs([ps[0], ps[2]], isPath);
  assert.ok(way.has(`${pe[0]},${pe[2]}`), 'Weg durchgehend');
  assert.equal(way.size, W.cells.filter((c) => c[1] === 0 && W.palette[c[3]] === 'block.stone').length, 'alle Wegsteine gehören zum Weg');
  assert.equal(pe[0], 31, 'Weg endet am Rand von Fassung 1, dort beginnt der Zugang zum Stollen');
  assert.equal(Math.abs(ps[0] - door[0]) + Math.abs(ps[2] - door[2]), 1, 'Weg beginnt an der Haustür');

  // Erreichbarkeit über freie Bodenfelder
  for (const s of [s1, s2]) {
    const reach = bfs([s[0], s[2]], standable);
    assert.ok(reach.has(`${door[0]},${door[2]}`), `Tür von ${s} erreichbar`);
    assert.ok(reach.has(`${pe[0]},${pe[2]}`), 'Wegende erreichbar');
  }

  // Beet: Grasfläche mit Rahmen
  const grass = W.cells.filter((c) => c[1] === 0 && W.palette[c[3]] === 'block.grass');
  assert.ok(grass.length >= 9, 'Beetfläche vorhanden');

  // Weltkoordinaten beim Ursprung
  const world = placeAnchors(W, HOF.WEIDENHANG_ORIGIN);
  assert.deepEqual(world.find((a) => a.id === 'spawn.1').pos, [-3, 20, -3]);
  assert.ok(world.every((a) => a.pos[1] === 20), 'alle Anker auf Standhöhe 20 über dem Plateau');
});

test('Reinheit: Module laden ohne DOM und importieren nur innerhalb von glimmer/', () => {
  const root = path.join(APPS, 'glimmer');
  for (const rel of ['place-format.js', 'builder/draft.js', 'content/places/weidenhang.js']) {
    const file = path.join(root, rel);
    const src = fs.readFileSync(file, 'utf8');
    for (const [, spec] of src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)) {
      assert.ok(spec.startsWith('.'), `${rel}: nur relative Importe (${spec})`);
      const target = path.resolve(path.dirname(file), spec);
      assert.ok(target.startsWith(root + path.sep), `${rel}: Import ${spec} bleibt in glimmer/`);
    }
    assert.doesNotMatch(src, /\b(document|window|indexedDB|localStorage)\b/, `${rel}: keine Browser-Abhängigkeit`);
  }
  assert.equal(typeof globalThis.document, 'undefined');
});
