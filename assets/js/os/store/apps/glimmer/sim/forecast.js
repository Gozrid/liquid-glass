// forecast.js — Glimmertal: Das Gastgerät rechnet die eigene Figur voraus. Eigentümer: Spielregeln (S).
//
// Rein: importiert nur die Bewegung. Maßgeblich bleibt die Gastgeberin: Jede Meldung `move` trägt eine laufende Nummer (seq), jede
// Meldung `pose` nennt mit `ack` die letzte, die im Stand steckt. Aus dem Unterschied zwischen dem bestätigten Ort und dem, den das
// Gastgerät nach derselben Nummer hatte, folgt die Berichtigung (technik.md 8.7).
//
// createForecast({ world, physics: { moveBody, BODY, solidAt }, dt, wet? }) → {      wet wie in stepActor (W1): dasselbe Wasser wie bei der Gastgeberin
//   step(seq, input, tempo)       ein Schritt der eigenen Eingabe. Merkt sie sich immer, rechnet nur, solange es läuft
//   confirm({ ack, pos, rise })   bestätigter Stand der eigenen Figur; rise = Steigen je Sekunde zuletzt, falls bekannt. Der erste nach einer
//                                 Unterbrechung beginnt neu: am bestätigten Ort, dazu die Eingaben, die noch unterwegs sind.
//                                 Ohne ack (ältere Fassung) oder mit einer vergessenen Nummer hält es an
//   stop()                        nicht vorausrechnen (Ruhe, gefallen, Pause, Szene), bis zum nächsten confirm
//   running() → boolean
//   at(t) → [x,y,z]               Ort zwischen den letzten beiden Schritten, t 0 bis 1
//   show(pos, dt) → [x,y,z]       Ort fürs Bild: Eine Berichtigung und der Wechsel zwischen Vorausrechnen und Puffer gleiten in Bruchteilen
//                                 einer Sekunde aus, um Blöcke herum. Weiter als GLIDE springt das Bild: Dann wurde sie versetzt
//   place()                       die Figur wurde versetzt oder gehört einer Szene: show gleitet nicht vom alten Ort herüber
//   reset()                       neuer Abgleich: alle Eingaben vergessen
//   stats() → { running, off, snaps, waiting }   letzte Abweichung in Blöcken, Neuanfänge wegen zu großer Abweichung, unbestätigte Schritte
// }
// Berichtigen: bis SNAP Blöcke je Bestätigung ein Fünftel der Abweichung, gegen Blöcke geprüft. Darüber beginnt es am bestätigten Ort neu.
// Ebenso, wenn die Figur in einem Block steckt (jemand hat ihn dort gesetzt) oder die Abweichung eine halbe Sekunde lang nicht kleiner
// wird: Dann steht eine Kante zwischen beiden Orten. Kommt QUIET Schritte lang kein Stand (die Gastgeberin sichert gerade) oder liegt
// die Bestätigung mehr als WAIT Schritte zurück, wartet die Figur wie die Welt.

import { stepActor } from './movement.js';

export const SNAP = 1.5;
export const RING = 60;         // gemerkte Eingaben: drei Sekunden
export const WAIT = 20;         // unbestätigte Schritte, nach denen das Vorausrechnen anhält: eine Sekunde
export const QUIET = 8;         // Schritte ohne neuen Stand, nach denen es anhält: 0,4 Sekunden
const PULL = 0.2;               // Anteil der Abweichung je Bestätigung
const HELD = 0.3, HELD_MAX = 10;   // Abweichung, die so viele Bestätigungen lang bleibt: Neuanfang
const EASE = 14;                // je Sekunde, mit der ein Rest im Bild ausgleitet
const GLIDE = 4, RUSH = 12;     // so viele Blöcke gleitet das Bild höchstens, so viele je Sekunde. Sichert die Gastgeberin bei langsamer
                                // Leitung mitten im Lauf, ist der Gast bis zu drei Blöcke voraus
const STEP = 1;                 // Höhe einer Stufe, die ein ausgleitendes Bild streifen darf
const STUCK = 0.3;              // Sekunden, die ein ausgleitendes Bild höchstens um einen Block herum braucht. Danach springt es
const EPS = 1e-6;

export function createForecast({ world, physics, dt, wet }) {
  const { moveBody, BODY, solidAt } = physics;
  let on = false;
  let actor = null, motion = null, prev = null;
  let ring = [];                // { seq, input, tempo, pos }   pos nach diesem Schritt
  let acked = -1, quiet = 0, held = 0, off = 0, snaps = 0;
  let shown = null, rest = [0, 0, 0], turn = false;   // zuletzt gezeigter Ort · Rest, der noch ausgleitet · Quelle hat gewechselt
  let around = 0;               // Sekunden, die das Bild schon ohne Unterbrechung um einen Block herum gleitet

  const still = (pos) => moveBody(world, { pos, onGround: false }, [0, 0, 0], dt).onGround;
  function inBlock(pos, from = 0) {
    const r = BODY.radius - EPS;
    for (let y = Math.floor(pos[1] + from + EPS); y < pos[1] + BODY.height - EPS; y++) {
      for (let x = Math.floor(pos[0] - r); x < pos[0] + r; x++) for (let z = Math.floor(pos[2] - r); z < pos[2] + r; z++) if (solidAt(world, x, y, z)) return true;
    }
    return false;
  }
  function advance(entry) {
    prev = actor.pos;
    ({ actor, motion } = stepActor(world, physics, actor, motion, entry.input, dt, entry.tempo, wet));
    entry.pos = [...actor.pos];
  }
  function begin(ack, pos, rise) {
    actor = { pos: [...pos], yaw: 0, pitch: 0 };
    motion = { vel: [0, Number.isFinite(rise) ? rise : 0, 0], onGround: still(pos) };
    prev = actor.pos;
    for (const entry of ring) {
      if (entry.seq === ack) entry.pos = [...pos];
      else if (entry.seq > ack) advance(entry);
    }
    on = true;
    turn = true;
    held = 0;
  }
  function stop() {
    if (on) turn = true;
    on = false;
  }

  return {
    running: () => on,
    stop,
    step(seq, input, tempo = 1) {
      const entry = { seq, input: { ...input }, tempo, pos: null };
      ring.push(entry);
      if (ring.length > RING) ring.shift();
      if (!on) return;
      quiet += 1;
      if (quiet > QUIET || seq - acked > WAIT) stop(); else advance(entry);
    },
    confirm({ ack, pos, rise }) {
      if (!Number.isInteger(ack) || !ring.length || ack < ring[0].seq) { stop(); return; }
      acked = ack;
      quiet = 0;
      const entry = on ? ring.find((e) => e.seq === ack) : null;
      if (!entry?.pos) { begin(ack, pos, rise); return; }
      const gap = pos.map((v, i) => v - entry.pos[i]);
      off = Math.hypot(...gap);
      held = off > HELD ? held + 1 : 0;
      if (off > SNAP || held >= HELD_MAX || (inBlock(actor.pos) && !inBlock(pos))) { snaps += 1; begin(ack, pos, rise); return; }
      if (off < EPS) return;
      const to = moveBody(world, { pos: actor.pos, onGround: motion.onGround }, gap.map((v) => v * PULL / dt), dt).pos;
      const shift = to.map((v, i) => v - actor.pos[i]);
      const moved = (p) => p.map((v, i) => v + shift[i]);
      actor = { ...actor, pos: [...to] };
      prev = moved(prev);
      for (const e of ring) if (e.pos) e.pos = moved(e.pos);
      rest = rest.map((v, i) => v - shift[i]);
    },
    at: (t) => actor.pos.map((v, i) => prev[i] + (v - prev[i]) * t),
    show(pos, seconds) {
      if (turn && shown) {
        const from = shown.map((v, i) => v - pos[i]);
        rest = Math.hypot(...from) > GLIDE ? [0, 0, 0] : from;
      }
      turn = false;
      const far = Math.hypot(...rest), k = far ? Math.max(Math.exp(-EASE * seconds), 1 - RUSH * seconds / far) : 0;
      rest = rest.map((v) => (Math.abs(v * k) < 1e-4 ? 0 : v * k));
      const low = shown ? Math.min(shown[1], pos[1]) : pos[1];
      const was = shown, since = around;
      around = 0;
      shown = pos.map((v, i) => v + rest[i]);
      if (rest.some((v) => v) && inBlock(shown) && !inBlock(pos)) {
        // Nicht durch Boden oder Wand gleiten. Über die Kante einer Stufe schon: Nur die Füße streifen sie, tiefer als beide Orte kommen sie nie
        shown[1] = Math.max(shown[1], low);
        rest[1] = shown[1] - pos[1];
        if (inBlock(shown, STEP)) {
          // Der gerade Weg führt durch einen Block, etwa durch den Sturz über einer Treppe: erst nur hinunter (oder hinauf), sonst nur zur Seite
          around = since + seconds;
          const fall = RUSH * seconds, y = was && was[1] + Math.max(-fall, Math.min(fall, pos[1] - was[1]));
          const way = was && around <= STUCK && [[was[0], y, was[2]], [shown[0], was[1], shown[2]]].find((p) => !inBlock(p, STEP));
          shown = way && Math.hypot(...way.map((v, i) => v - pos[i])) <= GLIDE ? way : [...pos];
          rest = shown.map((v, i) => v - pos[i]);
        }
      }
      return [...shown];
    },
    place() { shown = null; rest = [0, 0, 0]; turn = false; },
    reset() { on = false; ring = []; acked = -1; held = 0; off = 0; this.place(); },
    stats: () => ({ running: on, off, snaps, waiting: ring.length ? ring[ring.length - 1].seq - acked : 0 }),
  };
}
