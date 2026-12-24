// shots.js — Glimmertal: Kameraeinstellungen einer Szene. Vertrag: technik.md 17.4.
//
// Rein: importiert nur cast.js. Jede Einstellung ist eine Funktion der Zeit seit ihrem Beginn. Abstand, Bildwinkel und Seite ergeben sich aus
// den Figuren und dem Seitenverhältnis der Fläche, damit das Motiv im Hoch- und im Querformat im Bild bleibt.
//
// shotCamera(shot, u, env) → { eye, target, yaw, pitch, fovY }
//   shot  Einstellung aus der Szene (scene/format.js · SHOTS), dazu memo = {} für vorab gerechnete Werte und span = Dauer in Sekunden
//   u     Sekunden seit dem Beginn der Einstellung
//   env   { aspect, reduced, raycast(o, d, max) oder null, blocked(x, y, z) → Zelle verdeckt die Kamera,
//           at(u) → { point(stelle), look(stelle), fig(id) → { pos, yaw, height } oder null, figs: [{ id, pos, height }…] },
//           settled  dasselbe zum Ende der Einstellung (Blickrichtungen der Figuren) }
// shotTime(shot, last) → Sekunden oder null    eigene Dauer; null: hält, bis der Abschnitt endet
// mixCamera(a, b, k) · lookAt(eye, target) → { yaw, pitch } · fitFov(fov, aspect, hmin) · easeOf(name, k)
// inFrame(cam, aspect, p) → { x, y, depth }    Bildkoordinaten −1…1 eines Weltpunkts, für Prüfungen. cam.shift zählt mit
// roomOf({ width, height, left, right }, asks) → { side, aspect, shift }    Platz für das Bild neben dem Text, in CSS-Pixeln der Fläche
//   side    null: Textfeld unten · { text, answers }: niedrige Fläche (Handy quer), Text und Knöpfe stehen in Spalten dieser Breite am Rand
//   aspect  Seitenverhältnis, für das die Einstellungen rechnen: das des freien Teils
//   shift   Bildmitte der Kamera in Bildkoordinaten (0 Mitte, −0,4 weiter links), solange Text zu sehen ist. asks: Abschnitt mit Entscheidung
//
// Freie Sicht: Verdeckt ein Block das Motiv, prüft jede Gesprächseinstellung erst die andere Seite, dann eine höhere Stelle und rückt sonst
// heran. Einstellungen mit festen Stellen rücken heran, wenn sie auf eine Figur blicken. Das Auge steckt nie in einem Block. free: true
// schaltet das Heranrücken für eine Einstellung ab. Umkreisen sucht vorher einen freien Bogen.

import { curveOf, pathAt, smooth, turn } from './cast.js';

const DEG = Math.PI / 180;
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (v) => Math.hypot(v[0], v[1], v[2]);
const mix = (a, b, k) => a + (b - a) * k;
const mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
/** Blickrichtung wie render/camera.js: yaw 0 schaut nach −Z, positives yaw dreht nach links. */
const ahead = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
const PORTRAIT = 0.8;
const LOW = 460, BROAD = 560;            // niedriger und breiter: Handy quer. Unter dem Text bliebe dort kaum Bild, er steht deshalb daneben
const EDGE = 8;                          // Abstand der Spalten zum Rand und zum Bild
const FACE = 0.86;                       // Gesicht als Anteil der Figurhöhe

export function easeOf(name, k) {
  const x = Math.max(0, Math.min(1, k));
  if (name === 'gleich') return x;
  if (name === 'an') return x * x;
  if (name === 'aus') return 1 - (1 - x) * (1 - x);
  return smooth(x);
}
export function lookAt(eye, target) {
  const d = sub(target, eye), l = len(d);
  if (l < 1e-6) return { yaw: 0, pitch: 0 };
  return { yaw: Math.atan2(-d[0], -d[2]), pitch: Math.max(-1.5, Math.min(1.5, Math.asin(d[1] / l))) };
}
/** Bildwinkel, der im Hochformat waagerecht wenigstens hmin zeigt. */
export const fitFov = (fov, aspect, hmin) => Math.min(1.75, Math.max(fov, 2 * Math.atan(Math.tan(hmin / 2) / aspect)));
const between = (lo, v, hi) => Math.round(Math.max(lo, Math.min(hi, v)));
export function roomOf({ width, height, left = 0, right = 0 }, asks = false) {
  const whole = { side: null, aspect: Math.max(0.3, width / Math.max(1, height)), shift: 0 };
  if (!(height <= LOW && width >= BROAD)) return whole;
  const text = asks ? between(220, width * 0.32, 290) : between(264, width * 0.39, 330), answers = asks ? between(180, width * 0.26, 240) : 0;
  const from = asks ? left + EDGE + text + EDGE : 0, to = width - right - EDGE - (asks ? answers : text) - EDGE;
  return { side: { text, answers }, aspect: (to - from) / height, shift: (from + to) / width - 1 };
}
export function mixCamera(a, b, k) {
  return {
    eye: mix3(a.eye, b.eye, k), target: mix3(a.target ?? b.target, b.target ?? a.target, k),
    yaw: a.yaw + turn(a.yaw, b.yaw) * k, pitch: mix(a.pitch, b.pitch, k), fovY: mix(a.fovY, b.fovY, k), shift: mix(a.shift ?? 0, b.shift ?? 0, k),
  };
}
export function inFrame(cam, aspect, p) {
  const d = sub(p, cam.eye), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
  const f = [-sy * cp, sp, -cy * cp], r = [cy, 0, -sy], u = [sp * sy, cp, sp * cy];
  const depth = d[0] * f[0] + d[1] * f[1] + d[2] * f[2], h = Math.tan(cam.fovY / 2);
  return { x: (d[0] * r[0] + d[2] * r[2]) / (depth * h * aspect) + (cam.shift ?? 0), y: (d[0] * u[0] + d[1] * u[1] + d[2] * u[2]) / (depth * h), depth };
}

const DEFAULT_TIME = { fahrt: 4, umkreisen: 5 };
export function shotTime(shot, last = true) {
  if (Number.isFinite(shot.time)) return shot.time;
  return DEFAULT_TIME[shot.shot] ?? (last ? null : 2.5);
}

// ---------- Freie Sicht ----------
const GAP = 0.35;
/** Anteil der Strecke Motiv → Auge, der frei ist (0…1). */
function freeShare(env, target, eye) {
  if (!env.raycast) return 1;
  const d = sub(eye, target), l = len(d);
  if (l < 0.05) return 1;
  const hit = env.raycast(target, d, l + GAP);
  if (!hit || hit.distance >= l + GAP) return 1;
  return hit.distance <= 0 ? 0 : Math.max(0, Math.min(1, (hit.distance - GAP) / l));
}
/** Schiebt das Auge zum Motiv, bis es samt etwas Abstand frei steht. */
function unblock(env, eye, target) {
  if (!env.blocked) return eye;
  const free = (p) => {
    for (const [x, y, z] of [[0, 0, 0], [0.22, 0, 0], [-0.22, 0, 0], [0, 0.22, 0], [0, -0.22, 0], [0, 0, 0.22], [0, 0, -0.22]]) if (env.blocked(Math.floor(p[0] + x), Math.floor(p[1] + y), Math.floor(p[2] + z))) return false;
    return true;
  };
  if (free(eye)) return eye;
  const d = sub(target, eye), l = len(d);
  for (let s = 0.2; s < l - 0.6; s += 0.2) { const p = add(eye, d, s / l); if (free(p)) return p; }
  for (let up = 0.5; up <= 8; up += 0.5) { const p = add(eye, [0, up, 0]); if (free(p)) return p; }
  return eye;
}
/** Steht eine andere Figur auf der Sichtlinie oder dicht vor dem Auge? Große Figuren (Wächter) nehmen entsprechend mehr Platz ein. */
const crossed = (figs, skip, eye, target) => figs.some((f) => {
  if (skip.includes(f.id)) return false;
  const d = sub(target, eye), l = len(d) || 1, wide = 0.32 * (f.height / 1.8) ** 1.6 + 0.2;
  if (Math.hypot(eye[0] - f.pos[0], eye[2] - f.pos[2]) < wide + 0.45 && eye[1] > f.pos[1] - 0.3 && eye[1] < f.pos[1] + f.height + 0.3) return true;
  return [0.35, 0.6, 0.88].some((part) => {
    const h = [f.pos[0], f.pos[1] + f.height * part, f.pos[2]];
    const s = Math.max(0, Math.min(1, ((h[0] - eye[0]) * d[0] + (h[1] - eye[1]) * d[1] + (h[2] - eye[2]) * d[2]) / (l * l)));
    return s > 0.02 && s < 0.95 && len(sub(h, add(eye, d, s))) < wide;
  });
});

/** Beste von mehreren Stellen: die erste mit freier Sicht auf alle Motive, sonst die mit der längsten freien Strecke. */
function choose(env, list, subjects, figs = [], skip = [], pairs = null) {
  let best = null;
  for (const [i, c] of list.entries()) {
    const share = Math.min(...subjects(c).map((s) => freeShare(env, s, c.eye)));
    const score = share - (subjects(c).some((s) => crossed(figs, skip, c.eye, s)) ? 0.4 : 0) - (pairs ? pairs(c).filter(([id, s]) => crossed(figs, [id], c.eye, s)).length * 0.12 : 0) - i * 0.001;
    if (share >= 0.999 && score > 0.9) return { index: i, share: 1 };
    if (!best || score > best.score) best = { index: i, share, score };
  }
  return best;
}

// ---------- Einstellungen ----------
/** Gesprächseinstellungen liefern eine Liste möglicher Stellen; welche gilt, entscheidet der Beginn der Einstellung. */
const TALK = {
  nah(shot, now, env) {
    const f = now.fig(shot.on);
    if (!f) return null;
    const k = f.height / 1.8, tall = env.aspect < PORTRAIT, fov = tall ? 0.95 : 0.72, tan = Math.tan(fov / 2);
    const face = [f.pos[0], f.pos[1] + f.height * FACE, f.pos[2]];
    const dist = shot.distance ?? Math.max(0.8 * k / tan, (tall ? 0.56 : 0.66) * k / (tan * env.aspect));
    const yaw = env.settled.fig(shot.on)?.yaw ?? f.yaw;
    const view = (side, up, swing) => {
      const dir = ahead(yaw + side * swing), eye = add(face, [dir[0] * dist, (shot.height ?? 0.06) * k + up, dir[2] * dist]);
      return { eye, target: [face[0], face[1] - dist * tan * 0.26, face[2]], fovY: fov, face };
    };
    const s = shot.side === 'links' ? 1 : -1;
    return { list: [view(s, 0, 0.45), view(-s, 0, 0.45), view(s, 0, 0.95), view(-s, 0, 0.95), view(s, 0.9, 0.3), view(-s, 1.3, 0.2)], subjects: (c) => [c.face], skip: [shot.on], floor: 0.95 * k };
  },
  schulter(shot, now, env) {
    const a = now.fig(shot.from), b = now.fig(shot.on);
    if (!a || !b) return null;
    const tall = env.aspect < PORTRAIT, fov = tall ? 1.1 : 0.82, tan = Math.tan(fov / 2);
    const from = [a.pos[0], a.pos[1] + a.height * 0.9, a.pos[2]], on = [b.pos[0], b.pos[1] + b.height * (b.height > 2.2 ? 0.72 : FACE), b.pos[2]];
    const flat = Math.hypot(on[0] - from[0], on[2] - from[2]) || 1;
    const dir = [(on[0] - from[0]) / flat, 0, (on[2] - from[2]) / flat], side = [-dir[2], 0, dir[0]];
    // Stehen die beiden dicht voreinander, schwenkt das Auge weiter zur Seite: Sonst verdeckt der Kopf vorn das Gesicht dahinter
    const big = Math.max(1, a.height / 1.8), reach = (tall ? 1.75 : 1.5) * big ** 1.4;
    const apart = Math.max(tall ? 0.32 : 0.44, Math.atan2(big > 1.2 ? 0.8 : 0.24, reach) + (tall ? 0.1 : 0.16));
    let swing = tall ? 0.3 : 0.45;
    while (swing < 1.25 && swing - Math.atan2(reach * Math.sin(swing), flat + reach * Math.cos(swing)) < apart) swing += 0.05;
    const view = (s, up, more = 1) => {
      const eye = add(add(from, dir, -reach * more * Math.cos(swing)), side, s * reach * more * Math.sin(swing));
      eye[1] += 0.2 * big + up;
      const d = len(sub(on, eye)), near = sub(from, eye), front = add(eye, near, d / (len(near) || 1)), look = mix3(on, front, 0.32);
      return { eye, target: [look[0], on[1] - d * tan * 0.12, look[2]], fovY: fov, on, both: [0.27, -0.27].map((w) => add(on, side, w)) };
    };
    const s = shot.side === 'links' ? -1 : 1;
    return { list: [view(s, 0), view(-s, 0), view(s, 0.8), view(-s, 0.8), view(s, 0.3, 0.55), view(-s, 0.3, 0.55)], subjects: (c) => [c.on, ...c.both, add(from, [0, 0.35, 0])], skip: [shot.from, shot.on], floor: 1.2, toward: from };
  },
  alle(shot, now, env) {
    const ids = [].concat(shot.on), figs = ids.map((id) => now.fig(id)).filter(Boolean);
    if (!figs.length) return null;
    const tall = env.aspect < PORTRAIT, fov = tall ? 1.05 : 0.88, tan = Math.tan(fov / 2);
    const mid = [0, 1, 2].map((i) => figs.reduce((s, f) => s + f.pos[i], 0) / figs.length);
    const high = Math.max(...figs.map((f) => f.pos[1] - mid[1] + f.height));
    let axis = null, far = 0;
    for (const f of figs) for (const g of figs) { const d = Math.hypot(g.pos[0] - f.pos[0], g.pos[2] - f.pos[2]); if (d > far) { far = d; axis = [(g.pos[0] - f.pos[0]) / d, 0, (g.pos[2] - f.pos[2]) / d]; } }
    // Blick der Gruppe: nach vorn, wo die meisten hinschauen
    const faces = figs.reduce((s, f, i) => add(s, ahead(env.settled.fig(ids[i])?.yaw ?? f.yaw)), [0, 0, 0]);
    const heads = figs.map((f) => [f.pos[0], f.pos[1] + f.height * FACE, f.pos[2]]);
    const base = axis ? Math.atan2(-axis[0], -axis[2]) : figs[0].yaw;
    const frontal = axis ? (tall ? 40 : 82) * DEG : 0.35;
    const front = (a) => { const d = ahead(a); return d[0] * faces[0] + d[2] * faces[2]; };
    const angles = axis ? [base + frontal, base - frontal, base + Math.PI - frontal, base + Math.PI + frontal] : [base + frontal, base - frontal];
    angles.sort((a, b) => front(b) - front(a) || a - b);
    if (shot.side === 'links') angles.reverse();
    const view = (a, up) => {
      const dir = ahead(a), side = [-dir[2], 0, dir[0]];
      const w = Math.max(...figs.map((f) => Math.abs((f.pos[0] - mid[0]) * side[0] + (f.pos[2] - mid[2]) * side[2]))) + 0.62 * (high / 1.8);
      const deep = Math.max(...figs.map((f) => (f.pos[0] - mid[0]) * dir[0] + (f.pos[2] - mid[2]) * dir[2]));
      const d = shot.distance ?? Math.min(22, Math.max(w / (tan * env.aspect), (high * 0.68) / tan) + Math.max(0, deep));
      return { eye: [mid[0] + dir[0] * d, mid[1] + high * 0.8 + (shot.height ?? 0.35) + up, mid[2] + dir[2] * d], target: [mid[0], mid[1] + high * 0.5 - d * tan * 0.06, mid[2]], fovY: fov, heads };
    };
    const slant = angles.flatMap((a) => [a + 0.4, a - 0.4]);
    return { list: [...angles.map((a) => view(a, 0)), ...slant.map((a) => view(a, 0)), ...angles.map((a) => view(a, 2.2)), ...slant.map((a) => view(a, 2.2)), ...angles.map((a) => view(a, 4))], subjects: (c) => c.heads, pairs: (c) => c.heads.map((head, i) => [ids[i], head]), skip: ids, floor: 1.6 };
  },
};

function talkCamera(shot, u, env) {
  const make = TALK[shot.shot], key = `${shot.shot}|${env.aspect.toFixed(2)}`;
  let pick = shot.memo[key];
  if (pick === undefined) {
    const first = make(shot, env.at(0), env);
    pick = shot.memo[key] = first ? choose(env, first.list, first.subjects, env.at(0).figs, first.skip, first.pairs) : null;
  }
  const now = make(shot, env.at(u), env);
  if (!now || !pick) return null;
  const c = now.list[Math.min(pick.index, now.list.length - 1)];
  const eye = [...c.eye];
  if (!shot.free) {
    const from = now.toward ?? c.target, share = Math.min(1, freeShare(env, now.toward ? add(from, [0, 0.3, 0]) : now.subjects(c)[0], eye));
    if (share < 1) { const d = sub(eye, from), l = len(d), s = Math.max(Math.min(now.floor, l), l * share); for (let i = 0; i < 3; i++) eye[i] = from[i] + (d[i] / l) * s; }
  }
  return { eye: shot.free ? eye : unblock(env, eye, c.target), target: c.target, fovY: c.fovY };
}

const FIXED = {
  fest: (shot, u, now) => ({ eye: now.point(shot.at), target: now.look(shot.look) }),
  fahrt(shot, u, now, env) {
    const time = shotTime(shot);
    const k = env.reduced ? 1 : easeOf(shot.ease ?? 'sanft', time > 0 ? u / time : 1);
    const pts = [now.point(shot.from), ...[].concat(shot.via ?? []).map((v) => now.point(v)), now.point(shot.to)];
    const path = curveOf(pts, 12);
    const eye = pathAt(path, path.length * k), a = now.look(shot.look);
    return { eye, target: shot.lookTo !== undefined ? mix3(a, now.look(shot.lookTo), k) : a };
  },
  folgen(shot, u, now) {
    const f = now.fig(shot.on);
    if (!f) return null;
    return { eye: add(f.pos, shot.offset ?? [2.5, 2.4, 4.5]), target: shot.look !== undefined ? now.look(shot.look) : [f.pos[0], f.pos[1] + f.height * 0.7, f.pos[2]] };
  },
  umkreisen(shot, u, now, env, { swing = 0, up = 0 } = {}) {
    const time = shotTime(shot), angle = (shot.angle ?? 90) * DEG;
    const k = env.reduced ? 0.5 : easeOf(shot.ease ?? 'sanft', time > 0 ? u / time : 1);
    const target = now.look(shot.look ?? shot.around), mid = now.point(shot.around);
    const ids = [].concat(shot.around).filter((v) => typeof v === 'string'), figs = ids.map((id) => now.fig(id)).filter(Boolean);
    const f = figs.length ? env.settled.fig(ids[0]) : null;
    // Mehrere Figuren: so weit weg, dass die ganze Gruppe auch im Hochformat ins Bild passt
    const wide = env.aspect < PORTRAIT ? 1.3 : 1, half = figs.length ? Math.max(...figs.map((g) => Math.hypot(g.pos[0] - mid[0], g.pos[2] - mid[2]))) : 0;
    const room = figs.length ? (half + 0.55) / (Math.tan(fitFov(0.95, env.aspect, 0.85) / 2) * env.aspect) + half : 0;
    const dist = Math.max(room, (shot.distance ?? (f ? 3.6 * (f.height / 1.8) : 9)) * wide);
    const zero = f ? f.yaw : Math.PI;                             // vor der Figur, bei Ankern südlich
    const a = zero + swing + (shot.von !== undefined ? shot.von * DEG : -angle / 2) + angle * k, d = ahead(a), flat = Math.sqrt(Math.max(1, dist * dist - up * up));
    return { eye: [mid[0] + d[0] * flat, mid[1] + (shot.height ?? (f ? f.height : 3)) + up, mid[2] + d[2] * flat], target, heads: figs.map((g) => [g.pos[0], g.pos[1] + g.height * FACE, g.pos[2]]) };
  },
};
/** Blickt die Einstellung auf eine Figur? Nur dann rückt sie vor einer Wand heran. */
const onFigure = (v, env) => (typeof v === 'string' ? !!env.settled.fig(v) : Array.isArray(v) ? v.some((x) => typeof x === 'string' && !!env.settled.fig(x)) : false);

const SAMPLES = 24;
/** Umkreisen zwischen Wänden: erst ein anderer Bogen, dann dieselben Bögen von höher oben. Gewählt wird der mit der freiesten Sicht. */
const ARCS = [0, 2.6, 4.2].flatMap((up) => [0, Math.PI, Math.PI / 2, -Math.PI / 2].map((swing) => ({ swing, up })));
function arcOf(shot, env) {
  const key = `bogen|${env.aspect.toFixed(2)}`;
  if (shot.memo[key]) return shot.memo[key];
  let best = null;
  if (!env.raycast || shot.free) return (shot.memo[key] = ARCS[0]);
  const span = Math.max(0.01, shotTime(shot)), around = [].concat(shot.around);
  for (const [i, arc] of ARCS.entries()) {
    let low = 1;
    for (let j = 0; j <= 8 && low > 0.2; j += 1) {
      const s = (j / 8) * span, c = FIXED.umkreisen(shot, s, env.at(s), env, arc);
      for (const h of [c.target, ...c.heads]) low = Math.min(low, freeShare(env, h, c.eye));
      if (c.heads.some((h) => crossed(env.at(s).figs, around, c.eye, h))) low = Math.min(low, 0.6);       // eine andere Figur steht davor
    }
    if (!best || low > best.low + 0.02 + (arc.up > best.arc.up ? 0.08 : 0)) best = { low, arc };
    if (low >= 0.999 || (i % 4 === 3 && best.low > 0.85)) break;
  }
  return (shot.memo[key] = best.arc);
}
function fixedCamera(shot, u, env) {
  const make = shot.shot === 'umkreisen' ? (s, x, now, e) => FIXED.umkreisen(s, x, now, e, arcOf(s, e)) : FIXED[shot.shot];
  const raw = make(shot, u, env.at(u), env);
  if (!raw) return null;
  const key = `share|${env.aspect.toFixed(2)}`;
  const strict = !shot.free && onFigure(shot.look ?? shot.on ?? shot.around, env);
  if (strict && env.raycast) {
    const span = Math.max(0.01, shotTime(shot) ?? shot.span ?? 4);
    let list = shot.memo[key];
    if (!list) {
      const own = Array.from({ length: SAMPLES + 1 }, (_, i) => { const s = (i / SAMPLES) * span, c = make(shot, s, env.at(s), env); return c ? freeShare(env, c.target, c.eye) : 1; });
      // Fenster: kurz vor einer Wand schon heranrücken und danach langsam zurück, damit nichts springt
      const low = own.map((_, i) => Math.min(...own.slice(Math.max(0, i - 2), i + 3)));
      list = shot.memo[key] = low.map((_, i) => { const part = low.slice(Math.max(0, i - 1), i + 2); return part.reduce((a, b) => a + b, 0) / part.length; });
    }
    const x = Math.max(0, Math.min(1, u / span)) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(x));
    const share = Math.min(mix(list[i], list[i + 1], x - i), freeShare(env, raw.target, raw.eye));
    if (share < 1) { const d = sub(raw.eye, raw.target), l = len(d); raw.eye = add(raw.target, d, Math.max(share, Math.min(1, 1.1 / l))); }
  }
  if (!shot.free) raw.eye = unblock(env, raw.eye, raw.target);
  return { ...raw, fovY: fitFov(0.95, env.aspect, 0.85) };
}

export function shotCamera(shot, u, env) {
  const c = TALK[shot.shot] ? talkCamera(shot, u, env) : fixedCamera(shot, u, env);
  if (!c || !c.eye.every(Number.isFinite) || !c.target.every(Number.isFinite)) throw new Error(`Einstellung ${shot.shot}: kein Bild (Figur oder Stelle fehlt)`);
  const out = { eye: c.eye, target: c.target, ...lookAt(c.eye, c.target), fovY: c.fovY };
  if (shot.zoom !== undefined) {
    const span = shotTime(shot) ?? shot.span ?? 3;
    const z = Array.isArray(shot.zoom) ? mix(shot.zoom[0], shot.zoom[1], easeOf('sanft', span > 0 ? u / span : 1)) : shot.zoom;
    out.fovY = 2 * Math.atan(Math.tan(out.fovY / 2) / z);
  }
  if (shot.shake !== undefined && !env.reduced) {
    const s = typeof shot.shake === 'number' ? { strength: shot.shake } : shot.shake;
    const t = u - (s.start ?? 0), time = s.time ?? 1.2;
    if (t > 0 && t < time) {
      const a = s.strength * (1 - t / time) ** 1.5, w = (f, p) => Math.sin(t * f + p);
      out.eye = add(out.eye, [a * 0.16 * (w(41, 0) + w(67, 1)), a * 0.16 * (w(53, 2) + w(79, 0.5)), a * 0.12 * w(47, 3)]);
      out.yaw += a * 0.02 * w(59, 1.7); out.pitch += a * 0.02 * w(71, 0.3);
    }
  }
  return out;
}
