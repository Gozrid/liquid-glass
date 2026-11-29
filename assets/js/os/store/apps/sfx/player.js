// player.js — Klangschmiede: Wiedergabe gerechneter Klänge, Abhörweg, Vorschau-Raum, Entfernung, Pegel, Offline-Aufnahme
//
// Weg einer Stimme:  Quelle (rate) → [Tiefpass lp] → Pegel (gain, Ausblenden) ─┬→ Entfernung (Pegel + Tiefpass) → Summe
//                                                                              └→ Hallweg (send) → Raum (Faltung, ret) → Summe
// Summe → Lautstärke der App → Analyser der App (P.level) → Abhörweg:
//   'direct'  am Kompressor von fableOS vorbei, aber mit der Lautstärke des Systems → ctx.destination  (Vorgabe: hört den Klang, wie er ist)
//   'system'  über audio().out (Lautstärke + Kompressor des Systems, wie die Töne der Apps)
// Die Wiedergabe hängt nicht an sfx.enabled (Töne der Oberfläche), wohl aber an der Lautstärke des Systems.
//
// createPlayer({ ctx }) – ctx: eigener (z. B. Offline-)AudioContext für Prüfungen; dann führen beide Abhörwege zu ctx.destination.

import { audio, getVolume } from '../../../../core/audio.js';
import { bus } from '../../../bus.js';

const DEFAULT_REACH = 110;    // Hörweite, wenn keine angegeben ist (Gewehrschuss in Sperrzone)

/** Entfernungsmodell aus place() in shooter.js: nur Pegel und Tiefpass, keine Richtung. */
export function distanceModel(d, reach = DEFAULT_REACH) {
  if (!(d > 0)) return { vol: 1, fc: 0 };
  const r = reach > 0 ? reach : DEFAULT_REACH;
  const vol = Math.max(0, (1 - (0.4 * d) / r) / (1 + (d / (0.16 * r)) ** 2));
  const fc = Math.max(700, 18000 * Math.exp(-d / (0.35 * r)));
  return { vol, fc };
}

export function createPlayer({ ctx: own = null } = {}) {
  let G = null;                 // Knoten (erst bei Bedarf)
  let monitor = 'direct';
  let volume = 1;
  let dist = { d: 0, reach: DEFAULT_REACH };
  let room = null;              // { ir, ret, send }
  let disposed = false;
  const voices = new Set();
  const buffers = new WeakMap();   // { ch, sr } → AudioBuffer
  let last = null;              // jüngste Stimme (für position)

  const ctxOf = () => own || audio().ctx;
  const ramp = (param, v, tc = 0.015) => { const c = ctxOf(); param.cancelScheduledValues(c.currentTime); param.setTargetAtTime(v, c.currentTime, tc); };
  const set = (param, v) => { const c = ctxOf(); param.cancelScheduledValues(c.currentTime); param.setValueAtTime(v, c.currentTime); };

  function graph() {
    if (G) return G;
    const c = ctxOf();
    const distGain = c.createGain();
    const distLp = c.createBiquadFilter();
    distLp.type = 'lowpass';
    distLp.Q.value = 0.5;
    distLp.frequency.value = Math.min(20000, c.sampleRate / 2);
    const send = c.createGain();          // Sammelpunkt des Hallwegs (der Hall folgt der Entfernung nicht: ferne Klänge klingen halliger)
    const ret = c.createGain();
    const sum = c.createGain();
    const vol = c.createGain();
    const analyser = c.createAnalyser();
    analyser.fftSize = 2048;
    const sysVol = c.createGain();        // Lautstärke des Systems für den direkten Weg
    distLp.connect(sum);                  // der Tiefpass hängt nur bei Entfernung > 0 im Weg (direkt = unverfärbt)
    ret.connect(sum);
    sum.connect(vol);
    vol.connect(analyser);
    sysVol.connect(c.destination);
    G = { c, distGain, distLp, send, ret, sum, vol, analyser, sysVol, conv: null, lpOn: null, buf: new Float32Array(analyser.fftSize) };
    vol.gain.value = volume;
    sysVol.gain.value = own ? 1 : getVolume();
    applyDistance(true);
    applyRoom();
    route();
    return G;
  }

  function route() {
    if (!G) return;
    try { G.analyser.disconnect(); } catch { /* war nicht verbunden */ }
    if (own) G.analyser.connect(G.c.destination);
    else if (monitor === 'system') G.analyser.connect(audio().out);
    else G.analyser.connect(G.sysVol);
  }

  function applyDistance(now = false) {
    if (!G) return;
    const { vol, fc } = distanceModel(dist.d, dist.reach);
    const nyq = Math.min(20000, G.c.sampleRate / 2);
    const lpOn = fc > 0;
    if (lpOn !== G.lpOn) {
      G.distGain.connect(lpOn ? G.distLp : G.sum);
      if (G.lpOn !== null) { try { G.distGain.disconnect(lpOn ? G.sum : G.distLp); } catch { /* egal */ } }
      G.lpOn = lpOn;
    }
    const f = fc ? Math.min(fc, nyq) : nyq;
    if (now) { G.distGain.gain.value = vol; G.distLp.frequency.value = f; return; }
    // Spielt nichts, sofort setzen: Chromium führt eine Rampe erst weiter, wenn wieder Ton durch den Knoten geht –
    // der nächste Klang begänne sonst 60–100 ms lang mit dem alten Pegel.
    if (!voices.size) { set(G.distGain.gain, vol); set(G.distLp.frequency, f); return; }
    ramp(G.distGain.gain, vol, 0.03);
    ramp(G.distLp.frequency, f, 0.03);
  }

  function applyRoom() {
    if (!G) return;
    const old = G.conv;
    G.conv = null;
    if (room?.ir?.length) {
      const c = G.c;
      const [L, R = L] = room.ir;
      const ab = c.createBuffer(2, L.length, c.sampleRate);
      ab.copyToChannel(L instanceof Float32Array ? L : new Float32Array(L), 0);
      ab.copyToChannel(R instanceof Float32Array ? R : new Float32Array(R), 1);
      const conv = c.createConvolver();
      conv.normalize = false;
      conv.buffer = ab;
      G.send.connect(conv);
      conv.connect(G.ret);
      G.conv = conv;
      G.ret.gain.value = 10 ** ((room.ret || 0) / 20);
    }
    if (old) {
      try { G.send.disconnect(old); } catch { /* egal */ }
      setTimeout(() => { try { old.disconnect(); } catch { /* egal */ } }, 50);
    }
  }

  function bufferOf(src) {
    let ab = buffers.get(src);
    if (ab && ab._ctx === ctxOf()) return ab;
    const c = ctxOf();
    const ch = src.ch.length ? src.ch : [new Float32Array(1)];
    const len = Math.max(1, ch[0].length);
    ab = c.createBuffer(ch.length, len, src.sr || c.sampleRate);
    ch.forEach((d, i) => ab.copyToChannel(d instanceof Float32Array ? d : new Float32Array(d), i));
    ab._ctx = c;
    buffers.set(src, ab);
    return ab;
  }

  const offVol = own ? () => {} : bus.on('setting', (key) => { if (key === 'volume' && G) ramp(G.sysVol.gain, getVolume(), 0.02); });

  const P = {
    /** buf = { ch, sr } → Stimme { stop(fade), ended: Promise, playing }. */
    play(buf, { loop = false, gain = 1, rate = 1, lp = 0, send = null, onEnd } = {}) {
      if (disposed || !buf?.ch?.length) return null;
      const g = graph();
      const c = g.c;
      const ab = bufferOf(buf);
      const src = c.createBufferSource();
      src.buffer = ab;
      src.loop = !!loop;
      src.playbackRate.value = rate > 0 ? rate : 1;
      const amp = c.createGain();
      amp.gain.value = gain;
      let head = src;
      let filt = null;
      if (lp > 0) {
        filt = c.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.value = Math.min(lp, c.sampleRate / 2);
        filt.Q.value = 0.5;
        src.connect(filt);
        head = filt;
      }
      head.connect(amp);
      amp.connect(g.distGain);
      const level = send ?? room?.send ?? 0;
      let sendGain = null;
      if (level > 0) {
        sendGain = c.createGain();
        sendGain.gain.value = level;
        amp.connect(sendGain);
        sendGain.connect(g.send);
      }
      const t0 = c.currentTime + (own ? 0 : 0.005);
      let resolve;
      const v = {
        playing: true,
        ended: new Promise((r) => { resolve = r; }),
        start: t0, rate: src.playbackRate.value, len: ab.duration, loop: !!loop,
        stop(fade = 0.02) {
          if (!v.playing) return;
          const now = c.currentTime;
          const f = Math.max(0.002, fade || 0);
          amp.gain.cancelScheduledValues(now);
          amp.gain.setValueAtTime(amp.gain.value, now);
          amp.gain.linearRampToValueAtTime(0, now + f);
          try { src.stop(now + f + 0.005); } catch { /* schon beendet */ }
        },
      };
      src.onended = () => {
        if (!v.playing) return;
        v.playing = false;
        voices.delete(v);
        for (const n of [src, filt, amp, sendGain]) { try { n?.disconnect(); } catch { /* egal */ } }
        resolve();
        try { onEnd?.(); } catch (err) { console.error(err); }
      };
      src.start(t0);
      voices.add(v);
      last = v;
      return v;
    },
    /** Alles anhalten, was dieser Spieler spielt (mit kurzem Ausblenden). */
    stop(fade = 0.02) { for (const v of [...voices]) v.stop(fade); },
    playing: () => voices.size > 0,
    /** Stelle der jüngsten Stimme → { t, len } (Sekunden im Klang) oder null. */
    position() {
      if (!last?.playing) return null;
      const c = ctxOf();
      if (c.state !== 'running' && !own) return null;      // Ton gesperrt oder angehalten: keine Stelle (die Abspielmarke ruht)
      let t = Math.max(0, (c.currentTime - last.start) * last.rate);
      if (last.loop && last.len > 0) t %= last.len;
      return { t: Math.min(t, last.len), len: last.len };
    },
    setMonitor(mode) {
      monitor = mode === 'system' ? 'system' : 'direct';
      route();
    },
    getMonitor: () => monitor,
    setVolume(v) {
      volume = Math.max(0, Math.min(1, Number(v) || 0));
      if (G) ramp(G.vol.gain, volume, 0.02);
    },
    /** Vorschau-Raum: null oder { ir: [links, rechts] (in der Abtastrate des AudioContext), ret (dB), send (Vorgabe je Stimme) }. */
    setRoom(r) {
      room = r?.ir ? { ir: r.ir, ret: r.ret || 0, send: r.send ?? 0.3 } : null;
      applyRoom();
    },
    /** Entfernung in m (0 = direkt) bei Hörweite reach: Pegel und Tiefpass nach place() in shooter.js. */
    setDistance(d, reach = DEFAULT_REACH) {
      dist = { d: Math.max(0, Number(d) || 0), reach: reach > 0 ? reach : DEFAULT_REACH };
      applyDistance();
    },
    /** → { peak, rms } der Summe nach der Lautstärke der App. */
    level() {
      if (!G) return { peak: 0, rms: 0 };
      G.analyser.getFloatTimeDomainData(G.buf);
      let peak = 0, sq = 0;
      for (let i = 0; i < G.buf.length; i++) { const x = G.buf[i]; const a = x < 0 ? -x : x; if (a > peak) peak = a; sq += x * x; }
      return { peak, rms: Math.sqrt(sq / G.buf.length) };
    },
    /** Offline aufnehmen: fn({ ctx, dest, when: 0 }) baut Knoten; → Promise<{ ch, sr }>. */
    async capture(fn, dur, { sr = 48000, channels = 2 } = {}) {
      const len = Math.max(1, Math.ceil(dur * sr));
      const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const oc = new Off(channels, len, sr);
      await fn({ ctx: oc, dest: oc.destination, when: 0 });
      const out = await oc.startRendering();
      return { ch: Array.from({ length: out.numberOfChannels }, (_, i) => out.getChannelData(i).slice()), sr: out.sampleRate };
    },
    /** Der AudioContext (legt ihn an). */
    ctx: () => ctxOf(),
    /** Alles trennen; danach spielt der Spieler nichts mehr. */
    dispose() {
      if (disposed) return;
      disposed = true;
      offVol();
      for (const v of [...voices]) v.stop(0.015);
      const g = G;
      G = null;
      if (g) {
        const kill = () => { for (const n of [g.distGain, g.distLp, g.send, g.ret, g.sum, g.vol, g.analyser, g.sysVol, g.conv]) { try { n?.disconnect(); } catch { /* egal */ } } };
        if (own) kill(); else setTimeout(kill, 60);
      }
    },
    /** Für Prüfungen: Zahl der Stimmen und ob getrennt. */
    debug: () => ({ voices: voices.size, graph: !!G, disposed, monitor }),
  };
  return P;
}
