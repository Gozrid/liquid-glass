// gestures.js — Glimmertal: Gesten als stabile Tabelle. Rein, in Node ladbar. Eigentümer: Integration (I). Vertrag: technik.md 9.6.
// Die Tabelle wächst nur am Ende: Kennungen stehen in Spielständen.
//
// GESTURES                 [{ id, name, ticks?, hold?, target?, pair? }…] in der Reihenfolge des Gestenrads
//   ticks                  Dauer in Simulationsschritten (20 je Sekunde)
//   hold                   bleibt, bis die Figur sich bewegt oder eine andere Geste zeigt (Sitzen, Tanzen)
//   target                 trägt einen Zielpunkt: „Schau hier!“ zeigt dort einen Leuchtpunkt, den die andere durch Wände sieht
//   pair                   wird zur gemeinsamen Geste, wenn beide sie kurz nacheinander nah beieinander zeigen (Umarmen)
// gestureDef(id)           → Definition oder null
// gestureActive(record, tick, pos) → boolean      record = Datensatz gesture[actorId] (9.6), tick = Stand der Uhr,
//                          pos = aktueller Fußpunkt der Figur. Sim, Darstellung und Bedienung fragen dieselbe Funktion.
// HUG_WINDOW, HUG_DISTANCE Frist in Schritten und Abstand in Blöcken, in denen zwei „Umarmen“ zusammenfinden
// HOLD_RADIUS              so weit darf sich eine Figur bewegen, ohne eine gehaltene Geste zu beenden

const def = (id, name, extra) => Object.freeze({ id, name, ...extra });

export const GESTURES = Object.freeze([
  def('wave', 'Winken', { ticks: 50 }),
  def('heart', 'Herz', { ticks: 60 }),
  def('thumbs', 'Daumen hoch', { ticks: 50 }),
  def('come', 'Komm her', { ticks: 60 }),
  def('look', 'Schau hier!', { ticks: 200, target: true }),
  def('laugh', 'Lachen', { ticks: 50 }),
  def('sit', 'Sitzen', { hold: true }),
  def('dance', 'Tanzen', { hold: true }),
  def('hug', 'Umarmen', { ticks: 60, pair: true }),
]);

export const HUG_WINDOW = 100;
export const HUG_DISTANCE = 2.5;
export const HOLD_RADIUS = 0.35;

export const gestureDef = (id) => GESTURES.find((g) => g.id === id) || null;

export function gestureActive(record, tick, pos) {
  const g = record && gestureDef(record.kind);
  if (!g || !Number.isFinite(record.tick) || tick < record.tick) return false;
  if (g.hold) {
    const p = record.pos;
    return Array.isArray(p) && Array.isArray(pos) && Math.hypot(pos[0] - p[0], pos[1] - p[1], pos[2] - p[2]) <= HOLD_RADIUS;
  }
  return tick - record.tick < g.ticks;
}
