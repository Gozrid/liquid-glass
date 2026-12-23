// scene.js — Glimmertal: Gegenstände, Statisten und Teilchen für Szenen, ganz aus Quadern. Vertrag: technik.md 17.6.
//
// Rein: importiert nur die Matrixhelfer und den Festschmuck (fest.js: laterne, korb, girlande, blumen, festtafel, festbaum). Alles hängt nur von prop.age (Sekunden seit dem Auftreten) und den Feldern ab, kein Zufall:
// Streuung kommt aus einer festen Streufunktion je Teil.
//
// SCENE_PROPS = [Name…]      ballon, kleinerballon, glimmstein, glimmhaelfte, brot, glocke, tafel, karte, vogel, fisch, lichtstrom, gabe, schatten
// GIFTS = [Name…]            Arten einer Gabe (mode), wie die Freischaltungen: formstab, wasserform, steinruf, lichtsaat, freiform
// PARTICLES = [Name…]        funken, staub, splitter, wolken, blueten, blasen, blaetter
// sceneProp(kind) → boolean  gehört diese Art hierher ('teilchen' eingeschlossen)
// sceneParts(prop, { time, eye }) → [{ m, color, glow, alpha?, add? }…]
//   prop = { kind, pos, age, yaw (Bogenmaß), vel, size = 1, mode, count, radius, color, glow, life, path?, k? }

import { mul } from '../camera.js';
import { FEST_PROPS, festParts } from './fest.js';

export const SCENE_PROPS = Object.freeze(['ballon', 'kleinerballon', 'glimmstein', 'glimmhaelfte', 'brot', 'glocke', 'tafel', 'karte', 'vogel', 'fisch', 'lichtstrom', 'gabe', 'schatten', ...FEST_PROPS]);
export const GIFTS = Object.freeze(['formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform']);
export const PARTICLES = Object.freeze(['funken', 'staub', 'splitter', 'wolken', 'blueten', 'blasen', 'blaetter']);
const KINDS = new Set([...SCENE_PROPS, 'teilchen']);
export const sceneProp = (kind) => KINDS.has(kind);

const ident = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
const translate = (x, y, z) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
const scale = (x, y, z) => { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
const rotY = (a) => { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
const rotX = (a) => { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
const rotZ = (a) => { const m = ident(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const shade = (c, f) => [Math.min(1, c[0] * f), Math.min(1, c[1] * f), Math.min(1, c[2] * f)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const frac = (x) => x - Math.floor(x);
/** Feste Streuung 0…1 je Teil i und Spalte n. */
const spread = (i, n) => frac(Math.sin(i * 127.1 + n * 311.7) * 43758.5453);
const TAU = Math.PI * 2;

const RED = [0.8, 0.27, 0.24], CREAM = [0.97, 0.91, 0.76], WICKER = [0.72, 0.52, 0.26], ROPE = [0.42, 0.31, 0.2], GOLD = [1, 0.82, 0.42], WHITE = [1, 0.97, 0.88];
const CORE = [1, 0.86, 0.52], HALO = [1, 0.78, 0.38], WOOD = [0.5, 0.36, 0.22];
const colorOf = (prop, fallback) => (Array.isArray(prop.color) && prop.color.length === 3 ? prop.color.map((v) => v / 255) : fallback);

/** Baukasten: B(Größe, Farbe, Ort, …) legt einen Quader in den Raum root. */
function kit(prop, root) {
  const parts = [];
  const at = (x, y, z, ...more) => chain(root, translate(x, y, z), ...more);
  const box = (m, size, color, more = {}) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow: 0, ...more });
  return { parts, at, box };
}

// ---------- Ballon ----------
// Ringe der Hülle: [Höhe über dem Korbboden, halbe Breite]
const RINGS = [[2.75, 0.55], [3.3, 1.05], [3.95, 1.55], [4.65, 1.9], [5.4, 2.05], [6.1, 1.9], [6.7, 1.5], [7.15, 0.95], [7.45, 0.45]];
function balloon(prop, time) {
  const mode = prop.mode ?? 'fliegen', age = prop.age ?? 0;
  const spin = mode === 'trudeln' ? age * 1.9 : 0;
  const tilt = mode === 'trudeln' ? 0.24 * Math.sin(age * 2.6) : mode === 'fliegen' ? 0.035 * Math.sin(time * 0.9) : 0;
  const sway = mode === 'trudeln' ? 0.2 * Math.sin(age * 3.3) : mode === 'fliegen' ? 0.03 * Math.sin(time * 1.3) : 0;
  const s = prop.size ?? 1;
  const root = chain(translate(...prop.pos), rotY((prop.yaw ?? 0) + spin), rotX(tilt), rotZ(sway), scale(s, s, s));
  const { parts, at, box } = kit(prop, root);
  const main = colorOf(prop, RED);
  // Korb: Boden, vier Wände mit dunklem Rand, offen
  box(at(0, 0.09, 0), [1.7, 0.18, 1.2], shade(WICKER, 0.8));
  for (const sx of [-1, 1]) { box(at(sx * 0.8, 0.55, 0), [0.1, 0.8, 1.2], WICKER); box(at(sx * 0.8, 0.98, 0), [0.15, 0.09, 1.26], shade(WICKER, 0.62)); }
  for (const sz of [-1, 1]) { box(at(0, 0.55, sz * 0.55), [1.7, 0.8, 0.1], shade(WICKER, 0.93)); box(at(0, 0.98, sz * 0.55), [1.72, 0.09, 0.15], shade(WICKER, 0.62)); }
  for (const y of [0.35, 0.68]) for (const sz of [-1, 1]) box(at(0, y, sz * 0.602), [1.6, 0.03, 0.02], shade(WICKER, 0.7));
  if (mode === 'liegen') {
    // nach dem Aufschlag: Die Hülle liegt zusammengefallen neben dem Korb
    const fall = smooth(age / 1.2);
    for (let i = 0; i < 9; i += 1) {
      const a = i * 0.72, r = 0.9 + 0.36 * i, h = 0.5 - 0.035 * i;
      box(at(Math.cos(a) * r * 0.55 - 1.6 * fall, 0.2 + h * 0.5 + (1 - fall) * (2.4 + i * 0.35), Math.sin(a) * r * 0.45 + 0.3, rotY(a * 0.7), rotZ(0.12 * Math.sin(i * 2))), [1.7 - 0.05 * i, h, 1.2], i % 2 ? main : CREAM);
    }
    for (const sx of [-1, 1]) box(at(sx * 0.75, 1.25, 0.5, rotZ(sx * 0.7)), [0.05, 0.8, 0.05], ROPE);
    return parts;
  }
  const flat = mode === 'trudeln' ? 0.86 + 0.06 * Math.sin(age * 9) : 1;            // schlaffe Hülle
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(at(sx * 0.62, 1.9, sz * 0.44, rotZ(sx * 0.05), rotX(-sz * 0.04)), [0.045, 1.9, 0.045], ROPE);
  // Brenner
  box(at(0, 2.05, 0), [0.34, 0.18, 0.34], [0.35, 0.36, 0.4]);
  if (mode === 'fliegen') {
    const f = 0.75 + 0.25 * Math.sin(time * 17);
    box(at(0, 2.4, 0), [0.17, 0.5 * f, 0.17], [1, 0.72, 0.3], { glow: 1 });
    box(at(0, 2.35, 0), [0.4, 0.7 * f, 0.4], [1, 0.6, 0.2], { glow: 1, alpha: 0.25, add: true });
  }
  RINGS.forEach(([y, r], i) => {
    const h = ((RINGS[i + 1]?.[0] ?? y + 0.4) - (RINGS[i - 1]?.[0] ?? y - 0.4)) / 2 + 0.04, w = r * flat;
    // vier gedrehte Balken je Ring ergeben eine runde Hülle mit Streifen
    for (let k = 0; k < 4; k += 1) {
      const c = (k + (i > 5 ? 1 : 0)) % 2 ? CREAM : main;
      box(at(0, y, 0, rotY((k * Math.PI) / 4)), [w * 2, h, w * 0.84], shade(c, 1 - 0.035 * Math.abs(i - 4)));
    }
  });
  return parts;
}
/** Pims kleiner Ballon: eine Kugel an einer Schnur mit einem Körbchen. */
function toyBalloon(prop, time) {
  const s = (prop.size ?? 1) * 0.32, bob = 0.05 * Math.sin(time * 1.7);
  const { parts, at, box } = kit(prop, chain(translate(prop.pos[0], prop.pos[1] + bob, prop.pos[2]), rotY((prop.yaw ?? 0) + 0.2 * Math.sin(time * 0.8)), rotZ(0.06 * Math.sin(time * 1.1)), scale(s, s, s)));
  const main = colorOf(prop, [0.35, 0.6, 0.82]);
  box(at(0, 0.2, 0), [0.7, 0.4, 0.6], WICKER); box(at(0, 0.42, 0), [0.78, 0.08, 0.68], shade(WICKER, 0.65));
  for (const sx of [-1, 1]) box(at(sx * 0.28, 0.95, 0), [0.05, 1.1, 0.05], ROPE);
  for (const [y, r] of [[1.6, 0.5], [2, 0.85], [2.5, 1], [3, 0.8], [3.35, 0.42]]) for (let k = 0; k < 2; k += 1) box(at(0, y, 0, rotY((k * Math.PI) / 4)), [r * 1.7, 0.52, r * 1.7], k ? shade(main, 1.12) : main);
  box(at(0, 2.5, 0), [1.76, 0.16, 1.76], CREAM); box(at(0, 2.5, 0, rotY(Math.PI / 4)), [1.76, 0.15, 1.76], CREAM);
  return parts;
}

// ---------- Glimmstein ----------
const FACET = [[-0.36, 0.1], [-0.24, 0.24], [-0.1, 0.34], [0.05, 0.38], [0.2, 0.32], [0.33, 0.2], [0.43, 0.08]];
function stone(prop, time, half = 0) {
  const s = prop.size ?? 1, g = clamp(prop.glow ?? 1, 0, 2), pulse = 0.88 + 0.12 * Math.sin(time * 2.6);
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  const cut = half ? half * 0.5 : 0;
  for (const [y, w] of FACET) {
    const c = shade(CORE, 0.62 + 0.38 * Math.min(1, g) * (y > 0 ? 1 : 0.9));
    if (half) {
      box(at((half * w) / 2, y, 0), [w, 0.17, w * 1.5], c, { glow: 0.35 + 0.6 * Math.min(1, g) });
      box(at(half * 0.012, y, 0), [0.024, 0.16, w * 1.5], WHITE, { glow: 1 });               // helle Bruchkante
    } else {
      box(at(0, y, 0), [w * 2, 0.17, w * 1.3], c, { glow: 0.35 + 0.6 * Math.min(1, g) });
      box(at(0, y, 0, rotY(Math.PI / 4)), [w * 1.5, 0.165, w * 1.5], shade(c, 1.06), { glow: 0.4 + 0.6 * Math.min(1, g) });
    }
  }
  if (g > 0.02) {
    box(at(cut * 0.35, 0.03, 0), [1, 1.15, 1], HALO, { glow: 1, alpha: 0.16 * g * pulse, add: true });
    box(at(cut * 0.35, 0.03, 0, rotY(0.8)), [1.7, 1.8, 1.7], HALO, { glow: 1, alpha: 0.07 * g * pulse, add: true });
    if (g > 1) for (let i = 0; i < 6; i += 1) box(at(0, 0.03, 0, rotZ((i * Math.PI) / 6 + time * 0.12), rotY(time * 0.2)), [0.05, 3.4 * (g - 0.6), 0.05], WHITE, { glow: 1, alpha: 0.28 * (g - 1), add: true });
  }
  return parts;
}

// ---------- Gaben ----------
/** Eine Gabe der Wächter, rund um ihre Mitte, etwa einen Block groß. */
function gift(prop, time) {
  const s = prop.size ?? 1, bob = 0.04 * Math.sin(time * 1.6), mode = prop.mode ?? 'formstab';
  const { parts, at, box } = kit(prop, chain(translate(prop.pos[0], prop.pos[1] + bob * s, prop.pos[2]), rotY(prop.yaw ?? 0), scale(s, s, s)));
  // Schein aus drei gegeneinander gedrehten Hüllen, damit keine Kante als Kasten auffällt
  const halo = (c, r = 0.8) => { for (const [k, a] of [[1, 0.09], [1.25, 0.05], [1.5, 0.03]]) box(at(0, 0, 0, rotY(time * 0.3 + k * 5), rotX(0.62), rotZ(0.78 + k)), [r * k, r * k, r * k], c, { glow: 1, alpha: a, add: true }); };
  if (mode === 'formstab') {
    // Stab mit goldenen Ringen, an der Spitze reihen sich leuchtende Klötze auf
    const c = [0.78, 0.95, 0.56], rod = at(0, 0, 0, rotZ(-0.5));
    box(chain(rod, translate(0, -0.12, 0)), [0.1, 1.25, 0.1], WOOD);
    for (const y of [-0.62, -0.2, 0.36]) box(chain(rod, translate(0, y, 0)), [0.15, 0.07, 0.15], GOLD, { glow: 0.3 });
    box(chain(rod, translate(0, 0.6, 0), rotY(time)), [0.22, 0.22, 0.22], c, { glow: 1 });
    for (let i = 0; i < 4; i += 1) { const k = clamp(((time * 0.9) % 3) * 2.2 - i, 0, 1); if (k > 0) box(at(-0.02 - i * 0.24, 0.52, 0), [0.19 * k, 0.19 * k, 0.19 * k], c, { glow: 0.9, alpha: 0.75 }); }
    halo(c);
  } else if (mode === 'wasserform') {
    // Tropfen, um den ein Wasserring läuft
    const c = [0.42, 0.76, 1];
    for (const [y, w] of [[-0.34, 0.3], [-0.2, 0.5], [-0.04, 0.58], [0.12, 0.48], [0.26, 0.32], [0.38, 0.18], [0.48, 0.09]]) { box(at(0, y, 0), [w, 0.17, w], shade(c, 0.85 + y * 0.4), { glow: 0.65 }); box(at(0, y, 0, rotY(Math.PI / 4)), [w * 0.94, 0.165, w * 0.94], shade(c, 0.95 + y * 0.4), { glow: 0.65 }); }
    box(at(-0.13, 0.08, -0.29), [0.09, 0.2, 0.03], WHITE, { glow: 1 });
    for (let i = 0; i < 12; i += 1) { const a = time * 1.5 + (i * TAU) / 12; box(at(Math.cos(a) * 0.62, 0.02 + 0.07 * Math.sin(a * 3 + time * 2), Math.sin(a) * 0.62, rotY(-a)), [0.09, 0.09, 0.26], [0.7, 0.92, 1], { glow: 0.9, alpha: 0.85 }); }
    halo(c);
  } else if (mode === 'steinruf') {
    // Felsstücke, die um einen leuchtenden Kern schweben
    const c = [0.52, 1, 0.9], rock = [0.55, 0.56, 0.6];
    box(at(0, 0, 0, rotY(time * 0.8), rotX(0.6)), [0.3, 0.3, 0.3], c, { glow: 1 });
    for (let i = 0; i < 6; i += 1) {
      const a = time * 0.45 + (i * TAU) / 6, y = 0.3 * Math.sin(i * 2.1) + 0.05 * Math.sin(time * 1.4 + i), m = at(Math.cos(a) * 0.44, y, Math.sin(a) * 0.44, rotY(i + time * 0.3), rotX(i * 0.7));
      box(m, [0.3, 0.26, 0.28], shade(rock, 0.8 + 0.08 * (i % 4)), { glow: 0.12 });
      box(chain(m, translate(0, 0.02, 0)), [0.31, 0.05, 0.29], c, { glow: 0.8 });
    }
    box(at(0, 0.56, 0, rotZ(0.12)), [0.13, 0.32, 0.13], c, { glow: 0.9 });
    halo(c);
  } else if (mode === 'lichtsaat') {
    // Keimling mit leuchtender Knospe über einem Klumpen Erde
    const c = [0.98, 0.95, 0.55], leaf = [0.52, 0.8, 0.4], sway = 0.08 * Math.sin(time * 1.3);
    box(at(0, -0.4, 0), [0.42, 0.18, 0.42], [0.38, 0.28, 0.2]); box(at(0, -0.31, 0, rotY(0.6)), [0.34, 0.1, 0.34], [0.46, 0.35, 0.24]);
    const stem = at(0, -0.28, 0, rotZ(sway));
    box(chain(stem, translate(0, 0.2, 0)), [0.07, 0.42, 0.07], leaf, { glow: 0.35 });
    for (const [side, y, r] of [[-1, 0.1, 0.2], [1, 0.18, -0.4]]) box(chain(stem, translate(0, y, 0), rotY(r), rotZ(side * 0.5), translate(side * 0.19, 0, 0)), [0.34, 0.04, 0.17], leaf, { glow: 0.35 });
    for (const [y, w] of [[0.44, 0.24], [0.56, 0.32], [0.68, 0.24], [0.78, 0.12]]) { box(chain(stem, translate(0, y, 0)), [w, 0.13, w], c, { glow: 1 }); box(chain(stem, translate(0, y, 0), rotY(Math.PI / 4)), [w * 0.95, 0.125, w * 0.95], WHITE, { glow: 1 }); }
    halo(c);
  } else {
    // Ein kleines Haus aus Licht, das sich spiegelt
    const c = [0.66, 0.52, 0.98], split = 0.36 + 0.1 * Math.sin(time * 0.9);
    for (const side of [-1, 1]) {
      const house = at(side * split, 0, 0), more = side < 0 ? { glow: 0.5 } : { glow: 0.9, alpha: 0.6 }, wall = side < 0 ? [0.97, 0.95, 0.9] : shade(c, 1.2);
      box(chain(house, translate(0, -0.18, 0)), [0.42, 0.36, 0.4], wall, more);
      box(chain(house, translate(0, 0.04, 0)), [0.52, 0.11, 0.5], c, more); box(chain(house, translate(0, 0.14, 0)), [0.36, 0.11, 0.5], shade(c, 1.1), more); box(chain(house, translate(0, 0.24, 0)), [0.18, 0.1, 0.5], c, more);
      box(chain(house, translate(-side * 0.02, -0.23, -0.205)), [0.12, 0.24, 0.01], [0.55, 0.36, 0.2], more);
    }
    box(at(0, 0, 0), [0.02, 0.95, 0.7], WHITE, { glow: 1, alpha: 0.35, add: true });
    halo(c, 0.9);
  }
  return parts;
}

// ---------- kleine Gegenstände ----------
function bread(prop) {
  const s = prop.size ?? 1, { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  const crust = [0.78, 0.5, 0.22], pale = [0.95, 0.78, 0.5];
  for (const [y, x, z] of [[0.09, 1.36, 0.56], [0.21, 1.46, 0.62], [0.32, 1.3, 0.52], [0.4, 1.02, 0.36]]) box(at(0, y, 0), [x, 0.13, z], shade(crust, 0.85 + y * 0.6));
  for (const x of [-0.42, -0.14, 0.14, 0.42]) box(at(x, 0.45, 0, rotY(0.5)), [0.07, 0.05, 0.4], pale);
  return parts;
}
function bell(prop, time) {
  const s = prop.size ?? 1, ringing = prop.mode === 'laeuten', a = ringing ? 0.42 * Math.sin((prop.age ?? 0) * 4.2) * Math.min(1, (prop.age ?? 0) * 2) : 0;
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  const brass = colorOf(prop, [0.83, 0.62, 0.26]);
  box(at(0, 1.18, 0), [0.9, 0.12, 0.14], WOOD);
  const hang = at(0, 1.14, 0, rotX(a));
  const part = (y, w, h, c, more) => box(chain(hang, translate(0, y, 0)), [w, h, w], c, more);
  part(-0.05, 0.12, 0.12, shade(brass, 0.6));
  for (const [y, w] of [[-0.18, 0.34], [-0.33, 0.48], [-0.52, 0.58], [-0.7, 0.7], [-0.82, 0.84]]) { part(y, w, 0.2, brass); box(chain(hang, translate(0, y, 0), rotY(Math.PI / 4)), [w * 0.86, 0.19, w * 0.86], shade(brass, 1.12)); }
  part(-0.62, 0.78, 0.04, shade(brass, 0.7));
  box(chain(at(0, 1.14, 0, rotX(-a * 0.5)), translate(0, -0.95, 0)), [0.14, 0.16, 0.14], shade(brass, 0.45));
  void time;
  return parts;
}
function board(prop) {
  const s = prop.size ?? 1, { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  for (const sx of [-1, 1]) box(at(sx * 0.62, 0.65, 0), [0.1, 1.3, 0.1], shade(WOOD, 0.8));
  box(at(0, 1.05, 0), [1.5, 0.9, 0.09], WOOD);
  box(at(0, 1.05, -0.05), [1.34, 0.74, 0.03], prop.mode === 'stein' ? [0.62, 0.64, 0.62] : [0.9, 0.82, 0.62]);
  // Schriftzeilen aus festen Längen: lesbar als Schrift, nicht als Text
  for (let i = 0; i < 4; i += 1) box(at(-0.08 + 0.1 * spread(i, 3), 1.29 - i * 0.16, -0.07), [0.7 + 0.4 * spread(i, 1), 0.045, 0.012], [0.32, 0.24, 0.16]);
  return parts;
}
function chart(prop) {
  const s = prop.size ?? 1, open = prop.mode === 'gerollt' ? 0.14 : smooth((prop.age ?? 9) / 0.7);
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  const paper = [0.93, 0.85, 0.65], w = 1.1 * Math.max(0.14, open);
  box(at(0, 0, 0), [w, 0.74, 0.02], paper);
  for (const sx of [-1, 1]) box(at((sx * w) / 2, 0, 0), [0.07, 0.8, 0.07], shade(paper, 0.8));
  if (open > 0.5) {
    for (const [x, y, sx, sy, c] of [[-0.24, 0.1, 0.3, 0.2, [0.5, 0.66, 0.4]], [0.16, 0.14, 0.24, 0.26, [0.6, 0.62, 0.64]], [0.02, -0.14, 0.34, 0.14, [0.42, 0.62, 0.78]], [-0.28, -0.18, 0.18, 0.12, [0.72, 0.56, 0.4]]]) box(at(x * open, y, -0.014), [sx * open, sy, 0.01], c);
    for (let i = 0; i < 7; i += 1) box(at((-0.34 + i * 0.11) * open, -0.24 + 0.055 * i + 0.03 * Math.sin(i * 2), -0.022), [0.045, 0.018, 0.01], [0.75, 0.25, 0.2]);
  }
  return parts;
}

// ---------- Statisten ----------
function birds(prop, time) {
  const n = clamp(Math.round(prop.count ?? 1), 1, 60), r = prop.radius ?? (n > 1 ? 2.5 : 0), s = (prop.size ?? 1), parts = [], sitting = prop.mode === 'sitzen';
  const c = colorOf(prop, [0.32, 0.36, 0.46]);
  const moving = Math.hypot(...(prop.vel ?? [0, 0, 0])) > 0.05, head = moving ? Math.atan2(-prop.vel[0], -prop.vel[2]) : prop.yaw ?? 0;
  for (let i = 0; i < n; i += 1) {
    const a = spread(i, 1) * TAU, d = r * Math.sqrt(spread(i, 2)), w = time * (0.5 + 0.25 * spread(i, 4));
    // ohne eigenen Weg kreist der Schwarm, mit Weg hält er seine Form
    const turnA = moving || sitting ? a : a + w * 1.1;
    const x = Math.cos(turnA) * d, z = Math.sin(turnA) * d, y = sitting ? 0 : (spread(i, 3) - 0.5) * r * 0.7 + 0.15 * Math.sin(time * 2 + i);
    const yaw = moving ? head + 0.1 * Math.sin(time + i) : sitting ? a : -turnA + Math.PI;
    const flap = sitting ? 1.2 : 0.75 * Math.sin(time * 11 + i * 1.7);
    const root = chain(translate(prop.pos[0] + x, prop.pos[1] + y, prop.pos[2] + z), rotY(yaw), scale(s, s, s));
    const box = (m, size, color) => parts.push({ m: chain(root, m, scale(...size)), color, glow: 0 });
    box(translate(0, 0.08, 0), [0.13, 0.12, 0.3], c);
    box(translate(0, 0.15, -0.18), [0.11, 0.11, 0.11], shade(c, 1.15));
    box(translate(0, 0.14, -0.26), [0.04, 0.035, 0.08], [0.95, 0.7, 0.25]);
    for (const sx of [-1, 1]) box(chain(translate(sx * 0.06, 0.11, 0), rotZ(sx * flap), translate(sx * 0.16, 0, 0.02)), [0.32, 0.025, 0.17], shade(c, sitting ? 0.9 : 0.8));
    box(translate(0, 0.08, 0.2), [0.1, 0.02, 0.14], shade(c, 0.75));
  }
  return parts;
}
function fishes(prop, time) {
  const n = clamp(Math.round(prop.count ?? 1), 1, 60), r = prop.radius ?? (n > 1 ? 2 : 0), s = prop.size ?? 1, parts = [], jump = prop.mode === 'springen';
  const c = colorOf(prop, [0.95, 0.58, 0.3]);
  for (let i = 0; i < n; i += 1) {
    const a = spread(i, 1) * TAU + time * (0.35 + 0.3 * spread(i, 5)), d = r * (0.35 + 0.65 * spread(i, 2));
    let x = Math.cos(a) * d, y = -0.25 - 0.8 * spread(i, 3), z = Math.sin(a) * d, tilt = 0;
    const yaw = -a + Math.PI;
    if (jump) {
      const k = frac(((prop.age ?? time) + i * 0.7) / 2.6) * 2.6, up = k < 1 ? k : -1;
      if (up >= 0) { y = 1.5 * 4 * up * (1 - up) * 0.8 - 0.2; tilt = 1.1 * (1 - 2 * up); x += (up - 0.5) * 1.2 * -Math.sin(yaw); z += (up - 0.5) * 1.2 * -Math.cos(yaw); }
    }
    const tail = 0.5 * Math.sin(time * 9 + i);
    const root = chain(translate(prop.pos[0] + x, prop.pos[1] + y, prop.pos[2] + z), rotY(yaw), rotX(tilt), scale(s, s, s)), col = i % 3 ? c : shade(c, 1.2);
    parts.push({ m: chain(root, scale(0.12, 0.2, 0.4)), color: col, glow: 0.12 });
    parts.push({ m: chain(root, translate(0, 0, -0.22), scale(0.1, 0.14, 0.12)), color: shade(col, 1.1), glow: 0.12 });
    parts.push({ m: chain(root, translate(0, 0, 0.2), rotY(tail), translate(0, 0, 0.09), scale(0.03, 0.24, 0.16)), color: shade(col, 0.8), glow: 0.1 });
  }
  return parts;
}

/**
 * Verirrte Schatten, dieselbe Gestalt wie nachts im Tal (actors.js · schatten). Unterwegs blicken sie voraus, sonst ungefähr zur Kamera.
 * mode 'leuchten': Einer nach dem anderen findet zu seinem Licht zurück und steigt als Leuchtpunkt auf.
 */
function shades(prop, time, eye) {
  const n = clamp(Math.round(prop.count ?? 1), 1, 24), r = prop.radius ?? (n > 1 ? 1.6 : 0), s = prop.size ?? 1, parts = [], bright = prop.mode === 'leuchten', dark = [0.12, 0.09, 0.2];
  const moving = Math.hypot(...(prop.vel ?? [0, 0, 0])) > 0.05;
  for (let i = 0; i < n; i += 1) {
    const a = (i + 0.5 * spread(i, 1)) * (TAU / n), d = n > 1 ? r * (0.6 + 0.4 * spread(i, 2)) : 0, t = time + i * 1.7;
    const k = bright ? smooth(((prop.age ?? 0) - i * 0.35) / 1.8) : 0, solid = 1 - k, up = k * (0.9 + 0.8 * spread(i, 5));
    const x = prop.pos[0] + Math.cos(a) * d + 0.1 * Math.sin(t * 0.7), z = prop.pos[2] + Math.sin(a) * d + 0.1 * Math.cos(t * 0.6), y = prop.pos[1] + 0.12 + 0.1 * Math.sin(t * 1.8) + up;
    const yaw = moving ? Math.atan2(-prop.vel[0], -prop.vel[2]) : (eye ? Math.atan2(-(eye[0] - x), -(eye[2] - z)) : prop.yaw ?? 0) + 0.7 * (spread(i, 4) - 0.5);
    const root = chain(translate(x, y, z), rotY(yaw), scale(s, s, s));
    const box = (px, py, pz, size, color, more) => parts.push({ m: chain(root, translate(px, py, pz), scale(...size)), color, glow: 0.2, ...more });
    if (solid > 0.02) {
      box(0, 0.45, 0, [0.62, 0.6, 0.5], dark, { alpha: 0.82 * solid });
      box(0, 0.82, 0, [0.46, 0.28, 0.4], dark, { alpha: 0.88 * solid });
      box(0, 0.1 + 0.04 * Math.sin(t * 2.4), 0.05, [0.32, 0.22, 0.28], dark, { alpha: 0.42 * solid });
      for (const sx of [-1, 1]) {
        box(sx * 0.33, 0.36 + 0.04 * Math.sin(t * 2 + sx), 0.02, [0.2, 0.3, 0.28], dark, { alpha: 0.5 * solid });
        box(sx * 0.12, 0.66, -0.262, [0.11, t % 4.3 < 0.14 ? 0.03 : 0.13, 0.02], [0.74, 0.6, 0.98], { glow: 0.95, alpha: 0.95 * solid });
      }
    }
    const core = mix([0.78, 0.66, 1], CORE, k), pulse = 0.85 + 0.15 * Math.sin(t * 3);
    box(0, 0.52, 0, [0.2, 0.2, 0.2], core, { glow: 1, alpha: 0.5 + 0.45 * k, add: true });
    if (k > 0) for (const [w, al] of [[0.36, 0.3], [0.6, 0.12], [0.9, 0.06]]) parts.push({ m: chain(root, translate(0, 0.52, 0), rotY(t * 0.5 + w * 7), rotX(0.62), rotZ(0.78 + w), scale(w, w, w)), color: HALO, glow: 1, alpha: al * k * pulse, add: true });
  }
  return parts;
}

/** Lichtstrom: läuft in prop.k (0…1) den Weg prop.path entlang und lässt eine leuchtende Spur zurück. */
function stream(prop, time) {
  const path = prop.path ?? [prop.pos], k = clamp(prop.k ?? 1, 0, 1), parts = [], w = (prop.size ?? 1) * 0.16, c = colorOf(prop, GOLD);
  const total = path.length - 1, reach = k * total;
  for (let i = 0; i < Math.ceil(reach) && i < total; i += 1) {
    const a = path[i], b = path[i + 1], f = Math.min(1, reach - i), e = mix(a, b, f), d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], l = Math.hypot(...d);
    if (l < 0.01) continue;
    const yaw = Math.atan2(-d[0], -d[2]), pitch = Math.asin(clamp(d[1] / l, -1, 1)), mid = mix(a, e, 0.5), glow = 0.75 + 0.25 * Math.sin(time * 5 - i * 0.9);
    const m = chain(translate(...mid), rotY(yaw), rotX(pitch));
    parts.push({ m: chain(m, scale(w * 0.5, w * 0.5, l + w * 0.4)), color: WHITE, glow: 1, alpha: 0.9 * glow, add: true });
    parts.push({ m: chain(m, scale(w * 1.6, w * 1.6, l + w * 0.6)), color: c, glow: 1, alpha: 0.4 * glow, add: true });
    parts.push({ m: chain(m, scale(w * 4.2, w * 4.2, l)), color: c, glow: 1, alpha: 0.1 * glow, add: true });
  }
  if (k > 0 && k < 1) {
    const i = Math.min(total - 1, Math.floor(reach)), p = total > 0 ? mix(path[i], path[i + 1], reach - i) : path[0];
    for (const [z, al] of [[w * 3, 0.95], [w * 6.5, 0.3], [w * 12, 0.1]]) parts.push({ m: chain(translate(...p), rotY(time * 2), rotX(0.6), scale(z, z, z)), color: z < w * 4 ? WHITE : c, glow: 1, alpha: al, add: true });
  }
  return parts;
}

// ---------- Teilchen ----------
// Jede Art: n Teile, Umkreis r, Lebensdauer L und Ort je Teil aus Alter und Streuung. Dauer prop.life: danach entstehen keine neuen.
function particles(prop, time) {
  const kind = prop.mode, age = prop.age ?? 0, life = prop.life ?? 1e6, parts = [], size = prop.size ?? 1;
  const P = { funken: [28, 1.2, 2.2], staub: [18, 1.4, 1.8], splitter: [22, 0.3, 1.5], wolken: [14, 7, 14], blueten: [30, 4, 5], blasen: [20, 1, 2.6], blaetter: [24, 4, 4.5] }[kind];
  if (!P) return parts;
  const n = clamp(Math.round(prop.count ?? P[0]), 1, 200), r = prop.radius ?? P[1], L = P[2];
  const once = kind === 'splitter' || (kind === 'staub' && life < 1.2);
  for (let i = 0; i < n; i += 1) {
    const s = (k) => spread(i, k), born = once ? 0 : s(0) * L;
    let t = once ? age : age - born;                                       // Alter dieses Teils
    if (kind === 'wolken') t = age + born;                                 // Wolken sind von Anfang an da
    if (t < 0) continue;
    const round = once ? 0 : Math.floor(t / L);
    if (once ? t > L : kind !== 'wolken' && born + round * L > life) continue;
    const u = once ? t / L : frac(t / L), q = i + round * 57, h = (k) => spread(q, k);
    const a = h(1) * TAU, d = r * Math.sqrt(h(2)), x = Math.cos(a) * d, z = Math.sin(a) * d, soft = Math.sin(Math.PI * Math.min(1, u * 1.02));
    const put = (px, py, pz, sz, color, more = {}, ...turns) => parts.push({ m: chain(translate(prop.pos[0] + px, prop.pos[1] + py, prop.pos[2] + pz), ...turns, scale(...(Array.isArray(sz) ? sz : [sz, sz, sz]))), color, glow: 0, ...more });
    if (kind === 'funken') {
      const c = colorOf(prop, GOLD), z0 = 0.05 * size * (0.6 + h(4)) * soft + 0.004;
      const px = x + 0.18 * Math.sin(time * 1.6 + i), py = u * (1.1 + h(3)) + 0.1, pz = z + 0.18 * Math.cos(time * 1.3 + i);
      put(px, py, pz, z0, WHITE, { glow: 1, alpha: 0.95 * soft, add: true }, rotY(i + time), rotX(0.6));
      put(px, py, pz, z0 * 3.4, c, { glow: 1, alpha: 0.24 * soft, add: true }, rotY(i));
    } else if (kind === 'staub') {
      const c = colorOf(prop, [0.72, 0.62, 0.48]), g = (0.18 + 0.42 * u) * size, out = r * (0.35 + 0.9 * smooth(u * 1.4));
      put(Math.cos(a) * out, 0.12 + 0.55 * u * h(3), Math.sin(a) * out, g, c, { alpha: 0.42 * (1 - u) * Math.min(1, u * 8 + 0.3) }, rotY(i + u), rotX(i));
    } else if (kind === 'splitter') {
      const c = colorOf(prop, [0.62, 0.64, 0.68]), v = 2.4 + 3 * h(2), up = 2.2 + 3.4 * h(3), sec = t, y = Math.max(-0.05, 0.4 + up * sec - 6.5 * sec * sec), g = 0.16 * size * (0.4 + h(4)) * (1 - 0.5 * u);
      put(Math.cos(a) * v * sec * 0.8, y, Math.sin(a) * v * sec * 0.8, g, shade(c, 0.75 + 0.45 * h(5)), { glow: prop.glow ?? 0 }, rotY(sec * 7 * h(6)), rotX(sec * 9 * h(7)));
    } else if (kind === 'wolken') {
      const c = colorOf(prop, [0.98, 0.98, 1]), drift = (u - 0.5) * r * 0.8, w = size * (1.5 + 2.4 * h(4));
      for (const [ox, oy, k] of [[0, 0, 1], [w * 0.5, -0.12 * w, 0.62], [-w * 0.52, -0.1 * w, 0.7], [0.1 * w, 0.22 * w, 0.55]]) put(x + drift + ox, (h(3) - 0.5) * r * 0.35 + oy, z + ox * 0.2, [w * k, w * 0.4 * k, w * 0.66 * k], c, { alpha: 0.72 * Math.min(1, soft * 2.2), glow: 0.25 });
    } else if (kind === 'blueten' || kind === 'blaetter') {
      const pal = kind === 'blueten' ? [[1, 0.78, 0.86], [1, 0.9, 0.93], [0.98, 0.66, 0.78]] : [[0.86, 0.52, 0.2], [0.8, 0.36, 0.18], [0.9, 0.72, 0.3]];
      const c = prop.color ? colorOf(prop, pal[0]) : pal[i % 3], fall = r * 1.1 + 1.5;
      put(x + 0.5 * Math.sin(time * 1.1 + i) + u * 0.8, fall * (1 - u), z + 0.4 * Math.cos(time * 0.9 + i), [0.13 * size, 0.018, 0.1 * size], c, { glow: 0.15, alpha: Math.min(1, soft * 3) }, rotY(time * 1.4 + i), rotX(Math.sin(time * 2 + i) * 0.9));
    } else if (kind === 'blasen') {
      const g = 0.09 * size * (0.4 + h(4));
      put(x + 0.08 * Math.sin(time * 4 + i), u * (1.6 + h(3)), z + 0.08 * Math.cos(time * 3.4 + i), g, colorOf(prop, [0.75, 0.92, 1]), { alpha: 0.5 * soft, glow: 0.5 });
    }
  }
  return parts;
}

const TOOLS = { kit, chain, translate, scale, rotX, rotY, rotZ, shade, mix, smooth, clamp, spread, colorOf };
export function sceneParts(prop, { time = 0, eye = null } = {}) {
  if (!prop || !Array.isArray(prop.pos) || !prop.pos.every(Number.isFinite)) return [];
  switch (prop.kind) {
    case 'ballon': return balloon(prop, time);
    case 'kleinerballon': return toyBalloon(prop, time);
    case 'glimmstein': return stone(prop, time);
    case 'glimmhaelfte': return stone(prop, time, prop.mode === 'rechts' ? 1 : -1);
    case 'gabe': return gift(prop, time);
    case 'brot': return bread(prop);
    case 'glocke': return bell(prop, time);
    case 'tafel': return board(prop);
    case 'karte': return chart(prop);
    case 'vogel': return birds(prop, time);
    case 'fisch': return fishes(prop, time);
    case 'lichtstrom': return stream(prop, time);
    case 'schatten': return shades(prop, time, eye);
    case 'teilchen': return particles(prop, time);
    default: return FEST_PROPS.includes(prop.kind) ? festParts(prop, time, TOOLS) : [];
  }
}
