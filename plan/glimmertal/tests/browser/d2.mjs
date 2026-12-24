// d2.mjs — Glimmertal D2: Musik, Klänge und Stimmen entstehen im Worker, ohne das Bild anzuhalten. Zwei frische Profile mit echter
// Verbindung in der Musterwelt, stumm.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8118 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d2.mjs
//
// Gemessen: erste Eingabe und der Weg vom Hof in den Stollen (BILD-02). Neben den Bildlücken über 40 ms sagt der Profiler, wie lange der
// Hauptfaden am Stück in audio/ oder core/forge.js rechnete. Das Öffnen des Tongeräts (new AudioContext) zählt er getrennt. Mit D2_NUR_MESSEN=1 läuft nur dieser Teil, auch auf einem Stand vor D2.
// Geprüft: Das Gastgerät bekommt keinen Worker und klingt trotzdem · Rundgang durch alle Orte und Jahreszeiten mit echtem Worker und
// echten Puffern: Speicher, ausgelassene Töne · schneller Szenenwechsel · Stimme aus dem Worker.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, closeAll, devApp, launch, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, dbg, until } from './1i-licht-mess.mjs';

const ONLY = process.env.D2_NUR_MESSEN === '1';
await assertServer();
const Q = await import('./7q-hilfen.mjs');
const run = runDir(ONLY ? 'd2-vorher' : 'd2', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally();
const J = JSON.stringify;
const load = () => os.loadavg().map((x) => Number(x.toFixed(1)));
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString(), rechner: os.cpus()[0].model, last: { anfang: load() } };

/** Nur für das Gastgerät: Der Ton-Worker startet nicht. Dazu misst ein Messknoten den Pegel vor der Stummschaltung aus lib.mjs. */
const NO_WORKER = () => {
  const W = window.Worker;
  window.Worker = class extends W { constructor(url, opt) { if (String(url).includes('tone-worker')) throw new Error('kein Ton-Worker (Prüfung)'); super(url, opt); } };
};
const METER = () => {
  const connect = AudioNode.prototype.connect, meters = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...rest) {
    const c = this.context;
    if (c instanceof AudioContext && dest === c.destination) {
      let m = meters.get(c);
      if (!m) { m = c.createAnalyser(); m.fftSize = 32768; meters.set(c, m); (window.__meters ??= []).push(m); }
      connect.call(this, m);
    }
    return connect.call(this, dest, ...rest);
  };
  window.__pegel = () => Math.max(...(window.__meters ?? []).map((m) => {
    const a = new Float32Array(m.fftSize);
    m.getFloatTimeDomainData(a);
    return Math.round(200 * Math.log10(Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length) || 1e-10)) / 10;
  }), -200);
};

/** Zeichnet Bildlücken und das Profil des Hauptfadens auf, während fn läuft. → { lücken, ton: { blöcke, größter, summe } } in ms */
async function measure(p, fn) {
  const cdp = await p.ctx.newCDPSession(p.page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 1000 });
  await p.page.evaluate(() => {
    const G = window.__gap = { on: true, list: [], frames: 0 };
    let last = performance.now();
    const f = () => { const n = performance.now(); G.frames += 1; if (n - last > 40) G.list.push(Math.round(n - last)); last = n; if (G.on) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
  await cdp.send('Profiler.start');
  await fn();
  const { profile } = await cdp.send('Profiler.stop');
  const gaps = await p.page.evaluate(() => { window.__gap.on = false; return { list: window.__gap.list, frames: window.__gap.frames }; });
  await cdp.detach();
  const nodes = new Map(profile.nodes.map((n) => [n.id, n])), sound = new Map();
  // Das Anlegen des AudioContext öffnet das Tongerät und ist keine Tonberechnung: eigene Zahl
  const opening = new Set();
  const mark = (n, inside) => { if (n.callFrame.functionName === 'openContext') { const all = (x) => { opening.add(x.id); for (const c of x.children ?? []) all(nodes.get(c)); }; all(n); return; } const mine = inside || /\/glimmer\/(audio|vendor)\/|\/core\/forge\.js/.test(n.callFrame.url); sound.set(n.id, mine); for (const c of n.children ?? []) mark(nodes.get(c), mine); };
  mark(profile.nodes[0], false);
  const blocks = [];
  let cur = 0, device = 0;
  profile.samples.forEach((id, i) => {
    const d = (profile.timeDeltas[i + 1] ?? 0) / 1000;
    if (opening.has(id)) device += d;
    if (sound.get(id)) cur += d; else if (cur) { blocks.push(cur); cur = 0; }
  });
  if (cur) blocks.push(cur);
  const round = (x) => Math.round(x * 10) / 10;
  return { bilder: gaps.frames, luecken: gaps.list, kontext: round(device), ton: { bloecke: blocks.filter((b) => b > 4).sort((a, b) => b - a).slice(0, 8).map(round), groesster: round(Math.max(0, ...blocks)), summe: round(blocks.reduce((a, b) => a + b, 0)) } };
}

const browser = await launch();
const pages = {};
try {
  const A = pages.a = await openContext(browser, { tag: 'A: ', init: METER });
  const B = pages.b = await openContext(browser, { width: 480, height: 320, tag: 'B: ', init: `(${METER})();${ONLY ? '' : `(${NO_WORKER})();`}` });
  const save = JSON.parse(fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world'), 'utf8'));
  Object.values(save.world.actors).sort((x, y) => x.slot - y.slot)[0].pos = [12.5, 20, -0.5];
  await Promise.all([devApp(A.page), devApp(B.page)]);
  await Q.importWorld(A, 'muster.glimmertal.world', J(save));
  await A.page.waitForSelector(`${WIN} .glim-world[data-world="${save.world.worldId}"]`, { timeout: 15000 });
  await Q.openSaved(A, save.world.worldId);
  await Q.pair(A, B);
  await until(A, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 40; }, null, 25000);
  await sleep(2000);

  // ---------- 1 · Bildlücken ----------
  const awake = await dbg(A, (d) => d.audio().awake);
  metrics.last.vorher = load();
  metrics.ruhe = await measure(A, () => sleep(3000));
  metrics.eingabe = await measure(A, async () => { await A.page.keyboard.press('Digit2'); await sleep(5000); });
  metrics.eingabe.erste = !awake;
  metrics.stollen = await measure(A, async () => {
    for (const to of [[17.5, 20, 1.5], [25.5, 13, 11.5], [8.5, 13, 11.5]]) await Q.go(A, to, { near: 1 });
    await sleep(3000);
  });
  metrics.last.messung = load();
  metrics.ton = await dbg(A, (d) => d.audio());
  t.note(`Last ${metrics.last.messung.join(' ')} · Ruhe ${J(metrics.ruhe)}`);
  t.note(`erste Eingabe ${J(metrics.eingabe)}`);
  t.note(`Weg in den Stollen ${J(metrics.stollen)}`);
  t.check('der Weg führt vom Stück des Hofs in das der Höhle', metrics.ton.music.scene?.place === 'hoehle', J(metrics.ton.music.scene));
  if (!ONLY) {
    // Lücken anderer Herkunft (Netze, Fremdlast) stehen im Bericht. Hier zählt, was der Ton selbst am Hauptfaden rechnet
    t.check('erste Eingabe: kein Stück Tonberechnung über 50 ms im Hauptfaden', metrics.eingabe.ton.groesster < 50, `größtes ${metrics.eingabe.ton.groesster} ms, zusammen ${metrics.eingabe.ton.summe} ms, dazu ${metrics.eingabe.kontext} ms für das Tongerät`);
    t.check('Weg in den Stollen: ebenso', metrics.stollen.ton.groesster < 50, `größtes ${metrics.stollen.ton.groesster} ms, zusammen ${metrics.stollen.ton.summe} ms`);
    const { tones, music, sounds } = metrics.ton;
    t.check('der Worker rechnet, der Hauptfaden keinen Musikton', tones.mode === 'worker' && tones.slices === 0 && tones.errors === 0, J(tones));
    t.check('kein Musikton kam zu spät, das Stück läuft', music.late === 0 && !music.waiting && music.scheduled > 10, `${music.scheduled} geplant, ${music.late} zu spät, ${(music.bytes / 1048576).toFixed(1)} MB`);
    t.check('alle Klänge liegen bereit', sounds.ready === Object.keys(sounds.played).length, `${sounds.ready} fertig, davon ${sounds.direct} vorab im Hauptfaden`);
    metrics.pegel = await A.page.evaluate(() => window.__pegel());
    t.check('es klingt (Pegel vor der Stummschaltung)', metrics.pegel > -60, `${metrics.pegel} dBFS`);

    // ---------- 2 · Gastgerät ohne Worker ----------
    await B.page.keyboard.press('Digit3');
    const alone = await until(B, (d) => { const a = d.audio(); return a.awake && !a.music.waiting && a.music.scheduled > 8 && a.sounds.ready === Object.keys(a.sounds.played).length ? a : null; }, null, 40000);
    metrics.ohneWorker = { ...(alone ?? await dbg(B, (d) => d.audio())), pegel: await B.page.evaluate(() => window.__pegel()) };
    t.check('ohne Worker rechnet der Hauptfaden in Scheiben, Musik und Klänge sind da', !!alone && alone.tones.mode === 'main' && alone.tones.slices > 0 && metrics.ohneWorker.pegel > -60,
      `${J(metrics.ohneWorker.tones)}, ${metrics.ohneWorker.pegel} dBFS`);

    // ---------- 3 · Rundgang, schneller Wechsel und Stimme mit echtem Worker ----------
    const C = pages.c = await openContext(browser, { tag: 'C: ' });
    await C.page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/2t.html`);
    await C.page.waitForFunction(() => window.ready === true);
    await C.page.mouse.click(5, 5);
    metrics.rundgang = await C.page.evaluate(async () => {
      const R = '/assets/js/os/store/apps/glimmer/';
      const { createTones } = await import(`${R}audio/tones.js`), { createVoice } = await import(`${R}audio/voice.js`), { VOICES } = await import(`${R}content/voices.js`);
      const ctx = new AudioContext();
      await ctx.resume();
      const tones = createTones(), m = T.M.createMusic({ context: ctx, tones }), v = createVoice({ context: ctx, tones });
      const nap = (ms) => new Promise((r) => setTimeout(r, ms)), out = { begin: [], peak: 0, scenes: 0, gap: 0 };
      let last = performance.now(), on = true;
      const f = () => { const n = performance.now(); out.gap = Math.max(out.gap, n - last); last = n; if (on) requestAnimationFrame(f); };
      requestAnimationFrame(f);
      const set = (place, season) => m.setScene({ place, season, weather: 'sun', night: false });
      const begun = async () => { const t0 = performance.now(); while (m.stats().waiting) await nap(5); return Math.round(performance.now() - t0); };
      const sync = async () => { while (tones.stats().waiting) { await nap(20); out.peak = Math.max(out.peak, m.stats().bytes); } };
      set('hof', 'spring');
      m.resume();
      v.resume();
      for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const place of T.M.SCENES) {
        set(place, season);
        out.begin.push(await begun());
        m.pump(30);
        await sync();
        out.scenes += 1;
      }
      out.music = m.stats();
      const rush = m.stats().late;
      for (const place of ['hoehle', 'altwald', 'abspann', 'himmelsinseln', 'lindhain']) { set(place, 'winter'); await nap(30); }
      out.rush = { ms: await begun(), place: m.stats().scene.place, lead: m.stats().piece.lead, late: m.stats().late - rush };
      await sync();
      const t0 = performance.now();
      v.say('Guten Morgen, ihr zwei. Habt ihr gut geschlafen?', VOICES.hedda);
      while (tones.stats().waiting) await nap(2);
      out.voice = { ms: Math.round(performance.now() - t0), speaking: v.stats().speaking, cached: v.stats().cached };
      out.tones = tones.stats();
      on = false;
      v.dispose(); m.dispose(); tones.dispose(); await ctx.close();
      return out;
    });
    const g = metrics.rundgang;
    t.check('Rundgang durch alle Orte und Jahreszeiten: Musikpuffer unter 32 MB', g.scenes === 40 && g.peak > 0 && g.peak <= 32 * 1048576, `Spitze ${(g.peak / 1048576).toFixed(1)} MB, ${g.tones.done} Töne gerechnet`);
    t.check('dabei kommt kein Ton zu spät, alle aus dem Worker', g.music.late === 0 && g.tones.mode === 'worker' && g.tones.slices === 0, `${g.music.scheduled} geplant, ${g.music.late} zu spät`);
    t.note(`Beginn eines neuen Stücks nach ${Math.min(...g.begin)} bis ${Math.max(...g.begin)} ms · größte Bildlücke ${Math.round(g.gap)} ms`);
    t.check('jedes Stück beginnt vor der Frist von vier Sekunden', Math.max(...g.begin) < 4000);
    t.check('fünf schnelle Wechsel: Es gilt der letzte', g.rush.place === 'lindhain' && g.rush.lead === 'lute' && g.rush.late === 0, J(g.rush));
    t.check('eine Stimme kommt aus dem Worker', g.voice.speaking && g.voice.cached === 1, `nach ${g.voice.ms} ms`);
  }
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack);
  for (const [k, p] of Object.entries(pages)) await p.shot(path.join(run.dir, `abbruch-${k}.png`)).catch(() => {});
}
const logs = Object.values(pages).flatMap((p) => p.logs);
await closeAll(browser);
metrics.last.ende = load();
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE}`, ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${run.dir}`);
process.exit(failed ? 1 : 0);
