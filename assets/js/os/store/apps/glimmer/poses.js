// poses.js — Glimmertal: Haltungen zwischen zwei Schritten und was die Kamera davon zeigt. Eigentümer: Integration (I).
// Rein: keine Importe, kein DOM. play.js rechnet damit jedes Bild, die Prüfungen laufen in Node.
//
// frameTime(seconds) → Sekunden, die dieses Bild rechnet: höchstens MAX_FRAME. Über PAUSE war es eine Pause, sie verfällt (0).
// jumped(a, b) → boolean     zwei Stände liegen weiter auseinander, als eine Figur in einem Schritt laufen oder fallen kann (Ortswechsel,
//                            technik.md 15.1): Das Bild springt, statt über den Abgrund zu gleiten
// mix(a, b, t) → Haltung     zwischen zwei Ständen { pos, yaw, pitch, held }: yaw auf dem kürzesten Weg, nach einem Ortswechsel gleich b
// tooClose(eye, pos, wasHidden, first) → boolean
//   Ist die Figur an pos so nah am Auge, dass sie das Bild füllt? Gemessen wird bis zur Körperachse (pos.y + 0,2 bis + 1,8). Verborgen
//   wird unter 1,2 Blöcken (Ich-Sicht 0,5), wieder gezeigt ab 1,4 (0,7). Der Unterschied verhindert Flackern an der Grenze.
// createRoomView() → { step({ mode, eyeDistance, room, dt }) → neue Ansicht oder null, choose(), auto() }
//   Enge Räume: Drückt eine Wand die Schulterkamera eine Sekunde lang auf weniger als 1,6 Blöcke an den Kopf, folgt die Ich-Sicht. Hat die
//   Kamera eine Sekunde lang wieder mehr als 2,4 Blöcke Platz, geht es zurück.
//   mode        Ansicht der Kamera ('shoulder' | 'first')
//   eyeDistance Abstand des Auges vom Kopf im Bild
//   room        Platz der Schulterkamera nach hinten, waagrecht gemessen (camera.room): Ein Blick steil nach oben drückt sie an den Boden,
//               das ist kein enger Raum
//   choose()    die Spielerin hat selbst gewählt: Ihre Wahl gilt, bis wieder Platz ist. auto() → die Ich-Sicht kam von selbst

export const MAX_FRAME = 0.25;
export const PAUSE = 1;
export const POSE_JUMP = 8;     // Blöcke zwischen zwei Ständen, ab denen eine Figur als versetzt gilt (Ballonfahrt)
const HIDE = { shoulder: [1.2, 1.4], first: [0.5, 0.7] };   // verbergen unter · zeigen ab
const TIGHT = 1.6, WIDE = 2.4, HOLD = 1;                    // Blöcke, Blöcke, Sekunden

export const frameTime = (seconds) => (seconds > PAUSE ? 0 : Math.min(seconds, MAX_FRAME));

export const lerp = (a, b, t) => a + (b - a) * t;
export const jumped = (a, b) => Math.hypot(b.pos[0] - a.pos[0], b.pos[1] - a.pos[1], b.pos[2] - a.pos[2]) > POSE_JUMP;
export function mix(a, b, t) {
  const held = b.held ?? null;
  if (jumped(a, b)) return { pos: [...b.pos], yaw: b.yaw, pitch: b.pitch, held };
  const turn = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
  return { pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)], yaw: a.yaw + turn * t, pitch: lerp(a.pitch, b.pitch, t), held };
}

export function tooClose(eye, pos, wasHidden = false, first = false) {
  const y = Math.max(pos[1] + 0.2, Math.min(pos[1] + 1.8, eye[1]));
  const [hide, show] = first ? HIDE.first : HIDE.shoulder;
  return Math.hypot(eye[0] - pos[0], eye[1] - y, eye[2] - pos[2]) < (wasHidden ? show : hide);
}

export function createRoomView() {
  let auto = false, chosen = false, since = 0;
  return {
    auto: () => auto,
    choose() { auto = false; chosen = true; since = 0; },
    step({ mode, eyeDistance, room, dt }) {
      if (auto && mode !== 'first') { auto = false; chosen = true; }     // die Ansicht wurde anderswo gestellt: gilt wie selbst gewählt
      const due = auto || chosen ? room > WIDE + 1e-3 : mode === 'shoulder' && room < TIGHT && eyeDistance < TIGHT;
      since = due ? since + dt : 0;
      if (since < HOLD) return null;
      since = 0;
      if (auto) { auto = false; return 'shoulder'; }
      if (chosen) { chosen = false; return null; }                        // wieder Platz: ab jetzt wechselt das Bild wieder von selbst
      auto = true;
      return 'first';
    },
  };
}
