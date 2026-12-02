// draft.js — Glimmertal-Baumeister: bearbeitbarer Ortsentwurf mit rücknehmbaren Änderungen.
//
// Rein: importiert nur place-format.js, kein DOM. Läuft in Node. Eigentümer: Baumeister (B). Vertrag: technik.md 8.8.
//
// Öffentlich:
//   createDraft(place, blocks?) → draft
//     draft.apply(change) → result      change = { cells?: [{ pos, blockId | null }…], anchors?: [{ id, kind, pos | null }…] }
//     draft.undo() → result · draft.redo() → result
//     draft.canUndo, draft.canRedo       boolean (Eigenschaften)
//     draft.toPlace() → PlaceV1          unabhängige, normalisierte Kopie; besteht validatePlace
//     draft.dirty · draft.markSaved()    „seit dem letzten Sichern geändert“; Rücknahme bis zum gesicherten Stand ⇒ sauber
//     draft.id · draft.size · draft.blockAt(pos) → blockId | null · draft.anchor(id) → { id, kind, pos } | null
//   result = { changed, cells: [{ pos, before, after }…], anchors: [{ id, before, after }…] }
//     Zellen: before/after = blockId oder null (keine Zelle, Untergrund) · Anker: { kind, pos } oder null
//     Genau diese Stellen muss der Editor in seiner Weltkopie nachziehen.
//
// Regeln: `blockId: null` entfernt die Zelle, 'block.air' setzt eine ausdrückliche Luftzelle. Eine neue Blockkennung
// erweitert die Palette, toPlace() räumt unbenutzte Einträge auf und hält block.air an Stelle 0. Eine Änderung ohne
// Wirkung kommt nicht in den Verlauf und lässt „Wiederholen“ stehen; jede wirksame Änderung leert „Wiederholen“.
// Ungültige Änderungen werfen PlaceError (field, reason) und lassen den Entwurf unverändert.
// Mit `blocks` (Blocktabelle { index }) wird der Ausgangsort voll geprüft und jede Blockkennung gegen die Tabelle
// abgeglichen. Ohne `blocks` gelten die Kennungen des Ausgangsorts als bekannt, neue nur nach ihrer Schreibweise.

import { validatePlace, PlaceError, ANCHOR_KINDS, comparePos, posKey, inSize, isId } from '../place-format.js';

/** Höchstzahl rücknehmbarer Schritte. */
export const HISTORY_LIMIT = 500;

const BLOCK_ID = /^block\.[a-z0-9_-]+(\.[a-z0-9_-]+)*$/;
const isInt = (v) => Number.isInteger(v);
const samePos = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const sameAnchor = (a, b) => (a === null || b === null ? a === b : a.kind === b.kind && samePos(a.pos, b.pos));
const copyAnchor = (a) => (a === null ? null : { kind: a.kind, pos: [...a.pos] });
const fail = (field, reason, text, extra) => { throw new PlaceError(field, reason, text, extra); };

export function createDraft(place, blocks) {
  const own = Array.isArray(place?.palette) ? place.palette.filter((b) => typeof b === 'string') : [];
  const start = validatePlace(place, blocks || { index: Object.fromEntries(own.map((b, i) => [b, i])) });
  const known = blocks ? (b) => Object.hasOwn(blocks.index, b) : (b) => start.palette.includes(b) || BLOCK_ID.test(b);

  const { id, size } = start;
  const palette = [...start.palette];                  // wächst nur; toPlace() filtert
  const cells = new Map();                             // 'x,y,z' → blockId
  const anchors = new Map();                           // id → { kind, pos }
  for (const [x, y, z, p] of start.cells) cells.set(posKey([x, y, z]), start.palette[p]);
  for (const a of start.anchors) anchors.set(a.id, { kind: a.kind, pos: a.pos });

  const undoStack = [];                                // [{ serial, cells, anchors }] mit before/after
  const redoStack = [];
  let serial = 0;
  let savedSerial = 0;

  const top = () => (undoStack.length ? undoStack[undoStack.length - 1].serial : 0);

  /** Prüft eine Änderung vollständig, ohne etwas zu ändern → { cells, anchors } mit wirksamen Einträgen. */
  function plan(change) {
    if (change === null || typeof change !== 'object' || Array.isArray(change)) fail('change', 'bad_change', 'Änderung muss ein Objekt sein');
    const inCells = change.cells ?? [];
    const inAnchors = change.anchors ?? [];
    if (!Array.isArray(inCells)) fail('cells', 'bad_cell', 'cells muss eine Liste sein');
    if (!Array.isArray(inAnchors)) fail('anchors', 'bad_anchor', 'anchors muss eine Liste sein');

    const out = { cells: [], anchors: [] };
    const seen = new Set();
    inCells.forEach((c, i) => {
      const field = `cells[${i}]`;
      const pos = c?.pos;
      if (!Array.isArray(pos) || pos.length !== 3 || !pos.every(isInt)) fail(`${field}.pos`, 'bad_cell', 'Position muss [x,y,z] aus ganzen Zahlen sein');
      if (!inSize(size, pos)) fail(`${field}.pos`, 'out_of_size', `Position ${posKey(pos)} liegt außerhalb der Größe ${size.join('×')}`);
      const key = posKey(pos);
      if (seen.has(key)) fail(`${field}.pos`, 'duplicate_pos', `Position ${key} kommt in der Änderung doppelt vor`);
      seen.add(key);
      const after = c.blockId ?? null;
      if (after !== null && (typeof after !== 'string' || !known(after))) {
        fail(`${field}.blockId`, 'unknown_block', `unbekannte Blockkennung „${after}“`, { blockId: after });
      }
      const before = cells.get(key) ?? null;
      if (before !== after) out.cells.push({ pos: [pos[0], pos[1], pos[2]], before, after });
    });

    const seenA = new Set();
    inAnchors.forEach((a, i) => {
      const field = `anchors[${i}]`;
      if (a === null || typeof a !== 'object') fail(field, 'bad_anchor', 'Anker muss ein Objekt { id, kind, pos } sein');
      if (!isId(a.id)) fail(`${field}.id`, 'bad_anchor', 'Anker-ID fehlt oder ist ungültig');
      if (seenA.has(a.id)) fail(`${field}.id`, 'duplicate_anchor', `Anker „${a.id}“ kommt in der Änderung doppelt vor`);
      seenA.add(a.id);
      let after = null;
      if (a.pos !== null && a.pos !== undefined) {
        if (!ANCHOR_KINDS.includes(a.kind)) fail(`${field}.kind`, 'unknown_kind', `unbekannte Ankerart ${JSON.stringify(a.kind ?? null)}`);
        if (!Array.isArray(a.pos) || a.pos.length !== 3 || !a.pos.every(isInt)) fail(`${field}.pos`, 'bad_anchor', 'Ankerposition muss [x,y,z] aus ganzen Zahlen sein');
        if (!inSize(size, a.pos)) fail(`${field}.pos`, 'out_of_size', `Anker „${a.id}“ bei ${posKey(a.pos)} liegt außerhalb der Größe`);
        after = { kind: a.kind, pos: [a.pos[0], a.pos[1], a.pos[2]] };
      }
      const before = copyAnchor(anchors.get(a.id) ?? null);
      if (!sameAnchor(before, after)) out.anchors.push({ id: a.id, before, after });
    });
    return out;
  }

  /** Setzt einen Schritt in Richtung `to` ('after' oder 'before') um und liefert das Ergebnis für den Editor. */
  function run(step, to) {
    const from = to === 'after' ? 'before' : 'after';
    for (const c of step.cells) {
      const v = c[to];
      if (v === null) cells.delete(posKey(c.pos));
      else {
        if (!palette.includes(v)) palette.push(v);
        cells.set(posKey(c.pos), v);
      }
    }
    for (const a of step.anchors) {
      if (a[to] === null) anchors.delete(a.id);
      else anchors.set(a.id, copyAnchor(a[to]));
    }
    return {
      changed: true,
      cells: step.cells.map((c) => ({ pos: [...c.pos], before: c[from], after: c[to] })),
      anchors: step.anchors.map((a) => ({ id: a.id, before: copyAnchor(a[from]), after: copyAnchor(a[to]) })),
    };
  }

  const none = () => ({ changed: false, cells: [], anchors: [] });

  const draft = {
    id,
    get size() { return [...size]; },
    get canUndo() { return undoStack.length > 0; },
    get canRedo() { return redoStack.length > 0; },
    get dirty() { return top() !== savedSerial; },
    markSaved() { savedSerial = top(); },

    blockAt(pos) { return cells.get(posKey(pos)) ?? null; },
    anchor(anchorId) {
      const a = anchors.get(anchorId);
      return a ? { id: anchorId, kind: a.kind, pos: [...a.pos] } : null;
    },

    apply(change) {
      const step = plan(change);
      if (!step.cells.length && !step.anchors.length) return none();
      step.serial = ++serial;
      const result = run(step, 'after');
      undoStack.push(step);
      if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
      redoStack.length = 0;
      return result;
    },
    undo() {
      const step = undoStack.pop();
      if (!step) return none();
      redoStack.push(step);
      return run(step, 'before');
    },
    redo() {
      const step = redoStack.pop();
      if (!step) return none();
      undoStack.push(step);
      return run(step, 'after');
    },

    toPlace() {
      const used = new Set(cells.values());
      const pal = palette.filter((b, i) => i === 0 || used.has(b));
      const index = new Map(pal.map((b, i) => [b, i]));
      const outCells = [];
      for (const [key, b] of cells) {
        const [x, y, z] = key.split(',').map(Number);
        outCells.push([x, y, z, index.get(b)]);
      }
      outCells.sort(comparePos);
      const outAnchors = [...anchors.keys()].sort().map((aid) => ({ id: aid, kind: anchors.get(aid).kind, pos: [...anchors.get(aid).pos] }));
      return { format: start.format, id, size: [...size], palette: pal, cells: outCells, anchors: outAnchors };
    },
  };
  return draft;
}
