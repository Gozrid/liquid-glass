// k17.mjs — Tor zu den Korrekturen W12, N7, D6, D5 und W11: niedrige Bildrate · Vorausrechnen des Gastgeräts · weiche Bewohner · Figur vor der
// Kamera und enge Räume · Gefallene. Zwei Profile, echte Verbindung. W10 prüft unit/k17.test.mjs. Aufruf vom Wurzelverzeichnis der Arbeitskopie:
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/k17.mjs [teil…]
//
// Teile: bildrate verzug leitung treppe bett szene bewohner kamera gefallen (ohne Angabe alle). Laufzeit und Verlust im Netz bildet line() nach: Sie hält
// in der Seite jede Meldung vor dem Senden auf und verliert auf 'fast' einen Teil. Zwei echte Anschlüsse gehören in die Geräteprobe 0T.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { dbg, sameLive, ses, stateIs, until } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { open, playedWorld, sceneWorld } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';

await assertServer();
const only = process.argv.slice(2);
const run = runDir('k17', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify, metrics = { adresse: BASE, arbeitskopie: WHERE }, logs = [];
const browser = await launch();
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 72 });
const SOUTH = Math.PI, NORTH = 0;
/** Ebenes Feld südlich vom Haus: 9 × 22 Felder ohne Hindernis ab dieser Zelle, die Füße stehen auf y. */
const FIELD = { x: 8, y: 20, z: -5 };

// ---------- Hilfen ----------
/** Prüfwelt nach einem Schritt der Geschichte. at: Fußpunkte beider Figuren, blocks, records und hour nach Bedarf. */
function worldWith({ chapter = 'prolog', step = 'bruchlandung', at = null, blocks = [], records = () => [], ...opts }) {
  const w = open(playedWorld(chapter, step, opts));
  w.sim.submitAction({ actorId: w.ids[0], actionId: 900001, kind: 'pruefung.setzen', payload: { flush: true, blocks, records: records(w), ...(at ? { move: Object.fromEntries(w.ids.map((id, i) => [id, at[i]])) } : {}) } });
  const state = JSON.parse(JSON.stringify(w.sim.readState()));
  if (at) w.ids.forEach((id, i) => { if (Math.hypot(...state.actors[id].pos.map((v, k) => v - at[i][k])) > 0.01) throw new Error(`Prüfwelt: ${id} steht nicht an ${at[i]}`); });
  return state;
}
async function person(tag) {
  const p = await openContext(browser, { tag: `${tag}: `, width: 900, height: 640 });
  p.tag = tag;
  await devApp(p.page);
  return p;
}
async function pair(world) {
  const [A, B] = await Promise.all([person('A'), person('B')]);
  await H.play(A, B, world);
  await until(B, (d) => d.forecast()?.running, null, 8000);
  await sleep(1500);
  return [A, B];
}
async function end(...people) { for (const p of people) { logs.push(...p.logs); await p.close(); } }
async function section(name, fn) {
  if (only.length && !only.includes(name)) return;
  const t0 = Date.now();
  t.note(`--- ${name}`);
  try { await fn(); } catch (err) { t.check(`${name}: ohne Abbruch`, false, err.stack); }
  metrics[`${name}Sekunden`] = Math.round((Date.now() - t0) / 1000);
}
/** Leitung mit Laufzeit (ms), Schwankung und Verlust in Senderichtung dieses Geräts. Geordnetes bleibt geordnet und geht nie verloren. */
const line = (p, lat, jit = 0, loss = 0) => ses(p, (s, [lat, jit, loss]) => {
  const peer = s.net.peer, send = peer.__send ??= peer.send, queue = [];
  let last = 0;
  peer.send = (channel, message) => {
    if (channel === 'fast' && Math.random() < loss) return true;
    const now = performance.now();
    let at = now + lat + Math.random() * jit;
    // Zeitgeber runden: Nur die Schlange hält die Reihenfolge, wenn zwei Meldungen fast zugleich fällig sind
    if (channel !== 'fast') { at = Math.max(at, last); last = at; queue.push([channel, message]); }
    setTimeout(() => { const [c, m] = channel === 'fast' ? [channel, message] : queue.shift(); if (s.net?.peer === peer) send.call(peer, c, m); }, at - now);
    return true;
  };
}, [lat, jit, loss]);
const go = (p, yaw, right, forward, jump = false) => dbg(p, (d, [yaw, r, f, j]) => { d.look(yaw, 0); d.move(r, f, j); }, [yaw, right, forward, jump]);
const halt = (p) => dbg(p, (d) => d.move(0, 0));
const gap = async (A, B) => {
  const [mine, theirs] = [await dbg(B, (d) => d.me().pos), await dbg(A, (d) => d.other().pos)];
  return { ab: Math.hypot(...mine.map((v, i) => v - theirs[i])), mine: mine.map((v) => Math.round(v * 100) / 100), theirs: theirs.map((v) => Math.round(v * 100) / 100) };
};
/** Schreibt den Weg der eigenen Figur Bild für Bild mit. Sprung: ein Bild trägt sie deutlich weiter, als sie in seiner Zeit gehen oder fallen kann. */
const watch = (p) => dbg(p, (d) => {
  const w = window.__weg = { frames: 0, jumps: [], on: true };
  let q = null, at = 0;
  const f = (now) => {
    if (!w.on) return;
    const m = d.me().pos;
    if (q) { const go = Math.hypot(...m.map((v, i) => v - q[i])), dt = (now - at) / 1000; w.frames += 1; if (go > 0.45 + 10 * dt) w.jumps.push(Math.round(go * 100) / 100); }
    q = [...m]; at = now;
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
});
const watched = (p) => p.page.evaluate(() => { window.__weg.on = false; const { frames, jumps } = window.__weg; return { frames, jumps }; });
const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];

// ---------- W12 · Sehr niedrige Bildrate ----------
await section('bildrate', async () => {
  const [A, B] = await pair(worldWith({ at: [[FIELD.x + 2.5, 20, FIELD.z + 1.5], [FIELD.x + 6.5, 20, FIELD.z + 1.5]] }));
  const seen = await dbg(A, async (d) => {
    // Die Bildschleife von Hand: Jedes Bild kommt step Millisekunden nach dem vorigen
    const real = window.requestAnimationFrame.bind(window), wait = [];
    window.requestAnimationFrame = (f) => (wait.push(f), 0);
    await new Promise((r) => { real(() => real(r)); });
    let now = performance.now();
    const drive = (step, n) => { for (let i = 0; i < n; i++) { now += step; for (const f of wait.splice(0)) f(now); } };
    drive(16, 2);
    const out = [];
    d.look(Math.PI, 0);
    d.move(0, 1);
    for (const [step, n] of [[300, 10], [900, 5], [5000, 3], [16, 60]]) {
      const tick = d.tick(), pos = [...d.me().pos];
      drive(step, n);
      out.push({ step, n, ticks: d.tick() - tick, weg: Math.round(Math.hypot(d.me().pos[0] - pos[0], d.me().pos[2] - pos[2]) * 100) / 100 });
    }
    d.move(0, 0);
    window.requestAnimationFrame = real;
    for (const f of wait.splice(0)) real(f);
    return out;
  });
  metrics.bildrate = seen;
  const [slow, slower, gone, smooth] = seen;
  t.check('0,3 s je Bild: fünf Schritte je Bild, die Figur geht', slow.ticks === 50 && slow.weg > 8, J(slow));
  t.check('0,9 s je Bild: ebenso', slower.ticks === 25 && slower.weg > 3, J(slower));
  t.check('5 s Pause: nichts wird nachgeholt', gone.ticks === 0 && gone.weg < 0.3, J(gone));
  t.check('60 Bilder je Sekunde: wie bisher 20 Schritte', Math.abs(smooth.ticks - 19) <= 1, J(smooth));
  t.check('gleicher Fingerabdruck', !!await sameLive(A, B));
  await end(A, B);
});

// ---------- N7 · Zeit bis zur ersten Bewegung ----------
await section('verzug', async () => {
  const [A, B] = await pair(worldWith({ at: [[FIELD.x + 2.5, 20, FIELD.z + 10.5], [FIELD.x + 6.5, 20, FIELD.z + 10.5]] }));
  const one = (p, i) => dbg(p, async (d, i) => {
    const frame = () => new Promise((r) => requestAnimationFrame(r)), way = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
    d.look(i % 2 ? 0 : Math.PI, 0);
    await new Promise((r) => setTimeout(r, 500 + Math.random() * 100));
    const p0 = [...d.me().pos], t0 = performance.now();
    d.move(0, 1);
    let start = null;
    while (performance.now() - t0 < 2000) { await frame(); if (way(d.me().pos, p0) > 0.02) { start = performance.now() - t0; break; } }
    // Zu beliebiger Zeit im Schritt anhalten: Fest 250 ms nach dem ersten Bild fiele es immer auf den Anfang eines Schritts
    await new Promise((r) => setTimeout(r, 250 + Math.random() * 50));
    d.move(0, 0);
    const t1 = performance.now(), trail = [];
    let q = [...d.me().pos], last = t1;
    while (performance.now() - last < 300) { await frame(); const m = [...d.me().pos]; trail.push([performance.now() - t1, m]); if (way(m, q) > 0.001) { last = performance.now(); q = m; } }
    // nach: bis zum letzten Bild mit Bewegung · rest: Weg, den die Figur nach dem laufenden Schritt noch angeglichen wird
    const late = trail.find(([at]) => at > 70) ?? trail.at(-1);
    return { los: start && Math.round(start), nach: Math.round(last - t1), rest: Math.round(way(late[1], q) * 1000) / 1000 };
  }, i);
  const sum = (l) => ({ los: median(l.map((x) => x.los ?? 9999)), losMax: Math.max(...l.map((x) => x.los ?? 9999)), nach: median(l.map((x) => x.nach)), nachMax: Math.max(...l.map((x) => x.nach)), rest: median(l.map((x) => x.rest)), restMax: Math.max(...l.map((x) => x.rest)) });
  const measure = async (p, n = 15) => { const l = []; for (let i = 0; i < n; i++) l.push(await one(p, i)); return l; };
  const host = sum(await measure(A)), near = sum(await measure(B));
  await line(A, 40, 20);
  await line(B, 40, 20);
  // Wie viel nachgleitet, hängt davon ab, wie die Schritte beider Geräte zueinander liegen: Trifft eine Meldung mal vor, mal nach dem Schritt
  // der Gastgeberin ein, geht ihre Figur einen Schritt (0,215 Blöcke) mehr oder weniger. Die Lage steht je Verbindung fest, eine einzelne ist
  // also ein Los (reine Rechnung: 9 von 100 über 0,1). Deshalb fünf Lagen, der Median gilt über alle: Ein stockendes Bild verschiebt sie
  const rounds = [];
  for (let i = 0; i < 5; i++) {
    await dbg(A, (d) => { const end = performance.now() + 330 + Math.random() * 50; while (performance.now() < end); });
    rounds.push(await measure(B, 9));
  }
  const far = { ...sum(rounds.flat()), jeLage: rounds.map((l) => median(l.map((x) => x.rest))) };
  metrics.verzug = { gastgeberin: host, gast: near, gastMit100msLaufzeit: far };
  t.check('Gast: Losgehen nach höchstens 60 ms (Median aus 15)', near.los <= 60, J(metrics.verzug));
  // Nach dem Loslassen läuft nur der angefangene Schritt zu Ende (0 bis 50 ms, je nach Zeitpunkt), wie im Bild der Gastgeberin
  t.check('Gast: Nach dem Loslassen endet nur der angefangene Schritt, danach steht sie', near.nachMax <= 50 + 17 && near.restMax < 0.02, `Median ${near.nach} ms (Ziel unter 30), ${J(near)}`);
  t.check('mit 80 bis 120 ms Umlaufzeit geht sie genauso schnell los', far.los <= 60, J(far));
  t.check('und gleitet nach dem Anhalten im Median höchstens 0,1 Blöcke nach', far.rest <= 0.1 && far.restMax <= 0.35, J(far));
  await end(A, B);
});

// ---------- N7 · Laufzeit, Verlust, Sichern, Pause, Bett ----------
/** Setzt die Sichtbarkeit wie ein Tabwechsel, siehe k02.mjs. */
const hide = (p, on) => p.page.evaluate((on) => {
  if (!window.__raf) {
    window.__raf = window.requestAnimationFrame.bind(window);
    const wait = window.__wait = [];
    window.requestAnimationFrame = (f) => (window.__verdeckt ? (wait.push(f), 0) : window.__raf(f));
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (window.__verdeckt ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => !!window.__verdeckt });
  }
  window.__verdeckt = on;
  document.dispatchEvent(new Event('visibilitychange'));
  if (!on) for (const f of window.__wait.splice(0)) window.__raf(f);
}, on);
await section('leitung', async () => {
  const [A, B] = await pair(worldWith({ hour: 17, at: [[FIELD.x + 2.5, 20, FIELD.z + 1.5], [FIELD.x + 6.5, 20, FIELD.z + 1.5]] }));
  const rows = metrics.leitung = [];
  let first = true;
  for (const [lat, jit, loss] of [[0, 0, 0], [30, 20, 0.01], [70, 40, 0.03]]) {
    if (!first || lat) { await line(A, lat, jit, loss); await line(B, lat, jit, loss); }
    first = false;
    const before = await dbg(B, (d) => d.forecast().snaps);
    await watch(B);
    for (let i = 0; i < 4; i++) {
      await go(B, i % 2 ? NORTH : SOUTH, 0, 1);
      await sleep(900);
      await go(B, i % 2 ? NORTH : SOUTH, 0, 1, true);          // springen im Lauf
      await sleep(120);
      await go(B, i % 2 ? NORTH : SOUTH, i % 3 - 1, 1);
      await sleep(900);
    }
    await halt(B);
    await sleep(1500);
    const w = await watched(B), g = await gap(A, B), f = await dbg(B, (d) => d.forecast());
    rows.push({ laufzeit: `${lat}+${jit} ms`, verlust: loss, bilder: w.frames, spruenge: w.jumps, neustarts: f.snaps - before, abweichung: Math.round(g.ab * 1000) / 1000 });
    t.check(`${lat} bis ${lat + jit} ms je Richtung, ${loss * 100} % Verlust: Gehen und Springen ohne sichtbaren Sprung`, w.jumps.length === 0, J(rows.at(-1)));
    t.check('nach dem Anhalten dieselbe Stelle auf beiden Geräten', g.ab < 0.05, J(g));
    t.check('gleicher Fingerabdruck', !!await sameLive(A, B));
  }
  // Sichern im Lauf: Die Uhr der Gastgeberin steht kurz
  let g;
  for (let i = 0; i < 12; i++) {
    await go(B, i % 2 ? NORTH : SOUTH, 0, 1);
    await watch(B);
    await sleep(700);
    const saved = await ses(A, (s) => s.saveTogether());
    await sleep(500);
    await halt(B);
    await sleep(1500);
    const w = await watched(B);
    g = await gap(A, B);
    t.check(`gemeinsam sichern im Lauf ${i + 1}: gelingt, ohne Sprung, danach dieselbe Stelle`, saved === true && w.jumps.length === 0 && g.ab < 0.05, J({ saved, w, g }));
  }

  // Pause: Die Gastgeberin verdeckt das Spiel, das Gastgerät rechnet nicht weiter
  await go(B, NORTH, 0, 1);
  await sleep(300);
  await hide(A, true);
  t.check('Pause: B hält an', await stateIs(B, 'paused', 4000));
  await sleep(400);
  const p0 = await dbg(B, (d) => ({ pos: [...d.me().pos], f: d.forecast() }));
  await sleep(700);
  const p1 = await dbg(B, (d) => [...d.me().pos]);
  t.check('in der Pause rechnet nichts voraus, die Figur steht', !p0.f.running && Math.hypot(...p1.map((v, i) => v - p0.pos[i])) < 0.01, J({ p0, p1 }));
  await hide(A, false);
  t.check('danach spielen beide weiter', await stateIs(A, 'playing', 4000) && await stateIs(B, 'playing', 4000));
  t.check('und B rechnet wieder voraus', !!await until(B, (d) => d.forecast().running, null, 3000));
  await go(B, SOUTH, 0, 1);
  await sleep(700);
  await halt(B);
  await sleep(1500);
  g = await gap(A, B);
  t.check('nach der Pause dieselbe Stelle, gleicher Fingerabdruck', g.ab < 0.05 && !!await sameLive(A, B), J(g));
  await end(A, B);
});
await section('treppe', async () => {
  // Die Treppe der Tiefmine hinauf und hinunter, danach ins Bett, alles mit Laufzeit
  const [A, B] = await pair(worldWith({ chapter: 'kammgebirge', step: 'start', at: [[22.5, 13, 48.5], [21.5, 13, 47.5]] }));
  // N7 lässt bei 1 % Verlust ein bis zwei harte Sprünge in fünf Minuten zu: Fehlt die Meldung mit dem Absprung, liegen beide Rechnungen zwei
  // Stufen auseinander. Ohne Verlust springt es nie. Reine Rechnung: 0 von 400 Läufen ohne, 37 von 1000 mit Verlust, nie zweimal im selben
  metrics.treppe = [];
  for (const [loss, most, name] of [[0, 0, 'ohne Verlust kein sichtbarer Sprung'], [0.01, 1, 'mit 1 % Verlust höchstens ein Sprung']]) {
    await line(A, 50, 30, loss);
    await line(B, 50, 30, loss);
    await watch(B);
    const ys = [];
    for (const yaw of [NORTH, SOUTH, NORTH, SOUTH].slice(0, loss ? 3 : 4)) {
      await dbg(B, (d, yaw) => { d.look(yaw, 0); d.move(0, 1); window.__hops = setInterval(() => d.move(0, 1, true), 200); }, yaw);
      await sleep(3500);
      await B.page.evaluate(() => clearInterval(window.__hops));
      await halt(B);
      await sleep(1200);
      const g = await gap(A, B);
      ys.push(g.mine[1]);
      t.check(`Treppe, Verlust ${loss * 100} %: dieselbe Stelle auf beiden Geräten`, g.ab < 0.05, J(g));
    }
    const w = await watched(B);
    metrics.treppe.push({ verlust: loss, hoehen: ys, spruenge: w.jumps });
    t.check(`Treppe: oben und unten gewesen, ${name}`, Math.max(...ys) - Math.min(...ys) >= 3 && w.jumps.length <= most, J(metrics.treppe.at(-1)));
  }
  await end(A, B);
});
await section('bett', async () => {
  const bed = [-5, 20, -9];
  const [A, B] = await pair(worldWith({ hour: 19, at: [[FIELD.x + 2.5, 20, FIELD.z + 1.5], [-2.5, 20, -7.5]] }));
  await line(B, 40, 20);
  await dbg(B, (d, bed) => { d.move(0, 0); d.request('rest.start', { pos: bed }); }, bed);
  const lies = await until(B, (d) => (d.records().rest?.[d.actorId] && !d.forecast().running ? d.forecast() : null), null, 4000);
  t.check('im Bett rechnet nichts voraus', !!lies, J(await dbg(B, (d) => ({ f: d.forecast(), last: d.lastResult() }))));
  await sleep(400);
  await go(B, SOUTH, 0, 1);
  t.check('Aufstehen: Das Vorausrechnen beginnt wieder', !!await until(B, (d) => d.forecast().running && !d.records().rest?.[d.actorId], null, 4000));
  await sleep(500);
  await halt(B);
  await sleep(1200);
  const g = await gap(A, B);
  t.check('danach dieselbe Stelle, gleicher Fingerabdruck', g.ab < 0.05 && !!await sameLive(A, B), J(g));
  await end(A, B);
});

// ---------- N7, D5, D6 · In einer Szene gehört das Bild der Szene ----------
await section('szene', async () => {
  const { allScenes } = await import(mod('glimmer/scene/list.js'));
  const scenes = allScenes(PROBE), [A, B] = await Promise.all([H.profile(browser, 'A', 'computer', PROBE), H.profile(browser, 'B', 'computer', PROBE)]);
  const world = sceneWorld(scenes.find((s) => s.id === 'probe.alles'), { scenes });
  // Alles gilt als gesehen, damit nur die eine Szene läuft
  for (const s of scenes) world.records.sceneSeen[s.id] ??= { day: 3, how: 'alt' };
  await H.play(A, B, world);
  await sleep(1500);
  await until(B, (d) => d.forecast().running, null, 6000);
  await line(A, 40, 20);
  await line(B, 40, 20);
  await go(B, SOUTH, 0, 1);                                    // B läuft in die Szene hinein
  await sleep(400);
  await dbg(A, (d) => d.startScene('probe.alles'));
  t.check('beide sehen die Szene', (await H.both([A, B], (p) => H.plays(p, 'probe.alles'))).every(Boolean));
  const s0 = await dbg(B, (d) => ({ f: d.forecast(), pos: [...d.me().pos], cam: d.camera() }));
  await sleep(1200);
  const s1 = await dbg(B, (d) => ({ f: d.forecast(), pos: [...d.me().pos], cam: d.camera() }));
  t.check('in der Szene rechnet nichts voraus, die eigene Figur bleibt stehen', !s0.f.running && !s1.f.running && Math.hypot(...s1.pos.map((v, i) => v - s0.pos[i])) < 0.01, J([s0, s1]));
  t.check('die Ansicht schaltet in der Szene nicht um', s0.cam.mode === s1.cam.mode && !s1.cam.auto, J([s0.cam, s1.cam]));
  await halt(B);
  await H.both([A, B], (p) => H.skip(p).catch(() => {}));
  t.check('die Szene endet', (await H.both([A, B], (p) => H.over(p, 20000))).every(Boolean));
  t.check('danach rechnet B wieder voraus', !!await until(B, (d) => d.forecast().running, null, 5000));
  await go(B, NORTH, 0, 1);
  await sleep(500);
  await halt(B);
  await sleep(1500);
  const g = await gap(A, B);
  t.check('danach dieselbe Stelle, gleicher Fingerabdruck', g.ab < 0.05 && !!await sameLive(A, B), J(g));
  await end(A, B);
});

// ---------- D6 · Bewohner gehen weich ----------
await section('bewohner', async () => {
  // Zwei Uhrzeiten suchen, zu denen jemand vier Sekunden lang durchgehend geht: eine für jedes Gerät. Die Uhr läuft nur vorwärts
  const { village } = open(playedWorld('prolog', 'bruchlandung')), { tickAt } = await import(mod('glimmer/sim/clock.js')), starts = [];
  for (let m = 12 * 60; m < 20 * 60 && starts.length < 2; m++) {
    const at = tickAt(3, Math.floor(m / 60), m % 60), all = [0, 20, 40, 60, 80, 100].map((k) => village.peopleAt(at + k).filter((p) => p.activity === 'walking').map((p) => p.id));
    if (all[0].some((id) => all.every((l) => l.includes(id))) && at - (starts[0] ?? -Infinity) > 1000) starts.push(at);
  }
  const [A, B] = await pair(worldWith({ hour: 11, at: [[FIELD.x + 2.5, 20, FIELD.z + 1.5], [FIELD.x + 6.5, 20, FIELD.z + 1.5]] }));
  metrics.bewohner = {};
  for (const [i, p] of [A, B].entries()) {
    await dbg(A, (d, tick) => d.setClock(tick), starts[i]);
    await until(p, (d, tick) => d.tick() > tick + 2, starts[i], 4000);
    const r = await dbg(p, (d) => new Promise((resolve) => {
      let before = null, frames = 0, moved = 0, same = 0, ticks = d.tick(), t0 = performance.now();
      const f = () => {
        const now = Object.fromEntries(d.people().filter((x) => x.activity === 'walking').map((x) => [x.id, x.pos]));
        if (before) for (const id of Object.keys(now)) if (before[id]) { if (now[id].some((v, i) => v !== before[id][i])) moved += 1; else same += 1; }
        before = now;
        frames += 1;
        if (performance.now() - t0 < 4000) requestAnimationFrame(f); else resolve({ frames, moved, same, ticks: d.tick() - ticks });
      };
      requestAnimationFrame(f);
    }));
    metrics.bewohner[p.tag] = r;
    const share = r.moved / Math.max(1, r.moved + r.same);
    t.check(`${p.tag}: gehende Bewohner stehen in fast jedem Bild an einer neuen Stelle`, r.moved > 60 && share > (p === A ? 0.97 : 0.85), `${J(r)} · ${Math.round(share * 1000) / 10} %, mit ganzen Schritten höchstens ${Math.round(r.ticks / r.frames * 1000) / 10} %`);
  }
  await end(A, B);
});

// ---------- D5 · Figur vor der Kamera, enge Räume ----------
await section('kamera', async () => {
  // Treppe der Tiefmine (SP1-18): A steht unten auf der Treppe und schaut hinunter, B dicht dahinter
  let [A, B] = await pair(worldWith({ chapter: 'kammgebirge', step: 'start', at: [[21.5, 16, 44.5], [21.5, 18, 42.5]] }));
  await dbg(A, (d) => d.look(Math.PI, -0.2));
  await sleep(800);
  const near = await dbg(A, (d) => { const v = d.view(), o = d.other(); return { drawn: d.scene().actors.includes(d.otherId), eye: v.eye, other: o.pos, cam: d.camera() }; });
  await shot(A, 'd5-treppe');
  metrics.treppenbild = near;
  t.check('Treppe der Tiefmine: B steht im Weg der Kamera und ist ausgeblendet', !near.drawn, J(near));
  // B geht die Treppe hinauf und kommt zurück: An der Grenze wechselt das Bild je einmal
  const log = (p) => dbg(p, (d) => { const l = window.__wechsel = []; let was = null; window.__sieht = setInterval(() => { const now = d.scene().actors.includes(d.otherId); if (now !== was) { l.push(now); was = now; } }, 8); });
  await log(A);
  await dbg(B, (d) => { d.look(0, 0); d.move(0, 1); window.__hops = setInterval(() => d.move(0, 1, true), 150); });
  await until(B, (d) => d.me().pos[2] < 40.5, null, 8000);
  await B.page.evaluate(() => clearInterval(window.__hops));
  await halt(B);
  await sleep(700);
  const changes = await A.page.evaluate(() => { clearInterval(window.__sieht); return window.__wechsel; });
  await shot(A, 'd5-treppe-frei');
  t.check('B geht weg: Sie erscheint genau einmal, ohne Flackern', J(changes) === J([false, true]), J(changes));
  await end(A, B);

  // Hütte mit 3 × 3 Feldern, Tür nach Süden
  const [hx, hy, hz] = [FIELD.x + 1, FIELD.y, FIELD.z + 1], blocks = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 5; z++) {
    const wall = x === 0 || x === 4 || z === 0 || z === 4;
    for (let y = 0; y < 3; y++) if (wall && !(x === 2 && z === 4 && y < 2)) blocks.push({ pos: [hx + x, hy + y, hz + z], blockId: 'block.plank' });
    blocks.push({ pos: [hx + x, hy + 3, hz + z], blockId: 'block.plank' });
  }
  [A, B] = await pair(worldWith({ blocks, at: [[hx + 2.5, hy, hz + 12.5], [hx + 6.5, hy, hz + 12.5]] }));
  const modes = (p) => p.page.evaluate(() => window.__ansicht);
  await dbg(A, (d) => { const l = window.__ansicht = [d.camera().mode]; setInterval(() => { const m = d.camera().mode; if (m !== l.at(-1)) l.push(m); }, 8); });
  await go(A, NORTH, 0, 1);
  await until(A, (d, z) => d.me().pos[2] < z, hz + 2.6, 8000);
  await halt(A);
  for (let i = 0; i < 24; i++) { await dbg(A, (d, y) => d.look(y, 0), i * 0.35); await sleep(170); }        // sich umsehen
  const inside = await modes(A);
  await shot(A, 'd5-huette');
  await go(A, SOUTH, 0, 1);
  await until(A, (d, z) => d.me().pos[2] > z, hz + 12, 8000);
  await halt(A);
  await sleep(1600);
  const all = await modes(A);
  t.check('in der Hütte schaltet das Bild einmal in die Ich-Sicht', J(inside) === J(['shoulder', 'first']), J(inside));
  t.check('draußen einmal zurück', J(all) === J(['shoulder', 'first', 'shoulder']), J(all));
  metrics.huette = all;
  await end(A, B);
});

// ---------- W11 · Gefallene ----------
await section('gefallen', async () => {
  const world = (hour) => worldWith({ peaceful: false, hour, at: [[FIELD.x + 2.5, 20, FIELD.z + 6.5], [FIELD.x + 4.5, 20, FIELD.z + 2.5]],
    records: (w) => { const tick = w.sim.readState().clock.tick; return [
      { collection: 'ability', id: 'thread', value: { from: 'prolog' } },
      { collection: 'fight', id: w.ids[1], value: { mut: 0, at: tick, hit: tick, down: { tick, pos: [FIELD.x + 4.5, 20, FIELD.z + 2.5] } } }]; } });
  const seen = (p) => dbg(p, (d) => ({ drawn: d.scene().actors.includes(d.otherId), beacons: d.scene().marks.filter((m) => m.kind === 'beacon').map((m) => m.pos), fallen: d.records().fight?.[d.otherId]?.down ?? null, other: d.other().pos }));
  for (const how of ['faden', 'zuhause']) {
    const [A, B] = await Promise.all([person('A'), person('B')]);
    await H.play(A, B, world(10));
    await dbg(A, (d) => d.look(-0.25, -0.35));
    await until(A, (d) => d.scene()?.actors.includes(d.otherId), null, 8000);
    await sleep(1200);
    const down = await seen(A);
    t.check(`${how}: B liegt im Bild von A, über ihr ein Leuchtpunkt`, down.drawn && !!down.fallen && down.beacons.some((b) => Math.hypot(b[0] - down.other[0], b[2] - down.other[2]) < 0.1 && b[1] - down.other[1] > 1), J(down));
    if (how === 'faden') { await shot(A, 'w11-liegt'); await shot(B, 'w11-eigene-sicht'); }
    t.check('B rechnet im Liegen nicht voraus', await dbg(B, (d) => !d.forecast().running));
    const was = await dbg(B, (d) => [...d.me().pos]);
    await go(B, SOUTH, 0, 1);
    await sleep(500);
    await halt(B);
    t.check('und kommt nicht vom Fleck', Math.hypot(...(await dbg(B, (d) => [...d.me().pos])).map((v, i) => v - was[i])) < 0.01);
    await sleep(300);                                          // die losgelassene Taste kommt erst mit der nächsten Meldung bei A an
    if (how === 'faden') await dbg(A, (d) => d.request('thread.revive', { actorId: d.otherId }));
    const up = await until(A, (d) => (!d.records().fight?.[d.otherId]?.down ? { pos: d.other().pos } : null), null, 45000);
    await sleep(1200);
    const after = await seen(A), home = Math.hypot(after.other[0] - was[0], after.other[2] - was[2]);
    t.check(how === 'faden' ? 'nach dem Faden steht sie am selben Ort, ohne Leuchtpunkt' : 'nach der Frist wacht sie zu Hause auf', !!up && !after.fallen && !after.beacons.length && (how === 'faden' ? home < 0.1 : home > 5), J({ after, home }));
    if (how === 'faden') await shot(A, 'w11-steht-wieder');
    // Ortswechsel oder nicht: Das Gastgerät rechnet am neuen Ort weiter
    t.check('B rechnet wieder voraus', !!await until(B, (d) => d.forecast().running, null, 3000));
    await go(B, SOUTH, 0, 1);
    await sleep(500);
    await halt(B);
    await sleep(1200);
    const g = await gap(A, B);
    t.check('danach dieselbe Stelle, gleicher Fingerabdruck', g.ab < 0.05 && !!await sameLive(A, B), J(g));
    await end(A, B);
  }
});

// ---------- Ende ----------
await closeAll(browser);
const bad = t.done(logs, /WebGL warning|pointer lock|GPU stall due to ReadPixels|Automatic fallback to software WebGL|statischer Hintergrund aktiv/);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'BERICHT.md'), `# K17 · Weiche Bewegung, Kamera, Gefallene (${run.id})\n\nGeprüft: ${WHERE} über ${BASE}${only.length ? `, nur ${only.join(', ')}` : ''}. Aufruf und Teile stehen im Kopf von \`tests/browser/k17.mjs\`. Laufzeit und Verlust sind in der Seite nachgebildet, zwei echte Anschlüsse gehören in die Geräteprobe 0T.\n\n\`\`\`text\n${t.lines.join('\n')}\n\`\`\`\n`);
process.exit(bad ? 1 : 0);
