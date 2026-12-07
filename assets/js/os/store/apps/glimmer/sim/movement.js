// movement.js — Glimmertal: Bewegung beider Figuren im festen Zeitschritt. Eigentümer: Spielregeln (S).
//
// Rein: keine Importe, kein DOM. Die Kollision kommt als Parameter: physics = { moveBody, BODY } aus world/collision.js
// (technik.md 8.3), von der Sitzung übergeben. So bleibt die Bewegung mit einer Ersatzwelt prüfbar.
//
// Achsen nach technik.md 8.1: Y oben, yaw 0 blickt nach −Z, positives yaw dreht nach links, pitch in ±PITCH_LIMIT.
// Vorwärts [−sin yaw, 0, −cos yaw], rechts [cos yaw, 0, −sin yaw]. Figur: Fußpunkt pos, Quader mit halber Breite
// BODY.radius und Höhe BODY.height, Auge BODY.eye über dem Fußpunkt.
//
// Konstanten: WALK_SPEED (Blöcke/s), JUMP_SPEED (Blöcke/s aufwärts), GRAVITY (Blöcke/s²), MAX_FALL, PITCH_LIMIT, MAX_DT
// lookDir(yaw, pitch), forwardOf(yaw), rightOf(yaw) → [x,y,z]
// eyeOf(pos, BODY) → [x,y,z]
// bodyOverlapsCell(pos, cell, BODY) → boolean          Körperquader schneidet die Zelle; bloße Berührung zählt nicht
// stepActor(world, physics, actor, motion, input, dt, tempo = 1) → { actor, motion }
//   actor  = { id, slot, pos, yaw, pitch }             Form aus dem Zwischenstand, wird nicht verändert
//   motion = { vel: [x,y,z], onGround }                flüchtig, gehört nicht in den Zwischenstand
//   input  = { right, forward, jump, yaw, pitch }      fehlt sie, steht die Figur still und behält ihren Blick
//   tempo  = Faktor auf WALK_SPEED (7G), auf 1…TEMPO_MAX begrenzt, alles andere zählt als 1. Sprung und Fall bleiben.
// 7G · Stärke 'speed' eines Gerichts (technik.md 16.5): TEMPO_BUFF = 1.3 · TEMPO_MAX = 2
// tempoOf(records, actorId, tick) → TEMPO_BUFF, solange records.buff[actorId] = { kind: 'speed', until } mit tick < until, sonst 1.
//   Dieselbe Bedingung wie buffOf (content/recipes.js), hier ohne Import, damit das Modul frei von Abhängigkeiten bleibt.
//   Die Gastgeberin rechnet die Bewegung beider Figuren, das Gastgerät erhält die Stände: beide sehen dasselbe Tempo.

export const WALK_SPEED = 4.3;
export const JUMP_SPEED = 9;          // bei 20 Schritten/s rund 1,23 Blöcke Sprunghöhe: eine Stufe ist erreichbar
export const GRAVITY = 28;
export const MAX_FALL = 40;
export const PITCH_LIMIT = 1.55;
export const MAX_DT = 0.1;            // längere Schritte kürzen, damit die Kollision nicht durchtunnelt

export const TEMPO_BUFF = 1.3;
export const TEMPO_MAX = 2;

/** 7G: Tempofaktor einer Figur aus ihrer Stärke (records.buff), 1 ohne Stärke 'speed' oder nach until. */
export function tempoOf(records, actorId, tick) {
  const buff = typeof actorId === 'string' && records?.buff && Object.hasOwn(records.buff, actorId) ? records.buff[actorId] : null;
  return buff?.kind === 'speed' && Number.isSafeInteger(buff.until) && tick < buff.until ? TEMPO_BUFF : 1;
}

const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const axis = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0);
/** yaw auf [−π, π] falten, damit der Wert im Zwischenstand klein bleibt. */
const wrapYaw = (y) => y - TAU * Math.round(y / TAU);

export const forwardOf = (yaw) => [-Math.sin(yaw), 0, -Math.cos(yaw)];
export const rightOf = (yaw) => [Math.cos(yaw), 0, -Math.sin(yaw)];
export function lookDir(yaw, pitch) {
  const c = Math.cos(pitch);
  return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}
export const eyeOf = (pos, BODY) => [pos[0], pos[1] + BODY.eye, pos[2]];

export function bodyOverlapsCell(pos, [x, y, z], BODY) {
  const r = BODY.radius;
  return pos[0] - r < x + 1 && pos[0] + r > x
    && pos[1] < y + 1 && pos[1] + BODY.height > y
    && pos[2] - r < z + 1 && pos[2] + r > z;
}

/**
 * Einen Schritt für eine Figur rechnen. Waagrecht folgt die Geschwindigkeit direkt der Eingabe (kein Nachrutschen),
 * senkrecht wirkt die Schwerkraft; ein Sprung startet nur vom Boden. moveBody löst Blöcke auf und meldet onGround.
 */
export function stepActor(world, physics, actor, motion, input, dt, tempo = 1) {
  const inp = input ?? {};
  const yaw = Number.isFinite(inp.yaw) ? wrapYaw(inp.yaw) : actor.yaw;
  const pitch = Number.isFinite(inp.pitch) ? clamp(inp.pitch, -PITCH_LIMIT, PITCH_LIMIT) : actor.pitch;
  let right = axis(inp.right), forward = axis(inp.forward);
  const len = Math.hypot(right, forward);
  if (len > 1) { right /= len; forward /= len; }

  const f = forwardOf(yaw), r = rightOf(yaw);
  const speed = WALK_SPEED * (Number.isFinite(tempo) && tempo > 1 ? Math.min(tempo, TEMPO_MAX) : 1);
  const vx = (f[0] * forward + r[0] * right) * speed;
  const vz = (f[2] * forward + r[2] * right) * speed;
  let vy = motion.onGround ? (inp.jump ? JUMP_SPEED : 0) : motion.vel[1];
  vy = Math.max(vy - GRAVITY * dt, -MAX_FALL);

  const moved = physics.moveBody(world, { pos: actor.pos, onGround: motion.onGround }, [vx, vy, vz], dt);
  return {
    actor: { ...actor, pos: [...moved.pos], yaw, pitch },
    motion: { vel: [...moved.vel], onGround: !!moved.onGround },
  };
}
