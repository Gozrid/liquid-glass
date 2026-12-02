// actors.js — Glimmertal: Figuren, Gesten und Marken aus Quadern zeichnen. Eigentümer: Darstellung (R).
// Die Teilelisten sind rein (in Node prüfbar), die Zeichenschicht braucht einen WebGL-2-Kontext.
//
// SLOT_STYLE = { 1: { shirt, pants, hair, skin }, 2: { … } }      Farben 0–1 der Figuren aus Phase 0 (= DEFAULT_LOOKS je Platz)
// actorParts(actor, { swing = 0, time = 0, partner = null, blocks = null, eye = null, view = null }) → [Teil…]
//   Teil  = { m: Float32Array(16), color: [r,g,b], glow, alpha?, xray?, add? }   alpha < 1 durchscheinend, xray auch durch Wände
//           sichtbar, add: leuchtet additiv (Lichtband, Schimmer; mit Tiefentest, schreibt keine Tiefe)
//   actor = { id, slot, pos, yaw, pitch, look?, held?, gesture?, thread?, hidden? } (technik.md 9.4, 10.6). Fußpunkt pos,
//           Vorderseite bei yaw = 0 nach −Z.
//   look    Look aus content/looks.js: Körperform (schmal, mittel, kraeftig), Frisur (acht), Oberteil (fünf), Farben über colorOf.
//           Fehlt es, gilt DEFAULT_LOOKS[slot]; das ergibt genau die Figuren der Phase 0. Unbekannte Werte fallen auf die Vorgabe.
//   held    Blockkennung: kleiner Block in der rechten Hand (Farbe aus blocks, leuchtende Blöcke leuchten).
//           Kennung aus ITEMS (content/items.js): kleiner zugebundener Beutel in itemDef(id).color.
//   thread  { target: [x,y,z] } aktiver Glimmerfaden: der rechte Arm zeigt zum Ziel (wie bei look, Vorrang vor einer Geste),
//           ein Lichtband in der Farbe des Platzes läuft von der Hand zum Ziel: zwei umeinander gedrehte Lichtfäden um einen
//           feinen hellen Kern mit weichem Hof, wogt leicht mit time, trägt wandernde Funken und endet in einem kleinen Glanz
//           am Ziel. Band und Glanz haben Tiefentest (add).
//   hidden  true (Ich-Sicht, oder Schulterkamera dicht am Kopf): keine Figur, mit thread nur das Band, das in beiden
//           Kameraarten gleich unten rechts im Bild beginnt (aus view), dort, wo die unsichtbare Hand ungefähr wäre.
//   view    { eye, yaw, pitch, fovY, aspect } der Kamera für das Band der verborgenen Figur; fehlt es, gilt das Auge der Figur.
//   gesture { kind, age (Sekunden), target?, with? }: Haltung oder Bewegung je Geste aus GESTURES, weich eingeblendet.
//           look zeigt mit dem Arm auf target und setzt dort einen Leuchtpunkt (xray). hug öffnet die Arme; mit with und
//           partner (Fußpunkt der anderen Figur) dreht sich die Figur ihr zu und schließt die Arme.
//   swing (−1…1) schwingt Arme und Beine gegenläufig, time (Sekunden) treibt Herz, Leuchtpunkt und Pulsieren,
//   eye (Kameraauge) hält Leuchtpunkte aus der Ferne gut sichtbar.
// markParts(mark, { blocks, time, eye } = {}) → Teile
//   { pos, kind: 'hit' | 'adjacent' }                     zwölf Kantenleisten um die Zelle
//   { pos, kind: 'anchor', anchorKind, active? }          Ankerfähnchen des Baumeisters (ANCHOR_COLORS), dunkler Saum
//   { pos, kind: 'ghost', blockId, mine }                 Bauvorschlag: durchscheinender Block in der Blockfarbe; eigene mit
//                                                         weißem Rahmen, fremde mit rosa Eckwinkeln
//   { pos, kind: 'beacon', slot }                         Leuchtpunkt in der Farbe des Platzes, durch Wände sichtbar
//   { pos: Zelle, kind: 'lit', slot }                     beleuchtetes Saatgut: goldener Schimmer um die Zelle und
//                                                         aufsteigende Funken (add, mit Tiefentest)
//   { pos: Punkt, kind: 'goal' }                          Ziel des Schritts: ruhiger, cremeweißer Leuchtstein ohne Drehung mit
//                                                         Hof und kurzem Strahl nach unten, durch Wände sichtbar (xray).
//                                                         Unterschied zum beacon: Farbe, Ruhe, Strahl nach unten statt oben.
//                                                         Hof und Strahl leuchten additiv (xray und add).
// beaconParts(pos, color, { time, eye }) → Teile           Leuchtpunkt an einem Punkt (Mittelpunkt pos)
// threadParts(from, to, color, { time, eye }) → Teile      Lichtband von from nach to mit Glanz am Ende (alle add)
// threadStart(view) → [x,y,z]                              Anfang des Bands in der Ich-Sicht: unten rechts im Bild
// createBoxLayer(gl) → { drawActors(actors, frame, now), drawBoxes(parts, frame), restore(gl), lose(), dispose(), objects() }
//   frame = { viewProj, eye, fog: [r,g,b], fogNear, fogFar, fogMax, amb: [r,g,b], ambAt?(pos) → [r,g,b], lights: Float32Array(16),
//             strengths: Float32Array(4), lightCount, blocks?, later?: [], view? }
//   drawBoxes(parts, frame, { add = false }): add zeichnet Leuchtteile mit Ausblendung im Dunst (Mischung ONE setzt der Aufrufer).
//   amb ist das Umgebungslicht für Marken, ambAt das an einer Figur. Punktlichter (xyz + Radius, Stärke) beleuchten Figuren und
//   Marken. drawActors leitet das Schwingen aus der Bewegung je Figur ab (now in Sekunden) und legt durchscheinende und
//   durchsichtbare Teile in frame.later ab (sonst zeichnet es sie gleich mit). drawBoxes zeichnet mit dem eingestellten
//   GL-Zustand; Mischung und Tiefe wählt der Aufrufer. frame.view ({ eye, yaw, pitch, fovY, aspect }) reicht drawActors an
//   actorParts weiter, damit das Band einer verborgenen Figur unten rechts im Bild beginnt. lose() vergisst die Handles nach einem Kontextverlust, restore(gl) legt
//   sie neu an. objects() zählt lebende GPU-Objekte (für Prüfungen).

import { mul } from './camera.js';
import { LOOKS, DEFAULT_LOOKS, colorOf } from '../content/looks.js';
import { gestureDef } from '../content/gestures.js';
import { itemDef } from '../content/items.js';

export const SLOT_STYLE = Object.freeze({
  1: Object.freeze({ shirt: [0.93, 0.47, 0.38], pants: [0.3, 0.35, 0.56], hair: [0.44, 0.27, 0.15], skin: [0.97, 0.8, 0.66] }),
  2: Object.freeze({ shirt: [0.29, 0.68, 0.66], pants: [0.45, 0.34, 0.27], hair: [0.88, 0.72, 0.36], skin: [0.92, 0.74, 0.6] }),
});
const OTHER = { top: [0.7, 0.7, 0.72], bottom: [0.4, 0.4, 0.45], hair: [0.3, 0.3, 0.3], skin: [0.9, 0.78, 0.68], eyes: [0.12, 0.1, 0.12] };
const MOUTH = [0.75, 0.32, 0.3];
const CREAM = [0.96, 0.94, 0.88];
const HEART = [1, 0.42, 0.6];

// ---------- kleine Matrixbausteine (spaltenweise) ----------
const translate = (x, y, z) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
const scale = (x, y, z) => { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
function ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
function rotY(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
function rotX(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
function rotZ(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; }
const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const shade = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
const point3 = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---------- Aussehen ----------
// Körperformen: Rumpf [Breite, Höhe, Tiefe], Armstärke, Beinquerschnitt, Abstand von Schulter und Hüftgelenk zur Mitte
const BODIES = Object.freeze({
  schmal: { torso: [0.46, 0.62, 0.26], arm: 0.14, leg: [0.19, 0.23], legX: 0.115, shoulder: 0.31 },
  mittel: { torso: [0.54, 0.62, 0.3], arm: 0.16, leg: [0.22, 0.26], legX: 0.13, shoulder: 0.36 },
  kraeftig: { torso: [0.68, 0.64, 0.4], arm: 0.2, leg: [0.27, 0.31], legX: 0.165, shoulder: 0.45 },
});
const known = (field, v, fallback) => (LOOKS[field].some((f) => f.id === v) ? v : fallback);
const pick = (list, n, fallback) => (Number.isInteger(n) && n >= 0 && n < LOOKS[list].length ? colorOf(list, n) : fallback);

/** Formen und Farben einer Figur: aus look, sonst aus DEFAULT_LOOKS[slot], sonst neutral grau. → { body, hair, top, col } */
function styleOf(actor) {
  const base = DEFAULT_LOOKS[actor?.slot] || null;
  const look = actor?.look && typeof actor.look === 'object' ? actor.look : base;
  if (!look) return { body: 'mittel', hair: 'kurz', top: 'hemd', col: OTHER };
  const fb = base ? {
    skin: colorOf('skin', base.skin), hair: colorOf('hairColor', base.hairColor), eyes: colorOf('eyes', base.eyes),
    top: colorOf('topColor', base.topColor), bottom: colorOf('bottomColor', base.bottomColor),
  } : OTHER;
  return {
    body: known('body', look.body, 'mittel'), hair: known('hair', look.hair, 'kurz'), top: known('top', look.top, 'hemd'),
    col: {
      skin: pick('skin', look.skin, fb.skin), hair: pick('hairColor', look.hairColor, fb.hair), eyes: pick('eyes', look.eyes, fb.eyes),
      top: pick('topColor', look.topColor, fb.top), bottom: pick('bottomColor', look.bottomColor, fb.bottom),
    },
  };
}

// ---------- Haltung ----------
// arm: [vor (rotX), seitlich (rotZ, nach außen positiv)] am Schultergelenk; leg: rotX am Hüftgelenk (positiv nach vorn)
// drop senkt den Körper, roll neigt ihn seitlich, lean beugt den Oberkörper vor, turn dreht ihn, head neigt den Kopf zurück.
const NUMERIC = ['armR0', 'armR1', 'armL0', 'armL1', 'legR', 'legL', 'drop', 'roll', 'lean', 'turn', 'head'];

function neutral(swingA, holding) {
  return {
    armR0: holding ? 0.55 - swingA * 0.25 : -swingA, armR1: 0, armL0: swingA, armL1: 0,
    legR: swingA, legL: -swingA, drop: 0, roll: 0, lean: 0, turn: 0, head: 0,
  };
}

/** Ziel einer Geste. t = Alter in Sekunden, ctx = { local(target) → Richtung im Figurenraum, partnerYaw } */
function gesturePose(kind, t, ctx) {
  const w = Math.sin(t * 10);
  switch (kind) {
    case 'wave': return { armR0: 3.0, armR1: 0.45 + 0.32 * w, head: 0.08 };
    case 'heart': return { armR0: 1.0, armR1: -0.38, armL0: 1.0, armL1: -0.38, head: 0.12, heart: true };
    case 'thumbs': return { armR0: 1.35, armR1: 0.05, head: 0.06 * Math.sin(t * 7), thumb: true };
    case 'come': return { armR0: 1.4 + 0.5 * Math.sin(t * 9), armR1: -0.05, lean: 0.08, palm: true };
    case 'look': {
      const v = ctx.local;
      if (!v) return { armR0: 1.75, armR1: 0, point: true };
      return { armR0: Math.atan2(-v[2], -v[1]), armR1: Math.asin(clamp(v[0], -1, 1)), point: true };
    }
    case 'laugh': {
      const b = Math.abs(Math.sin(t * 14));
      return { armR0: 0.55, armR1: -0.32, armL0: 0.55, armL1: -0.32, head: 0.32 + 0.1 * b, drop: 0.035 * b, laugh: true };
    }
    case 'sit': return { legR: 1.5, legL: 1.5, drop: 0.62, armR0: 0.7, armR1: 0.05, armL0: 0.7, armL1: 0.05 };
    case 'dance': {
      const s = Math.sin(t * 6);
      return {
        armR0: 2.9, armR1: 0.35 + 0.4 * s, armL0: 2.9, armL1: 0.35 - 0.4 * s, legR: 0.35 * s, legL: -0.35 * s,
        roll: 0.13 * s, drop: -0.07 * Math.abs(Math.sin(t * 12)), turn: 0.45 * Math.sin(t * 3),
      };
    }
    case 'hug': {
      const close = ctx.partnerYaw !== null;
      return { armR0: 1.35, armR1: close ? 0.12 : 0.62, armL0: 1.35, armL1: close ? 0.12 : 0.62, lean: 0.1, faceTo: close };
    }
    default: return {};
  }
}

const HEART_ROWS = [[[-1, 1], [1, 1]], [[-2, 5]], [[-2, 5]], [[-1, 3]], [[0, 1]]];   // [Spalte des linken Rands, Breite]

/** Leuchtpunkt: Kern, Hof und Strahl, sichtbar durch Wände. Siehe Kopfkommentar. */
export function beaconParts(pos, color, { time = 0, eye = null } = {}) {
  const [x, y, z] = pos;
  const dist = eye ? Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) : 6;
  const s = clamp(dist * 0.03, 0.22, 2.4) * (1 + 0.12 * Math.sin(time * 5));
  const spin = chain(translate(x, y, z), rotY(time * 1.5), rotX(0.6155), rotZ(Math.PI / 4));
  return [
    { m: chain(spin, scale(s, s, s)), color, glow: 1, xray: true },
    { m: chain(spin, scale(s * 0.45, s * 0.45, s * 0.45)), color: [1, 1, 1], glow: 1, xray: true },
    { m: chain(translate(x, y, z), rotY(time * -0.8), scale(s * 2.2, s * 2.2, s * 2.2)), color, glow: 1, alpha: 0.22, xray: true },
    { m: chain(translate(x, y + s * 4, z), scale(s * 0.16, s * 6, s * 0.16)), color, glow: 1, alpha: 0.35, xray: true },
  ];
}

// ---------- Glimmerfaden ----------
const WHITE_GOLD = [1, 0.96, 0.84];

/** Quader von a nach b mit quadratischem Querschnitt t (über die Enden um t/2 verlängert, damit Glieder nahtlos anschließen). */
function segment(a, b, t) {
  const d = sub(b, a);
  const len = Math.hypot(d[0], d[1], d[2]);
  const e = len > 1e-6 ? [d[0] / len, d[1] / len, d[2] / len] : [0, 1, 0];
  let u = cross(e, [0, 1, 0]);
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [1, 0, 0];
  u = norm(u);
  const v = cross(u, e);
  const L = len + t * 0.5;
  const m = new Float32Array(16);
  m[0] = e[0] * L; m[1] = e[1] * L; m[2] = e[2] * L;
  m[4] = u[0] * t; m[5] = u[1] * t; m[6] = u[2] * t;
  m[8] = v[0] * t; m[9] = v[1] * t; m[10] = v[2] * t;
  m[12] = (a[0] + b[0]) / 2; m[13] = (a[1] + b[1]) / 2; m[14] = (a[2] + b[2]) / 2; m[15] = 1;
  return m;
}

/** Lichtband von from nach to: zwei umeinander gedrehte Lichtfäden um einen feinen Kern, weicher Hof in zwei Lagen, wandernde
 *  Funken, Glanz am Ziel. Siehe Kopfkommentar. */
export function threadParts(from, to, color, { time = 0, eye = null } = {}) {
  if (!point3(from) || !point3(to)) return [];
  const c = Array.isArray(color) ? color : [1, 1, 1];
  const parts = [];
  const full = sub(to, from);
  const span = Math.hypot(full[0], full[1], full[2]);
  const dir = span > 1e-6 ? [full[0] / span, full[1] / span, full[2] / span] : [0, 0, -1];
  // das Band endet knapp vor dem Ziel, damit Glanz und Band nicht in der Blockfläche verschwinden
  const end = [to[0] - dir[0] * 0.06, to[1] - dir[1] * 0.06, to[2] - dir[2] * 0.06];
  const L = Math.max(0, span - 0.06);
  let u = cross(dir, [0, 1, 0]);
  if (Math.hypot(u[0], u[1], u[2]) < 1e-3) u = [1, 0, 0];
  u = norm(u);
  const v = cross(u, dir);
  const amp = Math.min(0.2, 0.06 + L * 0.01);
  // Mittellinie: leichtes Wogen quer zum Band, an beiden Enden festgehalten
  const at = (s) => {
    const env = Math.sin(Math.PI * s);
    const a = env * amp * Math.sin(s * L * 1.3 - time * 2.6);
    const b = env * amp * 0.7 * Math.sin(s * L * 0.9 - time * 1.9 + 1.3);
    return [from[0] + dir[0] * L * s + u[0] * a + v[0] * b, from[1] + dir[1] * L * s + u[1] * a + v[1] * b, from[2] + dir[2] * L * s + u[2] * a + v[2] * b];
  };
  // Fäden: Mittellinie plus Drehung um sie (Halbmesser r, Phase wandert mit der Zeit)
  const strand = (s, phase, r) => {
    const q = at(s);
    const w = s * L * 5 - time * 2.2 + phase;
    const cw = Math.cos(w) * r, sw = Math.sin(w) * r;
    return [q[0] + u[0] * cw + v[0] * sw, q[1] + u[1] * cw + v[1] * sw, q[2] + u[2] * cw + v[2] * sw];
  };
  // nahe der Kamera und am Anfang dünner, damit das Band in der Ich-Sicht nicht als Balken ins Bild ragt
  const thin = (p, s) => (eye ? clamp(Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) / 2.5, 0.2, 1) : 1) * (0.45 + 0.55 * smooth(s / 0.15));
  const core = mix(c, WHITE_GOLD, 0.7);
  const twine = mix(c, WHITE_GOLD, 0.3);
  if (L > 0.02) {
    const n = clamp(Math.ceil(L * 4), 8, 64);
    for (let i = 0; i < n; i += 1) {
      const s0 = i / n, s1 = (i + 1) / n, sm = (s0 + s1) / 2;
      const a = at(s0), b = at(s1);
      const k = thin(at(sm), sm);
      const r = 0.04 * k;
      parts.push({ m: segment(a, b, 0.016 * k), color: core, glow: 1, alpha: 0.9, add: true });
      parts.push({ m: segment(strand(s0, 0, r), strand(s1, 0, r), 0.014 * k), color: twine, glow: 1, alpha: 0.85, add: true });
      parts.push({ m: segment(strand(s0, Math.PI, r), strand(s1, Math.PI, r), 0.014 * k), color: twine, glow: 1, alpha: 0.85, add: true });
      parts.push({ m: segment(a, b, 0.09 * k), color: c, glow: 1, alpha: 0.13, add: true });
      parts.push({ m: segment(a, b, 0.17 * k), color: c, glow: 1, alpha: 0.05, add: true });
    }
    // Funken wandern von der Hand zum Ziel
    for (let i = 0; i < 5; i += 1) {
      const sp = ((time * 0.4 + i / 5) % 1 + 1) % 1;
      if (sp < 0.1) continue;                                  // nicht dicht vor der Kamera aufblitzen
      const p = strand(sp, i * 2.1, 0.07 * thin(at(sp), sp));
      const z = 0.06 * thin(p, sp) * (0.5 + 0.5 * Math.sin(Math.PI * sp));
      parts.push({ m: chain(translate(p[0], p[1], p[2]), rotY(time * 2 + i), rotX(0.6155), rotZ(Math.PI / 4), scale(z, z, z)), color: WHITE_GOLD, glow: 1, alpha: 0.9 * Math.min(1, Math.sin(Math.PI * sp) * 2), add: true });
    }
  }
  // Glanz am Ziel: Hof in zwei Lagen, heller Kern und ein funkelndes Kreuz
  const tw = 0.55 + 0.45 * Math.sin(time * 4.3);
  const g = chain(translate(end[0], end[1], end[2]), rotY(time * 0.7));
  const gem = (z, color, alpha) => parts.push({ m: chain(g, rotX(0.6155), rotZ(Math.PI / 4), scale(z, z, z)), color, glow: 1, alpha, add: true });
  gem(0.42, c, 0.1);
  gem(0.24, c, 0.22);
  gem(0.11, WHITE_GOLD, 0.95);
  parts.push({ m: chain(g, scale(0.5 * tw + 0.12, 0.022, 0.022)), color: WHITE_GOLD, glow: 1, alpha: 0.7, add: true });
  parts.push({ m: chain(g, scale(0.022, 0.5 * tw + 0.12, 0.022)), color: WHITE_GOLD, glow: 1, alpha: 0.7, add: true });
  return parts;
}

/** Anfang des Bands in der Ich-Sicht: 0,6 vor dem Auge, unten rechts im Bild (Bildkoordinaten etwa 0,62 / −0,7). */
export function threadStart({ eye, yaw = 0, pitch = 0, fovY = 1.2, aspect = 1.6 } = {}) {
  if (!point3(eye)) return null;
  const d = 0.6;
  const ty = Math.tan((fovY || 1.2) / 2), tx = ty * (aspect || 1.6);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const f = [-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const up = cross(r, f);
  const x = 0.62 * tx * d, y = -0.7 * ty * d;
  return [0, 1, 2].map((i) => eye[i] + f[i] * d + r[i] * x + up[i] * y);
}

/** Quaderteile einer Figur in Weltkoordinaten. Siehe Kopfkommentar. */
export function actorParts(actor, { swing = 0, time = 0, partner = null, blocks = null, eye = null, view = null } = {}) {
  const thread = point3(actor?.thread?.target) ? actor.thread.target : null;
  if (actor?.hidden) {
    // Ich-Sicht: keine Figur, nur das eigene Band von unten rechts im Bild zum Ziel
    if (!thread) return [];
    const p0 = actor.pos || [0, 0, 0];
    const v = view && point3(view.eye) ? view : { eye: [p0[0], p0[1] + 1.62, p0[2]], yaw: Number(actor.yaw) || 0, pitch: Number(actor.pitch) || 0 };
    return threadParts(threadStart(v), thread, slotColor(actor.slot), { time, eye: eye || v.eye });
  }
  const st = styleOf(actor);
  const { col } = st;
  const B = BODIES[st.body];
  const p = actor?.pos || [0, 0, 0];
  const g = actor?.gesture && gestureDef(actor.gesture.kind) ? actor.gesture : null;
  const age = g ? Math.max(0, Number(g.age) || 0) : 0;
  let yaw = Number(actor?.yaw) || 0;

  // Partner einer gemeinsamen Umarmung: die Figur wendet sich ihr zu
  let partnerYaw = null;
  if (g?.kind === 'hug' && g.with && Array.isArray(partner)) {
    const dx = partner[0] - p[0], dz = partner[2] - p[2];
    if (Math.hypot(dx, dz) > 0.05) partnerYaw = Math.atan2(-dx, -dz);
  }
  const k = g ? smooth(age / 0.3) : 0;
  if (partnerYaw !== null) yaw += Math.atan2(Math.sin(partnerYaw - yaw), Math.cos(partnerYaw - yaw)) * k;

  // Zielpunkt im Figurenraum (für Zeigen und den Faden), vom rechten Schultergelenk aus
  const toLocal = (target) => {
    const dx = target[0] - p[0], dy = target[1] - p[1] - 1.33, dz = target[2] - p[2];
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const lx = c * dx - s * dz - B.shoulder, lz = s * dx + c * dz;
    const len = Math.hypot(lx, dy, lz);
    return len > 0.05 ? [lx / len, dy / len, lz / len] : null;
  };
  const local = g?.kind === 'look' && Array.isArray(g.target) ? toLocal(g.target) : null;

  const swingA = clamp(swing, -1, 1) * 0.7;
  const holding = typeof actor?.held === 'string' && actor.held !== 'block.air';
  const base = neutral(swingA, holding);
  const want = g ? gesturePose(g.kind, age, { local, partnerYaw }) : {};
  const pose = {};
  for (const key of NUMERIC) pose[key] = key in want ? base[key] + (want[key] - base[key]) * k : base[key];
  // Faden: der rechte Arm zeigt zum Ziel, unabhängig von einer Geste
  const aim = thread ? toLocal(thread) : null;
  if (thread) {
    pose.armR0 = aim ? Math.atan2(-aim[2], -aim[1]) : 1.75;
    pose.armR1 = aim ? Math.asin(clamp(aim[0], -1, 1)) : 0;
  }

  const root = chain(translate(p[0], p[1], p[2]), rotY(yaw));
  const hip = chain(root, rotY(pose.turn), translate(0, -pose.drop, 0));
  const upper = chain(hip, translate(0, 0.76, 0), rotZ(pose.roll), rotX(-pose.lean), translate(0, -0.76, 0));
  const parts = [];
  const box = (m, size, color, glow = 0) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow });
  const [W, H, T] = B.torso;
  const front = -T / 2 - 0.006;

  // Beine
  const legAt = (x, a) => chain(hip, translate(x, 0.76, 0), rotX(a), translate(0, -0.38, 0));
  box(legAt(-B.legX, pose.legL), [B.leg[0], 0.76, B.leg[1]], col.bottom);
  box(legAt(B.legX, pose.legR), [B.leg[0], 0.76, B.leg[1]], col.bottom);

  // Rumpf und Oberteil
  const torso = chain(upper, translate(0, 1.06, 0));
  const top = st.top;
  if (top === 'pulli') {
    box(torso, [W + 0.04, H + 0.02, T + 0.04], col.top);
    box(chain(upper, translate(0, 0.78, 0)), [W + 0.07, 0.08, T + 0.07], shade(col.top, 0.8));
    box(chain(upper, translate(0, 1.38, 0)), [0.3, 0.07, 0.22], shade(col.top, 0.8));
  } else {
    box(torso, [W, H, T], col.top);
  }
  if (top === 'latzhose') {
    box(chain(upper, translate(0, 0.98, front)), [W * 0.66, 0.36, 0.02], col.bottom);
    for (const sx of [-1, 1]) box(chain(upper, translate(sx * W * 0.26, 1.24, front)), [0.06, 0.22, 0.02], col.bottom);
    for (const sx of [-1, 1]) box(chain(upper, translate(sx * W * 0.26, 1.13, front - 0.006)), [0.05, 0.05, 0.02], [0.98, 0.84, 0.36]);
    box(chain(upper, translate(0, 0.8, 0)), [W + 0.02, 0.11, T + 0.02], col.bottom);
  } else if (top === 'kleid') {
    box(chain(upper, translate(0, 0.62, 0)), [W + 0.14, 0.34, T + 0.14], col.top);
    box(chain(upper, translate(0, 0.47, 0)), [W + 0.18, 0.06, T + 0.18], shade(col.top, 0.82));
    box(chain(upper, translate(0, 0.81, 0)), [W + 0.02, 0.05, T + 0.02], CREAM);
  } else if (top === 'jacke') {
    box(chain(upper, translate(0, 1.05, front)), [0.14, 0.58, 0.02], CREAM);
    for (const sx of [-1, 1]) {
      box(chain(upper, translate(sx * 0.1, 1.27, front - 0.004)), [0.07, 0.16, 0.02], shade(col.top, 0.78));
      box(chain(upper, translate(sx * W * 0.3, 0.88, front)), [0.11, 0.08, 0.02], shade(col.top, 0.78));
    }
    box(chain(upper, translate(0, 0.74, 0)), [W + 0.04, 0.07, T + 0.04], shade(col.top, 0.85));
  }

  // Arme mit Händen; kurze Ärmel bei Latzhose und Kleid
  const short = top === 'latzhose' || top === 'kleid';
  const armAt = (side, a, b) => chain(upper, translate(side * B.shoulder, 1.33, 0), rotX(a), rotZ(side * b));
  const arm = (side, a, b) => {
    const at = armAt(side, a, b);
    const aw = B.arm;
    if (short) {
      box(chain(at, translate(0, -0.13, 0)), [aw + 0.01, 0.27, aw + 0.03], col.top);
      box(chain(at, translate(0, -0.42, 0)), [aw * 0.9, 0.33, aw * 0.95 + 0.02], col.skin);
    } else {
      box(chain(at, translate(0, -0.27, 0)), [aw, 0.6, aw + 0.02], col.top);
      if (top === 'pulli' || top === 'jacke') box(chain(at, translate(0, -0.52, 0)), [aw + 0.02, 0.07, aw + 0.04], shade(col.top, 0.8));
    }
    box(chain(at, translate(0, -0.6, 0)), [aw - 0.01, 0.1, aw + 0.01], col.skin);
    return at;
  };
  arm(-1, pose.armL0, pose.armL1);
  const rightArm = arm(1, pose.armR0, pose.armR1);
  if (want.thumb) box(chain(rightArm, translate(0, -0.6, -0.12)), [0.06, 0.06, 0.15].map((v) => v * Math.max(0.01, k)), col.skin);
  if (want.palm || want.point || thread) box(chain(rightArm, translate(0, -0.69, 0)), [B.arm - 0.04, 0.1, B.arm - 0.02], col.skin);

  // gehaltener Gegenstand aus ITEMS: kleiner Beutel mit abgebundenem Hals und heller Schnur
  const item = holding ? itemDef(actor.held) : null;
  if (item) {
    const c = [item.color[0] / 255, item.color[1] / 255, item.color[2] / 255];
    box(chain(rightArm, translate(0, -0.82, -0.07)), [0.21, 0.19, 0.2], c);
    box(chain(rightArm, translate(0, -0.71, -0.07)), [0.11, 0.05, 0.11], shade(c, 0.72));
    box(chain(rightArm, translate(0, -0.69, -0.07)), [0.14, 0.022, 0.14], CREAM);
    box(chain(rightArm, translate(0, -0.66, -0.07)), [0.15, 0.035, 0.15], shade(c, 0.85));
  } else if (holding) {
    // gehaltener Block
    const idx = blocks?.index?.[actor.held];
    const def = idx !== undefined ? blocks.list[idx] : null;
    const c = def?.color ? [def.color[0] / 255, def.color[1] / 255, def.color[2] / 255] : [0.8, 0.8, 0.8];
    box(chain(rightArm, translate(0, -0.7, -0.08)), [0.24, 0.24, 0.24], c, def?.light > 0 ? 1 : 0);
  }
  // Lichtband von der Fingerspitze zum Ziel
  if (thread) {
    const tip = chain(rightArm, translate(0, -0.75, 0));
    parts.push(...threadParts([tip[12], tip[13], tip[14]], thread, slotColor(actor.slot), { time, eye }));
  }

  // Kopf mit Gesicht und Frisur
  const look = clamp((Number(actor?.pitch) || 0) * 0.5, -0.6, 0.6);
  const head = chain(upper, translate(0, 1.38, 0), rotX(clamp(look + pose.head, -0.8, 0.8)));
  const hb = (x, y, z, size, color) => box(chain(head, translate(x, y, z)), size, color);
  hb(0, 0.21, 0, [0.42, 0.42, 0.42], col.skin);                                      // Kopf: oben bei 1,80
  const laughing = !!want.laugh && k > 0.5;
  const eyeH = laughing ? 0.035 : 0.08;
  hb(-0.09, laughing ? 0.26 : 0.24, -0.212, [0.07, eyeH, 0.02], col.eyes);            // Augen nach vorn (−Z)
  hb(0.09, laughing ? 0.26 : 0.24, -0.212, [0.07, eyeH, 0.02], col.eyes);
  if (laughing) {
    hb(0, 0.1, -0.212, [0.16, 0.09, 0.02], [0.62, 0.22, 0.27]);                       // offener, lachender Mund
    hb(0, 0.135, -0.214, [0.12, 0.025, 0.02], [0.98, 0.96, 0.94]);
  } else {
    hb(0, 0.11, -0.212, [0.14, 0.03, 0.02], MOUTH);                                   // Lächeln
    hb(-0.08, 0.13, -0.212, [0.03, 0.03, 0.02], MOUTH);
    hb(0.08, 0.13, -0.212, [0.03, 0.03, 0.02], MOUTH);
  }
  hairParts(st.hair, col, hb);

  // Herz über dem Kopf
  if (want.heart && k > 0) {
    const rise = 2.02 + Math.min(age, 1.2) * 0.12 + 0.04 * Math.sin(age * 4);
    const pop = k * (1 + 0.18 * Math.sin(age * 9) * Math.exp(-age * 1.5));
    const px = 0.075 * pop;
    const hm = chain(root, translate(0, rise, 0));
    HEART_ROWS.forEach((row, r) => {
      for (const [c0, n] of row) parts.push({ m: chain(hm, translate((c0 + (n - 1) / 2) * px, -r * px, 0), scale(n * px, px, px * 1.6)), color: HEART, glow: 1 });
    });
    parts.push({ m: chain(hm, translate(-1 * px, 0.05 * pop, -px), scale(px * 0.6, px * 0.6, px * 0.4)), color: [1, 0.92, 0.95], glow: 1 });
  }
  // Leuchtpunkt am Ziel von „Schau hier!“
  if (g?.kind === 'look' && Array.isArray(g.target)) parts.push(...beaconParts(g.target, col.top, { time, eye }));
  return parts;
}

/** Frisuren im Kopfraum (Kopf 0,42 groß, Mitte bei y = 0,21, vorn ist −Z). */
function hairParts(kind, col, hb) {
  const c = col.hair;
  switch (kind) {
    case 'kurz':
      hb(0, 0.4, 0.03, [0.45, 0.1, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.3, 0.08], c);
      return;
    case 'bob':
      hb(0, 0.4, 0.02, [0.46, 0.11, 0.47], c);
      hb(0, 0.24, 0.2, [0.46, 0.38, 0.09], c);
      hb(-0.218, 0.24, 0.02, [0.05, 0.34, 0.42], c);
      hb(0.218, 0.24, 0.02, [0.05, 0.34, 0.42], c);
      hb(0, 0.355, -0.214, [0.42, 0.08, 0.03], c);
      return;
    case 'lang':
      hb(0, 0.4, 0.03, [0.46, 0.11, 0.47], c);
      hb(0, 0.1, 0.215, [0.47, 0.66, 0.09], c);
      hb(-0.222, 0.18, 0.06, [0.05, 0.5, 0.32], c);
      hb(0.222, 0.18, 0.06, [0.05, 0.5, 0.32], c);
      hb(-0.07, 0.36, -0.214, [0.28, 0.07, 0.03], c);
      return;
    case 'zopf':
      hb(0, 0.4, 0.03, [0.45, 0.1, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.3, 0.08], c);
      hb(0, 0.14, 0.27, [0.13, 0.13, 0.12], c);
      hb(0, 0.01, 0.29, [0.11, 0.13, 0.11], c);
      hb(0, -0.11, 0.3, [0.07, 0.05, 0.07], col.top);
      hb(0, -0.19, 0.3, [0.1, 0.12, 0.1], c);
      return;
    case 'locken':
      hb(0, 0.41, 0.02, [0.48, 0.12, 0.48], c);
      for (const [x, y, z] of [[-0.16, 0.47, -0.12], [0.16, 0.47, -0.12], [-0.16, 0.47, 0.14], [0.16, 0.47, 0.14], [0, 0.5, 0.02],
        [-0.25, 0.3, 0.08], [0.25, 0.3, 0.08], [-0.24, 0.16, 0.14], [0.24, 0.16, 0.14]]) hb(x, y, z, [0.16, 0.15, 0.16], c);
      hb(0, 0.24, 0.22, [0.5, 0.38, 0.12], c);
      return;
    case 'dutt':
      hb(0, 0.4, 0.03, [0.45, 0.09, 0.46], c);
      hb(0, 0.3, 0.2, [0.45, 0.28, 0.08], c);
      hb(0, 0.5, 0.11, [0.2, 0.15, 0.2], c);
      hb(0, 0.44, 0.11, [0.22, 0.03, 0.22], col.top);
      return;
    case 'kappe':
      hb(0, 0.27, 0.2, [0.45, 0.2, 0.07], c);
      hb(0, 0.42, 0.02, [0.47, 0.13, 0.47], col.top);
      hb(0, 0.37, -0.3, [0.4, 0.03, 0.2], shade(col.top, 0.8));
      hb(0, 0.495, 0.02, [0.06, 0.03, 0.06], CREAM);
      return;
    default:                                                                   // glatze: keine Haare
  }
}

/** Farben der Ankermarken je Art (0–1), unbekannte Arten weiß. */
export const ANCHOR_COLORS = Object.freeze({
  spawn: Object.freeze([0.2, 0.86, 1]),       // Startplatz: Himmelblau
  door: Object.freeze([1, 0.6, 0.12]),        // Tür: Orange
  path: Object.freeze([1, 0.32, 0.86]),       // Weg: Magenta
});
const SEAM = [0.06, 0.05, 0.08];
const THEIRS = [1, 0.55, 0.78];

/** Ankerfähnchen: dunkler Pfosten mit farbigen Ringen, Fahne mit dunklem Saum, Bodenrahmen farbig mit dunkler Außenkante. */
function anchorParts(mark) {
  const [x, y, z] = mark.pos;
  const color = ANCHOR_COLORS[mark.anchorKind] || [1, 1, 1];
  const big = mark.active ? 1.25 : 1;
  const parts = [];
  const box = (cx, cy, cz, sx, sy, sz, c) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color: c, glow: 1 });
  // Bodenrahmen: farbige Leisten innen, dunkle Leisten direkt außen daneben (nicht umschließend, beide sichtbar)
  for (const [w, c, t] of [[0.84, color, 0.07], [0.98, SEAM, 0.05]]) {
    const lo = 0.5 - w / 2, hi = 0.5 + w / 2;
    for (const zz of [lo, hi]) box(0.5, 0.03, zz, w + t, 0.04, t, c);
    for (const xx of [lo, hi]) box(xx, 0.03, 0.5, t, 0.04, w + t, c);
  }
  // Pfosten mit Ringen
  const top = 1.5 * big;
  box(0.5, top / 2, 0.5, 0.08, top, 0.08, SEAM);
  for (let i = 0; i < 3; i++) box(0.5, 0.25 + i * 0.45 * big, 0.5, 0.13, 0.16, 0.13, color);
  // Fahne zur +x-Seite: dunkle Platte etwas größer und dünner, die farbige ragt vorn und hinten heraus
  const fw = 0.5 * big, fh = 0.32 * big;
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw + 0.06, fh + 0.06, 0.025, SEAM);
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw, fh, 0.06, color);
  if (mark.active) box(0.5, top + 0.08, 0.5, 0.18, 0.16, 0.18, [1, 1, 1]);
  return parts;
}

/** Bauvorschlag: durchscheinender Block in seiner Farbe; eigener mit vollem weißem Rahmen, fremder mit rosa Eckwinkeln. */
function ghostParts(mark, blocks) {
  const [x, y, z] = mark.pos;
  const idx = blocks?.index?.[mark.blockId];
  const def = idx !== undefined ? blocks.list[idx] : null;
  const color = def?.color ? [def.color[0] / 255, def.color[1] / 255, def.color[2] / 255] : [0.8, 0.8, 0.8];
  const parts = [{ m: chain(translate(x + 0.5, y + 0.5, z + 0.5), scale(0.94, 0.94, 0.94)), color, glow: 0.35, alpha: mark.mine ? 0.5 : 0.36 }];
  const t = 0.04, lo = 0.02, hi = 0.98, len = hi - lo;
  const bar = (cx, cy, cz, sx, sy, sz, c) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color: c, glow: 1 });
  if (mark.mine) {
    for (const a of [lo, hi]) {
      for (const b of [lo, hi]) {
        bar(0.5, a, b, len, t, t, [1, 1, 1]);
        bar(a, 0.5, b, t, len, t, [1, 1, 1]);
        bar(a, b, 0.5, t, t, len, [1, 1, 1]);
      }
    }
    return parts;
  }
  const arm = 0.24;
  for (const cx of [lo, hi]) {
    for (const cy of [lo, hi]) {
      for (const cz of [lo, hi]) {
        const dx = cx < 0.5 ? 1 : -1, dy = cy < 0.5 ? 1 : -1, dz = cz < 0.5 ? 1 : -1;
        bar(cx + dx * arm / 2, cy, cz, arm, t * 1.4, t * 1.4, THEIRS);
        bar(cx, cy + dy * arm / 2, cz, t * 1.4, arm, t * 1.4, THEIRS);
        bar(cx, cy, cz + dz * arm / 2, t * 1.4, t * 1.4, arm, THEIRS);
      }
    }
  }
  return parts;
}

/** Farbe eines Platzes: Oberteilfarbe seiner Vorgabefigur. */
const slotColor = (slot) => (DEFAULT_LOOKS[slot] ? colorOf('topColor', DEFAULT_LOOKS[slot].topColor) : [1, 1, 1]);

const GOLD = [1, 0.8, 0.3];
const SPARK = [1, 0.9, 0.56];
const GOAL = [1, 0.97, 0.88];
const GOAL_HALO = [1, 0.9, 0.66];

/** Beleuchtetes Saatgut: goldene Hülle knapp um die Zelle, langsam atmend, dazu aufsteigende Funken ringsum. */
function litParts(mark, time) {
  const [x, y, z] = mark.pos;
  const cx = x + 0.5, cy = y + 0.5, cz = z + 0.5;
  const breathe = 0.5 + 0.5 * Math.sin(time * 2.4);
  const parts = [
    { m: chain(translate(cx, cy, cz), scale(1.08, 1.08, 1.08)), color: GOLD, glow: 1, alpha: 0.15 + 0.08 * breathe, add: true },
    { m: chain(translate(cx, cy, cz), scale(1.2, 1.2, 1.2)), color: GOLD, glow: 1, alpha: 0.06 + 0.04 * breathe, add: true },
  ];
  for (let k = 0; k < 8; k += 1) {
    const rise = ((time * 0.3 + k * 0.37) % 1 + 1) % 1;
    const a = time * 0.7 + k * (Math.PI / 4);
    const r = 0.62 + 0.08 * Math.sin(time + k);
    const tw = Math.abs(Math.sin(time * 3 + k * 1.7));
    const s = 0.055 + 0.03 * tw;
    parts.push({
      m: chain(translate(cx + Math.cos(a) * r, y + 0.1 + rise * 1.1, cz + Math.sin(a) * r), rotY(a), rotX(0.6155), rotZ(Math.PI / 4), scale(s, s, s)),
      color: SPARK, glow: 1, alpha: (0.35 + 0.6 * tw) * Math.sin(Math.PI * rise), add: true,
    });
  }
  return parts;
}

/** Ziel des Schritts: ruhiger Leuchtstein (Spitzen oben und unten), atmender Hof, kurzer Strahl nach unten; durch Wände. */
function goalParts(mark, time, eye) {
  const [x, y, z] = mark.pos;
  const dist = eye ? Math.hypot(eye[0] - x, eye[1] - y, eye[2] - z) : 6;
  const s = clamp(dist * 0.028, 0.2, 2.2);
  const breathe = 0.5 + 0.5 * Math.sin(time * 1.6);
  const gem = (k, color, alpha) => ({ m: chain(translate(x, y, z), scale(1, 1.7, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * k, s * k, s * k)), color, glow: 1, alpha, xray: true });
  const beam = Math.min(1.1, Math.max(0.3, s * 3));
  return [
    gem(0.62, GOAL, 1),
    gem(0.3, [1, 1, 1], 1),
    // Hof additiv in zwei Lagen: leuchtet auf dunklen Wänden, statt als graue Kachel zu erscheinen
    { m: chain(translate(x, y, z), scale(1, 1.25, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * 1.1, s * 1.1, s * 1.1)), color: GOAL_HALO, glow: 1, alpha: 0.14 + 0.06 * breathe, xray: true, add: true },
    { m: chain(translate(x, y, z), scale(1, 1.25, 1), rotX(0.6155), rotZ(Math.PI / 4), scale(s * 1.9, s * 1.9, s * 1.9)), color: GOAL_HALO, glow: 1, alpha: 0.05 + 0.03 * breathe, xray: true, add: true },
    { m: chain(translate(x, y - beam / 2 - s * 0.5, z), scale(s * 0.12, beam, s * 0.12)), color: GOAL_HALO, glow: 1, alpha: 0.5, xray: true, add: true },
  ];
}

/** Marken: Zielrahmen, Anker, Bauvorschläge, Leuchtpunkte, beleuchtetes Saatgut und Ziel. Siehe Kopfkommentar. */
export function markParts(mark, { blocks = null, time = 0, eye = null } = {}) {
  if (mark?.kind === 'lit' && point3(mark.pos)) return litParts(mark, time);
  if (mark?.kind === 'goal' && point3(mark.pos)) return goalParts(mark, time, eye);
  if (mark?.kind === 'anchor' && Array.isArray(mark.pos)) return anchorParts(mark);
  if (mark?.kind === 'ghost' && Array.isArray(mark.pos)) return ghostParts(mark, blocks);
  if (mark?.kind === 'beacon' && Array.isArray(mark.pos)) return beaconParts(mark.pos, slotColor(mark.slot), { time, eye });
  const [x, y, z] = mark?.pos || [0, 0, 0];
  const color = mark?.kind === 'adjacent' ? [1, 0.86, 0.35] : [1, 1, 1];
  const t = 0.045, lo = -0.012, hi = 1.012, mid = 0.5, len = hi - lo;
  const parts = [];
  const bar = (cx, cy, cz, sx, sy, sz) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color, glow: 1 });
  for (const a of [lo, hi]) {
    for (const b of [lo, hi]) {
      bar(mid, a, b, len, t, t);       // entlang x
      bar(a, mid, b, t, len, t);       // entlang y
      bar(a, b, mid, t, t, len);       // entlang z
    }
  }
  return parts;
}

// ---------- Zeichenschicht ----------
const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat4 uViewProj, uModel;
out vec3 vNor; out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  gl_Position = uViewProj * w;
}`;
const FS = `#version 300 es
precision mediump float;
in vec3 vNor; in vec3 vWorld;
uniform vec3 uColor, uFog, uEye, uAmb;
uniform float uGlow, uAlpha, uFogNear, uFogFar, uFogMax, uAdd;
uniform vec4 uLP[4];
uniform float uLS[4];
uniform int uLN;
out vec4 o;
const vec3 WARM = vec3(1.0, 0.84, 0.6);
void main() {
  vec3 n = normalize(vNor);
  float shade = 0.62 + 0.38 * max(dot(n, normalize(vec3(0.35, 1.0, 0.55))), 0.0) + 0.08 * n.y;
  vec3 light = uAmb;
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 d = uLP[i].xyz - vWorld;
    float len = length(d);
    float f = clamp(1.0 - len / uLP[i].w, 0.0, 1.0);
    float lam = 0.7 + 0.3 * max(dot(n, d / max(len, 0.001)), 0.0);
    light = max(light, WARM * (uLS[i] * f * (2.0 - f) * lam));
  }
  vec3 c = mix(uColor * shade * light, uColor, uGlow);
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uEye)) * uFogMax;
  // additiv Leuchtendes verblasst im Dunst, statt Dunstfarbe aufzuaddieren
  o = uAdd > 0.5 ? vec4(c, uAlpha * (1.0 - f)) : vec4(mix(c, uFog, f), uAlpha);
}`;

// Einheitswürfel −0,5…0,5 mit Flächennormalen: 24 Ecken, 36 Indizes
function cube() {
  const pos = [], nor = [], idx = [];
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  for (const [a, s] of faces) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const base = pos.length / 3;
    const corners = s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]];
    for (const [cu, cv] of corners) {
      const p = [0, 0, 0];
      p[a] = 0.5 * s; p[u] = 0.5 * cu; p[v] = 0.5 * cv;
      const n = [0, 0, 0]; n[a] = s;
      pos.push(...p); nor.push(...n);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

const NO_LIGHTS = new Float32Array(16);
const NO_STRENGTH = new Float32Array(4);

export function createBoxLayer(gl) {
  let g = null;                         // GPU-Handles: { prog, vao, vbo, ibo, u }
  let live = 0;
  const motion = new Map();             // id → { x, z, t, phase, speed }
  const geo = cube();

  function build(ctx) {
    gl = ctx;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Figuren-Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`Figuren-Programm: ${gl.getProgramInfoLog(prog)}`);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const data = new Float32Array(geo.pos.length * 2);
    for (let i = 0; i < geo.pos.length / 3; i += 1) data.set([...geo.pos.subarray(i * 3, i * 3 + 3), ...geo.nor.subarray(i * 3, i * 3 + 3)], i * 6);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    const u = {};
    for (const name of ['uViewProj', 'uModel', 'uColor', 'uFog', 'uEye', 'uAmb', 'uGlow', 'uAlpha', 'uFogNear', 'uFogFar', 'uFogMax', 'uLP', 'uLS', 'uLN', 'uAdd']) u[name] = gl.getUniformLocation(prog, name);
    g = { prog, vao, vbo, ibo, u };
    live = 4;
  }
  build(gl);

  function begin(frame) {
    gl.useProgram(g.prog);
    gl.bindVertexArray(g.vao);
    gl.uniformMatrix4fv(g.u.uViewProj, false, frame.viewProj);
    gl.uniform3fv(g.u.uFog, frame.fog);
    gl.uniform3fv(g.u.uEye, frame.eye);
    gl.uniform3fv(g.u.uAmb, frame.amb || [1, 1, 1]);
    gl.uniform1f(g.u.uFogNear, frame.fogNear);
    gl.uniform1f(g.u.uFogFar, frame.fogFar);
    gl.uniform1f(g.u.uFogMax, frame.fogMax);
    gl.uniform4fv(g.u.uLP, frame.lights || NO_LIGHTS);
    gl.uniform1fv(g.u.uLS, frame.strengths || NO_STRENGTH);
    gl.uniform1i(g.u.uLN, frame.lightCount | 0);
    gl.uniform1f(g.u.uAdd, 0);
  }
  function each(parts) {
    for (const part of parts) {
      gl.uniformMatrix4fv(g.u.uModel, false, part.m);
      gl.uniform3fv(g.u.uColor, part.color);
      gl.uniform1f(g.u.uGlow, part.glow || 0);
      gl.uniform1f(g.u.uAlpha, part.alpha ?? 1);
      gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    }
    return parts.length * 12;
  }

  return {
    /** → Zahl der gezeichneten Dreiecke */
    drawActors(actors, frame, now) {
      if (!g || !actors?.length) return 0;
      begin(frame);
      let tris = 0;
      const seen = new Set();
      for (const a of actors) {
        if (!a?.pos) continue;
        if (a.hidden) {                              // hidden: nicht zeichnen, bleibt aber Partnerin einer Umarmung (Ich-Sicht)
          if (a.thread && frame.later) frame.later.push(...actorParts(a, { time: now, eye: frame.eye, view: frame.view || null }));
          continue;
        }
        const id = a.id ?? a.slot;
        seen.add(id);
        let st = motion.get(id);
        if (!st) { st = { x: a.pos[0], z: a.pos[2], t: now, phase: 0, speed: 0 }; motion.set(id, st); }
        const dt = Math.min(0.25, Math.max(0, now - st.t));
        if (dt > 0) {
          const v = Math.hypot(a.pos[0] - st.x, a.pos[2] - st.z) / dt;
          st.speed += (Math.min(v, 6) - st.speed) * Math.min(1, dt * 10);
          st.phase += dt * (4 + st.speed * 1.6);
          st.x = a.pos[0]; st.z = a.pos[2]; st.t = now;
        }
        const partner = a.gesture?.with ? actors.find((b) => b?.id === a.gesture.with)?.pos || null : null;
        const parts = actorParts(a, { swing: Math.sin(st.phase) * Math.min(1, st.speed / 3), time: now, partner, blocks: frame.blocks, eye: frame.eye });
        const solid = [];
        for (const part of parts) {
          if ((part.alpha ?? 1) < 1 || part.xray || part.add) { if (frame.later) frame.later.push(part); } else solid.push(part);
        }
        gl.uniform3fv(g.u.uAmb, frame.ambAt ? frame.ambAt(a.pos) : frame.amb || [1, 1, 1]);
        tris += each(frame.later ? solid : parts);
      }
      for (const id of motion.keys()) if (!seen.has(id)) motion.delete(id);
      gl.bindVertexArray(null);
      return tris;
    },
    /** add: true zeichnet als additives Leuchten (Mischung setzt der Aufrufer), Dunst blendet dann aus statt einzufärben. */
    drawBoxes(parts, frame, { add = false } = {}) {
      if (!g || !parts?.length) return 0;
      begin(frame);
      if (add) gl.uniform1f(g.u.uAdd, 1);
      const tris = each(parts);
      gl.bindVertexArray(null);
      return tris;
    },
    restore(ctx) { g = null; live = 0; build(ctx); },
    lose() { g = null; live = 0; },
    dispose() {
      if (!g) return;
      try {
        gl.deleteProgram(g.prog); gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vbo); gl.deleteBuffer(g.ibo);
      } catch { /* Kontext schon fort */ }
      g = null;
      live = 0;
      motion.clear();
    },
    objects: () => live,
  };
}
