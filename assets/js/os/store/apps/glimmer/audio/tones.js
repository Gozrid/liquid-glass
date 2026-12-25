// tones.js — Glimmertal: Warteschlange für alles, was der Ton rechnet. Ein Worker für Musik, Klänge und Stimmen. Vertrag: technik.md 11.6.
//
// createTones({ createWorker, timeout }) → tones
//     createWorker  () → Worker-ähnliches Objekt wie in render/renderer.js, Vorgabe der Modul-Worker tone-worker.js. Er entsteht mit dem
//                   ersten Auftrag, also nach der ersten Eingabe. Startet er nicht, stirbt er oder schweigt er länger als timeout ms,
//                   rechnet der Hauptfaden, höchstens einen Auftrag je setTimeout-Scheibe.
//   tones.ask(job, rank, done) → ticket           job siehe tone-worker.js. done(data) mit Float32Array, bei einem Fehler done(null).
//                                                 Nie sofort, immer in einem späteren Aufruf. rank: wer zuerst drankommt
//                   'say' gesprochener Satz · 'next' erste Phrase eines neuen Stücks, folgender Satz · 'later' nächste Phrase ·
//                   'stock' Vorrat der Ereignisklänge
//   tones.cancel(ticket) → boolean                nimmt einen wartenden Auftrag zurück. false: er wird schon gerechnet oder ist fertig
//   tones.stats() → { mode: 'idle' | 'worker' | 'main', why, waiting, done, errors, slices }     slices: im Hauptfaden gerechnet
//   tones.dispose()                               danach meldet sich kein Auftrag mehr
//
// Beim Worker liegt immer nur ein Auftrag. So wartet ein Satz höchstens einen Ton lang, auch wenn viele Töne anstehen.

import { renderJob } from './tone-render.js';

const RANKS = ['say', 'next', 'later', 'stock'];
const defaultWorker = () => new Worker(new URL('./tone-worker.js', import.meta.url), { type: 'module' });
const GRACE = 1500;                     // zweite Frist: Nach einem Standbild oder Ruhezustand läuft die erste zugleich mit der Antwort ab
const SLICE = 16;                       // ms zwischen zwei Aufträgen im Hauptfaden, damit dazwischen ein Bild entsteht

export function createTones({ createWorker = defaultWorker, timeout = 6000 } = {}) {
  let worker = null, mode = 'idle', why = null, disposed = false;
  let queue = [], active = null, watch = 0, slice = 0;
  let nextTicket = 1, done = 0, errors = 0, slices = 0;

  /** Nächster Auftrag: kleinster Rang, darin der älteste. */
  function take() {
    let best = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].rank < queue[best].rank) best = i;
    return queue.splice(best, 1)[0];
  }
  function finish(item, data, error = null) {
    if (error === null) done += 1; else { errors += 1; console.warn(`[glimmer] Ton gescheitert: ${error}`); }
    try { item.done(data); } catch (err) { console.error('[glimmer] Ton', err); }
  }
  const guard = (ms, late) => { clearTimeout(watch); watch = setTimeout(late, ms); };

  function start() {
    try {
      worker = createWorker();
      if (!worker || typeof worker.postMessage !== 'function') throw new Error('kein Worker');
      worker.onmessage = (e) => onAnswer(e.data);
      worker.onerror = (e) => { e?.preventDefault?.(); fallback('Worker lädt nicht'); };
      worker.onmessageerror = () => fallback('Worker-Nachricht unlesbar');
      mode = 'worker';
    } catch (err) { fallback(String(err?.message || err)); }
  }
  function fallback(reason) {
    if (disposed || mode === 'main') return;
    clearTimeout(watch);
    try { worker?.terminate?.(); } catch { /* egal */ }
    worker = null;
    mode = 'main';
    why = reason;
    if (active) { queue.unshift(active); active = null; }
    pump();
  }
  function onAnswer(msg) {
    if (disposed || !active || msg?.ticket !== active.ticket) return;
    const item = active;
    active = null;
    clearTimeout(watch);
    finish(item, msg.type === 'tone' ? msg.data : null, msg.type === 'tone' ? null : msg.error);
    pump();
  }
  function pump() {
    if (disposed || active || !queue.length) return;
    if (mode === 'idle') start();
    if (mode === 'main') { slice ||= setTimeout(runSlice, SLICE); return; }
    if (active || !queue.length) return;
    active = take();
    try { worker.postMessage({ ticket: active.ticket, ...active.job }); } catch (err) { fallback(String(err?.message || err)); return; }
    const silent = () => fallback('Worker antwortet nicht');
    guard(timeout, () => guard(GRACE, silent));
  }
  function runSlice() {
    slice = 0;
    if (disposed || !queue.length) return;
    const item = take();
    let data = null, error = null;
    slices += 1;
    try { data = renderJob(item.job); } catch (err) { error = String(err?.message || err); }
    finish(item, data, error);
    pump();
  }

  return {
    ask(job, rank, fn) {
      if (disposed) return 0;
      const ticket = nextTicket++;
      queue.push({ ticket, job, rank: RANKS.indexOf(rank), done: fn });
      pump();
      return ticket;
    },
    cancel(ticket) {
      const at = queue.findIndex((item) => item.ticket === ticket);
      if (at < 0) return false;
      queue.splice(at, 1);
      return true;
    },
    stats: () => ({ mode, why, waiting: queue.length + (active ? 1 : 0), done, errors, slices }),
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(watch);
      clearTimeout(slice);
      try { worker?.terminate?.(); } catch { /* egal */ }
      worker = null;
      active = null;
      queue = [];
    },
  };
}
