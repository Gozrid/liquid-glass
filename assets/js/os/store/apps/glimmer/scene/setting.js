// setting.js — Glimmertal: Orte, Anker und Figuren einer Welt für Partie, Szenen, Werkstatt und Prüfungen. Rein, in Node ladbar.
// Vertrag: technik.md 17.3.
//
// settingOf(checkpoint) → { places, placement, regions, anchorsOf(world) → { list, anchor(placeId, id) → Zelle oder null } }
//   dieselben Orte, die play.js zeichnet: Hof, Stollen, Lindhain, Altwald und die Gebiete der Geschichte
// sceneEnv({ world, anchor, raycast?, records, actors, actorId, people?, minute?, reduced? }) → env für compileScene (scene/timeline.js)
//   actors = { [actorId]: { pos, yaw, slot } } · people = Bewohner zur laufenden Uhr (village.peopleAt)
// figureOf(id, { actors, actorId }) → actorId oder null      'ich', 'du', 'eins', 'zwei' → wirkliche Figur

import { playablePlaces } from '../content/catalog.js';
import altwald from '../content/places/altwald.js';
import { storyPlacement, regionPlacements } from '../save/migrations.js';
import { GUARDIANS } from '../content/creatures.js';
import { personDef } from '../content/people/index.js';
import { nameOf } from '../content/looks.js';
import { playerNames } from '../sim/village.js';
import { WELL_CELLS, WELL_FROM_MARKET } from '../content/places/lindhain.js';

/**
 * Mitte des Brunnens in einem Dorf, dessen gespeicherter Ort den Anker nicht kennt (G15): die Zelle neben dem Markt, solange dort Wasser und
 * mindestens sechs der acht Bruchsteine stehen, sonst null. Fragt die Welt bei jedem Aufruf, die Umstellung baut ihn erst nach dem Öffnen.
 */
function wellAt(world, market) {
  if (!market) return null;
  const at = market.map((n, i) => n + WELL_FROM_MARKET[i]), there = ([x, y, z, id]) => world.getBlock(at[0] + x, at[1] + y, at[2] + z) === id;
  const [water, ...rest] = WELL_CELLS;
  return there(water) && rest.filter((cell) => cell[3] === 'block.cobble' && there(cell)).length >= 6 ? at : null;
}

export function settingOf(checkpoint) {
  const placement = storyPlacement(checkpoint);
  const base = playablePlaces(checkpoint);
  const regions = regionPlacements(checkpoint, placement);
  const all = placement && !base.some(({ place }) => place.id === altwald.id) ? [...base, { origin: placement.origin, place: altwald }] : base;
  const places = [...all, ...regions.filter((region) => !all.some(({ place }) => place.id === region.place.id))];
  function anchorsOf(world) {
    const list = world.anchors().filter((a) => world.inBounds(...a.pos));
    for (const [key, pos] of Object.entries(placement?.anchors ?? {})) {
      const [placeId, id] = key.split('/');
      list.push({ placeId, id, pos });
    }
    const byId = new Map(list.map((a) => [`${a.placeId}/${a.id}`, a.pos]));
    const well = byId.has('lindhain/brunnen') ? null : wellAt(world, byId.get('lindhain/market'));
    if (well) list.push({ placeId: 'lindhain', id: 'brunnen', pos: well });
    return { list, anchor: (placeId, id) => byId.get(`${placeId}/${id}`) ?? (placeId === 'lindhain' && id === 'brunnen' ? wellAt(world, byId.get('lindhain/market')) : null) };
  }
  return { places, placement, regions, anchorsOf };
}

export function figureOf(id, { actors, actorId }) {
  if (id === 'ich') return Object.hasOwn(actors, actorId) ? actorId : null;
  if (id === 'du') return Object.keys(actors).find((x) => x !== actorId) ?? null;
  const slot = id === 'eins' ? 1 : id === 'zwei' ? 2 : 0;
  return slot ? Object.keys(actors).find((x) => actors[x].slot === slot) ?? null : null;
}

export function sceneEnv({ world, anchor, raycast = null, records, actors, actorId, people = [], minute = 720, reduced = false }) {
  const live = (id) => { const real = figureOf(id, { actors, actorId }); return real ? actors[real] : null; };
  return {
    world, anchor, raycast, records, minute, reduced,
    names: playerNames({ records }, actorId),
    start(id) {
      const a = live(id) ?? people.find((p) => p.id === id);
      return a ? { pos: [...a.pos], yaw: a.yaw ?? 0 } : null;
    },
    height: (id) => GUARDIANS[id]?.height ?? 1.8,
    name(id) {
      const real = figureOf(id, { actors, actorId });
      return GUARDIANS[id]?.name ?? personDef(id)?.name ?? (real ? nameOf(records.look?.[real]) || (id === 'ich' ? 'Du' : 'Sie') : id);
    },
  };
}
