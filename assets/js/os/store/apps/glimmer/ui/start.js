// start.js — Glimmertal: Startmenü. Welten öffnen und anlegen, beitreten, Baumeister starten. Eigentümer: Integration (I).
//
// mountStart(root, { onOpen, onJoin, onBuild, onProbe, stage, worlds, onNew, onWorld, onAsk, onRemove, onExport, onImport }) → dispose
//   Ein Weg ist nur anwählbar, wenn sein Rückruf übergeben wurde – so zeigt der lokale Store-Stand genau das, was schon
//   zusammengeführt ist. stage = { label, note } beschreibt die Ausbaustufe unter den Knöpfen.
//   onProbe()                Hofprobe (technik.md 10.7): legt bei jedem Klick eine neue Welt an. Der Weg erscheint nur mit Rückruf.
//   Ohne `worlds` öffnet „Welt öffnen“ sofort eine neue Welt (onOpen). Mit `worlds` zeigt das Menü die Welten dieses Profils:
//     worlds = null (lädt noch) oder [{ worldId, name, savedAt, shared, sharedBefore?, seen? }…]   shared: der Stand ist auf beiden
//              Geräten gesichert · sharedBefore: gemeinsam gesichert, danach auf diesem Gerät weitergespielt
//     onWorld(worldId)         Welt öffnen und einladen
//     onNew(name, { dayLength })   neue Welt anlegen (Name 1 bis 40 Zeichen, Vorgabe „Unser Hof“). dayLength (7N): 10, 14 oder
//                              20 Minuten je Spieltag, Vorgabe 14. Die Wahl gilt für die Welt und lässt sich später nicht ändern
//                              (sim/clock.js, applyDayLength). Ein Eintrag der Weltliste darf dayLength tragen: dann steht sie
//                              unter dem Namen, sofern sie nicht 14 ist.
//     onAsk(worldId) → Promise vor der Löschfrage: Die Sitzung liest die Liste frisch (setWorlds), erst danach erscheint die Frage.
//     onRemove(worldId, seen)  nach Rückfrage, seen = das Feld des Eintrags, aus dem die Frage entstand. Sie sagt, ob es die einzige Kopie ist, und bietet dann erst die Datei an (S12) · onExport(worldId) · onImport(text, dateiname, File.lastModified)
//     dispose.ask(worldId)     Löschfrage noch einmal stellen, weil sich der Stand geändert hat. Sie nennt den Grund und rollt in den Blick, „Löschen“ gilt erst nach AGAIN_MS
//     fullscreen = { label, run }   Knopf „Vollbild“ unter der Liste, ohne Angabe fehlt er
//     onLater()                „Später“ im Hinweis auf den Home-Bildschirm (S2)
//   dispose.setKeep(platform)  Hinweis „Eure Welten können verloren gehen.“ über der Weltliste: 'ios' | 'safari' | null (aus)
//   dispose.setWorlds(list)    Liste ersetzen · dispose.notice(text, kind = 'info' | 'error')   Meldung unter der Liste
// Kennungen für Prüfungen: Wege [data-way="open" | "probe" | "join" | "build"], Formular [data-field="world-name"], Tageslänge
// [data-field="day-length"] mit Wahlknöpfen [data-day-length="10" | "14" | "20"] (role="radio", aria-checked), [data-act="create" |
// "create-cancel" | "import-world"], je Welt [data-world="<id>"] mit [data-act="open-world" | "export-world" | "remove-world" |
// "keep-how" | "keep-later" im Hinweis [data-field="keep"] |
// "remove-first-export" | "remove-yes" | "remove-no"], Meldung .glim-start-note[data-kind] (rollt ins Bild, wenn sie erscheint). Weltnamen brechen um statt
// gekürzt zu werden, damit „… (Kopie)“ lesbar bleibt.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

import { controlSvg } from './pixels.js';
import { DAY_LENGTHS, DEFAULT_DAY_LENGTH } from '../sim/clock.js';
import { stampText } from './hud.js';
import { titleMark, valleyPicture } from './valley.js';

style('glimmer-start', `
.glim-start { position: relative; flex: 1; min-height: 0; overflow: auto; container: glim-start / inline-size;
  background: #192923; color: #fff3d8; }
.glim-start-box { height: 100%; min-height: 100%; display: grid; grid-template-columns: minmax(0, 1fr) minmax(370px, 46%); }
.glim-start-cover { position: relative; isolation: isolate; overflow: hidden; min-height: 0; background: #243b41;
  display: flex; flex-direction: column; justify-content: space-between; padding: clamp(24px, 4cqw, 54px); }
.glim-valley { position: absolute; z-index: -1; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 63%; image-rendering: pixelated; }
.glim-cover-head { display: grid; justify-items: start; gap: 12px; }
.glim-cover-head > i { display: block; width: 38px; color: #ffce77; filter: drop-shadow(2px 2px #735c44); }
.glim-cover-head svg { display: block; width: 100%; }
.glim-start h1 { width: min(94%, 370px); position: relative; margin: 0; }
.glim-start h1 span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.glim-start p { margin: 0; }
.glim-cover-head p { max-width: 34ch; font: 16px/1.5 Georgia, serif; color: #fff1d2; text-shadow: 0 1px 2px #152b30; }
.glim-start-stage { max-width: 42ch; padding: 10px 12px; border-left: 3px solid #d5ad6c; background: #192d29ed;
  color: #dfdfc9; font-size: 13px; line-height: 1.45; }
.glim-start-stage b { display: block; margin-bottom: 3px; color: #f7d599; font: bold 13px/1.4 ui-monospace, monospace; }
.glim-start-menu { min-width: 0; min-height: 0; overflow: auto; display: flex; flex-direction: column; justify-content: safe center; align-items: stretch;
  gap: 14px; padding: clamp(18px, 2.8cqw, 38px); border-left: 4px solid #826646;
  background: repeating-linear-gradient(0deg,#27322c 0 2px,#2a352e 2px 44px,#2c382f 44px 46px); }
.glim-start-list, .glim-worlds { display: grid; gap: 9px; }
.glim-start h2 { margin: 0; color: #ebcb92; font: bold 13px/1.4 ui-monospace, monospace; text-transform: uppercase; letter-spacing: .1em; }
.glim-start button, .glim-start input { color: inherit; font: inherit; }
.glim-start button { min-width: 44px; min-height: 44px; padding: 6px 12px; touch-action: manipulation; }
.glim-start-list button { display: grid; grid-template-columns: 35px 1fr auto; grid-template-rows: auto auto; column-gap: 12px;
  min-height: 55px; padding: 8px 14px; align-content: center; text-align: left; }
.glim-start-list button i { grid-row: 1 / 3; align-self: center; width: 30px; color: #efc584; }
.glim-start-list button i svg { display: block; width: 100%; }
.glim-start-list button span { grid-column: 2; font-size: 16px; font-weight: 700; }
.glim-start-list button small { grid-column: 2; font-size: 13px; color: #e6decb; }
.glim-start-list button .glim-start-needs { display: none; color: #ffe2a6; }
@media (max-width: 719.98px) { .glim-start-list button .glim-start-needs { display: block; } }
.glim-start-list button::after { content: ''; grid-area: 1 / 3 / 3 / 4; width: 6px; height: 6px; align-self: center;
  border-top: 2px solid #d8c29b; border-right: 2px solid #d8c29b; transform: rotate(45deg); }
.glim-world { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 12px; }
.glim-world-text { display: flex; flex-direction: column; width: 100%; min-width: 0; margin-bottom: 3px; }
.glim-world-text b { font-size: 16px; line-height: 1.35; overflow-wrap: anywhere; }
.glim-world-text small { font-size: 12px; line-height: 1.4; color: #d7d9c6; }
.glim-world-text small.shared { color: #bdd9ad; }
.glim-world-empty { padding: 12px; font-size: 14px; line-height: 1.4; }
.glim-keep { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px; border-left: 4px solid #f3c76b; }
.glim-keep p, .glim-keep ol, .glim-keep h3 { flex: 1 1 100%; margin: 0; font-size: 14px; line-height: 1.45; }
.glim-keep h3 { font-size: 15px; }
.glim-keep ol { display: grid; gap: 6px; padding-left: 22px; list-style: decimal; }
.glim-new { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px; }
.glim-new input { flex: 1 1 100%; width: 0; min-height: 44px; padding: 6px 12px; }
.glim-new-day { flex: 1 1 100%; display: grid; gap: 6px; margin: 2px 0 4px; padding: 0; border: 0; min-width: 0; }
.glim-new-day legend { padding: 0; margin-bottom: 6px; font-size: 13px; font-weight: 700; color: #ebcb92; }
.glim-new-day-opts { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.glim-new-day-opts button { display: grid; gap: 1px; justify-items: center; padding: 6px 4px; }
.glim-new-day-opts button b { font-size: 15px; }
.glim-new-day-opts button small { font-size: 12px; color: #e6decb; }
.glim-new-day-opts button[aria-checked="true"] { outline: 3px solid #f3c76b; outline-offset: -3px; background: #4b5b3f; }
.glim-new-day p { font-size: 12.5px; line-height: 1.4; color: #d7d9c6; }
.glim-start-more { display: flex; flex-wrap: wrap; gap: 8px; justify-content: start; }
.glim-start-note { font-size: 14px; color: #ffe2a6; }
.glim-start-note[data-kind="error"] { color: #ffb4a2; }
.glim-start-note:empty, .glim-start [hidden] { display: none !important; }
@container glim-start (max-width: 720px) {
  .glim-start-box { height: auto; display: flex; flex-direction: column; }
  .glim-start-cover { min-height: 190px; padding: 18px 22px; gap: 12px; }
  .glim-cover-head { gap: 6px; } .glim-cover-head > i { display: none; }
  .glim-start h1 { width: 210px; }
  .glim-cover-head p { font-size: 14px; background: #1b3233de; padding: 3px 6px; }
  .glim-start-stage { max-width: 48ch; font-size: 12px; }
  .glim-start-menu { flex: 1; border-left: 0; border-top: 4px solid #826646; }
}
`);

const WAYS = [
  ['open', 'Welt öffnen', 'Du lädst ein, die andere tritt bei'],
  ['probe', 'Hofprobe', 'Kurzer Abend zu zweit, neue Welt'],
  ['join', 'Beitreten', 'Mit einem Einladungscode'],
  ['build', 'Baumeister', 'Orte allein bearbeiten und ablaufen'],
];

export const DEFAULT_WORLD_NAME = 'Unser Hof';
export const WORLD_NAME_MAX = 40;

/** Hinweis für Safari (S2): Der Tab darf Welten löschen, die App vom Home-Bildschirm oder aus dem Dock behält sie. */
const KEEP = {
  ios: {
    where: 'Als App auf dem Home-Bildschirm', title: 'Glimmertal auf den Home-Bildschirm',
    steps: ['Tippe hier in der Weltliste bei jeder Welt auf „Datei“.', 'Tippe in Safari auf das Teilen-Symbol und wähle „Zum Home-Bildschirm“.', 'Öffne fableOS vom Home-Bildschirm und lade Glimmertal im App Store.'],
  },
  safari: {
    where: 'Als App im Dock', title: 'Glimmertal ins Dock',
    steps: ['Klicke hier in der Weltliste bei jeder Welt auf „Datei“.', 'Öffne in der Menüleiste von Safari das Menü „Ablage“ und wähle „Zum Dock hinzufügen …“.', 'Öffne fableOS aus dem Dock und lade Glimmertal im App Store.'],
  },
};
const KEEP_LAST = ['Wähle „Welt aus Datei laden“. Oder tritt deiner Mitspielerin bei, dann kommt die gemeinsame Welt von selbst.', 'Spiele ab jetzt nur noch dort. Der Safari-Tab bekommt neue Fortschritte nicht mit.'];

/** So lange nimmt eine erneut gestellte Frage kein „Löschen“ an: Der zweite Klick eines Doppelklicks galt noch der alten. */
export const AGAIN_MS = 600;

const savedText = (w) => (Number.isFinite(w.savedAt) ? `Gesichert ${stampText(w.savedAt)}` : 'Noch nicht gesichert');

export function mountStart(root, {
  onOpen = null, onJoin = null, onBuild = null, onProbe = null, stage = null,
  worlds, onNew = null, onWorld = null, onAsk = null, onRemove = null, onExport = null, onImport = null, onLater = null, fullscreen = null, onControls = null,
} = {}) {
  const library = worlds !== undefined;                      // mit Weltliste: „Welt öffnen“ legt eine neue an
  let gone = false;
  let asking = null;                                         // Welt-ID, für die gerade die Löschfrage offen ist
  let renewed = false;                                       // sie steht zum zweiten Mal da, weil sich der Stand geändert hat
  let settled = 0;                                           // ab dann nimmt sie „Löschen“ an (performance.now)
  const run = (fn, ...args) => { if (!gone && typeof fn === 'function') fn(...args); };

  // ---------- Wege ----------
  const handlers = { open: library ? (onNew ? () => showForm(true) : null) : onOpen, probe: onProbe, join: onJoin, build: onBuild };
  const labels = library ? { open: ['Neue Welt', 'Du lädst ein, die andere tritt bei'] } : {};
  const list = h('div.glim-start-list', WAYS.map(([id, label, hint]) => {
    const fn = handlers[id];
    if (id === 'probe' && typeof fn !== 'function') return null;      // die Hofprobe gibt es nur, wenn die Sitzung sie anbietet
    const [text, sub] = labels[id] || [label, hint];
    return h('button', { type: 'button', disabled: typeof fn !== 'function', dataset: { way: id }, onclick: () => run(fn) },
      h('i', { 'aria-hidden': 'true', html: controlSvg(id) }), h('span', text), h('small', typeof fn === 'function' ? sub : 'folgt'),
      id === 'build' ? h('small.glim-start-needs', 'Braucht ein Tablet oder einen Computer.') : null);
  }));

  // ---------- neue Welt ----------
  const nameField = h('input', { type: 'text', maxLength: WORLD_NAME_MAX, value: DEFAULT_WORLD_NAME, autocomplete: 'off', spellcheck: false, 'aria-label': 'Name der Welt', dataset: { field: 'world-name' } });
  // Tageslänge (7N): drei Wahlknöpfe, 14 Minuten vorgewählt
  let dayLength = DEFAULT_DAY_LENGTH;
  const dayNote = h('p');
  const DAY_TEXT = { 10: ['Kurz', 'Mehr Tage, schnellere Ernte'], 14: ['Mittel', 'Wie bisher'], 20: ['Lang', 'Mehr Zeit an jedem Tag'] };
  const dayButtons = DAY_LENGTHS.map((n) => h('button', {
    type: 'button', role: 'radio', dataset: { dayLength: String(n) },
    'aria-label': `${DAY_TEXT[n][0]}: ein Spieltag dauert etwa ${n} Minuten`,
    onclick: () => pickDay(n),
  }, h('b', `${n} Min.`), h('small', DAY_TEXT[n][0])));
  function pickDay(n) {
    dayLength = n;
    for (const b of dayButtons) {
      const on = b.dataset.dayLength === String(n);
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    }
    dayNote.textContent = `Ein Spieltag dauert etwa ${n} Minuten. ${DAY_TEXT[n][1]}. Die Wahl gilt für diese Welt und lässt sich später nicht ändern.`;
  }
  const dayGroup = h('div.glim-new-day-opts', { role: 'radiogroup', 'aria-label': 'Länge eines Spieltags', dataset: { field: 'day-length' },
    onkeydown: (e) => {
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = DAY_LENGTHS.indexOf(dayLength);
      pickDay(DAY_LENGTHS[(i + step + DAY_LENGTHS.length) % DAY_LENGTHS.length]);
      dayButtons[DAY_LENGTHS.indexOf(dayLength)].focus();
    } }, dayButtons);
  pickDay(DEFAULT_DAY_LENGTH);
  const form = h('form.glim-new', { hidden: true, onsubmit: (e) => { e.preventDefault(); create(); } },
    nameField,
    h('fieldset.glim-new-day', h('legend', 'Länge eines Spieltags'), dayGroup, dayNote),
    h('button.primary', { type: 'submit', dataset: { act: 'create' } }, 'Anlegen'),
    h('button', { type: 'button', dataset: { act: 'create-cancel' }, onclick: () => showForm(false) }, 'Abbrechen'));
  function showForm(on) {
    form.hidden = !on;
    list.querySelector('[data-way="open"]').hidden = on;
    if (on) { pickDay(DEFAULT_DAY_LENGTH); nameField.focus({ preventScroll: true }); nameField.select(); }
  }
  function create() {
    const name = nameField.value.trim().slice(0, WORLD_NAME_MAX) || DEFAULT_WORLD_NAME;
    showForm(false);
    run(onNew, name, { dayLength });
  }

  // ---------- Welten dieses Profils ----------
  const rows = h('div.glim-worlds', { hidden: !library });
  const note = h('p.glim-start-note', { role: 'status' });
  /** Was beim Löschen verloren geht, je nach Sicherungsstand (S12). */
  const lossText = (w) => (w.shared ? 'Die Welt verschwindet nur von diesem Gerät. Beim letzten Sichern lag sie auch auf dem anderen.'
    : w.sharedBefore ? 'Auf dem anderen Gerät liegt nur ein älterer Stand. Was danach kam, gibt es nur hier.'
      : 'Das ist die einzige Kopie. Danach ist die Welt für immer weg.');
  function row(w) {
    if (asking === w.worldId) {
      return h('div.glim-world', { dataset: { world: w.worldId } },
        h('div.glim-world-text', h('b', `„${w.name}“ löschen?`), h('small', lossText(w)),
          renewed ? h('small', { dataset: { field: 'renewed' } }, 'Diese Welt hat sich inzwischen in einem anderen Fenster geändert. Das ist der neue Stand.') : null),
        onExport && !w.shared ? h('button', { type: 'button', dataset: { act: 'remove-first-export' }, onclick: () => run(onExport, w.worldId) }, 'Erst als Datei sichern') : null,
        h('button.danger', { type: 'button', dataset: { act: 'remove-yes' }, onclick: () => { if (performance.now() < settled) return; asking = null; run(onRemove, w.worldId, w.seen); } }, 'Löschen'),
        h('button', { type: 'button', dataset: { act: 'remove-no' }, onclick: () => { asking = null; paint(); } }, 'Behalten'));
    }
    return h('div.glim-world', { dataset: { world: w.worldId } },
      h('div.glim-world-text', h('b', { title: w.name }, w.name), h('small', savedText(w)),
        DAY_LENGTHS.includes(w.dayLength) && w.dayLength !== DEFAULT_DAY_LENGTH ? h('small', { dataset: { dayLength: String(w.dayLength) } }, `Spieltag: ${w.dayLength} Minuten`) : null,
        h('small', { class: w.shared ? 'shared' : '', dataset: { where: w.shared ? 'both' : w.sharedBefore ? 'later' : 'local' } },
          w.shared ? 'auf beiden Geräten gesichert' : w.sharedBefore ? 'gemeinsam gesichert, danach hier weitergespielt' : 'nur auf diesem Gerät')),
      h('button.primary', { type: 'button', disabled: !onWorld, dataset: { act: 'open-world' }, onclick: () => run(onWorld, w.worldId) }, 'Öffnen'),
      onExport ? h('button.quiet', { type: 'button', title: 'Als Datei sichern', 'aria-label': `${w.name} als Datei sichern`, dataset: { act: 'export-world' }, onclick: () => run(onExport, w.worldId) }, 'Datei') : null,
      onRemove ? h('button.quiet', { type: 'button', title: 'Welt löschen', 'aria-label': `${w.name} löschen`, dataset: { act: 'remove-world' }, onclick: () => question(w.worldId) }, 'Löschen') : null);
  }
  let current = worlds;
  /** Löschfrage öffnen, mit onAsk erst nach dem frischen Lesen der Liste. */
  async function question(worldId) {
    if (onAsk) await onAsk(worldId);
    ask(worldId);
  }
  function ask(worldId, again = false) {
    if (gone || !current?.some((w) => w.worldId === worldId)) return;
    asking = worldId;
    renewed = again;
    settled = again ? performance.now() + AGAIN_MS : 0;
    paint();
    if (again) rows.querySelector('[data-field="renewed"]').closest('.glim-world').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function paint() {
    if (!library) return;
    const kids = [h('h2', 'Eure Welten')];
    if (current === null) kids.push(h('p.glim-world-empty', 'Welten werden geladen …'));
    else if (!current.length) kids.push(h('p.glim-world-empty', 'Noch keine Welt auf diesem Gerät. Lege eine neue an. Habt ihr schon eine gemeinsame, lass dich von deiner Mitspielerin einladen, dann kommt sie zurück.'));
    else kids.push(...current.map(row));
    rows.replaceChildren(...kids);
    rows.dataset.count = current ? String(current.length) : '';
  }
  paint();

  // ---------- Hinweis: Welten in Safari sichern ----------
  const keep = h('div.glim-inset.glim-keep', { hidden: true, dataset: { field: 'keep' } });
  function setKeep(platform) {
    const k = KEEP[platform];
    if (keep.dataset.platform === (k ? platform : '')) return;            // aufgeklappte Schritte bleiben beim Auffrischen der Liste stehen
    keep.dataset.platform = k ? platform : '';
    keep.hidden = !k;
    if (!k) { keep.replaceChildren(); return; }
    const steps = h('div', { hidden: true, style: { display: 'contents' } }, h('h3', k.title),
      h('p', 'Die App hat einen eigenen Speicher und beginnt ohne Welten. Nimm sie deshalb mit:'), h('ol', [...k.steps, ...KEEP_LAST].map((x) => h('li', x))));
    const how = h('button.primary', { type: 'button', 'aria-expanded': 'false', dataset: { act: 'keep-how' }, onclick: () => {
      steps.hidden = !steps.hidden;
      how.setAttribute('aria-expanded', String(!steps.hidden));
    } }, 'So geht’s');
    keep.replaceChildren(
      h('p', h('b', 'Eure Welten können verloren gehen.'), ` Safari löscht Daten von Seiten, die du länger als eine Woche nicht besuchst. ${k.where} bleiben eure Welten erhalten.`),
      steps, how, h('button', { type: 'button', dataset: { act: 'keep-later' }, onclick: () => { setKeep(null); run(onLater); } }, 'Später'));
  }

  // ---------- Welt aus Datei ----------
  const file = h('input', { type: 'file', accept: '.world,.json,application/json,text/plain', hidden: true, dataset: { field: 'world-file' },
    onchange: async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked || gone) return;
      let text;
      try { text = await picked.text(); } catch { setNote('Die Datei ließ sich nicht lesen.', 'error'); return; }
      run(onImport, text, picked.name, picked.lastModified);
    } });
  const imports = library && onImport;
  const more = imports || fullscreen || onControls ? h('div.glim-start-more',
    imports ? [file, h('button', { type: 'button', dataset: { act: 'import-world' }, onclick: () => file.click() }, 'Welt aus Datei laden')] : null,
    fullscreen ? h('button', { type: 'button', dataset: { act: 'fullscreen' }, onclick: () => run(fullscreen.run) }, fullscreen.label) : null,
    onControls ? h('button', { type: 'button', dataset: { act: 'controls' }, onclick: () => run(onControls) }, 'Steuerung') : null) : null;

  function setNote(text, kind = 'info') {
    note.textContent = text || '';
    note.dataset.kind = kind;
    // Die Meldung steht unter Liste und Knöpfen: im kleinen Fenster dorthin rollen, sonst bleibt sie unbemerkt.
    if (text && el.isConnected) note.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  const el = h('div.glim-start', { dataset: { view: 'start' } },
    h('div.glim-start-box',
      h('div.glim-start-cover', valleyPicture(),
        h('div.glim-cover-head',
          h('i', { 'aria-hidden': 'true', html: controlSvg('crystal') }),
          h('h1', h('span', 'Glimmertal'), h('i', { html: titleMark() })),
          h('p', 'Ein Tal, dessen Licht erlischt – und zwei, die es gemeinsam wieder zum Leuchten bringen.')),
        stage ? h('div.glim-start-stage', h('b', stage.label), stage.note) : null),
      h('div.glim-start-menu', keep, rows, list, library ? form : null, more, note)));
  root.append(el);
  (el.querySelector('[data-act="open-world"]:not(:disabled)') || list.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });

  function dispose() {
    if (gone) return;
    gone = true;
    el.remove();
  }
  dispose.setWorlds = (next) => { if (gone) return; current = next; if (asking && !next?.some((w) => w.worldId === asking)) asking = null; paint(); };
  dispose.ask = (worldId) => ask(worldId, true);
  dispose.setKeep = (platform) => { if (!gone) setKeep(platform); };
  dispose.notice = (text, kind) => { if (!gone) setNote(text, kind); };
  return dispose;
}
