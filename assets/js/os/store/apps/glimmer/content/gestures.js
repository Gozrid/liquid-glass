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
// SCENE_POSES             Haltungen nur für Szenen (technik.md 17.5): nicht im Gestenrad, die Regel gesture.show kennt sie nicht
//   clap                   klatschen auch die Gäste eines Fests im Spiel (G21)
//   hold                   bleibt bis zur nächsten Geste · walk  bleibt auch beim Gehen · settle  Sekunden bis zur vollen Haltung
// GUARDIAN_POSES           Bewegungen der Wächter in Szenen, jede hält ihre Endhaltung
// poseDef(id)              → Definition aus allen drei Tabellen oder null (Darstellung und Zeitleiste)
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

export const SCENE_POSES = Object.freeze([
  def('talk', 'Sprechen', { ticks: 4000 }),
  def('nod', 'Nicken', { ticks: 32 }),
  def('no', 'Kopf schütteln', { ticks: 36 }),
  def('startle', 'Erschrecken', { ticks: 30 }),
  def('kneel', 'Knien', { hold: true, settle: 0.7 }),
  def('carry', 'Zu zweit tragen', { hold: true, walk: true, settle: 0.6 }),
  def('lift', 'Hochhalten', { hold: true, walk: true, settle: 0.7 }),
  def('prost', 'Anstoßen im Sitzen', { hold: true, settle: 2.8 }),
  def('reigen', 'Reigen', { hold: true, walk: true, settle: 0.6 }),
  def('clap', 'Klatschen', { ticks: 200 }),
]);

export const GUARDIAN_POSES = Object.freeze([
  def('schlafen', 'Schlafen', { hold: true, settle: 0.5 }),
  def('erwachen', 'Erwachen', { hold: true, settle: 3 }),
  def('aufrichten', 'Sich aufrichten', { hold: true, settle: 1.6 }),
  def('beruhigen', 'Sich beruhigen', { hold: true, settle: 2.4 }),
  def('sprechen', 'Sprechen', { hold: true, settle: 0.8 }),
].map((g) => Object.freeze({ ...g, walk: true })));

export const HUG_WINDOW = 100;
export const HUG_DISTANCE = 2.5;
export const HOLD_RADIUS = 0.35;

export const gestureDef = (id) => GESTURES.find((g) => g.id === id) || null;

const POSES = new Map([...GUARDIAN_POSES, ...SCENE_POSES, ...GESTURES].map((g) => [g.id, g]));
export const poseDef = (id) => POSES.get(id) ?? null;

export function gestureActive(record, tick, pos) {
  const g = record && gestureDef(record.kind);
  if (!g || !Number.isFinite(record.tick) || tick < record.tick) return false;
  if (g.hold) {
    const p = record.pos;
    return Array.isArray(p) && Array.isArray(pos) && Math.hypot(pos[0] - p[0], pos[1] - p[1], pos[2] - p[2]) <= HOLD_RADIUS;
  }
  return tick - record.tick < g.ticks;
}
