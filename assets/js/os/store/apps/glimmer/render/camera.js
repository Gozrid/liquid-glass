// camera.js — Glimmertal: Schulterkamera und Ich-Sicht. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
//
// createCamera({ mode = 'shoulder', fovY = 1.2, distance = 3.2, side = 0.55, lift = 0.3 })
//   → { mode, setMode(mode), update(pose, raycast?) → { eye: [x,y,z], yaw, pitch, fovY } }
//   pose    = { pos: Fußpunkt [x,y,z], yaw, pitch } der eigenen Figur (technik.md 8.1)
//   raycast = (origin, direction, maxDistance) → { distance, … } oder null, z. B. (o, d, m) => raycast(world, o, d, m)
//   'first'    Auge 1,62 über dem Fußpunkt, Blick wie die Figur.
//   'shoulder' hinter und rechts über der Figur, gleiche Blickrichtung; rückt mit raycast vor Wänden heran und gleitet danach
//              weich zurück. Der Zielstrahl beginnt in beiden Arten am Auge der Figur (Sache der Sitzung, nicht der Kamera).
// EYE = 1.62 · forward(yaw, pitch) · right(yaw)
// Matrixhelfer (spaltenweise, wie WebGL): perspective(fovY, aspect, near, far), viewMatrix(eye, yaw, pitch), mul(a, b)

export const EYE = 1.62;
export const MODES = Object.freeze(['shoulder', 'first']);

/** Blickrichtung nach technik.md 8.1: yaw = 0 schaut nach −Z, positives yaw dreht nach links. */
export const forward = (yaw, pitch = 0) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const right = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];

export function createCamera({ mode = 'shoulder', fovY = 1.2, distance = 3.2, side = 0.55, lift = 0.3 } = {}) {
  let current = MODES.includes(mode) ? mode : 'shoulder';
  let back = distance;                     // aktueller Abstand hinter der Schulter (gleitet nach dem Heranrücken zurück)
  let off = side;                          // aktueller Seitenversatz

  const cam = {
    get mode() { return current; },
    setMode(next) {
      if (!MODES.includes(next)) return current;
      current = next;
      back = distance;
      off = side;
      return current;
    },
    update(pose, raycast = null) {
      const yaw = Number(pose?.yaw) || 0;
      const pitch = Math.max(-1.55, Math.min(1.55, Number(pose?.pitch) || 0));
      const p = pose?.pos || [0, 0, 0];
      const head = [p[0], p[1] + EYE, p[2]];
      if (current === 'first') return { eye: head, yaw, pitch, fovY };

      // Seitenversatz zur rechten Schulter, nicht durch eine Wand hindurch
      const r = right(yaw);
      let wantSide = side;
      if (raycast) {
        const hit = raycast(head, r, side + 0.25);
        if (hit && Number.isFinite(hit.distance)) wantSide = Math.max(0, Math.min(side, hit.distance - 0.25));
      }
      off = wantSide < off ? wantSide : off + (wantSide - off) * 0.2;
      const pivot = [head[0] + r[0] * off, head[1] + lift, head[2] + r[2] * off];

      // Abstand nach hinten: vor Wänden sofort heranrücken, danach weich zurückgleiten
      const f = forward(yaw, pitch);
      const b = [-f[0], -f[1], -f[2]];
      let want = distance;
      if (raycast) {
        const hit = raycast(pivot, b, distance + 0.3);
        if (hit && Number.isFinite(hit.distance)) want = Math.max(0.2, Math.min(distance, hit.distance - 0.3));
      }
      back = want < back ? want : back + (want - back) * 0.15;
      return { eye: [pivot[0] + b[0] * back, pivot[1] + b[1] * back, pivot[2] + b[2] * back], yaw, pitch, fovY };
    },
  };
  return cam;
}

// ---------- Matrixhelfer ----------
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
  return m;
}
/** Sichtmatrix aus Auge, yaw und pitch: Kamera schaut entlang forward(yaw, pitch), oben bleibt oben. */
export function viewMatrix(eye, yaw, pitch) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
  const r = [cy, 0, -sy];
  const u = [sp * sy, cp, sp * cy];
  const b = [sy * cp, -sp, cy * cp];                     // −forward
  const dot = (a) => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
  const m = new Float32Array(16);
  m[0] = r[0]; m[4] = r[1]; m[8] = r[2]; m[12] = -dot(r);
  m[1] = u[0]; m[5] = u[1]; m[9] = u[2]; m[13] = -dot(u);
  m[2] = b[0]; m[6] = b[1]; m[10] = b[2]; m[14] = -dot(b);
  m[15] = 1;
  return m;
}
/** a · b (beide spaltenweise). out darf weder a noch b sein. */
export function mul(a, b, out = new Float32Array(16)) {
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}
