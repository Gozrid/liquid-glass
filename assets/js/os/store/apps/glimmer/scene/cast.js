// cast.js — Glimmertal: Figuren einer Szene: Stellen, Standplätze, Laufwege, Blickrichtungen und Gesten. Vertrag: technik.md 17.5.
//
// Rein: kein DOM, keine Uhr. Die Welt kommt als env.world (getIndex, blocks, bounds). Figuren stehen nur im Bild anders, der Spielstand
// bleibt unberührt.
//
// standAt(world, [x,y,z]) → [x,y,z]            nächster Standplatz über und unter dem Punkt (Füße auf festem Boden, zwei Zellen frei)
// findPath(world, from, to, max?) → [[x,y,z]…] oder null     Weg über den Boden: acht Richtungen, eine Stufe hoch, zwei hinab, nie
//                                              durch Wände, Ecken oder Wasser. Anfang und Ende sind die genauen Punkte.
// pathOf(points) → { points, dist, length }    Weg mit Längen · pathAt(path, s) → { pos, yaw }     Stelle nach s Blöcken
// createFigures(szene, env) → Startzustand { [id]: Figur }
// figuresAt(tracks, t, pointAt) …              siehe timeline.js
// yawTo(from, to) · turn(a, b) kürzester Winkel · smooth(x)

const EPS = 1e-6;
export const smooth = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const yawTo = (from, to) => Math.atan2(-(to[0] - from[0]), -(to[2] - from[2]));
export const WALK_SPEED = 2.6;
export const STEP_LENGTH = 1.1;            // Blöcke zwischen zwei Schrittklängen

const solid = (world, x, y, z) => {
  const { min, max } = world.bounds;
  if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2] || y < min[1]) return true;
  if (y >= max[1]) return false;
  return world.blocks.list[world.getIndex(x, y, z)].solid;
};
const wet = (world, x, y, z) => { const { min, max } = world.bounds; if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2] || y < min[1] || y >= max[1]) return false; return world.blocks.list[world.getIndex(x, y, z)].id === 'block.water'; };
/** Darf eine Figur mit den Füßen in dieser Zelle stehen? */
export const standable = (world, x, y, z) => solid(world, x, y - 1, z) && !solid(world, x, y, z) && !solid(world, x, y + 1, z) && !wet(world, x, y, z);

export function standAt(world, p) {
  const x = Math.floor(p[0]), z = Math.floor(p[2]), y = Math.floor(p[1] + EPS);
  for (const dy of [0, 1, -1, 2, -2, 3, -3, 4, -4, -5, -6]) if (standable(world, x, y + dy, z)) return [p[0], y + dy, p[2]];
  return [p[0], p[1], p[2]];
}

// ---------- Laufwege ----------
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function findPath(world, from, to, max = 9000) {
  const a = standAt(world, from).map((v) => Math.floor(v + EPS)), b = standAt(world, to).map((v) => Math.floor(v + EPS));
  if (!standable(world, ...a) || !standable(world, ...b)) return null;
  const id = (c) => `${c[0]},${c[1]},${c[2]}`;
  const h = (c) => { const dx = Math.abs(c[0] - b[0]), dz = Math.abs(c[2] - b[2]); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz) + 0.2 * Math.abs(c[1] - b[1]); };
  // Halde nach f, bei Gleichstand die frühere: jede Maschine findet denselben Weg
  const heap = [];
  let order = 0;
  const less = (p, q) => p.f < q.f - EPS || (p.f <= q.f + EPS && p.o < q.o);
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop(); if (heap.length) { heap[0] = end; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && less(heap[c], heap[m])) m = c; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } } return top; };
  const cost = new Map([[id(a), 0]]), back = new Map();
  push({ c: a, f: h(a), o: order++ });
  const goal = id(b);
  let seen = 0;
  while (heap.length && seen < max) {
    const { c } = pop();
    const key = id(c);
    if (key === goal) {
      const cells = [c];
      for (let k = key; back.has(k);) { const p = back.get(k); cells.unshift(p); k = id(p); }
      return straighten(world, cells, from, to);
    }
    seen += 1;
    const g = cost.get(key);
    for (const [dx, dz] of DIRS) {
      for (const dy of [0, 1, -1, -2]) {
        const n = [c[0] + dx, c[1] + dy, c[2] + dz];
        if (!standable(world, ...n)) continue;
        if (dx && dz && (dy !== 0 || !standable(world, c[0] + dx, c[1], c[2]) || !standable(world, c[0], c[1], c[2] + dz))) continue;
        if (dy > 0 && solid(world, c[0], c[1] + 2, c[2])) continue;                                   // Kopf stößt beim Steigen an
        if (dy < 0 && (solid(world, n[0], c[1] + 1, n[2]) || solid(world, n[0], c[1], n[2]))) continue;
        const ng = g + Math.hypot(dx, dz) + (dy ? 0.4 : 0), nk = id(n);
        if (ng < (cost.get(nk) ?? Infinity) - EPS) { cost.set(nk, ng); back.set(nk, c); push({ c: n, f: ng + h(n), o: order++ }); }
        break;
      }
    }
  }
  return null;
}
/** Kürzt Treppen im Raster zu geraden Strecken, solange die Figur auf gleicher Höhe überall stehen kann. */
function straighten(world, cells, from, to) {
  const pts = cells.map((c) => [c[0] + 0.5, c[1], c[2] + 0.5]);
  pts[0] = [from[0], cells[0][1], from[2]];
  pts[pts.length - 1] = [to[0], cells[cells.length - 1][1], to[2]];
  if (pts.length === 1) pts.push([to[0], cells[0][1], to[2]]);
  const open = (p, q) => {
    if (p[1] !== q[1]) return false;
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.2);
    for (let i = 0; i <= n; i++) {
      const x = p[0] + ((q[0] - p[0]) * i) / Math.max(1, n), z = p[2] + ((q[2] - p[2]) * i) / Math.max(1, n);
      for (const [ox, oz] of [[0.28, 0.28], [0.28, -0.28], [-0.28, 0.28], [-0.28, -0.28]]) if (!standable(world, Math.floor(x + ox), p[1], Math.floor(z + oz))) return false;
    }
    return true;
  };
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1;) {
    let j = i + 1;
    for (let k = Math.min(pts.length - 1, i + 24); k > j; k--) if (open(pts[i], pts[k])) { j = k; break; }
    out.push(pts[j]);
    i = j;
  }
  return out;
}

export function pathOf(points) {
  const dist = [0];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    dist.push(dist[i - 1] + Math.max(Math.hypot(b[0] - a[0], b[2] - a[2]), Math.abs(b[1] - a[1]) * 0.5));
  }
  return { points, dist, length: dist[dist.length - 1] };
}
/** Weiche Kurve durch die Punkte (Catmull-Rom), für Flug und Kamera. */
export function curveOf(points, per = 10) {
  if (points.length < 3) return pathOf(points);
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((a) => 0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t2 + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t3)));
    }
  }
  out.push(points[points.length - 1]);
  const dist = [0];
  for (let i = 1; i < out.length; i++) dist.push(dist[i - 1] + Math.hypot(...out[i].map((v, a) => v - out[i - 1][a])));
  return { points: out, dist, length: dist[dist.length - 1], curve: true };
}
export function pathAt(path, s) {
  const { points, dist, length } = path;
  if (points.length === 1) return [...points[0]];
  const d = Math.max(0, Math.min(length, s));
  let lo = 0, hi = dist.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (dist[m] <= d) lo = m; else hi = m; }
  const a = points[lo], b = points[hi], span = dist[hi] - dist[lo], f = span > EPS ? (d - dist[lo]) / span : 1;
  const dy = b[1] - a[1];
  // Stufen: hinauf vor der Kante, hinab nach ihr, damit die Figur nicht durch die Blockecke gleitet
  const climb = path.curve ? f : dy > 0 ? smooth((f - 0.1) / 0.4) : smooth((f - 0.5) / 0.35);
  return [a[0] + (b[0] - a[0]) * f, a[1] + dy * climb, a[2] + (b[2] - a[2]) * f];
}
export function pathYaw(path, s) {
  const a = pathAt(path, s - 0.3), b = pathAt(path, s + 0.3);
  return Math.hypot(b[0] - a[0], b[2] - a[2]) > 0.02 ? yawTo(a, b) : null;
}
