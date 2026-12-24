// context.js — Glimmertal: der eine Audiokontext für Klänge, Musik und Stimmen, und wann er läuft. Vertrag: technik.md 11.6.
//
// Der Browser hält einen Kontext bei Anruf, Bildschirmsperre oder Kopfhörerwechsel an ('suspended', auf iOS 'interrupted') und setzt ihn
// nicht immer selbst fort. Dieses Modul holt ihn bei jeder Eingabe und bei jeder Rückkehr zurück und hält ihn an, solange die Seite
// unsichtbar ist: Klang und Musik stehen dann an derselben Stelle und laufen dort weiter. Lädt in Node, ohne DOM-Zugriff beim Laden.
//
// openContext() → AudioContext oder null             neuer Kontext, der sich zu einem laufenden Gespräch mischt
// createAudioGate({ make, start, visible, now, later }) → gate
//     make      legt den Kontext an, Vorgabe openContext · start(ctx)  einmal danach: Klänge, Musik und Stimmen anschließen
//     visible   () → ist die Seite sichtbar · now  Uhr in ms · later(fn, ms) → abbrechen()
//   gate.context() → der Kontext oder null           legt nie einen an
//   gate.wake({ input = false }) → boolean           input: Eingabe der Spielerin. Nur die erste Eingabe legt den Kontext an. Steht er,
//                                                    setzt jede Eingabe ihn sofort fort, alles andere höchstens einmal je RETRY.
//                                                    Ein abgelehntes Fortsetzen bleibt still, die nächste Gelegenheit versucht es wieder.
//   gate.hide()                                      Seite unsichtbar: anhalten
//   gate.stats() → { awake, state } · gate.dispose() schließt den Kontext
// bindAudioGate(gate, el, { doc, win }) → abmelden() Eingaben des Spiels, Sichtbarkeit und Rückkehr der Seite an das Tor legen
// isHeld(ctx) → boolean                              der Kontext lief schon und steht: Neue Klänge würden sich bis zur Rückkehr stauen

export const RETRY = 1000;              // ms zwischen zwei Versuchen ohne Eingabe

export function openContext() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return null;
  try { if (globalThis.navigator?.audioSession) globalThis.navigator.audioSession.type = 'ambient'; } catch { /* egal */ }
  return new AC();
}

export const isHeld = (ctx) => !!ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted') && ctx.currentTime > 0;

const pageVisible = () => !globalThis.document?.hidden;
const timer = (fn, ms) => { const id = setTimeout(fn, ms); return () => clearTimeout(id); };

export function createAudioGate({ make = openContext, start = null, visible = pageVisible, now = () => performance.now(), later = timer } = {}) {
  let ctx = null, awake = false, disposed = false, tried = -Infinity;
  let hidden = false;                   // hide() hat angehalten, seitdem kam kein Versuch: Diese Rückkehr darf nicht ausfallen
  let cancel = null;

  const quietly = (what) => { try { ctx[what]()?.catch?.(() => {}); } catch { /* bleibt stumm bis zur nächsten Gelegenheit */ } };
  function open() {
    awake = true;
    try {
      ctx = make() || null;
      ctx?.addEventListener?.('statechange', turned);
      start?.(ctx);
    } catch (err) { console.warn('[glimmer] Klang', err); }
  }
  function wake({ input = false } = {}) {
    if (disposed) return false;
    if (!awake) { if (!input) return false; open(); }
    if (!ctx || ctx.state === 'running' || ctx.state === 'closed' || !visible()) return false;
    const wait = tried + RETRY - now();
    if (!input && wait > 0) {
      if (hidden && !cancel) cancel = later(() => { cancel = null; wake(); }, wait);
      return false;
    }
    cancel?.();
    cancel = null;
    hidden = false;
    tried = now();
    quietly('resume');
    return true;
  }
  function hide() {
    if (disposed || !ctx || ctx.state === 'closed') return;
    hidden = true;
    quietly('suspend');
  }
  /** Der Browser hat den Zustand gewechselt. Läuft der Kontext nach einem Anruf im Hintergrund wieder an, bleibt er dort angehalten. */
  function turned() {
    if (ctx?.state === 'running' && !visible()) hide(); else wake();
  }
  return {
    context: () => ctx,
    wake,
    hide,
    stats: () => ({ awake, state: ctx?.state ?? null }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancel?.();
      cancel = null;
      ctx?.removeEventListener?.('statechange', turned);
      if (ctx && ctx.state !== 'closed') quietly('close');
      ctx = null;
    },
  };
}

export function bindAudioGate(gate, el, { doc = globalThis.document, win = globalThis.window } = {}) {
  const offs = [];
  const on = (target, type, fn, options) => { target.addEventListener(type, fn, options); offs.push(() => target.removeEventListener(type, fn, options)); };
  const press = () => gate.wake({ input: true });
  // pointerup: Bei Berührung zählt pointerdown nicht in jedem Browser als Eingabe
  for (const type of ['pointerdown', 'pointerup']) on(el, type, press, { capture: true, passive: true });
  // Nach einer geschlossenen Tafel liegt der Fokus auf dem Dokument, die Tasten gehören trotzdem dem Spiel (ui/input.js, active)
  on(win, 'keydown', (e) => { if (e.target === doc.body || e.target === doc.documentElement || el.contains(e.target)) press(); }, { capture: true, passive: true });
  on(doc, 'visibilitychange', () => { if (doc.hidden) gate.hide(); else gate.wake(); });
  on(win, 'pageshow', () => gate.wake());
  return () => { for (const off of offs.splice(0)) off(); };
}
