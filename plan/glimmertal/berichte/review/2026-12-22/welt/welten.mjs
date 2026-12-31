// Statistik über viele Startwerte: Wege vom Hof zu allen Orten, Vorkommen, Fallen, schwebende Teile, Überhänge über Orten.
// node welten.mjs <Anzahl> [Generator = 2] [Zieldatei]     Zieldatei: Einzelwerte, ohne Angabe welten.json (Generator 2) oder keine (seit k24)
import { build, walkFrom, near, quant, SEEDS, places, blocks, at, S, H, OFF, cellOf } from './basis.mjs';
import { loreAt } from '../../../../../../assets/js/os/store/apps/glimmer/sim/wild.js';
import { writeFileSync } from 'node:fs';
const n = Number(process.argv[2] ?? 40), generator = Number(process.argv[3] ?? 2), rows = [], trapsBy = {}, unreach = {}, over = {}, floatBy = {};
const cut = {};
for (const seed of SEEDS(n)) {
  const w = build(seed, { generator }), start = [-3, 20, -3], d = walkFrom(w, start), back = walkFrom(w, start, { back: true });
  const row = { seed, spawnOk: ['spawn.1', 'spawn.2'].every((id) => { const a = w.world.anchors().find((q) => q.placeId === 'weidenhang' && q.id === id).pos; return !w.solid[at(...a)] && !w.solid[at(a[0], a[1] + 1, a[2])] && w.solid[at(a[0], a[1] - 1, a[2])]; }) };
  row.anchor = {};
  for (const a of w.world.anchors()) { const key = a.placeId + '/' + a.id, t = near(d, a.pos, 0, 0); row.anchor[key] = t; if (!(t < Infinity)) unreach[key] = (unreach[key] ?? 0) + 1; }
  row.lakes = w.sites.lakes.length; row.ruins = w.sites.ruins.length; row.caves = w.sites.caves.length;
  row.lore = new Set(w.sites.ruins.map((r) => loreAt(seed, r.inscription, generator))).size;
  row.tRuins = w.sites.ruins.map((r) => near(d, [r.x, r.f + 1, r.z], 1, 1)); row.tCaves = w.sites.caves.map((c) => near(d, [c.points[0][0], c.points[0][1], c.points[0][2]], 2, 3));
  row.caveEnd = w.sites.caves.map((c) => { const e = c.points.at(-1); return [near(d, e, 2, 4), near(back, e, 2, 4)]; });
  row.ruinCache = w.sites.ruins.map((r) => near(d, r.cache, 1, 0));
  const count = {}; for (const v of w.ids) count[v] = (count[v] ?? 0) + 1;
  row.count = Object.fromEntries(['ore_copper', 'ore_iron', 'ore_glimmer', 'log', 'wild_poppy', 'wild_thyme', 'wild_fern'].map((k) => [k, count[blocks.index['block.' + k]] ?? 0]));
  // Fallen: hinein, aber nicht zurück (ohne Graben und Bauen)
  let traps = 0; const placeOf = (x, y, z) => places.filter(({ origin: o, place: p }) => x >= o[0] && x < o[0] + p.size[0] && y >= o[1] - 1 && y < o[1] + p.size[1] && z >= o[2] && z < o[2] + p.size[2]).at(-1)?.place.id ?? 'wildnis';
  const ex = {};
  for (let i = 0; i < d.length; i++) if (d[i] < Infinity && !(back[i] < Infinity)) { traps++; const c = cellOf(i), p = placeOf(...c); (ex[p] ??= []).push(c); }
  row.traps = Object.fromEntries(Object.entries(ex).map(([k, v]) => [k, v.length]));
  for (const [k, v] of Object.entries(ex)) (trapsBy[k] ??= []).push({ seed, n: v.length, ex: v[0] });
  // Überhang: gewachsene Zelle über ausdrücklicher Ortsluft
  const own = new Uint8Array(S * S * H);
  for (const { origin: o, place: p } of places) for (const [x, y, z, q] of p.cells) { const X = o[0] + x, Y = o[1] + y, Z = o[2] + z; if (Y < H && X < OFF && Z < OFF && X >= -OFF && Z >= -OFF) own[at(X, Y, Z)] = 1; }
  const ov = {};
  for (const { origin: o, place: p } of places) for (let z = o[2]; z < o[2] + p.size[2]; z++) for (let x = o[0]; x < o[0] + p.size[0]; x++) for (let y = 1; y < H; y++) { const i = at(x, y, z); if (w.solid[i] && !own[i] && !w.solid[i - S * S] && own[i - S * S]) { ov[p.id] = (ov[p.id] ?? 0) + 1; } }
  row.overhang = ov; for (const [k, v] of Object.entries(ov)) (over[k] ??= []).push(v);
  // schwebend: feste Zellen ohne Verbindung zum Grund
  const seen = new Uint8Array(S * S * H), q = []; for (let i = 0; i < S * S; i++) if (w.solid[i]) { seen[i] = 1; q.push(i); }
  while (q.length) { const i = q.pop(), y = Math.floor(i / (S * S)), r = i - y * S * S, z = Math.floor(r / S), x = r % S; const go = (j) => { if (w.solid[j] && !seen[j]) { seen[j] = 1; q.push(j); } };
    if (x > 0) go(i - 1); if (x < S - 1) go(i + 1); if (z > 0) go(i - S); if (z < S - 1) go(i + S); if (y > 0) go(i - S * S); if (y < H - 1) go(i + S * S); }
  const fl = {}; for (let i = 0; i < seen.length; i++) if (w.solid[i] && !seen[i]) { const c = cellOf(i), p = placeOf(...c); (fl[p] ??= []).push([...c, blocks.list[w.ids[i]].id]); }
  row.floating = Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, v.length])); for (const [k, v] of Object.entries(fl)) (floatBy[k] ??= []).push({ seed, n: v.length, ex: v[0] });
  row.crowns = (fl.wildnis ?? []).filter((c) => /leaves|log/.test(c[3])).length;
  rows.push(row);
}
const secs = (v) => quant(v.filter((x) => x < Infinity)).filter((x) => x !== undefined).map((x) => +x.toFixed(1));
const keys = Object.keys(rows[0].anchor);
const out = { welten: n, generator, startOk: rows.every((r) => r.spawnOk), unerreichbar: unreach,
  gehzeit: Object.fromEntries(keys.map((k) => [k, secs(rows.map((r) => r.anchor[k]))])),
  seen: quant(rows.map((r) => r.lakes)), ruinen: quant(rows.map((r) => r.ruins)), hoehlen: quant(rows.map((r) => r.caves)), inschriften: quant(rows.map((r) => r.lore)),
  ruinenVerteilung: rows.reduce((o, r) => ((o[r.ruins] = (o[r.ruins] ?? 0) + 1), o), {}), loreVerteilung: rows.reduce((o, r) => ((o[r.lore] = (o[r.lore] ?? 0) + 1), o), {}),
  wegRuinen: secs(rows.flatMap((r) => r.tRuins)), ruinenOhneWeg: rows.flatMap((r) => r.tRuins).filter((x) => !(x < Infinity)).length, kistenOhneWeg: rows.flatMap((r) => r.ruinCache).filter((x) => !(x < Infinity)).length,
  wegHoehlen: secs(rows.flatMap((r) => r.tCaves)), hoehlenOhneWeg: rows.flatMap((r) => r.tCaves).filter((x) => !(x < Infinity)).length,
  hoehlenendeHinein: rows.flatMap((r) => r.caveEnd).filter(([a]) => !(a < Infinity)).length, hoehlenendeZurueck: rows.flatMap((r) => r.caveEnd).filter(([a, b]) => a < Infinity && !(b < Infinity)).length, hoehlenGesamt: rows.flatMap((r) => r.caveEnd).length,
  vorkommen: Object.fromEntries(Object.keys(rows[0].count).map((k) => [k, quant(rows.map((r) => r.count[k]))])),
  fallen: Object.fromEntries(Object.entries(trapsBy).map(([k, v]) => [k, { welten: v.length, zellen: quant(v.map((x) => x.n)), beispiele: v.slice(0, 3) }])),
  ueberhang: Object.fromEntries(Object.entries(over).map(([k, v]) => [k, { welten: v.length, spalten: quant(v) }])),
  schwebendeKronen: rows.filter((r) => r.crowns).length, schwebendWelten: rows.filter((r) => r.floating.wildnis).length,
  schwebend: Object.fromEntries(Object.entries(floatBy).map(([k, v]) => [k, { welten: v.length, zellen: quant(v.map((x) => x.n)), beispiele: v.slice(0, 3) }])),
};
const file = process.argv[4] ?? (generator === 2 ? new URL('./welten.json', import.meta.url) : null);
if (file) writeFileSync(file, JSON.stringify({ ...out, je: rows.map(({ anchor, ...r }) => r) }));
console.log(JSON.stringify(out, null, 1));
