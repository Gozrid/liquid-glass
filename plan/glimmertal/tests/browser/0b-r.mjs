// 0B-R · Darstellung — Prüftor im Browser:  node plan/glimmertal/tests/browser/0b-r.mjs
// Testseite browser/pages/0b-r.html lädt renderer.js, camera.js, mesh.js und startet mesh-worker.js wie die App.
//  1  Randszene: drei Planken über die Grenze, zwei Figuren, Ziel- und Setzrahmen; Pixelprobe im requestAnimationFrame; Foto.
//  2  Reihenfolge: zwei schnelle Änderungen, die ältere Antwort kommt zuletzt – die jüngste Fassung bleibt sichtbar.
//  3  Zusammenfassen: zehn Aufträge für dasselbe Teilstück – höchstens zwei beim Worker, einer wartet, der neueste gilt.
//  4  Kontextverlust: Netze bleiben, nach der Wiederherstellung ist das Bild wieder da.
//  5  Hauptfaden: Worker lässt sich nicht starten – dieselben Flächen ohne Worker.
//  6  dispose(): zweimal anlegen und freigeben (je zweimal aufgerufen) – Worker beendet, Aufträge verworfen, GPU-Objekte 0.
//  7  Messung: einige Hundert gefüllte Teilstücke, Bildzeit und offene Aufträge über stats(); mit Worker und im Hauptfaden.
// Ergebnis, Protokoll, Messwerte und Bildschirmfotos landen in berichte/0b-r/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

await assertServer();
const run = runDir('0b-r');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };
const browser = await launch();
const A = await openContext(browser, { width: 820, height: 520 });
const { page } = A;

const ev = (fn, arg) => page.evaluate(fn, arg);
const canvasShot = async (name) => {
  await ev(() => T.frame());
  await page.locator('canvas').screenshot({ path: path.join(run.dir, name) });
};

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/0b-r.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  metrics.userAgent = await ev(() => navigator.userAgent);
  metrics.gl = await ev(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER), maxLayers: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) };
  });
  t.note(`Grafik: ${metrics.gl.renderer}`);
  t.check('vor dem ersten Renderer: keine GPU-Objekte', Object.values(await ev(() => T.glLive())).every((n) => n === 0));

  // ---------- 1 · Randszene ----------
  const s1 = await ev(async () => {
    T.create();
    for (const input of T.edgeInputs()) T.r.submitChunk(input);
    const idle = await T.waitIdle();
    return { idle, mode: T.r.mode(), m0: T.r.meshOf([0, 0, 0]), m1: T.r.meshOf([1, 0, 0]), stats: T.r.stats() };
  });
  t.check('Randszene: Worker rechnet (mode worker)', s1.mode === 'worker', s1.mode);
  t.check('Randszene: alle Aufträge erledigt', s1.idle && s1.stats.pendingJobs === 0);
  t.check('Randszene: Teilstück 0 hat 5 Flächen, Teilstück 1 hat 9 (zusammen 14)',
    s1.m0?.faces.total === 5 && s1.m1?.faces.total === 9, `${s1.m0?.faces.total} + ${s1.m1?.faces.total}`);
  const f1 = await ev(() => T.frame());
  metrics.edgeFrame = f1;
  const share = f1.geometry / f1.total;
  t.check('Pixelprobe: Geometrie statt nur Himmel', share > 0.03, `${(share * 100).toFixed(1)} % der Pixel`);
  t.check('Pixelprobe: Planken sichtbar (Holzfarbe)', f1.wood > 400, `${f1.wood} px`);
  t.check('Pixelprobe: Figur auf Platz 1 (Korallenrot)', f1.coral > 80, `${f1.coral} px`);
  t.check('Pixelprobe: Figur auf Platz 2 (Türkis)', f1.teal > 80, `${f1.teal} px`);
  t.check('Pixelprobe: Zielrahmen (weiß) und Setzrahmen (gelb)', f1.white > 20 && f1.yellow > 20, `${f1.white} / ${f1.yellow} px`);
  t.check('Zeichnen: Dreiecke gezählt, Bildzeit gemessen', f1.stats.triangles > 28 && f1.stats.frameMs > 0, `${f1.stats.triangles} Dreiecke, ${f1.stats.frameMs.toFixed(2)} ms`);
  await canvasShot('1-randszene.png');

  // ---------- 2 · Reihenfolge der Antworten ----------
  const s2 = await ev(async () => {
    T.r.dispose();
    T.create({ worker: 'hold' });
    const w = T.lastWorker();
    const until = async (cond) => { const t0 = performance.now(); while (!cond()) { if (performance.now() - t0 > 5000) return false; await T.sleep(5); } return true; };
    // Ausgangsstand: Stein
    for (const input of T.edgeInputs('block.stone')) T.r.submitChunk(input);
    await until(() => w.held.length === 2);
    while (w.release());
    const stone = await T.frame();
    // zwei schnelle Änderungen: erst Planke, gleich danach Gras
    const plank = T.edgeInputs('block.plank');
    for (const input of plank) T.r.submitChunk(input);
    const grass = T.edgeInputs('block.grass');
    for (const input of grass) T.r.submitChunk(input);
    const inFlight = T.r.stats().inFlight;
    const allHeld = await until(() => w.held.length === 4);
    const before = T.r.stats().discarded;
    // die jüngere Fassung wird zuerst fertig, die ältere zuletzt
    for (const input of grass) w.release(input.jobId);
    const mid = { m0: T.r.meshOf([0, 0, 0]), m1: T.r.meshOf([1, 0, 0]) };
    for (const input of plank) w.release(input.jobId);
    const after = T.r.stats();
    const final = await T.frame();
    return {
      inFlight, allHeld, plankJobs: plank.map((i) => i.jobId), grassJobs: grass.map((i) => i.jobId), mid,
      m0: T.r.meshOf([0, 0, 0]), m1: T.r.meshOf([1, 0, 0]), discarded: after.discarded - before, pending: after.pendingJobs, stone, final,
    };
  });
  metrics.order = { stone: s2.stone, final: s2.final, discarded: s2.discarded };
  t.check('Reihenfolge: beide Änderungen liegen gleichzeitig beim Worker', s2.inFlight === 4 && s2.allHeld, `${s2.inFlight} Aufträge`);
  t.check('Reihenfolge: nach der jüngeren Antwort gilt die jüngste Fassung', s2.mid.m0?.jobId === s2.grassJobs[0] && s2.mid.m1?.jobId === s2.grassJobs[1]);
  t.check('Reihenfolge: die verspätete ältere Antwort wird verworfen', s2.m0?.jobId === s2.grassJobs[0] && s2.m1?.jobId === s2.grassJobs[1] && s2.discarded === 2,
    `sichtbar ${s2.m0?.jobId}/${s2.m1?.jobId}, verworfen ${s2.discarded}`);
  // Grasseiten sind erdbraun und zählen in der groben Farbprobe wie Holz – entscheidend sind Grün und das verschwundene Grau
  t.check('Reihenfolge: Bild zeigt Gras statt Stein',
    s2.final.green > 1000 && s2.stone.green < 50 && s2.final.grey < s2.stone.grey * 0.25,
    `grün ${s2.final.green} (vorher ${s2.stone.green}), grau ${s2.final.grey} (Stein ${s2.stone.grey})`);
  t.check('Reihenfolge: keine offenen Aufträge', s2.pending === 0);
  await canvasShot('2-reihenfolge-gras.png');

  // ---------- 3 · Zusammenfassen ----------
  const s3 = await ev(async () => {
    T.r.dispose();
    T.create({ worker: 'hold' });
    const w = T.lastWorker();
    // Fassung k: eine Reihe aus k + 1 Planken bei y = 0, z = 3
    const inputs = Array.from({ length: 10 }, (_, k) => T.meshInput((x, y, z) => (y === 0 && z === 3 && x >= 2 && x <= 2 + k ? 3 : 0), [0, 0, 0], 1000 + k));
    for (const input of inputs) T.r.submitChunk(input);
    const s = T.r.stats();
    const posted = w.posted.length;
    const until = async (cond) => { const t0 = performance.now(); while (!cond()) { if (performance.now() - t0 > 5000) return false; await T.sleep(5); } return true; };
    await until(() => w.held.length === 2);
    while (w.release());
    await until(() => w.held.length === 1);
    while (w.release());
    const end = T.r.stats();
    return { s, posted, sent: w.posted.map((p) => p.jobId), mesh: T.r.meshOf([0, 0, 0]), end };
  });
  t.check('Zusammenfassen: zehn Aufträge → zwei beim Worker, einer wartet', s3.s.inFlight === 2 && s3.s.queued === 1 && s3.s.pendingJobs === 3,
    `beim Worker ${s3.s.inFlight}, wartend ${s3.s.queued}`);
  t.check('Zusammenfassen: nur der erste, zweite und neueste Auftrag werden gerechnet', JSON.stringify(s3.sent) === JSON.stringify([1000, 1001, 1009]), s3.sent.join(', '));
  t.check('Zusammenfassen: sichtbar ist der neueste (10 Planken, 42 Flächen)', s3.mesh?.jobId === 1009 && s3.mesh?.faces.total === 42 && s3.end.pendingJobs === 0,
    `Auftrag ${s3.mesh?.jobId}, ${s3.mesh?.faces.total} Flächen`);

  // ---------- 4 · Kontextverlust ----------
  const s4 = await ev(async () => {
    T.r.dispose();
    T.create();
    for (const input of T.edgeInputs()) T.r.submitChunk(input);
    await T.waitIdle();
    const before = await T.frame();
    const loss = await T.loseContext();
    if (loss.error) return { before, loss, after: before, live: T.glLive() };
    const after = await T.frame();
    return { before, loss, after, live: T.glLive() };
  });
  t.check('Kontextverlust: Verlust und Wiederherstellung ausgelöst', !s4.loss.error, s4.loss.error || '');
  t.check('Kontextverlust: Zeichnen während des Verlusts wirft nicht', !s4.loss.threw, s4.loss.threw || '');
  t.check('Kontextverlust: Netze bleiben im Speicher', s4.loss.during?.chunks === 2 && s4.loss.during?.cpuBytes > 0 && s4.loss.during?.contextLosses === 1);
  t.check('Kontextverlust: nach Wiederherstellung neu hochgeladen und sichtbar',
    s4.loss.after?.gpu.vaos === 2 && s4.after.wood > 400 && Math.abs(s4.after.geometry - s4.before.geometry) < s4.before.geometry * 0.05,
    `VAOs ${s4.loss.after?.gpu.vaos}, Geometrie ${s4.before.geometry} → ${s4.after.geometry} px`);

  // ---------- 5 · Hauptfaden ohne Worker ----------
  const s5 = await ev(async () => {
    T.r.dispose();
    T.create({ worker: 'broken' });
    for (const input of T.edgeInputs()) T.r.submitChunk(input);
    const idle = await T.waitIdle();
    return { idle, mode: T.r.mode(), m0: T.r.meshOf([0, 0, 0]), m1: T.r.meshOf([1, 0, 0]), frame: await T.frame() };
  });
  t.check('Hauptfaden: Worker startet nicht → mode main, gleiche Flächen, Bild da',
    s5.mode === 'main' && s5.idle && s5.m0?.faces.total === 5 && s5.m1?.faces.total === 9 && s5.frame.wood > 400, `${s5.mode}, ${s5.frame.wood} px Holz`);

  // ---------- 6 · dispose ----------
  await ev(() => T.r.dispose());
  for (const round of [1, 2]) {
    const s6 = await ev(async (round) => {
      const zero = T.glLive();
      T.create({ worker: round === 1 ? 'real' : 'hold' });
      const w = T.lastWorker();
      for (const input of T.edgeInputs()) T.r.submitChunk(input);
      if (w.kind === 'hold') { const t0 = performance.now(); while (w.held.length < 2 && performance.now() - t0 < 5000) await T.sleep(5); while (w.release()); }
      await T.waitIdle();
      const shown = await T.frame();
      const live = T.glLive();
      // neue Arbeit einreichen und sofort freigeben, während sie noch offen ist
      for (const input of T.edgeInputs('block.stone')) T.r.submitChunk(input);
      const openBefore = T.r.stats().pendingJobs;
      T.r.dispose();
      T.r.dispose();
      const after = T.r.stats();
      let threw = null;
      try { T.r.draw(T.edgeScene()); T.r.submitChunk(T.edgeInputs()[0]); T.r.dropChunk([0, 0, 0]); T.r.resize(10, 10, 1); } catch (err) { threw = String(err); }
      if (w.kind === 'hold') while (w.release());      // zurückgehaltene Antworten nach dem Freigeben: wirkungslos
      await T.sleep(300);
      return { round, zero, shown: shown.geometry, live, openBefore, after, later: T.r.stats(), terminated: w.terminated, liveAfter: T.glLive(), threw };
    }, round);
    const g = s6.after.gpu;
    t.check(`dispose ${round}: Renderer war in Betrieb (Bild, GPU-Objekte, offene Arbeit)`, s6.shown > 1000 && s6.live.buffers > 0 && s6.openBefore > 0,
      `${s6.live.buffers} Puffer, ${s6.live.vaos} VAOs, ${s6.openBefore} offen`);
    t.check(`dispose ${round}: Worker beendet, offene Aufträge verworfen`, s6.terminated && s6.after.pendingJobs === 0 && s6.after.mode === 'off');
    t.check(`dispose ${round}: alle GPU-Ressourcen freigegeben (eigene Zählung)`, s6.after.disposed && g.buffers === 0 && g.vaos === 0 && g.textures === 0 && g.programs === 0 && g.boxes === 0 && s6.after.chunks === 0,
      JSON.stringify(g));
    t.check(`dispose ${round}: alle GPU-Objekte im Kontext gelöscht (Zählung der Testseite)`, Object.values(s6.liveAfter).every((n) => n === 0), JSON.stringify(s6.liveAfter));
    t.check(`dispose ${round}: doppelter Aufruf und Aufrufe danach sind harmlos, nichts arbeitet weiter`,
      !s6.threw && JSON.stringify(s6.later) === JSON.stringify(s6.after), s6.threw || '');
  }

  // ---------- 7 · Messung ----------
  const stressW = await ev(async () => { T.create(); const m = await T.stress({ nx: 12, ny: 3, nz: 12 }); return m; });
  await page.locator('canvas').screenshot({ path: path.join(run.dir, '3-messung-gelaende.png') });
  await ev(() => T.r.dispose());
  const stressM = await ev(async () => { T.create({ worker: 'broken' }); const m = await T.stress({ nx: 12, ny: 3, nz: 12 }); T.r.dispose(); return m; });
  metrics.stress = { worker: stressW, main: stressM };
  const fmt = (m) => `${m.chunksSubmitted} Teilstücke, ${m.stats.chunks} mit Netz, alle gerechnet nach ${Math.round(m.meshAllMs)} ms, offen max ${m.pendingMax}`
    + ` · beim Laden Bildabstand ⌀ ${m.loading.dtAvg.toFixed(1)} ms / max ${m.loading.dtMax.toFixed(1)} ms`
    + ` · danach Bildabstand ⌀ ${m.settled.dtAvg.toFixed(1)} ms (p95 ${m.settled.dtP95.toFixed(1)}), draw() ⌀ ${m.settled.drawAvg.toFixed(2)} ms (p95 ${m.settled.drawP95.toFixed(2)}),`
    + ` ${Math.round(m.settled.trianglesAvg)} Dreiecke, GPU ${(m.stats.gpuBytes / 1048576).toFixed(1)} MiB, CPU-Kopie ${(m.stats.cpuBytes / 1048576).toFixed(1)} MiB`;
  t.note(`Messung Worker: ${fmt(stressW)}`);
  t.note(`Messung Hauptfaden: ${fmt(stressM)}`);
  t.check('Messung: alle Teilstücke gerechnet, nichts bleibt offen', stressW.meshAllMs !== null && stressW.stats.pendingJobs === 0 && stressW.stats.meshed === stressW.chunksSubmitted);
  t.check('Messung: stats() zeigt die offenen Aufträge beim Laden, am Ende liegt nichts mehr beim Worker',
    stressW.pendingFirstFrame > 0 && stressW.stats.inFlight === 0 && stressW.stats.queued === 0, `erstes Bild ${stressW.pendingFirstFrame} offen`);
  t.check('Messung: Zeichnen nach dem Laden unter 4 ms CPU je Bild', stressW.settled.drawAvg < 4, `${stressW.settled.drawAvg.toFixed(2)} ms`);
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
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, `node plan/glimmertal/tests/browser/0b-r.mjs`, ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
