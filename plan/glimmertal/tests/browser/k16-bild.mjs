// k16-bild.mjs — Glimmertal, Korrekturen am Bild: D3 Größe und Pixeldichte, D7 Dunst, D4 unter Wasser, D12 Netz-Worker, D10 Figuren in einem
// Aufruf, D8 Sichtweite der Fläche. Ein Profil, ohne Sperre lauffähig.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8116 node plan/glimmertal/tests/browser/k16-bild.mjs
//
// D3 läuft im echten Baumeister (dieselbe Fläche wie die Partie), alles andere auf der Seite pages/k16.html mit der Musterwelt 1.0, der echten
// Spielfläche und dem echten Renderer. Die Partie mit zwei Profilen prüft k16-partie.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, devApp, launch, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, stateIs, way } from './1i-licht-mess.mjs';

await assertServer();
const run = runDir('k16-bild', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), logs = [], J = JSON.stringify;
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };
const browser = await launch();

// ---------- D3 · Fenster ziehen, Pixeldichte wechseln ----------
async function sizes() {
  const p = await openContext(browser, { width: 1280, height: 800, tag: 'Baumeister: ' });
  await devApp(p.page);
  await stateIs(p, 'menu');
  await p.page.click(way('build'));
  await p.page.click(`${WIN} [data-act="weidenhang"]`);
  await p.page.waitForFunction(() => { const e = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.editor; const s = e?.debug.stats(); return s && s.chunks > 100 && !s.queued && !s.pendingJobs; }, null, { timeout: 40000 });
  const drag = await p.page.evaluate(async (sel) => {
    const el = document.querySelector(`${sel} .glim-play`), canvas = el.querySelector('canvas'), win = document.querySelector(sel);
    const probe = document.createElement('canvas');
    probe.width = probe.height = 8;
    const g = probe.getContext('2d', { willReadFrequently: true });
    const middle = () => { g.clearRect(0, 0, 8, 8); g.drawImage(canvas, canvas.width / 2 - 20, canvas.height / 2 - 20, 40, 40, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 192); };
    // Dieser Beobachter meldet sich nach dem der Fläche und vor der Ausgabe des Bilds: Er sieht, was die Spielerin gleich sieht
    const seen = [];
    const ro = new ResizeObserver(() => seen.push({ w: el.clientWidth, canvas: canvas.width, light: middle() }));
    ro.observe(el);
    const width = win.getBoundingClientRect().width;
    for (let i = 1; i <= 24; i++) { await new Promise(requestAnimationFrame); win.style.setProperty('width', `${width - i * 10}px`, 'important'); }
    await new Promise((r) => setTimeout(r, 300));
    ro.disconnect();
    return { seen: seen.slice(1), last: { css: el.clientWidth, canvas: canvas.width } };
  }, WIN);
  metrics.d3 = { steps: drag.seen.length, darkest: Math.min(...drag.seen.map((s) => s.light)), last: drag.last };
  t.check('D3: beim Ziehen des Fensters ist die Bildmitte in keinem Bild schwarz', drag.seen.length >= 20 && drag.seen.every((s) => s.light > 20), J(metrics.d3));
  t.check('D3: danach passt die Zeichenfläche zur neuen Größe', drag.last.css === drag.last.canvas, J(drag.last));

  const before = await p.page.evaluate((s) => { const c = document.querySelector(`${s} .glim-play canvas`); return [c.width, c.height, devicePixelRatio]; }, WIN);
  // Vor dem Wechsel anmelden: hält fest, mit welcher Auflösung jedes Bild nach dem Wechsel gezeichnet wurde
  await p.page.evaluate((s) => {
    window.__dpr = [];
    const c = document.querySelector(`${s} .glim-play canvas`);
    const step = () => { window.__dpr.push([devicePixelRatio, c.width, c.height]); if (window.__dpr.length < 400) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }, WIN);
  await sleep(200);
  const cdp = await p.ctx.newCDPSession(p.page);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 2, mobile: false });
  await sleep(500);
  const after = await p.page.evaluate(() => window.__dpr);
  const first = after.findIndex((x) => x[0] === 2);
  metrics.dpr = { before, first: after.slice(first, first + 3) };
  t.check('D3: Pixeldichte 1 → 2 verdoppelt die Auflösung spätestens im nächsten Bild', first > 0 && [first, first + 1].some((i) => after[i]?.[1] === before[0] * 2 && after[i][2] === before[1] * 2), J(metrics.dpr));
  logs.push(...p.logs);
  await p.close();
}

// ---------- Die Prüfseite ----------
const save = (name, url) => fs.writeFileSync(path.join(run.dir, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
async function page() {
  const p = await openContext(browser, { width: 1000, height: 640, tag: 'Seite: ' });
  await p.page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/k16.html${process.env.K16_APP ? `?app=${process.env.K16_APP}` : ''}`);
  await p.page.waitForFunction(() => window.ready, null, { timeout: 40000 });
  const js = (fn, arg) => p.page.evaluate(fn, arg);

  // D7 · Dunst: senkrechte Helligkeitssprünge am fernen Hang, Standplatz aus BILD-06
  const haze = {};
  for (const [name, kind, season] of [['regen', 'rain', 'summer'], ['gewitter', 'storm', 'summer'], ['schnee', 'snow', 'winter']]) {
    haze[name] = await js(async ([kind, season]) => {
      const cam = T.view([0, 46, 0], [-60, 20, 40]), image = { cam, weather: { kind, strength: 1 }, season };
      await T.fill(cam);
      const { width, data } = T.pixels(image), lum = (x, y) => { const i = 4 * (y * width + x); return 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2]; };
      let s = 0, n = 0;
      for (let y = 165; y < 285; y++) for (let x = 230; x < 450; x++) { s += Math.abs(lum(x, y) - lum(x, y + 1)); n += 1; }
      return { edges: +(s / n).toFixed(2), url: T.png() };
    }, [kind, season]);
    save(`dunst-${name}`, haze[name].url);
    delete haze[name].url;
  }
  metrics.d7 = haze;
  // Vor der Korrektur: Regen 10,2 · Gewitter 10,1 · Schnee 11,7
  t.check('D7: bei Regen, Gewitter und Schnee bleiben am fernen Hang keine Kantenlinien stehen', Object.values(haze).every((h) => h.edges < 3), J(haze));

  // D4 · unter Wasser: Spiegelsee der Musterwelt, dazu ein Becken mit Schachbrettboden für die Sichtweite
  const lake = await js(async () => {
    let b = null;
    for (let x = -94; x < 94; x++) for (let z = 10; z < 94; z++) { let n = 0, top = null; for (let y = 5; y < 40; y++) if (T.world.getBlock(x, y, z) === 'block.water') { n += 1; top = y; } if (n && (!b || n > b.n)) b = { x, z, n, top }; }
    const s = b.top + 0.9, X = b.x + 0.5, Z = b.z + 0.5, out = { spot: b };
    const mean = ({ data }) => { const m = [0, 0, 0]; for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) m[k] += data[i + k]; return m.map((v) => Math.round(v / (data.length / 4))); };
    for (const [name, dy, minute] of [['tag-ueber', 0.3, 720], ['tag-unter', -0.3, 720], ['nacht-ueber', 0.3, 30], ['nacht-unter', -0.3, 30]]) {
      const cam = T.view([X, s + dy, Z], [X + 6, s + dy + (dy < 0 ? 0 : -3), Z + 2]);
      await T.fill(cam);
      const px = T.pixels({ cam, minute, weather: { kind: 'rain', strength: 1 }, actors: [{ id: 'q', slot: 1, pos: [X + 3, s - 2.4, Z + 0.4], yaw: 1, pitch: 0 }] }), st = T.stage.stats();
      out[name] = { mean: mean(px), underwater: st.underwater, particles: st.particles, url: T.png() };
    }
    // Zuerst unter Wasser gezeichnet: Der Himmel stellt den Tiefentest dann nicht
    T.create({ view: 2 });
    const cam = T.view([X, s - 0.3, Z], [X + 6, s - 0.3, Z + 2]);
    const image = { cam, minute: 720 };
    await T.fill(cam);
    const a = T.pixels(image).data.slice();
    T.draw({ cam: T.view([X, s + 3, Z], [X + 6, s, Z + 2]) });
    const c = T.pixels(image).data;
    let d = 0;
    for (let i = 0; i < a.length; i += 1) d = Math.max(d, Math.abs(a[i] - c[i]));
    out.first = d;
    T.create();
    out.pool = { 3: await T.pool(3), 14: await T.pool(14), nacht: await T.pool(3, 30), ueber: await T.pool(3, 720, true) };
    return out;
  });
  for (const [name, v] of Object.entries(lake)) if (v.url) { save(`wasser-${name}`, v.url); delete v.url; }
  metrics.d4 = lake;
  t.check('D4: über der Oberfläche gilt das gewöhnliche Bild, darunter das Bild im Wasser', !lake['tag-ueber'].underwater && lake['tag-unter'].underwater && !lake['nacht-ueber'].underwater && lake['nacht-unter'].underwater);
  t.check('D4: unter Wasser ist das Bild blau, bei Tag und Nacht', [lake['tag-unter'], lake['nacht-unter']].every(({ mean: m }) => m[2] > m[0] * 1.15), J([lake['tag-unter'].mean, lake['nacht-unter'].mean]));
  t.check('D4: unter Wasser fällt kein Regen', lake['tag-unter'].particles === 0 && lake['tag-ueber'].particles > 0);
  t.check('D4: der Boden ist in 3 Blöcken zu sehen, in 14 nicht mehr', lake.pool[3].contrast > 15 && lake.pool[14].contrast < 4, J(lake.pool));
  t.check('D4: das erste Bild überhaupt unter Wasser gleicht jedem späteren', lake.first <= 1, `größter Unterschied ${lake.first}`);

  // D10 · Figuren
  const kinds = {};
  for (const [name, minute, dim] of [['aussehen', 720, 1], ['aussehen', 30, 0.6], ['gesten', 720, 1], ['gehalten', 1200, 0.5]]) {
    const r = await js(([name, minute, dim]) => T.compare(T.lists[name]([0, 20, 0]), { eye: [6, 23.5, 6.5], at: [6, 21, -1.5], minute, dim, lights: [{ pos: [3, 21.2, 1], radius: 7, strength: 0.9 }] }), [name, minute, dim]);
    save(`figuren-${name}-${minute}`, r.url);
    delete r.url; delete r.old;
    kinds[`${name}-${minute}`] = r;
    t.check(`D10: ${name} (Uhr ${Math.floor(minute / 60)}): ein Aufruf statt ${r.before}, dasselbe Bild`, r.draws === 1 && r.before > 100 && r.seen > 20000 && r.differing <= 5, J(r));
  }
  const town = await js(async () => {
    const at = T.w.village.marketAt(), list = T.lists.dorf([at[0] + 0.5, at[1], at[2] + 0.5]);
    const cam = T.view([at[0] + 0.5, at[1] + 5, at[2] + 9], [at[0] + 0.5, at[1] + 1, at[2]]), image = { cam, minute: 660 };
    await T.fill(cam);
    T.draw(image);
    const empty = T.calls(image), full = T.calls({ ...image, actors: list });
    T.pixels({ ...image, actors: list });
    const url = T.png();
    // Blick weg vom Markt: Keine Figur im Bild, also kein Aufruf. Wer währenddessen läuft, behält seinen Takt
    const away = { ...image, cam: { ...cam, yaw: cam.yaw + Math.PI, pitch: 0 } };
    await T.fill(away.cam);
    T.draw(away);
    const none = T.calls(away), hidden = T.calls({ ...away, actors: list });
    return { figures: list.length, draws: full.draws - empty.draws, all: full.draws, away: hidden.draws - none.draws, url };
  });
  save('dorfplatz', town.url);
  delete town.url;
  metrics.d10 = { ...kinds, town };
  t.check('D10: der Dorfplatz braucht für seine Figuren weniger als 20 Zeichenaufrufe', town.figures >= 12 && town.draws > 0 && town.draws < 20, J(town));
  t.check('D10: Figuren hinter der Kamera kosten keinen Aufruf', town.away === 0, J(town));
  const stride = await js(async () => {
    // Zwei Läufe derselben Figur: einmal immer im Bild, einmal zwischendurch hinter der Kamera. Danach müssen die Bilder gleich sein
    const at = T.w.village.marketAt(), cam = T.view([at[0] + 0.5, at[1] + 2.5, at[2] + 6], [at[0] + 0.5, at[1] + 1, at[2]]), away = { ...cam, yaw: cam.yaw + Math.PI };
    const walk = (turn) => { T.create({ view: 1 }); return T.fill(cam).then(() => {
      let px;
      for (let i = 0; i <= 40; i++) { const image = { cam: turn && i > 5 && i < 40 ? away : cam, time: 100 + i / 30, actors: [{ id: 'w', slot: 1, pos: [at[0] - 1 + i * 0.05, at[1], at[2] + 0.5], yaw: -Math.PI / 2, pitch: 0 }] }; if (i === 40) px = T.pixels(image).data.slice(); else T.draw(image); }
      return px;
    }); };
    const a = await walk(false), b = await walk(true);
    let d = 0;
    for (let i = 0; i < a.length; i += 1) d = Math.max(d, Math.abs(a[i] - b[i]));
    T.create();
    return d;
  });
  t.check('D10: wer außerhalb des Bilds läuft, kommt im richtigen Schritt zurück', stride <= 1, `größter Unterschied ${stride}`);

  // D8 · Sichtweite der Fläche
  const range = await js(async () => {
    const cam = T.view([0, 46, 0], [-60, 20, 40]), out = {};
    for (const n of [6, 4, 5, 6]) { T.stage.setView(n); const s = await T.fill(cam); T.pixels({ cam }); (out[n] ||= []).push(s.shown); out[`url${n}`] = T.png(); }
    return out;
  });
  for (const n of [4, 6]) save(`sichtweite-${n}`, range[`url${n}`]);
  metrics.d8 = { shown: { 4: range[4], 5: range[5], 6: range[6] } };
  t.check('D8: Sichtweite 4 hält deutlich weniger Teilstücke als 6, 5 liegt dazwischen, und zurück sind es wieder alle', range[4][0] < range[6][0] * 0.65 && range[5][0] > range[4][0] && range[5][0] < range[6][0] && range[6][0] === range[6][1], J(metrics.d8));

  // D12 · Worker
  const mute = await js(() => T.workerProbe('stumm'));
  const slow = await js(() => T.workerProbe('langsam', { side: 3 }));
  metrics.d12 = { mute, slow };
  t.check('D12: verstummt der Worker, übernimmt nach 5 s der Hauptfaden, und alle Teilstücke erscheinen', mute.all && mute.modes.at(-1).mode === 'main' && mute.modes.at(-1).ms > 5000 && mute.modes.at(-1).ms < 8000 && mute.why === 'Worker antwortet nicht', J(mute));
  t.check('D12: ein langsamer Worker (1 s je Auftrag) behält die Arbeit', slow.all && slow.modes.length === 1 && slow.modes[0].mode === 'worker', J(slow));
  logs.push(...p.logs);
  await p.close();
}

for (const [name, part] of [['Größe', sizes], ['Seite', page]]) {
  if (process.argv[2] && !name.toLowerCase().startsWith(process.argv[2].toLowerCase())) continue;
  try { await part(); } catch (err) { t.check(`${name}: Durchlauf ohne Abbruch`, false, err.stack); }
}
const bad = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${J(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${t.lines.join('\n')}\n`);
console.log(run.dir);
await closeAll(browser);
process.exit(bad ? 1 : 0);
