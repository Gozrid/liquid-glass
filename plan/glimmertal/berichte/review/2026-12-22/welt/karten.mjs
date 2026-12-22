// Übersichtskarten (Kartenbild des Spiels, alles aufgedeckt) mehrerer Welten nebeneinander. Punkte: rot Ruine, violett Höhle, blau See.
import { build, SEEDS, places } from './basis.mjs';
import { createMapSurface, mapPixels, mapGrid } from '../../../../../../assets/js/os/store/apps/glimmer/sim/map.js';
import { deflateSync, crc32 } from 'node:zlib'; import { writeFileSync } from 'node:fs';
const seeds = process.argv[3] ? process.argv.slice(3).map(Number) : SEEDS(6), cols = 3, rows = Math.ceil(seeds.length / cols), Z = 2, W = 192 * Z, P = 6;
const w = cols * (W + P), h = rows * (W + P), img = Buffer.alloc(w * h * 3, 20);
seeds.forEach((seed, n) => { const b = build(seed), s = createMapSurface(b.world, { places: [] }), g = mapGrid(b.world.bounds); for (let z = 0; z < s.tiles[1]; z++) for (let x = 0; x < s.tiles[0]; x++) s.fillTile(x, z);
  const px = mapPixels(s, { ground: new Uint8Array(g.bytes).fill(255), sky: new Uint8Array(g.bytes) }, g, { blocks: b.world.blocks, contours: true });
  const ox = (n % cols) * (W + P), oz = Math.floor(n / cols) * (W + P), set = (x, z, c) => { if (x < 0 || z < 0 || x >= W || z >= W) return; const o = ((oz + z) * w + ox + x) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; };
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const i = ((z / Z | 0) * 192 + (x / Z | 0)) * 4; set(x, z, px.subarray(i, i + 3)); }
  const dot = (x, z, c) => { for (let a = -4; a <= 4; a++) for (let q = -4; q <= 4; q++) if (a * a + q * q <= 18) set((x + 96) * Z + a, (z + 96) * Z + q, a * a + q * q > 9 ? [255, 255, 255] : c); };
  b.sites.caves.forEach((c) => dot(c.x, c.z, [160, 60, 220])); b.sites.lakes.forEach((c) => dot(c.x, c.z, [30, 60, 255])); b.sites.ruins.forEach((c) => dot(c.x, c.z, [230, 30, 30])); });
const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) img.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3);
const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc32(b)); return Buffer.concat([l, b, c]); };
const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
writeFileSync(process.argv[2] ?? 'karten.png', Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', deflateSync(raw)), ch('IEND', Buffer.alloc(0))])); console.log(seeds.join(' '));
