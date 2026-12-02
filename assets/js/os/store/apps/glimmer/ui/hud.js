// hud.js — Glimmertal: Fadenkreuz, Schnellleiste, Meldungen, wartende Aktion, Zielanzeige, Uhr, Vorschlagsart, Sicherungsstand
// Schrittanzeige und das Inventar. Eigentümer: Bedienung (U). Vertrag: technik.md 8.6, 9.10, 10.5.
//
// mountHud(root, { blocks, onSlot? }) → { setSlots(slots, active), setTarget(ziel | null), setStatus(text), setPending(boolean),
//                                          setClock(uhr | null), setMode({ suggest }), setSave(state), setStep(view | null), dispose }
//   blocks  = Blocktabelle { list, index } (8.2); Farbfelder aus blocks.list[n].color
//   slots   = [{ blockId, count } | null …] höchstens 9, active = Platz 0…8; count: null = unbegrenzt (Baumeister), ohne Zahl.
//             Die Leiste zeigt so viele Plätze, wie übergeben werden: die Partie gibt alle neun, auch leere (null) und Menge 0.
//             blockId darf auch eine Kennung aus ITEMS sein (content/items.js, 10.5): Name und Farbe aus itemDef, runde Marke
//             statt Würfelfeld, Platz mit data-kind="item" (Blöcke: data-kind="block").
//   ziel    = { hit, adjacent, mode: 'break' | 'place', blockId? } – zeigt, welche Zelle die nächste Aktion trifft; null = neutral
//             ziel.verb (wahlfrei, seit 1K): eigenes Verb der Zielanzeige statt „Abbauen“/„Setzen“, z. B. 'Benutzen' bei einem
//             Block, der sich nicht abbauen, aber benutzen lässt; '' zeigt nur den Namen. Am Element steht es als data-verb.
//   setStatus(text) zeigt eine kurze Meldung (Ablehnungskennungen aus 8.4 werden übersetzt, '' blendet aus)
//   setPending(true) zeigt eine gesendete, noch nicht bestätigte Aktion
//   onSlot(n)  optional: Tippen/Klicken auf einen Platz der Leiste (gleiche Bedeutung wie onAction('slot', n) aus input.js)
//   uhr     = { label: 'HH:MM', day: ab 1, night: boolean } (timeOf aus sim/clock.js, 9.4) – zeigt Uhrzeit und Tag, null blendet aus
//   setMode({ suggest })   zeigt die Vorschlagsart deutlich an: Hinweis oben links, Fadenkreuz und Zielanzeige in Hellblau
//   setSave(state)  'saving' wird gesichert · 'local' auf diesem Gerät gesichert · 'both' auf beiden Geräten gesichert · 'error'
//                   · 'idle' (oder Unbekanntes) blendet aus
//   setStep(view)   Schritt eines Kapitels (View aus chapterView, 10.4) oben links unter Uhr und Sicherungsstand: Zähler, Titel,
//                   Text und daneben die passende Bedienung (stepControl), am Computer mit Taste, bei Touch mit Flächenname.
//                   Kennung [data-glim-step] mit data-step = view.id, data-role = view.role oder '', data-control, data-final.
//                   Gleiche view noch einmal (auch als neues Objekt) ändert nichts am DOM, darf also je Bild gerufen werden.
//                   Ein neuer Schritt hebt sich kurz hervor (data-fresh), ein Rollenwechsel tauscht nur den Text.
//                   final: zeigt den Abschluss und blendet nach STEP_FADE ms aus (data-gone, hidden). null entfernt die Anzeige.
//   dispose()  entfernt alle Elemente und Zeitgeber, mehrfach aufrufbar
// targetMarks(ziel, mode = ziel.mode) → [{ pos, kind: 'hit' | 'adjacent' }]   rein: marks für renderer.draw (8.5)
// reasonText(code) → deutscher Satz zu einer Ablehnungskennung, sonst code selbst · REASONS · SAVE_TEXT
// stepControl(view) → 'thread' | 'use' | 'both' | null   rein: Bedienung neben dem Schritt (view.control, sonst nach role)
// slotDef(blocks, id) → { id, name, color, kind: 'block' | 'item' } | null   rein: Block (außer Luft) oder Gegenstand aus ITEMS
//
// mountInventory(root, { blocks, onBar(bar), onClose }) → { open(inventory), update(inventory), close(), isOpen(), dispose }
//   inventory = { items: { [itemId]: anzahl }, bar?: [itemId | null × 9] } (9.7). Fehlt bar oder ist sie ungültig, gilt fullBar().
//   Zeigt alle Gegenstände mit Menge und die neun Plätze. Ordnen: Gegenstand wählen, dann Platz (oder umgekehrt); zwei Plätze
//   nacheinander tauschen; „Platz leeren“ nimmt den gewählten Platz frei. Am Computer legen die Ziffern 1–9 den gewählten oder
//   fokussierten Gegenstand auf den Platz. Jede Änderung meldet onBar(bar) mit allen neun Plätzen (jede Kennung höchstens
//   einmal) und zeigt sie sofort; update(inventory) übernimmt den bestätigten Stand. Esc, E, „Fertig“ oder ein Tipp neben die
//   Fläche schließen und melden onClose(); close() schließt ohne Meldung.
// fullBar(inventory, order?) → [itemId | null × 9]   rein: gültige bar übernehmen, sonst die Gegenstände in Tabellenfolge
// placeOnBar(bar, itemId, slot) · swapBar(bar, a, b) · clearBar(bar, slot) → neue bar   rein, eine Kennung höchstens einmal
// panelKeys(el, onKey) → release   Tastenführung offener Flächen (auch für ui/avatar.js): solange el die oberste Fläche ist, gehen
//   alle Tasten ohne Strg/Cmd/Alt an onKey(e) und nicht an input.js; onKey liefert true, wenn es die Taste verbraucht hat.
//
// Die Ebene lässt Zeigereingaben durch (pointer-events: none); nur die Plätze der Leiste sind mit onSlot bedienbar und tragen
// [data-glim-ui], damit input.js dort nichts auslöst. Lesbar über heller wie dunkler Szene: helle Zeichen mit dunkler Kontur.
// Das Inventar trägt [data-glim-ui][data-view="inventory"], Bedienelemente data-act (item · slot · clear · close · done) mit
// data-item bzw. data-slot; Zustand für Prüfungen am Wurzelelement: data-open, data-sel ('item:<id>' · 'slot:<n>' · '').

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { itemDef } from '../content/items.js';
import { KEYS } from './input.js';

/** Aus Ziel und Modus die Rahmen für den Renderer: Abbauen markiert den Treffer, Setzen die leere Nachbarzelle. */
export function targetMarks(ziel, mode = ziel?.mode) {
  if (!ziel) return [];
  const pos = mode === 'break' ? ziel.hit : mode === 'place' ? ziel.adjacent : null;
  if (!Array.isArray(pos) || pos.length !== 3) return [];
  return [{ pos: [pos[0], pos[1], pos[2]], kind: mode === 'break' ? 'hit' : 'adjacent' }];
}

/** Ablehnungsgründe aus technik.md 8.4 als kurze Meldung. */
export const REASONS = {
  unknown_actor: 'Diese Figur gehört nicht zur Welt.',
  unknown_kind: 'Das geht hier nicht.',
  stale_action: 'Schon erledigt.',
  out_of_bounds: 'Hier endet das Tal.',
  out_of_reach: 'Zu weit weg.',
  occupied: 'Da ist schon etwas.',
  blocked_by_actor: 'Da steht jemand.',
  no_material: 'Kein Material mehr.',
  nothing_there: 'Da ist nichts zum Abbauen.',
  not_breakable: 'Das lässt sich nicht abbauen.',
  invalid: 'Das passt so nicht.',
  too_many: 'Schon sehr viele Vorschläge – nimm erst welche an.',
  no_ghost: 'Hier ist kein Vorschlag.',
  locked: 'Das geht hier noch nicht – starte die Hofprobe im Startmenü.',
  no_sight: 'Etwas steht im Weg – such dir freie Sicht aufs Ziel.',
  not_lit: 'Zu dunkel – erst muss jemand mit dem Faden hinleuchten.',
  own_thread: 'Du leuchtest selbst – die andere greift zu, während du hältst.',
  not_tillable: 'Hier geht kein Beet – such freies Gras ohne etwas darauf.',
  not_soil: 'Säen geht nur auf Ackerboden – grab erst Gras um.',
};
export const reasonText = (code) => REASONS[code] || String(code ?? '');

/** Sicherungsstand (setSave) als kurze Zeile. */
export const SAVE_TEXT = {
  saving: 'Wird gesichert …',
  local: 'Auf diesem Gerät gesichert',
  both: 'Auf beiden Geräten gesichert',
  error: 'Sichern fehlgeschlagen',
};

/** Was in einem Platz liegt: Block der Tabelle (außer Luft) oder Gegenstand aus ITEMS → { id, name, color, kind } oder null. */
export function slotDef(blocks, id) {
  if (typeof id !== 'string' || !id) return null;
  const n = blocks?.index?.[id];
  const b = Number.isInteger(n) && n > 0 ? blocks.list?.[n] : null;
  if (b) return { id, name: b.name, color: b.color, kind: 'block' };
  const item = itemDef(id);
  return item ? { id, name: item.name, color: item.color, kind: 'item' } : null;
}

// ---------- Schrittanzeige (rein) ----------
/** Nach dieser Zeit blendet der Abschluss eines Kapitels aus (ms). */
export const STEP_FADE = 12000;
const CONTROLS = ['thread', 'use', 'both'];
/**
 * Bedienung neben dem Schritt: view.control, wenn die Schrittfolge sie nennt ('thread' · 'use' · 'both' · null), sonst nach
 * Rolle: Halterin ('light') Faden, die andere ('fetch') Benutzen, ohne aktiven Faden beides. Abschluss: keine.
 */
export function stepControl(view) {
  if (!view || view.final) return null;
  if (Object.hasOwn(view, 'control')) return CONTROLS.includes(view.control) ? view.control : null;
  return view.role === 'light' ? 'thread' : view.role === 'fetch' ? 'use' : 'both';
}
const STEP_FIELDS = ['chapterId', 'chapterName', 'id', 'index', 'count', 'title', 'text', 'role', 'final', 'control'];
const sameStep = (a, b) => !!a && !!b && STEP_FIELDS.every((f) => (a[f] ?? null) === (b[f] ?? null));
const keyName = (act) => String(KEYS[act] || '').replace(/^Key/, '');
const CONTROL_NAME = { thread: 'Faden', use: 'Benutzen' };

// ---------- Leiste ordnen (rein) ----------
const BAR = 9;
const validBar = (bar) => Array.isArray(bar) && bar.length === BAR && bar.every((x) => x === null || (typeof x === 'string' && x))
  && new Set(bar.filter(Boolean)).size === bar.filter(Boolean).length;
/** Neun Plätze: eine gültige bar des Inventars, sonst die Gegenstände in Reihenfolge der Tabelle (order: { [id]: n }). */
export function fullBar(inv, order = {}) {
  if (validBar(inv?.bar)) return inv.bar.slice();
  const rank = (id) => (id in order ? order[id] : 1e9);
  const ids = Object.keys(inv?.items || {}).sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0));
  return Array.from({ length: BAR }, (_, i) => ids[i] ?? null);
}
/** Legt itemId auf Platz slot. Lag es schon auf einem anderen Platz, wandert der bisherige Inhalt von slot dorthin. */
export function placeOnBar(bar, itemId, slot) {
  const out = bar.slice(0, BAR);
  const from = out.indexOf(itemId);
  if (from === slot) return out;
  if (from >= 0) out[from] = out[slot] ?? null;
  out[slot] = itemId;
  return out;
}
export function swapBar(bar, a, b) {
  const out = bar.slice(0, BAR);
  [out[a], out[b]] = [out[b] ?? null, out[a] ?? null];
  return out;
}
export function clearBar(bar, slot) {
  const out = bar.slice(0, BAR);
  out[slot] = null;
  return out;
}

// ---------- Tastenführung offener Flächen ----------
const panels = [];
const editable = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
function panelKey(e) {
  const top = panels.at(-1);
  if (!top || e.metaKey || e.ctrlKey || e.altKey || !top.el.isConnected) return;
  const win = top.el.closest('.win');
  if (win && !win.classList.contains('is-focused')) return;
  if (editable(e.target) && !top.el.contains(e.target)) return;
  if (top.onKey(e)) e.preventDefault();
  e.stopPropagation();          // die Taste gehört der Fläche: input.js bewegt die Figur nicht und meldet kein 'menu'
}
export function panelKeys(el, onKey) {
  const entry = { el, onKey };
  if (!panels.length) window.addEventListener('keydown', panelKey, true);
  panels.push(entry);
  return function release() {
    const i = panels.indexOf(entry);
    if (i < 0) return;
    panels.splice(i, 1);
    if (!panels.length) window.removeEventListener('keydown', panelKey, true);
  };
}
/** Pfeiltasten: Fokus zum nächsten Bedienelement in dieser Richtung (nach Lage auf dem Bildschirm). */
function arrowFocus(box, key) {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
  if (!dir) return false;
  const all = [...box.querySelectorAll('button:not(:disabled)')];
  const cur = document.activeElement && box.contains(document.activeElement) ? document.activeElement : null;
  if (!cur) { all[0]?.focus(); return true; }
  const c = cur.getBoundingClientRect();
  const [cx, cy] = [c.left + c.width / 2, c.top + c.height / 2];
  let best = null;
  let bestScore = Infinity;
  for (const b of all) {
    if (b === cur) continue;
    const r = b.getBoundingClientRect();
    const dx = r.left + r.width / 2 - cx;
    const dy = r.top + r.height / 2 - cy;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 2) continue;
    const score = along + 2.5 * Math.abs(dx * dir[1] + dy * dir[0]);
    if (score < bestScore) { bestScore = score; best = b; }
  }
  best?.focus();
  return true;
}

const OUT = '0 0 0 1px rgba(0, 0, 0, .55)';
style('glimmer-hud', `
.glim-hud { position: absolute; inset: 0; z-index: 5; pointer-events: none; container-type: size; color: #fff;
  font: 500 13px/1.25 system-ui, -apple-system, sans-serif; --slot: clamp(34px, min(7.2cqw, 9.5cqh), 52px); }
.glim-hud-cross { position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; opacity: .78; }
.glim-hud-cross::before, .glim-hud-cross::after { content: ''; position: absolute; left: 50%; top: 50%; background: #fff; box-shadow: ${OUT}, 0 0 4px rgba(0, 0, 0, .5); border-radius: 1px; }
.glim-hud-cross::before { width: 18px; height: 2px; margin: -1px 0 0 -9px; }
.glim-hud-cross::after { width: 2px; height: 18px; margin: -9px 0 0 -1px; }
.glim-hud-cross i { position: absolute; inset: -8px; border-radius: 6px; opacity: 0; transition: opacity .12s; }
.glim-hud-cross i::before { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid var(--glim-aim, #fff);
  box-shadow: ${OUT}, inset ${OUT}; -webkit-mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat;
  mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat; }
.glim-hud-cross[data-mode="break"] { opacity: 1; --glim-aim: #ffb48a; }
.glim-hud-cross[data-mode="place"] { opacity: 1; --glim-aim: #a6ec9a; }
.glim-hud-cross[data-mode="break"] i, .glim-hud-cross[data-mode="place"] i { opacity: 1; }
.glim-hud-cross b { position: absolute; inset: -15px; border-radius: 50%; border: 2.5px solid transparent; border-top-color: #ffe2a6; border-right-color: #ffe2a6;
  box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35); opacity: 0; transition: opacity .15s; }
.glim-hud.is-pending .glim-hud-cross b { opacity: 1; animation: glim-hud-spin .8s linear infinite; }
@keyframes glim-hud-spin { to { transform: rotate(360deg); } }
.glim-hud-aim { position: absolute; left: 50%; top: calc(50% + 26px); transform: translateX(-50%); white-space: nowrap; padding: 2px 9px; border-radius: 9px;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-size: 12px; opacity: 0; transition: opacity .15s; }
.glim-hud-aim.is-on { opacity: 1; }
.glim-hud-aim em { font-style: normal; color: #ffe2a6; }
.glim-hud-status { position: absolute; left: 50%; top: 14px; max-width: min(92%, 440px); transform: translate(-50%, -6px); padding: 7px 14px; border-radius: 12px;
  background: rgba(10, 16, 26, .72); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35); text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .7); opacity: 0; transition: opacity .2s, transform .2s; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-status.is-on { opacity: 1; transform: translate(-50%, 0); }
.glim-hud-bar { position: absolute; left: 50%; bottom: calc(10px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); display: flex; gap: 4px; padding: 5px; border-radius: 14px;
  background: rgba(10, 16, 26, .5); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .2), 0 4px 16px rgba(0, 0, 0, .3); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-slot { position: relative; width: var(--slot); height: var(--slot); padding: 0; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .07);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16); color: inherit; font: inherit; pointer-events: none; touch-action: manipulation; transition: transform .12s, box-shadow .12s; }
.glim-hud.can-pick .glim-hud-slot { pointer-events: auto; cursor: pointer; }
.glim-hud-slot.is-active { transform: translateY(-3px); background: rgba(255, 255, 255, .2); box-shadow: inset 0 0 0 2px #fff, 0 0 0 1.5px rgba(0, 0, 0, .6), 0 0 14px rgba(255, 226, 166, .55); }
.glim-hud-swatch { position: absolute; inset: 22%; border-radius: 4px; background: var(--c); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-hud-swatch.is-item, .glim-inv-sw.is-item { border-radius: 50%; box-shadow: inset 0 0 0 1.5px rgba(0, 0, 0, .4), 0 0 0 1.5px rgba(255, 255, 255, .5);
  background-image: radial-gradient(circle at 34% 30%, rgba(255, 255, 255, .55) 0 12%, transparent 13%),
    radial-gradient(circle at 62% 58%, rgba(60, 30, 0, .45) 0 7%, transparent 8%), radial-gradient(circle at 40% 66%, rgba(60, 30, 0, .45) 0 7%, transparent 8%),
    radial-gradient(circle at 66% 34%, rgba(60, 30, 0, .45) 0 7%, transparent 8%), radial-gradient(circle at 50% 50%, transparent 55%, rgba(0, 0, 0, .3)); }
.glim-hud-swatch.is-item { inset: 25%; }
.glim-hud-slot.is-empty .glim-hud-swatch { opacity: .32; }
.glim-hud-count { position: absolute; right: 3px; bottom: 1px; font-size: 11px; font-weight: 700; text-shadow: 0 0 2px #000, 0 1px 2px #000; }
.glim-hud-key { position: absolute; left: 4px; top: 2px; font-size: 9px; opacity: .7; text-shadow: 0 0 2px #000; }
.glim-hud-name { position: absolute; left: 50%; bottom: calc(var(--slot) + 26px); transform: translateX(-50%); padding: 2px 10px; border-radius: 9px; white-space: nowrap;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-weight: 600; opacity: 0; transition: opacity .3s; }
.glim-hud-name.is-on { opacity: 1; transition: opacity .1s; }
@media (hover: none), (pointer: coarse) { .glim-hud-key { display: none; } }
@media (prefers-reduced-motion: reduce) { .glim-hud.is-pending .glim-hud-cross b, .glim-hud-save[data-state="saving"] i { animation: none; } }
.glim-hud.is-suggest .glim-hud-cross[data-mode="break"], .glim-hud.is-suggest .glim-hud-cross[data-mode="place"] { --glim-aim: #9fd4ff; }
.glim-hud.is-suggest .glim-hud-aim { box-shadow: inset 0 0 0 1.5px #9fd4ff; }
.glim-hud.is-suggest .glim-hud-aim em { color: #cfe9ff; }
.glim-hud-info { position: absolute; left: calc(12px + env(safe-area-inset-left, 0px)); top: calc(12px + env(safe-area-inset-top, 0px));
  display: flex; flex-direction: column; align-items: flex-start; gap: 6px; max-width: calc(50% - 40px); }
.glim-hud-pill { display: flex; align-items: center; gap: 8px; padding: 5px 12px 5px 10px; border-radius: 13px; background: rgba(10, 16, 26, .66);
  box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 14px rgba(0, 0, 0, .3); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); white-space: nowrap; }
.glim-hud-pill[hidden] { display: none; }
.glim-hud-pill i { flex: none; position: relative; width: 12px; height: 12px; border-radius: 50%; }
.glim-hud-clock b { font-size: 15px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: .02em; }
.glim-hud-clock span { font-size: 12px; color: rgba(255, 255, 255, .78); }
.glim-hud-clock i { background: #ffd36b; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), 0 0 9px rgba(255, 211, 107, .85); }
.glim-hud-clock[data-night="true"] i { background: transparent; box-shadow: inset -4px -1px 0 0 #e2e8ff; transform: rotate(-20deg); }
.glim-hud-mode { flex-direction: column; align-items: flex-start; gap: 1px; padding: 6px 13px; border: 2px dashed #9fd4ff; background: rgba(16, 38, 66, .78); }
.glim-hud-mode b { font-size: 13.5px; color: #dff0ff; }
.glim-hud-mode span { font-size: 11.5px; color: rgba(223, 240, 255, .82); }
.glim-hud-save { font-size: 12px; }
.glim-hud-save[data-state="saving"] i { border: 2px solid rgba(255, 226, 166, .35); border-top-color: #ffe2a6; animation: glim-hud-spin .8s linear infinite; box-sizing: border-box; }
.glim-hud-save[data-state="local"] i, .glim-hud-save[data-state="both"] i { background: #a6ec9a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-save[data-state="both"] i::after { content: ''; position: absolute; left: 7px; top: 0; width: 12px; height: 12px; border-radius: 50%; background: #a6ec9a;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-save[data-state="both"] i { margin-right: 7px; }
.glim-hud-save[data-state="error"] { background: rgba(120, 30, 20, .78); }
.glim-hud-save[data-state="error"] i { background: #ff8a7a; box-shadow: 0 0 0 1px rgba(0, 0, 0, .35); }
.glim-hud-step { box-sizing: border-box; width: min(320px, calc(50cqw - 40px)); display: flex; flex-direction: column; gap: 3px; padding: 8px 12px 10px;
  border-radius: 14px; border-left: 3px solid #f3c76b; background: rgba(10, 16, 26, .74); white-space: normal; overflow-wrap: break-word;
  box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 16px rgba(0, 0, 0, .35); text-shadow: 0 1px 2px rgba(0, 0, 0, .7);
  -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); transition: opacity .6s, transform .6s; }
.glim-hud-step[hidden] { display: none; }
.glim-hud-step header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 10px; }
.glim-hud-step-count { font-size: 11.5px; font-weight: 650; letter-spacing: .03em; color: #ffe2a6; }
.glim-hud-step-title { font-size: 15px; font-weight: 700; line-height: 1.25; }
.glim-hud-step-text { margin: 0; font-size: 13px; line-height: 1.32; color: rgba(255, 255, 255, .9); }
.glim-hud-step-do { display: flex; flex-wrap: wrap; gap: 4px; }
.glim-hud-step-ctl { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px 2px 3px; border-radius: 9px; font-size: 12px; font-weight: 650;
  background: rgba(255, 255, 255, .1); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .24); white-space: nowrap; }
.glim-hud-step-ctl kbd { min-width: 18px; padding: 0 4px; border-radius: 5px; box-sizing: border-box; text-align: center; font: 700 11.5px/18px system-ui, sans-serif;
  color: #1b2a36; background: #f6f1e4; box-shadow: 0 1.5px 0 rgba(0, 0, 0, .55); text-shadow: none; }
.glim-hud-step-ctl i { display: none; width: 14px; height: 14px; margin: 2px 0 2px 2px; border-radius: 50%; border: 2px solid var(--ring, #fff);
  background: rgba(14, 22, 34, .5); box-sizing: border-box; }
.glim-hud-step-ctl[data-act="thread"] { --ring: #ffcf5a; }
.glim-hud-step-ctl[data-act="use"] { --ring: #e6c2ff; }
@media (hover: none), (pointer: coarse) { .glim-hud-step-ctl kbd { display: none; } .glim-hud-step-ctl i { display: block; } }
.glim-input:has(> .glim-touch) .glim-hud-step-ctl kbd { display: none; }
.glim-input:has(> .glim-touch) .glim-hud-step-ctl i { display: block; }
.glim-hud-step[data-fresh] { animation: glim-hud-fresh 2.2s ease-out; }
@keyframes glim-hud-fresh { 0% { transform: translateX(-10px); box-shadow: 0 0 0 2px #ffe2a6, 0 0 26px rgba(255, 214, 110, .9); background: rgba(70, 52, 18, .9); }
  60% { transform: none; box-shadow: 0 0 0 2px rgba(255, 226, 166, .8), 0 0 20px rgba(255, 214, 110, .6); } }
.glim-hud-step[data-final="true"] { border-left-color: #a6ec9a; }
.glim-hud-step[data-final="true"] .glim-hud-step-count { color: #c8f5bf; }
.glim-hud-step[data-gone] { opacity: 0; transform: translateY(-6px); }
@media (prefers-reduced-motion: reduce) { .glim-hud-step[data-fresh] { animation: none; box-shadow: 0 0 0 2px #ffe2a6; } .glim-hud-step { transition: none; } }

.glim-inv { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; padding: 16px; box-sizing: border-box;
  background: rgba(6, 10, 18, .5); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); color: #f6f1e4;
  font: 500 14px/1.35 system-ui, -apple-system, sans-serif; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.glim-inv[hidden] { display: none; }
.glim-inv-box { display: flex; flex-direction: column; gap: 12px; width: min(580px, 100%); max-height: 100%; box-sizing: border-box; overflow: auto; padding: 18px;
  border-radius: 22px; border: .5px solid rgba(255, 232, 180, .3); box-shadow: 0 18px 60px rgba(0, 0, 0, .5);
  background: radial-gradient(70% 40% at 50% 0%, rgba(255, 214, 130, .2), transparent 70%), linear-gradient(180deg, rgba(20, 35, 58, .97), rgba(29, 63, 58, .97)); }
.glim-inv-head { display: flex; align-items: center; gap: 10px; }
.glim-inv-head h2 { flex: 1; margin: 0; font-size: 22px; font-weight: 700; }
.glim-inv h3 { margin: 4px 0 0; font-size: 13px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .7); }
.glim-inv p { margin: 0; font-size: 13.5px; color: rgba(246, 241, 228, .78); }
.glim-inv button { min-width: 44px; min-height: 44px; border: .5px solid rgba(255, 232, 180, .32); border-radius: 14px; background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; font-weight: 600; touch-action: manipulation; transition: background .15s, transform .12s, box-shadow .15s; }
.glim-inv button:not(:disabled):hover { background: rgba(255, 244, 214, .22); }
.glim-inv button:not(:disabled):active { transform: scale(.97); }
.glim-inv button:disabled { opacity: .45; }
.glim-inv button:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 2px; }
.glim-inv button.main { padding: 0 20px; background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-inv button.main:not(:disabled):hover { background: #ffd98a; }
.glim-inv button[data-act="close"] { width: 44px; padding: 0; font-size: 22px; line-height: 1; }
.glim-inv-items { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.glim-inv-items button { display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 8px 12px 8px 9px; text-align: left; }
.glim-inv-items button small { display: block; font-size: 12px; font-weight: 500; color: rgba(246, 241, 228, .72); }
.glim-inv-items .glim-inv-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.glim-inv-empty { padding: 14px; border-radius: 14px; background: rgba(0, 0, 0, .2); text-align: center; }
.glim-inv-sw { flex: none; width: 34px; height: 34px; border-radius: 8px; background: var(--c, transparent); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-inv-items .glim-inv-sw.is-item { width: 30px; height: 30px; margin: 2px; }
.glim-inv-bar button .glim-inv-sw.is-item { width: 50%; height: 50%; }
.glim-inv-bar { display: grid; grid-template-columns: repeat(9, minmax(44px, 1fr)); gap: 6px; }
.glim-inv-bar button { position: relative; aspect-ratio: 1; padding: 0; border-radius: 12px; display: grid; place-items: center; }
.glim-inv-bar button .glim-inv-sw { width: 58%; height: 58%; }
.glim-inv-bar button.is-zero .glim-inv-sw { opacity: .35; }
.glim-inv-bar button i { position: absolute; left: 5px; top: 3px; font-size: 10.5px; font-style: normal; opacity: .75; }
.glim-inv-bar button b { position: absolute; right: 5px; bottom: 2px; font-size: 11.5px; text-shadow: 0 0 2px #000, 0 1px 2px #000; }
.glim-inv button.is-sel { background: rgba(255, 226, 166, .3); box-shadow: inset 0 0 0 2.5px #ffe2a6, 0 0 14px rgba(255, 226, 166, .45); }
.glim-inv-foot { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.glim-inv-foot button { padding: 0 16px; }
`);

const rgb = (c) => (Array.isArray(c) ? `rgb(${c[0]} ${c[1]} ${c[2]})` : 'transparent');

export function mountHud(root, { blocks, onSlot = null } = {}) {
  const def = (id) => slotDef(blocks, id);
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let gone = false;
  let slots = [];
  let active = 0;
  let target = null;
  let statusTimer = 0;
  let nameTimer = 0;

  const ring = h('b');
  const cross = h('div.glim-hud-cross', { dataset: { mode: 'none' } }, h('i'), ring);
  const aim = h('div.glim-hud-aim', { 'aria-hidden': 'true' });
  const status = h('div.glim-hud-status', { role: 'status', 'aria-live': 'polite' });
  const bar = h('div.glim-hud-bar', { dataset: { glimUi: '' }, role: 'toolbar', 'aria-label': 'Schnellleiste' });
  const name = h('div.glim-hud-name', { 'aria-hidden': 'true' });
  const clockTime = h('b');
  const clockDay = h('span');
  const clock = h('div.glim-hud-pill.glim-hud-clock', { hidden: true, dataset: { night: 'false' } }, h('i'), clockTime, clockDay);
  const mode = h('div.glim-hud-pill.glim-hud-mode', { hidden: true, role: 'status' }, h('b', 'Vorschlagsart an'), h('span', 'Setzen schlägt vor, Annehmen baut'));
  const saveText = h('span');
  const save = h('div.glim-hud-pill.glim-hud-save', { hidden: true, role: 'status', 'aria-live': 'polite', dataset: { state: 'idle' } }, h('i'), saveText);
  const info = h('div.glim-hud-info', clock, mode, save);
  let step = null;             // { el, view, timer, fresh }
  let suggest = false;
  const el = h('div.glim-hud', { class: typeof onSlot === 'function' ? 'can-pick' : '' }, cross, aim, info, status, name, bar);
  root.append(el);
  const pick = (e) => {
    const b = e.target.closest('.glim-hud-slot');
    if (!b || gone || typeof onSlot !== 'function') return;
    e.preventDefault();
    onSlot(Number(b.dataset.slot));
  };
  bar.addEventListener('click', pick);

  function drawTarget() {
    const marks = targetMarks(target);
    const mode = marks.length ? target.mode : 'none';
    cross.dataset.mode = mode;
    cross.dataset.cell = marks.length ? marks[0].pos.join(',') : '';
    if (!marks.length) { aim.classList.remove('is-on'); return; }
    let what;
    if (mode === 'break') what = def(target.blockId)?.name || '';
    else if (suggest) what = def(slots[active]?.blockId)?.name || '';
    else { const s = slots[active]; what = s && (s.count === null || s.count > 0) ? def(s.blockId)?.name || '' : 'kein Material'; }
    // Ein Gegenstand ohne Block (Saat) wird nicht gesetzt, sondern benutzt (10.7)
    const item = mode === 'place' && !suggest && def(slots[active]?.blockId)?.kind === 'item';
    const own = !suggest && typeof target.verb === 'string';                 // die Sitzung nennt das Verb selbst (ziel.verb)
    const verb = own ? target.verb : suggest ? (mode === 'break' ? 'Vorschlag entfernen' : 'Vorschlagen') : mode === 'break' ? 'Abbauen' : item ? 'Benutzen' : 'Setzen';
    aim.replaceChildren(verb, verb && what ? ' · ' : '', what ? h('em', what) : '');
    aim.dataset.verb = verb;
    aim.classList.add('is-on');
  }
  function dropStep() {
    if (!step) return;
    for (const t of [step.timer, step.fresh]) { clearTimeout(t); timers.delete(t); }
    step.el?.remove();
    step = null;
  }
  /** Schrittanzeige zeichnen; fresh: neuer Schritt (hervorheben, beim Abschluss Ausblenden planen). */
  function drawStep(fresh) {
    const v = step.view;
    const ctl = stepControl(v);
    const chip = (act) => h('span.glim-hud-step-ctl', { dataset: { act } },
      h('kbd', { dataset: { dev: 'key' }, title: `Taste ${keyName(act)}` }, keyName(act)), h('i', { dataset: { dev: 'touch' }, 'aria-hidden': 'true' }),
      h('span', CONTROL_NAME[act]));
    const count = v.final ? `${v.chapterName || 'Kapitel'} geschafft` : `Schritt ${v.index} von ${v.count}`;
    const doEl = ctl ? h('span.glim-hud-step-do', { 'aria-label': `Bedienung: ${ctl === 'both' ? 'Faden oder Benutzen' : CONTROL_NAME[ctl]}` },
      ...(ctl === 'both' ? ['thread', 'use'] : [ctl]).map(chip)) : null;
    let el = step.el;
    if (!el) { el = step.el = h('section.glim-hud-step', { role: 'status', 'aria-live': 'polite' }); info.append(el); }
    el.setAttribute('aria-label', `${v.chapterName || 'Kapitel'}: ${count}`);
    Object.assign(el.dataset, { glimStep: '', step: String(v.id ?? ''), role: v.role || '', control: ctl || '', final: String(!!v.final), chapter: String(v.chapterId ?? '') });
    el.replaceChildren(h('header', h('span.glim-hud-step-count', count), doEl), h('b.glim-hud-step-title', String(v.title ?? '')),
      v.text ? h('p.glim-hud-step-text', String(v.text)) : '');
    if (!fresh) return;                                       // Rollenwechsel: nur der Inhalt, keine neue Hervorhebung
    delete el.dataset.gone;
    el.hidden = false;
    delete el.dataset.fresh;
    void el.offsetWidth;                                      // Hervorhebung neu starten
    el.dataset.fresh = '';
    const s = step;
    s.fresh = later(() => { delete el.dataset.fresh; }, 2400);
    if (v.final) {
      s.timer = later(() => {
        s.faded = true;
        el.dataset.gone = '';
        s.timer = later(() => { if (s.faded) el.hidden = true; }, 700);
      }, STEP_FADE);
    }
  }
  function showName() {
    const s = slots[active];
    const d = s ? def(s.blockId) : null;
    clearTimeout(nameTimer);
    timers.delete(nameTimer);
    if (!d) { name.classList.remove('is-on'); return; }
    name.textContent = d.name;
    name.classList.add('is-on');
    nameTimer = later(() => name.classList.remove('is-on'), 1600);
  }

  return {
    setSlots(list = [], act = active) {
      if (gone) return;
      const before = slots[active]?.blockId;
      const moved = act !== active;
      slots = (list || []).slice(0, 9);
      active = Math.max(0, Math.min(8, act | 0));
      bar.replaceChildren(...Array.from({ length: Math.max(slots.length, 1) }, (_, i) => {
        const s = slots[i] || null;
        const d = s ? def(s.blockId) : null;
        const free = !!s && s.count === null;          // unbegrenzt: keine Zahl, nie leer
        const count = s ? s.count | 0 : 0;
        return h('button.glim-hud-slot', {
          type: 'button', tabIndex: -1, dataset: { slot: i, block: s?.blockId || '', kind: d?.kind || '' },
          class: [i === active ? 'is-active' : '', !s || (!free && count <= 0) ? 'is-empty' : ''].filter(Boolean).join(' '),
          'aria-label': `${i + 1}: ${d ? (free ? d.name : `${d.name}, ${count}`) : 'leer'}`, 'aria-pressed': String(i === active),
        },
        h('span.glim-hud-key', String(i + 1)),
        d ? h('span.glim-hud-swatch', { class: d.kind === 'item' ? 'is-item' : '', style: { '--c': rgb(d.color) } }) : null,
        d && !free ? h('span.glim-hud-count', String(count)) : null);
      }));
      if (moved || before !== slots[active]?.blockId) showName();
      drawTarget();
    },
    setTarget(ziel) {
      if (gone) return;
      target = ziel && (ziel.mode === 'break' || ziel.mode === 'place') ? { ...ziel } : null;
      drawTarget();
    },
    setStatus(text) {
      if (gone) return;
      const msg = reasonText(text);
      clearTimeout(statusTimer);
      timers.delete(statusTimer);
      if (!msg) { status.classList.remove('is-on'); return; }
      status.textContent = msg;
      status.classList.add('is-on');
      statusTimer = later(() => status.classList.remove('is-on'), 3200);
    },
    setPending(on) {
      if (gone) return;
      el.classList.toggle('is-pending', !!on);
      el.setAttribute('aria-busy', on ? 'true' : 'false');
    },
    setClock(uhr) {
      if (gone) return;
      clock.hidden = !uhr;
      if (!uhr) return;
      clockTime.textContent = String(uhr.label ?? '');
      clockDay.textContent = Number.isFinite(uhr.day) ? `Tag ${uhr.day}` : '';
      clock.dataset.night = String(!!uhr.night);
      clock.setAttribute('aria-label', `${uhr.night ? 'Nacht' : 'Tag'}, ${clockTime.textContent} Uhr${clockDay.textContent ? `, ${clockDay.textContent}` : ''}`);
    },
    setMode({ suggest: on = false } = {}) {
      if (gone) return;
      suggest = !!on;
      mode.hidden = !suggest;
      el.classList.toggle('is-suggest', suggest);
      drawTarget();
    },
    setSave(state) {
      if (gone) return;
      const text = Object.hasOwn(SAVE_TEXT, state) ? SAVE_TEXT[state] : '';
      save.hidden = !text;
      save.dataset.state = text ? state : 'idle';
      saveText.textContent = text || '';
    },
    setStep(view) {
      if (gone) return;
      if (!view || typeof view !== 'object') { dropStep(); return; }
      if (step && sameStep(step.view, view)) return;          // je Bild gerufen: gleiche Sicht ändert nichts
      const fresh = !step || step.view.chapterId !== view.chapterId || step.view.id !== view.id;
      if (!step) { step = { el: null, view: null, timer: 0, fresh: 0, faded: false }; }
      if (fresh) {
        for (const t of [step.timer, step.fresh]) { clearTimeout(t); timers.delete(t); }
        step.faded = false;
      }
      // Kopie der Felder; control nur, wenn die view es nennt (sonst gilt die Rolle, stepControl)
      step.view = STEP_FIELDS.reduce((o, f) => (f !== 'control' || Object.hasOwn(view, f) ? ((o[f] = view[f] ?? null), o) : o), {});
      drawStep(fresh);
    },
    dispose() {
      if (gone) return;
      gone = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      bar.removeEventListener('click', pick);
      el.remove();
    },
  };
}

export function mountInventory(root, { blocks, onBar = () => {}, onClose = () => {} } = {}) {
  const order = blocks?.index || {};
  const def = (id) => slotDef(blocks, id);
  const nameOf = (id) => def(id)?.name || id;
  let gone = false;
  let shown = false;
  let items = {};
  let bar = Array(BAR).fill(null);
  let sel = null;                 // { kind: 'item', id } | { kind: 'slot', index }
  let release = null;
  const call = (fn, ...args) => { try { fn(...args); } catch (err) { console.error('[glimmer/inventar]', err); } };

  const list = h('div.glim-inv-items', { role: 'group', 'aria-label': 'Gegenstände' });
  const slots = h('div.glim-inv-bar', { role: 'group', 'aria-label': 'Leiste' });
  const clear = h('button', { type: 'button', dataset: { act: 'clear' }, disabled: true }, 'Platz leeren');
  const box = h('div.glim-inv-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Inventar' },
    h('div.glim-inv-head', h('h2', 'Inventar'), h('button', { type: 'button', dataset: { act: 'close' }, 'aria-label': 'Schließen' }, '×')),
    h('p', 'Wähle einen Gegenstand und dann einen Platz der Leiste. Zwei Plätze nacheinander tauschen. Am Computer gehen auch die Ziffern 1–9.'),
    list,
    h('h3', 'Leiste'),
    slots,
    h('div.glim-inv-foot', clear, h('button.main', { type: 'button', dataset: { act: 'done' } }, 'Fertig')));
  const el = h('div.glim-inv', { hidden: true, dataset: { glimUi: '', view: 'inventory', open: 'false', sel: '' } }, box);
  root.append(el);

  const swatch = (id) => { const d = def(id); return h('span.glim-inv-sw', { class: d?.kind === 'item' ? 'is-item' : '', dataset: { kind: d?.kind || '' }, style: { '--c': rgb(d?.color) } }); };
  const keyOf = (b) => (b?.dataset.act === 'item' ? `item:${b.dataset.item}` : b?.dataset.act === 'slot' ? `slot:${b.dataset.slot}` : b?.dataset.act || '');
  function render() {
    const focused = el.contains(document.activeElement) ? keyOf(document.activeElement) : '';
    const ids = [...new Set([...Object.keys(items), ...bar.filter(Boolean)])]
      .sort((a, b) => (order[a] ?? 1e9) - (order[b] ?? 1e9) || (a < b ? -1 : a > b ? 1 : 0));
    list.replaceChildren(...(ids.length ? ids.map((id) => {
      const n = items[id] | 0;
      const at = bar.indexOf(id);
      const on = sel?.kind === 'item' && sel.id === id;
      return h('button', {
        type: 'button', dataset: { act: 'item', item: id }, class: on ? 'is-sel' : '', 'aria-pressed': String(on),
        'aria-label': `${nameOf(id)}, ${n} Stück${at >= 0 ? `, auf Platz ${at + 1}` : ''}`,
      }, swatch(id), h('span.glim-inv-name', nameOf(id), h('small', `${n} Stück${at >= 0 ? ` · Platz ${at + 1}` : ''}`)));
    }) : [h('div.glim-inv-empty', 'Noch nichts gesammelt.')]));
    slots.replaceChildren(...bar.map((id, i) => {
      const on = sel?.kind === 'slot' && sel.index === i;
      const n = id ? items[id] | 0 : 0;
      return h('button', {
        type: 'button', dataset: { act: 'slot', slot: i }, class: [on ? 'is-sel' : '', id && !n ? 'is-zero' : ''].filter(Boolean).join(' '),
        'aria-pressed': String(on), 'aria-label': `Platz ${i + 1}: ${id ? `${nameOf(id)}, ${n} Stück` : 'frei'}`,
      }, h('i', String(i + 1)), id ? swatch(id) : null, id ? h('b', String(n)) : null);
    }));
    clear.disabled = !(sel?.kind === 'slot' && bar[sel.index]);
    el.dataset.sel = sel ? (sel.kind === 'item' ? `item:${sel.id}` : `slot:${sel.index}`) : '';
    if (focused) [...el.querySelectorAll('button')].find((b) => keyOf(b) === focused)?.focus({ preventScroll: true });
  }
  function commit(next) {
    sel = null;
    const same = next.every((x, i) => x === bar[i]);
    bar = next;
    render();
    if (!same) call(onBar, bar.slice());
  }
  function choose(b) {
    if (!b || gone || !shown) return;
    const act = b.dataset.act;
    if (act === 'close' || act === 'done') { hide(true); return; }
    if (act === 'clear') { if (sel?.kind === 'slot') commit(clearBar(bar, sel.index)); return; }
    if (act === 'item') {
      const id = b.dataset.item;
      if (sel?.kind === 'slot') { commit(placeOnBar(bar, id, sel.index)); return; }
      sel = sel?.kind === 'item' && sel.id === id ? null : { kind: 'item', id };
    } else if (act === 'slot') {
      const i = Number(b.dataset.slot);
      if (sel?.kind === 'item') { commit(placeOnBar(bar, sel.id, i)); return; }
      if (sel?.kind === 'slot' && sel.index !== i) { commit(swapBar(bar, sel.index, i)); return; }
      sel = sel?.kind === 'slot' ? null : { kind: 'slot', index: i };
    }
    render();
  }
  /** Ziffer n: gewählten oder fokussierten Gegenstand auf Platz n legen, gewählten oder fokussierten Platz mit n tauschen. */
  function digit(i) {
    const f = el.contains(document.activeElement) ? document.activeElement : null;
    const pick = sel || (f?.dataset.act === 'item' ? { kind: 'item', id: f.dataset.item } : f?.dataset.act === 'slot' ? { kind: 'slot', index: Number(f.dataset.slot) } : null);
    if (pick?.kind === 'item') commit(placeOnBar(bar, pick.id, i));
    else if (pick?.kind === 'slot' && pick.index !== i) commit(swapBar(bar, pick.index, i));
    else { sel = { kind: 'slot', index: i }; render(); }
    el.querySelector(`[data-act="slot"][data-slot="${i}"]`)?.focus({ preventScroll: true });
  }
  el.addEventListener('click', (e) => {
    if (e.target === el) { hide(true); return; }      // Tipp neben die Fläche
    choose(e.target.closest('button'));
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  function onKey(e) {
    if (e.key === 'Escape' || e.code === 'KeyE') { hide(true); return true; }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) { if (!e.repeat) digit(Number(m[1]) - 1); return true; }
    return arrowFocus(box, e.key);
  }
  function take(inv) {
    items = { ...(inv?.items || {}) };
    bar = fullBar(inv, order);
  }
  function hide(user) {
    if (!shown) return;
    shown = false;
    sel = null;
    release?.();
    release = null;
    el.hidden = true;
    el.dataset.open = 'false';
    el.dataset.sel = '';
    if (el.contains(document.activeElement)) document.activeElement.blur();
    if (user) call(onClose);
  }
  return {
    open(inv) {
      if (gone) return;
      take(inv);
      sel = null;
      if (!shown) { shown = true; release = panelKeys(el, onKey); }
      el.hidden = false;
      el.dataset.open = 'true';
      render();
      (list.querySelector('button') || slots.querySelector('button'))?.focus({ preventScroll: true });
    },
    update(inv) {
      if (gone) return;
      take(inv);
      if (sel?.kind === 'item' && !(sel.id in items) && !bar.includes(sel.id)) sel = null;
      render();
    },
    close() { hide(false); },
    isOpen: () => shown,
    dispose() {
      if (gone) return;
      hide(false);
      gone = true;
      el.remove();
    },
  };
}
