// 6fin-fixture.mjs — Glimmertal 6FIN: gemeinsame Szene für die reinen Prüfungen und die Testseite des Finales.
// Musterwelt 0.8 aus 4I mit der Ortsauflage himmelsinseln am Standardursprung, Dämmermoor als abgeschlossener Vorgänger.
import { baseRules, createSimulation } from '../../../../../assets/js/os/store/apps/glimmer/sim/actions.js';
import { travelUse, validateChapter, withStory } from '../../../../../assets/js/os/store/apps/glimmer/sim/story.js';
import { blockTable, WORLD } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { decodeWorld, encodeWorld } from '../../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { placeAnchors, validatePlace } from '../../../../../assets/js/os/store/apps/glimmer/place-format.js';
import * as physics from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import chapter from '../../../../../assets/js/os/store/apps/glimmer/content/chapters/finale.js';
import lindhain, { LINDHAIN_ORIGIN } from '../../../../../assets/js/os/store/apps/glimmer/content/places/lindhain.js';
import place, { HIMMELSINSELN_ORIGIN } from '../../../../../assets/js/os/store/apps/glimmer/content/places/himmelsinseln.js';

export { chapter, place, HIMMELSINSELN_ORIGIN };
export const sample = '../../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world';
export const blocks = blockTable();
export const stations = Object.fromEntries(placeAnchors(place, HIMMELSINSELN_ORIGIN).map(({ id, pos }) => [id, pos]));
export const anchor = (placeId, id) => (placeId === place.id ? stations[id] ?? null : null);
const previous = { format: 2, id: chapter.requires, steps: [{ id: 'frei', next: null }] };
export const chapters = [previous, chapter];
export const rules = withStory(baseRules, chapters, { anchor });
const codec = { blocks, validatePlace };
validateChapter(chapter, { ...codec, places: [{ origin: HIMMELSINSELN_ORIGIN, place }, { origin: LINDHAIN_ORIGIN, place: lindhain }] });

export const read = (file) => decodeWorld(file, codec);
export const save = (state) => encodeWorld(state);
export const bySlot = (state) => Object.values(state.actors).sort((a, b) => a.slot - b.slot);

/** Stand am Kapitelbeginn: Ort eingesetzt, Vorgänger beendet, Figur 1 trägt zwei Stoff (cloth = false: ohne Stoff). */
export function sceneState(file, peaceful, { unlocked = true, cloth = true } = {}) {
  const state = read(file);
  state.places.push({ origin: [...HIMMELSINSELN_ORIGIN], place: JSON.parse(JSON.stringify(place)) });
  state.records.story[previous.id] = { step: unlocked ? 'frei' : 'start', done: [] };
  state.records.story[chapter.id] = { step: 'start', done: [] };   // ohne Dorf: nach dem Auftakt (Korrekturen G4)
  state.records.storySettings = { main: { peaceful } };
  delete state.records.thread;
  if (cloth) {
    const first = bySlot(state)[0].id;
    state.records.inventory[first].items['item.cloth'] = 2;
  }
  for (const actor of bySlot(state)) {
    actor.pos = [22.5 + actor.slot, 20, -18.5];
    actor.yaw = 0;
    actor.pitch = 0;
  }
  return state;
}

export function scene(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  return { world, sim: createSimulation({ world, state, rules, physics, config: WORLD.config }) };
}

/** Fußpunkte zweier Figuren an einem Anker: Mitte der Zelle, die zweite um dx versetzt. */
export function standAt(id, slot, spread = 0.9) {
  const [x, y, z] = stations[id];
  return [x + 0.5 + (slot === 1 ? -spread / 2 : spread / 2), y, z + 0.5];
}

/** „Benutzen“ am Korb wie in der Partie. */
export const useAt = (cell, records) => travelUse(chapters, cell, { records, anchor });

/** Ziel des Glimmerfadens für den Schritt vereint: die Seite des Herzblocks zum Kronenplatz, dort trifft ihn der Blick. */
export const heartTarget = () => [stations.herz[0] + 0.5, stations.herz[1] + 0.5, stations.herz[2] + 1.02];
