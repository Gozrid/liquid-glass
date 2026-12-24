// Probe zu G: Von welchen Standplätzen im Moor kann der Faden die vier Wegpunkte beleuchten (Leuchtkreis 2,5)?
import { partie } from '../../../berichte/review/2026-12-22/geschichte/skripte/basis.mjs';
import { mod } from '../../../tests/lib.mjs';
const { raycast, BODY } = await import(mod('glimmer/world/collision.js'));
const g = partie(), w = g.world(); const mw = g.anchor('daemmermoor', 'moorlicht-west'); const [ox, , oz] = [mw[0] + 31, 0, mw[2] - 24];
const free = (x, y, z) => w.getBlock(x, y, z) === 'block.air';
const ST = {}; const put = (n, x0, x1, z0, z1) => { ST[n] = []; for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (free(x + ox, 20, z + oz)) ST[n].push([x + ox, 20, z + oz]); };
put('Nordsteg', -29, -23, 21, 22); put('West', -32, -30, 21, 26); put('Suedsteg', -29, -21, 25, 26); put('Ost', -22, -19, 20, 25);
const lights = (s, c) => { const e = [s[0] + .5, 20 + BODY.eye, s[2] + .5], m = c.map((n) => n + .5);
  for (const dy of [0, 1.2, -1.2, 2]) for (const dx of [0, 1.2, -1.2]) for (const dz of [0, 1.2, -1.2]) { const d = [m[0] + dx - e[0], m[1] + dy - e[1], m[2] + dz - e[2]], l = Math.hypot(...d); const h = raycast(w, e, d.map((v) => v / l), 16); if (!h) continue;
    const p = e.map((v, i) => v + d[i] / l * h.distance); if (Math.hypot(...p.map((v, i) => v - m[i])) <= 2.3) return true; } return false; };
const C = { becken: [-26, 19, 24], baumWest: [-34, 22, 20], baumSuedwest: [-34, 23, 26], baumOst: [-17, 23, 26], torWest: [-27, 22, 26], torbalken: [-25, 22, 26], steg: [-26, 20, 22] };
for (const [n, c] of Object.entries(C)) { const p = [c[0] + ox, c[1], c[2] + oz]; console.log(n.padEnd(13), Object.entries(ST).map(([k, s]) => `${k} ${s.filter((x) => lights(x, p)).length}/${s.length}`).join(' · ')); }
