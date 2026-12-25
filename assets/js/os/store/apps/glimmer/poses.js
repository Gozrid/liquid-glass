// poses.js — Glimmertal: Haltungen zwischen zwei Schritten und was die Kamera davon zeigt. Eigentümer: Integration (I).
// Rein: keine Importe, kein DOM. play.js rechnet damit jedes Bild, die Prüfungen laufen in Node.
//
// frameTime(seconds) → Sekunden, die dieses Bild rechnet: höchstens MAX_FRAME. Über PAUSE war es eine Pause, sie verfällt (0).

export const MAX_FRAME = 0.25;
export const PAUSE = 1;

export const frameTime = (seconds) => (seconds > PAUSE ? 0 : Math.min(seconds, MAX_FRAME));
