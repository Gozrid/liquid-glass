// Probe zu G: Sichtlinien der Rätselentwürfe in der echten Welt.
import { partie } from '../../../berichte/review/2026-12-22/geschichte/skripte/basis.mjs';
import { mod } from '../../../tests/lib.mjs';
const { raycast, BODY } = await import(mod('glimmer/world/collision.js'));
const g = partie(); const add = (a, b) => a.map((n, i) => n + b[i]);
const eye = (c) => [c[0] + .5, c[1] + BODY.eye, c[2] + .5];
const sees = (from, cell) => { const e = eye(from), m = cell.map((n) => n + .5), d = m.map((n, i) => n - e[i]), l = Math.hypot(...d); const h = raycast(g.world(), e, d, l); return !h || h.hit.join() === cell.join() ? l.toFixed(1) : 'verdeckt'; };
const W = g.anchor('spiegelsee', 'schleuse-west'), E = g.anchor('spiegelsee', 'schleuse-ost');
const col = (o) => [0, 1, 2, 3].map((y) => add(o, [0, y, 0]));
const eastShow = col(add(E, [2, 0, -2])), westShow = col(add(W, [-2, 0, -2])), walls = [...col(add(E, [1, 0, -2])), ...col(add(W, [-1, 0, -2]))];
console.log('frei:', [...eastShow, ...westShow, ...walls].every((p) => g.world().getBlock(...p) === 'block.air'));
g.open((s) => { s.blockEdits = [...[...eastShow, ...westShow].map((pos) => ({ pos, blockId: 'block.glass' })), ...walls.map((pos) => ({ pos, blockId: 'block.former_stone' }))]; });
console.log('Ost sieht Ostpegel', eastShow.map((c) => sees(E, c)), 'West sieht Ostpegel', eastShow.map((c) => sees(W, c)));
console.log('West sieht Westpegel', westShow.map((c) => sees(W, c)), 'Ost sieht Westpegel', westShow.map((c) => sees(E, c)));
const mw = g.anchor('daemmermoor', 'moorlicht-west'), mo = g.anchor('daemmermoor', 'moorlicht-ost');
const P = { becken: [5, -2, -1], baumWest: [-3, 2, -5], baumOst: [14, 3, 1], torbalken: [6, 2, 3] };
for (const [n, o] of Object.entries(P)) { const c = add(mw, o); console.log('Moor', n, c.join(), g.world().getBlock(...c), 'von West', sees(mw, c), 'von Ost', sees(mo, c)); }
const k = g.anchor('kammgebirge', 'winde'), ow = add(k, [-16, -5, -17]);
for (const c of [[12, 5, 23], [11, 5, 23], [18, 5, 17]]) console.log('Kamm', c.join(), g.world().getBlock(...add(ow, c)), 'Boden', g.world().getBlock(...add(ow, [c[0], c[1] - 1, c[2]])), 'von Winde', sees(k, add(ow, c)));
