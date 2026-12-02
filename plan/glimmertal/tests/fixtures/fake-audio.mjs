// fake-audio.mjs — Glimmertal-Prüfungen: kleiner Ersatz für einen AudioContext in Node (Paket 2T, technik.md 11.6).
// Er erzeugt keinen Ton. Er zählt angelegte Knoten, merkt sich Verbindungen, Start- und Stoppzeiten der Quellen und alle
// Automationen der Pegel. currentTime stellt die Prüfung selbst vor (ctx.advance(s) oder ctx.currentTime = …).
//
// fakeAudioContext({ sampleRate = 48000, state = 'suspended' }) → ctx
//   ctx.created   { gain, bufferSource, stereoPanner, biquadFilter, waveShaper, buffer }  Zähler je Art
//   ctx.sources   alle Quellen in Anlegereihenfolge: { buffer, loop, started, stopped, connected: [Knoten…] }
//   ctx.closed    wahr nach close()
//   valueAt(param, t) → Wert eines Pegels zur Zeit t aus seinen Automationen (setValueAtTime, linearRamp…, setTargetAtTime)

function param(init = 0) {
  let base = init;
  return {
    get value() { return base; },
    set value(v) { base = v; },
    events: [],
    setValueAtTime(v, t) { this.events.push({ type: 'set', v, t }); return this; },
    linearRampToValueAtTime(v, t) { this.events.push({ type: 'linear', v, t }); return this; },
    exponentialRampToValueAtTime(v, t) { this.events.push({ type: 'linear', v, t }); return this; },
    setTargetAtTime(v, t, c) { this.events.push({ type: 'target', v, t, c }); return this; },
    cancelScheduledValues(t) { this.events = this.events.filter((e) => e.t < t); return this; },
  };
}

/** Wert eines Pegels zur Zeit t (vereinfachte Web-Audio-Regeln, genug für Prüfungen). Ohne Automation: value. */
export function valueAt(p, t) {
  const ev = p.events.map((e, i) => ({ ...e, i })).sort((a, b) => a.t - b.t || a.i - b.i);
  let v = p.value, tv = 0;
  for (let k = 0; k < ev.length; k++) {
    const e = ev[k];
    if (e.t > t) {
      if (e.type === 'linear') return v + ((e.v - v) * (t - tv)) / Math.max(1e-9, e.t - tv);
      break;
    }
    if (e.type === 'target') {
      const end = Math.min(t, k + 1 < ev.length ? ev[k + 1].t : Infinity);
      v = e.v + (v - e.v) * Math.exp(-(end - e.t) / Math.max(1e-9, e.c));
      tv = end;
    } else { v = e.v; tv = e.t; }
  }
  return v;
}

export function fakeAudioContext({ sampleRate = 48000, state = 'suspended' } = {}) {
  const created = { gain: 0, bufferSource: 0, stereoPanner: 0, biquadFilter: 0, waveShaper: 0, buffer: 0 };
  const node = (kind, extra = {}) => {
    created[kind] += 1;
    return {
      kind, connected: [], disconnected: 0,
      connect(dest) { this.connected.push(dest); return dest; },
      disconnect() { this.disconnected += 1; this.connected = []; },
      ...extra,
    };
  };
  const ctx = {
    sampleRate, state, currentTime: 0, closed: false, created, sources: [],
    destination: { kind: 'destination', connected: [], connect() {}, disconnect() {} },
    advance(s) { this.currentTime += s; return this.currentTime; },
    createGain() { return node('gain', { gain: param(1) }); },
    createStereoPanner() { return node('stereoPanner', { pan: param(0) }); },
    createBiquadFilter() { return node('biquadFilter', { type: 'lowpass', frequency: param(350), Q: param(1) }); },
    createWaveShaper() { return node('waveShaper', { curve: null, oversample: 'none' }); },
    createBuffer(channels, length, sr) {
      created.buffer += 1;
      const data = Array.from({ length: channels }, () => new Float32Array(length));
      return { numberOfChannels: channels, length, sampleRate: sr, duration: length / sr, getChannelData: (c) => data[c] };
    },
    createBufferSource() {
      const src = node('bufferSource', {
        buffer: null, loop: false, playbackRate: param(1), started: null, stopped: null, onended: null,
        start(t = 0) { if (this.started !== null) throw new Error('InvalidStateError: start zweimal'); this.started = t; },
        stop(t = 0) { if (this.started === null) throw new Error('InvalidStateError: stop vor start'); this.stopped = t; },
      });
      ctx.sources.push(src);
      return src;
    },
    resume() { if (this.state !== 'closed') this.state = 'running'; return Promise.resolve(); },
    suspend() { if (this.state !== 'closed') this.state = 'suspended'; return Promise.resolve(); },
    close() { this.state = 'closed'; this.closed = true; return Promise.resolve(); },
  };
  return ctx;
}
