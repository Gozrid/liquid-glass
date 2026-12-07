// atlas.js — Glimmertal: erzeugte Materialtexturen. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
// Vertrag: technik.md 8.5, 10.6 und 11.9.
//
// buildAtlas(blocks, { size = 16 }) → { size, layers, pixels: Uint8Array(size·size·4·layers), layerOf: Uint16Array(n·3) }
//   Je Block kleine Pixelkacheln, abgeleitet aus blocks.list[n].color und dem Stil (gleiche Eingabe → gleiche Pixel).
//   layerOf[n·3 + KIND.side | top | bottom] nennt die Ebene im Texturstapel. Ebene 0 ist die neutrale Ersatzkachel (Luft und
//   unbekannte Blöcke). Neue Kacheln hängen hinten an: Ebenen und Pixel der bisherigen Blöcke bleiben, wie sie waren.
// KIND = { side: 0, top: 1, bottom: 2 } · kindOf(ny) → Art aus der y-Komponente der Flächennormale
// STYLES  alle Stilnamen mit eigener Kachel (Menge)
// styleOf(def) → Stilname aus STYLES
//   Ein bekannter Stilname in def.style (technik.md 10.1) gilt vor der Namensregel, ein unbekannter wird übergangen.
//   Namensregel ohne def.style: lantern, grass, stone, wood, glass, water, dirt, sand, leaves, sonst plain. Blöcke mit eigenem
//   Leuchten (def.light > 0) ohne passenden Namen zeichnen als Laterne.
//   Bis 1K: lantern, grass, stone, wood, glass, water, dirt, sand, leaves, soil (Furchen), sown (Furchen mit Saatpunkten),
//   seeds (Sackleinen mit Körnern), plain.
//   Hof (11.9), Stilname = Kennung ohne 'block.'; „eigene Kacheln“ heißt oben, seitlich und unten verschieden:
//     sand        feine Körner mit Rippeln          gravel   Kiesel mit dunklen Fugen       cobble  runde Steine in dunklem Mörtel
//     log         seitlich Rinde, oben Jahresringe  brick    versetzte Ziegel, heller Mörtel roof    Dachziegel in Reihen mit Schattenkante
//     thatch      Strohhalme mit Bindung            hay      oben Halmenden, seitlich Halme mit zwei Schnüren
//     leaves      Blattbüschel                      glass    Rahmen mit Glanz, durchscheinend
//     fence       Pfosten und zwei Latten, Lücken mit Deckkraft 0 (Ausschnitt), oben nur der Rand
//     ore_copper  Stein mit Kupfer- und Grünspan-Einsprengseln     ore_iron   Stein mit rostbraunen Einsprengseln
//     bed         oben Kissen und gesteppte Decke (Kissen bei −z), seitlich Decke, Laken und Holzgestell, unten Holz
//     crate       Versandkiste: oben Deckel mit Band und Zettel, seitlich Bretter im Rahmen mit Band
//     trough      oben Rand und Futter, seitlich Bretter mit Eisenbändern
//     hive        seitlich Strohringe mit Flugloch und Bienen, oben Brettdach
//     table       oben Tischplatte, seitlich Zarge und Beine mit Schatten darunter, unten Schatten
//     workbench   oben Platte mit Hammer und Säge, seitlich Schublade und Beine
//     oven        seitlich Ziegel mit glühender Öffnung (Glut), oben Kamin    stove   oben vier Platten (eine heiß), seitlich Ofentür
//     forge       oben Glut im Steinrand, seitlich Stein mit glühendem Schlitz
//     loom        seitlich Rahmen mit Kettfäden und gewebtem Band, oben Baum
//     barrel      seitlich Dauben mit zwei Reifen, oben und unten runder Deckel
//   Himmelsinseln (15.2), Stilname = Kennung ohne 'block.':
//     cloud       weiche weiße Bäusche mit bläulichem Schatten         skystone  blasser Blaustein mit hellen Glimmeradern
//     storm       dunkle Wirbel mit einer fahlen Blitzspur             envelope  rote Bahn mit cremefarbenem Streifen und Naht
//     basket      Korbgeflecht seitlich mit Rand oben, oben Rand und Bodengeflecht, unten Holz
//     crown_dim   dichtes violettgraues Kronenlaub                     crown_glow  goldenes Leuchtlaub mit hellen Funken
// glowOf(blocks) → Uint8Array(n): eigenes Leuchten je Laufzeitindex (0–15). Solche Flächen dunkelt der Renderer nicht ab.
// seasonOf(blocks) → Uint8Array(n): Jahreszeitenart je Laufzeitindex: 1 Gras (Farbe je Jahreszeit, im Winter Schnee),
//   2 Laub (Farbe je Jahreszeit), 0 sonst. Der Renderer färbt damit nur grüne Texel (technik.md 11.9).
//
// Texturkoordinaten entstehen im Renderer aus Flächennormale und Weltposition: Seiten (−z·nx bzw. x·nz, −y), oben/unten (x, z).
// Zeile 0 einer Seitenkachel liegt oben am Block, Zeile 0 einer Deckelkachel bei −z.
// Der Renderer lädt die Kacheln als TEXTURE_2D_ARRAY mit Wiederholung und Mipmaps.

export const TILE = 16;
export const KIND = Object.freeze({ side: 0, top: 1, bottom: 2 });
export const kindOf = (ny) => (ny > 0 ? KIND.top : ny < 0 ? KIND.bottom : KIND.side);

const DIRT = [134, 96, 67];

/** Stile mit eigener Kachel; def.style darf einen davon nennen. */
export const STYLES = new Set(['lantern', 'grass', 'stone', 'wood', 'glass', 'water', 'dirt', 'sand', 'leaves', 'soil', 'sown', 'seeds', 'plain',
  'gravel', 'log', 'cobble', 'brick', 'roof', 'thatch', 'hay', 'fence', 'ore_copper', 'ore_iron', 'ore_glimmer', 'lichtsaat', 'bed', 'crate', 'trough', 'hive', 'table',
  'workbench', 'oven', 'stove', 'forge', 'loom', 'barrel', 'chest',
  'cloud', 'skystone', 'storm', 'basket', 'envelope', 'crown_dim', 'crown_glow']);

/** Stil einer Blockdefinition: def.style, sonst aus der Kennung (block.grass → grass); unbekannte Kennungen zeichnen schlicht. */
export function styleOf(def) {
  if (typeof def?.style === 'string' && STYLES.has(def.style)) return def.style;
  const id = String(def?.id || '').toLowerCase();
  const pick = [['lantern', /lantern|latern|lamp/], ['grass', /gras/], ['stone', /stone|stein|rock|cobble/], ['wood', /plank|wood|holz|log|board/], ['glass', /glass|glas/],
    ['water', /water|wasser/], ['dirt', /dirt|erde|soil/], ['sand', /sand/], ['leaves', /leaf|leaves|laub/]];
  for (const [style, re] of pick) if (re.test(id)) return style;
  return def?.light > 0 ? 'lantern' : 'plain';
}

/** Eigenes Leuchten je Laufzeitindex. Siehe Kopfkommentar. */
export function glowOf(blocks) {
  const list = blocks?.list || [];
  const out = new Uint8Array(Math.max(1, list.length));
  list.forEach((def, n) => { out[n] = Math.max(0, Math.min(15, Number(def?.light) | 0)); });
  return out;
}

/** Jahreszeitenart je Laufzeitindex. Siehe Kopfkommentar. */
export function seasonOf(blocks) {
  const list = blocks?.list || [];
  const out = new Uint8Array(Math.max(1, list.length));
  list.forEach((def, n) => { if (n > 0 && def) { const st = styleOf(def); out[n] = st === 'grass' ? 1 : st === 'leaves' ? 2 : 0; } });
  return out;
}

// kleiner fester Zufall aus der Kennung
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Kachel-Maler: tile(size) liefert set(x, y, rgb, alpha, faktor). */
function tile(size) {
  const px = new Uint8Array(size * size * 4);
  const set = (x, y, rgb, f = 1, alpha = 255) => {
    const i = (y * size + x) * 4;
    px[i] = Math.max(0, Math.min(255, Math.round(rgb[0] * f)));
    px[i + 1] = Math.max(0, Math.min(255, Math.round(rgb[1] * f)));
    px[i + 2] = Math.max(0, Math.min(255, Math.round(rgb[2] * f)));
    px[i + 3] = alpha;
  };
  return { px, set };
}

// glattes Rauschen auf einem groben Gitter (kachelbar)
function blotches(r, size, cells = 4) {
  const g = Array.from({ length: cells * cells }, () => r());
  const at = (x, y) => g[((y + cells) % cells) * cells + ((x + cells) % cells)];
  return (x, y) => {
    const fx = (x / size) * cells, fy = (y / size) * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = at(x0, y0) + (at(x0 + 1, y0) - at(x0, y0)) * sx;
    const b = at(x0, y0 + 1) + (at(x0 + 1, y0 + 1) - at(x0, y0 + 1)) * sx;
    return a + (b - a) * sy;
  };
}

const painters = {
  plain(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) t.set(x, y, c, 0.9 + r() * 0.18);
    return t.px;
  },
  dirt(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = r();
        t.set(x, y, c, v < 0.08 ? 0.72 : v > 0.94 ? 1.16 : 0.88 + r() * 0.16);
      }
    }
    return t.px;
  },
  grassTop(size, c, r) {
    const t = tile(size);
    const b = blotches(r, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = r();
        t.set(x, y, c, (0.86 + b(x, y) * 0.16) * (v < 0.1 ? 0.84 : v > 0.92 ? 1.14 : 1));
      }
    }
    return t.px;
  },
  grassSide(size, c, r) {
    const t = tile(size);
    const dirt = painters.dirt(size, DIRT, r);
    t.px.set(dirt);
    for (let x = 0; x < size; x += 1) {
      const depth = Math.round(size * 0.19) + (r() < 0.5 ? 1 : 0) + (r() < 0.25 ? 1 : 0);
      for (let y = 0; y < depth; y += 1) t.set(x, y, c, y === depth - 1 ? 0.8 : 0.9 + r() * 0.16);
    }
    return t.px;
  },
  stone(size, c, r) {
    const t = tile(size);
    const b = blotches(r, size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = b(x, y);
        const crack = Math.abs(v - 0.5) < 0.025;
        t.set(x, y, c, crack ? 0.7 : 0.84 + v * 0.22 + (r() - 0.5) * 0.08);
      }
    }
    return t.px;
  },
  wood(size, c, r) {
    const t = tile(size);
    const board = Math.max(2, Math.round(size / 4));
    for (let k = 0; k * board < size; k += 1) {
      const tone = 0.92 + r() * 0.14;
      const seam = Math.floor(r() * size);
      for (let y = k * board; y < Math.min(size, (k + 1) * board); y += 1) {
        const last = y === (k + 1) * board - 1;
        for (let x = 0; x < size; x += 1) {
          const grain = Math.sin((x + k * 5) * 0.9 + y * 0.3) * 0.04;
          t.set(x, y, c, last || x === seam ? 0.7 : tone + grain + (r() - 0.5) * 0.06);
        }
      }
    }
    return t.px;
  },
  glass(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
        const glint = (x + y === Math.floor(size * 0.6) || x + y === Math.floor(size * 0.6) + 1) && x > 2 && y > 2;
        t.set(x, y, c, edge ? 0.85 : glint ? 1.25 : 1.05, edge ? 230 : glint ? 150 : 70);
      }
    }
    void r;
    return t.px;
  },
  water(size, c, r) {
    const t = tile(size);
    const b = blotches(r, size, 2);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) t.set(x, y, c, 0.9 + b(x, y) * 0.2, 180);
    return t.px;
  },
  leaves(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) { const v = r(); t.set(x, y, c, v < 0.18 ? 0.62 : 0.86 + v * 0.24); }
    return t.px;
  },
  // Laterne: dunkler Rahmen mit Querstreben, dahinter warmes Licht, zur Mitte heller
  lantern(size, c, r) {
    const t = tile(size);
    const frame = [92, 62, 40];
    const mid = (size - 1) / 2;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const edge = x < 2 || y < 2 || x >= size - 2 || y >= size - 2;
        const bar = x === Math.floor(mid) || x === Math.ceil(mid) || y === Math.floor(mid) || y === Math.ceil(mid);
        if (edge) { t.set(x, y, frame, (x + y) % 5 === 0 ? 0.8 : 0.96 + r() * 0.08); continue; }
        if (bar) { t.set(x, y, frame, 1.12); continue; }
        const d = Math.hypot(x - mid, y - mid) / mid;
        t.set(x, y, c, 1.18 - d * 0.32 + (r() - 0.5) * 0.04);
      }
    }
    return t.px;
  },
  // Ackerboden oben: je 4 Zeilen ein Kamm (hell) und eine Rinne (dunkel), Furchen laufen entlang x; dazu Krümel
  soilTop(size, c, r) {
    const t = tile(size);
    const ROW = [1.2, 1.07, 0.9, 0.62];
    const shift = Array.from({ length: size }, () => (r() < 0.3 ? 1 : 0));       // unebene Kanten je Spalte
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const row = (y + shift[x]) % 4;
        const v = r();
        // Krümel: helle trockene Schollen auf den Kämmen, dunkle Löcher in den Rinnen
        const clod = row < 2 && v > 0.88 ? 1.22 : row === 3 && v < 0.12 ? 0.72 : v < 0.08 ? 0.8 : 0.93 + r() * 0.14;
        t.set(x, y, c, ROW[row] * clod);
      }
    }
    return t.px;
  },
  // Ackerboden seitlich und unten: krümelige Erde, oben ein dunklerer Saum (die Furchenkante)
  soilSide(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = r();
        const edge = y === 0 ? (x % 4 === 3 ? 0.66 : 1.08) : y === 1 ? 0.9 : 1;
        t.set(x, y, c, edge * (v < 0.1 ? 0.74 : v > 0.93 ? 1.14 : 0.88 + r() * 0.16));
      }
    }
    return t.px;
  },
  // besätes Beet oben: dieselben Furchen dunkler und feucht, in jeder Rinne drei helle Saatkörner mit Schatten
  sownTop(size, c, r) {
    const t = tile(size);
    const ROW = [1.02, 0.92, 0.76, 0.54];
    const SEED = [242, 222, 168];
    const shift = Array.from({ length: size }, () => (r() < 0.3 ? 1 : 0));
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const v = r();
        t.set(x, y, c, ROW[(y + shift[x]) % 4] * (v < 0.08 ? 0.85 : 0.93 + r() * 0.14));
      }
    }
    for (let k = 0; k * 4 < size; k += 1) {
      const y = k * 4 + 3;                                   // die Rinne
      for (let n = 0; n < 3; n += 1) {
        const x = (k * 3 + n * 5 + 1) % size;
        t.set(x, y, SEED, 1); t.set((x + 1) % size, y, SEED, 0.9);
        t.set(x, y - 1, SEED, 0.7);                          // das Korn ragt aus der Rinne
        t.set((x + 2) % size, y, c, 0.36);                   // Schatten daneben
      }
    }
    return t.px;
  },
  // Sackleinen: Korbgeflecht aus 2×2-Feldern, Fäden abwechselnd waagrecht und senkrecht
  burlap(size, c, r) {
    const t = tile(size);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const across = ((x >> 1) + (y >> 1)) & 1;
        const f = across ? ((y & 1) ? 0.84 : 1.04) : ((x & 1) ? 0.84 : 1.04);
        t.set(x, y, c, f + (r() - 0.5) * 0.07);
      }
    }
    return t.px;
  },
  // Saatgutbündel seitlich: Sackleinen, oben Körner über dem Rand, darunter die Schnur mit Knoten, in der Mitte eine
  // eingestickte Möhre als Zeichen für Saatgut
  seedsSide(size, c, r) {
    const t = tile(size);
    t.px.set(painters.burlap(size, c, r));
    const CORD = [118, 80, 44];
    for (let x = 0; x < size; x += 1) {
      const g = GRAIN[(x * 7 + 3) % GRAIN.length];
      t.set(x, 0, g, x % 3 === 1 ? 0.78 : 1);                // Körner quellen über den Rand
      t.set(x, 1, c, 1.16);                                  // umgeschlagener Rand
      t.set(x, 3, CORD, 1 + ((x & 1) ? 0.1 : -0.06));
      t.set(x, 4, CORD, 0.78);
    }
    const mid = size >> 1;
    for (const [x, y] of [[mid - 1, 2], [mid, 2], [mid - 1, 5], [mid, 5], [mid - 2, 6], [mid + 1, 6]]) t.set(x, y, CORD, 0.92);
    const CARROT = [226, 132, 52], LEAF = [92, 156, 70];
    const s = size / 16;
    const px = (x, y, col, f = 1) => { for (let j = 0; j < s; j += 1) for (let i = 0; i < s; i += 1) t.set(Math.floor(x * s) + i, Math.floor(y * s) + j, col, f); };
    px(7, 8, LEAF); px(8, 8, LEAF, 0.85); px(6, 7, LEAF, 0.9); px(9, 7, LEAF);
    for (const [y, a, b] of [[9, 6, 9], [10, 6, 9], [11, 7, 8], [12, 7, 8], [13, 7, 7]]) for (let x = a; x <= b; x += 1) px(x, y, CARROT, x === a ? 1.08 : 0.94);
    return t.px;
  },
  // Saatgutbündel oben: Rand aus Sackleinen, innen Körner in Gold und Orange mit dunklen Fugen und hellen Glanzpunkten
  seedsTop(size, c, r) {
    const t = tile(size);
    t.px.set(painters.burlap(size, c, r));
    const rim = Math.max(2, Math.round(size / 8));
    for (let y = rim; y < size - rim; y += 1) {
      for (let x = rim; x < size - rim; x += 1) {
        const v = r();
        const g = GRAIN[Math.floor(r() * GRAIN.length)];
        const gap = (x + 2 * y) % 3 === 0 && v < 0.5;
        t.set(x, y, g, gap ? 0.62 : 0.92 + r() * 0.16);
      }
    }
    for (const [x, y] of [[5, 5], [10, 7], [7, 10], [11, 11]]) t.set(Math.floor(x * size / 16), Math.floor(y * size / 16), [255, 240, 186], 1);
    for (let k = rim; k < size - rim; k += 1) {                // Schattenkante innen am Rand
      t.set(k, rim, c, 0.66); t.set(rim, k, c, 0.72);
    }
    return t.px;
  },
};
const GRAIN = [[232, 176, 84], [218, 150, 62], [240, 196, 108], [206, 136, 58]];

// ---------- Hof (technik.md 11.9): Kacheln auf einem 16er-Raster, für andere Größen hochgerechnet ----------
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sh = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const WOOD = [150, 106, 66];
const SHADOW = [46, 36, 30];
const IRON = [76, 78, 86];
const CREAM = [240, 234, 220];

/** Zeichenfläche 16 × 16: set(x, y, rgb, f, alpha), get(x, y) → [r,g,b,a]; out(size) rechnet auf size hoch. */
function grid16() {
  const cells = Array.from({ length: 256 }, () => [128, 128, 128, 255]);
  const g = {
    set(x, y, rgb, f = 1, alpha = 255) {
      if (x < 0 || y < 0 || x > 15 || y > 15) return;
      cells[y * 16 + x] = [rgb[0] * f, rgb[1] * f, rgb[2] * f, alpha];
    },
    get: (x, y) => cells[(((y % 16) + 16) % 16) * 16 + (((x % 16) + 16) % 16)],
    each(fn) { for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 1) fn(x, y); },
    rect(x0, y0, x1, y1, fn) { for (let y = y0; y <= y1; y += 1) for (let x = x0; x <= x1; x += 1) fn(x, y); },
    out(size) {
      const t = tile(size);
      for (let y = 0; y < size; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const c = cells[Math.floor(y * 16 / size) * 16 + Math.floor(x * 16 / size)];
          t.set(x, y, c, 1, c[3]);
        }
      }
      return t.px;
    },
  };
  return g;
}
/** Zellmuster (kachelbar): nächster und zweitnächster Punkt je Texel → { id, d1, d2 } */
function cells16(r, n) {
  const pts = Array.from({ length: n }, () => [r() * 16, r() * 16]);
  return (x, y) => {
    let d1 = Infinity, d2 = Infinity, id = 0;
    pts.forEach(([px, py], k) => {
      for (const ox of [-16, 0, 16]) {
        for (const oy of [-16, 0, 16]) {
          const d = Math.hypot(x + 0.5 - px - ox, y + 0.5 - py - oy);
          if (d < d1) { d2 = d1; d1 = d; id = k; } else if (d < d2) d2 = d;
        }
      }
    });
    return { id, d1, d2 };
  };
}
/** waagrechte Bretter (Höhe h): Fugen dunkel, je Brett eigener Ton, leichte Maserung */
function planks(g, r, c, { h = 4, y0 = 0, y1 = 15, x0 = 0, x1 = 15, light = 1 } = {}) {
  const tones = Array.from({ length: 8 }, () => 0.92 + r() * 0.14);
  g.rect(x0, y0, x1, y1, (x, y) => {
    const k = Math.floor((y - y0) / h);
    const seam = (y - y0) % h === h - 1;
    g.set(x, y, c, light * (seam ? 0.66 : tones[k % 8] + Math.sin(x * 0.9 + k * 3) * 0.035 + (r() - 0.5) * 0.05));
  });
}

Object.assign(painters, {
  sand(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const v = r();
      const ripple = 1 + 0.045 * Math.sin((x + y * 0.5) * 1.3);
      g.set(x, y, c, ripple * (v < 0.07 ? 0.84 : v > 0.95 ? 1.1 : 0.95 + r() * 0.08));
    });
    return g.out(size);
  },
  gravel(size, c, r) {
    const g = grid16();
    const cell = cells16(r, 15);
    const tones = Array.from({ length: 15 }, () => [sh(c, 0.72), sh(c, 0.92), sh(c, 1.12), [156, 132, 108], [112, 108, 104]][Math.floor(r() * 5)]);
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      g.set(x, y, d2 - d1 < 0.8 ? [62, 58, 56] : tones[id], d2 - d1 < 0.8 ? 1 : 1.1 - d1 * 0.05);
    });
    return g.out(size);
  },
  cobble(size, c, r) {
    const g = grid16();
    const cell = cells16(r, 6);
    const tones = Array.from({ length: 6 }, () => 0.84 + r() * 0.3);
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      if (d2 - d1 < 1.1) g.set(x, y, [70, 68, 68], 0.9 + r() * 0.15);
      else g.set(x, y, c, tones[id] * (1.12 - d1 * 0.045) + (r() - 0.5) * 0.06);
    });
    return g.out(size);
  },
  logSide(size, c, r) {
    const g = grid16();
    const cols = Array.from({ length: 16 }, () => (r() < 0.22 ? 0.62 : 0.86 + r() * 0.2));
    g.each((x, y) => g.set(x, y, c, cols[x] * (0.95 + r() * 0.1) * (1 + 0.05 * Math.sin(y * 0.8 + x * 2))));
    g.rect(9, 6, 11, 8, (x, y) => g.set(x, y, c, x === 10 && y === 7 ? 0.5 : 0.7));     // Astloch
    return g.out(size);
  },
  logTop(size, c, r) {
    const g = grid16();
    const core = mixc(c, [214, 172, 112], 0.75);
    g.each((x, y) => {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 6.9) { g.set(x, y, c, 0.72 + r() * 0.12); return; }
      if (d > 6.0) { g.set(x, y, c, 0.95); return; }
      const ring = Math.floor(d * 0.9) % 2 ? 0.86 : 1.02;
      g.set(x, y, core, ring * (0.96 + r() * 0.06) * (d < 1.2 ? 0.75 : 1));
    });
    return g.out(size);
  },
  brick(size, c, r) {
    const g = grid16();
    const MORTAR = [208, 198, 184];
    const tone = new Map();
    g.each((x, y) => {
      const k = Math.floor(y / 4);
      const off = (k % 2) * 4;
      const j = Math.floor(((x + off) % 16) / 8);
      if (y % 4 === 3 || (x + off) % 8 === 0) { g.set(x, y, MORTAR, 0.92 + r() * 0.1); return; }
      const key = `${k},${j}`;
      if (!tone.has(key)) tone.set(key, 0.86 + r() * 0.24);
      g.set(x, y, c, tone.get(key) * (0.95 + r() * 0.08) * (y % 4 === 0 ? 1.08 : 1));
    });
    return g.out(size);
  },
  roof(size, c, r) {
    const g = grid16();
    const ROW = [1.14, 1.04, 0.92, 0.58];
    const tone = new Map();
    g.each((x, y) => {
      const k = Math.floor(y / 4);
      const off = (k % 2) * 2;
      const j = Math.floor(((x + off) % 16) / 4);
      const key = `${k},${j}`;
      if (!tone.has(key)) tone.set(key, 0.9 + r() * 0.18);
      const edge = (x + off) % 4 === 3 ? 0.78 : 1;
      g.set(x, y, c, ROW[y % 4] * tone.get(key) * edge * (0.97 + r() * 0.05));
    });
    return g.out(size);
  },
  thatch(size, c, r) {
    const g = grid16();
    const cols = Array.from({ length: 16 }, () => 0.66 + r() * 0.36);
    g.each((x, y) => {
      if (y === 6 || y === 14) { g.set(x, y, [104, 82, 46], 0.9 + r() * 0.15); return; }
      const tip = (y === 7 || y === 15) && r() < 0.5 ? 0.7 : 1;
      g.set(x, y, c, cols[(x + Math.floor(y / 8)) % 16] * tip * (0.92 + r() * 0.1));
    });
    return g.out(size);
  },
  hayTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const a = Math.atan2(y - 7.5, x - 7.5), d = Math.hypot(x - 7.5, y - 7.5);
      const v = r();
      g.set(x, y, c, (1.02 + 0.09 * Math.sin(a * 3 + d * 1.4)) * (v < 0.1 ? 0.78 : 0.96 + r() * 0.1));
    });
    return g.out(size);
  },
  haySide(size, c, r) {
    const g = grid16();
    const rows = Array.from({ length: 16 }, () => 0.94 + r() * 0.16);
    const TWINE = [148, 92, 52];
    g.each((x, y) => {
      if (x === 3 || x === 4 || x === 11 || x === 12) { g.set(x, y, TWINE, (x === 3 || x === 11 ? 1.1 : 0.86) + (r() - 0.5) * 0.08); return; }
      g.set(x, y, c, rows[y] * (0.95 + r() * 0.1) * (r() < 0.06 ? 0.8 : 1));
    });
    return g.out(size);
  },
  leaves(size, c, r) {
    const g = grid16();
    const b = blotches(r, 16, 4);
    g.each((x, y) => {
      const v = r();
      g.set(x, y, c, v < 0.14 ? 0.52 : v > 0.94 ? 1.22 : 0.72 + b(x, y) * 0.42);
    });
    return g.out(size);
  },
  fenceSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, 1, 0));
    const post = (x0) => g.rect(x0, 0, x0 + 2, 15, (x, y) => g.set(x, y, c, (y === 0 ? 1.2 : x === x0 ? 1.1 : x === x0 + 2 ? 0.78 : 0.96) + (r() - 0.5) * 0.06));
    for (const y0 of [3, 10]) g.rect(3, y0, 12, y0 + 2, (x, y) => g.set(x, y, c, (y === y0 ? 1.12 : y === y0 + 2 ? 0.74 : 0.95) + (r() - 0.5) * 0.06));
    post(0); post(13);
    return g.out(size);
  },
  fenceTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const ring = x < 2 || y < 2 || x > 13 || y > 13;
      g.set(x, y, c, ring ? 1.1 + (r() - 0.5) * 0.08 : 1, ring ? 255 : 0);
    });
    return g.out(size);
  },
  cloud(size, c, r) {
    const g = grid16();
    const b = blotches(r, 16, 4);
    const SHADE = [196, 210, 232];
    g.each((x, y) => {
      const v = b(x, y);
      g.set(x, y, v < 0.38 ? SHADE : c, v > 0.72 ? 1.04 : v < 0.38 ? 0.98 + (r() - 0.5) * 0.04 : 0.97 + (r() - 0.5) * 0.03);
    });
    return g.out(size);
  },
  skystone(size, c, r) {
    const g = grid16();
    const base = painters.stone(16, c, r);
    g.each((x, y) => { const i = (y * 16 + x) * 4; g.set(x, y, [base[i], base[i + 1], base[i + 2]]); });
    const VEIN = [226, 240, 255];
    let x = Math.floor(r() * 16);
    for (let y = 0; y < 16; y += 1) {
      x = (x + (r() < 0.5 ? 1 : 15)) % 16;
      g.set(x, y, VEIN, 1);
      if (r() < 0.3) g.set((x + 1) % 16, y, VEIN, 0.85);
    }
    for (let k = 0; k < 5; k += 1) g.set(Math.floor(r() * 16), Math.floor(r() * 16), [255, 246, 190], 1);
    return g.out(size);
  },
  storm(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const swirl = Math.sin(x * 0.55 + Math.sin(y * 0.45) * 2.4) * 0.14;
      g.set(x, y, c, 0.86 + swirl + (r() - 0.5) * 0.1);
    });
    const BOLT = [236, 228, 150];
    let x = 4 + Math.floor(r() * 3);
    for (let y = 1; y < 15; y += 1) {
      g.set(x, y, BOLT, y % 5 === 0 ? 1.08 : 0.94);
      if (y % 4 === 1) { x += 2; g.set(x - 1, y, BOLT, 0.9); }
    }
    return g.out(size);
  },
  envelope(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (x <= 2) { g.set(x, y, CREAM, (x === 2 ? 0.86 : 1) * (0.97 + r() * 0.04)); return; }
      g.set(x, y, c, (x === 3 || y === 15 ? 0.78 : 1) * (0.95 + r() * 0.06));
    });
    return g.out(size);
  },
  basketSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (y <= 1) { g.set(x, y, c, y === 0 ? 1.18 : 0.72); return; }
      const over = ((x >> 1) + (y >> 1)) & 1;
      g.set(x, y, c, (over ? 1.08 : 0.74) * ((x + y) & 1 ? 0.95 : 1.02) + (r() - 0.5) * 0.05);
    });
    return g.out(size);
  },
  basketTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const rim = x <= 1 || y <= 1 || x >= 14 || y >= 14;
      if (rim) { g.set(x, y, c, (x === 0 || y === 0 ? 1.22 : 1.02) + (r() - 0.5) * 0.05); return; }
      const ring = Math.round(Math.hypot(x - 7.5, y - 7.5)) % 2;
      g.set(x, y, c, (ring ? 0.62 : 0.5) + (r() - 0.5) * 0.05);
    });
    return g.out(size);
  },
  crownDim(size, c, r) {
    const g = grid16();
    const b = blotches(r, 16, 4);
    g.each((x, y) => {
      const v = r();
      g.set(x, y, c, v < 0.12 ? 0.6 : v > 0.95 ? 1.25 : 0.8 + b(x, y) * 0.35);
    });
    return g.out(size);
  },
  crownGlow(size, c, r) {
    const g = grid16();
    const b = blotches(r, 16, 4);
    const SPARK = [255, 250, 220];
    g.each((x, y) => {
      const v = r();
      if (v > 0.93) { g.set(x, y, SPARK, 1); return; }
      g.set(x, y, c, v < 0.1 ? 0.72 : 0.86 + b(x, y) * 0.2);
    });
    return g.out(size);
  },
  lichtsaat(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const petal = Math.min(Math.abs(x - 7), Math.abs(y - 7)) < 2 && Math.abs(x - 7) + Math.abs(y - 7) < 8;
      const core = Math.abs(x - 7) + Math.abs(y - 7) <= 2;
      g.set(x, y, core ? [255, 246, 165] : petal ? c : [56, 114, 88], 0.9 + r() * 0.15);
    });
    return g.out(size);
  },
  ore(size, c, r, style) {
    const g = grid16();
    const base = style === 'ore_iron' ? [100, 100, 106] : mixc([124, 124, 128], c, 0.35);
    const stone = painters.stone(16, base, r);
    g.each((x, y) => { const i = (y * 16 + x) * 4; g.set(x, y, [stone[i], stone[i + 1], stone[i + 2]]); });
    const pal = style === 'ore_copper' ? { main: [226, 128, 62], alt: [96, 178, 140], hi: [255, 196, 138] }
      : style === 'ore_iron' ? { main: [218, 176, 146], alt: [156, 84, 60], hi: [246, 222, 200] }
        : { main: sh(c, 1.3), alt: sh(c, 0.8), hi: sh(c, 1.6) };
    for (let k = 0; k < 12; k += 1) {
      const x = Math.floor(r() * 15), y = Math.floor(r() * 15);
      const col = r() < 0.3 ? pal.alt : pal.main;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]) if (r() < 0.85) g.set(x + dx, y + dy, col, 0.9 + r() * 0.15);
      g.set(x, y, pal.hi);
      g.set(x + 1, y + 1, col, 0.62);
    }
    return g.out(size);
  },
  // Bett: Kissen oben bei −z (Zeilen 0–4), darunter Laken und die gesteppte Decke
  bedTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (y <= 4) { g.set(x, y, [226, 222, 212], 0.96 + r() * 0.05); return; }
      if (y === 5) { g.set(x, y, CREAM, 1.02); return; }
      const quilt = (((x >> 2) + ((y - 6) >> 2)) & 1) ? 1.07 : 0.92;
      const stitch = x % 4 === 0 || (y - 6) % 4 === 0 ? 0.86 : 1;
      g.set(x, y, c, (x === 0 || x === 15 ? 0.8 : 1) * quilt * stitch * (0.97 + r() * 0.05));
    });
    g.rect(2, 1, 13, 4, (x, y) => {
      const edge = x === 2 || x === 13 || y === 1;
      g.set(x, y, [246, 244, 236], edge ? 0.86 : y === 4 ? 0.88 : 1.0 + (r() - 0.5) * 0.03);
    });
    return g.out(size);
  },
  bedSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (y <= 2) { g.set(x, y, c, y === 2 ? 0.7 : 1 + (r() - 0.5) * 0.06); return; }
      if (y <= 4) { g.set(x, y, CREAM, y === 4 ? 0.82 : 0.98); return; }
      if (y <= 11) { g.set(x, y, WOOD, (y === 5 ? 1.15 : y === 11 ? 0.72 : 0.96) + Math.sin(x * 0.8 + y) * 0.04 + (r() - 0.5) * 0.05); return; }
      const leg = x <= 2 || x >= 13;
      g.set(x, y, leg ? WOOD : SHADOW, leg ? (x === 0 || x === 13 ? 1 : 0.8) : 1 + (y - 12) * 0.06);
    });
    return g.out(size);
  },
  woodDark(size, c, r) {
    const g = grid16();
    planks(g, r, sh(mixc(c, WOOD, 0.5), 0.7));
    return g.out(size);
  },
  crateSide(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 3 });
    g.each((x, y) => { if (x < 2 || y < 2 || x > 13 || y > 13) g.set(x, y, c, (x === 0 || y === 0 ? 0.8 : 0.66) + (r() - 0.5) * 0.05); });
    g.rect(7, 0, 8, 15, (x, y) => g.set(x, y, [178, 58, 46], x === 7 ? 1.08 : 0.86));
    return g.out(size);
  },
  crateTop(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 4, light: 1.1 });
    g.each((x, y) => { if (x < 1 || y < 1 || x > 14 || y > 14) g.set(x, y, c, 0.66); });
    g.rect(7, 0, 8, 15, (x, y) => g.set(x, y, [178, 58, 46], x === 7 ? 1.08 : 0.86));
    g.rect(2, 9, 5, 13, (x, y) => g.set(x, y, CREAM, y === 10 || y === 12 ? (x > 2 && x < 5 ? 0.45 : 1) : 1));
    return g.out(size);
  },
  chestSide(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 4 });
    const iron = [77, 82, 88];
    for (const x of [1, 13]) g.rect(x, 0, x + 1, 15, (u, y) => g.set(u, y, iron, y % 6 === 1 ? 1.4 : 1));
    g.rect(0, 5, 15, 5, (x, y) => g.set(x, y, iron, 0.63));
    g.rect(6, 4, 9, 8, (x, y) => g.set(x, y, [199, 157, 70], x === 7 && y >= 6 ? 0.43 : 1));
    return g.out(size);
  },
  chestTop(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 4, light: 1.12 });
    for (const x of [1, 13]) g.rect(x, 0, x + 1, 15, (u, y) => g.set(u, y, [85, 91, 94], y % 6 === 1 ? 1.35 : 1));
    return g.out(size);
  },
  troughTop(size, c, r) {
    const g = grid16();
    const FEED = [210, 180, 96];
    g.each((x, y) => {
      if (x < 2 || y < 2 || x > 13 || y > 13) { g.set(x, y, c, (x === 0 || y === 0 ? 1.18 : 1.02) + (r() - 0.5) * 0.06); return; }
      if (x === 2 || y === 2) { g.set(x, y, c, 0.5); return; }
      const v = r();
      g.set(x, y, FEED, v < 0.15 ? 0.66 : 0.9 + r() * 0.2);
    });
    return g.out(size);
  },
  troughSide(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 4, y0: 1 });
    g.rect(0, 0, 15, 0, (x, y) => g.set(x, y, c, 1.2));
    g.rect(0, 1, 15, 15, (x, y) => { if (x === 2 || x === 13) g.set(x, y, [128, 132, 140], 1 + (r() - 0.5) * 0.1); });
    return g.out(size);
  },
  hiveSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const band = Math.floor(y / 3);
      g.set(x, y, c, (y % 3 === 2 ? 0.7 : band % 2 ? 1.06 : 0.92) * (0.96 + r() * 0.08) * (0.9 + 0.1 * Math.sin(Math.PI * (x + 0.5) / 16)));
    });
    g.rect(6, 11, 9, 13, (x, y) => g.set(x, y, [52, 36, 20], y === 11 ? 0.8 : 1));
    g.rect(5, 14, 10, 14, (x, y) => g.set(x, y, WOOD, 1.1));
    for (const [x, y] of [[3, 9], [12, 8], [10, 5]]) { g.set(x, y, [30, 26, 20]); g.set(x + 1, y, [250, 206, 60]); }
    return g.out(size);
  },
  hiveTop(size, c, r) {
    const g = grid16();
    planks(g, r, [140, 98, 62], { h: 4 });
    g.rect(7, 0, 8, 15, (x, y) => g.set(x, y, [140, 98, 62], x === 7 ? 1.2 : 0.7));
    return g.out(size);
  },
  tableTop(size, c, r) {
    const g = grid16();
    planks(g, r, mixc(c, [214, 170, 112], 0.4), { h: 4, light: 1.04 });
    g.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) g.set(x, y, c, 0.8); });
    return g.out(size);
  },
  tableSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (y <= 2) { g.set(x, y, c, y === 0 ? 1.16 : y === 2 ? 0.74 : 1 + (r() - 0.5) * 0.06); return; }
      const leg = x <= 2 || x >= 13;
      if (leg) { g.set(x, y, c, x === 0 || x === 13 ? 1.06 : 0.88); return; }
      g.set(x, y, SHADOW, 0.9 + (y - 3) * 0.04);
    });
    return g.out(size);
  },
  tableBottom(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const leg = (x <= 2 || x >= 13) && (y <= 2 || y >= 13);
      g.set(x, y, leg ? c : SHADOW, leg ? 0.9 : 1 + (r() - 0.5) * 0.08);
    });
    return g.out(size);
  },
  benchTop(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 5, light: 1.08 });
    g.each((x, y) => { if (x === 0 || y === 0 || x === 15 || y === 15) g.set(x, y, c, 0.7); });
    for (let k = 0; k < 5; k += 1) g.set(3 + k, 12 - k, [116, 78, 46]);                      // Hammerstiel
    g.rect(6, 5, 9, 6, (x, y) => g.set(x, y, [150, 154, 162], y === 5 ? 1.15 : 0.9));        // Hammerkopf
    g.rect(9, 9, 13, 11, (x, y) => g.set(x, y, [200, 204, 212], y === 9 ? 1.1 : 1));         // Sägeblatt
    for (let x = 9; x <= 13; x += 2) g.set(x, 12, [120, 124, 132]);
    g.rect(13, 8, 14, 12, (x, y) => g.set(x, y, [176, 70, 50]));                              // Griff
    return g.out(size);
  },
  benchSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      if (y <= 3) { g.set(x, y, c, y === 0 ? 1.18 : y === 3 ? 0.66 : 1.02 + (r() - 0.5) * 0.06); return; }
      if (x <= 1 || x >= 14) { g.set(x, y, c, x === 0 || x === 14 ? 1 : 0.82); return; }
      if (y >= 12 && y <= 13) { g.set(x, y, c, y === 12 ? 1.04 : 0.72); return; }
      g.set(x, y, SHADOW, 1.1);
    });
    g.rect(4, 5, 11, 9, (x, y) => g.set(x, y, c, x === 4 || y === 5 ? 1.1 : x === 11 || y === 9 ? 0.7 : 0.96));
    g.rect(7, 7, 8, 7, (x, y) => g.set(x, y, [214, 176, 84]));
    return g.out(size);
  },
  stoneBase(size, c, r) {
    return painters.stone(size, sh(c, 0.85), r);
  },
  ovenSide(size, c, r) {
    const g = grid16();
    const MORTAR = [96, 86, 82];
    g.each((x, y) => {
      const k = Math.floor(y / 4), off = (k % 2) * 3;
      g.set(x, y, y % 4 === 3 || (x + off) % 6 === 0 ? MORTAR : c, (0.92 + r() * 0.14) * (y % 4 === 0 ? 1.06 : 1));
    });
    g.rect(3, 6, 12, 14, (x, y) => {
      if ((y === 6 && (x === 3 || x === 12)) || (y === 6 && (x === 4 || x === 11) && false)) return;
      const rim = x === 3 || x === 12 || y === 6 || y === 14;
      if (rim) { g.set(x, y, [44, 32, 30]); return; }
      const d = Math.hypot((x - 7.5) / 4.5, (y - 13) / 6.5);
      g.set(x, y, mixc([255, 214, 110], [214, 80, 36], Math.min(1, d)), 1);
    });
    for (const x of [5, 7, 8, 10]) g.set(x, 13, [255, 244, 180]);
    return g.out(size);
  },
  ovenTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d < 2.6) { g.set(x, y, [30, 24, 24], 1); return; }
      if (d < 3.6) { g.set(x, y, c, 0.66); return; }
      const k = Math.floor(y / 4), off = (k % 2) * 3;
      g.set(x, y, y % 4 === 3 || (x + off) % 6 === 0 ? [96, 86, 82] : c, 0.92 + r() * 0.14);
    });
    return g.out(size);
  },
  stoveTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, (x === 0 || y === 0 || x === 15 || y === 15 ? 1.2 : 0.88) + (r() - 0.5) * 0.05));
    for (const [cx, cy, hot] of [[4, 4, false], [11, 4, false], [4, 11, false], [11, 11, true]]) {
      g.rect(cx - 3, cy - 3, cx + 3, cy + 3, (x, y) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d > 3.2) return;
        if (d > 2.3) g.set(x, y, [38, 40, 44]);
        else g.set(x, y, hot ? [236, 96, 52] : [92, 94, 102], hot ? 1 - d * 0.08 : d < 1 ? 1.2 : 1);
      });
    }
    return g.out(size);
  },
  stoveSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, (y <= 1 ? 1.2 : y >= 14 ? 0.6 : 0.9) + (r() - 0.5) * 0.05));
    g.rect(2, 3, 13, 12, (x, y) => g.set(x, y, [56, 58, 64], x === 2 || y === 3 ? 1.2 : x === 13 || y === 12 ? 0.8 : 1));
    g.rect(4, 5, 11, 8, (x, y) => g.set(x, y, mixc([255, 196, 96], [210, 92, 44], (y - 5) / 3), 1));
    g.rect(5, 10, 10, 10, (x, y) => g.set(x, y, [216, 176, 84], 1.05));
    return g.out(size);
  },
  ironBottom(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, 0.6 + r() * 0.08));
    return g.out(size);
  },
  forgeTop(size, c, r) {
    const g = grid16();
    const b = blotches(r, 16, 4);
    g.each((x, y) => {
      if (x < 3 || y < 3 || x > 12 || y > 12) { g.set(x, y, c, 1.12 + (r() - 0.5) * 0.14); return; }
      const v = r();
      if (v < 0.22) { g.set(x, y, [44, 38, 38], 1); return; }
      g.set(x, y, mixc([255, 86, 30], [255, 222, 110], b(x, y)), 1);
    });
    return g.out(size);
  },
  forgeSide(size, c, r) {
    const g = grid16();
    const cell = cells16(r, 5);
    g.each((x, y) => {
      const { d1, d2 } = cell(x, y);
      g.set(x, y, d2 - d1 < 1 ? [52, 50, 52] : c, d2 - d1 < 1 ? 1 : 1.08 - d1 * 0.03 + (r() - 0.5) * 0.08);
    });
    g.rect(3, 5, 12, 8, (x, y) => {
      const rim = y === 5 || y === 8 || x === 3 || x === 12;
      g.set(x, y, rim ? [36, 30, 30] : mixc([255, 230, 130], [240, 96, 40], Math.abs(y - 6.5) / 1.5), 1);
    });
    return g.out(size);
  },
  loomSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const frame = x <= 1 || x >= 14 || y <= 1 || y >= 14;
      if (frame) { g.set(x, y, c, (x === 0 || y === 0 ? 1.12 : 0.86) + (r() - 0.5) * 0.06); return; }
      if (y === 5) { g.set(x, y, c, 0.9); return; }
      if (y >= 8 && y <= 12) {
        const band = [[206, 72, 70], CREAM, [72, 112, 196], CREAM, [206, 72, 70]][y - 8];
        g.set(x, y, band, x % 2 ? 0.9 : 1.04);
        return;
      }
      g.set(x, y, x % 2 ? [236, 228, 210] : [70, 54, 42], x % 2 ? 0.96 : 1);
    });
    return g.out(size);
  },
  loomTop(size, c, r) {
    const g = grid16();
    planks(g, r, c, { h: 8 });
    g.rect(2, 6, 13, 9, (x, y) => g.set(x, y, x % 2 ? [236, 228, 210] : [72, 112, 196], 0.96));
    return g.out(size);
  },
  barrelSide(size, c, r) {
    const g = grid16();
    const tones = Array.from({ length: 8 }, (_, k) => (k % 2 ? 1.05 : 0.93) + (r() - 0.5) * 0.06);
    g.each((x, y) => {
      if (y === 2 || y === 3 || y === 12 || y === 13) { g.set(x, y, IRON, y === 2 || y === 12 ? 1.3 : 0.9); return; }
      const bulge = 0.8 + 0.2 * Math.sin(Math.PI * (x + 0.5) / 16);
      g.set(x, y, c, (x % 2 === 1 ? 0.72 : tones[x >> 1]) * bulge * (0.97 + r() * 0.05));
    });
    return g.out(size);
  },
  barrelTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const d = Math.hypot(x - 7.5, y - 7.5);
      if (d > 7.4) { g.set(x, y, [44, 32, 26]); return; }
      if (d > 6.2) { g.set(x, y, IRON, 1.1); return; }
      g.set(x, y, c, (y % 3 === 2 ? 0.76 : 1.12) + (r() - 0.5) * 0.06);
    });
    return g.out(size);
  },
});

/** Stile mit eigenen Kacheln je Flächenart: Name des Malers für oben, seitlich und unten. */
const FACES = {
  soil: { top: 'soilTop', side: 'soilSide', bottom: 'soilSide' },
  sown: { top: 'sownTop', side: 'soilSide', bottom: 'soilSide' },
  seeds: { top: 'seedsTop', side: 'seedsSide', bottom: 'burlap' },
  log: { top: 'logTop', side: 'logSide', bottom: 'logTop' },
  hay: { top: 'hayTop', side: 'haySide', bottom: 'hayTop' },
  fence: { top: 'fenceTop', side: 'fenceSide', bottom: 'fenceTop' },
  bed: { top: 'bedTop', side: 'bedSide', bottom: 'woodDark' },
  crate: { top: 'crateTop', side: 'crateSide', bottom: 'woodDark' },
  chest: { top: 'chestTop', side: 'chestSide', bottom: 'woodDark' },
  trough: { top: 'troughTop', side: 'troughSide', bottom: 'woodDark' },
  hive: { top: 'hiveTop', side: 'hiveSide', bottom: 'woodDark' },
  table: { top: 'tableTop', side: 'tableSide', bottom: 'tableBottom' },
  workbench: { top: 'benchTop', side: 'benchSide', bottom: 'woodDark' },
  oven: { top: 'ovenTop', side: 'ovenSide', bottom: 'stoneBase' },
  stove: { top: 'stoveTop', side: 'stoveSide', bottom: 'ironBottom' },
  forge: { top: 'forgeTop', side: 'forgeSide', bottom: 'stoneBase' },
  loom: { top: 'loomTop', side: 'loomSide', bottom: 'woodDark' },
  barrel: { top: 'barrelTop', side: 'barrelSide', bottom: 'barrelTop' },
  basket: { top: 'basketTop', side: 'basketSide', bottom: 'woodDark' },
};
/** Stile mit einer Kachel für alle Flächen, deren Maler anders heißt als der Stil. */
const SINGLE = { ore_copper: 'ore', ore_iron: 'ore', ore_glimmer: 'ore', crown_dim: 'crownDim', crown_glow: 'crownGlow' };

/** Texturstapel für die Blocktabelle. Siehe Kopfkommentar. */
export function buildAtlas(blocks, { size = TILE } = {}) {
  const list = blocks?.list || [];
  const tiles = [painters.plain(size, [150, 150, 150], rng(1))];
  const layerOf = new Uint16Array(Math.max(1, list.length) * 3);
  list.forEach((def, n) => {
    if (n === 0 || !def) return;                         // Luft wird nie gezeichnet
    const style = styleOf(def);
    const c = def.color || [160, 160, 160];
    const seed = hash(def.id || String(n));
    const add = (px) => { tiles.push(px); return tiles.length - 1; };
    if (style === 'grass') {
      layerOf[n * 3 + KIND.top] = add(painters.grassTop(size, c, rng(seed)));
      layerOf[n * 3 + KIND.side] = add(painters.grassSide(size, c, rng(seed + 1)));
      layerOf[n * 3 + KIND.bottom] = add(painters.dirt(size, DIRT, rng(seed + 2)));
      return;
    }
    if (FACES[style]) {
      const f = FACES[style];
      layerOf[n * 3 + KIND.top] = add(painters[f.top](size, c, rng(seed), style));
      layerOf[n * 3 + KIND.side] = add(painters[f.side](size, c, rng(seed + 1), style));
      layerOf[n * 3 + KIND.bottom] = f.bottom === f.side ? layerOf[n * 3 + KIND.side] : f.bottom === f.top ? layerOf[n * 3 + KIND.top]
        : add(painters[f.bottom](size, c, rng(seed + 2), style));
      return;
    }
    const layer = add(painters[SINGLE[style] || style](size, c, rng(seed), style));
    layerOf[n * 3] = layerOf[n * 3 + 1] = layerOf[n * 3 + 2] = layer;
  });
  const pixels = new Uint8Array(size * size * 4 * tiles.length);
  tiles.forEach((px, i) => pixels.set(px, i * size * size * 4));
  return { size, layers: tiles.length, pixels, layerOf };
}

// ---------- 7W · Wildnis (technik.md 16.1): Ruinen der Former und Wiesenpflanzen ----------
//   former_stone       seitlich versetzte helle Quader mit eingeritzten Glimmerrillen, oben Platte mit Kreisglyphe
//   former_cache       Steintruhe: seitlich Deckelfuge, Glimmerband und goldenes Schloss, oben Deckel mit Sternglyphe
//   former_cache_open  dieselbe Truhe geöffnet: Band erloschen, oben dunkles, leeres Inneres
//   inscription        seitlich Sandsteintafel mit vier Zeilen Formerzeichen, oben schlichte Platte
//   wild_poppy, wild_bluebell, wild_daisy, wild_thyme, wild_sorrel, wild_fern
//                      Pflanzen auf durchsichtigem Grund (Deckkraft 0 außerhalb): seitlich Stängel mit Blüten, oben Blütenstand
const GLYPH = [92, 204, 192];
const GOLD = [218, 184, 92];
const STEM = [66, 124, 56];

function formerCourses(g, r, c) {
  g.each((x, y) => {
    const off = (y >> 3) ? 4 : 0;
    const seam = (y & 7) === 7 || ((x + off) & 7) === 7;
    g.set(x, y, seam ? sh(c, 0.6) : c, seam ? 1 : 0.92 + r() * 0.12 + ((y & 7) === 0 ? 0.08 : 0));
  });
}
/** Pflanzenkachel: Grund durchsichtig, dann Stängel und Blüten nach Plan. */
function plantTile(draw) {
  const g = grid16();
  g.each((x, y) => g.set(x, y, [0, 0, 0], 1, 0));
  draw(g);
  return g;
}
const stem = (g, x, y0, y1, col = STEM) => { for (let y = y0; y <= y1; y += 1) g.set(x, y, col, y === y0 ? 1.15 : 0.95); };
const leaf = (g, x, y, dir, col = STEM) => { g.set(x + dir, y, col, 1.08); g.set(x + 2 * dir, y - 1, col, 0.92); };
const PLANTS = {
  wild_poppy: {
    side(g, c) {
      for (const [x, top] of [[4, 5], [9, 3], [12, 7]]) {
        stem(g, x, top + 2, 15); leaf(g, x, 12, x < 8 ? 1 : -1);
        g.rect(x - 1, top, x + 1, top + 1, (u, v) => g.set(u, v, c, v === top ? 1.1 : 0.92));
        g.set(x - 2, top + 1, c, 0.85); g.set(x + 2, top + 1, c, 0.85); g.set(x, top + 1, [40, 28, 30]);
      }
    },
    top(g, c) {
      for (const [x, y] of [[4, 4], [11, 6], [6, 11]]) {
        g.rect(x - 1, y - 1, x + 1, y + 1, (u, v) => g.set(u, v, c, 0.95 + ((u + v) & 1) * 0.12));
        g.set(x, y, [40, 28, 30]);
      }
      for (const [x, y] of [[9, 10], [12, 12], [2, 8]]) g.set(x, y, STEM);
    },
  },
  wild_bluebell: {
    side(g, c) {
      for (const [x, top] of [[3, 4], [8, 2], [12, 5]]) {
        stem(g, x, top, 15); g.set(x + 1, top, STEM, 1.1); leaf(g, x, 13, x < 8 ? 1 : -1);
        for (const k of [0, 3]) {
          const y = top + 1 + k;
          g.rect(x + 1, y, x + 2, y + 1, (u, v) => g.set(u, v, c, v === y ? 1.12 : 0.88));
          g.set(x + 1, y + 2, c, 0.72);
        }
      }
    },
    top(g, c) {
      for (const [x, y] of [[4, 5], [10, 4], [8, 10], [3, 12], [12, 12]]) {
        g.set(x, y, c, 1.08); g.set(x + 1, y, c, 0.9); g.set(x, y + 1, c, 0.85);
        g.set(x - 1, y, STEM);
      }
    },
  },
  wild_daisy: {
    side(g, c) {
      for (const [x, top] of [[4, 4], [10, 2], [13, 7]]) {
        stem(g, x, top + 1, 15); leaf(g, x, 12, x < 8 ? 1 : -1);
        g.rect(x - 2, top, x + 2, top, (u) => g.set(u, top, c, 0.95 + r8(u) * 0.1));
        g.set(x - 1, top - 1, c, 0.9); g.set(x + 1, top - 1, c, 0.9);
        g.set(x, top, [242, 196, 58]); g.set(x, top - 1, [232, 182, 50]);
      }
    },
    top(g, c) {
      for (const [x, y] of [[4, 4], [11, 5], [6, 11], [12, 12]]) {
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0], [0, -2], [0, 2]]) g.set(x + dx, y + dy, c, 0.9 + ((dx + dy) & 1) * 0.1);
        g.set(x, y, [242, 196, 58]);
      }
    },
  },
  wild_thyme: {
    side(g, c) {
      for (let x = 1; x <= 14; x += 1) {
        const top = 9 + ((x * 7) % 3);
        for (let y = top; y <= 15; y += 1) g.set(x, y, STEM, y === top ? 1.1 : 0.82 + ((x + y) % 3) * 0.08);
        if (x % 2) g.set(x, top - 1, c, 1.05);
        if (x % 4 === 1) g.set(x, top - 2, c, 0.9);
      }
    },
    top(g, c) {
      g.each((x, y) => {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d > 7) return;
        g.set(x, y, (x * 3 + y * 5) % 7 === 0 ? c : STEM, 0.82 + ((x + y) & 1) * 0.16);
      });
    },
  },
  wild_sorrel: {
    side(g, c) {
      for (const [x, top] of [[5, 2], [10, 4]]) {
        stem(g, x, top, 15);
        for (let y = top; y < top + 6; y += 1) if (y % 2 === 0) { g.set(x - 1, y, c, 0.95); g.set(x + 1, y + 1, c, 0.85); }
      }
      for (const [x0, y0] of [[1, 11], [8, 12], [12, 10]]) g.rect(x0, y0, x0 + 2, y0 + 3, (u, v) => g.set(u, v, [92, 150, 64], 0.9 + (u === x0 ? 0.15 : 0)));
    },
    top(g, c) {
      g.each((x, y) => {
        const a = Math.abs(x - 7.5), b = Math.abs(y - 7.5);
        if (Math.min(a, b) < 1.6 && a + b < 7.5) g.set(x, y, [92, 150, 64], 0.88 + ((x + y) & 1) * 0.14);
      });
      for (const [x, y] of [[7, 7], [8, 8], [5, 9], [10, 6]]) g.set(x, y, c, 1);
    },
  },
  wild_fern: {
    side(g, c) {
      for (const [x0, dir] of [[7, -1], [8, 1], [7, 0]]) {
        let x = x0;
        for (let y = 15; y >= 3; y -= 1) {
          if (dir && y % 3 === 0) x += dir;
          if (x < 0 || x > 15) break;
          g.set(x, y, c, 0.88 + (y % 2) * 0.12);
          if (y % 2 === 0 && y < 13) { g.set(x - 1, y, c, 0.78); g.set(x + 1, y, c, 0.78); }
        }
      }
    },
    top(g, c) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        for (let k = 1; k <= 6; k += 1) {
          const x = 7 + dx * k, y = 7 + dy * k;
          g.set(x, y, c, 0.85 + (k % 2) * 0.15);
          if (k % 2 === 0) { g.set(x + dy, y + dx, c, 0.75); g.set(x - dy, y - dx, c, 0.75); }
        }
      }
      g.set(7, 7, c, 0.7);
    },
  },
};
const r8 = (n) => ((n * 37) % 8) / 8;

Object.assign(painters, {
  formerSide(size, c, r) {
    const g = grid16();
    formerCourses(g, r, c);
    for (const [x, y] of [[2, 2], [3, 2], [4, 2], [2, 3], [2, 4], [4, 4], [9, 11], [10, 11], [11, 11], [11, 12], [11, 13], [9, 13], [10, 13]]) g.set(x, y, GLYPH, 0.88);
    return g.out(size);
  },
  formerTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, x === 0 || y === 0 ? 1.1 : x === 15 || y === 15 ? 0.66 : 0.94 + r() * 0.1));
    g.each((x, y) => { if (Math.abs(Math.hypot(x - 7.5, y - 7.5) - 4.3) < 0.55) g.set(x, y, GLYPH, 0.84); });
    g.rect(7, 7, 8, 8, (x, y) => g.set(x, y, GLYPH, 1.1));
    return g.out(size);
  },
  cacheSide(size, c, r, style) {
    const g = grid16();
    const open = style === 'former_cache_open';
    g.each((x, y) => g.set(x, y, c, x <= 1 || x >= 14 || y >= 14 ? 0.7 : y <= 3 ? 1.08 : 0.94 + r() * 0.1));
    g.rect(0, 4, 15, 4, (x, y) => g.set(x, y, SHADOW, 1));
    g.rect(2, 6, 13, 7, (x, y) => g.set(x, y, open ? [58, 70, 72] : GLYPH, open ? 1 : (x % 3 ? 0.92 : 1.18)));
    g.rect(6, 8, 9, 11, (x, y) => g.set(x, y, open ? [96, 88, 72] : GOLD, x === 6 || y === 8 ? 1.15 : 0.92));
    g.rect(7, 9, 8, 10, (x, y) => g.set(x, y, SHADOW, 1));
    return g.out(size);
  },
  cacheTop(size, c, r, style) {
    const g = grid16();
    const open = style === 'former_cache_open';
    g.each((x, y) => {
      const rim = x <= 1 || y <= 1 || x >= 14 || y >= 14;
      if (open && !rim) { g.set(x, y, [34, 30, 30], 0.9 + r() * 0.25); return; }
      g.set(x, y, c, rim ? 0.82 : 1.04 + (r() - 0.5) * 0.08);
    });
    if (!open) {
      for (let k = -4; k <= 4; k += 1) { g.set(7 + k, 7, GLYPH, 0.9); g.set(7, 7 + k, GLYPH, 0.9); }
      for (let k = -2; k <= 2; k += 1) { g.set(7 + k, 7 + k, GOLD, 1); g.set(7 + k, 7 - k, GOLD, 1); }
    } else {
      for (const [x, y] of [[5, 6], [10, 9], [8, 12]]) g.set(x, y, GOLD, 0.7);
    }
    return g.out(size);
  },
  inscriptionSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, x === 0 || y === 0 ? 1.12 : x === 15 || y === 15 ? 0.7 : 0.95 + r() * 0.1));
    for (let row = 0; row < 4; row += 1) {
      const y = 3 + row * 3;
      for (let x = 2; x <= 13; x += 1) {
        const v = r();
        if (v < 0.55) g.set(x, y, v < 0.18 ? GOLD : GLYPH, 0.86 + r() * 0.2);
        if (v < 0.2) g.set(x, y + 1, GLYPH, 0.7);
      }
    }
    return g.out(size);
  },
  inscriptionTop(size, c, r) {
    const g = grid16();
    g.each((x, y) => g.set(x, y, c, x === 0 || y === 0 ? 1.1 : x === 15 || y === 15 ? 0.7 : 0.9 + r() * 0.1));
    return g.out(size);
  },
});
for (const [style, plan] of Object.entries(PLANTS)) {
  painters[`${style}Side`] = (size, c) => { const g = plantTile((t) => plan.side(t, c)); return g.out(size); };
  painters[`${style}Top`] = (size, c) => { const g = plantTile((t) => plan.top(t, c)); return g.out(size); };
  FACES[style] = { top: `${style}Top`, side: `${style}Side`, bottom: `${style}Top` };
  STYLES.add(style);
}
Object.assign(FACES, {
  former_stone: { top: 'formerTop', side: 'formerSide', bottom: 'formerTop' },
  former_cache: { top: 'cacheTop', side: 'cacheSide', bottom: 'stoneBase' },
  former_cache_open: { top: 'cacheTop', side: 'cacheSide', bottom: 'stoneBase' },
  inscription: { top: 'inscriptionTop', side: 'inscriptionSide', bottom: 'inscriptionTop' },
});
for (const style of ['former_stone', 'former_cache', 'former_cache_open', 'inscription']) STYLES.add(style);
