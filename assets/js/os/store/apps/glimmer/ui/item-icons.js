// item-icons.js — Glimmertal: Gegenstände in Leiste, Inventar und Hoftafeln.
// Eigentümer: Bedienung (U) · Vertrag: technik.md 11.8 und 11.14.
// itemIcon(def) liefert das Innere eines SVG (24 × 24),
// itemSvg(def) die dekorative, über --c eingefärbte Marke. Beide Funktionen sind rein.

import { cropOfSeed } from '../content/farm.js';
import { itemDef } from '../content/items.js';

import { pixelPath } from './pixels.js';
import { BLOCKS } from '../content/blocks.js';
import { buildAtlas, KIND } from '../render/atlas.js';

// Raster 8 × 8. + kennzeichnet einen Lichtreflex, * ein andersfarbiges Detail.
const shapes = {
  seed:       '.++++++. .######. ..####.. .######. .###**#. .##**##. .######. .######.',
  crop:       '....*... ...**... .##*###. ++###### +####### .######. .######. ..##.##.',
  feed:       '..++++.. ...##... ..****.. ..####.. .+#####. +####### ######## .######.',
  tool:       '.....#.# ....##.# ....#### ...###.. ..##.... .##..... ##...... ........',
  material:   '........ ....+++. ..+++### +++##### ######## .#####.. ..##.... ........',
  food:       '..+..+.. .+..+... ........ ++++++++ *######* .######. ..####.. ...##...',
  product:    '...++... ..++##.. ..+###.. .+#####. .######. ######## .######. ..####..',
  animal:     '#......# ##....## .######. .#*##*#. ..####.. ..#**#.. ...##... ........',
  hoe:        '...++++. ....#### .....#.# ....##.# ...##..# ..##.... .##..... ##......',
  can:        '...+++.. ..+..##. ..#..##. .######. ##*####. .#*##### ..#####. ..#####.',
  carrot:     '.....*.* ......** ....##*. ...++##. ..++##.. ..###... .##..... #.......',
  strawberry: '....*... ..****.. .##**##. ##+##+## #+##+### .##+###. ..####.. ...##...',
  pumpkin:    '....*... ...**... .##*###. ++#++#++ +##+##+# ###*##*# .##*##*. ..####..',
  corn:       '....++.. ...++##. ...#++#. ..++###* .*##+#** .**##**. ..****.. ..**....',
  sunflower:  '...++... .++##++. .+****+. ++****++ .++##++. ...**..* .*.*.**. ..***...',
  chicken:    '....**.. ....*+*. #...+##* ##..###. .######. .+####.. ..###... ..*.*...',
  goat:       '.#....#. .##..##. ..####.. ##+##+## ..*##*.. ..####.. ...##... ...#....',
  cow:        '.#....#. .##..##. ##+####+ .#*##*#. ..####.. .++++++. .+*++*+. ..++++..',
  sheep:      '..++++.. .++##++. +##++##+ ++####++ ..*##*.. ..####.. ...##... ........',
  milk:       '..++++.. ...##... ...##... ..+###.. .+#####. .**##**. .######. .######.',
  wool:       '...++... .++##++. ++#++##+ +##+###+ #+###++# ##++#### .####+#. ..####..',
  honey:      '..++++.. ..****.. .######. .+#####. .#*++*#. .#*##*#. .######. ..####..',
  cloth:      '........ ....+++. .+++##+# ++##+++# #+++###. ###++#.. ..###... ........',
  flour:      '..++++.. ...##... ..****.. ..####.. .##+###. .#+++##. .##+###. .######.',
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
  const grid = shapes[shape];
  const layer = (pixels, color, opacity = 1) => pixels
    ? `<path d="${pixels}" fill="${color}" opacity="${opacity}" fill-rule="evenodd"/>` : '';
  let detail = 'rgb(53 47 37)';
  if (shape === 'seed') {
    const crop = cropOfSeed(def.id);
    if (crop) detail = `rgb(${itemDef(crop.produce).color.join(' ')})`;
  } else if (['crop', 'carrot', 'corn', 'strawberry', 'pumpkin', 'sunflower'].includes(shape)) {
    detail = 'rgb(88 134 76)';
  }
  return layer(pixelPath(grid.replace(/[+*]/g, '#'), '#', 3), 'currentColor')
    + layer(pixelPath(grid, '+', 3), 'rgb(255 242 206)', .55)
    + layer(pixelPath(grid, '*', 3), detail);
}

export function itemSvg(def) {
  const shape = itemIcon(def);
  return shape ? `<svg viewBox="0 0 24 24" shape-rendering="crispEdges" aria-hidden="true" focusable="false" style="display:block;width:100%;height:100%;color:var(--c)">${shape}</svg>` : '';
}

// Der Würfel in der Palette hat dieselbe Oberseite und Seitenkachel wie der Block im Tal.
// Die kleinen Vorschaubilder werden erst beim ersten Auftreten eines Materials erzeugt.
const cubes = new Map();
let atlas;
function blockImage(id) {
  if (cubes.has(id)) return cubes.get(id);
  const index = BLOCKS.findIndex((b) => b.id === id);
  if (index <= 0) return null;
  atlas ??= buildAtlas({ list: BLOCKS });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const image = g.createImageData(24, 24);
  for (let x = 0; x < 24; x++) {
    const across = (x + .5) / 12 - 1;
    const edge = 6 * Math.abs(across);
    const seam = 12 - edge;
    for (let y = 0; y < 24; y++) {
      const row = y + .5;
      if (row < edge || row >= seam + 12) continue;
      const top = row < seam;
      const u = top ? row / 12 + across / 2 : (x % 12 + .5) / 12;
      const v = top ? row / 12 - across / 2 : (row - seam) / 12;
      const tile = atlas.layerOf[index * 3 + (top ? KIND.top : KIND.side)];
      const offset = ((tile * atlas.size + Math.floor(v * atlas.size)) * atlas.size + Math.floor(u * atlas.size)) * 4;
      const dst = (y * 24 + x) * 4;
      const light = top ? 1.12 : across < 0 ? .96 : .73;
      for (let c = 0; c < 3; c++) image.data[dst + c] = atlas.pixels[offset + c] * light;
      image.data[dst + 3] = atlas.pixels[offset + 3];
    }
  }
  g.putImageData(image, 0, 0);
  const url = `url("${canvas.toDataURL()}")`;
  cubes.set(id, url);
  return url;
}

export function swatchStyle(def) {
  const color = def?.color ? `rgb(${def.color.join(' ')})` : 'transparent';
  const tile = def?.kind === 'block' ? blockImage(def.id) : null;
  if (!tile) return { '--c': color };
  return { '--c': color, background: `transparent ${tile} center / contain no-repeat`, boxShadow: 'none', borderRadius: '0', imageRendering: 'pixelated' };
}

// 7K · Gefahr und Kampf (technik.md 16.8): Waffen und Glimmerfunke. Nur angehängt: eigene Formen, Zuordnung über die Kennung.
Object.assign(shapes, {
  staff:   '......++ .....+#+ ....##.. ...##... ..##.... .##..... ##...... #.......',
  sword:   '......+# .....+#. ....+#.. .*.+#... ..*#.... ..**.... .*..*... *.......',
  sling:   '#......# #*....*# .#*..*#. ..#**#.. ...##... ...##... ...##... ...##...',
  glimmerlantern: '...**... ..*..*.. .######. .#++++#. .#+##+#. .#++++#. .######. ..****..',
  funke:   '...+.... ...#.... ..+#+... +######+ ..+#+... ...#.... ...+.... ........',
});
for (const [id, shape] of [['item.weapon.staff', 'staff'], ['item.weapon.sword.copper', 'sword'],
  ['item.weapon.sling', 'sling'], ['item.weapon.lantern', 'glimmerlantern'], ['item.glimmer.funke', 'funke']]) byId.set(id, shape);
// 7F · Pflanzen und Glimmerwesen (technik.md 16.4): eigene Umrisse für Obst, Glimmerfrüchte und Dünger. Nur angehängt; die
// Setzlinge der Obstbäume bleiben Saattütchen mit dem Korn in der Farbe ihrer Frucht.
Object.assign(shapes, {
  cherry:     '....**.. ...*..*. ..*....* .##...*. #+##.##. ####+### .##.#### .....##.',
  apple:      '....*... ...*.**. .##*###. #+###### #+###### ######## .######. ..##.##.',
  pear:       '....*... ...*.... ...##... ..#+##.. .#+####. .######. .######. ..####..',
  glimmer:    '...*.... ...*.... *.###.*. .#+###.. *#+###*. .#####.. *.###.*. ...*....',
  fertilizer: '..*..*.. ...**... ..####.. .#+####. #+###### ###**### ##*##*## .######.',
});
for (const [id, shape] of [
  ['item.crop.cherry', 'cherry'], ['item.crop.apple', 'apple'], ['item.crop.pear', 'pear'],
  ['item.crop.glimmerberry', 'glimmer'], ['item.crop.starlily', 'glimmer'], ['item.crop.moonherb', 'glimmer'],
  ['item.fertilizer', 'fertilizer'],
]) byId.set(id, shape);

// 7G · Spitzhacke, Axt und Becher für Getränke. Nur angehängt: neue Formen und Zuordnungen nach Kennung.
Object.assign(shapes, {
  pick: '.+####+. ##.##.## #..##..# ...##... ...##... ...*#... ...*#... ...**...',
  axe:  '.++##... +####.#. #####.#. .+###.#. ......#. ......#. ......*. ......*.',
  cup:  '........ .+####.. .+####** .#####.* .#####** .#####.. ..###... .#####..',
});
for (const tier of ['wood', 'copper', 'iron', 'glimmer']) {
  byId.set(`item.tool.pick.${tier}`, 'pick');
  byId.set(`item.tool.axe.${tier}`, 'axe');
}
for (const id of ['mint_tea', 'golden_tea', 'carrot_juice', 'strawberry_milk', 'mint_lemonade', 'chamomile_tea', 'moon_tea', 'star_lemonade']) byId.set(`item.food.${id}`, 'cup');
// Korrekturen G7: Die Gruppe „Kleidung“ hat eigene Umrisse. Vorgabe ein Hemd, der Strohhut einen Hut mit Band.
Object.assign(shapes, {
  wear:     '.#+..+#. ######## ######## #.####.# ..####.. ..####.. ..####.. ..####..',
  strohhut: '........ ...++... ..+###.. ..####.. ..****.. ######## .######. ........',
});
byId.set('item.wear.strohhut', 'strohhut');
