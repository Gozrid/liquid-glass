// picture.js — Glimmertal: übersetzt das Bild einer Szene (scene/timeline.js · sceneAt) in Figuren, Gegenstände, Lichter und Marken der
// Darstellung. Partie und Szenenwerkstatt zeichnen damit dasselbe. Rein, in Node ladbar. Vertrag: technik.md 17.4 und 17.5.
//
// picture({ state, k = 1, scene, actorId, actors, records, people = [], guardians = [], glowOf }) → { actors, props, lights, marks, hides(kind, id) }
//   k         Anteil des Szenenbilds: Beim Hinein- und Hinausgleiten stehen die Figuren zwischen Spielstand und Szene
//   actors    { [actorId]: { pos, yaw, slot } } wirklicher Stand der Spielfiguren · people  Bewohner zur laufenden Uhr
//   guardians Wächter des Spiels (sim/encounters.js): Wer in cast steht, erscheint nur in seiner Szenenfassung. Sein Kopfschütteln (no) gilt auch dort
//   glowOf(itemId) → Lichtkreis des Gegenstands in einer Hand oder 0
//   hides(kind, id) → true für Gegenstände des Spiels, die in Szenen nichts zu suchen haben (Schatten, Wesen, Glimmerwesen, Wächter), und für
//             Glocke, Tafel und Drachen des Dorfs (id 'dorf.…', content/people/builds.js), sobald die Szene ihre eigenen zeigt

import { GUARDIANS } from '../content/creatures.js';
import { personDef } from '../content/people/index.js';
import { figureOf } from './setting.js';

const HAND = 1.15;
const FAR = 44;                        // so weit vom Blickpunkt erscheinen Bewohner, die nicht mitspielen
const ROOM = 1.3;                      // so nah an einer Figur der Szene stehen sie im Weg
const GLIDE = 6;                       // weiter gleitet keine Figur zwischen Spielstand und Szene
const HIDDEN = new Set(['creature', 'pet', 'shadow', 'guardian']);
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const turn = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };

export function picture({ state, k = 1, scene, actorId, actors: real, records, people = [], guardians = [], glowOf = () => 0 }) {
  const actors = [], props = [], lights = [], marks = [], { camera } = state;
  const own = (id) => figureOf(id, { actors: real, actorId });
  const shown = new Set();
  for (const f of state.figures) {
    const id = own(f.id), home = id ? real[id] : people.find((p) => p.id === f.id) ?? null;
    shown.add(id ?? f.id);
    let { pos, yaw } = f;
    if (k < 1 && home && dist(home.pos, pos) < GLIDE) { pos = pos.map((v, i) => lerp(home.pos[i], v, k)); yaw = (home.yaw ?? 0) + turn(home.yaw ?? 0, yaw) * k; }
    if (GUARDIANS[f.id]) {
      if (f.visible) props.push({ kind: 'guardian', id: f.id, pos, yaw, look: GUARDIANS[f.id], scene: true, speaking: f.speaking, swing: f.moving ? Math.sin(state.t * 4.6) : 0,
        no: guardians.find((g) => g.id === f.id)?.no ?? null,
        pose: f.gesture ? { kind: f.gesture.kind, age: f.gesture.age, prev: f.gesture.prev } : null });
      continue;
    }
    const gesture = f.gesture && { kind: f.gesture.kind, age: f.gesture.age, ...(f.gesture.target ? { target: f.gesture.target } : {}),
      ...(f.gesture.with ? { with: own(f.gesture.with) ?? `npc.${f.gesture.with}` } : {}) };
    actors.push({ id: id ?? `npc.${f.id}`, ...(id ? { slot: real[id].slot } : {}), pos, yaw, pitch: 0, look: id ? records.look?.[id] || undefined : personDef(f.id)?.look,
      held: f.held ?? null, gesture: gesture || null, hidden: !f.visible, speaking: f.speaking, ...(f.thread ? { thread: { target: f.thread } } : {}) });
    if (!f.visible) continue;
    const glow = f.held ? glowOf(f.held) : 0;
    if (glow > 0) lights.push({ pos: [pos[0], pos[1] + HAND, pos[2]], radius: glow, strength: 1 });
    if (f.thread) lights.push({ pos: f.thread, radius: 6, strength: 0.8 });
  }
  // Wer nicht mitspielt, geht seinem Tag nach, steht aber nie im Bild einer Figur oder vor der Kamera
  if (!scene.alone) for (const p of people) {
    if (shown.has(p.id) || dist(p.pos, camera.target ?? camera.eye) > FAR) continue;
    const head = [p.pos[0], p.pos[1] + 1.1, p.pos[2]];
    if (state.figures.some((f) => f.visible && dist(f.pos, p.pos) < ROOM) || inView(camera, head, state)) continue;
    actors.push({ id: `npc.${p.id}`, pos: p.pos, yaw: p.yaw ?? 0, look: p.look });
  }
  for (const g of guardians) if (!shown.has(g.id)) props.push(g);
  props.push(...state.props);
  lights.unshift(...state.lights);
  if (state.beacon) marks.push({ pos: state.beacon, kind: 'goal' });
  return { actors, props, lights, marks, hides: (kind, id = '') => HIDDEN.has(kind) || (String(id).startsWith('dorf.') && state.props.some((p) => p.kind === kind)) };
}

/** Steht jemand dicht vor der Kamera oder zwischen ihr und den Figuren? */
function inView({ eye, target }, head, state) {
  if (dist(eye, head) < 2.2) return true;
  const goals = state.figures.filter((f) => f.visible).map((f) => [f.pos[0], f.pos[1] + 1.3, f.pos[2]]);
  for (const goal of goals.length ? goals : target ? [target] : []) {
    const d = goal.map((v, i) => v - eye[i]), len = Math.hypot(...d) || 1, along = Math.min(1, Math.max(0, head.reduce((s, v, i) => s + (v - eye[i]) * d[i], 0) / (len * len)));
    if (len < 16 && along < 0.95 && dist(head, eye.map((v, i) => v + d[i] * along)) < 0.8) return true;
  }
  return false;
}
