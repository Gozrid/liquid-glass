// render.js — Klangschmiede: Rechendienst. Rechnet Patches im Worker (worker.js), sonst im Hauptfaden.
//
// R.render(patch, { variant, keepLayers }) → Promise<Ergebnis | null>: nur der jüngste Auftrag zählt. Höchstens ein Auftrag
//   rechnet gerade, dahinter wartet höchstens einer (der jüngste); ersetzte und überholte Aufträge liefern null.
// R.renderAll(patch) → Promise<[Ergebnis je Variante]>: für die Ausgabe, wird nie verworfen.
// Ergebnis = { ch: [Float32Array…], sr, len, peak, layers?, ms } (ms = Rechenzeit).
// Fehler beim Rechnen (ungültiger Patch) lassen das Promise scheitern.
//
// Rückfall in den Hauptfaden (dynamischer Import von core/patch.js), wenn sich der Worker nicht starten lässt, beim Laden
// scheitert oder auf den ersten Auftrag 2 s lang nicht antwortet (und sich bis dahin auch nicht als geladen gemeldet hat).

const PATCH_URL = new URL('../../../../core/patch.js', import.meta.url).href;
const WORKER_URL = new URL('./worker.js', import.meta.url);

export function createRenderer({ timeout = 2000 } = {}) {
  let worker = null;
  let mode = 'starting';        // 'starting' | 'worker' | 'main' | 'off'
  let ready = false;            // Worker hat sein Modul geladen
  let watchdog = 0;
  let seq = 0;
  let latest = 0;               // id des jüngsten render-Auftrags
  let live = null;              // rechnender render-Auftrag
  let pending = null;           // wartender render-Auftrag (der jüngste)
  const keep = [];              // Aufträge aus renderAll (Reihenfolge bleibt)
  const sent = new Map();       // id → Auftrag, der beim Worker liegt
  let mainMod = null;
  let mainBusy = false;

  // ---------- Worker starten ----------
  try {
    if (typeof Worker !== 'function') throw new Error('kein Worker');
    worker = new Worker(WORKER_URL, { type: 'module' });
    worker.onmessage = (e) => onAnswer(e.data);
    worker.onerror = (e) => { e.preventDefault?.(); fallback('Worker lädt nicht'); };
    worker.onmessageerror = () => fallback('Worker-Nachricht unlesbar');
    mode = 'worker';
  } catch {
    worker = null;
    mode = 'main';
  }

  function fallback(why) {
    if (mode === 'main' || mode === 'off') return;
    clearTimeout(watchdog);
    try { worker?.terminate(); } catch { /* egal */ }
    worker = null;
    mode = 'main';
    R.why = why;
    // was beim Worker lag, rechnet jetzt der Hauptfaden
    const again = [...sent.values()].sort((a, b) => a.id - b.id);
    sent.clear();
    keep.unshift(...again.filter((j) => j.keep));
    if (live) {
      const j = live;
      live = null;
      if (pending) j.resolve(null);       // der wartende ist jünger
      else pending = j;
    }
    pump();
  }

  function onAnswer(msg) {
    if (msg?.ready) { ready = true; clearTimeout(watchdog); return; }
    const job = sent.get(msg?.id);
    if (!job) return;
    sent.delete(msg.id);
    clearTimeout(watchdog);
    ready = true;
    finish(job, msg.ok ? msg.r : null, msg.ok ? null : new Error(msg.error));
  }

  function finish(job, r, err) {
    if (job === live) live = null;
    if (err) job.reject(err);
    else if (!job.keep && job.id !== latest) job.resolve(null);          // überholt
    else job.resolve(r);
    pump();
  }

  // ---------- Verteilen ----------
  function pump() {
    if (mode === 'off') return;
    if (mode === 'worker') {
      while (keep.length) send(keep.shift());
      if (!live && pending) { live = pending; pending = null; send(live); }
      return;
    }
    if (mode === 'main') runMain();
  }
  function send(job) {
    sent.set(job.id, job);
    worker.postMessage({ id: job.id, patch: job.patch, variant: job.variant, keepLayers: job.keepLayers });
    if (!ready && !watchdog) watchdog = setTimeout(() => { watchdog = 0; if (!ready) fallback('Worker antwortet nicht'); }, timeout);
  }
  async function runMain() {
    if (mainBusy) return;
    mainBusy = true;
    try {
      if (!mainMod) mainMod = await import(PATCH_URL);
      for (;;) {
        if (mode !== 'main') break;
        let job = keep.shift();
        if (!job && pending) { job = pending; pending = null; live = job; }
        if (!job) break;
        await new Promise((r) => setTimeout(r, 0));          // neuere Aufträge dürfen noch ersetzen
        if (!job.keep && job.id !== latest) { if (live === job) live = null; job.resolve(null); continue; }
        try {
          const t0 = performance.now();
          const r = mainMod.renderPatch(clone(job.patch), { variant: job.variant, keepLayers: job.keepLayers });
          r.ms = Math.max(0.001, performance.now() - t0);
          finishMain(job, r, null);
        } catch (err) { finishMain(job, null, err); }
      }
    } catch (err) {
      // core/patch.js lädt auch im Hauptfaden nicht: alles Wartende scheitert
      for (const job of [...keep.splice(0), pending, live].filter(Boolean)) job.reject(err);
      pending = live = null;
    } finally {
      mainBusy = false;
    }
  }
  function finishMain(job, r, err) {
    if (job === live) live = null;
    if (err) job.reject(err);
    else if (!job.keep && job.id !== latest) job.resolve(null);
    else job.resolve(r);
  }
  const clone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

  function job(patch, { variant = 0, keepLayers = false } = {}, isKeep = false) {
    const j = { id: ++seq, patch, variant, keepLayers, keep: isKeep };
    j.promise = new Promise((resolve, reject) => { j.resolve = resolve; j.reject = reject; });
    return j;
  }

  const R = {
    why: '',
    render(patch, opts = {}) {
      if (mode === 'off') return Promise.resolve(null);
      const j = job(patch, opts);
      latest = j.id;
      if (pending) pending.resolve(null);           // der wartende ist überholt
      pending = j;
      pump();
      return j.promise;
    },
    renderAll(patch) {
      if (mode === 'off') return Promise.resolve([]);
      const n = Math.max(1, Math.min(8, Math.round(Number(patch?.n) || 1)));
      const jobs = Array.from({ length: n }, (_, v) => job(patch, { variant: v }, true));
      keep.push(...jobs);
      pump();
      return Promise.all(jobs.map((j) => j.promise));
    },
    /** 'worker' | 'main' | 'off' (für Prüfungen und die Anzeige) */
    mode: () => mode,
    dispose() {
      if (mode === 'off') return;
      clearTimeout(watchdog);
      try { worker?.terminate(); } catch { /* egal */ }
      worker = null;
      mode = 'off';
      for (const j of [...sent.values(), ...keep.splice(0), pending, live].filter(Boolean)) j.resolve(null);
      sent.clear();
      pending = live = null;
    },
  };
  return R;
}
