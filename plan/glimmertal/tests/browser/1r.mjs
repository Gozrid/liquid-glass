// 1R · Grafik und Kameras — Prüftor im Browser:  node plan/glimmertal/tests/browser/1r.mjs
// Testseite browser/pages/1r.html lädt renderer.js, camera.js, sky.js, figure.js und startet mesh-worker.js wie die App.
//  1  Nachtweg: Steinweg über eine Wiese um Mitternacht ohne Lichtquelle – Weg und Wiese unterscheidbar, nicht schwarz; am Tag heller.
//  2  Höhle: Gang mit Biegung bei Himmelslicht 0 – ohne Laterne Boden und Wand in Griffweite erkennbar; Punktlicht (14, 1) und
//     gesetzte Laterne machen die Biegung in rund zehn Blöcken messbar heller.
//  3  Kameras: Ich-Sicht und Schulterkamera (converge) treffen denselben Zielblock, er liegt unter dem Fadenkreuz.
//  4  Figuren: zwei verschieden gestaltete Figuren unterscheidbar (nah und aus zehn Blöcken), jede Geste verändert das Bild.
//  5  Marken, Aufnahme, Vorschau: Bauvorschlag durchscheinend, eigen/fremd verschieden, Leuchtpunkt hinter einer Wand sichtbar,
//     capture() liefert PNG in Zeichenflächengröße (höchstens maxWidth), mountFigure zeichnet und räumt auf.
//  6  Kontextverlust mit Himmel, Lichtern, Figuren und Marken.
//  7  Zeichenzeit: dieselbe Szene mit dem Renderer des Basisstands und mit diesem (bisherige Angaben und alle neuen).
// Ergebnis, Protokoll, Messwerte und Bildschirmfotos landen in berichte/1r/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, PLAN, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

const BASIS = '632239e';
await assertServer();

// Renderer des Basisstands für den Zeitvergleich nach .lokal/base-render/ (von Git ignoriert)
let baseReady = false;
try {
  const dir = path.join(PLAN, '.lokal/base-render');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['renderer.js', 'mesh.js', 'mesh-worker.js', 'atlas.js', 'camera.js', 'actors.js']) {
    const src = execFileSync('git', ['-C', ROOT, 'show', `${BASIS}:assets/js/os/store/apps/glimmer/render/${name}`], { encoding: 'utf8' });
    fs.writeFileSync(path.join(dir, name), src);
  }
  baseReady = true;
} catch (err) { console.log(`Basisstand nicht verfügbar (${err.message.split('\n')[0]}) – Zeitvergleich entfällt`); }

const run = runDir('1r');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, basis: BASIS, when: new Date().toISOString() };
const browser = await launch();
const A = await openContext(browser, { width: 1000, height: 520 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const shotFile = (name) => page.locator('#c').screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 86 });
const fmt = (c) => (c ? `(${c.join(', ')})` : '–');
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/1r.html${baseReady ? '?base=1' : ''}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  metrics.gl = await ev(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  t.note(`Grafik: ${metrics.gl}`);
  t.check('MAX_LIGHTS = 4 exportiert', (await ev(() => T.MAX_LIGHTS)) === 4);

  // ---------- 1 · Nachtweg ----------
  const s1 = await ev(async () => {
    T.create();
    T.build(T.pathWorld());
    await T.waitIdle();
    const camera = { eye: [0.5, 1 + 1.62, 6.5], yaw: 0, pitch: -0.32, fovY: 1.2 };
    const pts = { weg: [0.5, 1.001, -1.5], wiese: [-5.5, 1.001, -1.5], wegFern: [0.5, 1.001, -9.5], wieseFern: [-6.5, 1.001, -9.5] };
    const scene = (sky) => ({ camera, actors: [], sky, time: 1, marks: [] });
    const night = await T.shot(scene(T.skyAt(0)), pts);
    const day = await T.shot(scene(T.skyAt(720)), pts);
    // Himmel: Sonne und Mond in ihrer Richtung, Sterne nur nachts
    const toward = (d) => ({ eye: [0.5, 30, 0.5], yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(d[1]), fovY: 1.2 });
    const sun = await T.shot({ camera: toward(T.skyAt(720).sun), sky: T.skyAt(720), time: 1, actors: [], marks: [] });
    const moon = await T.shot({ camera: toward(T.skyAt(1380).moon), sky: T.skyAt(1380), time: 1, actors: [], marks: [] });
    const up = { eye: [0.5, 30, 0.5], yaw: 0, pitch: 1.2, fovY: 1.2 };
    const bright = () => { let n = 0; for (let i = 0; i < T.img.px.length; i += 4) if (T.img.px[i] + T.img.px[i + 1] + T.img.px[i + 2] > 300) n++; return n; };
    await T.shot({ camera: up, sky: T.skyAt(0), time: 1, actors: [], marks: [] });
    const starsNight = bright();
    await T.shot({ camera: up, sky: { ...T.skyAt(0), stars: 0 }, time: 1, actors: [], marks: [] });
    const starsOff = bright();
    return { night, day, sun: sun.$.center, moon: moon.$.center, starsNight, starsOff };
  });
  metrics.nachtweg = s1;
  for (const k of ['weg', 'wiese']) t.note(`Nachtweg ${k}: Nacht ${fmt(s1.night[k].rgb)} · Tag ${fmt(s1.day[k].rgb)}`);
  const nWeg = s1.night.weg, nWiese = s1.night.wiese;
  t.check('Nachtweg: Weg und Wiese sind nachts nicht schwarz', nWeg.luma > 18 && nWiese.luma > 18, `Helligkeit ${nWeg.luma.toFixed(1)} / ${nWiese.luma.toFixed(1)} von 255`);
  t.check('Nachtweg: Weg und Wiese nachts unterscheidbar (nah und 11 Blöcke voraus)',
    dist(nWeg.rgb, nWiese.rgb) > 15 && dist(s1.night.wegFern.rgb, s1.night.wieseFern.rgb) > 12,
    `Farbabstand ${dist(nWeg.rgb, nWiese.rgb).toFixed(1)} / fern ${dist(s1.night.wegFern.rgb, s1.night.wieseFern.rgb).toFixed(1)}`);
  t.check('Nachtweg: am Tag deutlich heller (mindestens doppelt)', s1.day.weg.luma > 2 * nWeg.luma && s1.day.wiese.luma > 2 * nWiese.luma,
    `Weg ${nWeg.luma.toFixed(0)} → ${s1.day.weg.luma.toFixed(0)}, Wiese ${nWiese.luma.toFixed(0)} → ${s1.day.wiese.luma.toFixed(0)}`);
  t.check('Nachtweg: Himmel nachts dunkel, kaum schwarze Pixel', s1.night.$.black < 0.01, `${(s1.night.$.black * 100).toFixed(2)} % schwarz`);
  t.check('Himmel: Sonne mittags und Mond um 23 Uhr in ihrer Richtung sichtbar', s1.sun[0] > 245 && s1.sun[1] > 235 && Math.min(...s1.moon) > 190,
    `Sonne ${fmt(s1.sun)}, Mond ${fmt(s1.moon)}`);
  t.check('Himmel: Sterne in der Nacht', s1.starsNight > 30 && s1.starsOff === 0, `${s1.starsNight} helle Pixel mit Sternen, ${s1.starsOff} ohne`);
  await ev(() => T.shot({ camera: { eye: [0.5, 2.62, 6.5], yaw: 0, pitch: -0.12, fovY: 1.2 }, actors: [{ id: 'b', slot: 2, pos: [0.5, 1, 1.5], yaw: Math.PI - 0.4, pitch: 0 }], sky: T.skyAt(0), time: 1, marks: [] }));
  await shotFile('1-nachtweg.jpg');

  // ---------- 2 · Höhle ----------
  const s2 = await ev(async () => {
    const camera = { eye: [0.5, 5 + 1.62, 2.5], yaw: 0, pitch: -0.3, fovY: 1.2 };
    const pts = { boden: [0.5, 5.001, 0.5], wand: [-0.999, 6.0, 0.8], biegung: [0.5, 6.0, -7.999], biegungLinks: [-0.4, 5.001, -7.0] };
    const weak = { pos: [0.5, 6.2, 2.5], radius: 4.5, strength: 0.3 };
    const sky = T.skyAt(720);
    const scene = (lights) => ({ camera, actors: [], sky, time: 1, marks: [], lights });
    T.build(T.caveWorld(false));
    await T.waitIdle();
    const out = { skyAtFigure: T.r.lightAt(0.5, 6, 2.5) };
    out.leer = await T.shot(scene([]), pts);
    out.schwach = await T.shot(scene([weak]), pts);
    out.punkt = await T.shot(scene([weak, { pos: [0.5, 6.4, 2.3], radius: 14, strength: 1 }]), pts);
    T.build(T.caveWorld(true));
    await T.waitIdle();
    out.laterneFeld = T.r.lightAt(0.5, 5, -7);
    out.laterne = await T.shot(scene([weak]), pts);
    return out;
  });
  metrics.hoehle = s2;
  for (const c of ['leer', 'schwach', 'punkt', 'laterne']) t.note(`Höhle ${c}: Boden ${s2[c].boden.luma.toFixed(1)}, Wand ${s2[c].wand.luma.toFixed(1)}, Biegung ${s2[c].biegung.luma.toFixed(1)} (Helligkeit 0–255)`);
  t.check('Höhle: Himmelslicht 0 an der Figur', s2.skyAtFigure.sky === 0 && s2.skyAtFigure.local === 0, JSON.stringify(s2.skyAtFigure));
  t.check('Höhle ohne Laterne: Boden und Wand in Griffweite heben sich vom Schwarz ab',
    s2.schwach.boden.luma > 20 && s2.schwach.wand.luma > 16 && s2.leer.boden.luma > 12 && s2.leer.wand.luma > 12,
    `schwaches Figurenlicht ${s2.schwach.boden.luma.toFixed(1)} / ${s2.schwach.wand.luma.toFixed(1)}, nur minLight ${s2.leer.boden.luma.toFixed(1)} / ${s2.leer.wand.luma.toFixed(1)}`);
  t.check('Höhle ohne Laterne: Fernes dunkler als die Griffweite', s2.schwach.biegung.luma < s2.schwach.boden.luma * 0.75,
    `Biegung ${s2.schwach.biegung.luma.toFixed(1)} < Boden ${s2.schwach.boden.luma.toFixed(1)}`);
  t.check('Höhle mit Punktlicht (14, 1): Biegung in 10,5 Blöcken messbar heller',
    s2.punkt.biegung.luma > s2.schwach.biegung.luma * 1.8 && s2.punkt.biegung.luma - s2.schwach.biegung.luma > 10,
    `${s2.schwach.biegung.luma.toFixed(1)} → ${s2.punkt.biegung.luma.toFixed(1)}`);
  t.check('Höhle mit gesetzter Laterne: lokales Licht reicht bis zur Biegung, sie ist messbar heller',
    s2.laterneFeld.local > 0 && s2.laterne.biegung.luma > s2.schwach.biegung.luma * 1.5 && s2.laterne.biegung.luma - s2.schwach.biegung.luma > 8,
    `Feld an der Biegung ${s2.laterneFeld.local}, ${s2.schwach.biegung.luma.toFixed(1)} → ${s2.laterne.biegung.luma.toFixed(1)}`);
  t.check('Höhle: Licht warm getönt (Rot über Blau)', s2.punkt.boden.rgb[0] > s2.punkt.boden.rgb[2] + 15 && s2.laterne.biegung.rgb[0] > s2.laterne.biegung.rgb[2] + 5,
    `Boden ${fmt(s2.punkt.boden.rgb)}, Biegung ${fmt(s2.laterne.biegung.rgb)}`);
  for (const [name, lights, lantern] of [['2-hoehle-ohne.jpg', 'weak', false], ['3-hoehle-punktlicht.jpg', 'point', false], ['4-hoehle-laterne.jpg', 'weak', true]]) {
    await ev(async ({ lights, lantern }) => {
      T.build(T.caveWorld(lantern));
      await T.waitIdle();
      const weak = { pos: [0.5, 6.2, 2.5], radius: 4.5, strength: 0.3 };
      const ls = lights === 'point' ? [weak, { pos: [0.5, 6.4, 2.3], radius: 14, strength: 1 }] : [weak];
      await T.shot({ camera: { eye: [0.5, 6.62, 2.5], yaw: 0, pitch: -0.3, fovY: 1.2 }, actors: [], sky: T.skyAt(720), time: 1, marks: [], lights: ls });
    }, { lights, lantern });
    await shotFile(name);
  }

  // ---------- 3 · Kameras ----------
  const s3 = await ev(async () => {
    const pose = { pos: [0.5, 1, 0.5], yaw: 0.25, pitch: 0.12 };
    let w = T.wallWorld();
    T.build(w);
    await T.waitIdle();
    const aim = T.aim(pose, 8);
    if (!aim.hit) return { error: 'kein Ziel' };
    w.set(...aim.hit.hit, 'block.plank');
    T.build(w);
    await T.waitIdle();
    const point = aim.origin.map((v, i) => v + aim.direction[i] * aim.hit.distance);
    const out = { hit: aim.hit.hit, modes: {} };
    for (const mode of ['first', 'shoulder', 'legacy']) {
      const cam = T.createCamera({ mode: mode === 'legacy' ? 'shoulder' : mode, converge: mode !== 'legacy' });
      cam.update(pose, T.ray);
      const view = cam.update(pose, T.ray);
      const seen = T.ray(view.eye, T.forward(view.yaw, view.pitch), 40);
      const actors = mode === 'first' ? [] : [{ id: 'a', slot: 1, pos: pose.pos, yaw: pose.yaw, pitch: pose.pitch }];
      const r = await T.shot({ camera: view, actors, sky: T.skyAt(720), time: 1, marks: [{ pos: aim.hit.hit, kind: 'hit' }] }, { ziel: point }, 1);
      out.modes[mode] = { cell: seen?.hit, at: r.ziel.at, center: r.$.center, eye: view.eye };
    }
    return out;
  });
  metrics.kameras = s3;
  if (s3.error) t.check(`Kameras: ${s3.error}`, false);
  else {
    const wood = (c) => c[0] > c[2] + 40 && c[0] > c[1] + 10;
    for (const mode of ['first', 'shoulder']) {
      const m = s3.modes[mode];
      const off = Math.hypot(m.at[0] - 400, m.at[1] - 250);
      t.check(`Kameras ${mode}: Kamerastrahl trifft denselben Zielblock ${s3.hit}`, JSON.stringify(m.cell) === JSON.stringify(s3.hit), JSON.stringify(m.cell));
      t.check(`Kameras ${mode}: Zielpunkt liegt unter dem Fadenkreuz, dort ist der Zielblock (Holz) zu sehen`, off < 2 && wood(m.center), `${off.toFixed(2)} px von der Mitte, Farbe ${fmt(m.center)}`);
    }
    const L = s3.modes.legacy;
    t.note(`ohne converge (0B-R): Kamerastrahl trifft ${JSON.stringify(L.cell)}, Zielpunkt ${Math.hypot(L.at[0] - 400, L.at[1] - 250).toFixed(1)} px neben der Mitte`);
    await ev(() => { const d = document.createElement('div'); d.id = 'cross'; d.style.cssText = 'position:absolute;left:390px;top:249px;width:21px;height:3px;background:#fff;mix-blend-mode:difference'; const e = d.cloneNode(); e.style.cssText = 'position:absolute;left:399px;top:240px;width:3px;height:21px;background:#fff;mix-blend-mode:difference'; e.id = 'cross2'; document.body.append(d, e); });
    await ev(async () => {
      const pose = { pos: [0.5, 1, 0.5], yaw: 0.25, pitch: 0.12 };
      const cam = T.createCamera({ mode: 'shoulder', converge: true });
      const view = cam.update(pose, T.ray);
      await T.shot({ camera: view, actors: [{ id: 'a', slot: 1, pos: pose.pos, yaw: pose.yaw, pitch: pose.pitch }], sky: T.skyAt(1140), time: 1, marks: [{ pos: T.aim(pose, 8).hit.hit, kind: 'hit' }] });
    });
    await page.screenshot({ path: path.join(run.dir, '5-kamera-schulter.jpg'), clip: { x: 0, y: 0, width: 800, height: 500 }, type: 'jpeg', quality: 86 });
    await ev(() => { document.getElementById('cross').remove(); document.getElementById('cross2').remove(); });
  }

  // ---------- 4 · Figuren und Gesten ----------
  const s4 = await ev(async () => {
    T.build(T.stageWorld());
    await T.waitIdle();
    const sky = T.skyAt(720);
    const A = { body: 'mittel', skin: 0, hair: 'kurz', hairColor: 0, eyes: 0, top: 'hemd', topColor: 0, bottomColor: 0 };
    const B = { body: 'kraeftig', skin: 4, hair: 'locken', hairColor: 2, eyes: 2, top: 'latzhose', topColor: 4, bottomColor: 9 };
    const at = (z) => ({ camera: { eye: [0, 1.7, z], yaw: 0, pitch: -0.08, fovY: 1.2 }, sky, time: 1, marks: [] });
    const fig = (look, gesture) => [{ id: 'x', slot: 1, pos: [0, 1, 0], yaw: Math.PI, pitch: 0, look, gesture }];
    const box = (cam, lo, hi) => {
      const a = T.project(lo, cam), b = T.project(hi, cam);
      return [Math.floor(Math.min(a[0], b[0])), Math.floor(Math.min(a[1], b[1])), Math.ceil(Math.max(a[0], b[0])), Math.ceil(Math.max(a[1], b[1]))];
    };
    const out = {};
    for (const [name, z] of [['nah', 3.5], ['fern', 10]]) {
      const s = at(z);
      await T.shot({ ...s, actors: fig(A) });
      const a = T.img;
      await T.shot({ ...s, actors: fig(B) });
      const b = T.img;
      out[name] = T.diff(a, b, box(s.camera, [-0.5, 1, 0], [0.5, 2.9, 0]));
    }
    // Gesten: jede gegen die Grundhaltung, aus 4 Blöcken
    const s = at(4);
    const region = box(s.camera, [-1.2, 0.9, 0], [1.2, 3.4, 0]);
    await T.shot({ ...s, actors: fig(B) });
    const still = T.img;
    out.gesten = {};
    for (const kind of ['wave', 'heart', 'thumbs', 'come', 'look', 'laugh', 'sit', 'dance', 'hug']) {
      await T.shot({ ...s, time: 1.3, actors: fig(B, { kind, age: 1.3, target: kind === 'look' ? [1.5, 2.5, 3] : undefined }) });
      out.gesten[kind] = T.diff(still, T.img, region);
    }
    // Umarmung in der Ich-Sicht der anderen: die Partnerin steht verborgen (hidden) in der Liste
    const P = [1.15, 1, 0.15];
    const hugger = { id: 'x', slot: 1, pos: [0, 1, 0], yaw: Math.PI, pitch: 0, look: B, gesture: { kind: 'hug', age: 1.3, with: 'y' } };
    const other = { id: 'y', slot: 2, pos: P, yaw: Math.PI, pitch: 0, look: A };
    const self = box(s.camera, [-0.7, 0.9, 0], [0.6, 3.1, 0]);
    const far = box(s.camera, [P[0] + 0.05, 2.0, P[2]], [P[0] + 0.45, 2.9, P[2]]);      // äußere Hälfte der Partnerin
    await T.shot({ ...s, time: 1.3, actors: [hugger] });
    const offer = T.img;
    await T.shot({ ...s, time: 1.3, actors: [hugger, other] });
    const vis = T.img;
    await T.shot({ ...s, time: 1.3, actors: [hugger, { ...other, hidden: true }] });
    const hid = T.img;
    out.umarmung = { haltung: T.diff(offer, hid, self), partnerinFehlt: T.diff(offer, hid, far), partnerinSichtbar: T.diff(vis, hid, far) };
    return out;
  });
  metrics.figuren = s4;
  t.check('Figuren: zwei verschieden gestaltete Figuren im Bild unterscheidbar, auch aus zehn Blöcken',
    s4.nah > 0.25 && s4.fern > 0.2, `abweichende Pixel in der Figur: nah ${(s4.nah * 100).toFixed(0)} %, aus 10 Blöcken ${(s4.fern * 100).toFixed(0)} %`);
  const weakest = Object.entries(s4.gesten).sort((a, b) => a[1] - b[1])[0];
  t.check('Gesten: jede verändert das Bild der Figur', Object.values(s4.gesten).every((v) => v > 0.03),
    Object.entries(s4.gesten).map(([k, v]) => `${k} ${(v * 100).toFixed(0)} %`).join(', ') + ` (schwächste: ${weakest[0]})`);

  t.check('Umarmung mit verborgener Partnerin (Ich-Sicht): sie wird nicht gezeichnet, die Arme schließen sich trotzdem',
    s4.umarmung.haltung > 0.02 && s4.umarmung.partnerinFehlt < 0.01 && s4.umarmung.partnerinSichtbar > 0.2,
    `Haltung gegenüber dem bloßen Angebot ${(s4.umarmung.haltung * 100).toFixed(0)} %, Platz der Partnerin verborgen ${(s4.umarmung.partnerinFehlt * 100).toFixed(1)} % / sichtbar ${(s4.umarmung.partnerinSichtbar * 100).toFixed(0)} % abweichend`);

  await ev(async () => {
    const H = ['kurz', 'bob', 'lang', 'zopf', 'locken', 'dutt', 'kappe', 'glatze'];
    const Bo = ['schmal', 'mittel', 'kraeftig'];
    const To = ['hemd', 'latzhose', 'pulli', 'kleid', 'jacke'];
    const actors = H.map((hair, i) => ({
      id: `f${i}`, slot: 1 + (i % 2), pos: [-6.3 + i * 1.8, 1, 0], yaw: Math.PI + (i - 3.5) * 0.08, pitch: 0,
      look: { body: Bo[i % 3], skin: i % 8, hair, hairColor: (i * 3) % 10, eyes: i % 6, top: To[i % 5], topColor: (i * 5) % 12, bottomColor: (i * 7 + 2) % 12 },
      held: i === 2 ? 'block.plank' : i === 5 ? 'block.lantern' : null,
    }));
    await T.shot({ camera: { eye: [0, 2.4, 8.2], yaw: 0, pitch: -0.1, fovY: 1.0 }, actors, sky: T.skyAt(1110), time: 1, marks: [] });
  });
  await shotFile('6-figuren.jpg');
  await ev(async () => {
    const kinds = ['wave', 'heart', 'thumbs', 'come', 'look', 'laugh', 'sit', 'dance'];
    const actors = kinds.map((kind, i) => ({
      id: `g${i}`, slot: 1 + (i % 2), pos: [-7 + i * 1.75, 1, 0], yaw: Math.PI, pitch: 0,
      gesture: { kind, age: 1.25, target: kind === 'look' ? [-1.2, 3.6, 2] : undefined },
    }));
    actors.push({ id: 'h1', slot: 1, pos: [7.3, 1, 0.2], yaw: Math.PI, pitch: 0, gesture: { kind: 'hug', age: 1, with: 'h2' } });
    actors.push({ id: 'h2', slot: 2, pos: [8.4, 1, -0.2], yaw: Math.PI, pitch: 0, gesture: { kind: 'hug', age: 1, with: 'h1' } });
    await T.shot({ camera: { eye: [0.6, 2.5, 9.5], yaw: 0, pitch: -0.1, fovY: 1.0 }, actors, sky: T.skyAt(720), time: 1.25, marks: [] });
  });
  await shotFile('7-gesten.jpg');

  // ---------- 5 · Marken, Aufnahme, Vorschau ----------
  const s5 = await ev(async () => {
    const w = T.wallWorld();
    T.build(w);
    await T.waitIdle();
    const camera = { eye: [0.5, 2.62, 1.5], yaw: 0, pitch: 0.02, fovY: 1.2 };
    const sky = T.skyAt(720);
    const pts = { mine: [-1.5, 2.5, -4.5], theirs: [2.5, 2.5, -4.5], beacon: [0.5, 4.5, -9.5] };
    const base = await T.shot({ camera, sky, time: 1, actors: [], marks: [] }, pts, 3);
    const marks = [{ pos: [-2, 2, -5], kind: 'ghost', blockId: 'block.plank', mine: true }, { pos: [2, 2, -5], kind: 'ghost', blockId: 'block.plank', mine: false }];
    const ghosts = await T.shot({ camera, sky, time: 1, actors: [], marks }, pts, 3);
    const ghostImg = T.img;
    const region = (p) => { const a = T.project([p[0] - 0.5, p[1] - 0.5, p[2]], camera), b = T.project([p[0] + 0.5, p[1] + 0.5, p[2]], camera); return [Math.floor(a[0]), Math.floor(b[1]), Math.ceil(b[0]), Math.ceil(a[1])]; };
    // eigene und fremde Marke im selben Bildausschnitt vergleichen: die fremde um 4 Blöcke verschoben zeichnen
    await T.shot({ camera, sky, time: 1, actors: [], marks: [{ ...marks[1], pos: [-2, 2, -5] }] });
    const swapped = T.diff(ghostImg, T.img, region(pts.mine));
    const beacon = await T.shot({ camera, sky, time: 1, actors: [], marks: [{ pos: [0.5, 4.5, -9.5], kind: 'beacon', slot: 1 }] }, pts, 2);
    w.set(-2, 2, -5, 'block.plank');
    T.build(w);
    await T.waitIdle();
    const solid = await T.shot({ camera, sky, time: 1, actors: [], marks: [] }, pts, 3);
    // Aufnahme: nächstes Bild als PNG
    const decode = async (blob) => { const bmp = await createImageBitmap(blob); return { type: blob.type, size: blob.size, w: bmp.width, h: bmp.height }; };
    const full = T.r.capture();
    const small = T.r.capture({ maxWidth: 400 });
    await T.shot({ camera, sky, time: 1, actors: [], marks });
    const caps = [await decode(await full), await decode(await small)];
    const fig = await T.figure({ body: 'kraeftig', skin: 5, hair: 'dutt', hairColor: 4, eyes: 3, top: 'kleid', topColor: 5, bottomColor: 3 }, 'wave');
    return { base, ghosts, beacon, solid, swapped, caps, canvas: [T.img.w, T.img.h], fig };
  });
  metrics.marken = s5;
  const g = s5.ghosts.mine.rgb, wall = s5.base.mine.rgb, plank = s5.solid.mine.rgb;
  t.note(`Bauvorschlag: Wand ${fmt(wall)}, Vorschlag ${fmt(g)}, gesetzte Planke ${fmt(plank)}`);
  t.check('Marken: Bauvorschlag durchscheinend (weder Wand noch fester Block, Farbe dazwischen)',
    dist(g, wall) > 20 && dist(g, plank) > 15 && dist(g, wall) + dist(g, plank) < dist(wall, plank) * 1.5,
    `Abstand zur Wand ${dist(g, wall).toFixed(0)}, zur Planke ${dist(g, plank).toFixed(0)}, Wand–Planke ${dist(wall, plank).toFixed(0)}`);
  t.check('Marken: eigener und fremder Vorschlag unterscheidbar', s5.swapped > 0.05, `${(s5.swapped * 100).toFixed(1)} % der Pixel verschieden`);
  const bc = s5.beacon.beacon.rgb;
  t.check('Marken: Leuchtpunkt hinter der Wand sichtbar (Farbe des Platzes 1)', dist(bc, s5.base.beacon.rgb) > 60 && bc[0] > bc[2] + 40,
    `Wand ${fmt(s5.base.beacon.rgb)} → ${fmt(bc)}`);
  const [cf, cs] = s5.caps;
  t.check('Aufnahme: PNG in Größe der Zeichenfläche', cf.type === 'image/png' && cf.w === s5.canvas[0] && cf.h === s5.canvas[1] && cf.size > 1000, `${cf.w}×${cf.h}, ${cf.size} Bytes`);
  t.check('Aufnahme: höchstens maxWidth breit, Seitenverhältnis bleibt', cs.type === 'image/png' && cs.w === 400 && cs.h === 250, `${cs.w}×${cs.h}`);
  const f = s5.fig;
  t.check('Vorschau: mountFigure zeichnet eine Figur', f.cover > 0.04 && f.during.programs === 2, `${(f.cover * 100).toFixed(1)} % der Fläche, ${f.during.programs} Programme (Figuren, Durchscheinendes)`);
  t.check('Vorschau: setLook und setGesture ändern das Bild', f.lookDiff > 0.03 && f.gestureDiff > 0.01, `Aussehen ${(f.lookDiff * 100).toFixed(1)} %, Geste ${(f.gestureDiff * 100).toFixed(1)} %`);
  t.check('Vorschau: dispose räumt auf (keine lebenden GPU-Objekte, zweimal harmlos)', Object.values(f.after).every((n) => n === 0), JSON.stringify(f.after));
  await ev(async () => {
    const camera = { eye: [0.5, 2.62, 1.5], yaw: 0, pitch: 0.02, fovY: 1.2 };
    const marks = [{ pos: [-2, 2, -4], kind: 'ghost', blockId: 'block.plank', mine: true }, { pos: [2, 2, -5], kind: 'ghost', blockId: 'block.lantern', mine: false },
      { pos: [0.5, 4.5, -9.5], kind: 'beacon', slot: 1 }, { pos: [3.5, 2.2, -12], kind: 'beacon', slot: 2 }];
    await T.shot({ camera, sky: T.skyAt(1250), time: 1, actors: [], marks, lights: [{ pos: [0.5, 2.2, 1.5], radius: 4.5, strength: 0.3 }] });
  });
  await shotFile('8-marken.jpg');

  // ---------- 6 · Kontextverlust ----------
  const s6 = await ev(async () => {
    T.build(T.caveWorld(true));
    await T.waitIdle();
    const scene = {
      camera: { eye: [0.5, 6.62, 2.5], yaw: 0, pitch: -0.3, fovY: 1.2 }, sky: T.skyAt(0), time: 1,
      actors: [{ id: 'b', slot: 2, pos: [0.5, 5, -2], yaw: Math.PI, pitch: 0, gesture: { kind: 'wave', age: 1 }, held: 'block.lantern' }],
      marks: [{ pos: [0, 5, -4], kind: 'ghost', blockId: 'block.stone', mine: true }, { pos: [0.5, 6, -12], kind: 'beacon', slot: 2 }],
      lights: [{ pos: [0.5, 6.2, 2.5], radius: 4.5, strength: 0.3 }, { pos: [0.5, 6.2, -2], radius: 14, strength: 1 }],
    };
    await T.shot(scene);
    const before = T.img;
    const loss = await T.loseContext(scene);
    if (loss.error) return { loss };
    await T.shot(scene);
    return { loss, diff: T.diff(before, T.img) };
  });
  metrics.kontext = s6;
  t.check('Kontextverlust: Verlust und Wiederherstellung, Zeichnen währenddessen wirft nicht', !s6.loss.error && !s6.loss.threw, s6.loss.error || s6.loss.threw || '');
  if (!s6.loss.error) {
    t.check('Kontextverlust: Programme (Blöcke, Himmel, Figuren) und Textur neu angelegt, Bild wie vorher',
      s6.loss.after.gpu.programs === 2 && s6.loss.after.gpu.boxes === 4 && s6.loss.after.gpu.textures === 1 && s6.loss.live.programs === 3 && s6.diff < 0.02,
      `Programme ${s6.loss.after.gpu.programs} + Figuren, lebend ${s6.loss.live.programs}, Bildabweichung ${(s6.diff * 100).toFixed(2)} %`);
  }

  // ---------- 7 · Zeichenzeit ----------
  const scenes = {
    bisher: (k) => {
      const a = k * 0.012;
      return { camera: { eye: [Math.sin(a) * 60, 52, Math.cos(a) * 60], yaw: a, pitch: -0.45, fovY: 1.2 }, sky: { color: [0.62, 0.8, 0.95], light: 1 }, time: k / 60,
        actors: [{ id: 'a', slot: 1, pos: [0, 34, 0], yaw: 0, pitch: 0 }, { id: 'b', slot: 2, pos: [2, 34, 0], yaw: 1, pitch: 0 }],
        marks: [{ pos: [0, 33, -2], kind: 'hit' }, { pos: [0, 34, -2], kind: 'adjacent' }] };
    },
  };
  const perf = await ev(async (src) => {
    const bisher = new Function(`return (${src})`)();
    const neu = (k) => {
      const s = bisher(k);
      s.sky = T.skyAt(1300 + k);
      s.actors = s.actors.map((a, i) => ({ ...a, look: { body: 'kraeftig', skin: 3, hair: 'locken', hairColor: 4, eyes: 1, top: 'jacke', topColor: 6, bottomColor: 2 },
        held: 'block.lantern', gesture: { kind: i ? 'dance' : 'look', age: k / 60, target: [5, 40, 5] } }));
      s.marks = [...s.marks, { pos: [3, 34, 3], kind: 'ghost', blockId: 'block.plank', mine: true }, { pos: [-3, 34, 3], kind: 'ghost', blockId: 'block.stone', mine: false }, { pos: [0, 40, 10], kind: 'beacon', slot: 2 }];
      s.lights = [{ pos: [0, 35, 0], radius: 14, strength: 1 }, { pos: [2, 35, 0], radius: 14, strength: 1 }, { pos: [0, 35, 0], radius: 4.5, strength: 0.3 }, { pos: [10, 30, 10], radius: 14, strength: 1 }, { pos: [-10, 30, 10], radius: 14, strength: 1 }];
      return s;
    };
    const out = [];
    if (T.base) out.push(await T.measure({ which: 'basis', scene: bisher }));
    out.push(await T.measure({ which: 'neu', scene: bisher }));
    out.push({ ...(await T.measure({ which: 'neu', scene: neu })), which: 'neu, alle neuen Angaben' });
    if (T.base) out.push({ ...(await T.measure({ which: 'basis', scene: bisher })), which: 'basis (Wiederholung)' });
    T.create();
    return out;
  }, scenes.bisher.toString());
  metrics.zeichenzeit = perf;
  for (const m of perf) t.note(`Zeichenzeit ${m.which}: draw() ⌀ ${m.cpuAvg.toFixed(3)} ms (p95 ${m.cpuP95.toFixed(3)}), mit GPU-Abschluss ⌀ ${m.syncAvg.toFixed(3)} ms (p95 ${m.syncP95.toFixed(3)}), ${m.chunks} Teilstücke, ${m.triangles} Dreiecke`);
  const neu = perf.find((m) => m.which === 'neu');
  t.check('Zeichenzeit: nach dem Laden unter 4 ms CPU je Bild, auch mit allen neuen Angaben', perf.every((m) => m.cpuAvg < 4), perf.map((m) => m.cpuAvg.toFixed(2)).join(' / '));
  t.check('Zeichenzeit: gleiche Dreieckszahl wie der Basisstand plus Himmel', !baseReady || perf[0].triangles + 1 === neu.triangles, `${perf[0].triangles} → ${neu.triangles}`);

  // ---------- Aufräumen ----------
  const end = await ev(async () => { T.r.dispose(); T.r.dispose(); await T.sleep(50); return { stats: T.r.stats(), live: T.glLive() }; });
  t.check('dispose: alle GPU-Objekte gelöscht (Zählung der Testseite)', Object.values(end.live).every((n) => n === 0) && end.stats.disposed, JSON.stringify(end.live));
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
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/1r.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
