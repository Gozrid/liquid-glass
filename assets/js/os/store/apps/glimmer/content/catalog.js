// catalog.js — Glimmertal: stellt die ausgelieferten Definitionen zusammen. Rein, in Node ladbar. Eigentümer: Integration (I).
//
// blockTable() → blocks ({ list, index })      Blocktabelle aller ausgelieferten Blöcke
// PLACES                                        mitgelieferte Orte nach Orts-ID: der Hof Weidenhang und der Probestollen am Ende des Hofwegs
// WORLD                                         Vorlage einer neuen Welt: Generator, Grenzen, Ortsanker, Startmaterial, Regelwerte
//                                               und kit = { each, shared, coins }: Ausstattung des Hofs (technik.md 11.11)
// worldPlaces(overrides?) → [{ origin, place }] Ortsliste einer neuen Welt; overrides = { [placeId]: PlaceV1 } ersetzt einen
//                                               mitgelieferten Ort durch einen Entwurf aus dem Baumeister
//                                               content = Inhaltsstand, mit dem neue Welten beginnen (gleich CONTENT aus
//                                               save/migrations.js, technik.md 11.10)
// HOTBAR                                        Reihenfolge der Blöcke in der Schnellleiste
// startBar() → [itemId oder null × 9]          Leiste einer neuen Figur (technik.md 9.7)
// worldStart({ tick?, startItems?, without? }) → { startItems, bar, content, records }   Angaben für newWorld, mit denen eine
//                                               neue Welt auf dem aktuellen Inhaltsstand beginnt (technik.md 11.11): Startmaterial
//                                               samt kit.each je Figur (ohne die Kennungen aus without), Leiste, Münzen und die
//                                               Tagesdatensätze calendar, farmday und tradeday zum Tag der Startzeit tick
// CHAPTERS                                      mitgelieferte Kapitel nach ID (technik.md 10.7): die Hofprobe 'fadenprobe'
// chapterOf(checkpoint) → Chapter oder null     erstes Kapitel, zu dem der Stand einen Datensatz in story trägt
// chapterWorld(chapter) → { seed, name, places, startItems, bar, content, records }   Angaben für newWorld, mit denen eine
//                                               Welt dieses Kapitels beginnt: seine Orte nach den mitgelieferten (so liegt das
//                                               Saatgut über der Luft des Stollens), die Datensätze story und ability und alles
//                                               aus worldStart. Saat, die ein Saatgutbündel des Kapitels ausgibt, gehört nicht
//                                               zur Ausstattung: Sie soll geholt werden.

import { BLOCKS, createBlocks } from './blocks.js';
import weidenhang, { WEIDENHANG_ORIGIN } from './places/weidenhang.js';
import stollen, { STOLLEN_ORIGIN } from './places/stollen.js';
import lindhain, { LINDHAIN_ORIGIN } from './places/lindhain.js';
import fadenprobe from './chapters/fadenprobe.js';
import prolog from './chapters/prolog.js';
import altwaldChapter from './chapters/altwald.js';
import altwald, { ALTWALD_ORIGIN } from './places/altwald.js';
import spiegelsee from './chapters/spiegelsee.js';
import spiegelseePlace, { SPIEGELSEE_ORIGIN, spiegelseeLow } from './places/spiegelsee.js';
import kammgebirge from './chapters/kammgebirge.js';
import kammgebirgePlace, { KAMMGEBIRGE_ORIGIN } from './places/kammgebirge.js';
import daemmermoor from './chapters/daemmermoor.js';
import daemmermoorPlace, { DAEMMERMOOR_ORIGIN } from './places/daemmermoor.js';
import finale from './chapters/finale.js';
import himmelsinseln, { HIMMELSINSELN_ORIGIN } from './places/himmelsinseln.js';
import folgejahr from './chapters/folgejahr.js';
import { SEED_SOURCES } from './farm.js';
import { timeOf } from '../sim/clock.js';
import { STORY_GENERATORS } from '../versions.js';

export const blockTable = () => createBlocks(BLOCKS);

export const PLACES = Object.freeze({ weidenhang, stollen, lindhain });

export const WORLD = Object.freeze({
  // generator: Kapitelwelten, Baumeister und Prüfwelten (Tal ohne Wildnis). storyGenerator: neue Geschichtswelten (7W).
  generator: 1,
  storyGenerator: 2,
  bounds: Object.freeze({ min: Object.freeze([-96, 0, -96]), max: Object.freeze([96, 64, 96]) }),
  places: Object.freeze([
    Object.freeze({ placeId: 'weidenhang', origin: Object.freeze([...WEIDENHANG_ORIGIN]) }),
    Object.freeze({ placeId: 'stollen', origin: Object.freeze([...STOLLEN_ORIGIN]) }),
    Object.freeze({ placeId: 'lindhain', origin: LINDHAIN_ORIGIN }),
  ]),
  startItems: Object.freeze({ 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 }),
  config: Object.freeze({ reach: 5, tickRate: 20 }),
  // Ausstattung des Hofs (technik.md 11.11): each je Figur, shared für die Figur auf Platz 1, coins gemeinsam.
  // Neue Welten erhalten each und coins, ältere Welten beim Heben auf Inhaltsstand 2 alles (11.10).
  kit: Object.freeze({
    each: Object.freeze({ 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, 'item.seed.carrot': 6 }),
    shared: Object.freeze({ 'block.bed': 2, 'block.crate': 1, 'block.workbench': 1, 'block.trough': 1 }),
    coins: 100,
  }),
  content: 6,
});

export const HOTBAR = Object.freeze(['block.plank', 'block.stone', 'block.grass', 'block.lantern']);

export const startBar = () => Array.from({ length: 9 }, (_, i) => HOTBAR[i] ?? null);

export function worldStart({ tick = 0, startItems = WORLD.startItems, without = [] } = {}) {
  const each = Object.fromEntries(Object.entries(WORLD.kit.each).filter(([id]) => !without.includes(id)));
  const bar = startBar();
  for (const id of Object.keys(each)) {
    const free = bar.indexOf(null);
    if (free >= 0 && !bar.includes(id)) bar[free] = id;
  }
  const { day } = timeOf(tick);
  return {
    startItems: { ...startItems, ...each },
    bar,
    content: WORLD.content,
    records: { purse: { main: { coins: WORLD.kit.coins } }, calendar: { main: { day } }, farmday: { main: { day } }, tradeday: { main: { day } } },
  };
}

export function worldPlaces(overrides = {}) {
  return WORLD.places.map(({ placeId, origin }) => {
    const place = overrides[placeId] || PLACES[placeId];
    if (!place) throw new Error(`Ort „${placeId}“ fehlt im Katalog`);
    return { origin: [...origin], place: JSON.parse(JSON.stringify(place)) };
  });
}

/** Ältere Höfe behalten ihren gespeicherten Bauplan und ihre Revision. Der Dorfplan liegt wie Gelände unter den eigenen Blockänderungen. */
export function playablePlaces({ places, bounds, generator }) {
  if (!STORY_GENERATORS.includes(generator) || !places.some(({ place }) => place.id === 'weidenhang') ||
      places.some(({ place }) => place.id === 'lindhain')) return places;
  const fits = LINDHAIN_ORIGIN.every((n, i) => n >= bounds.min[i] && n + lindhain.size[i] <= bounds.max[i]);
  return fits ? [{ origin: LINDHAIN_ORIGIN, place: lindhain }, ...places] : places;
}

export const CHAPTERS = Object.freeze({ fadenprobe });

/** Reihenfolge im Tagebuch. Die Hofprobe hat ihre eigene Welt und ihren eigenen Fortschritt. */
export const STORY_CHAPTERS = Object.freeze({ prolog, altwald: altwaldChapter, spiegelsee, kammgebirge, daemmermoor, finale, folgejahr });

// low: dieselbe Fassung in den früheren Maßen. Nach ihnen sucht regionPlacements den Platz, und wo darüber etwas liegt, bleibt sie (W4).
// Die kurzen Paketszenen beginnen bei z=16. Im Tal endet der vollständige Hofbauplan bei z=32.
const southOfFarm = (origin) => Object.freeze([origin[0], origin[1], WEIDENHANG_ORIGIN[2] + weidenhang.size[2]]);
export const REGIONS = Object.freeze([
  { origin: southOfFarm(SPIEGELSEE_ORIGIN), place: spiegelseePlace, low: spiegelseeLow },
  { origin: southOfFarm(KAMMGEBIRGE_ORIGIN), place: kammgebirgePlace },
  { origin: DAEMMERMOOR_ORIGIN, place: daemmermoorPlace },
  // Phase 6: Ballonwiese und Himmelsinseln behalten ihren eigenen Ursprung nordöstlich des Hofs (technik.md 15.2).
  { origin: HIMMELSINSELN_ORIGIN, place: himmelsinseln },
].map(Object.freeze));

export function storyWorld() {
  const start = worldStart();
  const story = Object.fromEntries(Object.values(STORY_CHAPTERS).map((chapter) => [
    chapter.id, { step: chapter.steps[0].id, done: [] },
  ]));
  return {
    ...start,
    places: [...worldPlaces(), { origin: [...ALTWALD_ORIGIN], place: altwald }],
    records: { ...start.records, story, storyPlace: Object.fromEntries(REGIONS.map(({ place, origin }) => [place.id, { origin: [...origin] }])) },
  };
}

export function chapterOf(checkpoint) {
  const story = checkpoint?.records?.story;
  if (!story || typeof story !== 'object') return null;
  return Object.values(CHAPTERS).find((c) => Object.hasOwn(story, c.id)) || null;
}

export function chapterWorld(chapter) {
  const w = chapter.world;
  const handed = w.places.flatMap(({ place }) => place.palette).map((blockId) => SEED_SOURCES[blockId]?.itemId).filter(Boolean);
  const start = worldStart({ startItems: w.startItems, without: handed });
  return {
    seed: w.seed,
    name: w.name,
    places: [...worldPlaces(), ...JSON.parse(JSON.stringify(w.places))],
    startItems: start.startItems,
    bar: start.bar,
    content: start.content,
    records: {
      ...start.records,
      story: { [chapter.id]: { step: chapter.steps[0].id, done: [] } },
      ability: Object.fromEntries(w.abilities.map((id) => [id, { from: chapter.id }])),
    },
  };
}
