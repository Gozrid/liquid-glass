// worker.js — Klangschmiede: rechnet Patches im Hintergrund (core/patch.js) und gibt die Felder als übertragbare Puffer zurück
//
// Nachricht hin:   { id, patch, variant, keepLayers }
// Nachricht zurück: { id, ok: true, r: { ch, sr, len, peak, layers?, ms } }  oder  { id, ok: false, error }
// Gleich nach dem Laden: { ready: true } (so weiß render.js, dass das Modul samt core/patch.js geladen ist).

import { renderPatch } from '../../../../core/patch.js';

self.onmessage = (e) => {
  const { id, patch, variant = 0, keepLayers = false } = e.data || {};
  try {
    const t0 = performance.now();
    const r = renderPatch(patch, { variant, keepLayers });
    const ms = Math.max(0.001, performance.now() - t0);
    const bufs = new Set(r.ch.map((c) => c.buffer));
    for (const l of r.layers || []) bufs.add(l.data.buffer);
    self.postMessage({ id, ok: true, r: { ...r, ms } }, [...bufs]);
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err?.message || err) });
  }
};
self.postMessage({ ready: true });
