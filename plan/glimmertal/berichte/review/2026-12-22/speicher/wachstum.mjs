// Größe und Dauer des Sicherns bei wachsender Welt (Node, Ersatzdatenbank: nur Rechenanteil, ohne IndexedDB-Schreiben).
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
const { applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { validateWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const blocks = blockTable();
const w = JSON.parse(fs.readFileSync(new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url), 'utf8')).world;
const ms = async (fn) => { let best = 1e9; for (let i = 0; i < 3; i++) { const t = performance.now(); await fn(); best = Math.min(best, performance.now() - t); } return Math.round(best); };
for (const n of [355, 5000, 20000, 60000]) {
  const cp = structuredClone(w); const seen = new Map();
  for (let i = 0; seen.size < n; i++) { const pos = [(i * 7) % 192 - 96, 20 + (i % 40), Math.floor(i / 192) % 192 - 96]; seen.set(pos.join(), { pos, blockId: 'block.plank' }); }
  cp.blockEdits = [...seen.values()].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  const ds = Array.from({ length: 400 }, (_, i) => ({ worldId: cp.worldId, prevRev: cp.rev + i, rev: cp.rev + i + 1, blocks: [{ pos: [i % 90, 61, 1], blockId: 'block.stone' }], records: [] }));
  console.log(`${n} geänderte Zellen: Datei ${(encodeWorld(cp).length / 1e6).toFixed(2)} MB · Fingerabdruck ${await ms(() => hashState(cp))} ms · structuredClone ${await ms(() => structuredClone(cp))} ms · 400 Deltas nachspielen ${await ms(() => applyDeltas(cp, ds))} ms · validateWorld ${await ms(() => validateWorld(cp, { blocks, validatePlace }))} ms`);
}
// Belege: ordered() vergleicht jeden mit jedem
const byRev = (list, head) => { const out = []; const same = (a, b) => a.rev === b.rev && a.hash === b.hash; for (const p of [head, ...[...list].sort((a, b) => b.rev - a.rev)]) if (p && !out.some((q) => same(q, p))) out.push({ rev: p.rev, hash: p.hash }); return out; };
for (const n of [500, 2000, 8000]) { const l = Array.from({ length: n }, (_, i) => ({ rev: i, hash: String(i).padStart(64, '0') })); console.log(`${n} Vorgängerbelege ordnen: ${await ms(() => byRev(l, l[n - 1]))} ms`); }
