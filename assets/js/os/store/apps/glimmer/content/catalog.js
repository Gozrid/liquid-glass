// catalog.js — Glimmertal: stellt die ausgelieferten Definitionen zusammen. Rein, in Node ladbar. Eigentümer: Integration (I).
//
// blockTable() → blocks ({ list, index })      Blocktabelle aller ausgelieferten Blöcke
// PLACES                                        mitgelieferte Orte nach Orts-ID: der Hof Weidenhang und der Probestollen am Ende des Hofwegs
// WORLD                                         Vorlage einer neuen Welt: Generator, Grenzen, Ortsanker, Startmaterial, Regelwerte
// worldPlaces(overrides?) → [{ origin, place }] Ortsliste einer neuen Welt; overrides = { [placeId]: PlaceV1 } ersetzt einen
//                                               mitgelieferten Ort durch einen Entwurf aus dem Baumeister
// HOTBAR                                        Reihenfolge der Blöcke in der Schnellleiste
// startBar() → [itemId oder null × 9]          Leiste einer neuen Figur (technik.md 9.7)

import { BLOCKS, createBlocks } from './blocks.js';
import weidenhang, { WEIDENHANG_ORIGIN } from './places/weidenhang.js';
import stollen, { STOLLEN_ORIGIN } from './places/stollen.js';

export const blockTable = () => createBlocks(BLOCKS);

export const PLACES = Object.freeze({ weidenhang, stollen });

export const WORLD = Object.freeze({
  generator: 1,
  bounds: Object.freeze({ min: Object.freeze([-96, 0, -96]), max: Object.freeze([96, 64, 96]) }),
  places: Object.freeze([
    Object.freeze({ placeId: 'weidenhang', origin: Object.freeze([...WEIDENHANG_ORIGIN]) }),
    Object.freeze({ placeId: 'stollen', origin: Object.freeze([...STOLLEN_ORIGIN]) }),
  ]),
  startItems: Object.freeze({ 'block.plank': 48, 'block.stone': 24, 'block.grass': 12, 'block.lantern': 4 }),
  config: Object.freeze({ reach: 5, tickRate: 20 }),
});

export const HOTBAR = Object.freeze(['block.plank', 'block.stone', 'block.grass', 'block.lantern']);

export const startBar = () => Array.from({ length: 9 }, (_, i) => HOTBAR[i] ?? null);

export function worldPlaces(overrides = {}) {
  return WORLD.places.map(({ placeId, origin }) => {
    const place = overrides[placeId] || PLACES[placeId];
    if (!place) throw new Error(`Ort „${placeId}“ fehlt im Katalog`);
    return { origin: [...origin], place: JSON.parse(JSON.stringify(place)) };
  });
}
