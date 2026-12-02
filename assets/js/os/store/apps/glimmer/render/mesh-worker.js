// mesh-worker.js — Glimmertal: Nachrichtenadapter für mesh.js im Hintergrund. Eigentümer: Darstellung (R).
// Start: new Worker(new URL('./mesh-worker.js', import.meta.url), { type: 'module' }). Importiert nur die reine Mesh-Berechnung.
//
// Gleich nach dem Laden:  { type: 'ready' }
// Hin:     { type: 'init', materials }                                  einmal beim Start, materials = materialsFrom(blocks)
//          { type: 'mesh', ticket, chunkPos, jobId, blocks, light }       ein Auftrag (Felder wie world.meshInput)
// Zurück:  { type: 'mesh', ticket, chunkPos, jobId, opaque, transparent, faces, ms }   Puffer als übertragbare Objekte
//          { type: 'error', ticket, chunkPos, jobId, error }

import { buildMesh, materialsFrom } from './mesh.js';

let materials = null;

self.onmessage = (e) => {
  const msg = e.data || {};
  if (msg.type === 'init') { materials = materialsFrom(msg.materials); return; }
  if (msg.type !== 'mesh') return;
  const { ticket, chunkPos, jobId } = msg;
  try {
    if (!materials) throw new Error('mesh-worker: init fehlt');
    const t0 = performance.now();
    const r = buildMesh(msg, materials);
    const bufs = [];
    for (const part of [r.opaque, r.transparent]) {
      for (const key of ['positions', 'normals', 'material', 'light', 'indices']) bufs.push(part[key].buffer);
    }
    self.postMessage({ type: 'mesh', ticket, ...r, ms: performance.now() - t0 }, bufs);
  } catch (err) {
    self.postMessage({ type: 'error', ticket, chunkPos, jobId, error: String(err?.message || err) });
  }
};
self.postMessage({ type: 'ready' });
