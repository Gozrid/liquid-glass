// compass.js — Glimmertal: Himmelsrichtungen für Karte, Schrittanzeige und Kompass. Rein, in Node ladbar. Eigentümer: Bedienung (U).
// Norden ist −Z, Osten +X. Vertrag: technik.md 9.10.
//
// compass(from, to) → „23 Blöcke Richtung Nordosten“, unter 3 Blöcken „Hier bei dir“, ohne Ort ''
// windOf(from, to)  → 'Nordosten', unter 3 Blöcken und ohne Ort ''
// turnOf(yaw, step) → Blickrichtung in Grad im Uhrzeigersinn ab Norden (0…359), gerundet auf step
// lookOf(yaw)       → { turn, short, name }   turn auf TURN_STEP Grad gerundet · 'NO' · 'Nordosten'
// wayTo(view, pos, actorId) → Zeile der Schrittanzeige: compass zur Marke des Schritts, ab WAY_NEAR Blöcken Nähe und ohne Marke ''.
//                     Liegt die Marke gleich hier, aber 5 oder mehr Blöcke höher oder tiefer, steht das da (Minen, Inseln).
//                     Zwei Stationen: die selbst gewählte, sonst die nähere, die die andere noch nicht gewählt hat.

import { forwardOf } from '../sim/movement.js';

const WINDS = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
const SHORT = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
export const TURN_STEP = 5;
export const WAY_NEAR = 5;

const hasPos = (pos) => Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite);
const degrees = (dx, dz) => Math.atan2(dx, -dz) * 180 / Math.PI;
const sector = (deg) => (Math.round(deg / 45) + 8) % 8;
const gap = (from, to) => Math.hypot(to[0] - from[0], to[2] - from[2]);

export function compass(from, to) {
  if (!hasPos(from) || !hasPos(to)) return '';
  const n = Math.round(gap(from, to));
  if (n < 3) return 'Hier bei dir';
  return `${n} Blöcke Richtung ${windOf(from, to)}`;
}

export function windOf(from, to) {
  return hasPos(from) && hasPos(to) && Math.round(gap(from, to)) >= 3 ? WINDS[sector(degrees(to[0] - from[0], to[2] - from[2]))] : '';
}

export function turnOf(yaw, step = TURN_STEP) {
  const [x, , z] = forwardOf(yaw);
  return (Math.round(degrees(x, z) / step) * step + 360) % 360;
}

export function lookOf(yaw) {
  const turn = turnOf(yaw);
  return { turn, short: SHORT[sector(turn)], name: WINDS[sector(turn)] };
}

export function wayTo(view, pos, actorId) {
  if (!hasPos(view?.mark) || !hasPos(pos)) return '';
  const from = pos.map(Math.floor);                           // ganze Blöcke wie auf der Karte
  let goals = ['mark'];
  if (hasPos(view.partnerMark)) {
    const taken = view.votes?.stations ?? {};
    const others = Object.keys(taken).filter((id) => id !== actorId).map((id) => taken[id]);
    goals = taken[actorId] ? [taken[actorId]] : ['mark', 'partnerMark'].filter((s) => !others.includes(s));
  }
  const goal = goals.map((s) => view[s]).filter(hasPos).sort((a, b) => gap(from, a) - gap(from, b))[0];
  if (!goal) return '';
  if (gap(from, goal) >= WAY_NEAR) return compass(from, goal);
  const up = goal[1] - from[1];
  return Math.abs(up) >= WAY_NEAR ? `${Math.abs(up)} Blöcke weiter ${up > 0 ? 'oben' : 'unten'}` : '';
}
