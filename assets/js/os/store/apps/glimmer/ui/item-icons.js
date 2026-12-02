// item-icons.js — Glimmertal: Gegenstände in Leiste, Inventar und Hoftafeln.
// Eigentümer: Bedienung (U) · Vertrag: technik.md 11.8 und 11.14.
// itemIcon(def) liefert das Innere eines SVG (24 × 24),
// itemSvg(def) die dekorative, über --c eingefärbte Marke. Beide Funktionen sind rein.

import { cropOfSeed } from '../content/farm.js';
import { itemDef } from '../content/items.js';

const shapes = {
  seed: 'M6 3h12l1 18H5z M6 7h12',
  crop: 'M12 8c-5-4-10 1-8 7s6 8 8 6c3 2 7-1 8-7s-4-9-8-6z M12 9q-1-6 6-7-1 5-6 7z',
  feed: 'M8 3h8l-2 5c1 3 6 6 6 10q0 3-4 3H8q-4 0-4-3c0-4 5-7 6-10z M9 8h6 M9 16l2 1m2-4 2 1',
  tool: 'M4 18 14 8l-1-4 3-2 1 4 4 1-1 4-4-1L7 21z',
  material: 'M2 16 6 9l10-4 6 7-4 6-11 3z M2 16l6 1 14-5 M8 17l-1 4',
  food: 'M2 11h20q-1 8-8 9v1h-4v-1q-7-1-8-9z M7 8q-2-2 0-5m5 5q-2-2 0-5m5 5q-2-2 0-5',
  product: 'M12 2c-4 0-8 8-8 13a8 7 0 0 0 16 0c0-5-4-13-8-13z',
  animal: 'M5 8 2 5q5-1 7 3h6q2-4 7-3l-3 5v4q0 6-7 7-7-1-7-7z M8 12h1m6 0h1',
  hoe: 'M3 19 14 7l-4-2 1-3q7 1 10 5l-3 7-3-1 2-5L6 22z',
  can: 'M7 10V7a5 5 0 0 1 10 0v3h1v2l2-4 3 1-5 9v2H6L4 13 1 9l2-2 4 5z M10 10h4V7a2 2 0 1 0-4 0z',
  carrot: 'M14 6 16 2l2 4 4-2-2 5-4 1q2 3-1 5L2 22l6-13q2-4 6-3z M8 12l3 2m0-5 3 2',
  strawberry: 'M5 8q7-4 14 0c5 4-3 13-7 14C8 21 0 12 5 8z M6 5l4 1 2-4 2 4 5-2-3 6-4-2-4 2z M8 13l1 1m5-2 1 1m-4 3 1 1',
  pumpkin: 'M11 7q-7-4-9 4-2 10 10 10t10-10q-2-8-9-4l1-4-3-1z M9 8q-5 6-1 11m7-11q5 6 1 11',
  corn: 'M9 17Q4 4 14 2q8 2 1 14l6-6q1 10-13 12Q2 18 2 11z M10 7h6m-5 3h4',
  sunflower: 'M11 13 7 15l1-4-5-1 4-3-2-4 5 1 2-3 2 3 5-1-2 4 4 3-5 1 1 4-4-2v9h-2z M9 8a3 3 0 1 0 6 0 3 3 0 1 0-6 0z',
  chicken: 'M3 10l5 3 3-1 1-5 2-2-1-3 3 2 2-2 1 4 3 3-4 1q1 7-6 9l1 3m-4-4-1 4C3 20 2 16 3 10z',
  goat: 'M8 8Q3 6 6 1q0 5 4 5h4q4 0 4-5 3 5-2 7l5 2-4 3-2 5-3 4-2-4-3-6-4-3z M9 10h1m4 0h1',
  cow: 'M6 8 2 7l2 5 3 1 1 5q4 5 8 0l1-5 3-1 2-5-4 1-1-5-3 3h-4L7 3z M8 15q4-3 8 0v3q-4 4-8 0z',
  sheep: 'M6 6q0-5 5-3 4-3 7 1 6-1 4 5l-4 3-2 6q-4 6-8 0l-2-5-5-3q0-4 5-4z M6 7q3 4 6 0 3 4 6 0 M9 13h1m4 0h1',
  milk: 'M9 2h6v4l3 5v10H6V11l3-5z M9 6h6 M7 13h10',
  wool: 'M6 8a4 4 0 0 1 7-4 4 4 0 0 1 6 4c6 2 3 9-1 9q-2 6-7 3-6 3-8-2-4-6 3-10z M8 12q-1-4 3-4',
  honey: 'M6 4h12v4l2 3v9q-8 3-16 0v-9l2-3z M6 8h12 M9 12h6l2 3-2 3H9l-2-3z',
  cloth: 'M2 12 11 3l11 6-9 12-11-6z M2 12l11 6 9-9 M6 11l9 5',
  flour: 'M8 3h8l-2 4 5 6 1 8H4l1-8 5-6z M9 8h6 M12 12v6m-3-3 3 1 3-2',
};
const byId = new Map([
  ...['carrot', 'strawberry', 'pumpkin', 'corn', 'sunflower'].map(name => ['item.crop.' + name, name]),
  ...['chicken', 'goat', 'cow', 'sheep'].map(name => ['item.animal.' + name, name]),
  ['item.milk.cow', 'milk'], ['item.milk.goat', 'milk'], ['item.honey', 'honey'],
  ['item.wool', 'wool'], ['item.cloth', 'cloth'], ['item.flour', 'flour'],
]);

export function itemIcon(def) {
  if (typeof def?.id !== 'string' || !def.id.startsWith('item.')) return null;
  const kind = def.type || def.kind;
  let shape = byId.get(def.id) || kind;
  if (kind === 'tool') {
    const family = def.id.split('.')[2];
    if (family === 'hoe' || family === 'can') shape = family;
  }
  if (!Object.hasOwn(shapes, shape)) return null;
  const outline = `<path d="${shapes[shape]}" fill="currentColor" fill-rule="evenodd" stroke="#382d29" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (shape !== 'seed') return outline;
  // Das Korn trägt die Erntefarbe, das Tütchen behält die Farbe des Saatguts.
  const crop = cropOfSeed(def.id);
  const color = crop && itemDef(crop.produce).color;
  const grain = color ? `rgb(${color.join(' ')})` : 'currentColor';
  return outline + `<path d="M8.8 16q0-5.8 6.4-5.8 0 6.2-6.4 7z" fill="${grain}" stroke="#382d29" stroke-width="1.2"/>`;
}

export function itemSvg(def) {
  const shape = itemIcon(def);
  return shape ? `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="display:block;width:100%;height:100%;color:var(--c);filter:drop-shadow(0 0 .65px white)">${shape}</svg>` : '';
}
