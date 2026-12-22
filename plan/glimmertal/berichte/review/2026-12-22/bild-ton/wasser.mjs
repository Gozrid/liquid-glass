// Steht die Spielerin im Wasser, was sieht sie? Tiefste Wasserstelle der Musterwelt, Augen unter der Oberfläche, Blick nach oben und waagerecht
import { execFileSync } from 'node:child_process'; import { pairUp, dbg, cam, settled, snap, sleep, clock, TMP } from './start.mjs';
const P = await pairUp(); const { A } = P; await clock(P, 23, 12);
const best = await dbg(A, (d) => { let b = null; for (let x = -94; x < 94; x++) for (let z = -94; z < 94; z++) { let n = 0, top = null; for (let y = 5; y < 32; y++) if (d.block(x, y, z) === 'block.water') { n++; top = y; } if (n && (!b || n > b.n)) b = { x, z, n, top }; } return b; }); console.log('tiefste Stelle', JSON.stringify(best));
const f = []; const y = best.top - best.n + 1 + 1.62; console.log('Augenhöhe im Stand', y, 'Oberfläche etwa', best.top + 0.9);
for (const [i, p] of [[y, 0.9], [y, 0], [Math.min(y, best.top + 0.3), 0.9], [best.top + 2.5, -0.5]].entries()) { await cam(A, { eye: [best.x + 0.5, p[0], best.z + 0.5], yaw: 0.8, pitch: p[1] }); await sleep(300); await settled(A); await sleep(300); f.push(await snap(A, `w${i}`)); }
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-start_number', '0', '-i', `${TMP}/w%d.png`, '-vf', 'scale=700:-1,tile=2x2:padding=6', '-frames:v', '1', `${TMP}/wasser.jpg`]);
await P.done();
