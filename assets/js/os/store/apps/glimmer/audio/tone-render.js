// tone-render.js — Glimmertal: ein Auftrag → ein Puffer, für den Worker und für den Rückfall im Hauptfaden (audio/tones.js).

import { renderNote } from './music.js';
import { renderSound } from './sounds.js';
import { renderVoice } from './voice.js';

/** Aufträge { art, … } siehe tone-worker.js → Float32Array. Wirft bei unbekannter Art. */
export function renderJob(job) {
  if (job.art === 'note') return renderNote(job.timbre, job.midi, job.rate, job.dur);
  if (job.art === 'sound') return renderSound(job.name, job.rate);
  if (job.art === 'voice') return renderVoice(job.text, job.voice);
  throw new Error(`unbekannter Auftrag: ${job.art}`);
}
