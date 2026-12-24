// voice.js — Glimmertal: Stimmen der Bewohner und Wächter, fließendes Gebrabbel aus Text. Vertrag: technik.md 17.7.
//
// Der Klang entsteht mit vendor/klatt-syn.js (MIT, Lizenztext dort) aus dem Zeitplan von audio/speech.js. Keine Klangdateien.
//
// SR = 24000
// renderVoice(text, stimme) → Float32Array         rein bis auf das Rauschen des Synthesizers, knapp 20 ms für fünf Sekunden
// createVoice({ context, tones? }) → voice         context wie bei createSounds (Funktion oder AudioContext), eigener Kanal: Die Stimme
//                                                  verdrängt keine Klänge und wird von keinem verdrängt. Es spricht höchstens eine.
//                                                  tones: Warteschlange aus audio/tones.js. Mit ihr rechnet der Worker, ein Satz ohne
//                                                  Vorlauf beginnt, sobald er fertig ist. Ohne sie rechnet say() ihn sofort.
//   voice.say(text, stimme, { key?, from? }) → boolean   beginnt zu sprechen, wenn der Text neu ist: Derselbe key (Vorgabe: der Text)
//                                                  startet nicht noch einmal. from: Sekunden, die schon vorbei sind.
//   voice.prepare(text, stimme)                    rechnet den Klang vorab, im Worker oder in einer Pause des Browsers
//   voice.stop()                                   blendet in 60 ms aus und vergisst den key · voice.forget() vergisst nur den key
//   voice.setVolume(0…1) · voice.setPlace({ gain, pan })   Lautstärke des Reglers „Stimmen“ · Ort der Stimme
//   voice.resume() · voice.stats() → { running, speaking, said, volume, cached } · voice.dispose()

import { Generator } from '../vendor/klatt-syn.js';
import { isHeld } from './context.js';
import { SOUND, mixOf, planOf } from './speech.js';

export const SR = 24000;

// ---------- Klang: fließende Laute (klatt-syn) ----------
const dB = (x) => (x > 1e-4 ? 20 * Math.log10(x) : -99);
const FRAME = 0.004;
const HISS = 9, HUSH = 1.3;           // Rauschen und Hauch gegenüber der Stimme, je Laut nachgemessen (Zischlaute etwa 6 bis 12 dB unter den Vokalen)
function renderKlatt(plan, voice) {
  const gen = new Generator({ sampleRate: SR, glottalSourceType: 1 });
  const n = Math.round(FRAME * SR), out = new Float64Array(Math.ceil((plan.dur * SR) / n) * n);
  const glideF = 1 - Math.exp(-FRAME / 0.011), glideA = 1 - Math.exp(-FRAME / 0.0045);
  const now = { f: [500, 1500, 2600], v: 0, n: 0, asp: 0, f0: voice.pitch, nf: 4000, nb: 2500 };
  let k = 0;
  for (let pos = 0; pos < out.length; pos += n) {
    const t = pos / SR;
    while (k < plan.units.length - 1 && t >= plan.units[k + 1].t) k += 1;
    const u = plan.units[k], live = t >= u.t && t < u.t + u.dur, d = u.s && live ? SOUND[u.s] : null;
    const goal = { v: 0, n: 0, asp: 0 };
    if (d) {
      const p = (t - u.t) / u.dur, way = d.f2 ? Math.min(1, Math.max(0, (p - 0.25) / 0.5)) : 0;
      for (let i = 0; i < 3; i++) now.f[i] += glideF * (d.f[i] + (d.f2 ? (d.f2[i] - d.f[i]) * way : 0) - now.f[i]);
      const closed = d.stop && p < 0.5, mix = mixOf(d, voice.hiss);
      goal.v = mix.v * u.gain * (closed ? 0.3 : 1);
      goal.n = closed ? 0 : mix.n * u.gain;
      goal.asp = closed ? 0 : mix.asp * u.gain;
      if (d.nf) { now.nf = d.nf; now.nb = d.nb; }
      now.f0 += (1 - Math.exp(-FRAME / 0.016)) * (u.f0 - now.f0);
    }
    for (const key of ['v', 'n', 'asp']) now[key] += glideA * (goal[key] - now[key]);
    const T = voice.tract, nf = Math.min(9500, now.nf * Math.sqrt(T));
    const F = now.f.map((f, i) => (i === 0 ? Math.max(f * T, now.f0 * 0.95) : f * T));
    gen.generateFrame({
      duration: FRAME, f0: now.f0, flutterLevel: 0.2, openPhaseRatio: 0.65, breathinessDb: voice.hiss > 0 ? voice.breath + dB(voice.hiss) : -99, tiltDb: voice.tilt, gainDb: 0, agcRmsLevel: 0,
      nasalFormantFreq: NaN, nasalFormantBw: NaN, nasalAntiformantFreq: NaN, nasalAntiformantBw: NaN, nasalFormantDb: NaN,
      oralFormantFreq: [F[0], F[1], F[2], Math.min(3700 * T, 9000), nf], oralFormantBw: [80, 110, 150, 260, now.nb],
      cascadeEnabled: true, cascadeVoicingDb: dB(now.v), cascadeAspirationDb: dB(now.asp * 0.35 * HUSH), cascadeAspirationMod: 0.3,
      parallelEnabled: true, parallelVoicingDb: -99, parallelAspirationDb: -99, parallelAspirationMod: 0,
      fricationDb: dB(now.n * HISS * Math.min(1, nf / 5000) ** 1.3), fricationMod: 0.2, parallelBypassDb: -99, oralFormantDb: [-99, -99, -99, -99, 0],
    }, out.subarray(pos, pos + n));
  }
  return Float32Array.from(out);
}

/** Gleicht alle Stimmen auf dieselbe mittlere Stärke an und begrenzt Spitzen weich. */
function level(a, target = 0.13) {
  let sum = 0, n = 0;
  for (const x of a) if (Math.abs(x) > 1e-3) { sum += x * x; n += 1; }
  const g = n ? target / Math.sqrt(sum / n) : 0;
  for (let i = 0; i < a.length; i++) { const x = a[i] * g, m = Math.abs(x); a[i] = m > 0.6 ? Math.sign(x) * (0.6 + 0.35 * Math.tanh((m - 0.6) / 0.35)) : x; }
  return a;
}

export function renderVoice(text, voice) {
  const plan = planOf(text, voice);
  return plan.units.some((u) => u.s) ? level(renderKlatt(plan, voice)) : new Float32Array(1);
}

// ---------- Wiedergabe ----------
const CACHE = 12;
const LEAD = 0.03;                      // stiller Vorlauf jedes Satzes (planOf): So viel Verspätung holt ein Satz aus dem Worker unhörbar auf
const LAG = 0.4;                        // bis dahin beginnt er nur später. Kommt er noch später, setzt er mitten im Text ein, passend zur Anzeige
const GAIN = 1.5;                       // die Stimme liegt über den Ereignisklängen, die Musik weicht ihr (music.duck)
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export function createVoice({ context = null, tones = null } = {}) {
  const cache = new Map(), asked = new Map();                            // fertige Sätze · bestellte Sätze { ticket, rank }
  let ctx = null, master = null, volume = 1, place = { gain: 1, pan: 0 }, live = null, key = null, said = 0, disposed = false;
  let due = null;                                                        // angesagter Satz, der noch gerechnet wird
  const idle = new Set();

  const idOf = (text, voice) => JSON.stringify([text, voice]);
  function keep(id, a) {
    if (cache.size >= CACHE) cache.delete(cache.keys().next().value);
    cache.set(id, a);
    return a;
  }
  const samplesOf = (text, voice, id = idOf(text, voice)) => cache.get(id) ?? keep(id, renderVoice(text, voice));
  function order(text, voice, id, rank) {
    const open = asked.get(id);
    if (cache.has(id) || (open && (open.rank === rank || rank !== 'say' || !tones.cancel(open.ticket)))) return;
    const entry = { rank, ticket: 0 };
    asked.set(id, entry);
    entry.ticket = tones.ask({ art: 'voice', text, voice }, rank, (data) => {
      asked.delete(id);
      if (disposed) return;
      if (data) keep(id, data);
      if (due?.id !== id) return;
      const { from, at } = due, wait = ctx.currentTime - at;
      due = null;
      if (data) begin(data, from + (wait > LAG ? wait : from ? 0 : Math.min(wait, LEAD)));
    });
  }
  function begin(data, from) {
    if (from >= data.length / SR - 0.05) return;
    const buf = ctx.createBuffer(1, data.length, SR);
    buf.getChannelData(0).set(data);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf;
    g.gain.value = GAIN * place.gain;
    src.connect(g);
    let p = null;
    if (typeof ctx.createStereoPanner === 'function') { p = ctx.createStereoPanner(); p.pan.value = place.pan; g.connect(p); p.connect(master); } else g.connect(master);
    src.onended = () => { if (live?.src === src) live = null; try { src.disconnect(); g.disconnect(); p?.disconnect(); } catch { /* egal */ } };
    src.start(ctx.currentTime, Math.max(0, from));
    live = { src, g, p };
  }
  function resume() {
    if (disposed) return false;
    if (ctx) return true;
    ctx = (typeof context === 'function' ? context() : context) || null;
    if (!ctx) return false;
    master = ctx.createGain();
    master.gain.value = volume;
    master.connect(ctx.destination);
    return true;
  }
  function hush() {
    due = null;
    if (!live) return;
    const v = live;
    live = null;
    try {
      if (isHeld(ctx)) { v.g.disconnect(); v.src.stop(); return; }         // der Ton steht: Die Blende liefe erst nach der Rückkehr
      const t = ctx.currentTime;
      v.g.gain.cancelScheduledValues(t);
      v.g.gain.setValueAtTime(v.g.gain.value, t);
      v.g.gain.linearRampToValueAtTime(0, t + 0.06);
      v.src.stop(t + 0.07);
    } catch { /* schon beendet */ }
  }
  return {
    say(text, voice, { key: next = text, from = 0 } = {}) {
      if (disposed || !text || !voice || next === key) return false;
      hush();
      key = next;
      said += 1;
      if (!ctx || volume <= 0) return true;
      const id = idOf(text, voice);
      if (tones && !cache.has(id)) { due = { id, from, at: ctx.currentTime }; order(text, voice, id, 'say'); } else begin(samplesOf(text, voice, id), from);
      return true;
    },
    prepare(text, voice) {
      if (disposed || !text || !voice || volume <= 0 || !ctx) return;
      if (tones) { order(text, voice, idOf(text, voice), 'next'); return; }
      const ask = globalThis.requestIdleCallback ?? ((f) => setTimeout(f, 30));
      const id = ask(() => { idle.delete(id); if (!disposed) samplesOf(text, voice); });
      idle.add(id);
    },
    stop() { hush(); key = null; },
    forget() { key = null; },
    setVolume(v) {
      volume = clamp01(v);
      if (volume <= 0) hush();
      if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.03);
    },
    setPlace({ gain = 1, pan = 0 } = {}) {
      place = { gain: clamp01(gain), pan: Math.max(-1, Math.min(1, Number(pan) || 0)) };
      if (live && ctx) { live.g.gain.setTargetAtTime(GAIN * place.gain, ctx.currentTime, 0.08); live.p?.pan.setTargetAtTime(place.pan, ctx.currentTime, 0.08); }
    },
    resume,
    stats: () => ({ running: !!ctx, speaking: !!(live || due), said, volume, cached: cache.size }),
    dispose() {
      if (disposed) return;
      hush();
      disposed = true;
      const drop = globalThis.cancelIdleCallback ?? clearTimeout;
      for (const id of idle) drop(id);
      for (const { ticket } of asked.values()) tones.cancel(ticket);
      try { master?.disconnect(); } catch { /* egal */ }
      cache.clear();
      ctx = null;
    },
  };
}
