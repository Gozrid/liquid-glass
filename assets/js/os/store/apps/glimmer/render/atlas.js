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
//     crown_heart warmes Gold mit einem hellen Stern aus zwei Hälften in der Mitte jeder Fläche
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
  'cloud', 'skystone', 'storm', 'basket', 'envelope', 'crown_dim', 'crown_glow', 'crown_heart', 'former_wheel', 'former_dark', 'former_light']);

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
  crownHeart(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const dx = Math.abs(x - 7.5), dy = Math.abs(y - 7.5), d = dx + dy, rim = Math.max(dx, dy) > 7;
      const seam = dx < 1 && d < 5.5;                     // die Naht zwischen den beiden Hälften
      if (d < 6) { g.set(x, y, seam ? [255, 214, 112] : [255, 247, 205], 1); return; }
      g.set(x, y, c, rim ? 0.68 : d < 8 ? 0.82 : 0.96 + (r() - 0.5) * 0.1);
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
    g.each((x, y) => {
      if (x < 2 || y < 2 || x > 13 || y > 13) { g.set(x, y, c, (x === 0 || y === 0 ? 1.18 : 1.02) + (r() - 0.5) * 0.06); return; }
      if (x === 2 || y === 2) { g.set(x, y, c, 0.5); return; }
      g.set(x, y, c, (y % 4 === 1 ? 0.46 : 0.6) + (r() - 0.5) * 0.08);                 // leer: dunkle Bretter, das Futter zeichnet actors.js · feedParts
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
const SINGLE = { ore_copper: 'ore', ore_iron: 'ore', ore_glimmer: 'ore', crown_dim: 'crownDim', crown_glow: 'crownGlow', crown_heart: 'crownHeart', former_dark: 'gaugeStone', former_light: 'gaugeStone' };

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
      const face = (kind, salt) => (f.like?.[kind] ? layerOf[list.findIndex((b) => b.id === f.like[kind]) * 3 + KIND[kind]] : add(painters[f[kind]](size, c, rng(seed + salt), style)));
      layerOf[n * 3 + KIND.top] = face('top', 0);
      layerOf[n * 3 + KIND.side] = face('side', 1);
      layerOf[n * 3 + KIND.bottom] = f.like?.bottom ? face('bottom', 2) : f.like ? layerOf[n * 3 + KIND.top] : f.bottom === f.side ? layerOf[n * 3 + KIND.side] : f.bottom === f.top ? layerOf[n * 3 + KIND.top]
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
//   former_wheel       Rad aus hellem Stein mit acht Speichen und goldener Nabe, oben und unten wie der Formerstein (G2)
//   former_dark        dunkle Steinplatte mit erloschener Raute · former_light dieselbe Platte, die Raute leuchtet (G2)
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
  wheelSide(size, c, r) {
    const g = grid16();
    g.each((x, y) => {
      const dx = x - 7.5, dy = y - 7.5, d = Math.hypot(dx, dy);
      const spoke = Math.abs(dx) < 1 || Math.abs(dy) < 1 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 0.9;
      if (d < 2.2) g.set(x, y, GOLD, d < 1.2 ? 1.2 : 0.9);
      else if (d > 5.4 && d < 7.6) g.set(x, y, c, (dy < 0 ? 1.14 : 0.92) + (r() - 0.5) * 0.06);
      else if (d <= 5.4 && spoke) g.set(x, y, c, 0.98);
      else g.set(x, y, [58, 60, 66], 0.84 + r() * 0.2);
    });
    return g.out(size);
  },
  gaugeStone(size, c, r, style) {
    const g = grid16(), lit = style === 'former_light';
    g.each((x, y) => {
      const d = Math.abs(x - 7.5) + Math.abs(y - 7.5), rim = x === 0 || y === 0 || x === 15 || y === 15;
      if (d < 6) g.set(x, y, lit ? (d < 3 ? [244, 255, 250] : [176, 246, 232]) : [60, 66, 74], lit ? 1 : d < 3 ? 0.9 : 0.6);
      else g.set(x, y, c, rim ? 0.5 : 0.92 + r() * 0.12);
    });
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
  former_wheel: { side: 'wheelSide', like: { top: 'block.former_stone' } },
  former_cache: { top: 'cacheTop', side: 'cacheSide', like: { bottom: 'block.forge' } },          // steht immer auf, die Unterseite sieht niemand
  former_cache_open: { top: 'cacheTop', side: 'cacheSide', like: { bottom: 'block.forge' } },
  inscription: { top: 'inscriptionTop', side: 'inscriptionSide', bottom: 'inscriptionTop' },
});
for (const style of ['former_stone', 'former_cache', 'former_cache_open', 'inscription']) STYLES.add(style);

// ---------------------------------------------------------------------------
// 7B · Baustoffe und Möbel (technik.md 16.7): Stilname = Kennung ohne 'block.'. Alle Kacheln auf dem 16er-Raster.
//   Farbfamilien (eine Kachel, Farbe aus def.color, so bleibt jede Farbe eine eigene Kachel). Jede Farbe hat ihren eigenen
//   Stilnamen (wool_red, plaster_blue, …), gezeichnet vom Maler der Familie; DYE_SUFFIXES nennt die Farben wie DYES in blocks.js:
//     wool        Strickmaschen in senkrechten Reihen          plaster  glatter Putz mit feinen Körnern und Kellenspuren
//     shingle     Holzschindeln in versetzten Reihen mit Schattenkante
//   Baustoffe (eine Kachel, beam oben und unten Hirnholz):
//     plank_dark, plank_light  Dielen mit versetzten Stößen und Nägeln     parquet  Würfelparkett aus hellen und dunklen Stäben
//     beam        seitlich Längsmaserung mit Fasen, oben Hirnholz         timber   Kalkputz in dunklem Balkenrahmen mit Strebe
//     slate       Schieferschuppen                     copper_roof  Stehfalz mit Grünspan       stone_brick  große Quader
//     paving      kleine Pflastersteine                flagstone    große flache Platten        sandstone    Sandsteinlagen
//     tiles       Fliesen mit blauem Muster            casement     Holzrahmen mit Sprossenkreuz, durchscheinend
//     glass_lead  runde Butzen in Blei, durchscheinend stained      farbige Scheiben in Blei, durchscheinend
//     lattice     Rautengitter, Lücken mit Deckkraft 0 (Ausschnitt)   cobble_moss  Bruchstein mit Moospolstern
//   Natur: clay Lehm mit Trockenrissen · moss oben Moospolster, seitlich Moos über Erde · pebbles runde Kiesel · mulch Rindenstücke
//   Möbel (oben, seitlich, unten wie oben; Ausschnitt heißt: Lücken mit Deckkraft 0, render/mesh.js CUT_STYLES):
//     chair       oben Sitzkissen mit Lehne bei −z, seitlich Zarge und Beine (Ausschnitt)
//     stool       oben runder Sitz, seitlich Sitzkante und gespreizte Beine (Ausschnitt)
//     settle      oben zwei lange Sitzbretter, seitlich Zarge, Beine und Querstrebe (Ausschnitt)
//     armchair    oben Polster mit Armlehnen und Rückenlehne, seitlich Polster mit Knöpfen und Holzfüßen (Ausschnitt)
//     shelf       seitlich Fächer mit bunten Buchrücken      cupboard  zwei Türen mit Füllung und Knäufen
//     dresser     drei Schubladen mit Kupfergriffen          clock     seitlich Zifferblatt und Pendel hinter Glas
//     painting    seitlich Landschaft im Goldrahmen           tapestry  gewebtes Rautenmuster mit Borten (eine Kachel)
//     mirror      seitlich Spiegelglas mit Glanzstreifen      tiled_stove  grüne Kacheln mit Messingtür (leuchtet 6)
//     flowerpot   Tontopf mit Minzbusch (Ausschnitt)          planter  Kasten mit Ringelblumen (Ausschnitt)
//     sky_globe   Himmelskugel mit Sternbild im Messingring (Ausschnitt)   music_box  Kästchen mit Notenwalze
//     painted_cupboard  zwei Türen mit gemalten Sträußen      mosaic_table  oben Sternmosaik (Ausschnitt)
//   Licht (Ausschnitt außer fireplace): candle Kerze im Halter · lampion Papierlaterne mit Rippen · torch Fackel
//     floor_lamp Schirm, Stange und Fuß · star achtzackige Sternlaterne (eine Kachel) · fireplace Steinkamin mit Feuer
//     chandelier Kronleuchter mit Kette und Kerzen · lamp_post Laternenkopf über dem Pfahl
// ---------------------------------------------------------------------------
const NONE7 = [0, 0, 0];
const BRASS = [214, 176, 84];
const DARK_WOOD = [92, 64, 42];
const FLAME = [[255, 246, 196], [255, 214, 104], [246, 146, 52]];
/** Maler aus einer Zeichenfunktion auf grid16: fn(g, c, r). clear: alle Zellen zuerst mit Deckkraft 0. */
const draw16 = (fn, clear = false) => (size, c, r) => {
  const g = grid16();
  if (clear) g.each((x, y) => g.set(x, y, NONE7, 1, 0));
  fn(g, c, r);
  return g.out(size);
};
/** Waagrechte Bretter mit versetzten Stößen; je Brett eigener Ton und ein Stoß an anderer Stelle. */
function boards(g, r, c, { h = 4, nails = false, light = 1 } = {}) {
  for (let k = 0; k * h < 16; k += 1) {
    const tone = (0.9 + r() * 0.16) * light;
    const joint = (k * 5 + Math.floor(r() * 4)) % 16;
    g.rect(0, k * h, 15, Math.min(15, k * h + h - 1), (x, y) => {
      const seam = y === k * h + h - 1;
      const grain = Math.sin(x * 0.7 + k * 2.3 + Math.sin(x * 0.21 + k) * 2) * 0.05;
      g.set(x, y, c, seam ? 0.62 : x === joint ? 0.68 : tone + grain + (r() - 0.5) * 0.05);
    });
    if (nails) for (const x of [(joint + 2) % 16, (joint + 14) % 16]) g.set(x, k * h + 1, [64, 58, 54], 1);
  }
}
/** Flamme (Tropfenform) um die Mitte cx (auch zwischen zwei Spalten, etwa 7.5) mit Spitze in Zeile y0 über `rows` Zeilen. */
function flame(g, cx, y0, rows, half = 2) {
  for (let y = 0; y < rows; y += 1) {
    const w = half * Math.sin(Math.PI * (y + 1) / (rows + 0.6));
    const left = Math.min(Math.round(cx - 0.5), Math.ceil(cx - w - 0.5)), right = Math.max(Math.round(cx - 0.5), Math.floor(cx + w - 0.5));
    for (let x = left; x <= right; x += 1) {
      const edge = (x === left || x === right) && right - left >= 2;
      g.set(x, y0 + y, FLAME[edge ? 2 : y > rows / 2 ? 1 : 0], 1);
    }
  }
}
const disc = (x, y, cx, cy, rad) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= rad;

Object.assign(painters, {
  // ---------- Farbfamilien ----------
  wool: draw16((g, c, r) => {
    const K = [[1.1, 0.93, 0.93, 1.1], [1.02, 1.08, 1.08, 1.02], [0.95, 1.01, 1.01, 0.95], [0.8, 0.9, 0.9, 0.8]];
    g.each((x, y) => {
      const v = r();
      g.set(x, y, c, K[y % 4][x % 4] * (v > 0.96 ? 1.08 : v < 0.04 ? 0.9 : 0.98 + r() * 0.04));
    });
  }),
  plaster: draw16((g, c, r) => {
    const b = blotches(r, 16, 4);
    g.each((x, y) => {
      const v = r();
      const trowel = 0.025 * Math.sin((x * 0.8 + y * 0.35) + Math.sin(y * 0.5) * 2);
      g.set(x, y, c, (0.95 + b(x, y) * 0.07 + trowel) * (v < 0.05 ? 0.92 : v > 0.97 ? 1.05 : 1));
    });
  }),
  shingle: draw16((g, c, r) => {
    const ROW = [0.74, 1.08, 1.0, 0.92];                                     // oben Schatten der Reihe darüber
    for (let k = 0; k < 4; k += 1) {
      const off = (k % 2) * 2;
      const tones = Array.from({ length: 4 }, () => 0.86 + r() * 0.2);
      g.rect(0, k * 4, 15, k * 4 + 3, (x, y) => {
        const v = y - k * 4, u = (x + off) % 4, piece = Math.floor(((x + off) % 16) / 4);
        const gap = u === 0 && v > 0 ? 0.72 : 1;
        const round = v === 3 && (u === 0 || u === 3) ? 0.8 : 1;
        const grain = u === 2 && (y + piece) % 3 === 0 ? 0.9 : 1;
        g.set(x, y, c, ROW[v] * tones[piece] * gap * round * grain * (0.97 + r() * 0.05));
      });
    }
  }),
  // ---------- Baustoffe ----------
  boards: draw16((g, c, r) => boards(g, r, c, { h: 4, nails: true })),
  parquet: draw16((g, c, r) => {
    const light = mixc(c, [222, 186, 132], 0.55), dark = mixc(c, [110, 74, 48], 0.5);
    g.each((x, y) => {
      const qx = x >> 3, qy = y >> 3, along = (qx + qy) % 2 === 0;
      const lane = along ? (y % 8) >> 1 : (x % 8) >> 1;
      const pos = along ? x % 8 : y % 8;
      const seam = along ? y % 2 === 1 : x % 2 === 1;
      const col = (lane + qx + qy) % 2 ? light : dark;
      g.set(x, y, col, (seam ? 0.84 : 1) * (pos === 0 ? 0.8 : 1) * (0.95 + r() * 0.08));
    });
  }),
  beamSide: draw16((g, c, r) => {
    const cols = Array.from({ length: 16 }, () => 0.9 + r() * 0.14);
    g.each((x, y) => {
      const edge = x === 0 ? 1.18 : x === 1 ? 1.06 : x === 15 ? 0.66 : x === 14 ? 0.82 : 1;
      const line = (x === 5 || x === 10) && (y + x) % 7 !== 0 ? 0.82 : 1;
      g.set(x, y, c, cols[x] * edge * line * (0.97 + r() * 0.05));
    });
  }),
  beamTop: draw16((g, c, r) => {
    const core = mixc(c, [190, 150, 104], 0.5);
    g.each((x, y) => {
      if (x === 0 || y === 0 || x === 15 || y === 15) { g.set(x, y, c, 0.78); return; }
      const d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) + 0.4 * Math.hypot(x - 7.5, y - 7.5);
      g.set(x, y, core, (Math.floor(d * 0.8) % 2 ? 0.86 : 1.0) * (0.95 + r() * 0.08));
    });
    g.set(7, 8, core, 0.6);
  }),
  timber: draw16((g, c, r) => {
    const b = blotches(r, 16, 4);
    g.each((x, y) => g.set(x, y, c, 0.95 + b(x, y) * 0.07 + (r() - 0.5) * 0.04));
    const beam = (x, y, edge) => g.set(x, y, DARK_WOOD, (edge ? 0.8 : 1) * (0.92 + r() * 0.12));
    g.each((x, y) => {
      if (y <= 1 || y >= 14 || x <= 1 || x >= 14) beam(x, y, y === 1 || x === 1);
      else if (Math.abs((x + y) - 15) <= 1) beam(x, y, x + y === 16);
    });
  }),
  slate: draw16((g, c, r) => {
    const tone = new Map();
    g.each((x, y) => {
      const k = y >> 2, off = (k % 2) * 4, u = (x + off) % 8, v = y % 4;
      const key = `${k},${Math.floor(((x + off) % 16) / 8)}`;
      if (!tone.has(key)) tone.set(key, 0.84 + r() * 0.24);
      const gap = u === 0 || (v === 3 && (u === 1 || u === 7));
      g.set(x, y, c, gap ? 0.55 : (v === 0 ? 1.1 : v === 3 ? 0.82 : 1) * tone.get(key) * (0.96 + r() * 0.06));
    });
  }),
  copper_roof: draw16((g, c, r) => {
    const b = blotches(r, 16, 4);
    const COPPER = [196, 124, 84];
    g.each((x, y) => {
      const u = x % 4;
      const base = b(x, y) > 0.72 ? mixc(c, COPPER, 0.55) : c;
      g.set(x, y, base, (u === 0 ? 1.22 : u === 1 ? 0.72 : 1) * (0.94 + r() * 0.1));
    });
  }),
  stone_brick: draw16((g, c, r) => {
    const MORTAR = [178, 172, 162];
    const tone = new Map();
    g.each((x, y) => {
      const k = y >> 3, off = (k % 2) * 4, u = (x + off) % 8, v = y % 8;
      if (u === 0 || v === 7) { g.set(x, y, MORTAR, 0.94 + r() * 0.08); return; }
      const key = `${k},${Math.floor(((x + off) % 16) / 8)}`;
      if (!tone.has(key)) tone.set(key, 0.86 + r() * 0.2);
      const bevel = v === 0 || u === 1 ? 1.1 : v === 6 || u === 7 ? 0.84 : 1;
      g.set(x, y, c, tone.get(key) * bevel * (0.94 + r() * 0.1));
    });
  }),
  paving: draw16((g, c, r) => {
    const JOINT = [70, 68, 66];
    const tone = new Map();
    g.each((x, y) => {
      const k = y >> 2, off = (k % 2) * 2, u = (x + off) % 4, v = y % 4;
      if (u === 0 || v === 0) { g.set(x, y, JOINT, 0.9 + r() * 0.15); return; }
      const key = `${k},${Math.floor(((x + off) % 16) / 4)}`;
      if (!tone.has(key)) tone.set(key, 0.82 + r() * 0.3);
      const round = (u === 1 || u === 3) && (v === 1 || v === 3) ? 0.86 : 1;
      g.set(x, y, c, tone.get(key) * round * (v === 1 ? 1.08 : 1) * (0.95 + r() * 0.08));
    });
  }),
  flagstone: draw16((g, c, r) => {
    const cell = cells16(r, 5);
    const tones = Array.from({ length: 5 }, () => 0.86 + r() * 0.22);
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      if (d2 - d1 < 0.9) { g.set(x, y, [104, 98, 90], 0.95 + r() * 0.1); return; }
      g.set(x, y, c, tones[id] * (d2 - d1 < 1.9 ? 1.06 : 1) * (0.95 + r() * 0.08));
    });
  }),
  sandstone: draw16((g, c, r) => {
    g.each((x, y) => {
      const course = y >> 3, joint = y % 8 === 7 || (x + (course % 2) * 8) % 16 === 0;
      const strata = 1 + 0.06 * Math.sin(y * 1.9 + Math.sin(x * 0.4) * 0.8);
      g.set(x, y, c, joint ? 0.78 : strata * (y % 8 === 0 ? 1.08 : 1) * (0.94 + r() * 0.1));
    });
  }),
  tiles: draw16((g, c, r) => {
    const BLUE = [62, 98, 170], GROUT = [196, 192, 182];
    g.each((x, y) => {
      const u = x % 8, v = y % 8;
      if (u === 0 || v === 0) { g.set(x, y, GROUT, 0.96 + r() * 0.06); return; }
      const du = Math.abs(u - 4), dv = Math.abs(v - 4);
      const motif = (du + dv === 2) || (du === 0 && dv === 0) || ((u === 1 || u === 7) && (v === 1 || v === 7));
      g.set(x, y, motif ? BLUE : c, motif ? 0.95 + r() * 0.1 : (u === 1 || v === 1 ? 1.06 : 1) * (0.97 + r() * 0.04));
    });
  }),
  casement: draw16((g, c, r) => {
    const FRAME = [150, 106, 66];
    g.each((x, y) => {
      const frame = x <= 1 || y <= 1 || x >= 14 || y >= 14 || x === 7 || x === 8 || y === 7 || y === 8;
      if (frame) { g.set(x, y, FRAME, (x === 0 || y === 0 || x === 7 || y === 7 ? 1.12 : 0.9) + (r() - 0.5) * 0.06); return; }
      const u = x % 7, v = y % 7;
      const glint = u + v === 6 || u + v === 7;
      g.set(x, y, c, glint ? 1.25 : 1.04, glint ? 150 : 72);
    });
  }),
  glass_lead: draw16((g, c, r) => {
    const LEAD = [74, 76, 80];
    g.each((x, y) => {
      const u = x % 8, v = y % 8, d = Math.hypot(u - 3.5, v - 3.5);
      if (u === 0 || v === 0 || (d > 3.1 && d < 3.9)) { g.set(x, y, LEAD, 1 + (r() - 0.5) * 0.1); return; }
      if (d >= 3.9) { g.set(x, y, mixc(c, [236, 226, 170], 0.3), 0.98, 96); return; }
      g.set(x, y, c, d < 1.2 ? 1.2 : 1.02 - d * 0.03, d < 1.2 ? 170 : 110);
    });
  }),
  stained: draw16((g, c, r) => {
    const cell = cells16(r, 7);
    const GLASS = [[224, 60, 52], [250, 204, 64], [60, 110, 210], [80, 176, 84], [168, 76, 186], [244, 140, 44], [80, 196, 210]];
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      if (d2 - d1 < 0.9) { g.set(x, y, [60, 60, 64], 1); return; }
      g.set(x, y, GLASS[id % GLASS.length], 1.05 - d1 * 0.02, 170);
    });
  }),
  lattice: draw16((g, c, r) => {
    g.each((x, y) => {
      const a = (x + y) % 8 < 2, b = (x - y + 16) % 8 < 2;
      if (!a && !b) return;
      const over = a && b ? ((x >> 3) + (y >> 3)) % 2 === 0 : a;
      g.set(x, y, c, (over ? 1.08 : 0.84) * ((x + y) % 8 === 0 || (x - y + 16) % 8 === 0 ? 1.06 : 0.94) + (r() - 0.5) * 0.06);
    });
  }, true),
  cobble_moss: draw16((g, c, r) => {
    const cell = cells16(r, 6);
    const tones = Array.from({ length: 6 }, () => 0.84 + r() * 0.3);
    const b = blotches(r, 16, 4);
    const STONE7 = [120, 120, 124], MOSS = [92, 138, 60];
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      const moss = b(x, y) > 0.46 + (y / 16) * 0.12;
      if (d2 - d1 < 1.1) g.set(x, y, moss ? sh(MOSS, 0.7) : [70, 68, 68], 0.9 + r() * 0.15);
      else if (moss) g.set(x, y, MOSS, 0.84 + r() * 0.28);
      else g.set(x, y, mixc(STONE7, c, 0.3), tones[id] * (1.12 - d1 * 0.045) + (r() - 0.5) * 0.06);
    });
  }),
  // ---------- Natur ----------
  clay: draw16((g, c, r) => {
    const cell = cells16(r, 7);
    const b = blotches(r, 16, 3);
    g.each((x, y) => {
      const { d1, d2 } = cell(x, y);
      if (d2 - d1 < 0.45) { g.set(x, y, c, 0.7); return; }
      const v = r();
      g.set(x, y, c, (0.92 + b(x, y) * 0.12) * (v > 0.97 ? 1.18 : v < 0.03 ? 0.82 : 1));
    });
  }),
  mossTop: draw16((g, c, r) => {
    const b = blotches(r, 16, 4);
    g.each((x, y) => {
      const v = r();
      g.set(x, y, v > 0.93 ? mixc(c, [190, 210, 110], 0.5) : c, (0.8 + b(x, y) * 0.34) * (v < 0.1 ? 0.8 : 1));
    });
  }),
  mossSide: draw16((g, c, r) => {
    g.each((x, y) => { const v = r(); g.set(x, y, DIRT, v < 0.08 ? 0.72 : v > 0.94 ? 1.14 : 0.88 + r() * 0.16); });
    for (let x = 0; x < 16; x += 1) {
      const depth = 4 + (r() < 0.5 ? 1 : 0) + (r() < 0.3 ? 2 : 0);
      for (let y = 0; y < depth; y += 1) g.set(x, y, c, y === depth - 1 ? 0.7 : 0.86 + r() * 0.24);
    }
  }),
  pebbles: draw16((g, c, r) => {
    const cell = cells16(r, 13);
    const tones = Array.from({ length: 13 }, () => [c, mixc(c, [214, 196, 164], 0.5), mixc(c, [130, 134, 140], 0.5)][Math.floor(r() * 3)]);
    g.each((x, y) => {
      const { id, d1, d2 } = cell(x, y);
      if (d2 - d1 < 0.7) { g.set(x, y, [96, 90, 84], 0.9 + r() * 0.1); return; }
      g.set(x, y, tones[id], 1.18 - d1 * 0.1);
    });
  }),
  mulch: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, 0.55 + r() * 0.12));
    for (let k = 0; k < 34; k += 1) {
      const x = Math.floor(r() * 16), y = Math.floor(r() * 16), len = 2 + Math.floor(r() * 3);
      const dir = [[1, 0], [0, 1], [1, 1], [1, -1]][Math.floor(r() * 4)];
      const tone = 0.85 + r() * 0.4;
      for (let i = 0; i < len; i += 1) g.set((x + dir[0] * i) & 15, (y + dir[1] * i + 16) & 15, c, tone * (i === 0 ? 1.1 : 1));
    }
  }),
  // ---------- Möbel ----------
  chairTop: draw16((g, c, r) => {
    const CUSHION = [86, 132, 92];
    planks(g, r, c, { h: 4 });
    g.rect(1, 4, 14, 14, (x, y) => g.set(x, y, CUSHION, (x === 1 || y === 4 ? 1.12 : x === 14 || y === 14 ? 0.78 : 1) * (((x + y) % 5 === 0) ? 0.9 : 1) * (0.97 + r() * 0.05)));
    g.rect(0, 0, 15, 3, (x, y) => g.set(x, y, sh(c, 0.82), y === 0 ? 1.2 : y === 3 ? 0.7 : 1));
  }),
  chairSide: draw16((g, c, r) => {
    // Lehne mit zwei Sprossen oben, Sitz mit Polster in halber Höhe, Beine darunter: von jeder Seite als Stuhl lesbar
    const CUSHION = [86, 132, 92];
    for (const x0 of [1, 13]) g.rect(x0, 0, x0 + 1, 15, (x, y) => g.set(x, y, c, (x === x0 ? 1.08 : 0.8) * (y === 0 ? 1.12 : 1)));
    for (const y0 of [1, 4]) g.rect(3, y0, 12, y0 + 1, (x, y) => g.set(x, y, c, y === y0 ? 1.04 : 0.78));
    g.rect(0, 7, 15, 7, (x, y) => g.set(x, y, CUSHION, 1.1 + (r() - 0.5) * 0.06));
    g.rect(0, 8, 15, 9, (x, y) => g.set(x, y, c, y === 8 ? 1.06 : 0.72));
    g.rect(3, 13, 12, 13, (x, y) => g.set(x, y, c, 0.88));
  }, true),
  stoolTop: draw16((g, c, r) => {
    g.each((x, y) => {
      if (!disc(x, y, 8, 8, 7.6)) return;
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      g.set(x, y, c, (d > 6.6 ? 0.78 : y % 4 === 3 ? 0.86 : 1.06) * (0.96 + r() * 0.06));
    });
  }, true),
  stoolSide: draw16((g, c, r) => {
    g.rect(1, 0, 14, 2, (x, y) => g.set(x, y, c, y === 0 ? 1.16 : y === 2 ? 0.72 : 1 + (r() - 0.5) * 0.06));
    for (let y = 3; y < 16; y += 1) {
      const spread = Math.floor((y - 3) / 5);
      for (const x0 of [3 - spread, 7, 12 + spread]) { g.set(x0, y, c, 1.04); g.set(x0 + 1, y, c, 0.8); }
    }
    g.rect(4, 11, 11, 11, (x, y) => g.set(x, y, c, 0.88));
  }, true),
  settleTop: draw16((g, c, r) => {
    g.each((x, y) => {
      if (y === 0 || y === 15) return;
      const seam = y === 7 || y === 8;
      g.set(x, y, c, seam ? 0.58 : (y === 1 || y === 9 ? 1.14 : 1) * (0.94 + 0.05 * Math.sin(x * 0.8 + y) + r() * 0.06));
    });
  }, true),
  settleSide: draw16((g, c, r) => {
    // Bank mit Brettlehne (zwei Bretter), Sitz in halber Höhe, Beine an den Enden
    for (const x0 of [0, 14]) g.rect(x0, 0, x0 + 1, 15, (x, y) => g.set(x, y, c, (x === x0 ? 1.06 : 0.8) * (y === 0 ? 1.12 : 1)));
    for (const y0 of [1, 4]) g.rect(2, y0, 13, y0 + 1, (x, y) => g.set(x, y, c, (y === y0 ? 1.08 : 0.86) * (0.96 + r() * 0.06)));
    g.rect(0, 7, 15, 9, (x, y) => g.set(x, y, c, y === 7 ? 1.18 : y === 9 ? 0.7 : 1 + (r() - 0.5) * 0.06));
    g.rect(2, 13, 13, 13, (x, y) => g.set(x, y, c, 0.84));
  }, true),
  armchairTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const arm = x <= 2 || x >= 13, back = y <= 3;
      const tuft = !arm && !back && (x % 4 === 2 && y % 4 === 2) ? 0.72 : 1;
      g.set(x, y, c, (arm || back ? 0.8 : 1.06) * (x === 3 || x === 12 || y === 4 ? 0.82 : 1) * tuft * (0.96 + r() * 0.06));
    });
  }),
  armchairSide: draw16((g, c, r) => {
    g.rect(0, 0, 15, 12, (x, y) => {
      const pipe = y === 0 || y === 6 ? 1.16 : y === 12 ? 0.66 : 1;
      const button = (y === 3 || y === 9) && x % 5 === 2 ? 0.7 : 1;
      g.set(x, y, c, pipe * button * (0.95 + r() * 0.07));
    });
    for (const x0 of [1, 12]) g.rect(x0, 13, x0 + 2, 15, (x, y) => g.set(x, y, DARK_WOOD, x === x0 ? 1.2 : 0.9));
  }, true),
  shelfTop: draw16((g, c, r) => boards(g, r, c, { h: 8, light: 1.08 })),
  shelfSide: draw16((g, c, r) => {
    const BOOKS = [[164, 58, 52], [62, 92, 150], [86, 128, 70], [196, 156, 70], [120, 70, 120], [218, 206, 176], [70, 60, 52]];
    g.each((x, y) => {
      const frame = x === 0 || x === 15 || y === 0 || y === 5 || y === 10 || y === 15;
      g.set(x, y, frame ? c : [48, 34, 24], frame ? (y === 0 || y === 5 || y === 10 ? 1.12 : 0.86) : 1);
    });
    for (const y0 of [1, 6, 11]) {
      for (let x = 1; x < 15;) {
        const w = r() < 0.6 ? 1 : 2, top = y0 + (r() < 0.4 ? 1 : 0), col = BOOKS[Math.floor(r() * BOOKS.length)];
        if (r() < 0.1) { x += 1; continue; }
        for (let k = 0; k < w && x + k < 15; k += 1) g.rect(x + k, top, x + k, y0 + 3, (u, v) => g.set(u, v, col, (k === 0 ? 1.08 : 0.88) * (v === top + 1 ? 1.2 : 1)));
        x += w;
      }
    }
  }),
  cupboardTop: draw16((g, c, r) => boards(g, r, c, { h: 8, light: 1.04 })),
  cupboardSide: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x === 0 || y === 0 ? 1.12 : x === 15 || y === 15 ? 0.7 : 1) * (0.96 + r() * 0.06)));
    for (const [x0, x1] of [[1, 7], [8, 14]]) {
      g.rect(x0, 1, x1, 14, (x, y) => g.set(x, y, c, x === x0 || y === 1 ? 1.08 : x === x1 || y === 14 ? 0.72 : 0.98));
      g.rect(x0 + 2, 3, x1 - 2, 12, (x, y) => g.set(x, y, c, x === x0 + 2 || y === 3 ? 0.8 : x === x1 - 2 || y === 12 ? 1.1 : 0.94));
    }
    g.rect(7, 0, 8, 15, (x, y) => { if (x === 7) g.set(x, y, c, 0.5); });
    for (const x of [6, 9]) { g.set(x, 7, BRASS, 1.15); g.set(x, 8, BRASS, 0.85); }
  }),
  dresserTop: draw16((g, c, r) => {
    boards(g, r, c, { h: 8, light: 1.08 });
    g.rect(4, 4, 11, 11, (x, y) => { if (disc(x, y, 8, 8, 4)) g.set(x, y, CREAM, (x + y) % 2 ? 0.92 : 1.02); });
  }),
  dresserSide: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x === 0 || x === 15 ? 0.8 : 1) * (0.96 + r() * 0.06)));
    for (const y0 of [1, 6, 11]) {
      g.rect(1, y0, 14, y0 + 3, (x, y) => g.set(x, y, c, y === y0 ? 1.12 : y === y0 + 3 ? 0.66 : 1.0 + (r() - 0.5) * 0.06));
      for (const x of [4, 11]) { g.set(x, y0 + 1, [196, 124, 84], 1.2); g.set(x + 1, y0 + 1, [196, 124, 84], 0.9); g.set(x, y0 + 2, [196, 124, 84], 0.7); }
    }
  }),
  clockTop: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x <= 1 || y <= 1 || x >= 14 || y >= 14 ? 1.14 : 0.92) * (0.95 + r() * 0.08)));
    g.rect(6, 6, 9, 9, (x, y) => g.set(x, y, BRASS, x === 6 || y === 6 ? 1.15 : 0.9));
  }),
  clockSide: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x <= 1 || x >= 14 ? 0.82 : 1) * (y === 0 ? 1.2 : 1) * (0.95 + r() * 0.07)));
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 5);
      if (d > 4.6) return;
      if (d > 3.8) { g.set(x, y, BRASS, 1.05); return; }
      g.set(x, y, CREAM, 1.02);
    });
    for (const [x, y] of [[7, 1], [8, 1], [4, 5], [11, 4], [7, 8], [8, 8]]) g.set(x, y, [60, 46, 36], 1);
    for (const [x, y] of [[7, 3], [7, 4], [8, 4], [9, 4], [10, 4]]) g.set(x, y, [40, 32, 28], 1);
    g.rect(5, 10, 10, 15, (x, y) => g.set(x, y, [40, 30, 24], x === 5 || x === 10 || y === 10 ? 0.7 : 1));
    g.rect(7, 10, 8, 13, (x, y) => g.set(x, y, BRASS, x === 7 ? 1 : 0.8));
    g.rect(6, 13, 9, 14, (x, y) => g.set(x, y, BRASS, y === 13 ? 1.2 : 0.95));
  }),
  paintingTop: draw16((g, c, r) => g.each((x, y) => g.set(x, y, c, (y % 4 === 0 ? 1.15 : 0.95) * (0.95 + r() * 0.08)))),
  paintingSide: draw16((g, c, r) => {
    g.each((x, y) => {
      const frame = x <= 1 || y <= 1 || x >= 14 || y >= 14;
      if (frame) { g.set(x, y, c, (x === 0 || y === 0 ? 1.18 : x === 15 || y === 15 ? 0.7 : 1) * (0.95 + r() * 0.08)); return; }
      const hill = 9 + Math.round(1.6 * Math.sin(x * 0.55 + 0.8)), near = 11 + Math.round(1.2 * Math.sin(x * 0.8 + 2.4));
      const col = y >= near ? [86, 140, 70] : y >= hill ? [130, 176, 112] : mixc([170, 210, 236], [236, 226, 196], (y - 2) / 7);
      g.set(x, y, col, 0.97 + r() * 0.05);
    });
    g.rect(10, 3, 12, 5, (x, y) => g.set(x, y, [252, 222, 120], x === 10 && y === 3 ? 0.9 : 1));
    g.set(5, 9, [196, 74, 60]); g.set(6, 9, [196, 74, 60]); g.set(5, 10, CREAM); g.set(6, 10, CREAM);
    g.set(2, 2, c, 0.62); g.set(13, 2, c, 0.62); g.set(2, 13, c, 0.62); g.set(13, 13, c, 0.62);
  }),
  tapestry: draw16((g, c, r) => {
    const LIGHT = [236, 214, 170], DEEP = [52, 66, 112];
    g.each((x, y) => {
      if (y <= 1 || y >= 14) { g.set(x, y, DEEP, (x % 2 ? 0.9 : 1.06)); return; }
      const d = Math.abs(x - 7.5) + Math.abs(((y - 2) % 12) - 5.5);
      const col = d < 2 ? LIGHT : d < 3.2 ? DEEP : d > 6.2 && d < 7.4 ? LIGHT : c;
      g.set(x, y, col, (x % 2 === y % 2 ? 1.04 : 0.92) * (0.97 + r() * 0.04));
    });
  }),
  mirrorSide: draw16((g, c, r) => {
    g.each((x, y) => {
      if (x <= 1 || y <= 1 || x >= 14 || y >= 14) { g.set(x, y, DARK_WOOD, (x === 0 || y === 0 ? 1.25 : 0.9) * (0.95 + r() * 0.08)); return; }
      const glint = (x + y) % 11 === 3 || (x + y) % 11 === 4;
      g.set(x, y, mixc(c, [120, 140, 160], (y - 2) / 22), glint ? 1.22 : 1.0 - (x - 2) * 0.006);
    });
  }),
  flowerpotTop: draw16((g, c, r) => {
    const LEAF = [96, 158, 96];
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8) + (r() - 0.5) * 1.4;
      if (d > 6.8) return;
      const v = r();
      g.set(x, y, LEAF, (v < 0.2 ? 0.66 : v > 0.9 ? 1.25 : 0.9 + r() * 0.15) * (1.1 - d * 0.03));
    });
  }, true),
  flowerpotSide: draw16((g, c, r) => {
    const LEAF = [96, 158, 96];
    g.each((x, y) => {
      if (y >= 9) {
        const inset = y === 9 ? 2 : 3 + Math.floor((y - 10) / 3);
        if (x < inset || x > 15 - inset) return;
        g.set(x, y, c, (y === 9 ? 1.18 : y === 10 ? 0.7 : 1) * (x === inset ? 1.1 : x === 15 - inset ? 0.78 : 1) * (0.96 + r() * 0.06));
        return;
      }
      const d = Math.hypot((x + 0.5 - 8) / 6.4, (y + 0.5 - 5.2) / 4.8) + (r() - 0.5) * 0.25;
      if (d > 1) return;
      const v = r();
      g.set(x, y, LEAF, (v < 0.22 ? 0.64 : v > 0.9 ? 1.25 : 0.9 + r() * 0.14) * (y > 7 ? 0.8 : 1));
    });
  }, true),
  planterTop: draw16((g, c, r) => {
    const BLOOM = [[242, 168, 52], [250, 206, 72], [232, 120, 40]];
    g.each((x, y) => {
      if (x <= 1 || y <= 1 || x >= 14 || y >= 14) { g.set(x, y, c, (x === 0 || y === 0 ? 1.12 : 0.9)); return; }
      const v = r();
      g.set(x, y, v < 0.35 ? [84, 138, 64] : [96, 70, 48], 0.85 + r() * 0.2);
    });
    for (const [x, y] of [[4, 4], [9, 3], [12, 7], [6, 9], [3, 11], [10, 11], [7, 6]]) {
      const col = BLOOM[(x + y) % 3];
      g.set(x, y, [120, 70, 30]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.set(x + dx, y + dy, col, 1);
    }
  }),
  planterSide: draw16((g, c, r) => {
    const BLOOM = [[242, 168, 52], [250, 206, 72], [232, 120, 40]];
    g.rect(0, 8, 15, 15, (x, y) => g.set(x, y, c, (y === 8 ? 1.16 : y === 15 ? 0.7 : (y - 8) % 4 === 3 ? 0.76 : 1) * (0.95 + r() * 0.07)));
    for (let x = 1; x < 15; x += 1) {
      const h = 3 + Math.floor(r() * 4);
      for (let y = 8 - h; y < 8; y += 1) if ((x + y) % 2 === 0 || y > 5) g.set(x, y, [84, 140, 62], 0.85 + r() * 0.25);
    }
    for (const x of [2, 5, 8, 11, 13]) {
      const y = 1 + Math.floor(r() * 3), col = BLOOM[x % 3];
      g.set(x, y, [120, 70, 30]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.set(x + dx, y + dy, col, 1);
    }
  }, true),
  stoveTileTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const rim = x === 0 || y === 0 || x === 15 || y === 15;
      g.set(x, y, rim ? CREAM : c, rim ? 0.92 : (x % 8 === 1 || y % 8 === 1 ? 1.14 : x % 8 === 0 || y % 8 === 0 ? 0.7 : 1) * (0.95 + r() * 0.06));
    });
  }),
  stoveTileSide: draw16((g, c, r) => {
    g.each((x, y) => {
      const u = x % 4, v = y % 4;
      if (y >= 14) { g.set(x, y, [120, 116, 112], 0.9 + r() * 0.12); return; }
      g.set(x, y, c, (u === 0 || v === 0 ? 1.18 : u === 3 || v === 3 ? 0.72 : 1) * (0.95 + r() * 0.07));
    });
    g.rect(5, 8, 10, 12, (x, y) => g.set(x, y, BRASS, x === 5 || y === 8 ? 1.2 : x === 10 || y === 12 ? 0.75 : 0.95));
    g.rect(6, 10, 9, 10, (x, y) => g.set(x, y, [255, 150, 60], 1));
  }),
  // ---------- Licht ----------
  candleTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d <= 2.2) g.set(x, y, c, 1.06);
      else if (d <= 5.6) g.set(x, y, BRASS, d > 4.6 ? 1.15 : 0.9);
    });
    g.set(7, 7, FLAME[1]); g.set(8, 8, FLAME[0]); g.set(7, 8, FLAME[2]); g.set(8, 7, FLAME[1]);
  }, true),
  candleSide: draw16((g, c, r) => {
    g.rect(3, 14, 12, 15, (x, y) => g.set(x, y, BRASS, y === 14 ? 1.2 : 0.85));
    g.rect(5, 13, 10, 13, (x, y) => g.set(x, y, BRASS, 1));
    g.rect(6, 6, 9, 12, (x, y) => g.set(x, y, c, (x === 6 ? 1.06 : x === 9 ? 0.84 : 1) * (y === 6 ? 1.06 : 1)));
    g.set(9, 7, c, 0.92); g.set(9, 8, c, 0.92);
    g.set(7, 5, [60, 46, 36]); g.set(8, 5, [60, 46, 36]);
    flame(g, 7.5, 0, 5, 2);
  }, true),
  lampionTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d > 7.4) return;
      g.set(x, y, d < 2 ? [60, 46, 36] : c, d < 2 ? 1 : (Math.round(d) % 3 === 0 ? 0.82 : 1.06) * (1.15 - d * 0.03));
    });
  }, true),
  lampionSide: draw16((g, c, r) => {
    g.each((x, y) => {
      const e = Math.hypot((x + 0.5 - 8) / 7.4, (y + 0.5 - 8.3) / 6.6);
      if (y <= 1 && x >= 5 && x <= 10) { g.set(x, y, [60, 46, 36], y === 0 ? 0.8 : 1); return; }
      if (y >= 15 && x >= 6 && x <= 9) { g.set(x, y, [60, 46, 36], 1); return; }
      if (e > 1 || y < 2 || y > 14) return;
      g.set(x, y, mixc(c, [255, 214, 140], Math.max(0, 0.55 - e * 0.55)), (y % 3 === 1 ? 0.8 : 1.06) * (0.97 + r() * 0.04));
    });
  }, true),
  torchTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d <= 1.6) g.set(x, y, FLAME[0]);
      else if (d <= 2.8) g.set(x, y, FLAME[1 + (r() < 0.4 ? 1 : 0)]);
    });
  }, true),
  torchSide: draw16((g, c, r) => {
    g.rect(7, 7, 8, 15, (x, y) => g.set(x, y, c, (x === 7 ? 1.08 : 0.82) * (0.95 + r() * 0.08)));
    g.rect(6, 6, 9, 7, (x, y) => g.set(x, y, [70, 50, 34], y === 6 ? 1.1 : 0.9));
    flame(g, 7.5, 0, 6, 2);
  }, true),
  floorLampTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if (d > 6.4) return;
      g.set(x, y, d < 2.4 ? [255, 244, 200] : c, d < 2.4 ? 1 : d > 5.4 ? 0.82 : 1.02 + (r() - 0.5) * 0.05);
    });
  }, true),
  floorLampSide: draw16((g, c, r) => {
    for (let y = 0; y <= 6; y += 1) {
      const half = 4 + Math.floor(y / 2.5);
      for (let x = 8 - half; x < 8 + half; x += 1) g.set(x, y, c, (y === 6 ? 1.12 : y === 0 ? 0.86 : 1) * ((x - 8 + half) % 3 === 0 ? 0.9 : 1.02));
    }
    g.rect(7, 7, 8, 13, (x, y) => g.set(x, y, BRASS, x === 7 ? 1.1 : 0.82));
    g.rect(4, 14, 11, 15, (x, y) => g.set(x, y, sh(BRASS, 0.7), y === 14 ? 1.2 : 0.9));
  }, true),
  star: draw16((g, c, r) => {
    g.each((x, y) => {
      const dx = x + 0.5 - 8, dy = y + 0.5 - 8.4, d = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
      const k = Math.cos(4 * th);
      const reach = 2.4 + 5.2 * Math.max(0, k) ** 3 + 3.4 * Math.max(0, -k) ** 3;
      if (d > reach) return;
      g.set(x, y, mixc(c, [255, 250, 220], Math.max(0, 0.7 - d * 0.12)), d > reach - 1 ? 0.84 : 1.04);
    });
    g.set(7, 0, [60, 46, 36]); g.set(8, 0, [60, 46, 36]);
  }, true),
  fireplaceTop: draw16((g, c, r) => {
    const cell = cells16(r, 5);
    g.each((x, y) => {
      if (x >= 5 && x <= 10 && y >= 5 && y <= 10) { g.set(x, y, [30, 26, 26], x === 5 || y === 5 ? 1.4 : 1); return; }
      const { d1, d2 } = cell(x, y);
      g.set(x, y, d2 - d1 < 1 ? [72, 70, 70] : c, d2 - d1 < 1 ? 1 : 1.1 - d1 * 0.03 + (r() - 0.5) * 0.08);
    });
  }),
  fireplaceSide: draw16((g, c, r) => {
    const cell = cells16(r, 6);
    g.each((x, y) => {
      const { d1, d2 } = cell(x, y);
      g.set(x, y, d2 - d1 < 1 ? [72, 70, 70] : c, d2 - d1 < 1 ? 1 : 1.1 - d1 * 0.03 + (r() - 0.5) * 0.08);
    });
    g.rect(0, 3, 15, 4, (x, y) => g.set(x, y, DARK_WOOD, y === 3 ? 1.25 : 0.85));
    g.each((x, y) => {
      if (y < 7 || x < 3 || x > 12) return;
      const arch = y >= 9 || Math.hypot(x + 0.5 - 8, (y - 9) * 1.6) < 5.2;
      if (!arch) return;
      const rim = x === 3 || x === 12 || (y < 9 && Math.hypot(x + 0.5 - 8, (y - 9) * 1.6) > 4.2);
      g.set(x, y, rim ? [56, 52, 52] : [26, 20, 20], 1);
    });
    for (const [x0, rows] of [[6, 5], [9, 4], [7.5, 6]]) flame(g, x0, 15 - rows - 1, rows, 1.6);
    g.rect(4, 15, 11, 15, (x, y) => g.set(x, y, [110, 72, 44], x % 3 === 0 ? 0.7 : 1));
  }),
  chandelierTop: draw16((g, c, r) => {
    g.each((x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      if ((d > 5.2 && d < 6.6) || d < 1.6) g.set(x, y, c, d < 1.6 ? 0.9 : 1.08);
    });
    for (const [x, y] of [[8, 2], [8, 13], [2, 8], [13, 8]]) { g.set(x, y, FLAME[0]); g.set(x - 1, y, FLAME[1]); }
  }, true),
  chandelierSide: draw16((g, c, r) => {
    g.rect(7, 0, 8, 3, (x, y) => g.set(x, y, [70, 66, 60], (y % 2 ? 0.8 : 1.15)));
    g.rect(1, 9, 14, 10, (x, y) => g.set(x, y, c, y === 9 ? 1.2 : 0.82));
    g.rect(6, 11, 9, 12, (x, y) => g.set(x, y, c, y === 11 ? 1.05 : 0.85));
    g.rect(7, 13, 8, 13, (x, y) => g.set(x, y, c, 0.9));
    g.rect(7, 4, 8, 8, (x, y) => g.set(x, y, c, x === 7 ? 1.1 : 0.85));
    for (const x0 of [2, 12]) {
      g.rect(x0, 6, x0 + 1, 8, (x, y) => g.set(x, y, CREAM, x === x0 ? 1.04 : 0.86));
      flame(g, x0 + 0.5, 2, 4, 1);
    }
  }, true),
  lampPostTop: draw16((g, c, r) => {
    g.rect(3, 3, 12, 12, (x, y) => g.set(x, y, c, x === 3 || y === 3 ? 1.3 : x === 12 || y === 12 ? 0.8 : 1));
    g.rect(7, 7, 8, 8, (x, y) => g.set(x, y, c, 1.6));
  }, true),
  lampPostSide: draw16((g, c, r) => {
    g.rect(3, 0, 12, 1, (x, y) => g.set(x, y, c, y === 0 ? 1.3 : 1));
    g.rect(4, 2, 11, 6, (x, y) => {
      const bar = x === 4 || x === 11;
      g.set(x, y, bar ? c : mixc([255, 226, 140], [255, 250, 220], Math.max(0, 1 - Math.hypot(x + 0.5 - 8, y - 4) / 3)), bar ? 1.1 : 1);
    });
    g.rect(4, 7, 11, 7, (x, y) => g.set(x, y, c, 0.9));
    g.rect(6, 8, 9, 15, (x, y) => g.set(x, y, c, (x === 6 ? 1.35 : x === 9 ? 0.8 : 1.05) * (y === 8 ? 1.2 : 1)));
  }, true),
});

Object.assign(FACES, {
  beam: { top: 'beamTop', side: 'beamSide', bottom: 'beamTop' },
  moss: { top: 'mossTop', side: 'mossSide', bottom: 'mossSide' },
  chair: { top: 'chairTop', side: 'chairSide', bottom: 'chairSide' },
  stool: { top: 'stoolTop', side: 'stoolSide', bottom: 'stoolTop' },
  settle: { top: 'settleTop', side: 'settleSide', bottom: 'settleTop' },
  armchair: { top: 'armchairTop', side: 'armchairSide', bottom: 'armchairSide' },
  shelf: { top: 'shelfTop', side: 'shelfSide', bottom: 'shelfTop' },
  cupboard: { top: 'cupboardTop', side: 'cupboardSide', bottom: 'cupboardTop' },
  dresser: { top: 'dresserTop', side: 'dresserSide', bottom: 'dresserSide' },
  clock: { top: 'clockTop', side: 'clockSide', bottom: 'clockTop' },
  painting: { top: 'paintingTop', side: 'paintingSide', bottom: 'paintingTop' },
  mirror: { side: 'mirrorSide', like: { top: 'block.plank_dark' } },
  flowerpot: { top: 'flowerpotTop', side: 'flowerpotSide', bottom: 'flowerpotTop' },
  planter: { top: 'planterTop', side: 'planterSide', bottom: 'planterSide' },
  tiled_stove: { top: 'stoveTileTop', side: 'stoveTileSide', bottom: 'stoveTileTop' },
  candle: { top: 'candleTop', side: 'candleSide', bottom: 'candleTop' },
  lampion: { top: 'lampionTop', side: 'lampionSide', bottom: 'lampionTop' },
  torch: { top: 'torchTop', side: 'torchSide', bottom: 'torchTop' },
  floor_lamp: { top: 'floorLampTop', side: 'floorLampSide', bottom: 'floorLampTop' },
  fireplace: { top: 'fireplaceTop', side: 'fireplaceSide', bottom: 'fireplaceTop' },
  chandelier: { top: 'chandelierTop', side: 'chandelierSide', bottom: 'chandelierTop' },
  lamp_post: { top: 'lampPostTop', side: 'lampPostSide', bottom: 'lampPostTop' },
});
// Korrektur G25 · Fabius' Einzelstücke. like: Diese Fläche nimmt die Kachel eines früheren Blocks, das spart Ebenen (höchstens 200, 7b.test.mjs)
const STARS = [[6, 3], [9, 4], [10, 7], [7, 8], [5, 6]];
Object.assign(painters, {
  skyGlobeSide: draw16((g, c, r) => {
    g.each((x, y) => { const d = Math.hypot(x - 7.5, y - 5.5); if (d <= 5.3) g.set(x, y, c, (1.3 - (x + y) * 0.028) * (0.96 + r() * 0.06)); else if (d <= 6.3) g.set(x, y, BRASS, x < 8 ? 1.12 : 0.82); });
    for (const [x, y] of [[7, 5], [8, 6], [6, 7]]) g.set(x, y, [110, 130, 200], 0.9);
    for (const [x, y] of STARS) g.set(x, y, CREAM, 1.08);
    g.rect(7, 12, 8, 13, (x, y) => g.set(x, y, BRASS, x === 7 ? 1.05 : 0.8));
    g.rect(3, 14, 12, 15, (x, y) => g.set(x, y, DARK_WOOD, y === 14 ? 1.3 : 0.95));
  }, true),
  musicBoxSide: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x === 0 || y === 0 ? 1.18 : x === 15 || y >= 14 ? 0.68 : 1) * (0.96 + r() * 0.06)));
    g.rect(2, 3, 13, 10, (x, y) => g.set(x, y, x === 2 || x === 13 || y === 3 || y === 10 ? BRASS : [58, 34, 34], y === 3 ? 1.15 : 0.95));
    g.rect(4, 5, 11, 8, (x, y) => g.set(x, y, BRASS, [1.25, 1.05, 0.9, 0.7][y - 5] * ((x * 3 + y * 5) % 7 === 0 ? 0.55 : 1)));
    for (const [x, y] of [[4, 12], [7, 12], [8, 12], [11, 12]]) g.set(x, y, CREAM, 0.95);
  }),
  paintedCupboardSide: draw16((g, c, r) => {
    g.each((x, y) => g.set(x, y, c, (x === 0 || y === 0 ? 1.18 : x === 15 || y === 15 ? 0.68 : 1) * (0.96 + r() * 0.06)));
    for (const x0 of [2, 9]) {
      g.rect(x0, 2, x0 + 4, 13, (x, y) => g.set(x, y, CREAM, x === x0 || y === 2 ? 0.86 : 1));
      g.rect(x0 + 2, 6, x0 + 2, 10, (x, y) => g.set(x, y, [88, 130, 74], 1));
      for (const [dx, dy] of [[1, 8], [3, 7]]) g.set(x0 + dx, dy, [104, 150, 84], 1);
      for (const [dx, dy, col] of [[2, 4, [206, 74, 70]], [1, 5, [206, 74, 70]], [3, 5, [206, 74, 70]], [2, 5, [248, 206, 96]], [1, 7, [88, 112, 190]], [3, 6, [88, 112, 190]]]) g.set(x0 + dx, dy, col, 1);
      g.rect(x0 + 1, 11, x0 + 3, 12, (x, y) => g.set(x, y, [186, 110, 70], y === 11 ? 1.1 : 0.85));
    }
    g.rect(7, 1, 7, 14, (x, y) => g.set(x, y, c, 0.5));
    for (const x of [6, 8]) g.set(x, 8, BRASS, 1.15);
  }),
  mosaicTableTop: draw16((g, c, r) => {
    const TILES = [[236, 226, 200], [64, 118, 158], [214, 138, 62], [58, 146, 132]];
    g.each((x, y) => {
      const u = Math.abs(x - 7.5), v = Math.abs(y - 7.5), ray = Math.max(u, v) + Math.min(u, v) * 0.9;
      if (x === 0 || y === 0 || x === 15 || y === 15) { g.set(x, y, c, x === 0 || y === 0 ? 1.15 : 0.75); return; }
      g.set(x, y, TILES[ray < 2 ? 2 : u < 1 || v < 1 || ray < 5 ? 0 : Math.abs(u - v) < 1.1 ? 2 : ray < 9 ? 1 : 3], (x + y) % 2 ? 0.9 + r() * 0.06 : 1.02 + r() * 0.06);
    });
  }),
});
Object.assign(FACES, {
  sky_globe: { side: 'skyGlobeSide', like: { top: 'block.candle' } },
  music_box: { side: 'musicBoxSide', like: { top: 'block.clock' } },
  painted_cupboard: { side: 'paintedCupboardSide', like: { top: 'block.cupboard' } },
  mosaic_table: { top: 'mosaicTableTop', like: { side: 'block.stool' } },
});
/** Farben der Familien wie DYES in content/blocks.js (Prüfung in unit/7b.test.mjs). */
export const DYE_SUFFIXES = Object.freeze(['yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'mint', 'green', 'brown']);
Object.assign(SINGLE, { plank_dark: 'boards', plank_light: 'boards' });
for (const family of ['wool', 'plaster', 'shingle']) for (const dye of DYE_SUFFIXES) { SINGLE[`${family}_${dye}`] = family; STYLES.add(`${family}_${dye}`); }
for (const style of ['wool', 'plaster', 'shingle', 'plank_dark', 'plank_light', 'parquet', 'beam', 'timber', 'slate', 'copper_roof',
  'stone_brick', 'paving', 'flagstone', 'sandstone', 'tiles', 'casement', 'glass_lead', 'stained', 'lattice', 'cobble_moss',
  'clay', 'moss', 'pebbles', 'mulch', ...Object.keys(FACES).filter((s) => !STYLES.has(s)), 'tapestry', 'star']) STYLES.add(style);
