// list.js — Glimmertal: alle Szenen des Spiels als fertige Liste und die Namen, die eine Szene benutzen darf. Rein, in Node ladbar.
// Vertrag: technik.md 17.2.
//
// SCENES → [Szene…]                 content/scenes/index.js, Vorlagen aufgelöst, nach order und id sortiert
// allScenes(extra = []) → [Szene…]  dazu weitere Dateien (Probeszene der Prüfungen, globalThis.glimmerProbe.scenes)
// sceneRefs({ anchors, places, blocks, scenes? }) → refs für validateScene (scene/format.js)
//   anchors = [{ placeId, id }…] · places = [{ place }…] · blocks = Blocktabelle
// allowedNames(refs) → Text         Übersicht aller erlaubten Namen (Werkstatt)

import * as files from '../content/scenes/index.js';
import { sceneList } from './format.js';
import { GESTURES, SCENE_POSES, GUARDIAN_POSES } from '../content/gestures.js';
import { VILLAGE_BUILDS } from '../content/people/builds.js';
import { PEOPLE, SIDE_STORIES } from '../content/people/index.js';
import { GUARDIANS } from '../content/creatures.js';
import { ITEMS } from '../content/items.js';
import { STORY_CHAPTERS } from '../content/catalog.js';
import { SCENE_PROPS, PARTICLES } from '../render/props/scene.js';
import { SOUNDS } from '../audio/sounds.js';
import { SCENES as MUSIC } from '../audio/music.js';

export const allScenes = (extra = []) => sceneList([...Object.values(files), ...extra]);
export const SCENES = Object.freeze(allScenes());

export function sceneRefs({ anchors, places, blocks, scenes = SCENES }) {
  const blockIds = Object.keys(blocks.index);
  return {
    anchors: new Set(anchors.map((a) => `${a.placeId}/${a.id}`)),
    places: new Set(places.map(({ place }) => place.id)),
    builds: new Set(VILLAGE_BUILDS.map((b) => b.id)),
    people: new Set(PEOPLE.map((p) => p.id)),
    guardians: new Set(Object.keys(GUARDIANS)),
    gestures: new Set([...GESTURES, ...SCENE_POSES].map((g) => g.id)),
    poses: new Set(GUARDIAN_POSES.map((g) => g.id)),
    sounds: new Set(SOUNDS),
    music: new Set(MUSIC),
    blocks: new Set(blockIds),
    items: new Set([...blockIds, ...ITEMS.map((i) => i.id)]),
    props: new Set(SCENE_PROPS),
    particles: new Set(PARTICLES),
    chapters: Object.fromEntries(Object.values(STORY_CHAPTERS).map((c) => [c.id, new Set(c.steps.map((s) => s.id))])),
    scenes: new Set(scenes.map((s) => s.id)),
    choices: new Set(SIDE_STORIES.flatMap((s) => s.steps.flatMap((step) => (step.choices ?? []).map((c) => `${s.personId}/${c.id}`)))),
  };
}
export const allowedNames = (refs) => Object.entries(refs).map(([key, v]) => `${key}: ${v instanceof Set ? [...v].join(', ') : Object.entries(v).map(([c, s]) => `${c} (${[...s].join(', ')})`).join(' · ')}`).join('\n');
