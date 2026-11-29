// wav.js — WAV schreiben und lesen, Abtastrate umrechnen, ZIP ohne Verdichtung, Data-URL, CRC-32
//
// Rein: kein DOM, kein window, keine Importe. Läuft im Hauptfaden, im Worker und in Node.
// Ganzzahlige Formate skalieren mit 2^(bits−1) (16 Bit: ±32768) und begrenzen auf den größten Wert; das Lesen teilt
// durch dieselbe Zahl, so geht ein Wert unter 1 ohne Verlust hin und zurück (bis auf die Rundung).

const asBytes = (b) => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : null);
const asChannels = (ch) => (ch instanceof Float32Array || ch instanceof Float64Array ? [ch] : ch);

/** Feste Zufallsfolge für das Dithern: gleiche Eingabe, gleiche Datei. */
function mulberry(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Schreibt eine WAV-Datei. ch: [Float32Array, …] (ein Feld je Kanal, gleich lang; ein einzelnes Feld = mono).
 * bits 16 | 24 (PCM, Format 1) oder 32 (Gleitkomma, Format 3). dither: dreieckiges Rauschen von ±1 LSB vor dem Runden (nur 16/24 Bit).
 * Kopf: RIFF/WAVE, fmt mit 16 Bytes, data. → Uint8Array
 */
export function encodeWav(ch, sr, { bits = 16, dither = true } = {}) {
  ch = asChannels(ch);
  if (![16, 24, 32].includes(bits)) throw new RangeError('encodeWav: bits muss 16, 24 oder 32 sein');
  const nc = ch.length, n = ch[0]?.length || 0, bps = bits / 8, block = nc * bps;
  const dataLen = n * block, pad = dataLen & 1;
  const out = new Uint8Array(44 + dataLen + pad);
  const dv = new DataView(out.buffer);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + dataLen + pad, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true);
  dv.setUint16(20, bits === 32 ? 3 : 1, true); dv.setUint16(22, nc, true);
  dv.setUint32(24, sr, true); dv.setUint32(28, sr * block, true);
  dv.setUint16(32, block, true); dv.setUint16(34, bits, true);
  str(36, 'data'); dv.setUint32(40, dataLen, true);
  let o = 44;
  if (bits === 32) {
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++, o += 4) dv.setFloat32(o, ch[c][i], true);
    return out;
  }
  const full = bits === 16 ? 32768 : 8388608, top = full - 1;
  const r = dither ? mulberry(0x5eed + nc * 7919 + n) : null;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < nc; c++) {
      let v = ch[c][i] * full;
      if (r) v += r() - r();
      v = Math.round(v);
      if (v > top) v = top; else if (v < -full) v = -full; else if (v !== v) v = 0;
      if (bits === 16) { dv.setInt16(o, v, true); o += 2; }
      else { out[o] = v & 255; out[o + 1] = (v >> 8) & 255; out[o + 2] = (v >> 16) & 255; o += 3; }
    }
  }
  return out;
}

/**
 * Liest eine WAV-Datei (RIFF/WAVE): PCM 8/16/24/32 Bit, Gleitkomma 32/64 Bit, auch WAVE_FORMAT_EXTENSIBLE.
 * bytes: Uint8Array, ArrayBuffer oder ein anderes typisiertes Feld. → { ch: [Float32Array, …], sr }. Wirft bei unlesbaren Dateien.
 */
export function decodeWav(bytes) {
  const b = asBytes(bytes);
  if (!b || b.length < 12) throw new TypeError('decodeWav: keine WAV-Datei');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const tag = (o) => String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new TypeError('decodeWav: kein RIFF/WAVE');
  let fmt = null, data = null, o = 12;
  while (o + 8 <= b.length) {
    const id = tag(o), len = dv.getUint32(o + 4, true), body = o + 8;
    if (id === 'fmt ') {
      let format = dv.getUint16(body, true);
      const bits = dv.getUint16(body + 14, true);
      if (format === 0xfffe && len >= 40) format = dv.getUint16(body + 24, true); // Unterformat aus der GUID
      fmt = { format, nc: dv.getUint16(body + 2, true), sr: dv.getUint32(body + 4, true), block: dv.getUint16(body + 12, true), bits };
    } else if (id === 'data') {
      data = { o: body, len: Math.min(len, b.length - body) }; // abgeschnittene Dateien: lesen, was da ist
    }
    o = body + len + (len & 1);
  }
  if (!fmt || !data) throw new TypeError('decodeWav: fmt oder data fehlt');
  const { format, nc, sr, bits } = fmt;
  const bps = bits >> 3, block = fmt.block || nc * bps;
  if (!nc || !bps) throw new TypeError('decodeWav: ungültiger Kopf');
  const n = Math.floor(data.len / block);
  const ch = Array.from({ length: nc }, () => new Float32Array(n));
  let read;
  if (format === 3 && bits === 32) read = (p) => dv.getFloat32(p, true);
  else if (format === 3 && bits === 64) read = (p) => dv.getFloat64(p, true);
  else if (format === 1 && bits === 16) read = (p) => dv.getInt16(p, true) / 32768;
  else if (format === 1 && bits === 24) read = (p) => ((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16)) << 8 >> 8) / 8388608;
  else if (format === 1 && bits === 32) read = (p) => dv.getInt32(p, true) / 2147483648;
  else if (format === 1 && bits === 8) read = (p) => (b[p] - 128) / 128;
  else throw new TypeError(`decodeWav: Format ${format} mit ${bits} Bit wird nicht unterstützt`);
  for (let i = 0, p = data.o; i < n; i++, p += block) for (let c = 0; c < nc; c++) ch[c][i] = read(p + c * bps);
  return { ch, sr };
}

// ---------------------------------------------------------------------------
// Abtastrate umrechnen: gefenstertes sinc (Kaiser), Kern als Tabelle
// ---------------------------------------------------------------------------
const STOP_DB = 90;          // Sperrdämpfung des Kaiser-Fensters
const PASS = 0.4535;         // Durchlass bis 0,4535 · kleinere Rate (20 kHz bei 44,1 kHz)
const PHASES = 512;          // Stützstellen je Abtastwert in der Tabelle
const kernels = new Map();
function besselI0(x) {
  let s = 1, t = 1;
  for (let k = 1; k < 50; k++) { t *= (x / (2 * k)) ** 2; s += t; if (t < 1e-17 * s) break; }
  return s;
}
/** Kern für eine Grenzfrequenz fc und Übergangsbreite df (beide in Schwingungen je Eingangswert). */
function kernel(fc, df) {
  const key = `${fc.toFixed(9)}|${df.toFixed(9)}`;
  let k = kernels.get(key);
  if (k) return k;
  const beta = 0.1102 * (STOP_DB - 8.7);
  const hw = Math.ceil((STOP_DB - 7.95) / (2.285 * 2 * Math.PI * df) / 2);
  const len = hw * PHASES + 2, tab = new Float64Array(len), i0b = besselI0(beta);
  for (let i = 0; i < len; i++) {
    const u = i / PHASES;
    if (u >= hw) { tab[i] = 0; continue; }
    const x = 2 * fc * u, sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    const r = u / hw, win = besselI0(beta * Math.sqrt(1 - r * r)) / i0b;
    tab[i] = 2 * fc * sinc * win;
  }
  k = { hw, tab };
  if (kernels.size > 8) kernels.clear();
  kernels.set(key, k);
  return k;
}

/**
 * Rechnet x von der Rate from auf die Rate to um (gefenstertes sinc, Kaiser β ≈ 9, Sperrdämpfung 90 dB).
 * Durchlass bis 0,4535 · min(from, to), Sperrbereich ab 0,5 · min(from, to). Länge round(n · to / from). → Float32Array
 */
export function resample(x, from, to) {
  if (from === to) return Float32Array.from(x);
  const n = x.length, m = Math.round((n * to) / from);
  const out = new Float32Array(m);
  const lo = Math.min(from, to);
  const fc = ((PASS + 0.5) / 2) * (lo / from), df = (0.5 - PASS) * (lo / from);
  const { hw, tab } = kernel(fc, df);
  const step = from / to;
  for (let j = 0; j < m; j++) {
    const t = j * step;
    const k0 = Math.max(0, Math.ceil(t - hw)), k1 = Math.min(n - 1, Math.floor(t + hw));
    let s = 0;
    for (let k = k0; k <= k1; k++) {
      let u = (t - k) * PHASES;
      if (u < 0) u = -u;
      const i = u | 0, f = u - i;
      s += x[k] * (tab[i] + (tab[i + 1] - tab[i]) * f);
    }
    out[j] = s;
  }
  return out;
}

// ---------------------------------------------------------------------------
// CRC-32, ZIP, Base64
// ---------------------------------------------------------------------------
let crcTab = null;
/** CRC-32 (IEEE 802.3, wie in ZIP und PNG). bytes: Uint8Array oder Zeichenkette (UTF-8). → uint32 */
export function crc32(bytes) {
  if (typeof bytes === 'string') bytes = new TextEncoder().encode(bytes);
  bytes = asBytes(bytes);
  if (!crcTab) {
    crcTab = new Uint32Array(256);
    for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcTab[i] = c >>> 0; }
  }
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTab[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Packt Dateien in ein ZIP-Archiv ohne Verdichtung (Methode 0), mit CRC-32 und UTF-8-Namen (Bit 11).
 * files: [{ name, data: Uint8Array | Zeichenkette, date? }] → Uint8Array
 */
export function zip(files) {
  const enc = new TextEncoder();
  const items = files.map((f) => {
    const data = typeof f.data === 'string' ? enc.encode(f.data) : asBytes(f.data);
    const d = f.date instanceof Date ? f.date : new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((Math.max(1980, d.getFullYear()) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { name: enc.encode(String(f.name)), data, crc: crc32(data), time, date };
  });
  let size = 22;
  for (const it of items) size += 30 + it.name.length + it.data.length + 46 + it.name.length;
  const out = new Uint8Array(size), dv = new DataView(out.buffer);
  let o = 0;
  const u16 = (v) => { dv.setUint16(o, v, true); o += 2; }, u32 = (v) => { dv.setUint32(o, v >>> 0, true); o += 4; };
  for (const it of items) {
    it.offset = o;
    u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(it.time); u16(it.date);
    u32(it.crc); u32(it.data.length); u32(it.data.length); u16(it.name.length); u16(0);
    out.set(it.name, o); o += it.name.length;
    out.set(it.data, o); o += it.data.length;
  }
  const cd = o;
  for (const it of items) {
    u32(0x02014b50); u16(20); u16(20); u16(0x0800); u16(0); u16(it.time); u16(it.date);
    u32(it.crc); u32(it.data.length); u32(it.data.length); u16(it.name.length); u16(0); u16(0);
    u16(0); u16(0); u32(0); u32(it.offset);
    out.set(it.name, o); o += it.name.length;
  }
  const cdLen = o - cd;
  u32(0x06054b50); u16(0); u16(0); u16(items.length); u16(items.length); u32(cdLen); u32(cd); u16(0);
  return out;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Bytes als Data-URL (base64), z. B. toDataUrl(encodeWav(…), 'audio/wav'). */
export function toDataUrl(bytes, mime = 'application/octet-stream') {
  const b = asBytes(bytes), n = b.length, parts = [];
  let s = '';
  for (let i = 0; i < n; i += 3) {
    const v = (b[i] << 16) | ((i + 1 < n ? b[i + 1] : 0) << 8) | (i + 2 < n ? b[i + 2] : 0);
    s += B64[(v >> 18) & 63] + B64[(v >> 12) & 63] + (i + 1 < n ? B64[(v >> 6) & 63] : '=') + (i + 2 < n ? B64[v & 63] : '=');
    if (s.length >= 16384) { parts.push(s); s = ''; }
  }
  parts.push(s);
  return `data:${mime};base64,${parts.join('')}`;
}
