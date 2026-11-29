// state.js — Klangschmiede: Dokument, Auswahl, Variante, Ergebnis, Referenz, Verlauf (Widerrufen) und Ereignisse
//
// S.patch ist immer ein gültiger, normalisierter Patch und eingefroren (Object.freeze, tief): nie verändern,
// immer ersetzen – mit S.set(neu) oder S.update((kopie) => { kopie.… = …; }).
//
// Verlauf: Jeder abgeschlossene Stand (live = false) legt den vorigen ab, höchstens 200. Zwischenstände beim
// Ziehen (live = true) legen nichts ab; der Abschluss danach legt den Stand von vor dem Ziehen ab. Gleiche
// Schlüssel (key) binnen 800 ms ergeben einen einzigen Eintrag (z. B. Pfeiltasten auf einem Regler); mit merge: true auch später
// (solange dazwischen nichts anderes geändert wurde). quiet: true sagt den Empfängern, dass die Änderung den Klang nicht berührt
// (Angaben für das Ziel) – das Gerüst spielt danach nicht von selbst.
//
// Ereignisse (S.on): 'patch' ({ reason, live, key, quiet }), 'sel' (sel), 'variant' (v), 'result' (r), 'ref' (ref), 'doc' (doc).
// Jedes feuert genau einmal je Änderung; Fehler in einem Empfänger halten die anderen nicht auf.
//
// createState({ normalize }) – normalize(patch) → Patch (aus core/patch.js); ohne wird der Patch nur kopiert.

const MAX = 200;
const MERGE_MS = 800;

/** Tief einfrieren (Patches sind kleine JSON-Bäume). */
function freeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const k of Object.keys(o)) freeze(o[k]);
  }
  return o;
}
const clone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

export function createState({ normalize = null, now = () => performance.now() } = {}) {
  const fns = new Map();       // Ereignis → Set
  let undo = [];               // frühere Stände (ältester zuerst)
  let redo = [];
  let committed = null;        // letzter abgeschlossener Stand (Basis für den nächsten Verlaufseintrag)
  let saved = null;            // gesicherter Stand (geladen oder gesichert); „geändert“ heißt: anders als dieser
  let lastKey = '';
  let lastAt = 0;

  const emit = (ev, data) => {
    for (const fn of [...(fns.get(ev) || [])]) {
      try { fn(data); } catch (err) { console.error(`[sfx] Ereignis ${ev}`, err); }
    }
  };
  const prep = (patch) => freeze(normalize ? normalize(clone(patch)) : clone(patch));
  const layerIds = (p) => (p?.layers || []).map((l) => l.id);

  /** Auswahl und Variante an einen neuen Patch anpassen (ohne Ereignis, liefert, was sich änderte). */
  function fit() {
    const out = { sel: false, variant: false };
    const p = S.patch;
    const ids = layerIds(p);
    let { layer, fx } = S.sel;
    if (layer !== 'master' && !ids.includes(layer)) { layer = ids[0] ?? 'master'; fx = -1; }
    const chain = layer === 'master' ? p?.master || [] : p?.layers.find((l) => l.id === layer)?.fx || [];
    if (fx >= chain.length) fx = chain.length - 1;
    if (layer !== S.sel.layer || fx !== S.sel.fx) { S.sel = Object.freeze({ layer, fx }); out.sel = true; }
    const n = Math.max(1, p?.n || 1);
    if (S.variant > n - 1) { S.variant = n - 1; out.variant = true; }
    return out;
  }
  function apply(p, info) {
    S.patch = p;
    const changed = fit();
    emit('patch', info);
    if (changed.sel) emit('sel', S.sel);
    if (changed.variant) emit('variant', S.variant);
  }
  function setDirty(v) {
    if (S.doc.dirty === v) return;
    S.doc = Object.freeze({ ...S.doc, dirty: v });
    emit('doc', S.doc);
  }

  const S = {
    patch: null,
    sel: Object.freeze({ layer: 'master', fx: -1 }),
    variant: 0,
    result: null,
    ref: null,
    doc: Object.freeze({ path: null, dirty: false, origin: Object.freeze({ kind: 'new', id: null }) }),

    on(ev, fn) {
      if (!fns.has(ev)) fns.set(ev, new Set());
      fns.get(ev).add(fn);
      return () => fns.get(ev)?.delete(fn);
    },

    /** Neuer Stand. live: Zwischenstand beim Ziehen (kein Verlaufseintrag). key: gleiche Schlüssel binnen 800 ms = ein Eintrag (merge: immer). */
    set(patch, { reason = '', live = false, key = '', merge: sticky = false, quiet = false } = {}) {
      const p = prep(patch);
      if (live) {
        if (same(p, S.patch)) return false;
        apply(p, { reason, live: true, key, quiet });
        return true;
      }
      if (same(p, S.patch) && same(p, committed)) return false;     // nichts geändert
      const t = now();
      const merge = key && key === lastKey && (sticky || t - lastAt < MERGE_MS) && undo.length > 0;
      if (!merge && committed && !same(p, committed)) {
        undo.push(committed);
        if (undo.length > MAX) undo.splice(0, undo.length - MAX);
      }
      if (!same(p, committed)) redo = [];
      committed = p;
      lastKey = key;
      lastAt = t;
      apply(p, { reason, live: false, key, quiet });
      setDirty(!same(S.patch, saved));
      return true;
    },
    /** fn(kopie) verändert eine tiefe Kopie (oder gibt einen neuen Patch zurück), danach S.set. */
    update(fn, opts) {
      const copy = clone(S.patch);
      const r = fn(copy);
      return S.set(r && typeof r === 'object' ? r : copy, opts);
    },
    undo() {
      if (!undo.length) return false;
      redo.push(S.patch);
      const p = undo.pop();
      committed = p;
      lastKey = '';
      apply(p, { reason: 'undo', live: false, key: '' });
      setDirty(!same(S.patch, saved));
      return true;
    },
    redo() {
      if (!redo.length) return false;
      undo.push(S.patch);
      const p = redo.pop();
      committed = p;
      lastKey = '';
      apply(p, { reason: 'redo', live: false, key: '' });
      setDirty(!same(S.patch, saved));
      return true;
    },
    canUndo: () => undo.length > 0,
    canRedo: () => redo.length > 0,
    /** Zahl der Einträge im Verlauf (für Prüfungen und Anzeige). */
    history: () => ({ undo: undo.length, redo: redo.length }),

    /** Neues Dokument: Patch, leerer Verlauf, Auswahl auf die erste Schicht, Variante 0, Ergebnis verworfen. */
    load(patch, doc = {}) {
      const p = prep(patch);
      undo = [];
      redo = [];
      committed = p;
      saved = doc.dirty ? null : p;
      lastKey = '';
      S.patch = p;
      S.sel = Object.freeze({ layer: p.layers?.[0]?.id ?? 'master', fx: -1 });
      S.variant = 0;
      S.result = null;
      S.doc = Object.freeze({ path: doc.path ?? null, dirty: !!doc.dirty, origin: Object.freeze({ kind: doc.origin?.kind || 'new', id: doc.origin?.id ?? null }) });
      emit('patch', { reason: 'load', live: false, key: '' });
      emit('sel', S.sel);
      emit('variant', S.variant);
      emit('result', null);
      emit('doc', S.doc);
    },

    select(layer, fx = -1) {
      if (layer == null) layer = 'master';
      if (layer !== 'master' && !layerIds(S.patch).includes(layer)) return false;
      if (layer === S.sel.layer && fx === S.sel.fx) return false;
      S.sel = Object.freeze({ layer, fx });
      fit();
      emit('sel', S.sel);
      return true;
    },
    setVariant(v) {
      const n = Math.max(1, S.patch?.n || 1);
      v = Math.max(0, Math.min(n - 1, Math.round(Number(v) || 0)));
      if (v === S.variant) return false;
      S.variant = v;
      emit('variant', v);
      return true;
    },
    setResult(r) {
      if (r === S.result) return;
      S.result = r;
      emit('result', r);
    },
    setRef(ref) {
      if (ref === S.ref) return;
      S.ref = ref || null;
      emit('ref', S.ref);
    },
    /** Nach dem Sichern: Pfad merken, nicht mehr geändert. */
    markSaved(path) {
      saved = S.patch;
      S.doc = Object.freeze({ ...S.doc, path: path ?? S.doc.path, dirty: false });
      emit('doc', S.doc);
    },
    /** Datei wurde umbenannt oder verschoben: neuer Pfad, „geändert“ bleibt, wie es ist. */
    setPath(path) {
      if (path === S.doc.path) return;
      S.doc = Object.freeze({ ...S.doc, path: path ?? null, origin: S.doc.origin?.kind === 'file' ? Object.freeze({ kind: 'file', id: path }) : S.doc.origin });
      emit('doc', S.doc);
    },
  };
  return S;
}
