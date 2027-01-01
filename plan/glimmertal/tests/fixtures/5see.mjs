import { storyView, validateChapter, withStory } from '../../../../assets/js/os/store/apps/glimmer/sim/story.js';
import { baseRules, createSimulation } from '../../../../assets/js/os/store/apps/glimmer/sim/actions.js';
import { blockTable, STORY_CHAPTERS, WORLD } from '../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { decodeWorld, encodeWorld } from '../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { placeToWorld, validatePlace } from '../../../../assets/js/os/store/apps/glimmer/place-format.js';
import * as physics from '../../../../assets/js/os/store/apps/glimmer/world/collision.js';
import { createWorld } from '../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import chapter from '../../../../assets/js/os/store/apps/glimmer/content/chapters/spiegelsee.js';
import place, { SPIEGELSEE_ORIGIN } from '../../../../assets/js/os/store/apps/glimmer/content/places/spiegelsee.js';

export const SAMPLE = new URL('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world', import.meta.url);
export { chapter };
export const blocks = blockTable();
const codec = { blocks, validatePlace };
const chapters = { ...STORY_CHAPTERS, [chapter.id]: chapter };
const locks = chapter.steps.find(({ id }) => id === 'schleuse');
export const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];
export const cellOf = ([x, y, z]) => [Math.floor(x), Math.round(y), Math.floor(z)];

export function prepareSample(text) {
  const state = decodeWorld(text, codec);
  state.places = [...state.places.filter(({ place: saved }) => saved.id !== place.id), { origin: SPIEGELSEE_ORIGIN, place }];
  state.records.story[chapter.id] = { step: 'start', done: [] };   // ohne Dorf: nach dem Auftakt (Korrekturen G4)
  // Für die kurze Prüfszene stehen beide Figuren an der südlichen Hofgrenze.
  for (const actor of Object.values(state.actors)) actor.pos = center([actor.slot - 1, 20, 16]);
  return state;
}

export function createLakeScene(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const anchor = (placeId, anchorId) => world.anchors().find((a) => a.placeId === placeId && a.id === anchorId)?.pos ?? null;
  const point = (id) => anchor(place.id, id);
  const gates = locks.then[0].offsets.map((offset) => placeToWorld(point(locks.mark.anchorId), offset));
  validateChapter(chapter, { ...codec, places: state.places });
  const rules = withStory(baseRules, chapters, { anchor });
  const sim = createSimulation({ world, state, rules, physics, config: WORLD.config });

  function walk(slot, target, frames = 180) {
    const id = actors()[slot - 1].id;
    const [tx, , tz] = center(target);
    let pos = sim.readState().actors[id].pos;
    for (let frame = 0; frame < frames && Math.hypot(tx - pos[0], tz - pos[2]) > 0.08; frame++) {
      const axes = (delta) => Math.max(-1, Math.min(1, delta / 0.215));
      ({ pos } = sim.step(.05, { [id]: { right: axes(tx - pos[0]), forward: axes(pos[2] - tz), yaw: 0 } }).actors[id]);
    }
    sim.flush();
    return cellOf(pos);
  }

  function actors() {
    return Object.values(sim.readState().actors).sort((a, b) => a.slot - b.slot);
  }

  function act(slot, kind, fields = {}) {
    const actorId = actors()[slot - 1].id;
    const checkpoint = sim.readState();
    const actionId = (checkpoint.lastActions[actorId]?.actionId ?? 0) + 1;
    const stepId = checkpoint.records.story[chapter.id].step;
    const payload = kind === 'peaceful' ? fields : { chapterId: chapter.id, stepId, ...fields };
    return sim.submitAction({ actorId, actionId, kind: `story.${kind}`, payload });
  }

  return {
    actors, state: sim.readState, point, gates, world, walk, act,
    view: () => storyView(chapters, sim.readState(), actors()[0].id, { anchor }),
    reopen: () => createLakeScene(decodeWorld(encodeWorld(sim.readState()), codec)),
  };
}
