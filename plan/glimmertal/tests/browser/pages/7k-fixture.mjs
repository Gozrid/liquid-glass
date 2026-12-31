// 7k-fixture.mjs — Glimmertal 7K: gemeinsame Szene für die reinen Prüfungen, die Messung und die Testseite.
// Neue Standardwelt (Generator 1) mit Hof, Stollen, Lindhain, Altwald und den vier Gegenden an ihren Standardorten, die
// Bruchlandung erledigt, der Faden freigeschaltet. Regeln und Systeme wie die Partie sie nach dem Anschluss von 7K hätte:
// baseRules mit Hof und Gaben, combatRules, reviveRules, withStory über alle Kapitel, Systeme day und creatures.
import { createGuardianSystem } from '../../../../../assets/js/os/store/apps/glimmer/sim/encounters.js';
import { baseRules, createSimulation, formRules, giftRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/actions.js';
import { storyMarks, withStory, storyView } from '../../../../../assets/js/os/store/apps/glimmer/sim/story.js';
import { daySystem, tickAt } from '../../../../../assets/js/os/store/apps/glimmer/sim/clock.js';
import { farmRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/farm.js';
import { craftRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/crafting.js';
import { reviveRules } from '../../../../../assets/js/os/store/apps/glimmer/sim/thread.js';
import { combatRules, createCreatureSystem, creatureConfig } from '../../../../../assets/js/os/store/apps/glimmer/sim/creatures.js';
import { blockTable, REGIONS, STORY_CHAPTERS, WORLD, storyWorld } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { newWorld } from '../../../../../assets/js/os/store/apps/glimmer/state.js';
import { decodeWorld, encodeWorld } from '../../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { validatePlace } from '../../../../../assets/js/os/store/apps/glimmer/place-format.js';
import { COMBAT, CREATURES } from '../../../../../assets/js/os/store/apps/glimmer/content/creatures.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import * as collision from '../../../../../assets/js/os/store/apps/glimmer/world/collision.js';

export const blocks = blockTable();
export const physics = { moveBody: collision.moveBody, BODY: collision.BODY, raycast: collision.raycast };
export const RULES = { ...baseRules, ...formRules, ...giftRules, ...farmRules, ...craftRules, ...combatRules, ...reviveRules };
export const SEED = 20261207;
export const WEAPONS_KIT = { 'item.weapon.staff': 1, 'item.weapon.sword.copper': 1, 'item.weapon.sling': 1, 'item.weapon.lantern': 1, 'block.lantern': 2 };
const codec = { blocks, validatePlace };

export const read = (file) => decodeWorld(file, codec);
export const save = (state) => encodeWorld(state);
export const bySlot = (state) => Object.values(state.actors).sort((a, b) => a.slot - b.slot);

/** Ausgangsstand: Spieltag 1 um hour:min, beide Figuren mit dem Waffensatz, Faden frei, Spielweise nach peaceful. */
export function sceneState({ peaceful = false, hour = 22, min = 0, kit = WEAPONS_KIT } = {}) {
  const story = storyWorld();
  const places = [...story.places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
  const state = newWorld({
    seed: SEED, generator: WORLD.generator, bounds: WORLD.bounds, places, name: 'Schattenprobe', test: true,
    tick: tickAt(1, hour, min), startItems: { ...story.startItems, ...kit }, bar: story.bar, content: story.content,
    records: {
      ...story.records,
      story: { ...story.records.story, prolog: { step: 'glimmerfaden', done: ['bruchlandung'] } },
      ability: { thread: { from: 'prolog' } },
      storySettings: { main: { peaceful } },
    },
  });
  // feste Figurenkennungen, damit Messungen und Bilder wiederholbar sind
  const ids = bySlot(state).map((a) => a.id);
  const rename = { [ids[0]]: 'p-eins', [ids[1]]: 'p-zwei' };
  const remap = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [rename[k] ?? k, v]));
  state.actors = remap(state.actors);
  for (const [id, a] of Object.entries(state.actors)) a.id = id;
  for (const name of Object.keys(state.records)) if (['inventory', 'look'].includes(name)) state.records[name] = remap(state.records[name]);
  state.worldId = 'wt-7k';
  return state;
}

/** Simulation, Welt und Anker zu einem Stand. host: true fragt die Systeme (Gastgeberin), sonst keine (Gastgerät). calm: true mit den
 *  ruhigen Kreisen um die Ziele der Geschichte wie in der Partie (Korrektur W10). */
export function scene(state, { host = true, calm = false } = {}) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  const anchors = world.anchors();
  const byAnchor = new Map(anchors.map((a) => [a.placeId + '/' + a.id, a.pos]));
  const anchor = (placeId, id) => byAnchor.get(placeId + '/' + id) ?? null;
  const config = { ...WORLD.config, creatures: creatureConfig({ places: state.places, anchors }) };
  const rules = withStory(RULES, STORY_CHAPTERS, { anchor });
  const sim = createSimulation({
    world, state, rules, config, physics, blocks, systems: host ? [daySystem, createGuardianSystem({ chapters: STORY_CHAPTERS, anchor }), createCreatureSystem(calm ? { marks: (records) => storyMarks(STORY_CHAPTERS, records, anchor) } : {})] : [],
  });
  return { world, sim, anchor, anchors, config, view: (actorId) => storyView(STORY_CHAPTERS, sim.readState(), actorId, { anchor }) };
}

/** Fußpunkt auf festem Boden nahe (x, z), von oben gesucht. */
export function standOn(world, x, z, top = 60) {
  for (let y = top; y > 1; y--) {
    const id = world.getBlock(Math.floor(x), y - 1, Math.floor(z));
    if (blocks.list[blocks.index[id]]?.solid && world.getBlock(Math.floor(x), y, Math.floor(z)) === 'block.air'
      && world.getBlock(Math.floor(x), y + 1, Math.floor(z)) === 'block.air') return [Math.floor(x) + 0.5, y, Math.floor(z) + 0.5];
  }
  return null;
}

/** Orte der Prüfungen in Weltkoordinaten (Standardwelt). */
export const SPOTS = {
  wiese: [[60.5, 0.5], [61.5, 0.5]],     // dunkle Wiese östlich des Hofs, außerhalb jeder Ortsbox
  hof: [[-2.5, -2.5], [-0.5, -2.5]],     // vor dem Startplatz, innerhalb der Hofgrenze
  stollen: [[6.5, 11.5], [7.5, 11.5]],   // Nische im Stollen unter dem Hof (Höhle)
};

/** Stand mit beiden Figuren an festen Spalten [[x, z], [x, z]] (Fußpunkt von oben gesucht, top begrenzt Höhlen). */
export function placed(options = {}, where = SPOTS.wiese, top = 60, edit = () => {}) {
  const state = sceneState(options);
  edit(state);
  const { world } = scene(state, { host: false });
  bySlot(state).forEach((a, i) => { a.pos = standOn(world, where[i][0], where[i][1], top); });
  return state;
}

/** Stand vor dem Wächter eines Kapitels: Vorgänger abgeschlossen, Kapitel am Wächterschritt, beide Figuren nahe der Marke. */
export function guardianScene(chapterId, peaceful, hour = 14) {
  const state = sceneState({ peaceful, hour });
  const chapter = STORY_CHAPTERS[chapterId];
  const step = chapter.steps.find((s) => s.agree === 'encounter');
  const done = chapter.steps.slice(0, chapter.steps.indexOf(step)).map((s) => s.id);
  state.records.story[chapterId] = { step: step.id, done };
  for (let prev = STORY_CHAPTERS[chapter.requires]; prev; prev = STORY_CHAPTERS[prev.requires]) {
    state.records.story[prev.id] = { step: prev.steps.at(-1).id, done: prev.steps.slice(0, -1).map((s) => s.id) };
  }
  const { anchor, world } = scene(state, { host: false });
  const mark = anchor(step.mark.placeId, step.mark.anchorId);
  const spots = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]]
    .map(([dx, dz]) => standOn(world, mark[0] + dx + 0.5, mark[2] + dz + 0.5, mark[1] + 4))
    .filter((p) => p && Math.abs(p[1] - mark[1]) <= 2);
  bySlot(state).forEach((a, i) => { a.pos = spots[i]; });
  return { state, step, mark };
}

/** Kurz vor dem Fall: erste Figur mit Mut 1, ein Schatten an ihrem Herzen; die nächste Überlegung lässt sie fallen. */
export function fallState(options = {}) {
  const state = placed({ hour: 22, ...options });
  const t = state.clock.tick;
  const [a] = bySlot(state);
  state.records.fight = { [a.id]: { at: t, mut: 1 } };
  state.records.creature = { 'schatten.1.0': { born: t, home: [a.pos[0], a.pos[1], a.pos[2] + 0.4], hp: 2, kind: 'schatten', until: t + COMBAT.LIFE } };
  return state;
}

/** Schau: jedes Wesen einmal in einer Reihe vor beiden Figuren (Bilder zur Erkennbarkeit), Stunde frei wählbar. */
export function galleryState({ hour = 20, min = 30 } = {}) {
  const state = placed({ hour, min, peaceful: false }, [[50.5, -4.5], [52.5, -4.5]]);
  const { world } = scene(state, { host: false });
  const t = state.clock.tick;
  state.records.creature = Object.fromEntries(CREATURES.map((def, i) => {
    const foot = standOn(world, 46.5 + i * 1.6, 0.5);
    return [`${def.id}.1.${i}`, { born: t, home: foot, hp: def.hp, kind: def.id, until: t + COMBAT.LIFE }];
  }));
  return state;
}
