// dsp.js — Analyse für die Klangschmiede: FFT, Spektrogramm, Spektrum, Wellenform-Spitzen, Messwerte, Vergleich
//
// Rein: kein DOM, kein window, keine Importe. Läuft im Hauptfaden, im Worker und in Node.
//
// Pegel in dB beziehen sich auf den Vollaussteuerungswert 1 (dBFS). Ein Sinus mit Spitze 1 erscheint im
// Spektrogramm und im Spektrum mit 0 dB in seiner Linie (Amplituden-Normierung über die Fenstersumme).
// Stille ergibt DB_FLOOR (−200 dB) statt −Infinity, damit Differenzen und JSON nie NaN bzw. null werden.

export const DB_FLOOR = -200;
const LOG10 = Math.LN10;
/** Linearer Wert → dB (20·log10), Stille → DB_FLOOR. */
export const toDb = (v) => (v > 1e-10 ? (20 * Math.log(v)) / LOG10 : DB_FLOOR);

// ---------------------------------------------------------------------------
// FFT (Radix 2, an Ort und Stelle)
// ---------------------------------------------------------------------------
const tables = new Map();
function table(n) {
  let t = tables.get(n);
  if (t) return t;
  const bits = Math.round(Math.log2(n));
  const rev = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let r = 0;
    for (let b = 0, x = i; b < bits; b++, x >>= 1) r = (r << 1) | (x & 1);
    rev[i] = r;
  }
  const cos = new Float64Array(n >> 1), sin = new Float64Array(n >> 1);
  for (let i = 0; i < n >> 1; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  t = { rev, cos, sin };
  tables.set(n, t);
  return t;
}

/**
 * Diskrete Fourier-Transformation an Ort und Stelle: X[k] = Σ x[j]·e^(−2πi·jk/n).
 * re, im: gleich lange Felder (Float64Array oder Float32Array), Länge Zweierpotenz.
 * inverse = true rechnet die Rücktransformation (mit 1/n).
 */
export function fft(re, im, inverse = false) {
  const n = re.length;
  if (n <= 1) return;
  if (n & (n - 1)) throw new RangeError('fft: Länge muss eine Zweierpotenz sein');
  const { rev, cos, sin } = table(n);
  for (let i = 0; i < n; i++) {
    const j = rev[i];
    if (j > i) {
      let t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const sg = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0, ti = 0; k < half; k++, ti += step) {
        const wr = cos[ti], wi = sg * sin[ti];
        const a = start + k, b = a + half;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

const hanns = new Map();
/** Hann-Fenster der Länge n (periodisch, für überlappende Rahmen). */
function hann(n) {
  let w = hanns.get(n);
  if (!w) {
    w = new Float64Array(n);
    for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n);
    if (hanns.size > 16) hanns.clear();
    hanns.set(n, w);
  }
  return w;
}
const pow2 = (n) => 2 ** Math.max(1, Math.round(Math.log2(Math.max(2, n))));

// ---------------------------------------------------------------------------
// Spektrogramm und Spektrum
// ---------------------------------------------------------------------------
/**
 * Kurzzeit-Spektrum (Hann). Rahmen i beginnt bei i·hop; frames = ceil((n − size) / hop) + 1 (mindestens 1),
 * was über das Ende reicht, gilt als null. bins = size/2 + 1, Linie k bei k·sr/size Hz.
 * → { frames, bins, data: Float32Array (dB, frames × bins, Zeile je Rahmen), size, hop, sr }
 */
export function spectrogram(x, sr, { size = 1024, hop = 256 } = {}) {
  size = pow2(size);
  hop = Math.max(1, Math.round(hop));
  const n = x.length;
  const frames = n > size ? Math.ceil((n - size) / hop) + 1 : 1;
  const bins = (size >> 1) + 1;
  const data = new Float32Array(frames * bins);
  const w = hann(size);
  let wsum = 0;
  for (let i = 0; i < size; i++) wsum += w[i];
  const scale = 2 / wsum;
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let f = 0; f < frames; f++) {
    const o = f * hop;
    const m = Math.min(size, n - o);
    for (let i = 0; i < m; i++) re[i] = x[o + i] * w[i];
    re.fill(0, Math.max(0, m));
    im.fill(0);
    fft(re, im);
    const row = f * bins;
    for (let k = 0; k < bins; k++) {
      const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]) * (k === 0 || k === bins - 1 ? scale / 2 : scale);
      data[row + k] = mag > 1e-10 ? (20 * Math.log(mag)) / LOG10 : DB_FLOOR;
    }
  }
  return { frames, bins, data, size, hop, sr };
}

/**
 * Gemittelte Leistung je Linie (Hann, 50 % Überlappung), über alle Kanäle summiert.
 * Kürzer als size: ein Rahmen mit einem Hann-Fenster über die tatsächliche Länge, mit Nullen aufgefüllt.
 * Normiert so, dass ein Sinus mit Spitze 1 in seiner Linie die Leistung 1 hat. → Float64Array (size/2 + 1)
 */
function powerSpectrum(chs, size) {
  const bins = (size >> 1) + 1;
  const out = new Float64Array(bins);
  const re = new Float64Array(size), im = new Float64Array(size);
  const n = chs[0]?.length || 0;
  if (!n) return out;
  const wl = Math.min(size, n);
  const w = hann(wl);
  let wsum = 0;
  for (let i = 0; i < wl; i++) wsum += w[i];
  const scale = 2 / wsum;
  const hop = wl >> 1 || 1;
  const frames = n > wl ? Math.ceil((n - wl) / hop) + 1 : 1;
  for (const x of chs) {
    for (let f = 0; f < frames; f++) {
      // Der letzte Rahmen endet bündig am Feldende: ein abgeschnittener Rahmen würde Energie in die Höhen schmieren
      const o = Math.min(f * hop, n - wl);
      for (let i = 0; i < wl; i++) re[i] = x[o + i] * w[i];
      re.fill(0, wl);
      im.fill(0);
      fft(re, im);
      for (let k = 0; k < bins; k++) {
        const s = k === 0 || k === bins - 1 ? scale / 2 : scale;
        out[k] += (re[k] * re[k] + im[k] * im[k]) * s * s;
      }
    }
  }
  for (let k = 0; k < bins; k++) out[k] /= frames;
  return out;
}

/** Mittleres Spektrum (Hann, 50 % Überlappung, Leistung gemittelt) → Float32Array dB je Linie (size/2 + 1), Linie k bei k·sr/size. */
export function spectrum(x, sr, { size = 4096 } = {}) {
  size = pow2(size);
  const chs = Array.isArray(x) ? x : [x];
  const p = powerSpectrum(chs, size);
  const out = new Float32Array(p.length);
  for (let k = 0; k < p.length; k++) out[k] = p[k] > 1e-20 ? (10 * Math.log(p[k] / chs.length)) / LOG10 : DB_FLOOR;
  return out;
}

/** Kleinster und größter Wert je Spalte (Spalte c umfasst [floor(c·n/columns), floor((c+1)·n/columns)), mindestens einen Wert). */
export function peaks(x, columns) {
  columns = Math.max(1, Math.floor(columns));
  const min = new Float32Array(columns), max = new Float32Array(columns);
  const n = x.length;
  if (!n) return { min, max };
  for (let c = 0; c < columns; c++) {
    const a = Math.min(n - 1, Math.floor((c * n) / columns));
    const b = Math.max(a + 1, Math.min(n, Math.floor(((c + 1) * n) / columns)));
    let lo = x[a], hi = x[a];
    for (let i = a + 1; i < b; i++) { const v = x[i]; if (v < lo) lo = v; else if (v > hi) hi = v; }
    min[c] = lo; max[c] = hi;
  }
  return { min, max };
}

// ---------------------------------------------------------------------------
// Lautheit nach ITU-R BS.1770 (K-Bewertung, ohne Tor)
// ---------------------------------------------------------------------------
/** Koeffizienten der beiden Biquads der K-Bewertung für eine beliebige Abtastrate (Herleitung wie in BS.1770 / libebur128). */
function kWeights(sr) {
  // Stufe 1: Höhenkuhschwanz (Kopf-Modell), Stufe 2: Hochpass (RLB)
  let f0 = 1681.974450955533, G = 3.999843853973347, Q = 0.7071752369554196;
  let K = Math.tan((Math.PI * f0) / sr);
  const Vh = 10 ** (G / 20), Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const s1 = {
    b0: (Vh + (Vb * K) / Q + K * K) / a0, b1: (2 * (K * K - Vh)) / a0, b2: (Vh - (Vb * K) / Q + K * K) / a0,
    a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0,
  };
  f0 = 38.13547087602444; Q = 0.5003270373238773;
  K = Math.tan((Math.PI * f0) / sr);
  a0 = 1 + K / Q + K * K;
  const s2 = { b0: 1, b1: -2, b2: 1, a1: (2 * (K * K - 1)) / a0, a2: (1 - K / Q + K * K) / a0 };
  return [s1, s2];
}
/** Mittlere Leistung eines Kanals nach K-Bewertung. */
function kPower(x, sr) {
  const [s1, s2] = kWeights(sr);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0, sum = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const y = s1.b0 * v + s1.b1 * x1 + s1.b2 * x2 - s1.a1 * y1 - s1.a2 * y2;
    x2 = x1; x1 = v;
    const z = s2.b0 * y + s2.b1 * y1 + s2.b2 * y2 - s2.a1 * z1 - s2.a2 * z2;
    y2 = y1; y1 = y;
    z2 = z1; z1 = z;
    sum += z * z;
  }
  return x.length ? sum / x.length : 0;
}

// ---------------------------------------------------------------------------
// Messwerte
// ---------------------------------------------------------------------------
const asChannels = (ch) => (ch instanceof Float32Array || ch instanceof Float64Array ? [ch] : ch?.ch ? ch.ch : ch || []);

/**
 * Messwerte eines Klangs. ch: [Float32Array, …] (auch ein einzelnes Feld oder { ch }).
 * → { dur, peak, peakDb, rms, rmsDb, lufs, crest, dc, centroid, bands: { low, mid, high }, tailDb, attackMs, clipped, audible }
 *   dur      Länge des Felds in s
 *   peak     größter Betrag über alle Kanäle; peakDb in dBFS
 *   rms      Effektivwert über alle Kanäle und die ganze Länge; rmsDb in dBFS
 *   lufs     Lautheit nach BS.1770 (K-Bewertung, Summe der Kanäle, ohne Tor)
 *   crest    peakDb − rmsDb (dB)
 *   dc       Mittelwert des Kanals mit dem größten Gleichanteil (mit Vorzeichen)
 *   centroid spektraler Schwerpunkt in Hz (Betragsspektrum, gemittelt)
 *   bands    Energieanteile unter 150 Hz, 150–2000 Hz, über 2000 Hz (Summe 1; Stille: alle 0)
 *   tailDb   Spitze der letzten 5 ms in dBFS
 *   attackMs Zeit bis zum ersten Wert ab 90 % der Spitze in ms
 *   clipped  Zahl der Werte mit Betrag ab 0,999
 *   audible  Zeit bis zum letzten Wert über Spitze − 60 dB in s (hörbare Länge, für compare)
 */
export function measure(ch, sr) {
  const chs = asChannels(ch);
  const n = chs[0]?.length || 0;
  const dur = n / sr;
  let peak = 0, sq = 0, clipped = 0, dc = 0;
  for (const x of chs) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      const v = x[i], a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      if (a >= 0.999) clipped++;
      sq += v * v; s += v;
    }
    const m = n ? s / n : 0;
    if (Math.abs(m) > Math.abs(dc)) dc = m;
  }
  const total = n * chs.length;
  const rms = total ? Math.sqrt(sq / total) : 0;
  // Ende, Anstieg, hörbare Länge
  const tailN = Math.min(n, Math.max(1, Math.round(0.005 * sr)));
  let tail = 0, attack = -1, last = -1;
  const thrA = 0.9 * peak, thrE = peak * 1e-3;
  for (const x of chs) {
    for (let i = n - tailN; i < n; i++) { const a = Math.abs(x[i]); if (a > tail) tail = a; }
    if (peak > 0) {
      for (let i = 0; i < n; i++) if (Math.abs(x[i]) >= thrA) { if (attack < 0 || i < attack) attack = i; break; }
      for (let i = n - 1; i > last; i--) if (Math.abs(x[i]) > thrE) { last = i; break; }
    }
  }
  // Lautheit
  let kp = 0;
  for (const x of chs) kp += kPower(x, sr);
  const lufs = kp > 1e-20 ? -0.691 + (10 * Math.log(kp)) / LOG10 : DB_FLOOR;
  // Spektrum: Schwerpunkt und Bänder
  const size = 4096, p = powerSpectrum(chs, size);
  let num = 0, den = 0, eL = 0, eM = 0, eH = 0;
  for (let k = 0; k < p.length; k++) {
    const f = (k * sr) / size, mag = Math.sqrt(p[k]);
    num += f * mag; den += mag;
    if (f < 150) eL += p[k]; else if (f <= 2000) eM += p[k]; else eH += p[k];
  }
  const eT = eL + eM + eH;
  const peakDb = toDb(peak), rmsDb = toDb(rms);
  return {
    dur, peak, peakDb, rms, rmsDb, lufs,
    crest: peak > 0 ? peakDb - rmsDb : 0,
    dc,
    centroid: den > 0 ? num / den : 0,
    bands: eT > 0 ? { low: eL / eT, mid: eM / eT, high: eH / eT } : { low: 0, mid: 0, high: 0 },
    tailDb: toDb(tail),
    attackMs: attack < 0 ? 0 : (attack / sr) * 1000,
    clipped,
    audible: last < 0 ? 0 : (last + 1) / sr,
  };
}

/**
 * Maße zweier Klänge gegeneinander, jeweils b bezogen auf a. a, b: Kanäle ([Float32Array, …], ein Feld, { ch, sr })
 * oder fertige Ergebnisse von measure.
 * → { dDur, rDur, centroidRatio, dBands: { low, mid, high }, dLufs }
 *   dDur  Unterschied der hörbaren Länge (audible) in s; rDur deren Verhältnis b/a
 *   centroidRatio  Schwerpunkt b / a; dBands  Anteile b − a; dLufs  Lautheit b − a (LU)
 */
export function compare(a, b, sr) {
  const ma = a && 'centroid' in a && 'bands' in a ? a : measure(a, a?.sr || sr);
  const mb = b && 'centroid' in b && 'bands' in b ? b : measure(b, b?.sr || sr);
  return {
    dDur: mb.audible - ma.audible,
    rDur: ma.audible > 0 ? mb.audible / ma.audible : (mb.audible > 0 ? Infinity : 1),
    centroidRatio: ma.centroid > 0 ? mb.centroid / ma.centroid : (mb.centroid > 0 ? Infinity : 1),
    dBands: { low: mb.bands.low - ma.bands.low, mid: mb.bands.mid - ma.bands.mid, high: mb.bands.high - ma.bands.high },
    dLufs: mb.lufs - ma.lufs,
  };
}
