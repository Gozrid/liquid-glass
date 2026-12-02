// atlas.js — Glimmertal: erzeugte Materialtexturen. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
//
// buildAtlas(blocks, { size = 16 }) → { size, layers, pixels: Uint8Array(size·size·4·layers), layerOf: Uint16Array(n·3) }
//   Je Block kleine Pixelkacheln, abgeleitet aus blocks.list[n].color und der Blockkennung (gleiche Eingabe → gleiche Pixel).
//   layerOf[n·3 + KIND.side | top | bottom] nennt die Ebene im Texturstapel; Gras hat oben, seitlich und unten eigene Kacheln.
//   Ebene 0 ist die neutrale Ersatzkachel (Luft und unbekannte Blöcke).
// KIND = { side: 0, top: 1, bottom: 2 } · kindOf(ny) → Art aus der y-Komponente der Flächennormale
// styleOf(def) → 'lantern' | 'grass' | 'stone' | 'wood' | 'glass' | 'water' | 'dirt' | 'sand' | 'leaves' | 'plain'
//   Blöcke mit eigenem Leuchten (def.light > 0) ohne passenden Namen zeichnen ebenfalls als Laterne.
// glowOf(blocks) → Uint8Array(n): eigenes Leuchten je Laufzeitindex (0–15). Solche Flächen dunkelt der Renderer nicht ab.
//
// Texturkoordinaten entstehen im Renderer aus Flächennormale und Weltposition: Seiten (−z·nx bzw. x·nz, −y), oben/unten (x, z).
// Der Renderer lädt die Kacheln als TEXTURE_2D_ARRAY mit Wiederholung und Mipmaps.

export const TILE = 16;
export const KIND = Object.freeze({ side: 0, top: 1, bottom: 2 });
export const kindOf = (ny) => (ny > 0 ? KIND.top : ny < 0 ? KIND.bottom : KIND.side);

const DIRT = [134, 96, 67];

/** Stil einer Blockdefinition aus ihrer Kennung (block.grass → grass); unbekannte Kennungen zeichnen schlicht. */
export function styleOf(def) {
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
};
painters.sand = painters.dirt;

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
    const layer = add(painters[style](size, c, rng(seed)));
    layerOf[n * 3] = layerOf[n * 3 + 1] = layerOf[n * 3 + 2] = layer;
  });
  const pixels = new Uint8Array(size * size * 4 * tiles.length);
  tiles.forEach((px, i) => pixels.set(px, i * size * size * 4));
  return { size, layers: tiles.length, pixels, layerOf };
}
