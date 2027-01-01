// 2r.mjs — Glimmertal: Darstellung des Hofs (2R), Prüftor im Browser:  node plan/glimmertal/tests/browser/2r.mjs
// Eigentümer: Darstellung (R). Vertrag: technik.md 11.9. Testseite browser/pages/2r.html lädt renderer.js wie die App.
//  1  Stile: alle Blöcke gerendert und paarweise unterscheidbar.
//  2  Pflanzen: 16 Arten, Stufen sichtbar, reif größer als Keim, tote Pflanzen; gegossene Felder dunkler; viele Pflanzen in
//     wenigen instanzierten Zeichenaufrufen.
//  3  Tiere: sichtbar, Zeichen bei ready, Laufen aus der Ortsänderung sieht anders aus als Stehen.
//  4  Wasser: Bach und Fall sichtbar, durchscheinend (Gelände und Figur dahinter), bewegt sich, Zellen wie gesetzt.
//  5  Wetter: Regen und Schnee als Teilchen nur unter freiem Himmel (skyOpen), Nebel, Gewitter hellt auf, Licht aus sky.
//  6  Jahreszeiten: Gras und Laub je Jahreszeit, Winter mit Schnee.
//  7  Ruhende Figur auf dem Bett, Werkzeug in der Hand.
//  8  Bisherige Aufrufer: dasselbe Bild wie der Basisstand. Zeichenzeit Basis gegen neu (200 Pflanzen, 12 Tiere, 600 Wasserzellen).
//  9  GPU-Objekte über 400 Bilder mit allem, dispose, Kontextverlust mit Wiederherstellung.
// Ergebnis, Protokoll, Messwerte und Bilder (JPEG) landen in berichte/2r/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { BASE, ROOT, PLAN, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

const BASIS = '07f567d';
await assertServer();

// Renderer des Basisstands nach .lokal/base-render-2r/ (von Git ignoriert); Importe aus content/ zeigen auf die laufende Kopie
let baseReady = false;
try {
  const dir = path.join(PLAN, '.lokal/base-render-2r');
  fs.mkdirSync(dir, { recursive: true });
  for (const name of ['renderer.js', 'mesh.js', 'mesh-worker.js', 'atlas.js', 'camera.js', 'actors.js', 'sky.js']) {
    const src = execFileSync('git', ['-C', ROOT, 'show', `${BASIS}:assets/js/os/store/apps/glimmer/render/${name}`], { encoding: 'utf8' });
    fs.writeFileSync(path.join(dir, name), src.replaceAll("'../content/", "'/assets/js/os/store/apps/glimmer/content/"));
  }
  baseReady = true;
} catch (err) { console.log(`Basisstand nicht verfügbar (${err.message.split('\n')[0]}) – Vergleiche mit dem Basisstand entfallen`); }

const run = runDir('2r');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, basis: BASIS, when: new Date().toISOString() };
const browser = await launch();
const A = await openContext(browser, { width: 820, height: 520 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const shotFile = (name) => page.locator('#c').screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 88 });
const pct = (v) => `${(v * 100).toFixed(1)} %`;
const FARM_CAM = { eye: [-2, 14, 16], yaw: 0.1, pitch: -0.62, fovY: 1.2 };

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/2r.html${baseReady ? '?base=1' : ''}`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  metrics.gl = await ev(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  t.note(`Grafik: ${metrics.gl}`);
  await ev(() => T.create());

  // ---------- 1 · Stile ----------
  const ids = await ev(() => T.blocks.list.slice(1).map((b) => b.id).filter((id) => id !== 'block.water'));
  const styles = [];
  for (let g = 0; g * 8 < ids.length; g++) {
    const row = ids.slice(g * 8, g * 8 + 8);
    const got = await ev(async (row) => {
      T.build(T.styleWorld(row));
      await T.waitIdle();
      const camera = { eye: [0, 4.2, 7], yaw: 0, pitch: -0.42, fovY: 1.2 };
      await T.shot({ camera, sky: T.skyAt(720), time: 1 });
      await T.shot({ camera, sky: T.skyAt(720), time: 1 });
      return row.map((id, i) => {
        const x = -7 + i * 2;
        const r = T.region(T.img, T.boxRect([x + 0.2, 1.2, 0.2], [x + 0.8, 1.8, 0.8]));
        const o = T.region(T.img, T.boxRect([x + 0.2, 1.9, 0.2], [x + 0.8, 2, 0.8]));   // Oberseite: Bei Möbeln auf Beinen zeigt die Mitte fast nur Gras
        return { id, rgb: r.rgb, std: r.std, n: r.n, top: { rgb: o.rgb, std: o.std } };
      });
    }, row);
    styles.push(...got);
    await shotFile(`1-stile-${g}.jpg`);
  }
  let minD = Infinity, minPair = '';
  for (let i = 0; i < styles.length; i++) for (let j = i + 1; j < styles.length; j++) {
    const a = styles[i], b = styles[j];
    const far = (a, b) => Math.hypot(a.rgb[0] - b.rgb[0], a.rgb[1] - b.rgb[1], a.rgb[2] - b.rgb[2]) + Math.abs(a.std - b.std), d = Math.max(far(a, b), far(a.top, b.top));
    if (d < minD) { minD = d; minPair = `${a.id} / ${b.id}`; }
  }
  metrics.stile = { styles, minD, minPair };
  t.check(`Stile: alle ${styles.length} Blöcke gerendert`, styles.every((s) => s.n > 100), styles.filter((s) => s.n <= 100).map((s) => s.id).join(', '));
  t.check('Stile: im Bild paarweise unterscheidbar (Mittelfarbe und Streuung, vorn oder oben)', minD > 6, `kleinster Abstand ${minD.toFixed(1)} (${minPair})`);

  // ---------- 2 · Pflanzen und Felder ----------
  const s2 = await ev(async () => {
    const ids = Object.keys(T.CROP_LOOK);
    const C = T.cropWorld(ids);
    T.build(C.world);
    await T.waitIdle();
    const sky = T.skyAt(720);
    const rows = [];
    for (let r = 0; r < ids.length; r++) {
      const camera = { eye: [4.5, 5.2, r * 2 + 4.2], yaw: 0, pitch: -0.95, fovY: 1.1 };
      const mine = C.props.filter((p) => p.pos[2] === r * 2);
      await T.shot({ camera, sky, time: 1, props: [] });
      const none = T.img;
      await T.shot({ camera, sky, time: 1, props: mine.filter((p) => p.kind === 'field') });
      const fields = T.img;
      await T.shot({ camera, sky, time: 1, props: mine });
      const all = T.img;
      const cell = (s) => T.boxRect([s * 2, 1, r * 2], [s * 2 + 1, 1.9, r * 2 + 1], camera);
      const flat = (s) => T.boxRect([s * 2 + 0.05, 1, r * 2 + 0.05], [s * 2 + 0.95, 1, r * 2 + 0.95], camera, 3);
      rows.push({
        id: ids[r],
        stage: [0, 1, 2, 3, 4].map((s) => T.diff(fields, all, cell(s), 30)),
        wet: [0, 1, 2, 3, 4].map((s) => ({ d: T.diff(none, fields, flat(s), 12), luma: T.region(fields, flat(s)).luma, dry: T.region(none, flat(s)).luma })),
      });
    }
    // alle 80 Pflanzen und Felder in einem Bild: Zeichenaufrufe zählen
    const camera = { eye: [4, 14, 38], yaw: 0, pitch: -0.75, fovY: 1.2 };
    await T.shot({ camera, sky, time: 1, props: C.props });
    const calls = T.countCalls({ camera, sky, time: 1.1, props: C.props });
    return { rows, calls, props: T.r.stats().props };
  });
  await shotFile('2-pflanzen-alle.jpg');
  metrics.pflanzen = s2;
  const visible = s2.rows.filter((r) => r.stage[0] > 0.001 && r.stage.slice(1).every((d) => d > 0.01));
  const grows = s2.rows.filter((r) => r.stage[3] > r.stage[0] * 1.5 && r.stage[2] > r.stage[0]);
  t.check('Pflanzen: alle 16 Arten in jeder Stufe und tot sichtbar (Keim klein, aber da)', visible.length === 16, s2.rows.filter((r) => !visible.includes(r)).map((r) => `${r.id} ${r.stage.map(pct).join('/')}`).join('; '));
  t.check('Pflanzen: reif deutlich größer als der Keim, groß größer als Keim', grows.length === 16, s2.rows.map((r) => `${r.id.slice(5)} ${r.stage.slice(0, 4).map((v) => (v * 100).toFixed(0)).join('/')}`).join(' · '));
  const wetOk = s2.rows.every((r) => [1, 3].every((s) => r.wet[s].luma < r.wet[s].dry * 0.85 && r.wet[s].d > 0.5) && [0, 2, 4].every((s) => r.wet[s].d === 0));
  const w0 = s2.rows[0].wet;
  t.check('Felder: gegossen dunkler, trocken unverändert', wetOk, `Helligkeit gegossen ${w0[1].dry.toFixed(0)} → ${w0[1].luma.toFixed(0)}, trocken ${pct(w0[0].d)} verändert`);
  t.check('Pflanzen: 80 Pflanzen und 40 Felder in wenigen instanzierten Zeichenaufrufen', s2.calls.instanced <= 4 && s2.calls.instances >= 80 * 4,
    `${s2.calls.instanced} instanzierte Aufrufe mit ${s2.calls.instances} Quadern, ${s2.calls.elements} übrige Aufrufe`);
  await ev(async () => {
    const C = T.cropWorld(Object.keys(T.CROP_LOOK));
    await T.shot({ camera: { eye: [4, 4.5, 9.5], yaw: 0, pitch: -0.5, fovY: 1.0 }, sky: T.skyAt(720), time: 1, props: C.props });
  });
  await shotFile('3-pflanzen-nah.jpg');

  // ---------- 3 · Tiere ----------
  const s3 = await ev(async () => {
    T.create();
    T.build(T.animalWorld());
    await T.waitIdle();
    const camera = { eye: [0, 4, 7], yaw: 0, pitch: -0.45, fovY: 1.1 };
    const sky = T.skyAt(720);
    const herd = [['animal.chicken', [-3, 1, 1.5]], ['animal.goat', [-1, 1, 1.5]], ['animal.cow', [1.5, 1, 1.2]], ['animal.sheep', [4, 1, 1.5]]];
    const props = (ready) => herd.map(([id, pos]) => ({ kind: 'animal', id, pos, yaw: 0.4, mood: 3, ready, key: id }));
    await T.shot({ camera, sky, time: 1, props: [] });
    const none = T.img;
    await T.shot({ camera, sky, time: 1, props: props(false) });
    const calm = T.img;
    await T.shot({ camera, sky, time: 1, props: props(true) });
    const ready = T.img;
    const gold = (r, g, b) => r > 200 && g > 160 && b < 140;
    const out = herd.map(([id, pos]) => {
      const body = T.boxRect([pos[0] - 0.4, 1, pos[2] - 0.5], [pos[0] + 0.4, 2, pos[2] + 0.5], camera);
      const above = T.boxRect([pos[0] - 0.4, 2, pos[2] - 0.3], [pos[0] + 0.4, 3.2, pos[2] + 0.3], camera);
      return { id, seen: T.diff(none, calm, body), signCalm: T.region(calm, above, gold).hits, signReady: T.region(ready, above, gold).hits };
    });
    // Laufen: dieselbe Ziege läuft auf ihr Ziel zu, eine zweite steht dort schon; Bild am Ende vergleichen
    const goal = [0.5, 1, -1];
    const walkImg = async (moving) => {
      T.create();
      T.build(T.animalWorld());
      await T.waitIdle();
      for (let k = 0; k <= 12; k++) {
        const pos = moving ? [goal[0] - (12 - k) * 0.06, 1, goal[2]] : goal;
        await T.shot({ camera, sky, time: 2 + k / 30, props: [{ kind: 'animal', id: 'animal.goat', pos, yaw: -Math.PI / 2, mood: 3, key: 'z' }] });
      }
      return T.img;
    };
    const still = await walkImg(false);
    const moving = await walkImg(true);
    const legRect = T.boxRect([goal[0] - 0.5, 1, goal[2] - 0.4], [goal[0] + 0.5, 2, goal[2] + 0.4], camera);
    // Nicken im Stand: dieselbe Stelle zu verschiedenen Zeiten
    const nod = [];
    for (const time of [0.5, 1.3, 2.1, 2.9, 3.7, 4.5, 5.3, 6.1]) {
      await T.shot({ camera, sky, time, props: [{ kind: 'animal', id: 'animal.chicken', pos: [-3, 1, 1.5], yaw: 0.4, mood: 3, key: 'h' }] });
      nod.push(T.img);
    }
    const chick = T.boxRect([-3.4, 1, 1.0], [-2.6, 1.8, 2.0], camera);
    let nodMax = 0;
    for (let i = 1; i < nod.length; i++) nodMax = Math.max(nodMax, T.diff(nod[0], nod[i], chick, 30));
    await T.shot({ camera, sky, time: 1, props: props(true) });
    return { out, walk: T.diff(still, moving, legRect, 30), nodMax };
  });
  await shotFile('4-tiere.jpg');
  metrics.tiere = s3;
  t.check('Tiere: Huhn, Ziege, Kuh und Schaf sichtbar', s3.out.every((a) => a.seen > 0.05), s3.out.map((a) => `${a.id.slice(7)} ${pct(a.seen)}`).join(', '));
  t.check('Tiere: Zeichen über dem Tier bei ready', s3.out.every((a) => a.signReady > a.signCalm + 15), s3.out.map((a) => `${a.signCalm}→${a.signReady}`).join(', '));
  t.check('Tiere: Laufen aus der Ortsänderung sieht anders aus als Stehen', s3.walk > 0.02, `${pct(s3.walk)} der Fläche verschieden`);
  t.check('Tiere: Kopfnicken im Stand', s3.nodMax > 0.01, `größte Abweichung ${pct(s3.nodMax)}`);

  // ---------- 4 · Wasser ----------
  const s4 = await ev(async () => {
    T.create();
    const w = T.waterWorld();
    T.build(w);
    await T.waitIdle();
    const cells = T.flow(w).size;
    const camera = { eye: [6, 6, 9], yaw: 0.25, pitch: -0.5, fovY: 1.2 };
    const sky = T.skyAt(720);
    const fig = [{ id: 'a', slot: 1, pos: [7.5, 1, -1.2], yaw: 0, pitch: 0 }];
    await T.shot({ camera, sky, time: 3, actors: fig });
    const wet = T.img;
    const stats = T.r.stats().water;
    await T.shot({ camera, sky, time: 4.3, actors: fig });
    const later = T.img;
    await T.shot({ camera, sky, time: 3, actors: [] });
    const noFig = T.img;
    for (const c of T.wet) T.r.setWater(c, null);
    await T.shot({ camera, sky, time: 3, actors: fig });
    const dry = T.img;
    const dryStats = T.r.stats().water;
    const bed = T.boxRect([6, 1, -1.5], [10, 1.6, 0.5], camera);
    const fall = T.boxRect([2, 1.2, -1], [3, 2.8, 1], camera);
    const plank = T.boxRect([3.2, 1.2, -2], [4.8, 1.8, -1.6], camera);
    const figure = T.boxRect([7.2, 1, -1.5], [7.8, 2.8, -0.9], camera);
    T.build(w);
    await T.waitIdle();
    await T.shot({ camera, sky, time: 3, actors: fig });
    return {
      cells, stats, dryStats,
      bed: { d: T.diff(dry, wet, bed), wet: T.region(wet, bed).rgb, dry: T.region(dry, bed).rgb },
      fall: { d: T.diff(dry, wet, fall), wet: T.region(wet, fall).rgb },
      plank: { wet: T.region(wet, plank).rgb, dry: T.region(dry, plank).rgb },
      figure: T.diff(noFig, wet, figure),
      move: T.diff(wet, later, bed, 6),
    };
  });
  await shotFile('5-wasser.jpg');
  await ev(() => T.shot({ camera: { eye: [-4, 8, 8], yaw: -0.3, pitch: -0.65, fovY: 1.2 }, sky: T.skyAt(720), time: 3, actors: [] }));
  await shotFile('6-wasser-becken.jpg');
  metrics.wasser = s4;
  t.check('Wasser: alle Zellen aus setWater gesetzt, Netze gebaut, setWater(null) entfernt sie', s4.stats.cells === s4.cells && s4.stats.quads > 0 && s4.dryStats.cells === 0,
    `${s4.cells} Zellen, ${s4.stats.chunks} Teilstücke, ${s4.stats.quads} Vierecke, danach ${s4.dryStats.cells}`);
  t.check('Wasser: Bach sichtbar und bläulich', s4.bed.d > 0.3 && s4.bed.wet[2] > s4.bed.wet[0] + 15, `${pct(s4.bed.d)} verändert, Farbe ${s4.bed.dry.join(',')} → ${s4.bed.wet.join(',')}`);
  t.check('Wasser: Fall über die Kante als Wand sichtbar', s4.fall.d > 0.3, `${pct(s4.fall.d)} verändert, Farbe ${s4.fall.wet.join(',')}`);
  t.check('Wasser: Gelände dahinter sichtbar (Planke unter Wasser bleibt warm braun)', s4.plank.wet[0] > s4.plank.wet[2] + 10, `Planke ${s4.plank.dry.join(',')} → ${s4.plank.wet.join(',')}`);
  t.check('Wasser: Figur im Wasser sichtbar', s4.figure > 0.2, `${pct(s4.figure)} der Figurfläche`);
  t.check('Wasser: bewegt sich leicht', s4.move > 0.01 && s4.move < 0.9, `${pct(s4.move)} der Bachfläche ändern sich in 1,3 s`);

  // ---------- 5 · Wetter ----------
  const s5 = await ev(async (cam) => {
    T.create();
    const F = T.farmWorld();
    T.build(F.world);
    await T.waitIdle();
    const open = T.skyOpen();
    const base = { camera: cam, sky: T.skyAt(720), time: 3, actors: F.actors, props: F.props, season: 'summer', skyOpen: open };
    const look = async (more) => { const st = await T.shot({ ...base, ...more }); return { img: T.img, st }; };
    const sun = await look({});
    const rain = await look({ weather: { kind: 'rain', strength: 1 } });
    const snow = await look({ weather: { kind: 'snow', strength: 1 } });
    const fog = await look({ weather: { kind: 'fog', strength: 1 } });
    let tf = 0, tn = 0;
    for (let x = 0; x < 600; x += 0.02) { if (!tf && T.flashAt(x) > 0.95) tf = x; if (!tn && x > 3 && T.flashAt(x) === 0) tn = x; if (tf && tn) break; }
    const flash = await look({ weather: { kind: 'storm', strength: 1 }, time: tf });
    const dark = await look({ weather: { kind: 'storm', strength: 1 }, time: tn });
    const night = await look({ weather: { kind: 'rain', strength: 1 }, sky: T.skyAt(60) });
    // Teilchen unter dem Dach: Kamera im Haus
    const inside = { eye: [-11, 2.2, -9.5], yaw: 0, pitch: 0, fovY: 1.2 };
    const pAll = (await T.shot({ ...base, camera: inside, weather: { kind: 'rain', strength: 1 }, skyOpen: undefined })).particles;
    const pOpen = (await T.shot({ ...base, camera: inside, weather: { kind: 'rain', strength: 1 } })).particles;
    const pNone = (await T.shot({ ...base, camera: inside, weather: { kind: 'rain', strength: 1 }, skyOpen: () => false })).particles;
    // Raum unter dem Dach im Bild: keine Regenstriche (Bild mit und ohne Regen im Innenraum gleich bis auf Dunst)
    const room = [250, 150, 550, 350];
    await T.shot({ ...base, camera: inside, weather: { kind: 'rain', strength: 1 } });
    const inRain = T.img;
    await T.shot({ ...base, camera: inside, weather: { kind: 'rain', strength: 1 }, time: 3.4 });
    const inRain2 = T.img;
    const full = [0, 0, 800, 500];
    const sky = [0, 0, 800, 110];
    const middle = [0, 120, 800, 300];                        // Hof in 20 bis 40 Blöcken Abstand
    const sat = (c) => Math.max(...c) - Math.min(...c);
    
    return {
      particles: { sun: sun.st.particles, rain: rain.st.particles, snow: snow.st.particles, fog: fog.st.particles, insideAll: pAll, insideOpen: pOpen, insideNone: pNone },
      rain: { d: T.diff(sun.img, rain.img, full), skySat: [sat(T.region(sun.img, sky).rgb), sat(T.region(rain.img, sky).rgb)] },
      snowWhite: [sun.img, snow.img].map((img) => T.region(img, full, (r, g, b) => Math.min(r, g, b) > 215 && Math.max(r, g, b) - Math.min(r, g, b) < 25).hits),
      fogStd: [T.region(sun.img, middle).std, T.region(fog.img, middle).std],
      flash: { tf, tn, bright: T.region(flash.img, full).luma, dark: T.region(dark.img, full).luma },
      night: [T.region(night.img, full).luma, T.region(rain.img, full).luma],
      roomMove: T.diff(inRain, inRain2, room, 20),
      weather: rain.st.weather,
    };
  }, FARM_CAM);
  metrics.wetter = s5;
  const P = s5.particles;
  t.check('Wetter: Regen und Schnee als Teilchen, Sonne und Nebel ohne', P.rain > 300 && P.snow > 300 && P.sun === 0 && P.fog === 0, JSON.stringify(P));
  t.check('Wetter: unter dem Dach keine Teilchen (skyOpen), ohne skyOpen überall', P.insideNone === 0 && P.insideOpen < P.insideAll && P.insideAll > 300,
    `im Haus: ohne skyOpen ${P.insideAll}, mit ${P.insideOpen}, nirgends frei ${P.insideNone}`);
  t.check('Wetter: im Innenraum regnet es nicht ins Bild', s5.roomMove < 0.003, `${pct(s5.roomMove)} des Raums ändern sich zwischen zwei Zeitpunkten`);
  t.check('Wetter: Regen macht den Himmel grauer', s5.rain.d > 0.05 && s5.rain.skySat[1] < s5.rain.skySat[0] * 0.7, `Sättigung ${s5.rain.skySat.join(' → ')}, ${pct(s5.rain.d)} verändert`);
  t.check('Wetter: Schneeflocken weiß im Bild', s5.snowWhite[1] > s5.snowWhite[0] + 150, `weiße Pixel ${s5.snowWhite.join(' → ')}`);
  t.check('Wetter: Nebel nimmt dem Hof in der Ferne den Kontrast', s5.fogStd[1] < s5.fogStd[0] * 0.6, `Streuung ${s5.fogStd.map((v) => v.toFixed(1)).join(' → ')}`);
  t.check('Wetter: Gewitter hellt auf', s5.flash.bright > s5.flash.dark + 12, `t=${s5.flash.tf.toFixed(2)}: ${s5.flash.bright.toFixed(0)}, t=${s5.flash.tn.toFixed(2)}: ${s5.flash.dark.toFixed(0)}`);
  t.check('Wetter: das Licht aus sky bleibt maßgeblich (Regen bei Nacht dunkler als am Tag)', s5.night[0] < s5.night[1] * 0.6, s5.night.map((v) => v.toFixed(0)).join(' / '));
  for (const [name, more] of [['7-hof-sommer', {}], ['8-hof-regen', { weather: { kind: 'rain', strength: 1 }, season: 'spring' }], ['9-hof-nebel', { weather: { kind: 'fog', strength: 1 }, season: 'autumn' }],
    ['10-hof-gewitter', { weather: { kind: 'storm', strength: 1 }, time: s5.flash.tf }], ['11-hof-abend', { sky: 1250 }]]) {
    await ev(async ({ cam, more }) => {
      const F = T.farmWorld();
      const s = { camera: cam, sky: T.skyAt(more.sky || 720), time: more.time ?? 3, actors: F.actors, props: F.props, season: more.season || 'summer', skyOpen: T.skyOpen(), weather: more.weather };
      await T.shot(s); await T.shot(s);
    }, { cam: FARM_CAM, more });
    await shotFile(`${name}.jpg`);
  }

  // ---------- 6 · Jahreszeiten ----------
  const s6 = await ev(async (cam) => {
    const F = T.farmWorld();
    const grass = [300, 380, 520, 480];
    const tree = T.boxRect([-18, 4.2, 2], [-14, 6, 6], cam, 4);
    const out = {};
    for (const season of [undefined, 'spring', 'summer', 'autumn', 'winter']) {
      await T.shot({ camera: cam, sky: T.skyAt(720), time: 3, actors: F.actors, props: F.props, season, skyOpen: T.skyOpen() });
      out[season || 'ohne'] = { grass: T.region(T.img, grass).rgb, leaves: T.region(T.img, tree).rgb, dirt: T.region(T.img, [200, 390, 215, 400]).rgb };
    }
    return out;
  }, FARM_CAM);
  await ev(async (cam) => { const F = T.farmWorld(); await T.shot({ camera: cam, sky: T.skyAt(720), time: 3, actors: F.actors, props: F.props, season: 'winter', weather: { kind: 'snow', strength: 0.7 }, skyOpen: T.skyOpen() }); }, FARM_CAM);
  await shotFile('12-hof-winter.jpg');
  await ev(async (cam) => { const F = T.farmWorld(); await T.shot({ camera: cam, sky: T.skyAt(720), time: 3, actors: F.actors, props: F.props, season: 'autumn', skyOpen: T.skyOpen() }); }, FARM_CAM);
  await shotFile('13-hof-herbst.jpg');
  metrics.jahreszeiten = s6;
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  const cd = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let minS = Infinity;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) minS = Math.min(minS, cd(s6[seasons[i]].grass, s6[seasons[j]].grass) + cd(s6[seasons[i]].leaves, s6[seasons[j]].leaves));
  t.check('Jahreszeiten: Gras und Laub färben sich je Jahreszeit verschieden', minS > 12, `kleinster Abstand ${minS.toFixed(1)}; Gras ${seasons.map((s) => s6[s].grass.join(',')).join(' | ')}`);
  const W = s6.winter.grass;
  t.check('Jahreszeiten: im Winter Schnee auf Gras (hell, kaum bunt)', Math.min(...W) > 180 && Math.max(...W) - Math.min(...W) < 40, W.join(','));
  t.check('Jahreszeiten: Herbstlaub wärmer als Sommerlaub', s6.autumn.leaves[0] > s6.summer.leaves[0] + 20, `${s6.summer.leaves.join(',')} → ${s6.autumn.leaves.join(',')}`);
  t.note(`ohne season: Gras ${s6.ohne.grass.join(',')}, Laub ${s6.ohne.leaves.join(',')}; Weg (kein Gras) im Winter ${s6.winter.dirt.join(',')} gegen Sommer ${s6.summer.dirt.join(',')}`);

  // ---------- 7 · Ruhe und Werkzeug ----------
  const s7 = await ev(async () => {
    T.create();
    T.build(T.bedWorld());
    await T.waitIdle();
    const camera = { eye: [0, 3.6, 2.2], yaw: 0, pitch: -0.55, fovY: 1.1 };
    const sky = T.skyAt(720);
    const sleeper = { id: 'a', slot: 1, pos: [-0.5, 1, -2.5], yaw: 0, pitch: 0 };
    await T.shot({ camera, sky, time: 3, actors: [] });
    const none = T.img;
    await T.shot({ camera, sky, time: 3, actors: [{ ...sleeper, rest: { bed: [-1, 1, -3] } }] });
    const rest = T.img;
    await T.shot({ camera, sky, time: 3, actors: [sleeper] });
    const stand = T.img;
    const bed = T.boxRect([-1, 1.5, -3], [0, 2.1, -2], camera);
    const side = { eye: [0, 1.9, 3], yaw: 0, pitch: 0, fovY: 1.0 };
    const high = T.boxRect([-0.8, 2.55, -2.8], [-0.4, 2.95, -2.2], side);
    await T.shot({ camera: side, sky, time: 3, actors: [] });
    const sNone = T.img;
    await T.shot({ camera: side, sky, time: 3, actors: [{ ...sleeper, rest: { bed: [-1, 1, -3] } }] });
    const sRest = T.img;
    await T.shot({ camera: side, sky, time: 3, actors: [sleeper] });
    const sStand = T.img;
    const skin = (r, g, b) => r > 200 && g > 150 && g < 215 && b > 110 && b < 185 && r > b + 40;
    // Werkzeug: Figur ohne, mit Hacke, mit Kanne
    const tc = { eye: [0, 2.2, 1.5], yaw: 0, pitch: -0.15, fovY: 1.0 };
    const holder = (held) => [{ id: 'c', slot: 2, pos: [0.5, 1, -1], yaw: Math.PI + 0.5, pitch: 0, held }];
    await T.shot({ camera: tc, sky, time: 1, actors: holder(null) });
    const empty = T.img;
    await T.shot({ camera: tc, sky, time: 1, actors: holder('item.tool.hoe.copper') });
    const hoe = T.img;
    await T.shot({ camera: tc, sky, time: 1, actors: holder('item.tool.can.iron') });
    const can = T.img;
    const full = [0, 0, 800, 500];
    return {
      restBed: T.diff(none, rest, bed), standBed: T.diff(none, stand, bed), restHigh: T.diff(sNone, sRest, high), standHigh: T.diff(sNone, sStand, high),
      skinOnBed: T.region(rest, bed, skin).hits,
      hoe: T.diff(empty, hoe, full), can: T.diff(empty, can, full), hoeCan: T.diff(hoe, can, full),
    };
  });
  metrics.ruhe = s7;
  t.check('Ruhe: Figur liegt auf dem Bett (Kopf sichtbar), nicht aufrecht', s7.restBed > 0.15 && s7.skinOnBed > 20 && s7.restHigh < s7.standHigh * 0.3 && s7.standHigh > 0.3,
    `Bett ${pct(s7.restBed)} verändert, ${s7.skinOnBed} Hautpixel; Kopfhöhe stehend ${pct(s7.standHigh)}, liegend ${pct(s7.restHigh)}`);
  t.check('Werkzeug: Hacke und Kanne in der Hand sichtbar und verschieden', s7.hoe > 0.002 && s7.can > 0.002 && s7.hoeCan > 0.002, `Hacke ${pct(s7.hoe)}, Kanne ${pct(s7.can)}, untereinander ${pct(s7.hoeCan)}`);
  await ev(() => T.shot({ camera: { eye: [0, 3.6, 2.2], yaw: 0, pitch: -0.55, fovY: 1.1 }, sky: T.skyAt(720), time: 3,
    actors: [{ id: 'a', slot: 1, pos: [-0.5, 1, -2.5], yaw: 0, pitch: 0, rest: { bed: [-1, 1, -3] } }, { id: 'b', slot: 2, pos: [1.5, 1, -2.5], yaw: 0, pitch: 0, rest: { bed: [1, 1, -3] } },
      { id: 'c', slot: 1, pos: [-2.5, 1, -1], yaw: 0.4, pitch: 0, held: 'item.tool.hoe.copper' }, { id: 'd', slot: 2, pos: [2.8, 1, -1], yaw: -0.4, pitch: 0, held: 'item.tool.can.iron' }] }));
  await shotFile('14-schlafen.jpg');
  await ev(async () => { await T.shot({ camera: { eye: [0, 2.2, 1.5], yaw: 0, pitch: -0.15, fovY: 1.0 }, sky: T.skyAt(720), time: 1, actors: [{ id: 'c', slot: 2, pos: [0.5, 1, -1], yaw: Math.PI + 0.5, pitch: 0, held: 'item.tool.can.copper' }, { id: 'a', slot: 1, pos: [-0.9, 1, -1.4], yaw: Math.PI - 0.5, pitch: 0, held: 'item.tool.hoe.iron' }] }); });
  await shotFile('15-werkzeug.jpg');

  // ---------- 8 · bisherige Aufrufer, Zeichenzeit ----------
  if (baseReady) {
    const same = await ev(async () => {
      const scene = {
        camera: { eye: [0, 4.2, 7], yaw: 0.15, pitch: -0.35, fovY: 1.2 }, sky: T.skyAt(1150), time: 1.25,
        actors: [{ id: 'a', slot: 1, pos: [-2.5, 1, 2.5], yaw: 0.67, pitch: -0.3, held: 'block.lantern', gesture: { kind: 'look', age: 1.25, target: [1.5, 1.5, 0] } },
          { id: 'b', slot: 2, pos: [2.5, 1, 2.5], yaw: 0.3, pitch: -0.4, gesture: { kind: 'wave', age: 1.25 } }],
        marks: [{ pos: [-1, 1, 0], kind: 'hit' }, { pos: [0, 1, 2], kind: 'ghost', blockId: 'block.plank', mine: true }, { pos: [3.5, 3, -2.5], kind: 'beacon', slot: 2 }],
        lights: [{ pos: [-2.5, 2.2, 2.5], radius: 4.5, strength: 0.3 }],
      };
      const out = {};
      for (const which of ['basis', 'neu']) {
        T.create({}, which);
        T.build(T.styleWorld(['block.stone', 'block.plank', 'block.lantern', 'block.glass', 'block.soil', 'block.soil_sown', 'block.seeds', 'block.grass']));
        await T.waitIdle();
        await T.shot(scene);
        await T.shot(scene);
        out[which] = T.img;
        if (which === 'neu') { await T.shot({ ...scene, weather: { kind: 'sun', strength: 1 } }); out.sun = T.img; }
      }
      return { diff: T.diff(out.basis, out.neu, undefined, 0), diff8: T.diff(out.basis, out.neu, undefined, 8), sun8: T.diff(out.neu, out.sun, undefined, 8) };
    });
    metrics.bisher = same;
    t.check('Bisherige Aufrufer: dasselbe Bild wie der Basisstand (ohne props, weather, season, Wasser, neue Blöcke)', same.diff8 === 0,
      `${pct(same.diff)} der Pixel überhaupt verschieden, ${pct(same.diff8)} um mehr als 8`);
    t.check('weather { kind: sun } zeichnet wie ohne Wetter', same.sun8 === 0, `${pct(same.sun8)} um mehr als 8 verschieden`);
  }

  const perf = await ev(async () => {
    const bisher = (k) => {
      const a = k * 0.012;
      return { camera: { eye: [Math.sin(a) * 60, 52, Math.cos(a) * 60], yaw: a, pitch: -0.45, fovY: 1.2 }, sky: T.skyAt(1300 + k), time: k / 60,
        actors: [{ id: 'a', slot: 1, pos: [0, 34, 0], yaw: 0, pitch: 0, held: 'block.lantern', gesture: { kind: 'look', age: k / 60, target: [5, 40, 5] } }, { id: 'b', slot: 2, pos: [2, 34, 0], yaw: 1, pitch: 0 }],
        marks: [{ pos: [0, 33, -2], kind: 'hit' }, { pos: [0, 34, -2], kind: 'adjacent' }, { pos: [0, 40, 10], kind: 'beacon', slot: 2 }],
        lights: [{ pos: [0, 35, 0], radius: 14, strength: 1 }, { pos: [0, 35, 0], radius: 4.5, strength: 0.3 }] };
    };
    // 200 Pflanzen (mit Feldern), 12 Tiere, 600 Wasserzellen auf dem Hügelgelände
    const setup = (terrain) => {
      const top = (x, z) => { for (let y = 47; y >= 0; y--) if (terrain(x, y, z)) return y; return 0; };
      const ids = Object.keys(T.CROP_LOOK);
      const props = [];
      for (let i = 0; i < 200; i++) {
        const x = -10 + (i % 20), z = -14 + Math.floor(i / 20);
        const pos = [x, top(x, z), z];
        props.push({ kind: 'field', pos, wet: i % 3 === 0 });
        props.push({ kind: 'crop', pos, id: ids[i % ids.length], stage: i % 4, dead: i % 37 === 0 });
      }
      const animals = [];
      const kinds = ['animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep'];
      for (let i = 0; i < 12; i++) animals.push({ kind: 'animal', id: kinds[i % 4], key: `t${i}`, x: -6 + (i % 6) * 2.2, z: 1 + Math.floor(i / 6) * 2.5, mood: 3, ready: i % 5 === 0 });
      const water = new Map();
      for (let i = 0; i < 600; i++) {
        const x = 6 + (i % 30) - 15, z = 6 + Math.floor(i / 30);
        const pos = [x, top(x, z) + 1, z];
        const c = [Math.floor(pos[0] / 16), Math.floor(pos[1] / 16), Math.floor(pos[2] / 16)].join(',');
        if (!water.has(c)) water.set(c, []);
        water.get(c).push({ pos, level: 1 + (i % 8) });
      }
      if (T.r.setWater) for (const [c, cells] of water) T.r.setWater(c.split(',').map(Number), cells);
      return { props, animals, top };
    };
    const hof = (weather) => (k, x) => {
      const s = bisher(k);
      const moving = x.animals.map((a, i) => { const ax = a.x + (i % 2 ? Math.sin(k * 0.03 + i) * 0.8 : 0), az = a.z; return { kind: 'animal', id: a.id, key: a.key, pos: [ax, x.top(Math.floor(ax), az) + 1, az], yaw: i, mood: a.mood, ready: a.ready }; });
      return { ...s, props: [...x.props, ...moving], season: 'summer', weather };
    };
    const out = [];
    if (T.base) out.push(await T.measure({ which: 'basis', scene: bisher }));
    out.push(await T.measure({ which: 'neu', scene: bisher }));
    out.push({ ...(await T.measure({ which: 'neu', scene: hof(undefined), setup })), which: 'neu, Hof: 200 Pflanzen, 12 Tiere, 600 Wasserzellen' });
    out.push({ ...(await T.measure({ which: 'neu', scene: hof({ kind: 'rain', strength: 1 }), setup })), which: 'neu, Hof mit Regen und Jahreszeit' });
    if (T.base) out.push({ ...(await T.measure({ which: 'basis', scene: bisher })), which: 'basis (Wiederholung)' });
    T.create();
    return out;
  });
  metrics.zeichenzeit = perf;
  for (const m of perf) t.note(`Zeichenzeit ${m.which}: draw() ⌀ ${m.cpuAvg.toFixed(3)} ms (p95 ${m.cpuP95.toFixed(3)}), mit GPU-Abschluss ⌀ ${m.syncAvg.toFixed(3)} ms (p95 ${m.syncP95.toFixed(3)}), ${m.chunks} Teilstücke, ${m.triangles} Dreiecke${m.water?.cells ? `, Wasser ${m.water.cells} Zellen / ${m.water.quads} Vierecke` : ''}`);
  const hofPerf = perf.filter((m) => m.which.includes('Hof'));
  t.check('Zeichenzeit: Hof mit 200 Pflanzen, 12 Tieren, 600 Wasserzellen unter 4 ms CPU je Bild', hofPerf.every((m) => m.cpuAvg < 4), hofPerf.map((m) => m.cpuAvg.toFixed(2)).join(' / '));
  t.check('Zeichenzeit: Hof mit GPU-Abschluss unter 16 ms je Bild', hofPerf.every((m) => m.syncAvg < 16), hofPerf.map((m) => m.syncAvg.toFixed(2)).join(' / '));
  t.check('Zeichenzeit: Wasser im Hof gezählt', hofPerf.every((m) => m.water?.cells === 600), hofPerf.map((m) => m.water?.cells).join(' / '));
  if (baseReady) t.check('Zeichenzeit: bisherige Szene mit gleicher Dreieckszahl wie der Basisstand', perf[0].triangles === perf[1].triangles, `${perf[0].triangles} → ${perf[1].triangles}`);

  // ---------- 9 · GPU-Objekte, dispose, Kontextverlust ----------
  const s9 = await ev(async (cam) => {
    T.create();
    const empty = T.glLive();
    const F = T.farmWorld();
    T.build(F.world);
    await T.waitIdle();
    const open = T.skyOpen();
    const kinds = ['rain', 'snow', 'fog', 'storm'];
    const scene = (k) => ({
      camera: { ...cam, yaw: cam.yaw + 0.1 * Math.sin(k * 0.05) }, sky: T.skyAt(720 + k), time: 3 + k / 60, skyOpen: open,
      actors: [...F.actors, { id: 'r', slot: 1, pos: [-12.5, 1, -10.5], yaw: 0, pitch: 0, rest: { bed: [-13, 1, -11] } }],
      props: F.props.map((p) => (p.kind === 'animal' ? { ...p, pos: [p.pos[0] + Math.sin(k * 0.05) * 0.5, p.pos[1], p.pos[2]] } : p.kind === 'crop' && k > 200 ? { ...p, stage: (p.stage + 1) % 4 } : p)),
      weather: { kind: kinds[Math.floor(k / 100) % 4], strength: 1 }, season: ['spring', 'summer', 'autumn', 'winter'][Math.floor(k / 100) % 4],
    });
    await T.shot(scene(0));
    for (let k = 1; k <= 20; k++) await T.grab(scene(k));
    const before = { live: T.glLive(), gpu: T.r.stats().gpu, bytes: T.r.stats().gpuBytes };
    for (let k = 21; k <= 420; k++) await T.grab(scene(k));
    const after = { live: T.glLive(), gpu: T.r.stats().gpu, bytes: T.r.stats().gpuBytes };
    const st = T.r.stats();
    T.r.dispose(); T.r.dispose();
    await T.sleep(50);
    const end = T.glLive();
    // Kontextverlust mit allem
    T.create();
    T.build(F.world);
    await T.waitIdle();
    const s = { ...scene(5), weather: { kind: 'rain', strength: 1 }, season: 'autumn', time: 3 };
    await T.shot(s); await T.shot(s);
    const pre = T.img;
    const preStats = T.r.stats();
    const loss = await T.loseContext(s);
    if (loss.error) return { empty, before, after, end, loss };
    await T.shot(s); await T.shot(s);
    return { empty, before, after, end, st: { triangles: st.triangles, props: st.props, particles: st.particles, water: st.water }, loss, preGpu: preStats.gpu, postGpu: T.r.stats().gpu, preWater: preStats.water, postWater: T.r.stats().water, lossDiff: T.diff(pre, T.img, undefined, 30), contextLosses: T.r.stats().contextLosses };
  }, FARM_CAM);
  metrics.gpu = s9;
  t.check('GPU: keine neuen Objekte über 400 Bilder mit Pflanzen, Tieren, Wasser, Wetterwechsel, Jahreszeiten, Ruhe', JSON.stringify(s9.before) === JSON.stringify(s9.after),
    `vorher ${JSON.stringify(s9.before.live)} ${s9.before.bytes} Bytes, nachher ${JSON.stringify(s9.after.live)} ${s9.after.bytes} Bytes`);
  t.check('GPU: dispose räumt alles ab (Zählung der Testseite)', Object.values(s9.end).every((n) => n === 0), JSON.stringify(s9.end));
  t.check('Kontextverlust: Verlust und Wiederherstellung, Zeichnen währenddessen wirft nicht', !s9.loss.error && !s9.loss.threw, s9.loss.error || s9.loss.threw || '');
  if (!s9.loss.error) {
    t.check('Kontextverlust: dieselben GPU-Objekte wie vorher, Wasser wieder da, Bild wie vorher',
      JSON.stringify(s9.postGpu) === JSON.stringify(s9.preGpu) && s9.postWater.meshes === s9.preWater.meshes && s9.lossDiff < 0.05 && s9.contextLosses === 1,
      `vorher ${JSON.stringify(s9.preGpu)}, gleich nach der Wiederherstellung ${JSON.stringify(s9.loss.after.gpu)}, nach zwei Bildern ${JSON.stringify(s9.postGpu)}, Wasser ${s9.preWater.meshes} → ${s9.postWater.meshes}, Bildabweichung ${pct(s9.lossDiff)}`);
  }
  await shotFile('16-nach-kontextverlust.jpg');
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
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/2r.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
