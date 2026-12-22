// Entwurf Schwimmen: stepActor mit Wasserabfrage. Kommt man nach dem Sturz aus See, Moor und Bach wieder heraus? Wie viele Fallen bleiben?
const R = new URL('../../../../../', import.meta.url).pathname, G = R + 'assets/js/os/store/apps/glimmer/';
const { build, places } = await import(R + 'plan/glimmertal/berichte/review/2026-12-22/welt/basis.mjs');
const M = await import(G + 'sim/movement.js'), P = await import(G + 'world/collision.js'), { createWater, sourcesOf } = await import(G + 'sim/water.js'), { generatedWater } = await import(G + 'world/terrain.js');
const SWIM_UP = 4.5, SINK = 3;
export function step(world, a, m, inp, dt, wet) {
  const x = Math.floor(a.pos[0]), z = Math.floor(a.pos[2]), feet = wet(x, Math.floor(a.pos[1] + 0.05), z), chest = wet(x, Math.floor(a.pos[1] + 0.9), z);
  // Der Kern: im Wasser ersetzt die Eingabe die Fallgeschwindigkeit. Brust nass: steigen oder sinken. Nur Füße nass: wie vom Boden abspringen.
  let mm = m; const rise = (v) => ({ vel: [0, v + M.GRAVITY * dt, 0], onGround: false });   // gleicht die Schwerkraft dieses Schritts aus
  const top = Math.floor(a.pos[1] + 0.05) + 1;                                                  // Wasserspiegel, wenn nur die Füße nass sind
  if (inp.jump && (chest || (feet && top - a.pos[1] > 0.3))) mm = rise(SWIM_UP);
  else if (inp.jump && feet) mm = rise(Math.sqrt(2 * M.GRAVITY * (top + 1.35 - a.pos[1])) - M.GRAVITY * dt / 2);                                           // Abstoßen an der Oberfläche
  else if (chest && !m.onGround) mm = m.vel[1] <= -SINK ? rise(-SINK) : m;
  return M.stepActor(world, P, a, mm, inp, dt);
}
import { ledge } from './ort.mjs'; if (process.argv[2]) places.push(ledge());
for (const seed of [20261202, 7, 99]) { const w = build(seed), water = createWater({ world: w.world, blocks: w.world.blocks, sources: [...sourcesOf({ world: w.world, places }), ...generatedWater(w.meta).filter((p) => w.world.getBlock(...p) === 'block.water')] }); water.settle(); const wet = (x, y, z) => water.levelAt(x, y, z) >= 4;
  const run = (pos, input, n) => { let a = { id: 'a', slot: 1, pos, yaw: 0, pitch: 0 }, m = { vel: [0, 0, 0], onGround: true }, top = -9, t = null; for (let i = 0; i < n; i++) { ({ actor: a, motion: m } = step(w.world, a, m, input(i, a), .05, wet)); if (m.onGround && a.pos[1] >= 20 - 1e-6 && t === null) t = i * .05; } return { pos: a.pos, t }; };
  for (const [name, start, yaw] of [['Moor Nord', [-26.5, 20, 21.5], 0], ['Moor zwischen den Armen', [-26.5, 20, 22.5], Math.PI], ['See Ost', [.5, 20, 50.5], -Math.PI / 2], ['See West', [.5, 20, 50.5], Math.PI / 2], ['See obere Kammer', [.5, 20, 41.5], -Math.PI / 2]]) {
    const low = run(start, () => ({ forward: 1, yaw }), 40).pos; let ok = 0, best = 99; for (let k = 0; k < 16; k++) { const r = run(low, () => ({ forward: 1, jump: true, yaw: k * Math.PI / 8 }), 200); if (r.t !== null) { ok++; best = Math.min(best, r.t); } } console.log(seed, name, 'Grund y', low[1].toFixed(2), '→ in', ok, 'von 16 Richtungen heraus, schnellste', best.toFixed(1), 's'); }
  const lake = w.sites.lakes[0]; let a = run([lake.x + .5, 30, lake.z + .5], () => ({}), 100).pos; console.log(seed, 'Wildnissee Mitte ab', a.map((v) => v.toFixed(1)).join(), 'Oberfläche/Ufer:', run(a, () => ({ forward: 1, jump: true, yaw: 0 }), 400).pos.map((v) => v.toFixed(1)).join()); }
