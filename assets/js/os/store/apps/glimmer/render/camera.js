// camera.js — Glimmertal: Schulterkamera und Ich-Sicht. Eigentümer: Darstellung (R). Rein: keine Importe, in Node ladbar.
//
// createCamera({ mode = 'shoulder', fovY = 1.2, distance = 3.2, side = 0.55, lift = 0.3, converge = false, focus = 24, blend = 0.3 })
//   → { mode, setMode(mode), room(pose, raycast), update(pose, raycast?, dt?) → { eye: [x,y,z], yaw, pitch, fovY } }
//   pose    = { pos: Fußpunkt [x,y,z], yaw, pitch } der eigenen Figur (technik.md 8.1)
//   raycast = (origin, direction, maxDistance) → { distance, … } oder null, z. B. (o, d, m) => raycast(world, o, d, m)
//   dt      Sekunden seit dem letzten Aufruf. Mit dt gleitet die Kamera beim Wechsel der Art in `blend` Sekunden zur neuen
//           Stelle (ruckfrei) und folgt nach dem Heranrücken unabhängig von der Bildrate. Ohne dt wechselt sie sofort (wie 0B-R).
//   room(pose, raycast) → Blöcke, die die Schulterkamera waagrecht hinter der Figur hätte (0,2 bis `distance`), unabhängig von der Ansicht
//   'first'    Auge 1,62 über dem Fußpunkt, Blick wie die Figur.
//   'shoulder' hinter und rechts über der Figur; rückt mit raycast vor Wänden sofort heran und gleitet danach weich zurück.
//              Das Auge hält seitlich, nach oben und nach unten mindestens CLEAR Abstand zu Wänden (1K: enger Stollen).
//   converge   false: die Schulterkamera blickt parallel zur Figur (Fadenkreuz auf dem Kamerastrahl, so zielt play.js bisher).
//              true:  sie blickt auf den Punkt, den der Blickstrahl vom Auge der Figur trifft (raycast, sonst `focus` Blöcke
//              voraus). Dann liegt unter dem Fadenkreuz in beiden Arten derselbe Zielblock wie bei aimFrom.
// aimFrom(pose, raycast, reach = 5) → { origin, direction, hit }      Zielstrahl nach 8.1 für beide Arten gleich: vom Auge der
//   Figur in ihrer Blickrichtung. hit ist das Ergebnis von raycast oder null, wenn nichts in Reichweite (Auge bis Zellmitte) liegt.
// EYE = 1.62 · forward(yaw, pitch) · right(yaw)
// Matrixhelfer (spaltenweise, wie WebGL): perspective(fovY, aspect, near, far, shift?), viewMatrix(eye, yaw, pitch), mul(a, b)

export const EYE = 1.62;
export const MODES = Object.freeze(['shoulder', 'first']);
/** Mindestabstand des Auges der Schulterkamera zu Wänden seitlich, oben und unten. */
export const CLEAR = 0.3;

/** Blickrichtung nach technik.md 8.1: yaw = 0 schaut nach −Z, positives yaw dreht nach links. */
export const forward = (yaw, pitch = 0) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
export const right = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
const clampPitch = (p) => Math.max(-1.55, Math.min(1.55, Number(p) || 0));
const smooth = (t) => t * t * (3 - 2 * t);
/** kürzester Winkelunterschied b − a */
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** Zielstrahl vom Auge der Figur. Siehe Kopfkommentar. */
export function aimFrom(pose, raycast, reach = 5) {
  const p = pose?.pos || [0, 0, 0];
  const origin = [p[0], p[1] + EYE, p[2]];
  const direction = forward(Number(pose?.yaw) || 0, clampPitch(pose?.pitch));
  const r = raycast ? raycast(origin, direction, reach + 1) : null;
  const near = (c) => Math.hypot(c[0] + 0.5 - origin[0], c[1] + 0.5 - origin[1], c[2] + 0.5 - origin[2]) <= reach;
  return { origin, direction, hit: r && r.hit && near(r.hit) ? r : null };
}

export function createCamera({ mode = 'shoulder', fovY = 1.2, distance = 3.2, side = 0.55, lift = 0.3, converge = false, focus = 24, blend = 0.3 } = {}) {
  let current = MODES.includes(mode) ? mode : 'shoulder';
  let back = distance;                     // aktueller Abstand hinter der Schulter (gleitet nach dem Heranrücken zurück)
  let off = side;                          // aktueller Seitenversatz
  let seen = focus;                        // Abstand zum Blickziel (converge)
  let last = null;                         // letzte Ausgabe relativ zum Kopf: { off: [x,y,z], dyaw, dpitch }
  let from = null;                         // Ausgangsstand eines Wechsels
  let phase = 1;                           // Fortschritt des Wechsels 0…1

  function shoulder(head, yaw, pitch, raycast, dt) {
    const ease = (k, rate) => (dt > 0 ? 1 - Math.exp(-rate * dt) : k);
    // Seitenversatz zur rechten Schulter, nicht durch eine Wand hindurch
    const r = right(yaw);
    let wantSide = side;
    if (raycast) {
      const hit = raycast(head, r, side + 0.25);
      if (hit && Number.isFinite(hit.distance)) wantSide = Math.max(0, Math.min(side, hit.distance - 0.25));
    }
    off = wantSide < off ? wantSide : off + (wantSide - off) * ease(0.2, 13);
    const pivot = [head[0] + r[0] * off, head[1] + lift, head[2] + r[2] * off];

    // Abstand nach hinten: vor Wänden sofort heranrücken, danach weich zurückgleiten
    const f = forward(yaw, pitch);
    const b = [-f[0], -f[1], -f[2]];
    let want = distance;
    if (raycast) {
      const hit = raycast(pivot, b, distance + 0.3);
      if (hit && Number.isFinite(hit.distance)) want = Math.max(0.2, Math.min(distance, hit.distance - 0.3));
    }
    back = want < back ? want : back + (want - back) * ease(0.15, 9.75);
    const eye = [pivot[0] + b[0] * back, pivot[1] + b[1] * back, pivot[2] + b[2] * back];
    // Abstand quer zur Blickrichtung: Der Strahl nach hinten hält nur entlang seiner Richtung Abstand. Streift er eine Wand
    // im flachen Winkel (enger Gang, Blick schräg), läge das Auge sonst dicht an ihr und die nahe Bildebene schnitte hindurch.
    if (raycast) {
      for (const d of [r, [-r[0], 0, -r[2]], [0, 1, 0], [0, -1, 0]]) {
        const hit = raycast(eye, d, CLEAR);
        if (!hit || !Number.isFinite(hit.distance) || hit.distance >= CLEAR) continue;
        const push = CLEAR - hit.distance;
        eye[0] -= d[0] * push; eye[1] -= d[1] * push; eye[2] -= d[2] * push;
      }
    }
    if (!converge) return { eye, yaw, pitch };

    // Blick auf den Punkt, den der Strahl vom Auge der Figur trifft
    let wantSeen = focus;
    if (raycast) {
      const hit = raycast(head, f, focus);
      if (hit && Number.isFinite(hit.distance)) wantSeen = Math.max(0.5, hit.distance);
    }
    seen = dt > 0 ? seen + (wantSeen - seen) * (1 - Math.exp(-dt * 22)) : wantSeen;
    const aim = [head[0] + f[0] * seen - eye[0], head[1] + f[1] * seen - eye[1], head[2] + f[2] * seen - eye[2]];
    const len = Math.hypot(aim[0], aim[1], aim[2]);
    if (len < 0.3) return { eye, yaw, pitch };
    return { eye, yaw: Math.atan2(-aim[0], -aim[2]), pitch: clampPitch(Math.asin(aim[1] / len)) };
  }

  /** Platz der Schulterkamera nach hinten bei waagrechtem Blick: Boden und Decke zählen nicht, nur Wände. Gemessen wird senkrecht zur Wand:
   *  In einem Raum mit drei Feldern sind es nie mehr als 2,4 Blöcke, auch nicht mit schrägem Blick in die Ecke. */
  function room(pose, raycast) {
    const yaw = Number(pose?.yaw) || 0, p = pose?.pos || [0, 0, 0], f = forward(yaw);
    const hit = raycast ? raycast([p[0], p[1] + EYE, p[2]], [-f[0], 0, -f[2]], distance + 0.3) : null;
    if (!hit || !Number.isFinite(hit.distance)) return distance;
    const across = hit.normal ? Math.abs(f[0] * hit.normal[0] + f[2] * hit.normal[2]) : 1;
    return Math.max(0.2, Math.min(distance, hit.distance * across - 0.3));
  }

  const cam = {
    room,
    get mode() { return current; },
    setMode(next) {
      if (!MODES.includes(next)) return current;
      if (next !== current && last) { from = last; phase = 0; }
      current = next;
      back = distance;
      off = side;
      return current;
    },
    update(pose, raycast = null, dt = 0) {
      const yaw = Number(pose?.yaw) || 0;
      const pitch = clampPitch(pose?.pitch);
      const p = pose?.pos || [0, 0, 0];
      const head = [p[0], p[1] + EYE, p[2]];
      const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
      let out = current === 'first' ? { eye: head, yaw, pitch } : shoulder(head, yaw, pitch, raycast, step);

      // ruckfreier Wechsel: Versatz zum Kopf und Blickabweichung gleiten vom alten zum neuen Stand
      const rel = { off: [out.eye[0] - head[0], out.eye[1] - head[1], out.eye[2] - head[2]], dyaw: turn(yaw, out.yaw), dpitch: out.pitch - pitch };
      if (from && step > 0 && phase < 1) {
        phase = Math.min(1, phase + step / Math.max(0.01, blend));
        const k = smooth(phase);
        const mixed = {
          off: rel.off.map((v, i) => from.off[i] + (v - from.off[i]) * k),
          dyaw: from.dyaw + (rel.dyaw - from.dyaw) * k,
          dpitch: from.dpitch + (rel.dpitch - from.dpitch) * k,
        };
        out = { eye: [head[0] + mixed.off[0], head[1] + mixed.off[1], head[2] + mixed.off[2]], yaw: yaw + mixed.dyaw, pitch: clampPitch(pitch + mixed.dpitch) };
        last = mixed;
      } else {
        from = null;
        phase = 1;
        last = rel;
      }
      return { eye: out.eye, yaw: out.yaw, pitch: out.pitch, fovY };
    },
  };
  return cam;
}

// ---------- Matrixhelfer ----------
/** shift: Bildmitte in Bildkoordinaten (−1 links, 1 rechts), wenn das Motiv neben einem Textfeld stehen soll. */
export function perspective(fovY, aspect, near, far, shift = 0) {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect; m[5] = f; m[8] = -shift; m[10] = (far + near) * nf; m[11] = -1; m[14] = 2 * far * near * nf;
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
