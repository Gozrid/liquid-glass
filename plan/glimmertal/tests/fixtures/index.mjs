// index.mjs — gemeinsame Prüfdaten für Glimmertal in Node laden. Keine Abhängigkeiten.
//
//   import { testBlocks, edgePlace, actionsScript, checkpointFor } from '../fixtures/index.mjs';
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
