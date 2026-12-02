// index.mjs — gemeinsame Prüfdaten für Glimmertal in Node laden. Keine Abhängigkeiten.
//
//   import { testBlocks, edgePlace, actionsScript, checkpointFor } from '../fixtures/index.mjs';
//   import { hofprobe, probePlace, hofprobeCheckpoint } from '../fixtures/index.mjs';      Hofprobe 1K (technik.md 10)
//
// Die Formen entsprechen technik.md, Abschnitte 2 und 8. Jeder Aufruf liefert eine frische, unabhängige Kopie.

import fs from 'node:fs';
import path from 'node:path';

export const FIXTURES = import.meta.dirname;
export const loadJson = (name) => JSON.parse(fs.readFileSync(path.join(FIXTURES, name), 'utf8'));

/** Blocktabelle der ersten Bauprobe: { list: [def…], index: { [id]: n } } – dieselbe Form wie createBlocks() aus content/blocks.js. */
export function testBlocks() {
  const list = loadJson('blocks-v1.json').blocks;
  return { list, index: Object.fromEntries(list.map((def, i) => [def.id, i])) };
}

/** Der Ort über zwei Teilstücke: { origin, place, worlds: { void, hof }, expect }. */
export const edgePlace = () => loadJson('place-edge-v1.json');

/** Die Folge konkurrierender und wiederholter Bauwünsche samt erwarteten Ergebnissen. */
export const actionsScript = () => loadJson('actions-v1.json');

/**
 * Ein vollständiger Zwischenstand (Checkpoint, technik.md Abschnitt 8.4) zur Aktionsfolge: leere Prüfwelt, Testort,
 * zwei Figuren und ihr Material. Damit lassen sich createWorld und createSimulation ohne weitere Vorbereitung starten.
 */
export function checkpointFor(script = actionsScript(), edge = edgePlace()) {
  const meta = edge.worlds[script.world];
  return {
    format: 1,
    generator: meta.generator,
    worldId: 'w-test-0001',
    seed: meta.seed,
    bounds: meta.bounds,
    rev: 0,
    places: [{ origin: edge.origin, place: edge.place }],
    blockEdits: [],
    actors: script.actors,
    clock: { tick: 0 },
    records: { inventory: script.inventory },
    lastActions: {},
  };
}

/** Hofprobe 1K (technik.md 10): Testort, Figuren, Aktionsfolge, gesperrte Fälle, Beispiele für HUD und Darstellung. */
export const hofprobe = () => loadJson('hofprobe-v1.json');

/** Testort der Hofprobe als PlaceV1: boxes der Reihe nach füllen (spätere überschreiben), Zellen nach y, z, x. */
export function probePlace(fix = hofprobe()) {
  const { id, size, palette, boxes, anchors } = fix.place;
  const grid = new Map();
  for (const [from, to, blockId] of boxes) {
    for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) for (let x = from[0]; x <= to[0]; x++) grid.set(`${x},${y},${z}`, palette.indexOf(blockId));
  }
  const cells = [...grid].map(([key, p]) => [...key.split(',').map(Number), p]).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  return { format: 1, id, size: [...size], palette: [...palette], cells, anchors: anchors.map((a) => ({ id: a.id, kind: a.kind, pos: [...a.pos] })) };
}

/** Zwischenstand zur Aktionsfolge der Hofprobe. locked: true lässt ability und story weg (reguläre Welt, Fälle in fix.locked). */
export function hofprobeCheckpoint(fix = hofprobe(), { locked = false } = {}) {
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const records = { inventory: copy(fix.inventory) };
  if (!locked) Object.assign(records, copy(fix.records));
  return {
    format: 1,
    generator: fix.world.generator,
    worldId: 'w-hofprobe-0001',
    seed: fix.world.seed,
    bounds: copy(fix.world.bounds),
    rev: 0,
    places: [{ origin: [...fix.origin], place: probePlace(fix) }],
    blockEdits: [],
    actors: copy(fix.actors),
    clock: { tick: 0 },
    records,
    lastActions: {},
  };
}
