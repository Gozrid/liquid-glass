// finale.js — Glimmertal: Was im Finale und gleich danach zu sehen ist (Korrektur G9). Rein, ohne DOM und Uhr, in Node ladbar.
//
// fairSky({ records, day, placeId, pos }) → boolean     Das Bild zeigt Sonne statt des echten Wetters: über den Wolken immer, überall ab dem Schritt
//                                                       finale/vereint bis zum Ende des Spieltags, an dem der Abspann endet (villagePace.main.day, G22).
//                                                       Nur Bild und Klang. Regeln, Felder und die Anzeige oben bleiben beim echten Wetter
// feastDay(records, day) → boolean                      Der Tag des Abspanns und die zwei danach: Lindhain hängt Laternen und Wimpel auf.
//                                                       Alte Welten kennen den Tag nicht, dort hängt nichts
// creditsWait(records) → Sekunden                       So lange steht die Figur still unter der Krone, bis sich der Abspann von selbst öffnet: 0, wenn
//                                                       S25 gelaufen ist oder übersprungen wurde, sonst (Szenen aus, alte Welt, Fehler) CREDITS_REST
// rideOf(chapters, delta, kind, poses, { actorId, anchor }) → { name, pos } oder null
//                                                       Dieses Delta bringt die eigene Figur mit dem Ballon an ein anderes Ende der Fahrt: sein Name
//                                                       und ihr neuer Platz. „Zum Hof zurück“ und das Aufwachen zu Hause zählen nicht

import { travelJumps } from './sim/story.js';

export const ABOVE_CLOUDS = 40;
export const FEAST_DAYS = 3;
export const CREDITS_REST = 12;
const AT_BASKET = 4, AWAY = 8;

const done = (records) => records?.story?.finale?.done ?? [];

export function fairSky({ records, day, placeId, pos }) {
  if (placeId === 'himmelsinseln' && pos[1] >= ABOVE_CLOUDS) return true;
  return done(records).includes('vereint') && (!done(records).includes('abspann') || records.villagePace?.main?.day === day);
}

export function feastDay(records, day) {
  const main = records?.villagePace?.main?.day;
  return Number.isSafeInteger(main) && day >= main && day < main + FEAST_DAYS;
}

export const creditsWait = (records) => (['gespielt', 'uebersprungen'].includes(records?.sceneSeen?.['finale.tal']?.how) ? 0 : CREDITS_REST);

export function rideOf(chapters, delta, kind, poses, { actorId, anchor }) {
  if ((kind !== 'story.travel' && kind !== 'story.agree') || !travelJumps(delta, poses).includes(actorId)) return null;
  const pos = delta.records.find((r) => r.collection === 'actors' && r.id === actorId).value.pos, from = poses[actorId]?.pos;
  for (const { travel } of Object.values(chapters)) {
    for (const end of Object.values(travel?.ends ?? {})) {
      const cell = anchor(end.placeId, end.anchorId);
      const far = (p) => Math.hypot(p[0] - cell[0] - 0.5, p[1] - cell[1], p[2] - cell[2] - 0.5);
      if (cell && far(pos) <= AT_BASKET && (!from || far(from) > AWAY)) return { name: end.name, pos: [...pos] };
    }
  }
  return null;
}
