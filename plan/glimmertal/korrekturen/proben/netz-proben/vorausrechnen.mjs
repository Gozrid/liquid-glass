// Probe zu NETZ-06: Gast rechnet die eigene Figur mit stepActor voraus und gleicht über die bestätigte Meldungsnummer an.
import { mod } from '../../../tests/lib.mjs';
const C = await import(mod('glimmer/content/catalog.js')); const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY } = await import(mod('glimmer/world/collision.js')); const { stepActor } = await import(mod('glimmer/sim/movement.js')); const { newWorld } = await import(mod('glimmer/state.js'));
const blocks = C.blockTable(); const cp = newWorld({ seed: 20261202, generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), startItems: C.WORLD.startItems });
const world = createWorld({ meta: { seed: cp.seed, generator: cp.generator, bounds: cp.bounds }, places: cp.places, blocks, edits: cp.blockEdits });
const phys = { moveBody, BODY }; const DT = 0.05; const start = Object.values(cp.actors)[1];
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
function run({ lat, jit, loss, seed, secs = 300 }) {
  const r = rng(seed); let h = { ...start }, hm = { vel: [0, 0, 0], onGround: false }, g = { ...start }, gm = { ...hm };
  let input = { right: 0, forward: 0, jump: false, yaw: 0, pitch: 0 }, seq = 0, ack = 0, got = -1, remote = input, until = 0, up = [], down = [], hist = new Map(), errs = [], stops = [], snaps = 0, still = 0;
  // Zeit in ms; Bild alle 1000/60, Gast- und Gastgeberschritt je 50 ms, Meldung je Gastschritt
  for (let t = 0, n = 0; t < secs * 1000; t += 5, n++) {
    if (t >= until) { const w = r() < 0.7; input = { right: w && r() < 0.4 ? (r() < 0.5 ? 1 : -1) : 0, forward: w ? (r() < 0.8 ? 1 : -1) : 0, jump: r() < 0.25, yaw: r() * 6.283, pitch: 0 }; until = t + 200 + r() * 1800; still = t; }
    if (n % 10 === 3) {                                         // Gastschritt
      const s = stepActor(world, phys, g, gm, input, DT); g = s.actor; gm = s.motion; seq += 1; hist.set(seq, [...g.pos]); if (hist.size > 60) hist.delete(seq - 60);
      if (r() >= loss) up.push({ at: t + lat + r() * jit, seq, input });
    }
    for (const m of up.filter((m) => m.at <= t)) if (m.seq > ack) { ack = m.seq; remote = m.input; } up = up.filter((m) => m.at > t);
    if (n % 10 === 7) { const s = stepActor(world, phys, h, hm, remote, DT); h = s.actor; hm = s.motion; if (r() >= loss) down.push({ at: t + lat + r() * jit, tick: n, ack, pos: [...h.pos] }); }
    for (const m of down.filter((m) => m.at <= t)) if (m.tick > got && hist.has(m.ack)) {
      got = m.tick; const e = m.pos.map((v, i) => v - hist.get(m.ack)[i]); const d = Math.hypot(...e); errs.push(d);
      const k = d > 1.5 ? 1 : 0.2; if (k === 1) snaps += 1; const old = g.pos; const want = e.map((v) => v * k); const pos = k === 1 ? m.pos : old.map((v, i) => v + want[i]);
      const mv = k === 1 ? { pos } : moveBody(world, { pos: old, onGround: gm.onGround }, want.map((v) => v / DT), DT); const sh = mv.pos.map((v, i) => v - old[i]);
      g = { ...g, pos: [...mv.pos] }; for (const p of hist.values()) for (let i = 0; i < 3; i++) p[i] += sh[i];
    } down = down.filter((m) => m.at > t);
    if (!input.forward && !input.right && !input.jump && t - still === 1000) stops.push(Math.hypot(...h.pos.map((v, i) => v - g.pos[i])));
  }
  return `hin ${lat} ms ± ${jit}, Verlust ${loss * 100} %: Abweichung Median ${q(errs, 0.5).toFixed(3)}, 95 % ${q(errs, 0.95).toFixed(2)}, höchstens ${q(errs, 1).toFixed(2)} Blöcke; harte Sprünge ${snaps} in ${secs} s; 1 s nach dem Anhalten höchstens ${Math.max(...stops).toFixed(3)} daneben`;
}
for (const [lat, jit, loss] of [[1, 2, 0], [20, 10, 0], [50, 30, 0.01], [100, 60, 0.03]]) for (const seed of [1, 2]) console.log(run({ lat, jit, loss, seed }));
