// ausgewichen.mjs — alter Hof mit Bauten an jedem Platz der Geschichte: Altwald und alle vier Gebiete stehen woanders als in neuen Welten.
//
// movedWorld() → Checkpoint auf heutigem Inhaltsstand, Kapitel prolog am Anfang
// atStart(checkpoint, chapterId) → Kopie, in der dieses Kapitel draußen beginnt und alle davor fertig sind: Schritt start, das Gespräch im Dorf
//   (auftakt, Korrekturen G4) ist geführt. Prolog und Folgejahr haben kein start und stehen am ersten Schritt
import { mod } from '../lib.mjs';
import { legacyFarm, load } from './saves/4p-hof.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { upgradeContent } = await import(mod('glimmer/save/migrations.js'));
const { applyDeltas } = await import(mod('glimmer/state.js'));
const { REGIONS, STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
export const ORDER = ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale', 'folgejahr'];

export function movedWorld() {
  const old = legacyFarm();
  // je eine Reihe quer durch den Platz: Ein Schritt zur Seite reicht dem Ort nicht
  const built = new Map(old.blockEdits.map((e) => [e.pos.join(), e]));
  for (const { origin: [x, y, z], place: { size: [w, , d] } } of REGIONS) {
    for (let i = 0; i < d; i += 4) { const pos = [x + (w >> 1), y, z + i]; built.set(pos.join(), { pos, blockId: 'block.plank' }); }
  }
  old.blockEdits = [...built.values()];
  const before = load(encodeWorld(old));
  return load(encodeWorld(applyDeltas(before, [upgradeContent(before)])));
}

export function atStart(checkpoint, chapterId) {
  const state = structuredClone(checkpoint);
  for (const id of ORDER.slice(0, ORDER.indexOf(chapterId) + 1)) {
    const { steps } = STORY_CHAPTERS[id], at = Math.max(0, steps.findIndex((s) => s.id === 'start'));
    state.records.story[id] = id === chapterId ? { step: steps[at].id, done: steps.slice(0, at).map((s) => s.id) } : { step: steps.at(-1).id, done: steps.slice(0, -1).map((s) => s.id) };
  }
  return state;
}
