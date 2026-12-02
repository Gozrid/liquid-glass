// light.js — Glimmertal: Ausbreitung von Himmelslicht und lokalem Licht (Paket W, technik.md 9.3)
//
// Rein: keine Importe, kennt die Welt nur über eine kleine Quelle. Läuft im Browser, im Worker und in Node.
//
//   RANGE = 14                       weiteste Strecke, über die eine Zelle noch Licht erhält (15 → 1)
//   NO_TOP = −32768                  Spaltenhöhe einer Spalte ohne lichtundurchlässige Zelle
//   lightTables(blocks) → { pass: Uint8Array, glow: Uint8Array }     je Laufzeitindex: lässt Licht durch, eigenes Leuchten
//   spread(grid)                     Ausbreitung in einem Gitter mit Rahmen (siehe unten), schreibt sky und local
//   createLight(blocks, floor) → { box(src, x0,y0,z0, sx,sy,sz, blk?) → Uint8Array(sx·sy·sz) }
//     Licht eines Quaders in Weltkoordinaten, Index x + sx·(z + sz·y), oberes Halbbyte Himmel, unteres lokal.
//     blk = schon gelesene Blöcke desselben Quaders (gleiche Anordnung), sonst liest box sie selbst.
//     src = { readBox(x0,y0,z0, sx,sy,sz, out, ox, oz, off), top(x,z), emitterNear(x0,y0,z0, x1,y1,z1) }
//       readBox    schreibt Laufzeitindizes nach out[off + x + ox·(z + oz·y)], außerhalb der Welt Luft (0)
//       top        oberste lichtundurchlässige Zelle der Spalte oder NO_TOP, außerhalb der Welt NO_TOP
//       emitterNear  wahr, wenn ein leuchtender Block so nah am Quader liegt, dass er ihn erreichen kann (darf zu oft
//                  wahr sagen, nie zu selten); floor = unterste Weltzelle, darunter liegt Luft mit vollem Himmel
//
// Regeln (technik.md 9.3): Eine lichtdurchlässige Zelle über der obersten lichtundurchlässigen Zelle ihrer Spalte hat
// Himmelslicht 15, ebenso jede Zelle außerhalb der Weltgrenzen. Ein leuchtender Block hat seinen Wert als lokales Licht.
// Beide Arten fallen mit einem Verlust von 1 je Schritt in die sechs Nachbarn, soweit diese Licht durchlassen. Das
// Ergebnis ist je Zelle das Größte über alle Quellen (Wert − Weglänge durch lichtdurchlässige Zellen). Lichtundurchlässige
// Zellen ohne eigenes Leuchten haben 0 und 0, lichtundurchlässige Leuchtblöcke Himmel 0.
//
// Verfahren: Weil kein Licht weiter als RANGE Schritte reicht, ist der Wert einer Zelle allein durch die Blöcke im
// Umkreis von RANGE und die Himmelszugänge der Spalten bestimmt. box() rechnet deshalb auf dem Quader samt RANGE
// Zellen Rand und gibt nur das Innere zurück. So hängt das Ergebnis nie von Ladereihenfolge, Zwischenspeicher oder
// früheren Änderungen ab. Schneller Weg: Enthält der Quader keine verdeckte lichtdurchlässige Zelle und liegt keine
// Lichtquelle in Reichweite, folgt alles aus den Spaltenhöhen (durchlässig 15/0, sonst 0) ohne Ausbreitung.
//
// Gitter für spread: { sx, sy, sz, pass, sky, local }, Index x + sx·(z + sz·y). Die äußerste Schicht ist Rahmen und muss
// pass = 0 tragen. Vorbelegung: sky = 15 an direkt beschienenen Zellen, local = eigenes Leuchten, sonst 0.

export const RANGE = 14;
export const NO_TOP = -32768;
const FULL = 15;

/** Je Laufzeitindex: lichtdurchlässig (1/0) und eigenes Leuchten 0…15. Unbekannte Indizes gelten als undurchlässig. */
export function lightTables(blocks) {
  const pass = new Uint8Array(65536), glow = new Uint8Array(65536);
  blocks.list.forEach((def, i) => {
    pass[i] = def.lightThrough ? 1 : 0;
    glow[i] = Number.isInteger(def.light) ? Math.max(0, Math.min(FULL, def.light)) : 0;
  });
  return { pass, glow };
}

let queue = new Int32Array(0);

/** Breitet Himmelslicht und lokales Licht im Gitter aus (siehe Kopfkommentar). */
export function spread({ sx, sy, sz, pass, sky, local }) {
  const n = sx * sy * sz, dz = sx, dy = sx * sz;
  if (queue.length < n) queue = new Int32Array(n);
  const q = queue;
  // Himmelslicht: verdeckte durchlässige Zellen neben direkt beschienenen beginnen mit 14. Alle Startwerte sind gleich,
  // eine einfache Schlange arbeitet die Werte daher absteigend ab und setzt jede Zelle genau einmal.
  let head = 0, tail = 0, lit = false;
  for (let i = 0; i < n; i++) {
    if (local[i]) lit = true;
    if (!pass[i] || sky[i]) continue;
    if (sky[i - 1] === FULL || sky[i + 1] === FULL || sky[i - dz] === FULL || sky[i + dz] === FULL || sky[i - dy] === FULL || sky[i + dy] === FULL) {
      sky[i] = FULL - 1;
      q[tail++] = i;
    }
  }
  while (head < tail) {
    const i = q[head++], v = sky[i] - 1;
    if (v <= 0) continue;
    let j = i - 1; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
    j = i + 1; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
    j = i - dz; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
    j = i + dz; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
    j = i - dy; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
    j = i + dy; if (pass[j] && sky[j] < v) { sky[j] = v; q[tail++] = j; }
  }
  if (!lit) return;
  // Lokales Licht: Quellen verschiedener Stärke, daher Eimer je Wert, vom hellsten abwärts. Veraltete Einträge
  // (Zelle inzwischen heller) werden übersprungen.
  const levels = Array.from({ length: FULL + 1 }, () => []);
  for (let i = 0; i < n; i++) if (local[i]) levels[local[i]].push(i);
  for (let L = FULL; L > 1; L--) {
    const list = levels[L], down = levels[L - 1], v = L - 1;
    for (let k = 0; k < list.length; k++) {
      const i = list[k];
      if (local[i] !== L) continue;
      let j = i - 1; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
      j = i + 1; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
      j = i - dz; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
      j = i + dz; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
      j = i - dy; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
      j = i + dy; if (pass[j] && local[j] < v) { local[j] = v; down.push(j); }
    }
  }
}

/**
 * Löser mit wiederverwendeten Arbeitsfeldern für eine Blocktabelle. floor = unterste Weltzelle (min[1]).
 * Siehe Kopfkommentar für box().
 */
export function createLight(blocks, floor) {
  const { pass: PASS, glow: GLOW } = lightTables(blocks);
  let blk = new Uint16Array(0), tops = new Int32Array(0);
  let gb = new Uint16Array(0), gp = new Uint8Array(0), gs = new Uint8Array(0), gl = new Uint8Array(0);

  function columns(src, x0, z0, sx, sz) {
    if (tops.length < sx * sz) tops = new Int32Array(sx * sz);
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) tops[x + sx * z] = src.top(x0 + x, z0 + z);
    return tops;
  }

  /** Voller Weg: Quader samt RANGE Rand und einer Rahmenschicht lesen, ausbreiten, Inneres zurückgeben. */
  function solve(src, x0, y0, z0, sx, sy, sz) {
    const R = RANGE, rx = sx + 2 * R, ry = sy + 2 * R, rz = sz + 2 * R;
    const gx = rx + 2, gz = rz + 2, n = gx * gz * (ry + 2), dy = gx * gz;
    if (gb.length < n) { gb = new Uint16Array(n); gp = new Uint8Array(n); gs = new Uint8Array(n); gl = new Uint8Array(n); }
    gb.fill(0, 0, n); gp.fill(0, 0, n); gs.fill(0, 0, n); gl.fill(0, 0, n);
    const rx0 = x0 - R, ry0 = y0 - R, rz0 = z0 - R;
    src.readBox(rx0, ry0, rz0, rx, ry, rz, gb, gx, gz, 1 + gx + dy);
    const t = columns(src, rx0, rz0, rx, rz);
    for (let y = 0; y < ry; y++) {
      const wy = ry0 + y, under = wy < floor;
      for (let z = 0; z < rz; z++) {
        let i = 1 + gx * (z + 1) + dy * (y + 1), c = rx * z;
        for (let x = 0; x < rx; x++, i++, c++) {
          const b = gb[i];
          gl[i] = GLOW[b];
          if (PASS[b]) { gp[i] = 1; if (under || wy > t[c]) gs[i] = FULL; }
        }
      }
    }
    spread({ sx: gx, sy: ry + 2, sz: gz, pass: gp, sky: gs, local: gl });
    const out = new Uint8Array(sx * sy * sz);
    let o = 0;
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) {
      let i = (R + 1) + gx * (z + R + 1) + dy * (y + R + 1);
      for (let x = 0; x < sx; x++, i++, o++) out[o] = (gs[i] << 4) | gl[i];
    }
    return out;
  }

  function box(src, x0, y0, z0, sx, sy, sz, given) {
    const n = sx * sy * sz;
    if (src.emitterNear(x0, y0, z0, x0 + sx - 1, y0 + sy - 1, z0 + sz - 1)) return solve(src, x0, y0, z0, sx, sy, sz);
    let b = given;
    if (!b) {
      if (blk.length < n) blk = new Uint16Array(n);
      b = blk;
      b.fill(0, 0, n);
      src.readBox(x0, y0, z0, sx, sy, sz, b, sx, sz, 0);
    }
    // Schneller Weg: nur Spaltenhöhen. Bricht bei der ersten verdeckten durchlässigen Zelle ab.
    const t = columns(src, x0, z0, sx, sz);
    const out = new Uint8Array(n);
    let i = 0;
    for (let y = 0; y < sy; y++) {
      const wy = y0 + y, under = wy < floor;
      for (let z = 0; z < sz; z++) {
        let c = sx * z;
        for (let x = 0; x < sx; x++, i++, c++) {
          if (!PASS[b[i]]) continue;
          if (under || wy > t[c]) out[i] = FULL << 4;
          else return solve(src, x0, y0, z0, sx, sy, sz);
        }
      }
    }
    return out;
  }

  return { box };
}
