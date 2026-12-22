// Sturz vom Steg (Spiegelsee) und vom Bohlenweg (Dämmermoor) mit der echten Bewegung (stepActor + moveBody, 20 Schritte/s):
// 60 s laufen und springen in 16 Richtungen und zufällig. Kommt die Figur wieder auf den Weg?
import { build } from './basis.mjs';
import { stepActor } from '../../../../../../assets/js/os/store/apps/glimmer/sim/movement.js';
import * as physics from '../../../../../../assets/js/os/store/apps/glimmer/world/collision.js';
const run = (w, pos, input, n, m = { vel: [0, 0, 0], onGround: true }) => { let a = { id: 'a', slot: 1, pos, yaw: 0, pitch: 0 }, top = pos[1]; for (let i = 0; i < n; i++) { const r = stepActor(w.world, physics, a, m, typeof input === 'function' ? input(i, a) : input, 0.05); a = r.actor; m = r.motion; top = m.onGround ? Math.max(top, a.pos[1]) : top; } return { pos: a.pos, top, m }; };
for (const seed of [20261202, 7, 99]) { const w = build(seed);
  for (const [name, start, yaw] of [['Moor, Bohlenweg nach Norden', [-26.5, 20, 21.5], 0], ['Moor, zwischen den Armen', [-26.5, 20, 22.5], Math.PI], ['See, Steg nach Osten', [0.5, 20, 50.5], -Math.PI / 2], ['See, Steg nach Westen', [0.5, 20, 50.5], Math.PI / 2], ['See, obere Kammer', [0.5, 20, 41.5], -Math.PI / 2]]) {
    const f = run(w, start, { forward: 1, yaw }, 30), low = f.pos; let best = low[1], out = 0, s = 12345; const rnd = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 2 ** 32;
    for (let k = 0; k < 40; k++) { let y = k < 16 ? k * Math.PI / 8 : 0; const r = run(w, low, (i) => { if (k >= 16 && i % 15 === 0) y = rnd() * 6.283; return { forward: 1, jump: true, yaw: y }; }, 1200); best = Math.max(best, r.top); if (r.top >= 20) out++; }
    console.log(`Startwert ${seed} · ${name}: nach dem Sturz auf y ${low[1].toFixed(2)} (Weg y 20), höchster Stand danach ${best.toFixed(2)}, ${out} von 40 Versuchen zurück auf dem Weg`);
  } }
