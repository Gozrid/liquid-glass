// sources.js — Klangschmiede: Sammlungen – die Klänge der Programme als einheitliche Einträge
//
// Sammlungen: Werksklänge (presets.js), die Programme (fableOS = core/audio.js, Sperrzone, Schach, Minenfeld, Lichtspur, Sudoku,
// Patience, Kamera, Uhr, Fokus, Prisma, Beats) und die eigenen Projekte (Ordner unter ~/Dokumente/Klangschmiede).
//
// Die Module der Apps werden erst geladen, wenn ihre Sammlung geöffnet wird – und zwar unter genau der Adresse, unter der auch der
// Store sie lädt (new URL('../<id>.js', import.meta.url) ergibt dieselbe Adresse wie moduleUrl in registry.js). Sonst gäbe es zwei
// Exemplare eines Moduls, bei Sperrzone also zwei Klang-Register.
//
// Eintrag = {
//   id, label, group, variants, variantLabel?(v), meta: { … }, loop,
//   patch?(v) → Patch | null        bearbeitbarer Patch (Werksklang, eigene Datei, Tonfolge, Sperrzone-Rezept mit Zwilling)
//   get(v) → Promise<{ ch, sr }>     gerechnet bzw. aufgenommen, je Variante gemerkt. Bei Sperrzone liefert get die Felder der Bank des
//                                    Spiels ({ ch, sr, lvl }): nie verändern – wer schneiden oder normieren will, kopiert vorher.
//   kind: 'tones' | 'play' | 'shooter' | 'preset' | 'file',  dur (geschätzte Dauer in s oder 0), reach, send (für app.audition),
//   cached(v) → { ch, sr } | null   schon gerechnet? (ohne zu rechnen)
//   original?(v), path?, error?
// }
// Ergebnis von loadCollection: { items, groups, klang? (Sperrzone), presets? }.

import { renderPatch, tonesToPatch, LIMITS, CATEGORIES } from '../../../../core/patch.js';
import { playTones } from '../../../../core/audio.js';
import { vfs, HOME, basename } from '../../../vfs.js';
import { einsatz } from './export.js';

/** Ordner der eigenen Projekte; Klänge darin heißen <Name>.klang.json. */
export const PROJECT_ROOT = `${HOME}/Dokumente/Klangschmiede`;
export const KLANG_EXT = /\.klang\.json$/i;
/** Längster Stamm eines Dateinamens <Stamm>.klang.json: vfs erlaubt 80 Zeichen je Name. */
export const STEM_MAX = 80 - '.klang.json'.length;
/** Name → Stamm für eine Datei: ohne Zeichen, die ein Dateisystem ablehnt, höchstens max Zeichen. */
export const klangStem = (s, max = STEM_MAX) => String(s || 'Unbenannt').replace(/[/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() || 'Unbenannt';

/** [{ id, name, kind: 'presets' | 'app' | 'shooter' | 'project', appId?, hint }] – die eigenen Projekte liefert projects(). */
export const COLLECTIONS = [
  { id: 'presets', name: 'Werksklänge', kind: 'presets', hint: 'Fertige Klänge nach Rubrik – zum Anhören und als Ausgangspunkt' },
  { id: 'system', name: 'fableOS', kind: 'app', appId: null, hint: 'Klänge der Oberfläche und das Schlagzeug der Startseite' },
  { id: 'shooter', name: 'Sperrzone', kind: 'shooter', appId: 'shooter', hint: 'Alle Rezepte des Spiels mit ihren Varianten' },
  { id: 'chess', name: 'Schach', kind: 'app', appId: 'chess', hint: 'Züge, Schlagen, Schach' },
  { id: 'mines', name: 'Minenfeld', kind: 'app', appId: 'mines', hint: 'Felder, Fahnen, Mine' },
  { id: 'trail', name: 'Lichtspur', kind: 'app', appId: 'trail', hint: 'Funken, Extras, Aufprall' },
  { id: 'sudoku', name: 'Sudoku', kind: 'app', appId: 'sudoku', hint: 'Ziffern, Notizen, fertige Blöcke' },
  { id: 'solitaire', name: 'Patience', kind: 'app', appId: 'solitaire', hint: 'Karten ablegen, ziehen, austeilen' },
  { id: 'camera', name: 'Kamera', kind: 'app', appId: 'camera', hint: 'Auslöser und Selbstauslöser' },
  { id: 'clock', name: 'Uhr', kind: 'app', appId: 'clock', hint: 'Wecker und Timer' },
  { id: 'focus', name: 'Fokus', kind: 'app', appId: 'focus', hint: 'Phasenende und Klangkulissen' },
  { id: 'game', name: 'Prisma', kind: 'app', appId: 'game', hint: 'Fang in Serie' },
  { id: 'beats', name: 'Beats', kind: 'app', appId: 'beats', hint: 'Schlagzeug und Synthesizer des Sequencers' },
];

// Adressen der Module: wie im Store (store/apps/<id>.js); fableOS und Prisma sind fest eingebaut
const MODULES = {
  system: new URL('../../../../core/audio.js', import.meta.url).href,
  game: new URL('../../../apps/game.js', import.meta.url).href,
};
export const moduleUrl = (c) => MODULES[c.id] || new URL(`../${c.appId}.js`, import.meta.url).href;
const PRESETS_URL = new URL('./presets.js', import.meta.url).href;
const WORKER_URL = new URL('./worker.js', import.meta.url);

const CAT_LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
const clone = (o) => (typeof structuredClone === 'function' ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

/** Eigene Projekte (Ordner unter ~/Dokumente/Klangschmiede) als Sammlungen. */
export function projects() {
  try {
    if (!vfs.isDir(PROJECT_ROOT)) return [];
    return vfs.list(PROJECT_ROOT).filter((s) => s.type === 'dir').map((s) => ({
      id: `project:${s.name}`, name: s.name, kind: 'project', path: s.path, hint: `~/Dokumente/Klangschmiede/${s.name}`,
    }));
  } catch { return []; }
}
/** Sammlung zu einer Kennung (auch Projekte) oder null. */
export function collectionById(id) {
  if (String(id).startsWith('project:')) {
    const name = String(id).slice(8);
    return { id, name, kind: 'project', path: `${PROJECT_ROOT}/${name}`, hint: `~/Dokumente/Klangschmiede/${name}` };
  }
  return COLLECTIONS.find((c) => c.id === id) || null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Je App ein Zwischenspeicher: geladene Sammlungen, Rechendienst
// ---------------------------------------------------------------------------------------------------------------------------
const stores = new WeakMap();
function storeOf(app) {
  let s = stores.get(app);
  if (!s) stores.set(app, (s = { colls: new Map(), worker: null, files: new Map() }));
  return s;
}
/** Rechendienst und Zwischenspeicher freigeben (beim Schließen der Bibliothek). */
export function disposeSources(app) {
  const s = stores.get(app);
  if (!s) return;
  s.worker?.dispose();
  s.worker = null;
  s.colls.clear();
  s.files.clear();
  stores.delete(app);
}

/**
 * Eigener Rechendienst für Patches (Werksklänge, Dateien): worker.js, jeder Auftrag zählt (anders als R.render, wo nur der jüngste
 * zählt). Startet der Worker nicht oder meldet er sich 3 s lang nicht, rechnet der Hauptfaden.
 */
function offRenderer() {
  let w = null, ready = false, failed = false, seq = 0, watchdog = 0;
  const jobs = new Map();
  const local = (patch, variant) => new Promise((res, rej) => setTimeout(() => { try { res(renderPatch(patch, { variant })); } catch (err) { rej(err); } }, 0));
  const fail = () => {
    if (failed) return;
    failed = true;
    clearTimeout(watchdog);
    try { w?.terminate(); } catch { /* egal */ }
    w = null;
    const list = [...jobs.values()];
    jobs.clear();
    for (const j of list) local(j.patch, j.variant).then(j.res, j.rej);
  };
  function start() {
    try {
      w = new Worker(WORKER_URL, { type: 'module' });
      w.onmessage = (e) => {
        const d = e.data || {};
        if (d.ready) { ready = true; clearTimeout(watchdog); return; }
        const j = jobs.get(d.id);
        if (!j) return;
        jobs.delete(d.id);
        ready = true;
        if (d.ok) j.res(d.r); else j.rej(new Error(d.error || 'Rechnen fehlgeschlagen'));
      };
      w.onerror = (e) => { e.preventDefault?.(); fail(); };
      watchdog = setTimeout(() => { if (!ready) fail(); }, 3000);
    } catch { failed = true; w = null; }
  }
  return {
    render(patch, variant = 0) {
      if (!w && !failed) start();
      if (failed || !w) return local(patch, variant);
      return new Promise((res, rej) => {
        const id = ++seq;
        jobs.set(id, { res, rej, patch, variant });
        w.postMessage({ id, patch, variant });
      });
    },
    dispose() {
      clearTimeout(watchdog);
      try { w?.terminate(); } catch { /* egal */ }
      w = null;
      for (const j of jobs.values()) j.rej(new Error('Bibliothek geschlossen'));
      jobs.clear();
    },
  };
}
const workerOf = (app) => { const s = storeOf(app); return (s.worker ||= offRenderer()); };

/** Variante je Eintrag merken: get(v) rechnet einmal, cached(v) fragt nur. Fehlgeschlagenes wird nicht gemerkt. */
function memo(fn) {
  const done = new Map(), wait = new Map();
  const get = (v = 0) => {
    v |= 0;
    if (done.has(v)) return Promise.resolve(done.get(v));
    if (!wait.has(v)) {
      wait.set(v, Promise.resolve().then(() => fn(v)).then((r) => { wait.delete(v); done.set(v, r); return r; }, (err) => { wait.delete(v); throw err; }));
    }
    return wait.get(v);
  };
  get.cached = (v = 0) => done.get(v | 0) || null;
  get.clear = () => { done.clear(); wait.clear(); };
  return get;
}

const tonesDur = (tones) => tones.reduce((m, t) => Math.max(m, (t.when || 0) + (t.dur ?? 0.12) + 0.03), 0);

// ---------------------------------------------------------------------------------------------------------------------------
// Einträge der Apps (Tabellen sounds, Vertrag 7.3)
// ---------------------------------------------------------------------------------------------------------------------------
function appEntries(coll, sounds, app) {
  const items = [];
  for (const [key, s] of Object.entries(sounds || {})) {
    if (!s || typeof s !== 'object') continue;
    const group = s.group || coll.name;
    const label = s.label || key;
    if (typeof s.play === 'function') {
      // beliebiger WebAudio-Aufbau: offline aufnehmen (dur ist knapp bemessen, 50 ms zugeben)
      const dur = Math.max(0.05, Number(s.dur) || 1) + 0.05;
      const get = memo(() => app.P.capture(({ ctx, dest, when }) => s.play({ ctx, dest, when }), dur, { sr: 48000, channels: 2 }));
      items.push({ id: key, label, group, kind: 'play', variants: 1, meta: { app: coll.name, art: 'WebAudio' }, loop: false, dur, reach: null, send: null,
        patch: () => null, get, cached: get.cached });
      continue;
    }
    const make = typeof s.make === 'function';
    if (!make && !Array.isArray(s.tones)) continue;
    const demo = make ? (Array.isArray(s.demo) && s.demo.length ? s.demo : [undefined]) : [null];
    const tonesOf = (v) => (make ? s.make(demo[Math.max(0, Math.min(demo.length - 1, v | 0))]) : s.tones) || [];
    const variantLabel = make ? (v) => { try { return s.demoLabel ? String(s.demoLabel(demo[v])) : String(demo[v]); } catch { return String(demo[v]); } } : null;
    const nameOf = (v) => `${coll.name} – ${label}${make ? ` (${variantLabel(v)})` : ''}`;
    // feste Tonfolge oder Tonfolge mit Parameter: renderPatch(tonesToPatch(…)); längere Folgen als LIMITS.layers spielt playTones offline
    const get = memo((v) => {
      const tones = tonesOf(v);
      if (tones.length > LIMITS.layers) return app.P.capture(({ ctx, dest, when }) => playTones(tones, { ctx, dest, when, abs: true }), tonesDur(tones) + 0.05, { sr: 48000, channels: 1 });
      const r = renderPatch(tonesToPatch(tones, nameOf(v)), { variant: 0 });
      return { ch: r.ch, sr: r.sr };
    });
    items.push({
      id: key, label, group, kind: 'tones', variants: demo.length, variantLabel, loop: false,
      meta: { app: coll.name, art: make ? 'Tonfolge mit Parameter' : 'Tonfolge', tones: tonesOf(0).length },
      dur: Math.max(...demo.map((_, v) => tonesDur(tonesOf(v)))), reach: null, send: null,
      patch: (v = 0) => { const t = tonesOf(v); return t.length && t.length <= LIMITS.layers ? tonesToPatch(t, nameOf(v)) : null; },
      tones: tonesOf, get, cached: get.cached,
    });
  }
  return items;
}

// ---------------------------------------------------------------------------------------------------------------------------
// Werksklänge und Zwillinge (presets.js, Paket W)
// ---------------------------------------------------------------------------------------------------------------------------
async function loadPresets() {
  const mod = await import(PRESETS_URL);
  return { PRESETS: Array.isArray(mod.PRESETS) ? mod.PRESETS : [], TWINS: mod.TWINS || {}, presetById: typeof mod.presetById === 'function' ? mod.presetById : (id) => (mod.PRESETS || []).find((p) => p.id === id) || null };
}
function presetEntries(list, app) {
  return list.filter((p) => p && p.id && p.patch).map((p) => {
    const get = memo((v) => workerOf(app).render(p.patch, v).then((r) => ({ ch: r.ch, sr: r.sr })));
    const n = Math.max(1, Math.min(LIMITS.n, p.patch.n | 0 || 1));
    return {
      id: p.id, label: p.name || p.patch.name || p.id, group: CAT_LABEL[p.cat] || CAT_LABEL[p.patch.cat] || 'Sonstiges', kind: 'preset',
      variants: n, loop: false, meta: { tags: p.tags || [], twin: p.twin || '', cat: p.cat }, dur: 0, reach: p.patch.use?.shooter?.reach || null, send: null,
      patch: () => clone(p.patch), get, cached: get.cached,
    };
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Sperrzone (Export klang aus shooter.js)
// ---------------------------------------------------------------------------------------------------------------------------
function shooterEntries(klang, twins, app, old) {
  const replaced = new Set(klang.replaced?.() || []);
  return klang.names().map((name) => {
    const m = klang.meta(name);
    if (!m) return null;
    const prev = old?.get(name);
    // at: Zeitpunkt des Einsetzens – ein erneut eingesetzter Ersatz (anderer Klang, gleicher Pegel) ist ein neuer Stand
    const meta = { ...m, replaced: replaced.has(name) || !!m.replaced, busDb: klang.busse?.[m.bus] ?? 0, at: einsatz.get(name)?.at || 0 };
    // Gleiches Rezept, gleicher Stand: Gerechnetes behalten; ersetzt, erneut eingesetzt oder zurückgenommen: neu holen
    if (prev && prev.meta.replaced === meta.replaced && prev.meta.gain === meta.gain && prev.meta.at === meta.at) { prev.meta = meta; prev.twin = twins[name] || null; return prev; }
    const get = memo((v) => klang.get(name, v));
    const original = memo((v) => klang.original(name, v));
    const twin = twins[name] || null;
    const e = {
      id: name, label: name, group: klang.group(name), kind: 'shooter', variants: Math.max(1, m.n | 0), loop: !!m.loop, meta, twin,
      dur: 0, reach: m.reach > 0 ? m.reach : null, send: m.send ?? null,
      patch: () => {
        const p = e.twin?.patch;
        if (!p) return null;
        const out = clone(p);
        out.n = Math.max(1, Math.min(LIMITS.n, e.variants));
        out.use = { ...(out.use || {}), shooter: { name, bus: m.bus, gain: m.gain, prio: m.prio, cap: m.cap, reach: m.reach, send: m.send, sendD: m.sendD } };
        return out;
      },
      get, cached: get.cached, original, originalCached: original.cached,
    };
    return e;
  }).filter(Boolean);
}

// ---------------------------------------------------------------------------------------------------------------------------
// Eigene Projekte (Ordner mit .klang.json)
// ---------------------------------------------------------------------------------------------------------------------------
function fileEntries(coll, app) {
  const s = storeOf(app);
  let list = [];
  try { list = vfs.isDir(coll.path) ? vfs.list(coll.path).filter((st) => st.type === 'file' && KLANG_EXT.test(st.name)) : []; } catch { list = []; }
  list.sort((a, b) => a.name.replace(KLANG_EXT, '').localeCompare(b.name.replace(KLANG_EXT, ''), 'de', { numeric: true }));
  return list.map((st) => {
    const key = `${st.path}@${st.mtime}`;
    if (s.files.has(key)) return s.files.get(key);
    let patch = null, error = '';
    try {
      const data = JSON.parse(vfs.read(st.path));
      if (!data || typeof data !== 'object' || (data.format && data.format !== 'klang/1')) throw new Error('kein Klangschmiede-Patch');
      patch = data;
    } catch (err) { error = `Lässt sich nicht lesen: ${err.message || err}`; }
    const get = memo((v) => (patch ? workerOf(app).render(patch, v).then((r) => ({ ch: r.ch, sr: r.sr })) : Promise.reject(new Error(error))));
    const e = {
      id: st.name, label: st.name.replace(KLANG_EXT, ''), group: patch ? CAT_LABEL[patch.cat] || 'Sonstiges' : 'Fehlerhaft', kind: 'file', path: st.path,
      variants: patch ? Math.max(1, Math.min(LIMITS.n, patch.n | 0 || 1)) : 1, loop: false, meta: { mtime: st.mtime, cat: patch?.cat || '', note: patch?.note || '' },
      dur: 0, reach: patch?.use?.shooter?.reach || null, send: null, error,
      patch: () => (patch ? clone(patch) : null), get, cached: get.cached,
    };
    s.files.set(key, e);
    return e;
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
/** Gruppen in der Reihenfolge des ersten Auftretens (bei Sperrzone die Reihenfolge von KLANG_GRUPPEN, bei Werksklängen der Rubriken). */
function groupsOf(items, order = null) {
  const seen = [...new Set(items.map((e) => e.group))];
  if (!order) return seen;
  return [...order.filter((g) => seen.includes(g)), ...seen.filter((g) => !order.includes(g))];
}

/**
 * Sammlung laden → Promise<{ items: [Eintrag], groups: [Name], klang?, presets? }>. Geladene Sammlungen werden gemerkt; reload: true liest
 * sie neu (Projekte: Dateien neu, Sperrzone: Angaben und ersetzte Rezepte neu – Gerechnetes unveränderter Einträge bleibt).
 * Lädt ein Modul nicht, scheitert das Promise mit einer Meldung in Klartext.
 */
export async function loadCollection(id, app, { reload = false } = {}) {
  const coll = collectionById(id);
  if (!coll) throw new Error(`Unbekannte Sammlung „${id}“`);
  const s = storeOf(app);
  const prev = s.colls.get(id);
  if (prev && !reload && coll.kind !== 'project') return prev;

  if (coll.kind === 'project') {
    const items = fileEntries(coll, app);
    const res = { items, groups: groupsOf(items, CATEGORIES.map((c) => c.label)) };
    s.colls.set(id, res);
    return res;
  }
  if (coll.kind === 'presets') {
    let P;
    try { P = await loadPresets(); } catch (err) { throw new Error(`Die Werksklänge lassen sich nicht laden (${err?.message || err}).`); }
    const items = presetEntries(P.PRESETS, app);
    const res = { items, groups: groupsOf(items, CATEGORIES.map((c) => c.label)), presets: P };
    s.colls.set(id, res);
    return res;
  }
  let mod;
  try { mod = await import(moduleUrl(coll)); } catch (err) {
    const off = globalThis.navigator && navigator.onLine === false;
    throw new Error(`„${coll.name}“ lässt sich nicht laden – ${off ? 'ohne Netz und noch nicht offline verfügbar' : `das Modul antwortet nicht (${err?.message || err})`}.`);
  }
  if (coll.kind === 'shooter') {
    const klang = mod.klang;
    if (!klang || typeof klang.names !== 'function') throw new Error('Sperrzone gibt keine Klänge heraus (Export klang fehlt).');
    einsatz.attach(klang);           // Einsetzen und Zurücknehmen wirken ab jetzt sofort auf dieses (das eine) Modul
    let twins = {};
    let P = null;
    try {
      P = await loadPresets();
      for (const [name, pid] of Object.entries(P.TWINS || {})) { const p = P.presetById(pid); if (p?.patch) twins[name] = p; }
    } catch (err) { console.warn('[sfx] Zwillinge nicht geladen', err); twins = {}; }
    const old = prev ? new Map(prev.items.map((e) => [e.id, e])) : null;
    const items = shooterEntries(klang, twins, app, old);
    const res = { items, groups: groupsOf(items, klang.groups || null), klang, presets: P };
    s.colls.set(id, res);
    return res;
  }
  if (!mod.sounds || typeof mod.sounds !== 'object') throw new Error(`„${coll.name}“ gibt keine Klänge heraus (Export sounds fehlt).`);
  const items = appEntries(coll, mod.sounds, app);
  const res = { items, groups: groupsOf(items) };
  s.colls.set(id, res);
  return res;
}

/** Schon geladene Sammlung (ohne zu laden) oder null. */
export const loadedCollection = (id, app) => storeOf(app).colls.get(id) || null;

/** Freier Dateiname „<Name>.klang.json“, „<Name> 2.klang.json“ … im Ordner dir. */
export function uniqueKlangName(dir, stem) {
  const base = klangStem(stem);
  for (let k = 1; ; k++) {
    const suf = k > 1 ? ` ${k}` : '';
    const name = `${base.slice(0, STEM_MAX - suf.length).trimEnd()}${suf}.klang.json`;
    if (!vfs.exists(`${dir}/${name}`)) return name;
  }
}
export { basename };
