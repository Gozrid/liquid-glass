// Bildreise: feste Kameras an allen Orten zu mehreren Zeiten; zählt je Bild Zeichenaufrufe, Dreiecke, Uniforms.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
import { pairUp, dbg, cam, settled, snap, last, sleep, clock, frames, TMP } from './start.mjs';
const S = { gebirge:[[14,24,20],[24,30,50]], hofnah:[[6,21.7,-1],[-2,21,-7]], hof:[[8,24,4],[-4,21,-8]], hofhaus:[[0.5,21.6,-6.8],[-4,20.5,-10.5]], dorf:[[6,24,-20],[0,21,-40]], markt:[[3,21.7,-29],[-6,21,-36]], altwald:[[-16,22,1],[-38,21,1]], waldwaechter:[[-31,22,1],[-38,21.5,1]],
 see:[[0,25,30],[0,20,48]], seewaechter:[[0,22,46],[0,21.5,54]], kamm:[[10,22.5,33],[18,20,42]], halle:[[29,14.7,46],[29,14,56]], erz:[[24.5,14.7,51],[21,13.5,47]], moor:[[-17,23,13],[-26,20,28]],
 stollen:[[20,14.7,11.5],[6,13.5,11.5]], inseln:[[38,53,-30],[60,51,-48]], krone:[[60,56,-43],[62,54,-54]], wild1:[[60,34,60],[80,24,84]], wild2:[[-66,34,-56],[-88,22,-80]], rand:[[84,30,0],[130,24,6]], unterwasser:[[0,18.4,42],[2,17.5,50]], weit:[[0,46,0],[-60,20,40]] };
const pose = ([e, t]) => { const d = t.map((v, i) => v - e[i]); return { eye: e, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };
const want = JSON.parse(process.argv[2] ?? '[[16,2],[16,12]]'), only = process.argv[3]?.split(',') ?? Object.keys(S);
const P = await pairUp(); console.log('Last', await last());
for (const [day, h, m = 0, sub = null] of want) {
  const t = Date.now(); await clock(P, day, h, m); const date = await dbg(P.A, (d) => d.date()); console.log(`== Tag ${day} ${h} Uhr ${date.season} ${date.weather} (Uhr ${Date.now() - t} ms)`);
  const files = [];
  for (const k of sub?.split(",") ?? only) {
    await cam(P.A, pose(S[k])); await sleep(150); await settled(P.A); await sleep(200);
    const n = await P.A.page.evaluate(() => new Promise((r) => { const G = window.__gl; requestAnimationFrame(() => { const a = { ...G }; let i = 0; const f = () => (++i < 10 ? requestAnimationFrame(f) : r(Object.fromEntries(['draws', 'tris', 'uni', 'buf', 'bufBytes'].map((q) => [q, Math.round((G[q] - a[q]) / 10)])))); requestAnimationFrame(f); }); }));
    const st = await dbg(P.A, (d) => ({ gpu: d.stats().gpuBytes, all: d.stats().triangles, part: d.stats().particles, ms: +d.stats().frameMs.toFixed(2) }));
    files.push(await snap(P.A, `t${day}-${h}-${String(files.length).padStart(2, '0')}-${k}`)); console.log(k.padEnd(13), JSON.stringify(n), JSON.stringify(st));
  }
  const list = path.join(TMP, 'l.txt');
  for (let i = 0; i < files.length; i += 6) { fs.writeFileSync(list, files.slice(i, i + 6).map((f) => `file '${f}'`).join('\n')); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-vf', 'scale=800:-1,tile=2x3:padding=6', '-frames:v', '1', path.join(TMP, `b${day}-${h}-${i / 6}.jpg`)]); }
}
await P.done();
