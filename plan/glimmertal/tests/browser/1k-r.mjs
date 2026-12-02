// 1K-R · Darstellung der Hofprobe — Prüftor im Browser:  node plan/glimmertal/tests/browser/1k-r.mjs
// Testseite browser/pages/1k-r.html lädt renderer.js, camera.js, actors.js und startet mesh-worker.js wie die App.
//  1  Szene aus draw der Prüfdaten (hofprobe-v1.json) auf dem Testort: Faden, lit, goal, Punktlicht, zwei Figuren.
//  2  Dunkle Nische (Himmels- und lokales Licht 0): Bündel ohne Faden kaum, mit Faden und Punktlicht klar erkennbar.
//  3  Lichtband in Schulterkamera und Ich-Sicht sichtbar, endet am Ziel, beginnt in der Ich-Sicht unten rechts; Tiefentest.
//  4  lit und goal verändern das Bild an der erwarteten Stelle, goal durch Wände sichtbar und vom beacon unterscheidbar.
//  5  Stile: Gras, Ackerboden, besätes Beet, Bündel, Stein und Planke unterscheiden sich messbar (nah und aus zehn Blöcken).
//  6  Beet vorher/nachher, Beutel in der Hand.
//  7  Bisherige Aufrufer: dasselbe Bild wie der Basisstand. GPU-Objekte über 400 Bilder, dispose. Zeichenzeit vorher/nachher.
// Ergebnis, Protokoll, Messwerte und Bilder (JPEG) landen in berichte/1k-r/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, PLAN, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';
import { hofprobe } from '../fixtures/index.mjs';

const BASIS = '5ba56cb';
await assertServer();

// Renderer des Basisstands nach .lokal/base-render-1k/ (von Git ignoriert); Importe aus content/ zeigen auf die laufende Kopie
let baseReady = false;
try {
  const dir = path.join(PLAN, '.lokal/base-render-1k');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['renderer.js', 'mesh.js', 'mesh-worker.js', 'atlas.js', 'camera.js', 'actors.js']) {
    const src = execFileSync('git', ['-C', ROOT, 'show', `${BASIS}:assets/js/os/store/apps/glimmer/render/${name}`], { encoding: 'utf8' });
    fs.writeFileSync(path.join(dir, name), src.replaceAll("'../content/", "'/assets/js/os/store/apps/glimmer/content/"));
  }
  baseReady = true;
} catch (err) { console.log(`Basisstand nicht verfügbar (${err.message.split('\n')[0]}) – Vergleiche mit dem Basisstand entfallen`); }

const fix = hofprobe();
const run = runDir('1k-r');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, basis: BASIS, when: new Date().toISOString() };
const browser = await launch();
const A = await openContext(browser, { width: 820, height: 520 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const shotFile = (name) => page.locator('#c').screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 88 });
const fmt = (c) => (c ? `(${c.join(', ')})` : '–');
const pct = (v) => `${(v * 100).toFixed(1)} %`;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/1k-r.html${baseReady ? '?base=1' : ''}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  metrics.gl = await ev(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  t.note(`Grafik: ${metrics.gl}`);

  // ---------- 1 · Szene aus draw der Prüfdaten ----------
  const s1 = await ev(async ({ draw, place }) => {
    T.create();
    T.build(T.placeWorld(place));
    await T.waitIdle();
    const target = draw.actors[0].thread.target;
    const camera = { eye: [10.5, 7, 9], yaw: -0.245, pitch: -0.726, fovY: 1.2 };
    const out = {};
    for (const [name, minute] of [['abend', 1250], ['tag', 720]]) {
      const sky = T.skyAt(minute);
      const full = { camera, sky, time: 2, actors: draw.actors, marks: draw.marks, lights: draw.lights };
      const lit = draw.marks.find((m) => m.kind === 'lit').pos;
      const goal = draw.marks.find((m) => m.kind === 'goal').pos;
      await T.shot(full);
      const img = T.img;
      await T.shot({ ...full, actors: draw.actors.map(({ thread, ...a }) => a) });
      const noThread = T.img;
      await T.shot({ ...full, marks: [] });
      const noMarks = T.img;
      const a = draw.actors[0];
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw);
      const shoulder = [a.pos[0] + c * 0.36, a.pos[1] + 1.33, a.pos[2] - s * 0.36];
      const band = T.along(shoulder, target, img, noThread, camera, [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0], 4);
      const box = (lo, hi) => { const p = [lo, hi, [lo[0], hi[1], lo[2]], [hi[0], lo[1], hi[2]], [lo[0], lo[1], hi[2]], [hi[0], hi[1], lo[2]], [lo[0], hi[1], hi[2]], [hi[0], lo[1], lo[2]]].map((q) => T.project(q, camera)); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
      const goalAt = T.project(goal, camera);
      out[name] = {
        band: band.map((b) => b.d),
        lit: T.diff(img, noMarks, box(lit, lit.map((v) => v + 1))),
        goal: T.diff(img, noMarks, [goalAt[0] - 10, goalAt[1] - 10, goalAt[0] + 11, goalAt[1] + 11]),
        far: T.diff(img, noMarks, [0, 0, 120, 120]),
      };
    }
    return out;
  }, { draw: fix.draw, place: fix.place });
  metrics.hofprobe = s1;
  for (const k of ['abend', 'tag']) {
    const v = s1[k];
    t.check(`Prüfdaten (${k}): Band zwischen Hand und Ziel sichtbar`, v.band.filter((d) => d > 0.05).length >= 6, `abweichende Pixel entlang des Bands: ${v.band.map((d) => (d === null ? '–' : pct(d))).join(', ')}`);
    t.check(`Prüfdaten (${k}): lit und goal verändern das Bild an ihrer Stelle, sonst nichts`, v.lit > 0.15 && v.goal > 0.3 && v.far === 0, `lit ${pct(v.lit)}, goal ${pct(v.goal)}, Bildecke ${pct(v.far)}`);
  }
  for (const [name, minute] of [['1-pruefdaten-abend.jpg', 1250], ['1-pruefdaten-tag.jpg', 720]]) {
    await ev(({ draw, minute }) => T.shot({ camera: { eye: [10.5, 7, 9], yaw: -0.245, pitch: -0.726, fovY: 1.2 }, sky: T.skyAt(minute), time: 2, actors: draw.actors, marks: draw.marks, lights: draw.lights }), { draw: fix.draw, minute });
    await shotFile(name);
  }

  // ---------- 2 · Dunkle Nische ----------
  const NICHE = {
    holder: { id: 'a', slot: 1, pos: [10.5, 1, 6.0], yaw: 1.637, pitch: -0.15 },
    fetcher: { id: 'b', slot: 2, pos: [6.0, 1, 7.3], yaw: 1.2, pitch: -0.2 },
    holderWall: { pos: [15.4, 1, 6.4], yaw: 1.583, pitch: -0.1 },
    target: [3.0, 1.5, 6.5],
    camera: { eye: [13.6, 2.9, 6.8], yaw: 1.5425, pitch: -0.13, fovY: 1.2 },
  };
  const s2 = await ev(async (N) => {
    T.build(T.nicheWorld());
    await T.waitIdle();
    const sky = T.skyAt(720);
    const own = { pos: [N.holder.pos[0], N.holder.pos[1] + 1.2, N.holder.pos[2]], radius: 4.5, strength: 0.3 };
    const threadLight = { pos: N.target, ...T.THREAD_LIGHT };
    const cells = T.litCells(N.target).filter(([x, y, z]) => x === 2 && y === 1 && z === 6);
    const pts = { buendel: [3.001, 1.5, 6.5], wand: [2.001, 1.5, 5.3], boden: [3.6, 1.001, 6.5] };
    const off = { camera: N.camera, sky, time: 2, actors: [N.holder, N.fetcher], marks: [], lights: [own] };
    const on = { ...off, actors: [{ ...N.holder, thread: { target: N.target } }, N.fetcher], marks: cells.map((pos) => ({ pos, kind: 'lit', slot: 1 })), lights: [own, threadLight] };
    const a = await T.shot(off, pts, 3);
    const offImg = T.img;
    const b = await T.shot(on, pts, 3);
    // Bündelfläche als Rechteck: mittlere Helligkeit und Streuung (Webmuster und Möhre erkennbar)
    const lo = T.project([3.001, 1.1, 6.9], N.camera), hi = T.project([3.001, 1.9, 6.1], N.camera);
    const rect = [Math.min(lo[0], hi[0]), Math.min(lo[1], hi[1]), Math.max(lo[0], hi[0]), Math.max(lo[1], hi[1])];
    const faceOff = T.region(offImg, rect), faceOn = T.region(T.img, rect);
    const light = T.r.lightAt(2.5, 1.5, 6.5), lightGang = T.r.lightAt(8.5, 2.5, 6.5);
    return { off: a, on: b, faceOff, faceOn, cells, light, lightGang, rect };
  }, NICHE);
  metrics.nische = s2;
  t.check('Nische: Himmels- und lokales Licht 0 am Bündel und im Gang', s2.light.sky === 0 && s2.light.local === 0 && s2.lightGang.sky === 0, `${JSON.stringify(s2.light)} / ${JSON.stringify(s2.lightGang)}`);
  t.check('Nische: litCells des Ziels enthält das Bündel', s2.cells.length === 1);
  t.note(`Nische ohne Faden: Bündel ${fmt(s2.off.buendel.rgb)} Helligkeit ${s2.off.buendel.luma.toFixed(1)}, Wand ${s2.off.wand.luma.toFixed(1)}, Fläche ⌀ ${s2.faceOff.luma.toFixed(1)} ± ${s2.faceOff.std.toFixed(1)}`);
  t.note(`Nische mit Faden: Bündel ${fmt(s2.on.buendel.rgb)} Helligkeit ${s2.on.buendel.luma.toFixed(1)}, Wand ${s2.on.wand.luma.toFixed(1)}, Fläche ⌀ ${s2.faceOn.luma.toFixed(1)} ± ${s2.faceOn.std.toFixed(1)}`);
  t.check('Nische: ohne Faden ist das Bündel kaum erkennbar (dunkel, kaum Abstand zur Wand)',
    s2.faceOff.luma < 40 && Math.abs(s2.off.buendel.luma - s2.off.wand.luma) < 20 && s2.faceOff.std < 12,
    `Fläche ${s2.faceOff.luma.toFixed(1)} von 255, Abstand zur Wand ${Math.abs(s2.off.buendel.luma - s2.off.wand.luma).toFixed(1)}, Streuung ${s2.faceOff.std.toFixed(1)}`);
  t.check('Nische: mit Faden und Punktlicht klar erkennbar (mindestens dreimal so hell, Muster sichtbar, warm)',
    s2.faceOn.luma > 3 * s2.faceOff.luma && s2.faceOn.luma > 110 && s2.faceOn.std > 2 * s2.faceOff.std && s2.faceOn.rgb[0] > s2.faceOn.rgb[2] + 30,
    `Fläche ${s2.faceOff.luma.toFixed(1)} → ${s2.faceOn.luma.toFixed(1)}, Streuung ${s2.faceOff.std.toFixed(1)} → ${s2.faceOn.std.toFixed(1)}, Farbe ${fmt(s2.faceOn.rgb)}`);
  for (const [name, on] of [['2-nische-ohne-faden.jpg', false], ['3-nische-mit-faden.jpg', true]]) {
    await ev(({ N, on }) => {
      const own = { pos: [N.holder.pos[0], N.holder.pos[1] + 1.2, N.holder.pos[2]], radius: 4.5, strength: 0.3 };
      return T.shot({ camera: N.camera, sky: T.skyAt(720), time: 2, actors: [on ? { ...N.holder, thread: { target: N.target } } : N.holder, N.fetcher],
        marks: on ? [{ pos: [2, 1, 6], kind: 'lit', slot: 1 }] : [], lights: on ? [own, { pos: N.target, ...T.THREAD_LIGHT }] : [own] });
    }, { N: NICHE, on });
    await shotFile(name);
  }

  // ---------- 3 · Band in Schulterkamera und Ich-Sicht ----------
  const s3 = await ev(async (N) => {
    const sky = T.skyAt(720);
    const lights = [{ pos: N.target, ...T.THREAD_LIGHT }];
    const marks = [{ pos: [2, 1, 6], kind: 'lit', slot: 1 }];
    const out = {};
    for (const mode of ['shoulder', 'first', 'shoulderHidden']) {
      // shoulderHidden: Halterin mit dem Rücken zur Ostwand, die Schulterkamera rückt bis an den Kopf heran (play.js blendet
      // die Figur dann aus und übergibt hidden: true)
      const pose = mode === 'shoulderHidden' ? { ...N.holderWall } : { pos: N.holder.pos, yaw: N.holder.yaw, pitch: N.holder.pitch };
      const cam = T.createCamera({ mode: mode === 'first' ? 'first' : 'shoulder', converge: true });
      cam.update(pose, T.ray);
      const view = cam.update(pose, T.ray);
      const hidden = mode !== 'shoulder';
      const holder = { ...N.holder, ...pose, hidden };
      const head = [pose.pos[0], pose.pos[1] + 1.62, pose.pos[2]];
      const headDist = Math.hypot(view.eye[0] - head[0], view.eye[1] - head[1], view.eye[2] - head[2]);
      const sceneOf = (thread) => ({ camera: view, sky, time: 2, actors: [thread ? { ...holder, thread: { target: N.target } } : holder, N.fetcher], marks, lights });
      await T.shot(sceneOf(false));
      const without = T.img;
      await T.shot(sceneOf(true));
      const withT = T.img;
      const aspect = withT.w / withT.h;
      const from = hidden ? T.threadStart({ eye: view.eye, yaw: view.yaw, pitch: view.pitch, fovY: view.fovY, aspect })
        : [pose.pos[0] + 0.36 * Math.cos(pose.yaw), pose.pos[1] + 1.33, pose.pos[2] - 0.36 * Math.sin(pose.yaw)];
      const band = T.along(from, N.target, withT, without, view, [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.0], 4);
      // hinter dem Ziel: veränderte Pixel, die im Bild mehr als 40 px über das Ziel hinaus in Bandrichtung liegen
      const tAt = T.project(N.target, view);
      const near = T.project([0, 1, 2].map((i) => from[i] + (N.target[i] - from[i]) * 0.8), view);
      const beyond = T.beyond(withT, without, near, tAt, 40);
      const startAt = hidden ? T.project(from, view) : null;
      out[mode] = { band: band.map((b) => b.d), beyond, target: tAt, startAt, size: [withT.w, withT.h], headDist,
        startDiff: startAt ? T.diff(withT, without, [startAt[0] - 12, startAt[1] - 12, startAt[0] + 13, startAt[1] + 13]) : null,
        topLeft: T.diff(withT, without, [0, 0, withT.w / 2, withT.h / 2]) };
    }
    return out;
  }, NICHE);
  metrics.band = s3;
  for (const mode of ['shoulder', 'first', 'shoulderHidden']) {
    const m = s3[mode];
    const label = { shoulder: 'Schulterkamera', first: 'Ich-Sicht', shoulderHidden: 'Schulterkamera, Figur verborgen' }[mode];
    t.check(`Band (${label}): sichtbar zwischen Anfang und Ziel`, m.band.slice(1).every((d) => d > 0.05), m.band.map((d) => (d === null ? '–' : pct(d))).join(', '));
    t.check(`Band (${label}): endet am Ziel (Glanz am Ziel, dahinter nichts)`, m.band[m.band.length - 1] > 0.3 && m.beyond.count === 0,
      `am Ziel ${pct(m.band[m.band.length - 1])}, ${m.beyond.count} veränderte Pixel mehr als 40 px hinter dem Ziel (weitestes ${m.beyond.max.toFixed(0)} px)`);
  }
  for (const mode of ['first', 'shoulderHidden']) {
    const fp = s3[mode];
    t.check(`Band (${mode === 'first' ? 'Ich-Sicht' : 'Schulterkamera, Figur verborgen'}): beginnt unten rechts im Bild`, fp.startAt && fp.startAt[0] > fp.size[0] * 0.7 && fp.startAt[1] > fp.size[1] * 0.75 && fp.startDiff > 0.1 && fp.topLeft < 0.002,
      `Anfang bei (${fp.startAt?.map((v) => Math.round(v)).join(', ')}) von ${fp.size.join(' × ')}, dort ${pct(fp.startDiff)} verändert, oben links ${pct(fp.topLeft)}, Kamera ${fp.headDist.toFixed(2)} vom Kopf`);
  }
  t.check('Schulterkamera an der Wand: rückt näher als 1,2 Blöcke an den Kopf (Fall „verborgen“ aus play.js)', s3.shoulderHidden.headDist < 1.2, `${s3.shoulderHidden.headDist.toFixed(2)} Blöcke`);
  for (const [name, mode] of [['4-band-schulter.jpg', 'shoulder'], ['5-band-ichsicht.jpg', 'first'], ['5b-band-holende.jpg', 'fetch'], ['5c-band-schulter-verborgen.jpg', 'shoulderHidden']]) {
    await ev(({ N, mode }) => {
      const cam = T.createCamera({ mode: mode === 'first' ? 'first' : 'shoulder', converge: true });
      // fetch: Schulterkamera der Holenden, die zur Halterin zurückblickt
      const pose = mode === 'fetch' ? { pos: [7.0, 1, 7.3], yaw: 1.373, pitch: -0.12 } : mode === 'shoulderHidden' ? N.holderWall : { pos: N.holder.pos, yaw: N.holder.yaw, pitch: N.holder.pitch };
      cam.update(pose, T.ray);
      return T.shot({ camera: cam.update(pose, T.ray), sky: T.skyAt(720), time: 2, actors: [{ ...N.holder, ...(mode === 'shoulderHidden' ? N.holderWall : {}), hidden: mode === 'first' || mode === 'shoulderHidden', thread: { target: N.target } }, mode === 'fetch' ? { ...N.fetcher, ...pose, id: 'b', slot: 2 } : N.fetcher],
        marks: [{ pos: [2, 1, 6], kind: 'lit', slot: 1 }], lights: [{ pos: N.target, ...T.THREAD_LIGHT }] });
    }, { N: NICHE, mode });
    await shotFile(name);
  }

  // ---------- 4 · Tiefentest, goal durch Wände, goal und beacon ----------
  const s4 = await ev(async (place) => {
    T.build(T.placeWorld(place));
    await T.waitIdle();
    const sky = T.skyAt(720);
    // Kamera westlich der Steinwand x = 8 (y 1…3, z 0…2), Figur mit Faden und das Ziel dahinter
    const camera = { eye: [3.5, 2.4, 1.5], yaw: -Math.PI / 2, pitch: -0.05, fovY: 1.2 };
    const holder = { id: 'a', slot: 1, pos: [10.5, 1, 1.4], yaw: -Math.PI / 2, pitch: 0 };
    const wallRect = (() => { const a = T.project([8, 1.05, -0.0], camera), b = T.project([8, 3.95, 3.0], camera); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; })();
    const base = { camera, sky, time: 2, actors: [holder], marks: [], lights: [] };
    await T.shot(base);
    const plain = T.img;
    await T.shot({ ...base, actors: [{ ...holder, thread: { target: [12.5, 1.5, 1.5] } }] });
    const behind = T.diff(plain, T.img, wallRect);
    const goalPos = [12.5, 2.4, 1.5];
    await T.shot({ ...base, marks: [{ pos: goalPos, kind: 'goal' }] });
    const goalImg = T.img;
    const gAt = T.project(goalPos, camera);
    const win = [gAt[0] - 8, gAt[1] - 8, gAt[0] + 9, gAt[1] + 9];
    const goalThrough = T.diff(plain, goalImg, win);
    const goalRgb = T.meanAt(goalImg, gAt[0], gAt[1], 2);
    await T.shot({ ...base, marks: [{ pos: goalPos, kind: 'beacon', slot: 1 }] });
    const beaconImg = T.img;
    const beaconRgb = T.meanAt(beaconImg, gAt[0], gAt[1], 2);
    const big = [gAt[0] - 40, gAt[1] - 70, gAt[0] + 41, gAt[1] + 41];
    const goalVsBeacon = T.diff(goalImg, beaconImg, big);
    // ruhig: goal ändert sich über eine Sekunde kaum, beacon dreht und pulsiert
    await T.shot({ ...base, time: 2.5, marks: [{ pos: goalPos, kind: 'goal' }] });
    const goalCalm = T.diff(goalImg, T.img, big);
    await T.shot({ ...base, time: 2.5, marks: [{ pos: goalPos, kind: 'beacon', slot: 1 }] });
    const beaconMove = T.diff(beaconImg, T.img, big);
    return { behind, goalThrough, goalRgb, beaconRgb, goalVsBeacon, goalCalm, beaconMove, wallRect };
  }, fix.place);
  metrics.marken = s4;
  t.check('Tiefentest: Band und Glanz hinter einer Wand bleiben verdeckt', s4.behind < 0.002, `${pct(s4.behind)} der Wandfläche verändert`);
  t.check('goal: durch die Wand sichtbar', s4.goalThrough > 0.5, `${pct(s4.goalThrough)} des Fensters verändert, Farbe ${fmt(s4.goalRgb)}`);
  t.check('goal und beacon unterscheidbar (Farbe cremeweiß statt Platzfarbe, Form)', Math.min(...s4.goalRgb) > 200 && dist(s4.goalRgb, s4.beaconRgb) > 40 && s4.goalVsBeacon > 0.08,
    `goal ${fmt(s4.goalRgb)}, beacon ${fmt(s4.beaconRgb)}, Bildabweichung ${pct(s4.goalVsBeacon)}`);
  t.check('goal ruhig: ändert sich in einer halben Sekunde deutlich weniger als der beacon', s4.goalCalm < s4.beaconMove / 2, `goal ${pct(s4.goalCalm)}, beacon ${pct(s4.beaconMove)}`);
  await ev(async () => {
    const camera = { eye: [3.5, 2.6, 1.5], yaw: -Math.PI / 2, pitch: 0.02, fovY: 1.2 };
    return T.shot({ camera, sky: T.skyAt(1280), time: 2, actors: [{ id: 'a', slot: 1, pos: [10.5, 1, 1.4], yaw: -Math.PI / 2, pitch: 0, thread: { target: [12.5, 1.5, 1.5] } }],
      marks: [{ pos: [12.5, 2.8, 0.2], kind: 'goal' }, { pos: [12.5, 2.8, 2.8], kind: 'beacon', slot: 1 }], lights: [{ pos: [12.5, 1.5, 1.5], radius: 6, strength: 1 }] });
  });
  await shotFile('6-goal-und-beacon.jpg');

  // ---------- 5 · Stile ----------
  const s5 = await ev(async () => {
    T.build(T.stylesWorld());
    await T.waitIdle();
    const sky = T.skyAt(720);
    const out = {};
    for (const [name, eye, pitch] of [['nah', [-0.5, 4.2, 3.2], -0.85], ['fern', [-0.5, 5.5, 9.5], -0.42]]) {
      const camera = { eye, yaw: 0, pitch, fovY: 1.2 };
      await T.shot({ camera, sky, time: 1, actors: [], marks: [] });
      out[name] = T.STYLE_ROW.map((id, i) => {
        const x0 = -6 + i * 2, z0 = -2;
        const a = T.project([x0 + 0.35, 1.001, z0 + 0.35], camera), b = T.project([x0 + 1.65, 1.001, z0 + 1.65], camera);
        const rect = [Math.min(a[0], b[0]) + 2, Math.min(a[1], b[1]) + 1, Math.max(a[0], b[0]) - 2, Math.max(a[1], b[1]) - 1];
        return { id, ...T.region(T.img, rect), rect };
      });
    }
    return out;
  });
  metrics.stile = s5;
  for (const name of ['nah', 'fern']) {
    const rows = s5[name];
    t.note(`Stile ${name}: ${rows.map((r) => `${r.id.slice(6)} ${fmt(r.rgb)} ± ${r.std.toFixed(1)}`).join(' · ')}`);
    let worst = { d: Infinity };
    for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
      const d = dist(rows[i].rgb, rows[j].rgb) + Math.abs(rows[i].std - rows[j].std);
      if (d < worst.d) worst = { d, a: rows[i].id, b: rows[j].id };
    }
    const area = rows.map((r) => r.n).sort((a, b) => a - b)[0];
    t.check(`Stile (${name === 'nah' ? 'nah' : 'aus rund zehn Blöcken'}): alle sechs Oberflächen paarweise unterscheidbar`, worst.d > 12,
      `kleinster Abstand (Farbe + Streuung) ${worst.d.toFixed(1)} zwischen ${worst.a} und ${worst.b}, kleinste Fläche ${area} px`);
  }
  await ev(() => T.shot({ camera: { eye: [-0.5, 4.2, 3.6], yaw: 0, pitch: -0.72, fovY: 1.2 }, sky: T.skyAt(720), time: 1, actors: [], marks: [] }));
  await shotFile('7-stile-nah.jpg');
  await ev(() => T.shot({ camera: { eye: [-0.5, 5.5, 9.5], yaw: 0, pitch: -0.42, fovY: 1.2 }, sky: T.skyAt(720), time: 1, actors: [], marks: [] }));
  await shotFile('7-stile-fern.jpg');

  // ---------- 6 · Beet und Beutel ----------
  const s6 = await ev(async () => {
    T.build(T.bedWorld());
    await T.waitIdle();
    const camera = { eye: [2, 4.6, 4.6], yaw: 0, pitch: -0.62, fovY: 1.1 };
    const sky = T.skyAt(1000);
    const fig = (held) => [{ id: 'b', slot: 2, pos: [-4.5, 1, -1.5], yaw: -0.4, pitch: 0, held }];
    await T.shot({ camera, sky, time: 1, actors: fig(null), marks: [] });
    const none = T.img;
    await T.shot({ camera, sky, time: 1, actors: fig('item.seed.carrot'), marks: [] });
    const pouch = T.img;
    const at = T.project([-4.5, 1.9, -1.5], camera);
    const rect = [at[0] - 60, at[1] - 70, at[0] + 61, at[1] + 81];
    let orange = 0;
    for (let y = Math.floor(rect[1]); y < rect[3]; y++) for (let x = Math.floor(rect[0]); x < rect[2]; x++) {
      const o = (y * pouch.w + x) * 4;
      if (pouch.px[o] > 170 && pouch.px[o + 1] > 90 && pouch.px[o + 1] < 170 && pouch.px[o + 2] < 90) orange++;
    }
    return { pouch: T.diff(none, pouch, rect), orange };
  });
  metrics.beutel = s6;
  t.check('Beutel: Gegenstand aus ITEMS in der Hand als kleiner Beutel in Saatfarbe', s6.pouch > 0.01 && s6.orange > 30, `${pct(s6.pouch)} verändert, ${s6.orange} orange Pixel`);
  await ev(() => T.shot({ camera: { eye: [0.5, 5.4, 5.6], yaw: 0, pitch: -0.62, fovY: 1.1 }, sky: T.skyAt(1000), time: 1, marks: [],
    actors: [{ id: 'b', slot: 2, pos: [-2.6, 1, -6.6], yaw: Math.PI + 0.3, pitch: 0, held: 'item.seed.carrot' }, { id: 'a', slot: 1, pos: [3.4, 1, -6.8], yaw: Math.PI - 0.3, pitch: 0, held: 'item.seed.carrot' }] }));
  await shotFile('8-beet-vorher-nachher.jpg');
  await ev(() => T.shot({ camera: { eye: [-2.0, 2.4, -4.2], yaw: 0.3, pitch: -0.14, fovY: 0.95 }, sky: T.skyAt(1000), time: 1, marks: [],
    actors: [{ id: 'b', slot: 2, pos: [-2.6, 1, -6.6], yaw: Math.PI + 0.3, pitch: 0, held: 'item.seed.carrot' }] }));
  await shotFile('9-beutel.jpg');

  // ---------- 7 · bisherige Aufrufer, GPU-Objekte, Zeichenzeit ----------
  if (baseReady) {
    const same = await ev(async (place) => {
      const scene = {
        camera: { eye: [14.6, 3.8, 7.6], yaw: 0.6, pitch: -0.25, fovY: 1.2 }, sky: T.skyAt(1150), time: 1.25,
        actors: [{ id: 'a', slot: 1, pos: [10.5, 1, 4.5], yaw: 0.67, pitch: -0.3, held: 'block.lantern', gesture: { kind: 'look', age: 1.25, target: [12.5, 1.5, 2] } },
          { id: 'b', slot: 2, pos: [13.5, 1, 3.5], yaw: 0.3, pitch: -0.4, gesture: { kind: 'wave', age: 1.25 } }],
        marks: [{ pos: [12, 1, 1], kind: 'hit' }, { pos: [11, 1, 2], kind: 'ghost', blockId: 'block.plank', mine: true }, { pos: [5.5, 3, 1.5], kind: 'beacon', slot: 2 }],
        lights: [{ pos: [10.5, 2.2, 4.5], radius: 4.5, strength: 0.3 }],
      };
      const out = {};
      for (const which of ['basis', 'neu']) {
        T.create({}, which);
        T.build(T.placeWorld({ ...place, boxes: place.boxes.filter((b) => b[2] !== 'block.seeds') }));
        await T.waitIdle();
        await T.shot(scene);
        await T.shot(scene);
        out[which] = T.img;
      }
      return { diff: T.diff(out.basis, out.neu, undefined, 0), diff8: T.diff(out.basis, out.neu, undefined, 8) };
    }, fix.place);
    metrics.bisher = same;
    t.check('Bisherige Aufrufer: dasselbe Bild wie der Basisstand (ohne Faden, lit, goal, Gegenstände, neue Blöcke)', same.diff8 === 0,
      `${pct(same.diff)} der Pixel überhaupt verschieden, ${pct(same.diff8)} um mehr als 8`);
  }

  const s7 = await ev(async ({ N, place }) => {
    T.create();
    const empty = T.glLive();
    T.build(T.nicheWorld());
    await T.waitIdle();
    const sky = T.skyAt(1300);
    const scene = (k) => {
      const cam = { eye: [13.4, 2.9, 6.5], yaw: Math.PI / 2 + 0.1 * Math.sin(k * 0.05), pitch: -0.1, fovY: 1.2 };
      const first = k % 2 === 1;
      return {
        camera: cam, sky, time: k / 60,
        actors: [{ ...N.holder, hidden: first, thread: { target: N.target } }, { ...N.fetcher, held: 'item.seed.carrot', thread: k % 3 ? { target: [3, 2.5, 6.2] } : undefined }],
        marks: [{ pos: [2, 1, 6], kind: 'lit', slot: 1 }, { pos: [2.5, 2.7, 6.5], kind: 'goal' }, { pos: [4.5, 2.5, 5.5], kind: 'beacon', slot: 2 }, { pos: [3, 1, 6], kind: 'hit' }],
        lights: [{ pos: N.target, ...T.THREAD_LIGHT }, { pos: [9.5, 2.2, 6.5], radius: 4.5, strength: 0.3 }],
      };
    };
    await T.shot(scene(0));
    const before = { live: T.glLive(), gpu: T.r.stats().gpu, bytes: T.r.stats().gpuBytes };
    for (let k = 1; k <= 400; k++) await T.grab(scene(k));
    const after = { live: T.glLive(), gpu: T.r.stats().gpu, bytes: T.r.stats().gpuBytes };
    const tris = T.r.stats().triangles;
    T.r.dispose(); T.r.dispose();
    await T.sleep(50);
    return { empty, before, after, tris, end: T.glLive() };
  }, { N: NICHE, place: fix.place });
  metrics.gpu = s7;
  t.check('GPU: keine neuen Objekte über 400 Bilder mit Fäden (sichtbar und Ich-Sicht), lit, goal, Beutel', JSON.stringify(s7.before) === JSON.stringify(s7.after),
    `vorher ${JSON.stringify(s7.before.live)}, nachher ${JSON.stringify(s7.after.live)}, ${s7.after.bytes} Bytes, ${s7.tris} Dreiecke im letzten Bild`);
  t.check('GPU: dispose räumt alles ab (Zählung der Testseite)', Object.values(s7.end).every((n) => n === 0), JSON.stringify(s7.end));

  const perf = await ev(async () => {
    const bisher = (k) => {
      const a = k * 0.012;
      return { camera: { eye: [Math.sin(a) * 60, 52, Math.cos(a) * 60], yaw: a, pitch: -0.45, fovY: 1.2 }, sky: T.skyAt(1300 + k), time: k / 60,
        actors: [{ id: 'a', slot: 1, pos: [0, 34, 0], yaw: 0, pitch: 0, held: 'block.lantern', gesture: { kind: 'look', age: k / 60, target: [5, 40, 5] } }, { id: 'b', slot: 2, pos: [2, 34, 0], yaw: 1, pitch: 0 }],
        marks: [{ pos: [0, 33, -2], kind: 'hit' }, { pos: [0, 34, -2], kind: 'adjacent' }, { pos: [0, 40, 10], kind: 'beacon', slot: 2 }],
        lights: [{ pos: [0, 35, 0], radius: 14, strength: 1 }, { pos: [0, 35, 0], radius: 4.5, strength: 0.3 }] };
    };
    const neu = (k) => {
      const s = bisher(k);
      s.actors = [{ ...s.actors[0], thread: { target: [8, 33, -9] } }, { ...s.actors[1], held: 'item.seed.carrot', thread: { target: [-6, 34, 7] } },
        { id: 'c', slot: 1, pos: [s.camera.eye[0], 34, s.camera.eye[2]], yaw: 0, pitch: 0, hidden: true, thread: { target: [4, 33, 4] } }];
      s.marks = [...s.marks, { pos: [8, 33, -9], kind: 'lit', slot: 1 }, { pos: [7, 33, -9], kind: 'lit', slot: 1 }, { pos: [0, 36, 4], kind: 'goal' }];
      s.lights = [...s.lights, { pos: [8, 33, -9], radius: 6, strength: 1 }, { pos: [-6, 34, 7], radius: 6, strength: 1 }];
      return s;
    };
    const out = [];
    if (T.base) out.push(await T.measure({ which: 'basis', scene: bisher }));
    out.push(await T.measure({ which: 'neu', scene: bisher }));
    out.push({ ...(await T.measure({ which: 'neu', scene: neu })), which: 'neu, mit drei Fäden, lit, goal, Beutel' });
    if (T.base) out.push({ ...(await T.measure({ which: 'basis', scene: bisher })), which: 'basis (Wiederholung)' });
    T.create();
    return out;
  });
  metrics.zeichenzeit = perf;
  for (const m of perf) t.note(`Zeichenzeit ${m.which}: draw() ⌀ ${m.cpuAvg.toFixed(3)} ms (p95 ${m.cpuP95.toFixed(3)}), mit GPU-Abschluss ⌀ ${m.syncAvg.toFixed(3)} ms (p95 ${m.syncP95.toFixed(3)}), ${m.chunks} Teilstücke, ${m.triangles} Dreiecke`);
  t.check('Zeichenzeit: unter 4 ms CPU je Bild, auch mit drei Fäden und allen neuen Marken', perf.every((m) => m.cpuAvg < 4), perf.map((m) => m.cpuAvg.toFixed(2)).join(' / '));
  if (baseReady) t.check('Zeichenzeit: bisherige Szene mit gleicher Dreieckszahl wie der Basisstand', perf[0].triangles === perf[1].triangles, `${perf[0].triangles} → ${perf[1].triangles}`);

  const end = await ev(async () => { T.r.dispose(); await T.sleep(50); return T.glLive(); });
  t.check('Ende: alle GPU-Objekte gelöscht', Object.values(end).every((n) => n === 0), JSON.stringify(end));
  logs.push(...A.logs);
} catch (err) {
  t.check(`Ablauf ohne Ausnahme: ${err.message}`, false);
  await A.shot(path.join(run.dir, 'fehler.png'));
  logs.push(...A.logs);
} finally {
  await A.close();
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/1k-r.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
