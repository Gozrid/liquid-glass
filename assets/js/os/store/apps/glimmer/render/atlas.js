// atlas.js — Glimmertal: erzeugte Materialtexturen. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
//
// buildAtlas(blocks, { size = 16 }) → { size, layers, pixels: Uint8Array(size·size·4·layers), layerOf: Uint16Array(n·3) }
//   Je Block kleine Pixelkacheln, abgeleitet aus blocks.list[n].color und der Blockkennung (gleiche Eingabe → gleiche Pixel).
//   layerOf[n·3 + KIND.side | top | bottom] nennt die Ebene im Texturstapel; Gras und das Saatgutbündel haben oben, seitlich
//   und unten eigene Kacheln, Ackerboden und Beet oben und seitlich (unten wie seitlich).
//   Ebene 0 ist die neutrale Ersatzkachel (Luft und unbekannte Blöcke).
// KIND = { side: 0, top: 1, bottom: 2 } · kindOf(ny) → Art aus der y-Komponente der Flächennormale
// styleOf(def) → 'lantern' | 'grass' | 'stone' | 'wood' | 'glass' | 'water' | 'dirt' | 'sand' | 'leaves' | 'soil' | 'sown' | 'seeds'
//                 | 'plain'
//   Ein bekannter Stilname in def.style (technik.md 10.1) gilt vor der Namensregel, ein unbekannter wird übergangen.
//   Blöcke mit eigenem Leuchten (def.light > 0) ohne passenden Namen zeichnen ebenfalls als Laterne.
//   soil   Ackerboden: Furchen in Querrichtung, oben dunkle Rinnen zwischen hellen Kämmen, seitlich krümelige Erde
//   sown   besätes Beet: dieselben Furchen dunkler und feucht, in jeder Rinne helle Saatkörner in regelmäßigen Abständen
//   seeds  Saatgutbündel: Sackleinen mit Webmuster und Schnürung, oben die offene Mündung voller goldener Körner
// glowOf(blocks) → Uint8Array(n): eigenes Leuchten je Laufzeitindex (0–15). Solche Flächen dunkelt der Renderer nicht ab.
//
// Texturkoordinaten entstehen im Renderer aus Flächennormale und Weltposition: Seiten (−z·nx bzw. x·nz, −y), oben/unten (x, z).
// Der Renderer lädt die Kacheln als TEXTURE_2D_ARRAY mit Wiederholung und Mipmaps.

export const TILE = 16;
export const KIND = Object.freeze({ side: 0, top: 1, bottom: 2 });
export const kindOf = (ny) => (ny > 0 ? KIND.top : ny < 0 ? KIND.bottom : KIND.side);

const DIRT = [134, 96, 67];

/** Stile mit eigener Kachel; def.style darf einen davon nennen. */
const STYLES = new Set(['lantern', 'grass', 'stone', 'wood', 'glass', 'water', 'dirt', 'sand', 'leaves', 'soil', 'sown', 'seeds', 'plain']);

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
painters.sand = painters.dirt;
const GRAIN = [[232, 176, 84], [218, 150, 62], [240, 196, 108], [206, 136, 58]];

/** Stile mit eigenen Kacheln je Flächenart: Name des Malers für oben, seitlich und unten. */
const FACES = {
  soil: { top: 'soilTop', side: 'soilSide', bottom: 'soilSide' },
  sown: { top: 'sownTop', side: 'soilSide', bottom: 'soilSide' },
  seeds: { top: 'seedsTop', side: 'seedsSide', bottom: 'burlap' },
};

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
      layerOf[n * 3 + KIND.top] = add(painters[f.top](size, c, rng(seed)));
      layerOf[n * 3 + KIND.side] = add(painters[f.side](size, c, rng(seed + 1)));
      layerOf[n * 3 + KIND.bottom] = f.bottom === f.side ? layerOf[n * 3 + KIND.side] : add(painters[f.bottom](size, c, rng(seed + 2)));
      return;
    }
    const layer = add(painters[style](size, c, rng(seed)));
    layerOf[n * 3] = layerOf[n * 3 + 1] = layerOf[n * 3 + 2] = layer;
  });
  const pixels = new Uint8Array(size * size * 4 * tiles.length);
  tiles.forEach((px, i) => pixels.set(px, i * size * size * 4));
  return { size, layers: tiles.length, pixels, layerOf };
}
