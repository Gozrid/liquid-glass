// collision.js — Glimmertal: Zielblock im Blickstrahl und Bewegung gegen Blöcke (Paket W, technik.md 8.1 und 8.3)
//
// Rein: keine Importe. Läuft im Browser, im Worker und in Node. Erwartet eine Welt aus chunks.js
// (getIndex, blocks, bounds).
//
//   BODY = { radius: 0.3, height: 1.8, eye: 1.62 }
//   raycast(world, origin, direction, maxDistance)
//     → { hit: [x,y,z], adjacent: [x,y,z] oder null, normal: [nx,ny,nz], distance, blockId } oder null
//   moveBody(world, body, velocity, dt) → { pos, vel, onGround }
//     body = { pos: [x,y,z] Fußpunkt, onGround }   velocity = gewünschte Geschwindigkeit samt Fallen (Blöcke/s)
//   solidAt(world, x, y, z) → boolean              Kollisionssicht einer Zelle
//
// raycast schreitet von Blockgrenze zu Blockgrenze (Amanatides/Woo) und trifft die erste Zelle, die nicht Luft ist.
// distance ist die Strahllänge bis zur getroffenen Fläche, maxDistance begrenzt sie. Die Reichweitenregel
// (Auge bis Zellmitte ≤ reach) prüft die Sitzung bzw. Simulation. Liegt der Ursprung schon in einer Nicht-Luft-Zelle,
// ist sie der Treffer mit distance 0, normal [0,0,0] und adjacent null. Raum außerhalb der Grenzen ist für den Strahl Luft.
//
// moveBody löst Y, dann X, dann Z einzeln auf. Der Körper ist ein stehender Quader (halbe Breite radius, Höhe height).
// Blockierte Anteile setzt er in vel auf 0. Seitlich und unterhalb der Weltgrenzen ist der Raum fest, oberhalb offen.
// onGround: Abwärtsbewegung blockiert oder Füße liegen ohne Aufwärtsbewegung auf fester Zelle.

export const BODY = Object.freeze({ radius: 0.3, height: 1.8, eye: 1.62 });
const EPS = 1e-6;

export function solidAt(world, x, y, z) {
  const { min, max } = world.bounds;
  if (x < min[0] || x >= max[0] || z < min[2] || z >= max[2] || y < min[1]) return true;
  if (y >= max[1]) return false;
  return world.blocks.list[world.getIndex(x, y, z)].solid;
}

export function raycast(world, origin, direction, maxDistance) {
  const len = Math.hypot(direction[0], direction[1], direction[2]);
  if (!(len > 0) || !(maxDistance >= 0)) return null;
  const d = [direction[0] / len, direction[1] / len, direction[2] / len];
  const cell = [Math.floor(origin[0]), Math.floor(origin[1]), Math.floor(origin[2])];
  const list = world.blocks.list;
  const first = world.getIndex(cell[0], cell[1], cell[2]);
  if (first !== 0) return { hit: cell, adjacent: null, normal: [0, 0, 0], distance: 0, blockId: list[first].id };

  const step = [0, 0, 0], tMax = [Infinity, Infinity, Infinity], tDelta = [Infinity, Infinity, Infinity];
  for (let a = 0; a < 3; a++) {
    if (d[a] > 0) { step[a] = 1; tMax[a] = (cell[a] + 1 - origin[a]) / d[a]; tDelta[a] = 1 / d[a]; }
    else if (d[a] < 0) { step[a] = -1; tMax[a] = (origin[a] - cell[a]) / -d[a]; tDelta[a] = -1 / d[a]; }
  }
  for (;;) {
    const a = tMax[0] <= tMax[1] ? (tMax[0] <= tMax[2] ? 0 : 2) : (tMax[1] <= tMax[2] ? 1 : 2);
    const t = tMax[a];
    if (t > maxDistance) return null;
    const prev = [cell[0], cell[1], cell[2]];
    cell[a] += step[a];
    tMax[a] += tDelta[a];
    const idx = world.getIndex(cell[0], cell[1], cell[2]);
    if (idx !== 0) {
      const normal = [0, 0, 0];
      normal[a] = -step[a];
      return { hit: [cell[0], cell[1], cell[2]], adjacent: prev, normal, distance: t, blockId: list[idx].id };
    }
  }
}

/** Verschiebt den Quader auf einer Achse: liefert die Fläche der ersten festen Zelle in Bewegungsrichtung oder null. */
function sweep(world, box, axis, delta) {
  if (delta === 0) return null;
  const [b, c] = axis === 0 ? [1, 2] : axis === 1 ? [0, 2] : [0, 1];
  const b0 = Math.floor(box.min[b] + EPS), b1 = Math.ceil(box.max[b] - EPS) - 1;
  const c0 = Math.floor(box.min[c] + EPS), c1 = Math.ceil(box.max[c] - EPS) - 1;
  const at = [0, 0, 0];
  const blocked = (i) => {
    at[axis] = i;
    for (let u = b0; u <= b1; u++) for (let v = c0; v <= c1; v++) {
      at[b] = u; at[c] = v;
      if (solidAt(world, at[0], at[1], at[2])) return true;
    }
    return false;
  };
  if (delta > 0) {
    const lead = box.max[axis];
    for (let i = Math.ceil(lead - EPS), end = Math.ceil(lead + delta - EPS) - 1; i <= end; i++) if (blocked(i)) return i;
  } else {
    const lead = box.min[axis];
    for (let i = Math.floor(lead + EPS) - 1, end = Math.floor(lead + delta + EPS); i >= end; i--) if (blocked(i)) return i + 1;
  }
  return null;
}

const boxAt = (pos) => {
  const { radius: r, height: h } = BODY;
  return { min: [pos[0] - r, pos[1], pos[2] - r], max: [pos[0] + r, pos[1] + h, pos[2] + r] };
};

export function moveBody(world, body, velocity, dt) {
  const pos = [body.pos[0], body.pos[1], body.pos[2]];
  const vel = [velocity[0], velocity[1], velocity[2]];
  let landed = false;
  for (const axis of [1, 0, 2]) {
    const want = vel[axis] * dt;
    const face = sweep(world, boxAt(pos), axis, want);
    if (face === null) { pos[axis] += want; continue; }
    // Fußpunkt exakt an die Fläche legen (Y: Füße bzw. Kopf, X/Z: Körperseite).
    const ext = axis === 1 ? (want > 0 ? BODY.height : 0) : BODY.radius;
    pos[axis] = want > 0 ? face - ext : face + ext;
    if (axis === 1 && want < 0) landed = true;
    vel[axis] = 0;
  }
  let onGround = landed;
  if (!landed && vel[1] <= 0 && Math.abs(pos[1] - Math.round(pos[1])) < EPS) {
    onGround = sweep(world, boxAt(pos), 1, -2 * EPS) !== null;
  }
  return { pos, vel, onGround };
}
