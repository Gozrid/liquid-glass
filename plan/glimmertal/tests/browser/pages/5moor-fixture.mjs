import { baseRules, createSimulation } from '../../../../../assets/js/os/store/apps/glimmer/sim/actions.js';
import { validateChapter, withStory } from '../../../../../assets/js/os/store/apps/glimmer/sim/story.js';
import { blockTable, WORLD } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { decodeWorld, encodeWorld } from '../../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { placeAnchors, validatePlace } from '../../../../../assets/js/os/store/apps/glimmer/place-format.js';
import * as physics from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import chapter from '../../../../../assets/js/os/store/apps/glimmer/content/chapters/daemmermoor.js';
import lindhain, { LINDHAIN_ORIGIN } from '../../../../../assets/js/os/store/apps/glimmer/content/places/lindhain.js';
import weidenhang from '../../../../../assets/js/os/store/apps/glimmer/content/places/weidenhang.js';
import place, { DAEMMERMOOR_ORIGIN } from '../../../../../assets/js/os/store/apps/glimmer/content/places/daemmermoor.js';

export const sample = '../../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world';
export const blocks = blockTable();
export const stations = Object.fromEntries(placeAnchors(place, DAEMMERMOOR_ORIGIN).map(({ id, pos }) => [id, pos]));
export const anchor = (placeId, id) => placeId === place.id ? stations[id] : null;
const previous = { format: 2, id: chapter.requires, steps: [{ id: 'frei', next: null }] };
export const chapters = [previous, chapter];
const rules = withStory(baseRules, chapters, { anchor });
const codec = { blocks, validatePlace };
validateChapter(chapter, { ...codec, places: [{ origin: DAEMMERMOOR_ORIGIN, place }, { origin: LINDHAIN_ORIGIN, place: lindhain }, { origin: [0, 0, 0], place: weidenhang }] });

export const read = (file) => decodeWorld(file, codec);
export const save = (state) => encodeWorld(state);

export function sceneState(file, peaceful, unlocked = true) {
  const state = read(file);
  state.places.push({ origin: DAEMMERMOOR_ORIGIN, place });
  state.records.story[previous.id] = { step: unlocked ? 'frei' : 'start', done: [] };
  state.records.story[chapter.id] = { step: 'start', done: [] };   // ohne Dorf: nach dem Auftakt (Korrekturen G4)
  state.records.storySettings = { main: { peaceful } };
  delete state.records.thread;
  return state;
}

export const gateCells = chapter.steps.find((step) => step.id === 'moorlichter').then[0].offsets.map(
  (offset) => stations['moorlicht-west'].map((value, i) => value + offset[i]),
);

export function scene(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  return { world, sim: createSimulation({ world, state, rules, physics, config: WORLD.config }) };
}

/** Zelle, in der das Irrlicht an seiner n-ten Stelle schwebt (G2). */
export const wispCell = (n) => chapter.steps.find((step) => step.id === 'moorlichter').puzzle.stations[n].map((v, i) => stations['moorlicht-west'][i] + v);
export const wisps = chapter.steps.find((step) => step.id === 'moorlichter').puzzle.stations.length;

export const bySlot = (state) => Object.values(state.actors).sort((a, b) => a.slot - b.slot);
