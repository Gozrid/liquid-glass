// fest.js — Glimmertal: Schmuck, Körbe und Tafel für Szenen, ganz aus Quadern. Vertrag: technik.md 17.6.
//
// Rein, ohne Importe: render/props/scene.js reicht seinen Baukasten herein. Alles hängt nur von prop.age, time und den Feldern ab.
//
// FEST_PROPS = ['laterne', 'korb', 'girlande', 'blumen', 'festtafel', 'festbaum']
// festParts(prop, time, tools) → [{ m, color, glow, alpha?, add? }…]
//   laterne    at = Boden darunter. mode: 'stehend' (Vorgabe), 'stange' (hängt an einem Pfahl), 'haengend' (at = Haken) · glow 0…2 · color Schein
//   korb       at = Boden. mode: 'aepfel' (Vorgabe), 'kuerbis', 'korn', 'kohl', 'blumen', 'brot', 'leer'
//   girlande   at = Mitte zwischen den Enden, yaw 0 verläuft von Westen nach Osten, radius = halbe Länge. mode: 'wimpel' (Vorgabe),
//              'blueten', 'laternen' · count Stücke · glow 0…2
//   blumen     Beet: count Blüten im Ring von einem Drittel bis radius. mode 'leuchten': gehen von der Mitte nach außen auf und leuchten
//   festtafel  gedeckte Tafel mit Bank auf beiden Seiten, radius = halbe Länge, yaw 0 von Westen nach Osten. Sitzfläche 0,42 hoch, 0,98
//              von der Mitte: Figuren mit free auf y 0,36 und gesture 'sit' sitzen darauf
//   festbaum   geschmückter Pfahl. mode: 'blueten' (Vorgabe), 'ernte' · glow 0…2 lässt den Schmuck leuchten

export const FEST_PROPS = Object.freeze(['laterne', 'korb', 'girlande', 'blumen', 'festtafel', 'festbaum']);

const WOOD = [0.5, 0.36, 0.22], DARK = [0.24, 0.22, 0.24], CREAM = [0.97, 0.93, 0.84], WARM = [1, 0.8, 0.42], WICKER = [0.72, 0.52, 0.28], LEAF = [0.4, 0.62, 0.3];
const PETALS = [[0.98, 0.66, 0.78], [1, 0.9, 0.55], [0.98, 0.95, 0.92], [0.78, 0.66, 0.96], [1, 0.7, 0.5]];
const FLAGS = [[0.86, 0.34, 0.28], [0.98, 0.82, 0.4], [0.36, 0.6, 0.74], [0.97, 0.93, 0.84], [0.5, 0.68, 0.36]];
const TAU = Math.PI * 2;

export function festParts(prop, time, t) {
  const { kit, chain, translate, scale, rotX, rotY, rotZ, shade, mix, smooth, clamp, spread, colorOf } = t;
  const s = prop.size ?? 1, glow = clamp(prop.glow ?? 1, 0, 2);
  const { parts, at, box } = kit(prop, chain(translate(...prop.pos), rotY(prop.yaw ?? 0), scale(s, s, s)));
  /** Weicher Schein aus gegeneinander gedrehten Hüllen. */
  const halo = (m, r, c, g) => { if (g > 0.03) for (const [k, a, y] of [[1, 0.07, 0.3], [1.35, 0.045, 1], [1.75, 0.03, 1.9], [2.2, 0.018, 2.7]]) box(chain(m, rotY(y + time * 0.12), rotX(0.62), rotZ(0.78)), [r * k, r * k, r * k], c, { glow: 1, alpha: a * Math.min(1.5, g), add: true }); };
  /** Laterne, ihr Boden liegt bei m. */
  const lamp = (m, g, c) => {
    const q = (y, size, color, more) => box(chain(m, translate(0, y, 0)), size, color, more);
    q(0.03, [0.32, 0.06, 0.32], DARK); q(0.44, [0.34, 0.05, 0.34], DARK); q(0.5, [0.22, 0.07, 0.22], DARK); q(0.56, [0.08, 0.06, 0.08], DARK);
    for (const x of [-1, 1]) for (const z of [-1, 1]) box(chain(m, translate(x * 0.13, 0.24, z * 0.13)), [0.035, 0.38, 0.035], DARK);
    q(0.24, [0.21, 0.34, 0.21], mix([0.34, 0.3, 0.27], c, Math.min(1, g + 0.05)), { glow: Math.min(1, g) });
    if (g > 0.05) q(0.2, [0.1, 0.2, 0.1], [1, 0.97, 0.86], { glow: 1 });
    halo(chain(m, translate(0, 0.24, 0)), 0.55, c, g * (0.92 + 0.08 * Math.sin(time * 5 + prop.pos[0] * 3)));
  };
  const flower = (m, r, c, g, more = {}) => {
    for (const a of [0, Math.PI / 4]) box(chain(m, rotY(a)), [r * 2, r * 0.42, r * 0.8], c, { glow: g * 0.85, ...more }), box(chain(m, rotY(a + Math.PI / 2)), [r * 2, r * 0.4, r * 0.8], shade(c, 0.94), { glow: g * 0.85, ...more });
    box(chain(m, translate(0, r * 0.24, 0)), [r * 0.7, r * 0.4, r * 0.7], [1, 0.86, 0.4], { glow: Math.max(0.1, g) });
  };

  if (prop.kind === 'laterne') {
    const c = colorOf(prop, WARM), mode = prop.mode ?? 'stehend', swing = 0.05 * Math.sin(time * 1.3 + prop.pos[2]);
    if (mode === 'stange') {
      box(at(0, 1.15, 0), [0.1, 2.3, 0.1], WOOD); box(at(0, 0.06, 0), [0.3, 0.12, 0.3], shade(WOOD, 0.8)); box(at(0.2, 2.24, 0), [0.5, 0.07, 0.08], WOOD);
      lamp(at(0.38, 2.18, 0, rotZ(swing), translate(0, -0.62, 0)), glow, c);
    } else if (mode === 'haengend') lamp(at(0, 0, 0, rotZ(swing), translate(0, -0.6, 0)), glow, c);
    else lamp(at(0, 0, 0), glow, c);
  } else if (prop.kind === 'korb') {
    const mode = prop.mode ?? 'aepfel';
    for (const [y, w] of [[0.07, 0.52], [0.19, 0.58], [0.31, 0.64]]) for (const a of [0, Math.PI / 4]) box(at(0, y, 0, rotY(a)), [w, 0.11, w], shade(WICKER, 0.82 + y * 0.5 + (a ? 0.05 : 0)));
    for (const a of [0, Math.PI / 4]) box(at(0, 0.385, 0, rotY(a)), [0.72, 0.06, 0.72], shade(WICKER, 0.7));
    box(at(0, 0.4, 0, rotY(0.4)), [0.5, 0.05, 0.5], shade(WICKER, 0.45));
    if (mode === 'korn') for (let i = 0; i < 14; i += 1) {
      const a = spread(i, 1) * TAU, d = 0.2 * Math.sqrt(spread(i, 2)), stalk = at(Math.cos(a) * d, 0.4, Math.sin(a) * d, rotY(-a), rotZ(-0.45 * (d / 0.2)));
      box(chain(stalk, translate(0, 0.28, 0)), [0.025, 0.56, 0.025], [0.86, 0.72, 0.36]); box(chain(stalk, translate(0, 0.62, 0)), [0.075, 0.2, 0.075], [0.96, 0.8, 0.4]);
    } else if (mode === 'kuerbis') for (const [x, z, r, y] of [[-0.14, 0.08, 0.36, 0.5], [0.17, 0.12, 0.3, 0.49], [0.04, -0.17, 0.32, 0.5], [0.02, 0.03, 0.27, 0.72]]) {
      for (const a of [0, Math.PI / 4]) box(at(x, y, z, rotY(a)), [r, r * 0.72, r * 0.8], shade([0.92, 0.5, 0.16], a ? 1 : 0.88)); box(at(x, y + r * 0.44, z), [0.05, 0.09, 0.05], LEAF);
    } else if (mode === 'brot') for (const [x, y, z, a] of [[-0.12, 0.47, 0.06, 0.3], [0.14, 0.47, -0.05, 0.1], [0, 0.59, 0.02, 1.3]]) { box(at(x, y, z, rotY(a)), [0.22, 0.14, 0.46], [0.8, 0.53, 0.25]); box(at(x, y + 0.075, z, rotY(a)), [0.14, 0.03, 0.36], [0.94, 0.76, 0.47]); }
    else if (mode === 'blumen') for (let i = 0; i < 9; i += 1) { const a = i * 2.4, d = 0.24 * Math.sqrt(i / 8); flower(at(Math.cos(a) * d, 0.5 + 0.1 * (1 - d / 0.24), Math.sin(a) * d, rotY(a), rotX(0.3 * d)), 0.1, PETALS[i % 5], 0.1); }
    else if (mode !== 'leer') {
      const c = mode === 'kohl' ? [[0.45, 0.66, 0.36], [0.56, 0.74, 0.44]] : [[0.84, 0.24, 0.18], [0.92, 0.42, 0.2], [0.74, 0.76, 0.3]], r = mode === 'kohl' ? 0.26 : 0.16;
      for (let i = 0; i < 16; i += 1) { const up = i > 11 ? 1 : 0, a = i * 2.4 + up, d = (up ? 0.1 : 0.25) * Math.sqrt((i % 12 + 0.5) / 12), k = r * (0.85 + 0.3 * spread(i, 3)); box(at(Math.cos(a) * d, 0.46 + up * r * 0.72 + 0.02 * spread(i, 4), Math.sin(a) * d, rotY(a), rotX(0.4)), [k, k, k], c[i % c.length]); }
    }
  } else if (prop.kind === 'girlande') {
    const L = prop.radius ?? 3, mode = prop.mode ?? 'wimpel', n = clamp(Math.round(prop.count ?? L * 3), 2, 60), sag = 0.16 * L;
    const p = (k) => { const x = (k * 2 - 1) * L; return [x, -sag * (1 - (x / L) ** 2) , 0.04 * Math.sin(time * 1.2 + k * 5) * (1 - (x / L) ** 2)]; };
    const steps = Math.max(8, Math.round(L * 3));
    for (let i = 0; i < steps; i += 1) { const a = p(i / steps), b = p((i + 1) / steps), m = mix(a, b, 0.5), l = Math.hypot(b[0] - a[0], b[1] - a[1]); box(at(...m, rotZ(Math.atan2(b[1] - a[1], b[0] - a[0]))), [l + 0.02, 0.03, 0.03], mode === 'blueten' ? LEAF : [0.5, 0.42, 0.32]); }
    for (let i = 0; i < n; i += 1) {
      const q = p((i + 0.5) / n), sway = 0.16 * Math.sin(time * 1.7 + i * 1.3), m = at(...q, rotX(sway));
      if (mode === 'laternen') {
        const c = prop.color ? colorOf(prop, WARM) : [WARM, [1, 0.62, 0.36], [1, 0.9, 0.6]][i % 3];
        box(chain(m, translate(0, -0.07, 0)), [0.02, 0.14, 0.02], DARK);
        for (const [y, w] of [[-0.18, 0.18], [-0.28, 0.27], [-0.38, 0.18]]) for (const a of [0, Math.PI / 4]) box(chain(m, translate(0, y, 0), rotY(a)), [w, 0.11, w], shade(c, 0.6 + 0.4 * Math.min(1, glow)), { glow: Math.min(1, glow) });
        halo(chain(m, translate(0, -0.28, 0)), 0.42, c, glow);
      } else if (mode === 'blueten') {
        const c = PETALS[i % 5], g = Math.min(1, glow);
        flower(chain(m, translate(0, -0.04, 0), rotX(Math.PI / 2 - 0.3)), 0.13, c, g);
        box(chain(m, translate(0.12, -0.02, 0), rotZ(0.5)), [0.18, 0.03, 0.1], LEAF);
        if (g > 0.4) box(chain(m, translate(0, -0.04, 0), rotY(0.7), rotZ(0.6)), [0.46, 0.46, 0.46], c, { glow: 1, alpha: 0.07 * glow, add: true });
      } else {
        const c = prop.color ? shade(colorOf(prop, WARM), i % 2 ? 1 : 0.85) : FLAGS[i % 5], w = Math.min(0.34, (L * 1.5) / n);
        for (const [y, k] of [[-0.06, 1], [-0.16, 0.7], [-0.26, 0.4], [-0.34, 0.16]]) box(chain(m, translate(0, y, 0)), [w * k, 0.105, 0.02], c);
      }
    }
  } else if (prop.kind === 'blumen') {
    const n = clamp(Math.round(prop.count ?? 24), 1, 80), R = prop.radius ?? 1.4, lit = prop.mode === 'leuchten', age = prop.age ?? 0;
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.39996, k = Math.sqrt((i + 0.5) / n), d = R * (0.34 + 0.66 * k), h = 0.2 + 0.26 * spread(i, 1), open = lit ? smooth((age - k * 1.7 - 0.15 * spread(i, 2)) / 0.7) : 0;
      const root = at(Math.cos(a) * d, 0, Math.sin(a) * d, rotZ(0.09 * Math.sin(time * 1.4 + i))), c = PETALS[i % 5];
      box(chain(root, translate(0, h / 2, 0)), [0.035, h, 0.035], LEAF); box(chain(root, translate(0.05, h * 0.4, 0), rotY(a), rotZ(0.6)), [0.18, 0.03, 0.08], shade(LEAF, 1.15));
      const head = chain(root, translate(0, h, 0), rotY(a), rotX(0.35 * Math.sin(i)));
      if (open < 0.1) box(head, [0.1, 0.13, 0.1], shade(c, 0.7));
      else { flower(head, 0.07 + 0.08 * open, c, open * Math.min(1, glow)); box(chain(head, translate(0, 0.05, 0), rotX(0.6), rotZ(0.7)), [0.42, 0.42, 0.42], c, { glow: 1, alpha: 0.05 * open * glow, add: true }); }
    }
  } else if (prop.kind === 'festtafel') {
    const L = prop.radius ?? 4, cloth = prop.color ? colorOf(prop, CREAM) : CREAM, run = [0.8, 0.36, 0.3];
    box(at(0, 0.72, 0), [L * 2, 0.06, 0.92], WOOD); box(at(0, 0.758, 0), [L * 2 - 0.1, 0.02, 0.98], cloth); box(at(0, 0.77, 0), [L * 2 - 0.1, 0.008, 0.22], run);
    for (const z of [-1, 1]) { box(at(0, 0.67, z * 0.495), [L * 2 - 0.1, 0.17, 0.015], shade(cloth, 0.93)); box(at(0, 0.39, z * 0.98), [L * 2 - 0.3, 0.06, 0.32], shade(WOOD, 1.1)); }
    const legs = Math.max(2, Math.round(L / 1.1));
    for (let i = 0; i < legs; i += 1) { const x = (-1 + (2 * i) / (legs - 1)) * (L - 0.35); for (const z of [-1, 1]) { box(at(x, 0.35, z * 0.3, rotX(-z * 0.12)), [0.09, 0.7, 0.09], shade(WOOD, 0.8)); box(at(x, 0.18, z * 0.98), [0.08, 0.36, 0.26], shade(WOOD, 0.75)); } }
    const seats = Math.floor((L * 2 - 0.4) / 0.95);
    for (let i = 0; i < seats; i += 1) for (const z of [-1, 1]) {
      const x = (i - (seats - 1) / 2) * 0.95, k = i * 2 + (z > 0 ? 1 : 0);
      box(at(x, 0.782, z * 0.33), [0.24, 0.02, 0.24], [0.93, 0.93, 0.9]); box(at(x, 0.8, z * 0.33), [0.13, 0.05, 0.13], [[0.86, 0.6, 0.26], [0.78, 0.3, 0.24], [0.56, 0.7, 0.36]][k % 3]);
      box(at(x + 0.21, 0.83, z * 0.27), [0.085, 0.12, 0.085], shade(WOOD, 1.25));
    }
    const dishes = Math.floor((L * 2 - 0.8) / 1.15);
    for (let i = 0; i < dishes; i += 1) {
      const m = at((i - (dishes - 1) / 2) * 1.15, 0.775, 0), q = (x, y, z, size, c, more) => box(chain(m, translate(x, y, z)), size, c, more);
      if (i % 4 === 0) { q(0, 0.07, 0, [0.5, 0.13, 0.24], [0.79, 0.52, 0.24]); q(0, 0.145, 0, [0.38, 0.03, 0.15], [0.94, 0.76, 0.47]); }
      else if (i % 4 === 1) { for (const a of [0, Math.PI / 4]) box(chain(m, translate(0, 0.11, 0), rotY(a)), [0.28, 0.22, 0.28], [0.75, 0.42, 0.26]); q(0, 0.225, 0, [0.24, 0.02, 0.24], [0.9, 0.62, 0.25]); for (let k = 0; k < 3; k += 1) { const u = (time * 0.35 + k / 3 + i * 0.2) % 1; q(0.05 * Math.sin(time + k * 2), 0.26 + u * 0.24, 0.04 * Math.cos(time * 0.8 + k), [0.05 + 0.05 * u, 0.06, 0.05 + 0.05 * u], [1, 1, 1], { alpha: 0.2 * Math.sin(Math.PI * u) }); } }
      else if (i % 4 === 2) { q(0, 0.03, 0, [0.38, 0.06, 0.26], WICKER); for (let k = 0; k < 7; k += 1) q(-0.12 + 0.12 * (k % 3), 0.1 + (k > 5 ? 0.09 : 0), k > 2 && k < 6 ? 0.07 : k > 5 ? 0 : -0.07, [0.1, 0.1, 0.1], [[0.86, 0.26, 0.2], [0.95, 0.66, 0.24], [0.6, 0.72, 0.32]][k % 3]); }
      else { q(0, 0.08, 0, [0.12, 0.16, 0.12], [0.45, 0.62, 0.74]); for (let k = 0; k < 4; k += 1) flower(chain(m, translate(0.07 * Math.cos(k * 1.7), 0.24 + 0.04 * (k % 2), 0.07 * Math.sin(k * 1.7)), rotX(0.3 * Math.sin(k * 2))), 0.06, PETALS[k + (i % 2)], 0.05); }
    }
  } else if (prop.kind === 'festbaum') {
    const harvest = prop.mode === 'ernte', g = Math.min(1, glow), H = 4.7;
    box(at(0, H / 2, 0), [0.2, H, 0.2], shade(WOOD, 1.25));
    for (let i = 0; i < 9; i += 1) box(at(0, 0.5 + i * 0.44, 0, rotY(i * 0.5)), [0.27, 0.09, 0.27], harvest ? (i % 2 ? [0.9, 0.72, 0.34] : [0.72, 0.34, 0.2]) : i % 2 ? CREAM : [0.98, 0.7, 0.8]);
    const R = 0.95, y0 = H - 0.75, n = 16, turn = 0.12 * Math.sin(time * 0.5);
    for (let i = 0; i < n; i += 1) {
      const a = (i * TAU) / n + turn, m = at(Math.cos(a) * R, y0 + 0.03 * Math.sin(time + i), Math.sin(a) * R, rotY(-a));
      box(m, [0.24, 0.24, 0.42], harvest ? [0.88, 0.7, 0.32] : LEAF);
      if (harvest) { for (const k of [-0.1, 0.1]) box(chain(m, translate(0.05, 0.2, k), rotZ(-0.35)), [0.05, 0.32, 0.05], [0.97, 0.84, 0.46]); if (i % 4 === 0) box(chain(m, translate(0.1, -0.06, 0)), [0.18, 0.18, 0.18], [0.84, 0.28, 0.18]); if (i % 4 === 2) box(chain(m, translate(0.1, -0.02, 0)), [0.2, 0.16, 0.2], [0.92, 0.5, 0.16]); }
      else { const c = PETALS[i % 5], f = chain(m, translate(0.13, 0.06, 0), rotZ(-1.1)); flower(f, 0.15, c, g); if (g > 0.3) box(chain(m, rotX(0.6), rotZ(0.7)), [0.56, 0.56, 0.56], c, { glow: 1, alpha: 0.05 * glow, add: true }); }
    }
    // vier Bügel zur Spitze und Bänder nach unten
    for (let i = 0; i < 8; i += 1) {
      const a = (i * TAU) / 8 + turn, c = harvest ? [[0.8, 0.32, 0.2], [0.94, 0.72, 0.3], [0.5, 0.6, 0.3]][i % 3] : [[0.98, 0.62, 0.76], [1, 0.9, 0.55], [0.72, 0.82, 0.98], [0.97, 0.95, 0.92]][i % 4];
      if (i % 2 === 0) box(at(Math.cos(a) * R * 0.5, y0 + 0.36, Math.sin(a) * R * 0.5, rotY(-a), rotZ(-0.65)), [R * 1.2, 0.05, 0.05], shade(WOOD, 1.1));
      let prev = [Math.cos(a) * R, y0 - 0.1, Math.sin(a) * R];
      for (let k = 1; k <= 5; k += 1) {
        const out = R + 0.09 * k + 0.05 * k * Math.sin(time * 1.5 + i * 0.8 - k * 0.5), next = [Math.cos(a) * out, y0 - 0.1 - 0.36 * k, Math.sin(a) * out], m = mix(prev, next, 0.5);
        box(at(...m, rotY(-a), rotZ(Math.atan2(Math.hypot(next[0], next[2]) - Math.hypot(prev[0], prev[2]), 0.36))), [0.02, 0.4, 0.13], shade(c, k % 2 ? 1 : 0.95), { glow: harvest ? 0 : 0.35 * g });
        prev = next;
      }
    }
    if (harvest) for (const [x, r] of [[0, 0.3], [0, 0.2]]) box(at(x, H + (r === 0.3 ? 0 : 0.2), 0, rotY(r * 3)), [r, 0.24, r], [0.95, 0.78, 0.36]);
    else { flower(at(0, H + 0.05, 0), 0.3, [1, 0.86, 0.62], g); halo(at(0, H + 0.05, 0), 0.6, [1, 0.85, 0.6], glow); }
  }
  return parts;
}
