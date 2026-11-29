// audio.js — alles Hörbare wird synthetisiert (WebAudio), keine Sounddateien.

let ctx = null;
let master = null;
let analyserNode = null;
let unlocked = false;
let volume = 0.5;

// Browser erlauben Audio erst nach einer Nutzergeste
const unlock = () => { unlocked = true; };
addEventListener('pointerdown', unlock, { capture: true, passive: true });
addEventListener('keydown', unlock, { capture: true, passive: true });

export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    analyserNode = ctx.createAnalyser();
    analyserNode.fftSize = 1024;
    analyserNode.smoothingTimeConstant = 0.82;
    master.connect(comp);
    comp.connect(analyserNode);
    analyserNode.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return { ctx, out: master, analyser: analyserNode };
}

export const audioReady = () => unlocked;
export const getVolume = () => volume;
export function setVolume(v) {
  volume = Math.min(1, Math.max(0, v));
  if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.02);
}

// Rauschpuffer je Kontext: er hängt an dessen Abtastrate (die Klangschmiede spielt auch in einen OfflineAudioContext)
const noiseBufs = new WeakMap();
function noise(c) {
  let buf = noiseBufs.get(c);
  if (!buf) {
    buf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseBufs.set(c, buf);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}
/** Ziel eines Klangs: out = { ctx, dest } (anderer Kontext, dann ist dest Pflicht) oder { dest } oder nichts (Summe von fableOS). */
function target(o) {
  if (o?.ctx) {
    if (!o.dest) throw new TypeError('Mit ctx ist dest Pflicht.');
    return { ctx: o.ctx, dest: o.dest };
  }
  const { ctx: c, out } = audio();
  return { ctx: c, dest: o?.dest || out };
}

/**
 * Einfacher Ton mit Hüllkurve. when = Sekunden ab jetzt ODER absolute Zeit (abs: true).
 * ctx: anderer AudioContext (z. B. OfflineAudioContext) – dann ist dest Pflicht.
 */
export function tone({ type = 'sine', f = 440, f2, dur = 0.12, vol = 0.2, attack = 0.004, when = 0, abs = false, dest, ctx: other } = {}) {
  const { ctx: c, dest: to } = target(other ? { ctx: other, dest } : { dest });
  const t = abs ? when : c.currentTime + when;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(to);
  o.start(t);
  o.stop(t + dur + 0.03);
}

/**
 * Spielt eine Tonfolge (Liste von Parametern für tone()). gain wirkt auf vol, rate auf f und f2,
 * when zählt zu jedem tone.when. So spielen alle Apps ihre Klänge aus ihrer Tabelle `sounds`.
 */
export function playTones(tones, { ctx, dest, when = 0, abs = false, gain = 1, rate = 1 } = {}) {
  for (const t of tones) {
    tone({ ...t, f: (t.f ?? 440) * rate, f2: t.f2 && t.f2 * rate, vol: (t.vol ?? 0.2) * gain, when: when + (t.when || 0), abs, dest, ctx });
  }
}

// ---------- Interface-Klänge ----------
// Die Tonfolgen stehen als Tabelle hier; sfx.* spielt sie, die Klangschmiede zeigt sie in ihrer Bibliothek.
export const SFX = {
  tick: { label: 'Tick', group: 'Oberfläche', tones: [{ type: 'triangle', f: 1900, f2: 1300, dur: 0.03, vol: 0.05 }] },
  pop: { label: 'Öffnen', group: 'Oberfläche', tones: [{ f: 500, f2: 900, dur: 0.1, vol: 0.09 }] },
  drop: { label: 'Schließen', group: 'Oberfläche', tones: [{ f: 720, f2: 300, dur: 0.13, vol: 0.08 }] },
  notify: { label: 'Mitteilung', group: 'Oberfläche', tones: [{ f: 880, dur: 0.16, vol: 0.08 }, { f: 1318.5, dur: 0.26, vol: 0.07, when: 0.09 }] },
  error: { label: 'Fehler', group: 'Oberfläche', tones: [{ type: 'square', f: 170, f2: 120, dur: 0.16, vol: 0.05 }] },
  // Startklang und Erfolg: fünf Töne, je mit leiser Oktave darüber
  chime: {
    label: 'Erfolg', group: 'Oberfläche',
    tones: [261.63, 392, 523.25, 659.25, 987.77].flatMap((f, i) => [
      { f, dur: 1.5 - i * 0.12, vol: 0.075, attack: 0.03, when: i * 0.075 },
      { type: 'triangle', f: f * 2, dur: 0.8, vol: 0.016, attack: 0.03, when: i * 0.075 },
    ]),
  },
};

export const sfx = {
  enabled: true,
  _ok() { return this.enabled && unlocked; },
  tick() { if (this._ok()) playTones(SFX.tick.tones); },
  pop() { if (this._ok()) playTones(SFX.pop.tones); },
  drop() { if (this._ok()) playTones(SFX.drop.tones); },
  notify() { if (this._ok()) playTones(SFX.notify.tones); },
  error() { if (this._ok()) playTones(SFX.error.tones); },
  chime() { if (this._ok()) playTones(SFX.chime.tones); },
};

// ---------- Schlagzeug & Synth (Sequencer der Startseite) ----------
// Jeder Schlag nimmt als letzten, freiwilligen Parameter out = { ctx, dest }: anderer Kontext und Ziel.
export const drums = {
  kick(t, out) {
    tone({ f: 150, f2: 42, dur: 0.32, vol: 0.9, attack: 0.002, when: t, abs: true, ctx: out?.ctx, dest: out?.dest });
  },
  snare(t, out) {
    const { ctx: c, dest } = target(out);
    const n = noise(c);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = c.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
    n.connect(hp); hp.connect(g); g.connect(dest);
    n.start(t); n.stop(t + 0.2);
    tone({ type: 'triangle', f: 210, f2: 150, dur: 0.09, vol: 0.35, when: t, abs: true, ctx: out?.ctx, dest: out?.dest });
  },
  hat(t, open = false, out) {
    const { ctx: c, dest } = target(out);
    const n = noise(c);
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = c.createGain();
    const dur = open ? 0.22 : 0.045;
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    n.connect(hp); hp.connect(g); g.connect(dest);
    n.start(t); n.stop(t + dur + 0.02);
  },
  pluck(t, freq, { type = 'sawtooth', dur = 0.28, vol = 0.22, cutoff = 2400 } = {}, out) {
    const { ctx: c, dest } = target(out);
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    const lp = c.createBiquadFilter();
    const g = c.createGain();
    o.type = type;
    o2.type = type;
    o.frequency.value = freq;
    o2.frequency.value = freq * 1.006;
    lp.type = 'lowpass';
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.12), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
    o.start(t); o2.start(t);
    o.stop(t + dur + 0.03); o2.stop(t + dur + 0.03);
  },
};

export const midiToFreq = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- Klänge für die Bibliothek der Klangschmiede ----------
// Feste Tonfolgen aus SFX, dazu das Schlagzeug als play-Einträge (when ist eine Zeit auf ctx).
export const sounds = {
  ...SFX,
  kick: { label: 'Kick', group: 'Schlagzeug', dur: 0.36, play: ({ ctx, dest, when }) => drums.kick(when, { ctx, dest }) },
  snare: { label: 'Snare', group: 'Schlagzeug', dur: 0.21, play: ({ ctx, dest, when }) => drums.snare(when, { ctx, dest }) },
  hat: { label: 'Hi-Hat', group: 'Schlagzeug', dur: 0.07, play: ({ ctx, dest, when }) => drums.hat(when, false, { ctx, dest }) },
  hatOpen: { label: 'Offene Hi-Hat', group: 'Schlagzeug', dur: 0.25, play: ({ ctx, dest, when }) => drums.hat(when, true, { ctx, dest }) },
  pluck: { label: 'Zupfen', group: 'Schlagzeug', dur: 0.32, play: ({ ctx, dest, when }) => drums.pluck(when, 220, {}, { ctx, dest }) },
};
