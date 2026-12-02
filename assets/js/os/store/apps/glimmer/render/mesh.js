// mesh.js — Glimmertal: sichtbare Flächen eines Teilstücks berechnen. Eigentümer: Darstellung (R).
// Rein: keine Importe, läuft im Worker, im Hauptfaden und in Node.
//
// buildMesh(input, materials, { merge = true }) → { chunkPos, jobId, opaque, transparent, faces }
//   input     = { chunkPos, jobId, blocks: Uint16Array(18³), light: Uint8Array(18³) } wie world.meshInput (technik.md 8.3):
//               Index (x+1) + 18·((z+1) + 18·(y+1)) für lokale x, y, z von −1 bis 16, der Rand gehört zu den Nachbarstücken.
//   materials = materialsFrom(blocks) oder direkt die Blocktabelle { list, index }
//   opaque, transparent = { positions: Float32Array(3·V), normals: Int8Array(3·V), material: Uint16Array(V),
//                           light: Uint8Array(V), indices: Uint32Array(6·Q), quads: Q, faces: F }
//     Positionen relativ zum Teilstück (0…16). Jede Fläche ist ein Viereck aus vier Ecken, Dreiecke (0,1,2) und (0,2,3),
//     von außen gegen den Uhrzeigersinn. Licht je Ecke: oberes Halbbyte Himmel, unteres lokal (je 0–15).
//   faces = { opaque, transparent, total } – Blockflächen vor dem Zusammenfassen (Prüfzahlen).
// materialsFrom(blocks) → { count, clear: Uint8Array(65536) }   übertragbar, Nachricht init des Workers
// padIndex(x, y, z) → Index im 18³-Feld · SIZE = 16 · PAD = 18
//
// Regeln: Luft (Index 0) wird nie gezeichnet. Eine Fläche ist sichtbar, wenn der Nachbar durchsichtig ist und nicht derselbe
// Block (Glas an Glas entfällt). Unbekannte Indizes gelten als undurchsichtig. Durchsichtige Blöcke landen im Teilnetz
// `transparent`. Ecklicht: Mittel aus der Zelle vor der Fläche und ihren freien Nachbarn an dieser Ecke, abgedunkelt nach
// der Zahl verdeckender Nachbarn (Umgebungsverdeckung). Zusammenfassen nur bei gleichem Material und gleichem Licht an allen
// vier Ecken – so bleibt das Bild genau gleich.

export const SIZE = 16;
export const PAD = 18;
const SY = PAD * PAD;
const STRIDE = [1, SY, PAD];                      // Schrittweite je Achse x, y, z im 18³-Feld
const AO = [1, 0.8, 0.66, 0.52];                  // Abdunklung nach Zahl verdeckender Nachbarn
const ORD_POS = [0, 1, 2, 3];                     // Eckenfolge u0v0, u1v0, u1v1, u0v1
const ORD_NEG = [0, 3, 2, 1];

export const padIndex = (x, y, z) => (x + 1) + PAD * ((z + 1) + PAD * (y + 1));

const cache = new WeakMap();
/** Materialtabelle für die Flächenwahl: clear[i] = 1 heißt durchsichtig (Nachbarflächen bleiben sichtbar). */
export function materialsFrom(blocks) {
  if (blocks && blocks.clear instanceof Uint8Array) return blocks;
  if (blocks && typeof blocks === 'object' && cache.has(blocks)) return cache.get(blocks);
  const list = blocks?.list || [];
  const clear = new Uint8Array(65536);
  clear[0] = 1;                                     // Luft
  list.forEach((def, i) => { if (def?.transparent) clear[i] = 1; });
  const out = { count: list.length, clear };
  if (blocks && typeof blocks === 'object') cache.set(blocks, out);
  return out;
}

// ---------- wachsende Ausgabe je Teilnetz ----------
function sink() {
  let cap = 256;
  const s = {
    quads: 0, faces: 0,
    pos: new Float32Array(cap * 12), nor: new Int8Array(cap * 12), mat: new Uint16Array(cap * 4), lit: new Uint8Array(cap * 4),
  };
  s.grow = () => {
    cap *= 2;
    const g = (A, old, per) => { const n = new A(cap * per); n.set(old); return n; };
    s.pos = g(Float32Array, s.pos, 12); s.nor = g(Int8Array, s.nor, 12); s.mat = g(Uint16Array, s.mat, 4); s.lit = g(Uint8Array, s.lit, 4);
  };
  s.cap = () => cap;
  return s;
}
function finish(s) {
  const v = s.quads * 4;
  const indices = new Uint32Array(s.quads * 6);
  for (let q = 0, i = 0; q < s.quads; q += 1, i += 6) {
    const b = q * 4;
    indices[i] = b; indices[i + 1] = b + 1; indices[i + 2] = b + 2;
    indices[i + 3] = b; indices[i + 4] = b + 2; indices[i + 5] = b + 3;
  }
  return {
    positions: s.pos.slice(0, v * 3), normals: s.nor.slice(0, v * 3), material: s.mat.slice(0, v), light: s.lit.slice(0, v),
    indices, quads: s.quads, faces: s.faces,
  };
}

/**
 * Sichtbare Flächen eines Teilstücks. Siehe Kopfkommentar.
 * @param {{chunkPos:number[], jobId:any, blocks:Uint16Array, light:Uint8Array}} input
 */
export function buildMesh(input, materials, { merge = true } = {}) {
  const { blocks, light } = input;
  if (!blocks || blocks.length !== PAD * PAD * PAD) throw new Error(`mesh: blocks braucht ${PAD ** 3} Einträge`);
  const lit = light && light.length === blocks.length ? light : new Uint8Array(blocks.length).fill(0xf0);   // ohne Licht: volles Himmelslicht
  const { clear } = materialsFrom(materials);
  const out = [sink(), sink()];                    // 0 undurchsichtig, 1 durchsichtig
  const mask = new Int32Array(SIZE * SIZE);        // zusammenfassbare Flächen einer Schicht: (Material << 8 | Licht) + 1
  const c = [0, 0, 0];
  const corner = [0, 0, 0, 0];

  // Licht einer Ecke (cu, cv ∈ {−1, +1}) vor der Fläche, F = Zelle vor der Fläche
  const cornerLight = (F, su, sv) => {
    const s1 = F + su, s2 = F + sv, d = F + su + sv;
    const o1 = !clear[blocks[s1]], o2 = !clear[blocks[s2]], od = !clear[blocks[d]];
    let sky = lit[F] >> 4, loc = lit[F] & 15, n = 1;
    if (!o1) { sky += lit[s1] >> 4; loc += lit[s1] & 15; n += 1; }
    if (!o2) { sky += lit[s2] >> 4; loc += lit[s2] & 15; n += 1; }
    const both = o1 && o2;
    if (!od && !both) { sky += lit[d] >> 4; loc += lit[d] & 15; n += 1; }
    const f = AO[both ? 3 : o1 + o2 + od] / n;
    return (Math.round(sky * f) << 4) | Math.round(loc * f);
  };

  // Viereck ausgeben: Ebene in Achse a bei `plane`, Ausdehnung u0…u1, v0…v1, Licht je Ecke (u0v0, u1v0, u1v1, u0v1)
  const emit = (s, a, u, v, sign, plane, u0, v0, u1, v1, mat, l) => {
    if (s.quads >= s.cap()) s.grow();
    const q = s.quads;
    s.quads += 1;
    // Ecken in (u, v): von +a aus gesehen gegen den Uhrzeigersinn, für −a gespiegelt
    const order = sign > 0 ? ORD_POS : ORD_NEG;
    // Diagonale entlang der helleren Ecken teilen (verhindert Streifen in der Verdeckung)
    const br = (k) => (l[k] >> 4) + (l[k] & 15);
    const rot = br(order[0]) + br(order[2]) < br(order[1]) + br(order[3]) ? 1 : 0;
    for (let k = 0; k < 4; k += 1) {
      const o = order[(k + rot) & 3];
      const vi = q * 4 + k;
      const p = vi * 3;
      s.pos[p + a] = plane; s.pos[p + u] = o === 0 || o === 3 ? u0 : u1; s.pos[p + v] = o < 2 ? v0 : v1;
      s.nor[p] = 0; s.nor[p + 1] = 0; s.nor[p + 2] = 0; s.nor[p + a] = sign;
      s.mat[vi] = mat;
      s.lit[vi] = l[o];
    }
  };
  const flat = [0, 0, 0, 0];

  for (let a = 0; a < 3; a += 1) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const sa = STRIDE[a], su = STRIDE[u], sv = STRIDE[v];
    for (let sign = 1; sign >= -1; sign -= 2) {
      const step = sign * sa;
      for (let w = 0; w < SIZE; w += 1) {
        const plane = w + (sign > 0 ? 1 : 0);
        let any = false;
        c[a] = w;
        for (let j = 0; j < SIZE; j += 1) {
          c[v] = j;
          for (let i = 0; i < SIZE; i += 1) {
            c[u] = i;
            const p = padIndex(c[0], c[1], c[2]);
            const A = blocks[p];
            const m = j * SIZE + i;
            mask[m] = 0;
            if (A === 0) continue;
            const B = blocks[p + step];
            if (!clear[B] || B === A) continue;
            const pass = clear[A] ? 1 : 0;
            const s = out[pass];
            s.faces += 1;
            const F = p + step;
            corner[0] = cornerLight(F, -su, -sv);
            corner[1] = cornerLight(F, su, -sv);
            corner[2] = cornerLight(F, su, sv);
            corner[3] = cornerLight(F, -su, sv);
            if (merge && corner[0] === corner[1] && corner[0] === corner[2] && corner[0] === corner[3]) {
              mask[m] = ((A << 8) | corner[0]) + 1;
              any = true;
            } else {
              emit(s, a, u, v, sign, plane, i, j, i + 1, j + 1, A, corner);
            }
          }
        }
        if (!any) continue;
        // gleiche Flächen dieser Schicht gierig zu Rechtecken zusammenfassen
        for (let j = 0; j < SIZE; j += 1) {
          for (let i = 0; i < SIZE;) {
            const key = mask[j * SIZE + i];
            if (!key) { i += 1; continue; }
            let wdt = 1;
            while (i + wdt < SIZE && mask[j * SIZE + i + wdt] === key) wdt += 1;
            let hgt = 1;
            grow: while (j + hgt < SIZE) {
              for (let k = 0; k < wdt; k += 1) if (mask[(j + hgt) * SIZE + i + k] !== key) break grow;
              hgt += 1;
            }
            for (let y = 0; y < hgt; y += 1) mask.fill(0, (j + y) * SIZE + i, (j + y) * SIZE + i + wdt);
            const mat = (key - 1) >>> 8, l = (key - 1) & 255;
            flat[0] = flat[1] = flat[2] = flat[3] = l;
            emit(out[clear[mat] ? 1 : 0], a, u, v, sign, plane, i, j, i + wdt, j + hgt, mat, flat);
            i += wdt;
          }
        }
      }
    }
  }

  const opaque = finish(out[0]);
  const transparent = finish(out[1]);
  return {
    chunkPos: Array.from(input.chunkPos || [0, 0, 0]),
    jobId: input.jobId,
    opaque,
    transparent,
    faces: { opaque: opaque.faces, transparent: transparent.faces, total: opaque.faces + transparent.faces },
  };
}
