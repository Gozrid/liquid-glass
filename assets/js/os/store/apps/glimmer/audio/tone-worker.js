// tone-worker.js — Glimmertal: rechnet Töne, Klänge und Stimmen im Hintergrund. Vertrag: technik.md 11.6.
// Start: new Worker(new URL('./tone-worker.js', import.meta.url), { type: 'module' }), siehe audio/tones.js. Importiert nur reine Rechnungen.
//
// Gleich nach dem Laden:  { type: 'ready' }
// Hin:     { ticket, art: 'note', timbre, midi, rate, dur }     Musikton (renderNote)
//          { ticket, art: 'sound', name, rate }                 Ereignisklang (renderSound)
//          { ticket, art: 'voice', text, voice }                gesprochener Satz (renderVoice)
// Zurück:  { type: 'tone', ticket, data }                       Float32Array, Puffer als übertragbares Objekt
//          { type: 'error', ticket, error }

import { renderJob } from './tone-render.js';

self.onmessage = (e) => {
  const job = e.data || {};
  try {
    const data = renderJob(job);
    self.postMessage({ type: 'tone', ticket: job.ticket, data }, [data.buffer]);
  } catch (err) {
    self.postMessage({ type: 'error', ticket: job.ticket, error: String(err?.message || err) });
  }
};
self.postMessage({ type: 'ready' });
