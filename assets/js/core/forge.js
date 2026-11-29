// forge.js — Klangschmiede: Rechenkern für Soundeffekte. Reines JS auf Float32Array, mono, 48 kHz – ohne DOM und ohne AudioContext,
// läuft also im Hauptfaden, im Worker und in Node. Stammt aus Sperrzone (shooter.js, Abschnitt 8a); das Spiel und die App „Klangschmiede“
// rechnen mit demselben Kern. Die Aufrufe des Bestands bleiben bis aufs letzte Bit unverändert (die Prüfsummen der Rezepte hängen daran).
// Alle Funktionen arbeiten an Ort und Stelle und geben das Feld zurück. Zeiten in Sekunden; nur die Abklingzeit
// der Resonanzen in K.modal steht in Millisekunden, so wie sie in den Tabellen des Plans geschrieben ist.

export const KSR = 48000;
/** Grundwellen wie im OscillatorNode: Fourier-Reihe bis unter Nyquist, Spitze auf 1 normiert (Gibbs-Überschwinger eingerechnet). */
const WAVE_K = { square: 4 / Math.PI / 1.1789, sawtooth: 2 / Math.PI / 1.1789, triangle: 8 / (Math.PI * Math.PI) };

export function forge(sr = KSR) {
  const K = { SR: sr };
  const at0 = (a, t) => Math.max(0, Math.min(a.length, Math.round((t || 0) * sr)));
  /** Zufallszahlen 0 … 1 – dieselbe Formel wie noiseSet. */
  K.rng = (seed) => { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
  K.buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * sr)));

  /** Füllt mit Rauschen: 'white' | 'pink' (Kellet) | 'brown' (geführte Summe). */
  K.noise = (a, rnd, color = 'white') => {
    if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < a.length; i++) {
        const w = rnd() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
        b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        a[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
      }
    } else if (color === 'brown') {
      let l = 0;
      for (let i = 0; i < a.length; i++) { l = (l + 0.02 * (rnd() * 2 - 1)) / 1.02; a[i] = l * 3.5; }
    } else for (let i = 0; i < a.length; i++) a[i] = rnd() * 2 - 1;
    return a;
  };

  /** Frequenz zur Zeit t (ab Beginn) bei exponentiellem Gleiten von f nach f2 über dur. */
  const glide = (f, f2, dur) => (f2 && f2 !== f && dur > 0 ? (t) => f * (f2 / f) ** Math.min(1, t / dur) : () => f);
  /** Hüllkurve wie die alten Klänge: 0,0001 → gain in attack, dann exponentiell auf 0,0001 bei dur, danach still. */
  function envOld(t, attack, dur, gain) {
    if (t >= dur) return 0;
    if (t < attack) return 0.0001 * (gain / 0.0001) ** (t / attack);
    return gain * (0.0001 / gain) ** ((t - attack) / Math.max(1e-6, dur - attack));
  }
  /** Eine Periode der Grundwelle bei Phase ph (Bogenmaß), bandbegrenzt bis kmax. */
  function wave(type, ph, kmax) {
    if (type === 'sine' || kmax < 2) return Math.sin(ph);
    const c2 = 2 * Math.cos(ph);
    let s0 = 0, s1 = Math.sin(ph), sum = 0;
    for (let k = 1; k <= kmax; k++) {
      if (type === 'square') { if (k & 1) sum += s1 / k; }
      else if (type === 'sawtooth') sum += (k & 1 ? s1 : -s1) / k;
      else if (k & 1) sum += ((k & 2) ? -s1 : s1) / (k * k);         // Dreieck: (−1)^((k−1)/2) / k²
      const s2 = c2 * s1 - s0; s0 = s1; s1 = s2;
    }
    return sum * WAVE_K[type];
  }

  /** Addiert einen Sinus; Frequenz gleitet exponentiell von f nach f2 (über dur). */
  K.sine = (a, { f = 440, f2 = 0, at = 0, dur = 0, gain = 1, phase = 0 } = {}) => {
    const i0 = at0(a, at), n = dur ? Math.min(a.length - i0, Math.round(dur * sr)) : a.length - i0, fr = glide(f, f2, dur || n / sr);
    let ph = phase;
    for (let i = 0; i < n; i++) { a[i0 + i] += gain * Math.sin(ph); ph += (2 * Math.PI * fr(i / sr)) / sr; }
    return a;
  };
  /** Addiert Sinus/Dreieck/Rechteck/Sägezahn mit Hüllkurve wie das alte osc(). */
  K.tone = (a, { type = 'sine', f = 440, f2 = 0, at = 0, dur = 0.1, gain = 0.3, attack = 0.003 } = {}) => {
    const i0 = at0(a, at), n = Math.min(a.length - i0, Math.round(dur * sr)), fr = glide(f, f2, dur);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, fq = fr(t), e = envOld(t, attack, dur, gain);
      a[i0 + i] += e * wave(type, ph, type === 'triangle' ? Math.min(31, Math.floor(sr * 0.45 / fq)) : Math.min(63, Math.floor(sr * 0.45 / fq)));
      ph += (2 * Math.PI * fq) / sr;
      if (ph > 2 * Math.PI) ph -= 2 * Math.PI;
    }
    return a;
  };

  /**
   * Biquad nach RBJ (Formeln wie BiquadFilterNode) über a[i0 … i0+n), Eckfrequenz gleitet exponentiell f → f2.
   * qlin ist die lineare Güte. Die Beiwerte werden alle 16 Abtastwerte neu berechnet.
   */
  function biquad(a, type, i0, n, f, f2, qlin) {
    const fr = glide(f, f2, n / sr);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) {
        const w0 = (2 * Math.PI * Math.min(fr(i / sr), sr * 0.49)) / sr, cw = Math.cos(w0), al = Math.sin(w0) / (2 * qlin), a0 = 1 + al;
        if (type === 'lowpass') { b0 = (1 - cw) / 2 / a0; b1 = (1 - cw) / a0; b2 = b0; }
        else if (type === 'highpass') { b0 = (1 + cw) / 2 / a0; b1 = -(1 + cw) / a0; b2 = b0; }
        else { b0 = al / a0; b1 = 0; b2 = -al / a0; }
        a1 = (-2 * cw) / a0; a2 = (1 - al) / a0;
      }
      const x = a[i0 + i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      a[i0 + i] = y;
    }
    return a;
  }
  const filt = (type) => (a, { f = 1000, f2 = 0, q = Math.SQRT1_2 } = {}) => biquad(a, type, 0, a.length, f, f2, q);
  K.lp = filt('lowpass');
  K.hp = filt('highpass');
  K.bp = filt('bandpass');

  /**
   * Addiert einen gefilterten Rauschstoß wie das alte burst(): Rauschen (rate < 1 macht es dunkler, wie die Abspielrate),
   * Filter mit gleitender Eckfrequenz, dann die alte Hüllkurve. q wie im BiquadFilterNode: bei Tief- und Hochpass in dB, beim Bandpass linear.
   */
  K.burst = (a, rnd, { type = 'lowpass', f = 2000, f2 = 0, q = 0.7, at = 0, dur = 0.1, gain = 0.5, attack = 0.001, rate = 1 } = {}) => {
    const i0 = at0(a, at), n = Math.min(a.length - i0, Math.round(dur * sr));
    if (n <= 0) return a;
    const seg = new Float32Array(n);
    let p = 0, v0 = rnd() * 2 - 1, v1 = rnd() * 2 - 1;
    for (let i = 0; i < n; i++) {
      seg[i] = v0 + (v1 - v0) * p;
      p += rate;
      while (p >= 1) { p -= 1; v0 = v1; v1 = rnd() * 2 - 1; }
    }
    biquad(seg, type, 0, n, f, f2, type === 'bandpass' ? q : 10 ** (q / 20));
    for (let i = 0; i < n; i++) a[i0 + i] += seg[i] * envOld(i / sr, attack, dur, gain);
    return a;
  };

  /** Multipliziert mit einer Hüllkurve aus Punkten [[t, pegel], …], exponentiell dazwischen. */
  K.env = (a, pts) => {
    const P = pts.map(([t, v]) => [t, Math.max(1e-5, v)]);
    let j = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      while (j < P.length - 1 && t >= P[j + 1][0]) j++;
      let v;
      if (t <= P[0][0]) v = P[0][1];
      else if (j >= P.length - 1) v = P[P.length - 1][1];
      else { const [ta, va] = P[j], [tb, vb] = P[j + 1]; v = va * (vb / va) ** ((t - ta) / Math.max(1e-9, tb - ta)); }
      a[i] *= v;
    }
    return a;
  };
  /** Multipliziert mit exp(−t/tau) ab at (davor still), linear eingeblendet über attack. */
  K.decay = (a, { at = 0, attack = 0, tau = 0.1 } = {}) => {
    const i0 = at0(a, at);
    for (let i = 0; i < i0; i++) a[i] = 0;
    for (let i = i0; i < a.length; i++) {
      const t = (i - i0) / sr;
      a[i] *= (attack > 0 && t < attack ? t / attack : 1) * Math.exp(-Math.max(0, t - attack) / tau);
    }
    return a;
  };
  /** Druckstoß nach Friedlander: gain·(1 − t/T)·exp(−b·t/T) für 0 ≤ t ≤ 4T. */
  K.friedlander = (a, { at = 0, T = 0.004, b = 1.2, gain = 1 } = {}) => {
    const i0 = at0(a, at), n = Math.min(a.length - i0, Math.round(4 * T * sr));
    for (let i = 0; i < n; i++) { const x = i / sr / T; a[i0 + i] += gain * (1 - x) * Math.exp(-b * x); }
    return a;
  };
  /** Klick: differenzierter Rauschstoß, quadratisch abfallend. */
  K.click = (a, rnd, { at = 0, dur = 0.002, gain = 1 } = {}) => {
    const i0 = at0(a, at), n = Math.min(a.length - i0, Math.max(2, Math.round(dur * sr)));
    let last = 0;
    for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1, k = 1 - i / n; a[i0 + i] += gain * 0.5 * (w - last) * k * k; last = w; }
    return a;
  };
  /** Sättigung: a = tanh(a·k) / tanh(k). */
  K.drive = (a, k = 1) => {
    const d = Math.tanh(k);
    for (let i = 0; i < a.length; i++) a[i] = Math.tanh(a[i] * k) / d;
    return a;
  };
  /** Addiert abklingende Sinustöne: modes = [[Hz, tau in ms, Pegel], …]. */
  K.modal = (a, { at = 0, modes = [] } = {}) => {
    const i0 = at0(a, at);
    for (const [f, tauMs, g] of modes) {
      const tau = tauMs / 1000, n = Math.min(a.length - i0, Math.round(tau * 7 * sr)), w = (2 * Math.PI * f) / sr, k = Math.exp(-1 / (tau * sr));
      let e = g;
      for (let i = 0; i < n; i++) { a[i0 + i] += e * Math.sin(w * i); e *= k; }
    }
    return a;
  };
  /** Gezupfte Saite (Karplus-Strong): klingt mit tau (s) ab; bright 0 … 1 macht den Anschlag heller. */
  K.pluck = (a, rnd, { at = 0, f = 220, tau = 0.5, bright = 0.5, gain = 1 } = {}) => {
    const i0 = at0(a, at), N = Math.max(2, Math.round(sr / f)), line = new Float32Array(N), g = Math.exp(-1 / (f * tau));
    let lp = 0;
    for (let i = 0; i < N; i++) { lp += (rnd() * 2 - 1 - lp) * (0.15 + 0.85 * bright); line[i] = lp; }
    for (let i = 0, p = 0; i0 + i < a.length; i++) {
      const q = (p + 1) % N, y = line[p];
      a[i0 + i] += gain * y;
      line[p] = g * 0.5 * (y + line[q]);
      p = q;
    }
    return a;
  };
  /** Kammfilter mit Rückkopplung; damp 0 … 1 macht die Wiederholungen dunkler. */
  K.comb = (a, { delay = 0.02, fb = 0.5, damp = 0 } = {}) => {
    const D = Math.max(1, Math.round(delay * sr));
    let s = 0;
    for (let i = D; i < a.length; i++) { s = (1 - damp) * a[i - D] + damp * s; a[i] += fb * s; }
    return a;
  };
  /** Mischt quelle ab at in ziel. */
  K.mix = (dst, src, { at = 0, gain = 1 } = {}) => {
    const i0 = at0(dst, at), n = Math.min(src.length, dst.length - i0);
    for (let i = 0; i < n; i++) dst[i0 + i] += src[i] * gain;
    return dst;
  };
  /** Ein- und Ausblenden (Kosinus) an den Rändern. */
  K.fade = (a, { inT = 0, outT = 0 } = {}) => {
    const ni = Math.min(a.length, Math.round(inT * sr)), no = Math.min(a.length, Math.round(outT * sr));
    for (let i = 0; i < ni; i++) a[i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / ni);
    for (let i = 0; i < no; i++) a[a.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / no);
    return a;
  };
  K.peak = (a) => { let p = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > p) p = v; } return p; };
  K.rms = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * a[i]; return Math.sqrt(s / (a.length || 1)); };
  K.norm = (a, peak = 1) => { const p = K.peak(a); if (p > 0) { const k = peak / p; for (let i = 0; i < a.length; i++) a[i] *= k; } return a; };
  /** Gleichanteil entfernen: zieht den Mittelwert mit einer Hann-Glocke gewichtet ab (die Ränder bleiben unberührt). */
  K.dc = (a) => {
    const n = a.length;
    let s = 0, w = 0;
    for (let i = 0; i < n; i++) { s += a[i]; const h = Math.sin((Math.PI * i) / n); w += h * h; }
    if (!w) return a;
    const c = s / w;
    for (let i = 0; i < n; i++) { const h = Math.sin((Math.PI * i) / n); a[i] -= c * h * h; }
    return a;
  };
  // ------------------------------------------------------------------------
  // Erweiterung für die App „Klangschmiede“ (Vertrag 7.1). Der Bestand oben bleibt unberührt; alles Neue arbeitet ebenfalls an Ort und
  // Stelle, gibt das Feld zurück und rechnet ohne Math.random – Zufall nur über rnd bzw. die Saat.
  // ------------------------------------------------------------------------
  const TAU2 = 2 * Math.PI, NYQ = 0.45 * sr;
  /** Frequenzverlauf f → f2 über g s (danach f2), exponentiell oder linear; f2 = 0: fest. Exponentiell nur bei f, f2 > 0. */
  const sweep = (f, f2, g, lin) => {
    if (!f2 || f2 === f || !(g > 0)) return () => f;
    if (lin || f <= 0 || f2 <= 0) return (t) => f + (f2 - f) * Math.min(1, t / g);
    return (t) => f * (f2 / f) ** Math.min(1, t / g);
  };

  /**
   * Bandbegrenzte Grundwelle wie wave() (Fourier-Reihe, Spitze über WAVE_K normiert), aber mit weichem Rand: Oberton k zählt mit dem Gewicht
   * min(1, (0,45·sr − e_k) / (0,05·sr)), e_k = k·fq – mit FM die Bandbreite nach Bessel e_k = k·fq + (kβ + 2 + 3·∛(kβ))·fmod.
   * So treten Obertöne beim Gleiten stetig ein und aus (kein Knacken, keine Spiegelung). Grundton (k = 1) immer voll.
   * 'pulse': 0,5·(Säge(ph) − Säge(ph2)) in einem Durchlauf (zwei Rekursionen sin(kφ)).
   */
  const BAND = 0.05 * sr;
  function blWave(type, ph, cap, fq, fmod, beta, ph2 = 0) {
    if (type === 'sine') return Math.sin(ph);
    const pulse = type === 'pulse', c2 = 2 * Math.cos(ph), d2 = pulse ? 2 * Math.cos(ph2) : 0;
    let s0 = 0, s1 = Math.sin(ph), r0 = 0, r1 = pulse ? Math.sin(ph2) : 0, sum = 0;
    for (let k = 1; k <= cap; k++) {
      const e = k * fq + (beta ? (k * beta + 2 + 3 * Math.cbrt(k * beta)) * fmod : 0);
      if (k > 1 && e >= NYQ) break;
      const g = k === 1 ? 1 : Math.min(1, (NYQ - e) / BAND);
      if (type === 'square') { if (k & 1) sum += (g * s1) / k; }
      else if (type === 'sawtooth') sum += (g * (k & 1 ? s1 : -s1)) / k;
      else if (pulse) { sum += (g * (k & 1 ? s1 - r1 : r1 - s1)) / k; const r2 = d2 * r1 - r0; r0 = r1; r1 = r2; }   // Säge(φ) − Säge(φ2)
      else if (k & 1) sum += (g * ((k & 2) ? -s1 : s1)) / (k * k);     // Dreieck: (−1)^((k−1)/2) / k²
      const s2 = c2 * s1 - s0; s0 = s1; s1 = s2;
    }
    return pulse ? 0.5 * sum * WAVE_K.sawtooth : sum * WAVE_K[type];
  }
  /**
   * Addiert einen bandbegrenzten Oszillator ohne Hüllkurve (Phasen-Akkumulator, Grundwelle aus blWave).
   * Momentanfrequenz fq(t) = sweep(t)·(1 + vib·sin(2π·vibF·t)); Ausgang gain·w(φ + β·e(t)·sin φm) mit φm bei fq·fmRatio,
   * β = fm·e(t), e(t) = exp(−t/fmTau) (fmTau 0: e = 1). phase in Perioden (0 … 1). pulse = 0,5·(Säge(φ) − Säge(φ + 2π·duty)).
   * Obertöne wie in K.tone bis 0,45·sr (Dreieck höchstens 31, sonst 63), am Rand weich. FM: β wird notfalls so verkleinert, dass die
   * Bandbreite des Grundtons fq + (β + 2 + 3·∛β)·fmod unter 0,45·sr bleibt. Liegt schon fq über 0,45·sr, blendet der Ton bis 0,5·sr aus.
   */
  K.osc = (a, { type = 'sine', f = 440, f2 = 0, lin = false, glide = 0, at = 0, dur = 0, gain = 1, phase = 0, duty = 0.5, vib = 0, vibF = 6, fm = 0, fmRatio = 2, fmTau = 0 } = {}) => {
    const i0 = at0(a, at), n = dur ? Math.min(a.length - i0, Math.round(dur * sr)) : a.length - i0;
    const ty = WAVE_K[type] || type === 'pulse' ? type : 'sine';     // Unbekanntes: Sinus
    const fr = sweep(f, f2, glide || n / sr, lin), cap = ty === 'triangle' ? 31 : ty === 'sine' ? 1 : 63;
    const dph = TAU2 * Math.min(0.995, Math.max(0.005, duty)), fmr = Math.abs(fmRatio);
    let ph = TAU2 * (phase - Math.floor(phase)), pm = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, fq = Math.abs(fr(t) * (vib ? 1 + vib * Math.sin(TAU2 * vibF * t) : 1)), fmod = fq * fmr;
      let beta = fm ? Math.abs(fm) * (fmTau > 0 ? Math.exp(-t / fmTau) : 1) : 0;
      if (beta) {
        const M = fmod > 0 ? (NYQ - fq) / fmod - 2 : 0;                 // erlaubt: β + 3·∛β ≤ M (vorsichtig gelöst)
        if (beta + 3 * Math.cbrt(beta) > M) beta = M > 0 ? Math.max(0, M - 3 * Math.cbrt(M)) : 0;
      }
      const p = beta ? ph + beta * Math.sin(pm) : ph, fadeHi = fq > NYQ ? Math.max(0, (0.5 * sr - fq) / BAND) : 1;
      a[i0 + i] += gain * fadeHi * blWave(ty, p, cap, fq, fmod, beta, p + dph);
      ph += (TAU2 * fq) / sr; if (ph >= TAU2) ph -= TAU2 * Math.floor(ph / TAU2);
      if (fm) { pm += (TAU2 * fmod) / sr; if (pm >= TAU2) pm -= TAU2 * Math.floor(pm / TAU2); }
    }
    return a;
  };
  /** N-Welle (Überschallknall): von +gain linear nach −gain über dur. */
  K.nwave = (a, { at = 0, dur = 0.00025, gain = 1 } = {}) => {
    const i0 = at0(a, at), n = Math.min(a.length - i0, Math.max(1, Math.round(dur * sr)));
    for (let i = 0; i < n; i++) a[i0 + i] += gain * (n > 1 ? 1 - (2 * i) / (n - 1) : 1);
    return a;
  };
  /**
   * Körner wie grains() in shooter.js: n kurze Bandpass-Rauschstöße (Mitte f0 … f1 logarithmisch, Länge d0 … d1 s, Güte q) zwischen t0 und t1,
   * Einsatz t0 + (t1 − t0)·rnd()^dens, Pegel gain·(0,5 + 0,5·rnd())·(1 − 0,7·Anteil der Zeit). Gleiche Zufallsfolge wie das Original.
   */
  K.grains = (a, rnd, { n = 20, t0 = 0, t1 = 0.3, f0 = 1500, f1 = 5000, d0 = 0.004, d1 = 0.01, q = 2.5, gain = 1, dens = 1 } = {}) => {
    for (let i = 0; i < n; i++) {
      const at = t0 + (t1 - t0) * rnd() ** dens, d = d0 + (d1 - d0) * rnd(), x = K.noise(K.buf(d), rnd, 'white');
      K.bp(x, { f: f0 * (f1 / f0) ** rnd(), q });
      K.fade(x, { inT: d * 0.2, outT: d * 0.6 });
      K.mix(a, K.norm(x, gain * (0.5 + 0.5 * rnd()) * (1 - 0.7 * ((at - t0) / Math.max(1e-3, t1 - t0)))), { at });
    }
    return a;
  };

  /**
   * Weitere Biquads nach RBJ (Audio-EQ-Cookbook, wie BiquadFilterNode): notch, peaking, lowshelf, highshelf (Flanke S = 1).
   * A = 10^(db/40), w0 = 2π·f/sr, α = sin w0 / (2q) bzw. bei den Kuhschwänzen sin w0 / 2 · √2. Eckfrequenz gleitet exponentiell f → f2,
   * Beiwerte alle 16 Abtastwerte neu.
   */
  function biquad2(a, type, f, f2, q, db) {
    const n = a.length, fr = glide(Math.max(1, f), f2 > 0 ? f2 : 0, n / sr), A = 10 ** (db / 40), sA = Math.sqrt(A), ql = Math.max(1e-3, q);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
    for (let i = 0; i < n; i++) {
      if ((i & 15) === 0) {
        const w0 = (TAU2 * Math.min(fr(i / sr), sr * 0.49)) / sr, cw = Math.cos(w0), sw = Math.sin(w0);
        let c0, c1, c2, d0, d1, d2;
        if (type === 'notch') { const al = sw / (2 * ql); c0 = 1; c1 = -2 * cw; c2 = 1; d0 = 1 + al; d1 = -2 * cw; d2 = 1 - al; }
        else if (type === 'peaking') { const al = sw / (2 * ql); c0 = 1 + al * A; c1 = -2 * cw; c2 = 1 - al * A; d0 = 1 + al / A; d1 = -2 * cw; d2 = 1 - al / A; }
        else {
          const al2 = 2 * sA * (sw / 2) * Math.SQRT2, s = type === 'lowshelf' ? 1 : -1;     // highshelf: cw mit umgekehrtem Vorzeichen
          c0 = A * ((A + 1) - s * (A - 1) * cw + al2); c1 = s * 2 * A * ((A - 1) - s * (A + 1) * cw); c2 = A * ((A + 1) - s * (A - 1) * cw - al2);
          d0 = (A + 1) + s * (A - 1) * cw + al2; d1 = -s * 2 * ((A - 1) + s * (A + 1) * cw); d2 = (A + 1) + s * (A - 1) * cw - al2;
        }
        b0 = c0 / d0; b1 = c1 / d0; b2 = c2 / d0; a1 = d1 / d0; a2 = d2 / d0;
      }
      const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      a[i] = y;
    }
    return a;
  }
  K.notch = (a, { f = 1000, f2 = 0, q = 4 } = {}) => biquad2(a, 'notch', f, f2, q, 0);
  K.bell = (a, { f = 1000, q = 1, db = 6 } = {}) => biquad2(a, 'peaking', f, 0, q, db);
  K.loShelf = (a, { f = 200, db = 6 } = {}) => biquad2(a, 'lowshelf', f, 0, 1, db);
  K.hiShelf = (a, { f = 4000, db = 6 } = {}) => biquad2(a, 'highshelf', f, 0, 1, db);

  /** Hüllkurve: linear auf 1 in att, dann sus + (1 − sus)·exp(−t/(dec/4)), die letzten rel s mal einem Kosinus von 1 auf 0. */
  K.adsr = (a, { att = 0.002, dec = 0.08, sus = 0, rel = 0.02 } = {}) => {
    const n = a.length, na = Math.min(n, Math.round(att * sr)), tau = Math.max(1e-6, dec / 4), nr = Math.min(n, Math.round(rel * sr));
    for (let i = 0; i < n; i++) a[i] *= i < na ? i / na : sus + (1 - sus) * Math.exp(-(i - na) / sr / tau);
    for (let i = 0; i < nr; i++) a[n - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / nr);
    return a;
  };
  /** Wellenfaltung: a = sin(a·k·π/2). */
  K.fold = (a, k = 1.5) => { const c = (k * Math.PI) / 2; for (let i = 0; i < a.length; i++) a[i] = Math.sin(a[i] * c); return a; };
  /**
   * Bitbrecher: Schritt 2/2^bits (mittig, Stille bleibt still), auf ±1 begrenzt; jeder Wert gilt down Abtastwerte lang
   * (neuer Wert, sobald floor(i/down) wechselt – down darf gebrochen sein).
   */
  K.crush = (a, { bits = 8, down = 4 } = {}) => {
    const st = 2 / 2 ** Math.max(1, bits), dn = Math.max(1, down);
    let last = -1, h = 0;
    for (let i = 0; i < a.length; i++) {
      const k = Math.floor(i / dn);
      if (k !== last) { last = k; h = Math.max(-1, Math.min(1, Math.round(a[i] / st) * st)); }
      a[i] = h;
    }
    return a;
  };
  /** Hart begrenzen auf ±level. */
  K.clip = (a, level = 0.6) => { const l = Math.abs(level); for (let i = 0; i < a.length; i++) a[i] = Math.max(-l, Math.min(l, a[i])); return a; };
  /** Pegel (linearer Faktor). */
  K.gain = (a, g = 1) => { for (let i = 0; i < a.length; i++) a[i] *= g; return a; };
  /** Rückwärts. */
  K.reverse = (a) => a.reverse();
  /** Mit Faktor k neu abtasten (linear interpoliert): a[i] = alt(i·k); Länge bleibt, was hinter dem Ende liegt, wird still. */
  K.speed = (a, k = 1) => {
    if (k === 1) return a;
    const src = Float32Array.from(a), n = a.length, kk = Math.max(1e-3, k);
    for (let i = 0; i < n; i++) {
      const x = i * kk, j = Math.floor(x), fr = x - j;
      a[i] = j + 1 < n ? src[j] + (src[j + 1] - src[j]) * fr : j < n && fr === 0 ? src[j] : 0;
    }
    return a;
  };

  /**
   * Echo-Schleife: S[i] = W[i − D] (D = time·sr, bei lp > 0 durch einen Tiefpass 1. Ordnung, c = 1 − exp(−2π·lp/sr)),
   * W = Eingang + fb·S, Ausgang = Eingang + mix·S. Die erste Wiederholung liegt genau D Abtastwerte hinter dem Original.
   */
  K.delay = (a, { time = 0.18, fb = 0.35, mix = 0.3, lp = 0 } = {}) => {
    const D = Math.max(1, Math.round(time * sr)), line = new Float32Array(D), c = lp > 0 ? 1 - Math.exp((-TAU2 * Math.min(lp, sr * 0.49)) / sr) : 1;
    let p = 0, s = 0;
    for (let i = 0; i < a.length; i++) {
      let d = line[p];
      if (lp > 0) d = s += c * (d - s);
      const x = a[i];
      line[p] = x + fb * d;
      a[i] = x + mix * d;
      if (++p === D) p = 0;
    }
    return a;
  };
  /** Einzelne Kopien [Zeit s, dB], optional aus einer tiefpassgefilterten Kopie – wie echoes() in shooter.js. */
  K.echo = (a, { taps = [[0.14, -6], [0.26, -10]], lp = 0 } = {}) => {
    const src = Float32Array.from(a);
    if (lp > 0) K.lp(src, { f: lp });
    for (const [t, db] of taps) K.mix(a, src, { at: t, gain: 10 ** (db / 20) });
    return a;
  };
  /**
   * Chorus: Verzögerung d(t) = delay + depth·sin(2π·rate·t) (mindestens ein Abtastwert), linear interpoliert aus W = Eingang + fb·Nass;
   * Ausgang = (1 − mix)·Eingang + mix·Nass.
   */
  K.chorus = (a, { rate = 0.8, depth = 0.003, delay = 0.012, fb = 0, mix = 0.5 } = {}) => {
    const n = a.length, W = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = Math.max(1, (delay + depth * Math.sin((TAU2 * rate * i) / sr)) * sr), x = i - d, j = Math.floor(x), fr = x - j;
      const wet = (j >= 0 ? W[j] : 0) * (1 - fr) + (j + 1 >= 0 ? W[j + 1] : 0) * fr, dry = a[i];
      W[i] = dry + fb * wet;
      a[i] = (1 - mix) * dry + mix * wet;
    }
    return a;
  };

  /**
   * Tremolo: Faktor 1 − depth·(1 − s)/2 mit s = cos(2π·f·t) ('sine') oder s = clamp(3·cos(2π·f·t), −1, 1) ('square', Trapez ohne Knacken);
   * beginnt also bei vollem Pegel und pendelt zwischen 1 − depth und 1.
   */
  K.trem = (a, { f = 8, depth = 0.5, shape = 'sine' } = {}) => {
    for (let i = 0; i < a.length; i++) {
      const c = Math.cos((TAU2 * f * i) / sr), s = shape === 'square' ? Math.max(-1, Math.min(1, 3 * c)) : c;
      a[i] *= 1 - (depth * (1 - s)) / 2;
    }
    return a;
  };
  /** Ringmodulator: a·((1 − mix) + mix·sin φ), Trägerfrequenz gleitet exponentiell f → f2 über die ganze Länge. */
  K.ring = (a, { f = 300, f2 = 0, mix = 1 } = {}) => {
    const fr = glide(f, f2, a.length / sr);
    let ph = 0;
    for (let i = 0; i < a.length; i++) {
      a[i] *= 1 - mix + mix * Math.sin(ph);
      ph += (TAU2 * fr(i / sr)) / sr; if (ph >= TAU2) ph -= TAU2 * Math.floor(ph / TAU2);
    }
    return a;
  };
  /**
   * Flattern: Faktor 1 − depth·r(t), r ein geglättetes Zufallssignal 0 … 1 mit rate Stützstellen je s (alle Werte vorab aus rnd,
   * dazwischen weich nach 3x² − 2x³).
   */
  K.flutter = (a, rnd, { rate = 12, depth = 0.4 } = {}) => {
    const n = a.length, step = sr / Math.max(1e-3, rate), m = Math.ceil(n / step) + 2, P = new Float32Array(m);
    for (let k = 0; k < m; k++) P[k] = rnd();
    for (let i = 0; i < n; i++) {
      const x = i / step, k = Math.floor(x), u = x - k, s = u * u * (3 - 2 * u);
      a[i] *= 1 - depth * (P[k] + (P[k + 1] - P[k]) * s);
    }
    return a;
  };

  /**
   * Kompressor mit Spitzenmessung: Hüllkurve e folgt |x| (Angriff attack, Rückkehr release, je exp(−1/(t·sr))), Pegel L = 20·log10 e;
   * über thr wird um (L − thr)·(1 − 1/ratio) dB abgesenkt, danach makeup dB dazu.
   */
  K.comp = (a, { thr = -18, ratio = 4, attack = 0.003, release = 0.08, makeup = 0 } = {}) => {
    const ca = attack > 0 ? Math.exp(-1 / (attack * sr)) : 0, cr = release > 0 ? Math.exp(-1 / (release * sr)) : 0, r = 1 - 1 / Math.max(1, ratio);
    let e = 0;
    for (let i = 0; i < a.length; i++) {
      const x = Math.abs(a[i]);
      e = x > e ? ca * e + (1 - ca) * x : cr * e + (1 - cr) * x;
      const over = e > 0 ? 20 * Math.log10(e) - thr : -1;
      a[i] *= 10 ** (((over > 0 ? -over * r : 0) + makeup) / 20);
    }
    return a;
  };
  /**
   * Begrenzer mit sofortigem Angriff: Faktor g springt auf ceil/|x|, sobald das nötig ist, und kehrt mit release zu 1 zurück.
   * Danach auf den größten Float32-Wert ≤ ceil geklemmt (Rundung beim Speichern) – das Ergebnis überschreitet ceil nie.
   */
  K.limit = (a, { ceil = 0.98, release = 0.05 } = {}) => {
    const cr = release > 0 ? Math.exp(-1 / (release * sr)) : 0, c = Math.abs(ceil), f32 = new Float32Array([c]);
    if (f32[0] > c) new Uint32Array(f32.buffer)[0]--;
    const top = f32[0];
    let g = 1;
    for (let i = 0; i < a.length; i++) {
      const x = Math.abs(a[i]), want = x > c ? c / x : 1;
      g = want < g ? want : want + (g - want) * cr;
      a[i] = Math.max(-top, Math.min(top, a[i] * g));
    }
    return a;
  };

  /**
   * Stereo-Raumantwort nach dem Verfahren von raumAntwortGen in shooter.js: dünnes Impulsrauschen ±1 (Dichte dens[0] → dens[1] je s,
   * exponentiell über len) mal exp(−t/tau), tau = rt/6,91, gefiltert (bp: Hoch- und Tiefpass, sonst Tiefpass lp[0] → lp[1]), Flatterecho comb
   * [links s, rechts s, Rückkopplung], Blenden, Energie 1 je Kanal; dazu frühe Echos [ms, dB] (spread: links und rechts versetzt, s; earlyLp:
   * eigener Tiefpass). Zufall je Kanal aus K.rng(seed + c). Mit seed = hashStr('raum.<zone>') und den Zahlen aus RAUM entsteht genau die IR des Spiels.
   */
  K.room = ({ len = 1, dens = [2000, 2000], rt = 0.8, bp, lp = [6000, 3000], early = [], earlyLp = 0, spread = 0, comb = null, seed = 1 } = {}) => {
    const tau = Math.max(1e-4, rt) / 6.91, ch = [];
    const shape = (x) => { if (bp) { K.hp(x, { f: bp[0] }); K.lp(x, { f: bp[1] }); } else K.lp(x, { f: lp[0], f2: lp[1] }); return x; };
    for (let c = 0; c < 2; c++) {
      const rnd = K.rng((seed >>> 0) + c), x = K.buf(len), n = x.length;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        if (rnd() < (dens[0] * (dens[1] / dens[0]) ** (t / len)) / sr) x[i] = (rnd() < 0.5 ? -1 : 1) * Math.exp(-t / tau);
      }
      shape(x);
      if (comb) K.comb(x, { delay: comb[c], fb: comb[2], damp: 0.2 });
      K.fade(x, { inT: 0.002, outT: Math.min(0.1, len * 0.2) });
      const e = Math.sqrt(x.reduce((q, v) => q + v * v, 0)) || 1;
      for (let i = 0; i < n; i++) x[i] /= e;
      if (early && early.length) {
        const ea = K.buf(len);
        early.forEach(([ms, db], j) => {
          const i = Math.round((ms / 1000 + (spread ? (c ? 1 : -1) * (j % 2 ? -1 : 1) * spread : 0)) * sr);
          if (i >= 0 && i < n) ea[i] += 10 ** (db / 20);
        });
        if (earlyLp) K.lp(ea, { f: earlyLp }); else shape(ea);
        K.mix(x, ea);
      }
      ch.push(x);
    }
    return ch;
  };
  /**
   * Faltung: a += mix·(a ⊛ ir), auf die Länge von a gekürzt. Über eine FFT der Länge 2^⌈log2(|a| + |ir'| − 1)⌉ (ir' = ir, höchstens |a| lang –
   * spätere Teile erreichen das Feld nicht); beide reellen Folgen in einer komplexen FFT: z = a + i·ir, A[k] = (Z[k] + Z*[N−k])/2,
   * I[k] = (Z[k] − Z*[N−k])/(2i), danach A·I zurück.
   */
  K.convolve = (a, ir, { mix = 1 } = {}) => {
    const la = a.length, li = Math.min(ir.length, la);
    if (!la || !li || !mix) return a;
    let N = 1;
    while (N < la + li - 1) N <<= 1;
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < la; i++) re[i] = a[i];
    for (let i = 0; i < li; i++) im[i] = ir[i];
    fft(re, im);
    const pr = new Float64Array(N), pi = new Float64Array(N);
    for (let k = 0; k < N; k++) {
      const j = (N - k) & (N - 1), zr = re[k], zi = im[k], cr = re[j], ci = -im[j];
      const ar = (zr + cr) / 2, ai = (zi + ci) / 2, br = (zi - ci) / 2, bi = -(zr - cr) / 2;     // B = (Z − Z*)/(2i)
      pr[k] = ar * br - ai * bi; pi[k] = ar * bi + ai * br;
    }
    fft(pr, pi, true);
    for (let i = 0; i < la; i++) a[i] += mix * pr[i];
    return a;
  };

  /**
   * Streuung der Variante v von n. Variante 0 ist genau der eingestellte Klang (fk = tk = gk = 1). Für v > 0 mit r = K.rng(seed + v):
   * dev(i) = clamp((±⌈i/2⌉ / max(1, ⌈(n−1)/2⌉))·0,8 + (r() − 0,5)·0,4, −1, 1) (+ bei ungeradem i), fk = 1 + pitch·dev(v),
   * tk = 1 + time·dev(v mod (n−1) + 1), gk = 10^(gain·dev((v+1) mod (n−1) + 1) / 20) (bei n < 3 alle mit dev(v)).
   * rng(salt) = K.rng(hashStr(salt) ^ (seed + v + 1)·2654435761) – eigener Zufall je Schicht, unabhängig von der Reihenfolge.
   */
  K.variant = (seed, v, n, { pitch = 0, time = 0, gain = 0 } = {}) => {
    const sd = seed >>> 0, rng = (salt) => K.rng((hashStr(String(salt)) ^ Math.imul((sd + v + 1) >>> 0, 2654435761)) >>> 0);
    if (!v) return { fk: 1, tk: 1, gk: 1, rng };
    const r = K.rng((sd + v) >>> 0), half = Math.max(1, Math.ceil((n - 1) / 2));
    const dev = (i) => Math.max(-1, Math.min(1, (((i % 2 ? 1 : -1) * Math.ceil(i / 2)) / half) * 0.8 + (r() - 0.5) * 0.4));
    const fk = 1 + pitch * dev(v), tk = 1 + time * dev(n < 3 ? v : (v % (n - 1)) + 1), gk = 10 ** ((gain * dev(n < 3 ? v : ((v + 1) % (n - 1)) + 1)) / 20);
    return { fk, tk, gk, rng };
  };
  /** Mischt src ab at in out: out ein Feld (wie K.mix) oder [links, rechts] mit gleicher Leistung – links cos((pan+1)·π/4), rechts sin(…). */
  K.place = (out, src, { at = 0, gain = 1, pan = 0 } = {}) => {
    if (!Array.isArray(out)) return K.mix(out, src, { at, gain });
    const w = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
    K.mix(out[0], src, { at, gain: gain * Math.cos(w) });
    if (out[1]) K.mix(out[1], src, { at, gain: gain * Math.sin(w) });
    return out;
  };
  return K;
}

/** Prüfsumme FNV-1a über die Zeichen (wie klangHash in shooter.js), uint32 – Saaten aus Namen. */
export const hashStr = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };

/**
 * FFT an Ort und Stelle (Radix 2, Cooley-Tukey mit Bitumkehr) über re, im (Länge Zweierpotenz).
 * Vorwärts X[k] = Σ x[n]·e^(−2πi·kn/N); inverse = true rechnet mit e^(+2πi·kn/N) und teilt durch N.
 * Drehfaktoren aus einer Tafel cos/sin(2πk/N) (genauer als fortlaufendes Drehen bei langen Feldern).
 */
export function fft(re, im, inverse = false) {
  const n = re.length;
  if (n & (n - 1)) throw new RangeError('fft: Länge muss eine Zweierpotenz sein');
  if (n < 2) return re;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const half = n >> 1, cs = new Float64Array(half), sn = new Float64Array(half), sg = inverse ? 1 : -1;
  for (let k = 0; k < half; k++) { cs[k] = Math.cos((2 * Math.PI * k) / n); sn[k] = sg * Math.sin((2 * Math.PI * k) / n); }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0, w = 0; k < h; k++, w += step) {
        const a = i + k, b = a + h, cr = cs[w], ci = sn[w], xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  return re;
}
