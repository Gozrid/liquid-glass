// Nahbilder: Haus von innen in Schulter- und Ich-Sicht, Figuren, Tiere, Wesen, Wächter, Glimmerwesen, Feldfrüchte (als props eingesetzt)
import { execFileSync } from 'node:child_process';
import { pairUp, dbg, cam, settled, snap, sleep, clock, TMP, L } from './start.mjs';
const P = await pairUp({ edit: (w) => { const a = Object.values(w.actors).sort((x, y) => x.slot - y.slot); a[0].pos = [-1.5, 20, -8.5]; a[1].pos = [-0.5, 20, -10.5]; a[1].yaw = 2.6; } });
const { A, B } = P; await clock(P, 23, 10); await settled(A); const files = [];
const pose = (e, t) => { const d = t.map((v, i) => v - e[i]); return { eye: e, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])) }; };
for (const [i, yaw] of [0, 1.57, 3.14, 4.71].entries()) { await dbg(A, (d, y) => d.look(y, -0.1), yaw); await sleep(700); files.push(await snap(A, `n${i}`)); }
await A.page.keyboard.press('KeyV'); await sleep(900); files.push(await snap(A, 'n4')); 
await cam(A, pose([-2.6, 21.4, -7.2], [-0.8, 21.1, -10])); await sleep(400); files.push(await snap(A, 'n5'));
await dbg(A, async (d) => { const { CREATURES, GUARDIANS } = await import(new URL('assets/js/os/store/apps/glimmer/content/creatures.js', document.baseURI).href);
  const X = window.__x = []; ['animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep'].forEach((k, i) => X.push({ kind: 'animal', id: k, key: 'a' + i, pos: [3 + i * 2, 20, 3], yaw: 0.6, mood: 5, ready: i === 2 }));
  ['pet.fox', 'pet.moth', 'pet.hedgehog'].forEach((id, i) => X.push({ kind: 'pet', id, key: 'p' + i, pos: [4 + i * 1.4, 20, 5], yaw: 0.5, mood: 5 }));
  CREATURES.forEach((c, i) => X.push({ kind: 'creature', id: 'c' + i, type: c.kind ?? c.id, pos: [30 + i * 1.6, 40, 0], yaw: 0, moving: false, lift: c.lift ?? 0, hurt: null, calm: false }));
  Object.entries(GUARDIANS).forEach(([id, g], i) => X.push({ kind: 'guardian', id, pos: [30 + i * 3.4, 40, 10], hits: 1, requiredHits: 3, look: g.look ?? g, peaceful: false }));
  const o = d.stage.draw; d.stage.draw = (f) => o({ ...f, props: [...f.props, ...window.__x] }); return X.map((x) => x.id + '/' + x.type); }).then((r) => console.log(r));
for (const [n, e, t] of [['n6', [6, 22, 8.6], [6, 20.6, 3]], ['n7', [35, 41.6, 6], [35, 40.6, 0]], ['n8', [36, 43, 19], [36, 41.5, 10]]]) { await cam(A, pose(e, t)); await sleep(700); files.push(await snap(A, n)); }
await clock(P, 23, 22, 30); await cam(A, pose([35, 41.6, 6], [35, 40.6, 0])); await sleep(700); files.push(await snap(A, 'n9')); await cam(A, null); await sleep(300); files.push(await snap(A, 'n10'));
await A.page.keyboard.press('KeyV'); await sleep(800); files.push(await snap(A, 'n11'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-start_number', '0', '-i', `${TMP}/n%d.png`, '-vf', 'scale=760:-1,tile=2x3:padding=6', `${TMP}/nah%d.jpg`]);
await P.done();
