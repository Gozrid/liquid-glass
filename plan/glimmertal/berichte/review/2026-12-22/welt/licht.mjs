// Licht nach vielen Änderungen: geänderte Welt gegen frisch gebaute Welt und gegen eine unabhängige Gesamtausbreitung; gemeldete Teilstücke gegen tatsächlich veränderte.
import { places, blocks, metaOf } from './basis.mjs';
import { createWorld } from '../../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import { chunksIn } from '../../../../../../assets/js/os/store/apps/glimmer/world/coords.js';
const S = 192, H = 64, O = 96, N = S * S * H, idx = (x, y, z) => x + O + S * (z + O + S * y);
const pass = blocks.list.map((b) => !!b.lightThrough), glow = blocks.list.map((b) => b.light | 0);
function reference(w) { const id = new Uint16Array(N), sky = new Uint8Array(N), loc = new Uint8Array(N), Q = Array.from({ length: 16 }, () => []), L = Array.from({ length: 16 }, () => []);
  for (let y = 0; y < H; y++) for (let z = -O; z < O; z++) for (let x = -O; x < O; x++) id[idx(x, y, z)] = w.getIndex(x, y, z);
  for (let i = 0; i < S * S; i++) for (let y = H - 1, o = true; y >= 0; y--) { const j = i + S * S * y; if (!pass[id[j]]) o = false; if (o) { sky[j] = 15; Q[15].push(j); } if (glow[id[j]]) { loc[j] = glow[id[j]]; L[loc[j]].push(j); } }
  // Zellen außerhalb der Welt haben Himmelslicht 15: Randzellen beginnen mit 14
  for (let y = 0; y < H; y++) for (let z = 0; z < S; z++) for (let x = 0; x < S; x++) if (x === 0 || z === 0 || x === S - 1 || z === S - 1 || y === 0 || y === H - 1) { const j = x + S * (z + S * y); if (pass[id[j]] && sky[j] < 14) { sky[j] = 14; Q[14].push(j); } }
  for (const [f, B] of [[sky, Q], [loc, L]]) for (let v = 15; v > 1; v--) for (let k = 0; k < B[v].length; k++) { const j = B[v][k]; if (f[j] !== v) continue; const y = (j / (S * S)) | 0, r = j - y * S * S, z = (r / S) | 0, x = r % S; for (const n of [x ? j - 1 : -1, x < S - 1 ? j + 1 : -1, z ? j - S : -1, z < S - 1 ? j + S : -1, y ? j - S * S : -1, y < H - 1 ? j + S * S : -1]) if (n >= 0 && pass[id[n]] && f[n] < v - 1) { f[n] = v - 1; B[v - 1].push(n); } }
  return { sky, loc }; }
let r = 99; const rnd = (n) => { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return Math.floor(r / 2 ** 32 * n); };
const hash = (w, c) => { const m = w.meshInput(c, 0); let h = 7; for (const a of [m.blocks, m.light]) for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i], 0x01000193) + i | 0; return h; };
const IDS = ['block.air', 'block.air', 'block.air', 'block.stone', 'block.lantern', 'block.planks', 'block.glass', 'block.leaves'].filter((b) => b in blocks.index);
const all = chunksIn(metaOf(1).bounds); let miss = 0, extra = 0, badFresh = 0, badRef = 0, edits = 0, rounds = 0;
for (const seed of [20261202, 2442966583, 77]) { const w = createWorld({ meta: metaOf(seed), places, blocks }); let h0 = new Map(all.map((c) => [c.join(), hash(w, c)]));
  for (let round = 0; round < 40; round++) { const cx = rnd(180) - 90, cz = rnd(180) - 90, cy = 6 + rnd(30), e = Array.from({ length: 1 + rnd(60) }, () => ({ pos: [Math.max(-96, Math.min(95, cx + rnd(12) - 6)), Math.max(1, Math.min(63, cy + rnd(12) - 6)), Math.max(-96, Math.min(95, cz + rnd(12) - 6))], blockId: IDS[rnd(IDS.length)] }));
    const said = new Set(w.applyChanges(e).map((c) => c.join())); edits += e.length; rounds++; const h1 = new Map(all.map((c) => [c.join(), hash(w, c)])); for (const [k, v] of h1) { const ch = v !== h0.get(k); if (ch && !said.has(k)) miss++; if (!ch && said.has(k)) extra++; } h0 = h1; }
  const f = createWorld({ meta: metaOf(seed), places, blocks, edits: w.edits() }); for (const c of all) if (hash(f, c) !== h0.get(c.join())) badFresh++;
  const R = reference(w); for (let y = 0; y < H; y++) for (let z = -O; z < O; z++) for (let x = -O; x < O; x++) { const l = w.lightAt(x, y, z), i = idx(x, y, z); if (l.sky !== R.sky[i] || l.local !== R.loc[i]) { if (badRef++ < 5) console.log('Abweichung', seed, x, y, z, JSON.stringify(l), R.sky[i], R.loc[i]); } } }
console.log(`${rounds} Runden, ${edits} Änderungen, 3 Welten: nicht gemeldete veränderte Teilstücke ${miss}, unnötig gemeldete ${extra}, Teilstücke anders als frische Welt ${badFresh}, Zellen anders als unabhängige Ausbreitung ${badRef} von ${3 * N}`);
