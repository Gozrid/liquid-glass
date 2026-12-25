// poses.js — Glimmertal: Haltungen zwischen zwei Schritten und was die Kamera davon zeigt. Eigentümer: Integration (I).
// Rein: keine Importe, kein DOM. play.js rechnet damit jedes Bild, die Prüfungen laufen in Node.
//
// frameTime(seconds) → Sekunden, die dieses Bild rechnet: höchstens MAX_FRAME. Über PAUSE war es eine Pause, sie verfällt (0).
// jumped(a, b) → boolean     zwei Stände liegen weiter auseinander, als eine Figur in einem Schritt laufen oder fallen kann (Ortswechsel,
//                            technik.md 15.1): Das Bild springt, statt über den Abgrund zu gleiten
// mix(a, b, t) → Haltung     zwischen zwei Ständen { pos, yaw, pitch, held }: yaw auf dem kürzesten Weg, nach einem Ortswechsel gleich b

export const MAX_FRAME = 0.25;
export const PAUSE = 1;
export const POSE_JUMP = 8;     // Blöcke zwischen zwei Ständen, ab denen eine Figur als versetzt gilt (Ballonfahrt)

export const frameTime = (seconds) => (seconds > PAUSE ? 0 : Math.min(seconds, MAX_FRAME));

const lerp = (a, b, t) => a + (b - a) * t;
export const jumped = (a, b) => Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]) > POSE_JUMP;
export function mix(a, b, t) {
  const held = b.held ?? null;
  if (jumped(a, b)) return { pos: [...b.pos], yaw: b.yaw, pitch: b.pitch, held };
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return { pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)], yaw: a.yaw + turn * t, pitch: lerp(a.pitch, b.pitch, t), held };
}
