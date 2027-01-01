// scene.js — Glimmertal: Gegenstände, Statisten und Teilchen für Szenen, ganz aus Quadern. Vertrag: technik.md 17.6.
//
// Rein: importiert nur die Matrixhelfer und den Festschmuck (fest.js: laterne, korb, girlande, blumen, festtafel, festbaum). Alles hängt nur von prop.age (Sekunden seit dem Auftreten) und den Feldern ab, kein Zufall:
// Streuung kommt aus einer festen Streufunktion je Teil.
//
// SCENE_PROPS = [Name…]      ballon, kleinerballon, glimmstein, glimmhaelfte, brot, glocke, tafel, karte, vogel, fisch, lichtstrom, gabe,
//                            drachen, angel, wagen, schrift, schale, blume, biene, schatten, portraet
// GIFTS = [Name…]            Arten einer Gabe (mode), wie die Freischaltungen: formstab, wasserform, steinruf, lichtsaat, freiform
// PARTICLES = [Name…]        funken, staub, splitter, wolken, blueten, blasen, blaetter, nebel
// sceneProp(kind) → boolean  gehört diese Art hierher ('teilchen' eingeschlossen)
// sceneParts(prop, { time, eye }) → [{ m, color, glow, alpha?, add? }…]
//   prop = { kind, pos, age, yaw (Bogenmaß), vel, size = 1, mode, count, radius, color, glow, life, path?, k?, tie? }
//   tie = [x, y, z]            Schnur vom Gegenstand zu dieser Stelle, bei der Angel von der Rutenspitze zum Schwimmer

import { mul } from '../camera.js';
import { FEST_PROPS, festParts } from './fest.js';

export const SCENE_PROPS = Object.freeze(['ballon', 'kleinerballon', 'glimmstein', 'glimmhaelfte', 'brot', 'glocke', 'tafel', 'karte', 'vogel', 'fisch', 'lichtstrom', 'gabe',
  'drachen', 'angel', 'wagen', 'schrift', 'schale', 'blume', 'biene', 'schatten', 'portraet', ...FEST_PROPS]);
export const GIFTS = Object.freeze(['formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform']);
export const PARTICLES = Object.freeze(['funken', 'staub', 'splitter', 'wolken', 'blueten', 'blasen', 'blaetter', 'nebel']);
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
  // 'wand': ohne Pfosten, hängt an einer Wand und dabei ein wenig schief · 'gerade': ebenso, nachgemessen
  const hung = prop.mode === 'wand' || prop.mode === 'gerade', tilt = prop.mode === 'wand' ? rotZ(-0.075) : ident();
  if (!hung) for (const sx of [-1, 1]) box(at(sx * 0.62, 0.65, 0), [0.1, 1.3, 0.1], shade(WOOD, 0.8));
  box(at(0, 1.05, 0, tilt), [1.5, 0.9, 0.09], WOOD);
  box(at(0, 1.05, -0.05, tilt), [1.34, 0.74, 0.03], prop.mode === 'stein' ? [0.62, 0.64, 0.62] : [0.9, 0.82, 0.62]);
  if (hung) {
    // eine Überschrift, zwei Zeilen und ganz unten zwei winzige Namen
    for (const [y, w, h] of [[0.23, 0.86, 0.09], [0.06, 1.06, 0.04], [-0.05, 0.94, 0.04]]) box(at(0, 1.05, -0.07, tilt, translate(0, y, 0)), [w, h, 0.012], [0.32, 0.24, 0.16]);
    for (const x of [0.44, 0.56]) box(at(0, 1.05, -0.07, tilt, translate(-x, -0.3, 0)), [0.085, 0.02, 0.012], [0.32, 0.24, 0.16]);
    return parts;
  }
  // Schriftzeilen aus festen Längen: lesbar als Schrift, nicht als Text
  for (let i = 0; i < 4; i += 1) box(at(-0.08 + 0.1 * spread(i, 3), 1.29 - i * 0.16, -0.07), [0.7 + 0.4 * spread(i, 1), 0.045, 0.012], [0.32, 0.24, 0.16]);
  return parts;
}
/** Ein Bild von euch (G25): zwei Köpfe unter einer Sonne im Goldrahmen. figures = [{ skin, hair, top }…] in den Farben beider Figuren. */
function portraits(prop) {
  const s = prop.size ?? 1, { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  const [a, b] = [0, 1].map((i) => prop.figures?.[i] ?? { skin: [0.9, 0.7, 0.55], hair: [0.4, 0.26, 0.16], top: i ? [0.29, 0.68, 0.66] : [0.93, 0.47, 0.38] });
  box(at(0, 0.5, 0), [1, 1, 0.05], [0.83, 0.62, 0.26]);
  box(at(0, 0.5, -0.02), [0.84, 0.84, 0.03], [0.56, 0.74, 0.86]);
  box(at(0, 0.2, -0.03), [0.84, 0.24, 0.03], [0.44, 0.62, 0.36]);
  box(at(0, 0.8, -0.03), [0.13, 0.13, 0.03], [1, 0.86, 0.46], { glow: 0.35 });
  for (const [x, c] of [[0.19, a], [-0.19, b]]) {
    box(at(x, 0.2, -0.045), [0.34, 0.24, 0.03], c.top);
    box(at(x, 0.45, -0.045), [0.25, 0.26, 0.03], c.skin);
    box(at(x, 0.57, -0.055), [0.29, 0.09, 0.03], c.hair);
    for (const dx of [-0.13, 0.13]) box(at(x + dx, 0.5, -0.055), [0.04, 0.12, 0.03], c.hair);
    for (const dx of [-0.055, 0.055]) box(at(x + dx, 0.45, -0.062), [0.035, 0.045, 0.012], [0.16, 0.13, 0.12]);
    box(at(x, 0.37, -0.062), [0.08, 0.022, 0.012], [0.6, 0.28, 0.24]);
  }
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
    if (prop.mode === 'oben') {
      // ein zweites Blatt entrollt sich nach oben: drei Inseln über Wolken und ein winziger Ballon
      const up = smooth(((prop.age ?? 9) - 0.3) / 1.6), h = 0.62 * up, y0 = 0.37;
      box(at(0, y0 + h / 2, -0.004), [w * 0.98, h, 0.02], shade(paper, 1.04));
      box(at(0, y0 + h, 0), [w * 1.03, 0.07, 0.07], shade(paper, 0.8));
      for (const [x, y, sx, sy, c] of [[-0.3, 0.12, 0.26, 0.05, WHITE], [0.24, 0.1, 0.34, 0.05, WHITE], [-0.26, 0.26, 0.2, 0.08, [0.62, 0.52, 0.8]], [0.02, 0.38, 0.2, 0.08, [0.62, 0.52, 0.8]], [0.32, 0.47, 0.18, 0.09, [0.9, 0.72, 0.34]]]) if (y < h - 0.04) box(at(x, y0 + y, -0.018), [sx, sy, 0.01], c);
      if (up >= 1) { box(at(-0.1, y0 + 0.23, -0.024), [0.07, 0.075, 0.012], RED); box(at(-0.1, y0 + 0.175, -0.024), [0.035, 0.025, 0.012], WICKER); }
    }
    for (let i = 0; i < 7; i += 1) box(at((-0.34 + i * 0.11) * open, -0.24 + 0.055 * i + 0.03 * Math.sin(i * 2), -0.022), [0.045, 0.018, 0.01], [0.75, 0.25, 0.2]);
  }
  return parts;
}

/** Schnur von a nach b, sag: Durchhang in Blöcken. */
function cord(parts, a, b, { sag = 0, width = 0.022, color = [0.94, 0.91, 0.82] } = {}) {
  const n = sag > 0.02 ? 10 : 4, at = (k) => { const p = mix(a, b, k); p[1] -= sag * 4 * k * (1 - k); return p; };
  for (let i = 0; i < n; i += 1) {
    const p = at(i / n), q = at((i + 1) / n), d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d);
    if (l > 0.001) parts.push({ m: chain(translate(...mix(p, q, 0.5)), rotY(Math.atan2(-d[0], -d[2])), rotX(Math.asin(clamp(d[1] / l, -1, 1))), scale(width, width, l * 1.02)), color, glow: 0.25 });
  }
}
/** Drachen aus vier Stoffflicken mit Schweif, bunt wie der Ballon. mode 'liegen': steckt flach im Gras. */
function kite(prop, time) {
  const s = prop.size ?? 1, down = prop.mode === 'liegen', main = colorOf(prop, RED), sway = down ? 0 : 0.16 * Math.sin(time * 1.9) + 0.07 * Math.sin(time * 4.3);
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY((prop.yaw ?? 0) + sway * 0.5), rotX(down ? -1.42 : 0.5 + 0.08 * Math.sin(time * 2.7)), rotZ(sway), scale(s, s, s)));
  const quarter = Math.PI / 4;
  for (const [x, y, c] of [[0, 0.33, main], [-0.33, 0, CREAM], [0.33, 0, CREAM], [0, -0.33, main]]) box(at(x, y, 0, rotZ(quarter)), [0.455, 0.455, 0.03], c);
  box(at(0, 0, 0.03), [0.035, 1.34, 0.03], WOOD); box(at(0, 0, 0.035), [1.34, 0.035, 0.03], WOOD);
  box(at(0, 0, -0.022, rotZ(quarter)), [0.2, 0.2, 0.02], GOLD);
  let [x, y] = [0, -0.66];
  for (let i = 0; i < 7; i += 1) {                                            // Schweif mit Schleifen
    const bend = down ? 0.5 * Math.sin(i * 1.7) : 0.42 * Math.sin(time * 5.2 - i * 0.85) * (0.4 + i * 0.12), nx = x + 0.24 * Math.sin(bend), ny = y - 0.24 * Math.cos(bend);
    box(at((x + nx) / 2, (y + ny) / 2, 0, rotZ(bend)), [0.025, 0.25, 0.02], ROPE);
    for (const side of [-1, 1]) box(at(nx, ny, 0, rotZ(bend + side * 0.5), translate(side * 0.08, 0, 0)), [0.13, 0.07, 0.02], i % 2 ? main : GOLD);
    [x, y] = [nx, ny];
  }
  if (prop.tie) cord(parts, prop.pos, prop.tie, { sag: down ? 0.1 : 0.05 * Math.hypot(...prop.pos.map((v, i) => v - prop.tie[i])) });
  return parts;
}
/** Angel: Griff bei pos, die Rute zeigt nach yaw. mode 'zucken' zieht die Schnur count-mal (Vorgabe einmal) nach unten. */
function rod(prop, time) {
  const s = prop.size ?? 1, age = prop.age ?? 0, times = prop.mode === 'zucken' ? clamp(Math.round(prop.count ?? 1), 1, 6) : 0;
  let pull = 0;
  for (let i = 0; i < times; i += 1) { const k = (age - i * 0.75) / 0.42; if (k > 0 && k < 1) pull = Math.sin(Math.PI * k); }
  const root = chain(translate(...prop.pos), rotY(prop.yaw ?? 0), rotX(0.62), scale(s, s, s)), { parts, box } = kit(prop, root);
  let m = root;
  for (const [l, w, c] of [[0.5, 0.07, shade(WOOD, 0.7)], [0.8, 0.05, WOOD], [0.8, 0.036, shade(WOOD, 1.2)], [0.7, 0.024, shade(WOOD, 1.4)]]) {
    box(chain(m, translate(0, 0, -l / 2)), [w, w, l], c);
    m = chain(m, translate(0, 0, -l), rotX(-0.09 - 0.2 * pull));                // die Spitze biegt sich
  }
  const tip = [m[12], m[13], m[14]], rest = prop.tie ?? [tip[0], tip[1] - 2, tip[2]], float = [rest[0], rest[1] + 0.02 * Math.sin(time * 1.4) - 0.16 * pull, rest[2]];
  cord(parts, tip, float, { width: 0.014, sag: 0.12 * (1 - pull) });
  parts.push({ m: chain(translate(...float), scale(0.1, 0.12, 0.1)), color: RED, glow: 0.2 }, { m: chain(translate(float[0], float[1] + 0.09, float[2]), scale(0.07, 0.07, 0.07)), color: WHITE, glow: 0.3 });
  for (let i = 0; i < times; i += 1) {                                          // Ringe auf dem Wasser
    const k = (age - i * 0.75 - 0.15) / 1.6;
    if (k > 0 && k < 1) for (let j = 0; j < 12; j += 1) { const a = (j / 12) * TAU, r = 0.15 + 0.9 * k; parts.push({ m: chain(translate(rest[0] + Math.cos(a) * r, rest[1] - 0.05, rest[2] + Math.sin(a) * r), rotY(-a), scale(0.03, 0.012, 0.52 * r)), color: [0.8, 0.94, 1], glow: 0.6, alpha: 0.6 * (1 - k) }); }
  }
  return parts;
}
/** Planwagen eines Händlers, Deichsel nach vorn (−z). glow über 0 hängt eine Laterne an den Bug. Die Räder drehen sich mit dem Weg. */
function cart(prop, time) {
  const s = prop.size ?? 1, yaw = prop.yaw ?? 0, moving = Math.hypot(...(prop.vel ?? [0, 0, 0])) > 0.05, way = prop.pos[0] * -Math.sin(yaw) + prop.pos[2] * -Math.cos(yaw);
  const jolt = 0.018 * Math.sin(way * 5.1), { parts, at, box } = kit(prop, chain(translate(prop.pos[0], prop.pos[1] + Math.abs(jolt), prop.pos[2]), rotY(yaw), rotZ(jolt), scale(s, s, s)));
  const cloth = colorOf(prop, [0.36, 0.52, 0.44]);
  box(at(0, 0.62, 0), [1.24, 0.12, 2.1], shade(WOOD, 0.8));
  for (const sx of [-1, 1]) { box(at(sx * 0.62, 0.86, 0), [0.08, 0.4, 2.1], WOOD); box(at(sx * 0.645, 0.9, 0), [0.05, 0.08, 2.14], shade(WOOD, 0.65)); }
  for (const sz of [-1, 1]) box(at(0, 0.86, sz * 1.02), [1.24, 0.4, 0.08], shade(WOOD, 0.9));
  // Plane in Streifen über drei Bögen
  for (let i = 0; i < 6; i += 1) {
    const c = i % 2 ? CREAM : cloth, z = -0.86 + i * 0.344;
    for (const [x, y, r, w] of [[-0.62, 1.32, 0.12, 0.6], [-0.42, 1.78, 0.85, 0.5], [0, 1.95, Math.PI / 2, 0.62], [0.42, 1.78, -0.85, 0.5], [0.62, 1.32, -0.12, 0.6]]) box(at(x, y, z, rotZ(-r)), [0.05, w, 0.35], c);
  }
  // Ladung: zwei Kisten und ein Honigglas hinten, Töpfe schaukeln an der Seite
  box(at(-0.25, 1, 0.55), [0.55, 0.5, 0.6], shade(WICKER, 0.9)); box(at(0.3, 0.95, 0.1), [0.45, 0.4, 0.5], shade(WICKER, 0.75)); box(at(0.26, 1, 0.78), [0.2, 0.26, 0.2], [0.95, 0.66, 0.2], { glow: 0.15 });
  for (let i = 0; i < 3; i += 1) box(at(0.7, 0.72, -0.5 + i * 0.5, rotX((moving ? 0.3 : 0.05) * Math.sin(time * 6 + i * 2)), translate(0, -0.14, 0)), [0.13, 0.17, 0.17], [[0.72, 0.42, 0.26], [0.5, 0.52, 0.56], [0.72, 0.42, 0.26]][i]);
  // Räder mit Speichen
  for (const [z, r] of [[-0.6, 0.4], [0.62, 0.46]]) for (const sx of [-1, 1]) {
    const hub = at(sx * 0.78, r / 1, z, rotX(-way / (r * s)));
    for (let k = 0; k < 4; k += 1) box(chain(hub, rotX((k * Math.PI) / 4)), [0.07, r * 1.9, 0.07], shade(WOOD, 0.75));
    for (let k = 0; k < 8; k += 1) box(chain(hub, rotX((k * Math.PI) / 4), translate(0, r * 0.93, 0)), [0.1, 0.09, r * 0.8], shade(WOOD, 0.55));
    box(hub, [0.16, 0.15, 0.15], [0.45, 0.46, 0.5]);
  }
  for (const sx of [-1, 1]) box(at(sx * 0.36, 0.74, -1.62, rotX(0.12)), [0.07, 0.07, 1.35], WOOD);
  box(at(0, 0.82, -2.24), [0.8, 0.07, 0.07], shade(WOOD, 0.8));
  box(at(0.5, 1.75, -1.1), [0.06, 0.9, 0.06], shade(WOOD, 0.7)); box(at(0.5, 2.18, -1.28), [0.06, 0.06, 0.42], shade(WOOD, 0.7));
  if ((prop.glow ?? 0) > 0) {
    const hang = at(0.5, 2.16, -1.44, rotX((moving ? 0.22 : 0.05) * Math.sin(time * 3.4)), rotZ(0.06 * Math.sin(time * 2.3)));
    box(chain(hang, translate(0, -0.08, 0)), [0.02, 0.16, 0.02], ROPE);
    box(chain(hang, translate(0, -0.32, 0)), [0.24, 0.28, 0.24], [1, 0.84, 0.45], { glow: 1 });
    for (const y of [-0.16, -0.48]) box(chain(hang, translate(0, y, 0)), [0.3, 0.05, 0.3], [0.3, 0.26, 0.22]);
    for (const [w, a] of [[0.6, 0.16], [1.1, 0.07]]) box(chain(hang, translate(0, -0.32, 0), rotY(0.6)), [w, w, w], HALO, { glow: 1, alpha: a * Math.min(1.5, prop.glow), add: true });
  }
  return parts;
}
/** Schriftzeile der Former: count Zeichen, eines nach dem anderen. mode 'hell' leuchtet, 'dunkel' steht als Schatten in einem hellen Band. */
function script(prop, time) {
  const s = prop.size ?? 1, n = clamp(Math.round(prop.count ?? 12), 1, 60), dark = prop.mode === 'dunkel', g = prop.glow ?? 1, c = colorOf(prop, GOLD), age = prop.age ?? 9;
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s))), pitch = 0.62, left = ((n - 1) * pitch) / 2;
  for (let i = 0; i < n; i += 1) {
    const k = smooth((age - i * 0.13) / 0.5), q = i + (dark ? 91 : 7), x = left - i * pitch, y = 0.03 * Math.sin(time * 1.3 + i * 0.7);   // von vorn (−z) gelesen läuft die Zeile nach rechts
    if (k <= 0) continue;
    if (dark) { box(at(x, y, 0.05), [pitch * 1.02, 1.16 * k, 0.02], c, { glow: 1, alpha: 0.6 * g * k, add: true }); box(at(x, y, 0.09), [pitch * 1.02, 1.9 * k, 0.02], c, { glow: 1, alpha: 0.13 * g * k, add: true }); }
    const stroke = (sx, sy, w, h, r = 0) => {
      box(at(x + sx, y + sy, 0, rotZ(r)), [w * k, h * k, 0.05], dark ? [0.07, 0.06, 0.1] : WHITE, dark ? {} : { glow: 1 });
      if (!dark) box(at(x + sx, y + sy, 0.02, rotZ(r)), [w * k + 0.12, h * k + 0.12, 0.03], c, { glow: 1, alpha: 0.32 * g * k, add: true });
    };
    // Zeichen aus Stab, Winkel und Punkt: vier Bauarten, dazu feste Streuung
    const kind = Math.floor(spread(q, 1) * 4), side = spread(q, 2) > 0.5 ? 1 : -1;
    if (kind !== 1) stroke(-0.08 * side, 0, 0.075, 0.8);
    if (kind === 0) { stroke(0.07 * side, 0.2, 0.3, 0.07, 0.6 * side); stroke(0.07 * side, -0.14, 0.3, 0.07, -0.6 * side); }
    if (kind === 1) { stroke(0, 0.3, 0.4, 0.075); stroke(0, -0.3, 0.4, 0.075); stroke(0.03 * side, 0, 0.075, 0.6, 0.45 * side); }
    if (kind === 2) { stroke(0.08 * side, 0.32, 0.26, 0.07); stroke(0.14 * side, -0.12, 0.1, 0.1); }
    if (kind === 3) { stroke(0.12 * side, 0, 0.07, 0.42); stroke(0.03 * side, 0.21, 0.24, 0.07); stroke(0.03 * side, -0.21, 0.24, 0.07); }
  }
  return parts;
}
/** Schale mit Löffel. mode 'leer', sonst dampfende Suppe in color. */
function bowl(prop, time) {
  const s = prop.size ?? 1, { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s))), clay = [0.72, 0.5, 0.34], empty = prop.mode === 'leer';
  for (const turnBy of [0, Math.PI / 4]) { box(at(0, 0.04, 0, rotY(turnBy)), [0.2, 0.07, 0.2], shade(clay, 0.8)); box(at(0, 0.12, 0, rotY(turnBy)), [0.34, 0.1, 0.34], clay); box(at(0, 0.18, 0, rotY(turnBy)), [0.39, 0.03, 0.39], shade(clay, 1.2)); box(at(0, 0.197, 0, rotY(turnBy)), [0.32, 0.01, 0.32], empty ? shade(clay, 0.62) : colorOf(prop, [0.72, 0.16, 0.22])); }
  box(at(0.14, 0.27, 0.05, rotZ(-0.9)), [0.03, 0.34, 0.05], shade(WOOD, 1.3));
  if (!empty) for (let i = 0; i < 3; i += 1) { const u = frac(time * 0.35 + i / 3); box(at(0.06 * Math.sin(time * 1.4 + i * 2), 0.28 + u * 0.6, 0.05 * Math.cos(time + i), rotY(i + time * 0.4)), [0.06 + 0.12 * u, 0.09, 0.06 + 0.12 * u], WHITE, { alpha: 0.26 * Math.sin(Math.PI * u) }); }
  return parts;
}
/** Beet aus count Ringelblumen im Umkreis radius. glow 0 bis 2: Die Blüten leuchten und öffnen sich weiter. */
function flowers(prop, time) {
  const n = clamp(Math.round(prop.count ?? 5), 1, 60), r = prop.radius ?? 0.8, s = prop.size ?? 1, g = clamp(prop.glow ?? 0, 0, 2), c = colorOf(prop, [1, 0.62, 0.16]), leaf = [0.36, 0.6, 0.3];
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0)));
  for (let i = 0; i < n; i += 1) {
    const a = i * 2.39996, d = n > 1 ? r * Math.sqrt((i + 0.5) / n) : 0, h = (0.42 + 0.3 * spread(i, 3)) * s, sway = 0.07 * Math.sin(time * 1.2 + i * 1.9), open = (0.2 + 0.075 * Math.min(1.4, g) + 0.05 * spread(i, 4)) * s;
    const stem = at(Math.cos(a) * d, 0, Math.sin(a) * d, rotZ(sway), rotX(sway * 0.6)), top = chain(stem, translate(0, h, 0), rotY(i), rotX(-0.25));
    box(chain(stem, translate(0, h / 2, 0)), [0.045 * s, h, 0.045 * s], leaf, { glow: 0.2 * g });
    for (const side of [-1, 1]) box(chain(stem, translate(0, h * 0.4, 0), rotY(i * 1.3), rotZ(side * 0.6), translate(side * 0.1 * s, 0, 0)), [0.2 * s, 0.025, 0.09 * s], leaf, { glow: 0.15 * g });
    for (let k = 0; k < 4; k += 1) box(chain(top, rotY((k * Math.PI) / 4)), [open * 1.9, 0.06 * s, open * 0.62], shade(c, 0.85 + 0.12 * (k % 2)), { glow: Math.min(1, 0.12 + 0.6 * g) });
    box(chain(top, translate(0, 0.045 * s, 0), rotY(0.4)), [open * 0.85, 0.06 * s, open * 0.85], shade(c, 1.12), { glow: Math.min(1, 0.2 + 0.7 * g) });
    if (g > 0.05) for (const [w, al] of [[1.5, 0.12], [2.3, 0.035]]) box(chain(top, rotX(0.5), rotY(0.5 + time * 0.1)), [open * w, open * w, open * w], c, { glow: 1, alpha: al * g, add: true });
  }
  return parts;
}
/** Bienenschwarm. mode 'traube': hängt dicht als Klumpen. Unterwegs zieht er sich in die Länge. */
function bees(prop, time) {
  const n = clamp(Math.round(prop.count ?? 24), 1, 120), s = prop.size ?? 1, cluster = prop.mode === 'traube', r = prop.radius ?? (cluster ? 0.26 : 0.9), v = prop.vel ?? [0, 0, 0], parts = [];
  for (let i = 0; i < n; i += 1) {
    const h = (k) => spread(i, k), a = h(1) * TAU, up = h(2) * 2 - 1, flat = Math.sqrt(1 - up * up), d = r * Math.cbrt(h(3)), buzz = cluster ? 0.02 : 0.16 * Math.min(1, r * 2), late = cluster ? 0 : 0.9 * h(6);
    const w = 1.6 + 2.2 * h(4), x = Math.cos(a) * flat * d + buzz * Math.sin(time * w * 2.1 + i) - v[0] * late, y = up * d * (cluster ? 1.5 : 0.7) + buzz * Math.sin(time * w * 2.7 + i * 2) - v[1] * late, z = Math.sin(a) * flat * d + buzz * Math.cos(time * w * 1.9 + i * 3) - v[2] * late;
    const m = chain(translate(prop.pos[0] + x, prop.pos[1] + y, prop.pos[2] + z), rotY(a + time * (cluster ? 0.1 : w * 0.6)), scale(s, s, s));
    parts.push({ m: chain(m, scale(0.06, 0.055, 0.1)), color: [0.96, 0.7, 0.16], glow: 0.25 }, { m: chain(m, translate(0, 0, 0.012), scale(0.063, 0.058, 0.026)), color: [0.2, 0.14, 0.09], glow: 0 });
    if (!cluster || i % 3 === 0) parts.push({ m: chain(m, translate(0, 0.045, 0), rotZ(0.5 * Math.sin(time * 38 + i)), scale(0.16, 0.008, 0.05)), color: WHITE, glow: 0.4, alpha: 0.55 });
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
    const yaw = moving ? head + 0.1 * Math.sin(time + i) : sitting ? (n > 1 ? a : prop.yaw ?? 0) : -turnA + Math.PI;
    const flap = 0.75 * Math.sin(time * 11 + i * 1.7);
    const root = chain(translate(prop.pos[0] + x, prop.pos[1] + y, prop.pos[2] + z), rotY(yaw), ...(sitting ? [rotX(0.32), translate(0, 0.04, 0)] : []), scale(s, s, s));
    const box = (m, size, color) => parts.push({ m: chain(root, m, scale(...size)), color, glow: 0 });
    box(translate(0, 0.08, 0), [0.13, 0.12, 0.3], c);
    box(translate(0, 0.15, -0.18), [0.11, 0.11, 0.11], shade(c, 1.15));
    box(translate(0, 0.14, -0.26), [0.04, 0.035, 0.08], [0.95, 0.7, 0.25]);
    if (sitting) for (const sx of [-1, 1]) box(chain(translate(sx * 0.072, 0.09, 0.05), rotX(-0.12)), [0.024, 0.1, 0.27], shade(c, 0.78));          // Flügel angelegt
    else for (const sx of [-1, 1]) box(chain(translate(sx * 0.06, 0.11, 0), rotZ(sx * flap), translate(sx * 0.16, 0, 0.02)), [0.32, 0.025, 0.17], shade(c, 0.8));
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
  const P = { funken: [28, 1.2, 2.2], staub: [18, 1.4, 1.8], splitter: [22, 0.3, 1.5], wolken: [14, 7, 14], blueten: [30, 4, 5], blasen: [20, 1, 2.6], blaetter: [24, 4, 4.5], nebel: [26, 9, 16] }[kind];
  if (!P) return parts;
  const n = clamp(Math.round(prop.count ?? P[0]), 1, 200), r = prop.radius ?? P[1], L = P[2];
  const once = kind === 'splitter' || (kind === 'staub' && life < 1.2);
  for (let i = 0; i < n; i += 1) {
    const s = (k) => spread(i, k), born = once ? 0 : s(0) * L;
    let t = once ? age : age - born;                                       // Alter dieses Teils
    if (kind === 'wolken' || kind === 'nebel') t = age + born;             // Wolken und Nebel sind von Anfang an da
    if (t < 0) continue;
    const round = once ? 0 : Math.floor(t / L);
    if (once ? t > L : kind !== 'wolken' && kind !== 'nebel' && born + round * L > life) continue;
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
    } else if (kind === 'nebel') {
      // flache Schwaden knapp über dem Boden, viele dünne Lagen statt weniger dichter Klötze
      const w = size * (2.6 + 3 * h(4)), drift = (u - 0.5) * r * 0.5, y = 0.15 + 1.1 * h(3) * h(5) * size;
      for (const [ox, oz, k, a] of [[0, 0, 1, 0.1], [0.3, 0.12, 0.72, 0.1], [-0.24, -0.1, 0.5, 0.11]]) put(x + drift + ox * w, y + 0.1 * k, z + oz * w, [w * k, 0.16 * size + 0.1 * k, w * 0.6 * k], colorOf(prop, [0.8, 0.86, 0.92]), { alpha: a * Math.min(1, soft * 1.8), glow: 0.12 }, rotY(0.5 * (h(6) - 0.5)));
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
  const parts = shapeOf(prop, time, eye);
  if (prop.tie && !['drachen', 'angel'].includes(prop.kind)) cord(parts, prop.pos, prop.tie, { sag: 0.04 });     // die beiden führen ihre Schnur selbst
  return parts;
}
function shapeOf(prop, time, eye) {
  switch (prop.kind) {
    case 'ballon': return balloon(prop, time);
    case 'kleinerballon': return toyBalloon(prop, time);
    case 'glimmstein': return stone(prop, time);
    case 'glimmhaelfte': return stone(prop, time, prop.mode === 'rechts' ? 1 : -1);
    case 'gabe': return gift(prop, time);
    case 'brot': return bread(prop);
    case 'glocke': return bell(prop, time);
    case 'tafel': return board(prop);
    case 'portraet': return portraits(prop);
    case 'karte': return chart(prop);
    case 'vogel': return birds(prop, time);
    case 'fisch': return fishes(prop, time);
    case 'lichtstrom': return stream(prop, time);
    case 'schatten': return shades(prop, time, eye);
    case 'drachen': return kite(prop, time);
    case 'angel': return rod(prop, time);
    case 'wagen': return cart(prop, time);
    case 'schrift': return script(prop, time);
    case 'schale': return bowl(prop, time);
    case 'blume': return flowers(prop, time);
    case 'biene': return bees(prop, time);
    case 'teilchen': return particles(prop, time);
    default: return FEST_PROPS.includes(prop.kind) ? festParts(prop, time, TOOLS) : [];
  }
}
