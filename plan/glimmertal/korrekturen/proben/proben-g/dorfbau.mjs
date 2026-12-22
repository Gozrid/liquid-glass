// Probe zu G: Passen die vorgeschlagenen Dorfbauten in freie Zellen, und bleiben alle Tageswege erhalten?
import { partie, C, P, CAT } from '../../../berichte/review/2026-12-22/geschichte/skripte/basis.mjs';
const g = partie(); const w = () => g.world(), A = (p, i) => g.anchor(p, i), O = [-21, 12, -51];
const L = (x, y, z) => [x + O[0], y + 20, z + O[2]];
const add = (a, b) => a.map((n, i) => n + b[i]);
const BAU = {
  bank: [[2, 0, 21], [3, 0, 21], [4, 0, 21]].map((c) => [L(...c), 'block.plank']),
  tafel: [[3, 0, 22], [4, 0, 22], [3, 1, 22], [4, 1, 22]].map((c) => [L(...c), 'block.plank']),
  stock: [[10, 0, 20], [10, 1, 20]].map((c) => [L(...c), 'block.thatch']),
  marken: [[0, 0, -2], [0, 0, 2]].map((c) => [add(A('altwald', 'eingang'), c), 'block.plank']),
  steglicht: [[[-1, 0, 3], 'block.log'], [[-1, 1, 3], 'block.lantern']].map(([c, b]) => [add(A('spiegelsee', 'waechter'), c), b]),
  linden: [[25, 0, 25, 'log'], [25, 1, 25, 'leaves'], [25, 0, 28, 'log'], [25, 1, 28, 'leaves'], [24, 0, 25, 'fence'], [26, 0, 25, 'fence'], [24, 0, 28, 'fence'], [26, 0, 28, 'fence']].map(([x, y, z, b]) => [L(x, y, z), 'block.' + b]),
  brunnen: [...[17, 18, 19].flatMap((z) => [22, 23, 24].map((x) => [x, z])).map(([x, z]) => [L(x, 0, z), x === 23 && z === 18 ? 'block.water' : 'block.cobble']),
    ...[1, 2].flatMap((y) => [[22, y, 18], [24, y, 18]]).map((c) => [L(...c), 'block.log']), ...[22, 23, 24].map((x) => [L(x, 3, 18), 'block.roof'])],
};
for (const [n, cells] of Object.entries(BAU)) console.log(n, cells.map(([p]) => w().getBlock(...p).slice(6) + '/' + w().getBlock(p[0], p[1] - 1, p[2]).slice(6)).join(' '));
const wo = () => { const out = {}; for (const [t, d] of [['arbeit', 2], ['markt', 3], ['fest', 12]]) { g.tick(C.tickAt(d, t === 'arbeit' ? 9 : 12, t === 'markt' ? 25 : 30)); for (const p of g.village().peopleAt(g.st().clock.tick)) (out[p.id] ??= []).push(p.activity + '@' + p.pos.map(Math.floor).join(',')); } return out; };
const vor = wo(); g.open((s) => { s.blockEdits = [...(s.blockEdits ?? []), ...Object.values(BAU).flat().map(([pos, blockId]) => ({ pos, blockId }))]; }); const nach = wo();
for (const id of Object.keys(vor)) console.log(id, vor[id].join(' | '), vor[id].join() === nach[id].join() ? '= gleich' : '→ ' + nach[id].join(' | '));
