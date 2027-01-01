// 7k.mjs — Glimmertal 7K: Paketszene für Gefahr und Kampf. Eine Seite je Profil: ?rolle=gast spielt nur Deltas ein, sonst
// rechnet die Seite als Gastgeberin (Systeme day und creatures). Der Browserlauf (browser/7k.mjs) reicht Stände und Deltas
// zwischen zwei Browserkontexten weiter. Gezeichnet wird wie in der Partie nach dem Anschluss: Wesen aus creatureProps,
// Wächter aus guardianProps, Himmel aus skyAt, gehaltenes Licht als Punktlicht.
import { createStage } from '../../../../../assets/js/os/store/apps/glimmer/stage.js';
import { skyAt } from '../../../../../assets/js/os/store/apps/glimmer/render/sky.js';
import { timeOf } from '../../../../../assets/js/os/store/apps/glimmer/sim/clock.js';
import { creatureCenter, creatureProps, mutOf } from '../../../../../assets/js/os/store/apps/glimmer/sim/creatures.js';
import { guardianHeight, guardianProps, strikeOf } from '../../../../../assets/js/os/store/apps/glimmer/sim/encounters.js';
import { CARRY_LIGHT } from '../../../../../assets/js/os/store/apps/glimmer/content/creatures.js';
import { STORY_CHAPTERS } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import {
  blocks, bySlot, fallState, galleryState, guardianScene, placed, read, save, scene, SPOTS,
} from './7k-fixture.mjs';

const $ = (id) => document.getElementById(id);
const role = new URLSearchParams(location.search).get('rolle') === 'gast' ? 'gast' : 'gastgeberin';
const ownSlot = role === 'gast' ? 2 : 1;
let sc = null, stage = null, tick = 0, aim = null, outbox = [];
const TICK = 0.05;

function build(state) {
  stage?.dispose();
  sc = scene(state, { host: role === 'gastgeberin' });
  tick = sc.sim.readState().clock.tick;
  stage = createStage({ root: $('stage'), blocks, world: sc.world, view: 4, mode: 'first', label: 'Schattenprobe' });
  outbox = [];
  status();
}

function stateFor(name, peaceful) {
  switch (name) {
    case 'stollen': return placed({ hour: 12, peaceful }, SPOTS.stollen, 15);
    case 'hof': return placed({ hour: 22, peaceful }, SPOTS.hof);
    case 'fall': return fallState({ peaceful });
    case 'galerie': return galleryState();
    case 'waechter': return guardianScene('altwald', peaceful, 21).state;
    default: return placed({ hour: 22, peaceful });
  }
}

function status() {
  const s = sc.sim.readState();
  const creatures = Object.keys(s.records.creature ?? {}).length;
  const fights = bySlot(s).map((a) => {
    const f = s.records.fight?.[a.id];
    return `Figur ${a.slot}: Mut ${mutOf(f, tick)}, Kraft ${s.records.energy?.[a.id]?.value ?? 100}${f?.down ? ', gefallen' : ''}`;
  });
  const t = timeOf(tick);
  $('role').textContent = role === 'gast' ? 'Gast (Figur 2): spielt Deltas ein' : 'Gastgeberin (Figur 1): rechnet Wesen und Regeln';
  $('status').textContent = `${String(Math.floor(t.minute / 60) % 24).padStart(2, '0')}:${String(t.minute % 60).padStart(2, '0')} · ${creatures} Wesen · ${fights.join(' · ')}`;
  $('status').dataset.creatures = String(creatures);
}

function feedback(slot, kind, result) {
  $('result').dataset.accepted = String(result.accepted);
  $('result').dataset.reason = result.reason ?? '';
  $('result').textContent = `Figur ${slot}: ${kind} ${result.accepted ? 'angenommen' : 'abgelehnt (' + result.reason + ')'}`;
}

/** Kamerahaltung aus Blickpunkt und Ziel (wie 6fin). */
function poseOf(from, to) {
  const d = to.map((v, i) => v - from[i]);
  return { pos: [from[0], from[1] - 1.62, from[2]], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) };
}

function guardians(s) {
  return guardianProps(STORY_CHAPTERS, s.records, sc.anchor, s.clock.tick);
}

/** Blick für Bilder: auf das nächste Wesen, den Wächter oder frei; sonst aus den Augen der eigenen Figur. */
function cameraPose(s) {
  const actors = bySlot(s);
  const me = actors[ownSlot - 1];
  if (aim?.from) return poseOf(aim.from, aim.to);
  if (aim === 'creature' || aim === 'creatures') {
    const all = Object.entries(s.records.creature ?? {});
    if (all.length) {
      const centers = all.map(([id, c]) => creatureCenter(c, tick, id));
      const near = centers.sort((a, b) => Math.hypot(a[0] - me.pos[0], a[2] - me.pos[2]) - Math.hypot(b[0] - me.pos[0], b[2] - me.pos[2]))[0];
      const to = aim === 'creatures' ? centers.reduce((m, c) => m.map((v, i) => v + c[i] / centers.length), [0, 0, 0]) : near;
      const d = [me.pos[0] - to[0], me.pos[2] - to[2]];
      const len = Math.hypot(...d) || 1;
      const back = aim === 'creatures' ? 7.5 : 4.2;
      const from = [to[0] + d[0] / len * back, Math.max(to[1], me.pos[1]) + (aim === 'creatures' ? 2.4 : 1.4), to[2] + d[1] / len * back];
      return poseOf(from, to);
    }
  }
  if (aim === 'guardian') {
    const [g] = guardians(s);
    if (g) {
      const to = [g.pos[0], g.pos[1] + guardianHeight(g.id) * 0.55, g.pos[2]];
      const d = [me.pos[0] - g.pos[0], me.pos[2] - g.pos[2]];
      const len = Math.hypot(...d) || 1;
      return poseOf([g.pos[0] + d[0] / len * 6, g.pos[1] + 2.4, g.pos[2] + d[1] / len * 6], to);
    }
  }
  return { pos: me.pos, yaw: me.yaw, pitch: me.pitch };
}

function frame(now) {
  if (sc) {
    const s = sc.sim.readState();
    const actors = bySlot(s);
    stage.look(cameraPose(s));
    const lights = [];
    const drawn = actors.map((a) => {
      const f = s.records.fight?.[a.id];
      const carry = f?.carry ?? null;
      const glow = CARRY_LIGHT[carry] ?? 0;
      lights.push({ pos: [a.pos[0], a.pos[1] + 1.15, a.pos[2]], radius: glow || 6, strength: glow ? 1 : 0.45 });
      return { ...a, look: s.records.look?.[a.id], held: carry ?? (a.slot === 1 ? 'item.weapon.staff' : null), hidden: !aim && a.slot === ownSlot };
    });
    const props = [...creatureProps({ records: s.records, tick }), ...guardians(s)];
    stage.draw({ actors: drawn, marks: [], sky: skyAt(timeOf(tick).minute), lights, props, time: now / 1000 });
  }
  requestAnimationFrame(frame);
}

window.k7 = {
  role,
  /** Gastgeberin: neue Szene, Rückgabe der gespeicherte Stand für den Gast. */
  init(name, peaceful = false) {
    build(stateFor(name, peaceful));
    return save(sc.sim.readState());
  },
  /** Gast: Stand der Gastgeberin laden. */
  load(text) { build(read(text)); return true; },
  /** Gastgeberin: n Schritte zu 50 ms ohne Eingaben (inputs je Figur optional), Rückgabe { tick, deltas }. */
  steps(n, inputs = {}) {
    const deltas = [];
    for (let i = 0; i < n; i++) {
      const out = sc.sim.step(TICK, inputs);
      tick = out.tick;
      for (const { delta, chunks } of out.deltas) { deltas.push(delta); if (chunks?.length) stage.dirty(chunks); }
    }
    status();
    return { tick, deltas };
  },
  /** Gast: Deltas der Gastgeberin einspielen, Uhr der Darstellung nachführen. */
  apply(deltas, at) {
    let n = 0;
    for (const d of deltas) {
      const r = sc.sim.applyDelta(d);
      if (r.applied) n += 1;
      if (r.chunks?.length) stage.dirty(r.chunks);
    }
    tick = Math.max(sc.sim.readState().clock.tick, at ?? 0);
    status();
    return n;
  },
  /** Gastgeberin: Aktion einer Figur. */
  act(slot, kind, payload) {
    const s = sc.sim.readState();
    const actor = bySlot(s)[slot - 1];
    const out = sc.sim.submitAction({ actorId: actor.id, actionId: (s.lastActions[actor.id]?.actionId ?? 0) + 1, kind, payload });
    if (out.chunks?.length) stage.dirty(out.chunks);
    feedback(slot, kind, out.result);
    status();
    return { result: out.result, delta: out.delta };
  },
  /** Gastgeberin: Treffer auf das nächste Wesen in Reichweite der Figur (oder null). */
  nearest(slot) {
    const s = sc.sim.readState();
    const a = bySlot(s)[slot - 1];
    const eye = [a.pos[0], a.pos[1] + 1.62, a.pos[2]];
    let best = null;
    for (const [id, c] of Object.entries(s.records.creature ?? {})) {
      const m = creatureCenter(c, tick, id);
      const d = Math.hypot(m[0] - eye[0], m[1] - eye[1], m[2] - eye[2]);
      if (!best || d < best.d) best = { id, d };
    }
    return best;
  },
  strike() { return strikeOf(guardians(sc.sim.readState())[0]); },
  guardians: () => guardians(sc.sim.readState()),
  creatures: () => creatureProps({ records: sc.sim.readState().records, tick }),
  state: () => sc.sim.readState(),
  tick: () => tick,
  aim(what) { aim = what; },
  stats: () => stage.stats(),
};

$('start').onclick = () => { if (role === 'gastgeberin') window.k7.init($('scene').value, $('peaceful').checked); };
$('run').onclick = () => { if (role === 'gastgeberin') window.k7.steps(40); };
if (role === 'gastgeberin') window.k7.init('wiese');
requestAnimationFrame(frame);
