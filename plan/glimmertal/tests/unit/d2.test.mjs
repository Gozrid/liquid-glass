// D2 · Ton aus dem Worker — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/d2.test.mjs
// korrekturen.md D2, technik.md 11.6: Warteschlange mit Vorrang und Rückfall ohne Worker, Musik wartet auf ihre erste Phrase und
// rechnet nichts selbst, Szenenwechsel während des Rechnens, Obergrenze der Musikpuffer, Vorrat der Klänge, Stimme aus dem Worker.
// Kein Ton: Ersatzkontext und Ersatz-Worker, dessen Antworten die Prüfung auslöst.

import test from 'node:test';
import assert from 'node:assert/strict';
import { APPS, mod } from '../lib.mjs';
import { fakeAudioContext, valueAt } from '../fixtures/fake-audio.mjs';

const { createTones } = await import(mod('glimmer/audio/tones.js'));
const { renderJob } = await import(mod('glimmer/audio/tone-render.js'));
const M = await import(mod('glimmer/audio/music.js'));
const S = await import(mod('glimmer/audio/sounds.js'));
const V = await import(mod('glimmer/audio/voice.js'));
const { VOICES } = await import(mod('glimmer/content/voices.js'));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const HOF = { place: 'hof', season: 'spring', weather: 'sun', night: false };
const CAVE = { ...HOF, place: 'hoehle' }, FOREST = { ...HOF, place: 'altwald' };

/** Ersatz-Worker: hält jeden Auftrag, bis die Prüfung ihn beantwortet. render: Aufträge → Float32Array */
function bench(render = () => new Float32Array(2400)) {
  const w = { inbox: [], seen: [], made: 0, ended: 0 };
  w.create = () => { w.made += 1; return w.port = { postMessage: (m) => { w.inbox.push(m); w.seen.push(m); }, terminate() { w.ended += 1; }, onmessage: null, onerror: null }; };
  /** Beantwortet den wartenden Auftrag. → der Auftrag oder null */
  w.answer = () => { const job = w.inbox.shift(); if (job) w.port.onmessage({ data: { type: 'tone', ticket: job.ticket, data: render(job) } }); return job ?? null; };
  w.all = () => { let n = 0; while (w.answer()) n += 1; return n; };
  return w;
}
/** Musik mit echter Warteschlange, ohne eigenen Zeitgeber der Musik: Die Prüfung stellt die Uhr und ruft pump(). */
function rig(render) {
  const ctx = fakeAudioContext({ state: 'running' }), w = bench(render), tones = createTones({ createWorker: w.create });
  const m = M.createMusic({ context: ctx, tones });
  const r = { ctx, w, tones, m, end() { m.dispose(); tones.dispose(); } };
  r.start = (scene) => {
    const orig = globalThis.setInterval;
    globalThis.setInterval = () => 0;
    try { m.setScene(scene); m.resume(); } finally { globalThis.setInterval = orig; }
  };
  r.to = (t, step = 0.25) => { while (ctx.currentTime < t - 1e-9) { ctx.currentTime = Math.min(t, ctx.currentTime + step); m.pump(); } };
  return r;
}

// ---------- Warteschlange ----------
test('Warteschlange: ein Auftrag beim Worker, danach nach Vorrang, Zurücknehmen, Fehler', () => {
  const w = bench(), got = [], tones = createTones({ createWorker: w.create });
  assert.equal(w.made, 0, 'ohne Auftrag kein Worker');
  assert.equal(tones.stats().mode, 'idle');
  const ask = (name, rank) => tones.ask({ art: 'sound', name }, rank, (d) => got.push([name, d && d.length]));
  ask('a', 'stock'); ask('b', 'stock'); ask('c', 'later'); ask('d', 'next'); const e = ask('e', 'next'); ask('f', 'say');
  assert.equal(w.made, 1);
  assert.equal(w.inbox.length, 1, 'es liegt immer nur einer beim Worker');
  assert.equal(tones.cancel(e), true);
  assert.equal(tones.cancel(e), false);
  assert.deepEqual(got, [], 'nie sofort');
  w.answer(); w.answer(); w.answer();
  w.port.onmessage({ data: { type: 'error', ticket: w.inbox.shift().ticket, error: 'Prüfung' } });
  w.port.onmessage({ data: { type: 'tone', ticket: 999, data: new Float32Array(1) } });
  w.all();
  assert.deepEqual(got, [['a', 2400], ['f', 2400], ['d', 2400], ['c', null], ['b', 2400]]);
  assert.deepEqual({ ...tones.stats(), why: 0 }, { mode: 'worker', why: 0, waiting: 0, done: 4, errors: 1, slices: 0 });
  ask('g', 'say');
  tones.dispose();
  assert.equal(w.ended, 1);
  w.all();
  assert.equal(got.length, 5, 'nach dispose() meldet sich nichts mehr');
  assert.equal(ask('h', 'say'), 0);
});

test('Rückfall: ohne Worker, bei einem Fehler und bei Schweigen rechnet der Hauptfaden, höchstens einen Ton je Scheibe', async () => {
  const ways = {
    'startet nicht': { createWorker: () => { throw new Error('verboten'); } },
    'lädt nicht': (w) => { w.port.onerror({ preventDefault() {} }); },
    'stirbt mitten im Auftrag': (w) => { w.answer(); w.port.onmessageerror({}); },
    schweigt: null,
  };
  for (const [name, way] of Object.entries(ways)) {
    const w = bench(), tones = createTones({ createWorker: w.create, ...(way?.createWorker ? way : {}), ...(name === 'schweigt' ? { timeout: 5 } : {}) });
    const got = [], order = [];
    const orig = globalThis.setTimeout;
    let slices = 0, inSlice = 0, most = 0;
    globalThis.setTimeout = (fn, ms) => orig(() => { slices += 1; inSlice = 0; fn(); most = Math.max(most, inSlice); }, ms);
    try {
      for (const id of ['ui.tap', 'step', 'reject']) tones.ask({ art: 'sound', name: id, rate: 48000 }, 'stock', (d) => { inSlice += 1; order.push(id); got.push(d); });
      if (typeof way === 'function') way(w);
      assert.equal(got.length, name.startsWith('stirbt') ? 1 : 0, `${name}: nichts sofort`);
      for (let i = 0; i < 60 && got.length < 3; i++) await new Promise((r) => orig(r, 50));
    } finally { globalThis.setTimeout = orig; }
    assert.deepEqual(order, ['ui.tap', 'step', 'reject'], name);
    assert.equal(most, 1, `${name}: ein Ton je Scheibe`);
    assert.equal(tones.stats().mode, 'main', name);
    assert.ok(tones.stats().why, name);
    if (!name.startsWith('stirbt')) assert.deepEqual(got[2], S.renderSound('reject', 48000), `${name}: derselbe Klang`);
    tones.dispose();
  }
});

test('Auftrag und direkter Aufruf ergeben dieselben Werte', () => {
  assert.deepEqual(renderJob({ art: 'note', timbre: 'harp', midi: 62, rate: 48000, dur: 1 }), M.renderNote('harp', 62, 48000, 1));
  assert.deepEqual(renderJob({ art: 'sound', name: 'coins', rate: 44100 }), S.renderSound('coins', 44100));
  assert.ok(renderJob({ art: 'voice', text: 'Guten Tag.', voice: VOICES.hedda }).length > 5000);
  assert.throws(() => renderJob({ art: 'bild' }), /unbekannter Auftrag/);
});

// ---------- Musik ----------
test('Musik: Beginn erst mit der ganzen ersten Phrase, danach ist die nächste immer bestellt, kein Ton entsteht im Hauptfaden', () => {
  const r = rig();
  r.start(HOF);
  assert.equal(r.m.stats().waiting, true);
  assert.equal(r.m.stats().piece.seed, M.sceneSeed(HOF), 'stats nennt schon das gewünschte Stück');
  const first = r.w.seen[0];
  assert.equal(first.art, 'note');
  r.to(0.5);
  assert.equal(r.ctx.sources.length, 0);
  const n = r.tones.stats().waiting;
  for (let i = 0; i < n - 1; i++) r.w.answer();
  assert.equal(r.m.stats().waiting, true, 'ein Ton fehlt noch');
  r.w.answer();
  assert.equal(r.m.stats().waiting, false);
  assert.ok(r.ctx.sources.length > 0, 'beginnt mit dem letzten Ton, ohne auf den Zeitgeber zu warten');
  assert.ok(r.w.inbox.length > 0, 'die zweite Phrase ist bestellt');
  for (let t = 0.75; t < 60; t += 0.25) { r.to(t); r.w.all(); }
  const st = r.m.stats();
  assert.equal(st.late, 0);
  assert.ok(st.scheduled > 60);
  assert.equal(r.ctx.created.buffer, r.tones.stats().done, 'jeder Puffer kam aus dem Worker');
  assert.equal(r.tones.stats().slices, 0);
  const pads = r.w.seen.filter((x) => x.timbre === 'pad');
  assert.ok(pads.length && pads.every((x) => x.rate === M.PAD_RATE) && r.w.seen.filter((x) => x.timbre !== 'pad').every((x) => x.rate === 48000));
  assert.ok(r.ctx.sources.filter((x) => x.buffer.sampleRate === 24000).length >= 3, 'Flächen liegen als 24-kHz-Puffer vor');
  r.end();
});

test('Musik: mit und ohne Worker erklingen dieselben Töne zur selben Zeit', () => {
  const line = (ctx, t0) => ctx.sources.map((x) => [(x.started - t0).toFixed(3), x.buffer.duration.toFixed(3), x.connected[0]?.gain.value.toFixed(4)]);
  const r = rig((j) => M.renderNote(j.timbre, j.midi, j.rate, j.dur));
  r.start(HOF);
  r.w.all();
  for (let t = 0.25; t < 24; t += 0.25) { r.to(t); r.w.all(); }
  const ctx = fakeAudioContext({ state: 'running' }), m = M.createMusic({ context: ctx, timers: false });
  m.setScene(HOF);
  m.resume();
  for (let t = 0.25; t < 24; t += 0.25) { ctx.currentTime = t; m.pump(); }
  assert.ok(ctx.sources.length > 25);
  assert.deepEqual(line(r.ctx, 0), line(ctx, 0));
  assert.equal(m.stats().phrases, r.m.stats().phrases);
  m.dispose();
  r.end();
});

test('Szenenwechsel während des Rechnens: Das alte Stück spielt weiter, nur der letzte Wechsel gilt', () => {
  const r = rig();
  r.start(HOF);
  r.w.all();
  r.to(4);
  r.w.all();
  const bus = r.ctx.sources[0].connected[0].connected[0], before = r.ctx.sources.length;
  r.m.setScene(CAVE);
  assert.equal(r.m.stats().waiting, true);
  assert.equal(r.m.stats().fading, 0);
  assert.equal(r.w.inbox[0].timbre, 'drop', 'die Höhle ist bestellt');
  r.to(6);
  assert.ok(r.ctx.sources.length > before, 'der Hof spielt weiter');
  assert.ok(Math.abs(valueAt(bus.gain, 6) - M.LEVEL) < 1e-9, 'in voller Stärke');
  r.m.setScene(FOREST);
  r.w.all();
  const st = r.m.stats();
  assert.deepEqual([st.waiting, st.piece.seed, st.piece.lead], [false, M.sceneSeed(FOREST), 'flute']);
  assert.ok(r.w.seen.filter((x) => x.timbre === 'drop').length <= 1, 'Töne der übersprungenen Höhle entfallen, außer dem schon begonnenen');
  assert.equal(st.fading, 1, 'jetzt blendet der Hof aus');
  assert.ok(valueAt(bus.gain, r.ctx.currentTime + M.FADE) < 1e-9);
  // hin und zurück, bevor das andere Stück beginnt: nichts wechselt
  r.to(10);
  r.w.all();
  const seed = r.m.stats().piece.seed;
  r.m.setScene(CAVE);
  r.m.setScene({ ...FOREST, night: true });
  assert.deepEqual([r.m.stats().waiting, r.m.stats().piece.seed, r.m.stats().fading, r.m.stats().mood.bass], [false, seed, 0, false]);
  // Stimmung wechselt, während das Stück wartet
  r.m.setScene(HOF);
  r.m.setScene({ ...HOF, night: true });
  assert.equal(r.m.stats().mood.bass, false);
  r.w.all();
  assert.equal(r.m.stats().waiting, false);
  // Stille gilt sofort
  r.m.setScene(CAVE);
  r.m.setScene(null);
  assert.deepEqual([r.m.stats().waiting, r.m.stats().piece], [false, null]);
  assert.ok(r.tones.stats().waiting <= 1, 'nichts mehr bestellt');
  r.end();
});

test('Schweigt der Worker, beginnt das neue Stück nach vier Sekunden. Fehlende Töne entfallen und zählen, spätere erklingen', () => {
  const r = rig();
  r.start(HOF);
  r.w.all();
  r.to(5);
  r.w.all();
  r.m.setScene(CAVE);
  r.to(5 + M.PATIENCE - 0.25);
  assert.equal(r.m.stats().waiting, true);
  r.to(5 + M.PATIENCE);
  assert.equal(r.m.stats().waiting, false);
  assert.equal(r.m.stats().fading, 1);
  const n = r.ctx.sources.length;
  r.to(10);
  assert.equal(r.ctx.sources.length, n, 'nichts entsteht im Hauptfaden');
  const late = r.m.stats().late;
  assert.ok(late >= 3, `${late} Töne zu spät`);
  r.w.all();
  r.to(24);
  assert.ok(r.ctx.sources.length > n, 'danach klingt es');
  assert.equal(r.ctx.sources.every((x) => x.started >= 0), true);
  assert.ok(r.ctx.sources.slice(n).every((x) => x.started >= 9.9), 'kein Ton wird nachgeholt');
  r.end();
});

test('Lautstärke 0: Der Worker bekommt nichts zu tun, danach klingt es wieder', () => {
  const r = rig();
  r.m.setVolume(0);
  r.start(HOF);
  r.to(10);
  r.m.setScene(CAVE);
  r.to(20);
  assert.equal(r.w.made, 0);
  assert.equal(r.m.stats().waiting, false);
  r.m.setVolume(0.5);
  r.w.all();
  for (let t = 20.25; t < 45; t += 0.25) { r.to(t); r.w.all(); }
  assert.ok(r.ctx.sources.length > 5);
  r.end();
});

/** Länge eines Tons ohne ihn zu rechnen: aus einer Probe mit 8 kHz. */
const lengths = new Map();
function lengthOf({ timbre, dur, rate }) {
  const key = `${timbre}|${dur.toFixed(3)}`;
  if (!lengths.has(key)) lengths.set(key, M.renderNote(timbre, 60, 8000, dur).length);
  return Math.round((lengths.get(key) * rate) / 8000);
}

test('Obergrenze: Rundgang durch alle Orte und vier Jahreszeiten, je zehn Minuten, bleibt unter 32 MB, kein Ton fehlt', () => {
  const r = rig();
  r.ctx.createBuffer = (channels, length, sampleRate) => ({ length, sampleRate, duration: length / sampleRate, getChannelData: () => ({ set() {} }) });
  // Rechenzeit wie auf einem langsamen Gerät: 0,4 s je Flächenton, 0,03 s je anderem
  let budget = 0, peak = 0, total = 0, evicted = false;
  const work = (s) => {
    budget = Math.min(budget + s, 0.5);
    while (r.w.inbox.length) {
      const job = r.w.inbox[0], cost = job.rate === M.PAD_RATE ? 0.4 : 0.03;
      if (cost > budget) break;
      budget -= cost;
      const { ticket } = r.w.inbox.shift(), length = lengthOf(job);
      total += length * 4;
      r.w.port.onmessage({ data: { type: 'tone', ticket, data: { length } } });
    }
  };
  let t = 0;
  for (const season of ['spring', 'summer', 'autumn', 'winter']) for (const place of M.SCENES) {
    if (!t) r.start({ ...HOF, place, season }); else r.m.setScene({ ...HOF, place, season });
    for (const end = t + 600; t < end; t += 0.25) {
      r.ctx.currentTime = t;
      r.m.pump();
      work(0.25);
      const { bytes } = r.m.stats();
      if (bytes < peak) evicted = true;
      peak = Math.max(peak, bytes);
    }
    r.ctx.sources.length = 0;
  }
  const st = r.m.stats();
  assert.ok(peak <= M.MAX_BYTES && peak > 0.9 * M.MAX_BYTES, `Spitze ${(peak / 1048576).toFixed(1)} MB`);
  assert.ok(evicted && total > 3 * M.MAX_BYTES, `gerechnet ${(total / 1048576).toFixed(0)} MB`);
  assert.equal(st.late, 0, `${st.late} von ${st.scheduled} Tönen zu spät`);
  assert.equal(st.changes, 40);
  r.end();
});

test('Obergrenze: verworfen wird der am längsten ungenutzte Ton, nie einer der laufenden oder nächsten Phrase', () => {
  const big = 4 * 1048576 / 4;                                            // jeder Ton 4 MB: Schon zwei Phrasen sprengen die Grenze
  const r = rig(() => ({ length: big }));
  r.ctx.createBuffer = (channels, length, sampleRate) => ({ length, sampleRate, duration: 2, getChannelData: () => ({ set() {} }) });
  r.start(HOF);
  r.w.all();
  for (let t = 0.25; t < 60; t += 0.25) { r.to(t); r.w.all(); }
  const st = r.m.stats();
  assert.equal(st.late, 0, 'auch über der Grenze bleiben die nötigen Töne da');
  assert.equal(st.bytes, st.buffers * big * 4);
  assert.ok(st.buffers <= 20, `${st.buffers} Puffer`);
  assert.ok(r.ctx.created.buffer === 0 && r.w.seen.length > st.buffers + 5, 'ältere Töne wurden verworfen');
  const twice = r.w.seen.map((x) => `${x.timbre}${x.midi}`);
  assert.ok(new Set(twice).size < twice.length, 'und bei Bedarf neu gerechnet');
  r.end();
});

test('Musik ohne Worker: Der Rückfall rechnet je Scheibe einen Ton, das Stück beginnt trotzdem', async () => {
  const ctx = fakeAudioContext({ state: 'running' }), tones = createTones({ createWorker: () => { throw new Error('kein Worker'); } });
  const m = M.createMusic({ context: ctx, tones });
  m.setScene(HOF);
  m.resume();
  assert.equal(ctx.sources.length, 0, 'nichts sofort');
  for (let i = 0; i < 200 && m.stats().waiting; i++) await wait(50);
  assert.equal(m.stats().waiting, false);
  assert.ok(ctx.sources.length > 0);
  assert.ok(tones.stats().slices > 3);
  m.dispose();
  tones.dispose();
});

test('OfflineAudioContext und timers: false bleiben beim sofortigen Weg, auch mit Warteschlange', () => {
  for (const [ctx, timers] of [[{ ...fakeAudioContext(), startRendering() {} }, undefined], [fakeAudioContext(), false]]) {
    const w = bench(), tones = createTones({ createWorker: w.create }), m = M.createMusic({ context: ctx, timers, tones });
    m.setScene(HOF);
    m.resume();
    assert.ok(m.pump(20) > 10);
    assert.equal(w.made, 0);
    assert.ok(m.stats().bytes > 0);
    m.dispose();
  }
});

// ---------- Klänge ----------
test('Klänge: nach resume() rechnet der Worker alle vor, ein früher Klang entsteht sofort', () => {
  const ctx = fakeAudioContext({ state: 'running' }), w = bench((j) => S.renderSound(j.name, j.rate)), tones = createTones({ createWorker: w.create });
  const s = S.createSounds({ context: ctx, tones });
  s.play('step');
  assert.equal(w.made, 0, 'vor der ersten Eingabe nichts');
  s.resume();
  assert.equal(tones.stats().waiting, S.SOUNDS.length);
  s.play('ui.tap');
  assert.equal(ctx.sources.length, 1, 'spielt ohne zu warten');
  assert.deepEqual([s.stats().direct, s.stats().ready], [1, 1]);
  w.all();
  assert.deepEqual([s.stats().direct, s.stats().ready], [1, S.SOUNDS.length]);
  for (const name of S.SOUNDS) s.play(name);
  assert.equal(s.stats().direct, 1, 'danach rechnet der Hauptfaden keinen mehr');
  assert.deepEqual(ctx.sources.at(-1).buffer.getChannelData(0), S.renderSound(S.SOUNDS.at(-1), 48000));
  s.dispose();
  tones.dispose();
});

// ---------- Stimmen ----------
test('Stimme: vorbereitet beginnt sie sofort, sonst mit der Antwort, höchstens eine spricht', () => {
  const setup = () => {
    const ctx = fakeAudioContext({ state: 'running' }), w = bench(() => new Float32Array(V.SR * 3)), tones = createTones({ createWorker: w.create });
    const v = V.createVoice({ context: ctx, tones });
    const starts = [], make = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = () => { const src = make(), start = src.start; src.start = function (t, from) { starts.push([t, from]); return start.call(this, t); }; return src; };
    v.resume();
    return { ctx, w, tones, v, starts };
  };
  let x = setup();
  x.v.prepare('Eins.', VOICES.hedda);
  x.v.prepare('Eins.', VOICES.hedda);
  assert.equal(x.tones.stats().waiting, 1, 'einmal bestellt');
  x.w.all();
  x.v.say('Eins.', VOICES.hedda);
  assert.deepEqual(x.starts, [[0, 0]]);
  x.v.say('Zwei.', VOICES.hedda);
  assert.equal(x.starts.length, 1);
  assert.equal(x.v.stats().speaking, true, 'angesagt zählt schon');
  x.ctx.advance(0.02);
  x.w.all();
  assert.deepEqual(x.starts[1], [0.02, 0.02], 'holt den stillen Vorlauf auf');
  x.v.say('Drei.', VOICES.hedda);
  x.ctx.advance(0.2);
  x.w.all();
  assert.deepEqual(x.starts[2].map((n) => +n.toFixed(3)), [0.22, 0.03], 'beginnt später, ohne dass ein Laut fehlt');
  x.v.say('Vier.', VOICES.hedda);
  x.ctx.advance(1);
  x.w.all();
  assert.deepEqual(x.starts[3].map((n) => +n.toFixed(3)), [1.22, 1], 'sehr spät: setzt passend zur Anzeige ein');
  // überholt oder beendet, bevor er fertig ist
  x.v.say('Fünf.', VOICES.hedda);
  x.v.say('Sechs.', VOICES.hedda);
  x.w.all();
  assert.equal(x.starts.length, 5, 'nur der letzte Satz beginnt');
  x.v.say('Sieben.', VOICES.hedda);
  x.v.stop();
  assert.equal(x.v.stats().speaking, false);
  x.w.all();
  assert.equal(x.starts.length, 5);
  // ein angesagter Satz geht vor alles Wartende
  for (const name of ['coins', 'step']) x.tones.ask({ art: 'sound', name }, 'stock', () => {});
  x.v.prepare('Acht.', VOICES.hedda);
  x.v.say('Acht.', VOICES.hedda);
  x.w.answer();
  assert.equal(x.w.inbox[0].text, 'Acht.');
  x.v.dispose();
  x.w.all();
  assert.equal(x.starts.length, 5, 'nach dispose() still');
  x.tones.dispose();
});

test('Der Worker lädt ohne DOM und alle seine Dateien stehen im Paket', async () => {
  const fs = await import('node:fs'), path = await import('node:path');
  const { catalogEntry } = await import('../lib.mjs');
  const parts = new Set((await catalogEntry()).parts), seen = new Set();
  const walk = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = fs.readFileSync(file, 'utf8');
    for (const m of text.matchAll(/^(?:import|export)\b[^'"]*?from '(\.[^']+)'/gm)) walk(path.resolve(path.dirname(file), m[1]));
  };
  walk(path.join(APPS, 'glimmer/audio/tone-worker.js'));
  const own = [...seen].map((f) => path.relative(APPS, f)).filter((f) => !f.startsWith('..'));
  assert.ok(own.includes('glimmer/audio/tone-render.js') && own.includes('glimmer/vendor/klatt-syn.js'));
  assert.deepEqual(own.filter((f) => !parts.has(f)), []);
});
