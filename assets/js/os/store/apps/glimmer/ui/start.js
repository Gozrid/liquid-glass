// start.js — Glimmertal: Startmenü. Welten öffnen und anlegen, beitreten, Baumeister starten. Eigentümer: Integration (I).
//
// mountStart(root, { onOpen, onJoin, onBuild, onProbe, stage, worlds, onNew, onWorld, onRemove, onExport, onImport }) → dispose
//   Ein Weg ist nur anwählbar, wenn sein Rückruf übergeben wurde – so zeigt der lokale Store-Stand genau das, was schon
//   zusammengeführt ist. stage = { label, note } beschreibt die Ausbaustufe unter den Knöpfen.
//   onProbe()                Hofprobe (technik.md 10.7): legt bei jedem Klick eine neue Welt an. Der Weg erscheint nur mit Rückruf.
//   Ohne `worlds` öffnet „Welt öffnen“ sofort eine neue Welt (onOpen). Mit `worlds` zeigt das Menü die Welten dieses Profils:
//     worlds = null (lädt noch) oder [{ worldId, name, savedAt, shared, sharedBefore? }…]   shared: der Stand ist auf beiden
//              Geräten gesichert · sharedBefore: gemeinsam gesichert, danach auf diesem Gerät weitergespielt
//     onWorld(worldId)         Welt öffnen und einladen
//     onNew(name)              neue Welt anlegen (Name 1 bis 40 Zeichen, Vorgabe „Unser Hof“)
//     onRemove(worldId)        nach Rückfrage · onExport(worldId) · onImport(text, dateiname)
//   dispose.setWorlds(list)    Liste ersetzen · dispose.notice(text, kind = 'info' | 'error')   Meldung unter der Liste
// Kennungen für Prüfungen: Wege [data-way="open" | "probe" | "join" | "build"], Formular [data-field="world-name"], [data-act="create" |
// "create-cancel" | "import-world"], je Welt [data-world="<id>"] mit [data-act="open-world" | "export-world" | "remove-world" |
// "remove-yes" | "remove-no"], Meldung .glim-start-note[data-kind] (rollt ins Bild, wenn sie erscheint). Weltnamen brechen um statt
// gekürzt zu werden, damit „… (Kopie)“ lesbar bleibt.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

style('glimmer-start', `
.glim-start { position: relative; display: grid; place-items: center; flex: 1; min-height: 0; overflow: auto; padding: 28px 20px;
  background:
    radial-gradient(60% 46% at 50% 30%, rgba(255, 214, 130, .34), transparent 70%),
    radial-gradient(90% 60% at 50% 110%, rgba(48, 132, 108, .55), transparent 72%),
    linear-gradient(180deg, #14233a 0%, #1b3344 46%, #1d3f3a 100%);
  color: #f6f1e4; }
.glim-start-box { display: flex; flex-direction: column; align-items: center; gap: 14px; width: min(420px, 100%); text-align: center; }
.glim-stone { width: 74px; height: 74px; filter: drop-shadow(0 0 18px rgba(255, 210, 120, .75)); }
.glim-stone path { fill: none; stroke: #ffe2a6; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
.glim-stone .fill { fill: rgba(255, 214, 130, .28); }
.glim-start h1 { margin: 0; font-size: 34px; font-weight: 700; letter-spacing: .01em; text-shadow: 0 2px 22px rgba(255, 205, 110, .5); }
.glim-start p { margin: 0; max-width: 34ch; font-size: 13.5px; line-height: 1.45; color: rgba(246, 241, 228, .78); }
.glim-start-list { display: flex; flex-direction: column; gap: 9px; width: 100%; margin-top: 8px; }
.glim-start-list button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; padding: 9px 16px;
  border: .5px solid rgba(255, 232, 180, .3); border-radius: 14px; background: rgba(255, 244, 214, .12); color: inherit; font: inherit; font-size: 15px; font-weight: 600; text-align: left;
  transition: background .2s, transform .2s; }
.glim-start-list button small { font-size: 11.5px; font-weight: 500; color: rgba(246, 241, 228, .66); text-align: right; }
.glim-start-list button:not(:disabled):hover { background: rgba(255, 244, 214, .22); transform: translateY(-1px); }
.glim-start-list button:not(:disabled):active { transform: scale(.985); }
.glim-start-list button:disabled { opacity: .5; }
.glim-start-list button:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
.glim-start-stage { margin-top: 6px; font-size: 11.5px; color: rgba(246, 241, 228, .6); }
.glim-worlds { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 4px; text-align: left; }
.glim-worlds h2 { margin: 6px 2px 0; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .62); }
.glim-world { display: flex; align-items: center; gap: 8px; padding: 9px 10px 9px 14px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 14px; background: rgba(255, 244, 214, .1); }
.glim-world-text { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 2px; }
.glim-world-text b { font-size: 15px; font-weight: 600; line-height: 1.25; overflow-wrap: anywhere; }
.glim-world-text small { font-size: 11.5px; color: rgba(246, 241, 228, .66); }
.glim-world-text small.shared { color: #bfe6c8; }
.glim-world button, .glim-new button, .glim-start-more button { min-height: 40px; padding: 6px 12px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 11px; background: rgba(255, 244, 214, .12); color: inherit; font: inherit; font-size: 13.5px; font-weight: 600; }
.glim-world button.primary, .glim-new button.primary { background: #ffd27a; border-color: #ffd27a; color: #2a2210; }
.glim-world button.quiet, .glim-start-more button { font-weight: 500; color: rgba(246, 241, 228, .82); }
.glim-world button.danger { background: #e9866f; border-color: #e9866f; color: #2a1410; }
.glim-world button:hover, .glim-new button:hover, .glim-start-more button:hover { filter: brightness(1.12); }
.glim-world button:focus-visible, .glim-new button:focus-visible, .glim-new input:focus-visible, .glim-start-more button:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
.glim-world-empty { margin: 0; padding: 10px 14px; border: .5px dashed rgba(255, 232, 180, .3); border-radius: 14px; font-size: 13px; color: rgba(246, 241, 228, .7); }
.glim-new { display: flex; flex-wrap: wrap; gap: 8px; width: 100%; padding: 10px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 14px; background: rgba(255, 244, 214, .1); }
.glim-new input { flex: 1 1 150px; min-width: 0; min-height: 40px; padding: 6px 12px; border: .5px solid rgba(255, 232, 180, .4); border-radius: 11px; background: rgba(10, 18, 30, .5); color: inherit; font: inherit; font-size: 15px; }
.glim-start-more { display: flex; justify-content: center; width: 100%; }
.glim-start-note { margin: 0; font-size: 12.5px; color: #ffe2a6; }
.glim-start-note[data-kind="error"] { color: #ffb4a2; }
.glim-start-note:empty { display: none; }
.glim-start [hidden] { display: none !important; }
.glim-start-stage b { color: rgba(255, 226, 166, .9); font-weight: 600; }
`);

const STONE = `<svg class="glim-stone" viewBox="0 0 24 24" aria-hidden="true">
<path class="fill" d="M11.300 3.200 6.500 8.800l4.800 11.600z"/><path class="fill" d="M12.700 3.200l4.800 5.600-4.800 11.600z"/>
<path d="M11.300 3.200 6.500 8.800l4.800 11.600zM12.700 3.200l4.800 5.600-4.800 11.600z"/><path d="M6.500 8.800h4.800M12.700 8.800h4.800"/>
<path d="M3.200 5.200l1.400 1M20.800 5.200l-1.400 1M2.600 12.500h1.600M19.800 12.500h1.600"/></svg>`;

const WAYS = [
  ['open', 'Welt öffnen', 'Du lädst ein, die andere tritt bei'],
  ['probe', 'Hofprobe', 'Kurzer Abend zu zweit, neue Welt'],
  ['join', 'Beitreten', 'Mit einem Einladungscode'],
  ['build', 'Baumeister', 'Orte allein bearbeiten und ablaufen'],
];

export const DEFAULT_WORLD_NAME = 'Unser Hof';
export const WORLD_NAME_MAX = 40;

const when = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
const savedText = (w) => (Number.isFinite(w.savedAt) ? `Gesichert ${when.format(new Date(w.savedAt))}` : 'Noch nicht gesichert');

export function mountStart(root, {
  onOpen = null, onJoin = null, onBuild = null, onProbe = null, stage = null,
  worlds, onNew = null, onWorld = null, onRemove = null, onExport = null, onImport = null,
} = {}) {
  const library = worlds !== undefined;                      // mit Weltliste: „Welt öffnen“ legt eine neue an
  let gone = false;
  let asking = null;                                         // Welt-ID, für die gerade die Löschfrage offen ist
  const run = (fn, ...args) => { if (!gone && typeof fn === 'function') fn(...args); };

  // ---------- Wege ----------
  const handlers = { open: library ? (onNew ? () => showForm(true) : null) : onOpen, probe: onProbe, join: onJoin, build: onBuild };
  const labels = library ? { open: ['Neue Welt', 'Du lädst ein, die andere tritt bei'] } : {};
  const list = h('div.glim-start-list', WAYS.map(([id, label, hint]) => {
    const fn = handlers[id];
    if (id === 'probe' && typeof fn !== 'function') return null;      // die Hofprobe gibt es nur, wenn die Sitzung sie anbietet
    const [text, sub] = labels[id] || [label, hint];
    return h('button', { type: 'button', disabled: typeof fn !== 'function', dataset: { way: id }, onclick: () => run(fn) },
      h('span', text), h('small', typeof fn === 'function' ? sub : 'folgt'));
  }));

  // ---------- neue Welt ----------
  const nameField = h('input', { type: 'text', maxLength: WORLD_NAME_MAX, value: DEFAULT_WORLD_NAME, autocomplete: 'off', spellcheck: false, 'aria-label': 'Name der Welt', dataset: { field: 'world-name' } });
  const form = h('form.glim-new', { hidden: true, onsubmit: (e) => { e.preventDefault(); create(); } },
    nameField,
    h('button.primary', { type: 'submit', dataset: { act: 'create' } }, 'Anlegen'),
    h('button', { type: 'button', dataset: { act: 'create-cancel' }, onclick: () => showForm(false) }, 'Abbrechen'));
  function showForm(on) {
    form.hidden = !on;
    list.querySelector('[data-way="open"]').hidden = on;
    if (on) { nameField.focus({ preventScroll: true }); nameField.select(); }
  }
  function create() {
    const name = nameField.value.trim().slice(0, WORLD_NAME_MAX) || DEFAULT_WORLD_NAME;
    showForm(false);
    run(onNew, name);
  }

  // ---------- Welten dieses Profils ----------
  const rows = h('div.glim-worlds', { hidden: !library });
  const note = h('p.glim-start-note', { role: 'status' });
  function row(w) {
    if (asking === w.worldId) {
      return h('div.glim-world', { dataset: { world: w.worldId } },
        h('div.glim-world-text', h('b', `„${w.name}“ löschen?`), h('small', 'Die Welt verschwindet nur von diesem Gerät.')),
        h('button.danger', { type: 'button', dataset: { act: 'remove-yes' }, onclick: () => { asking = null; run(onRemove, w.worldId); } }, 'Löschen'),
        h('button', { type: 'button', dataset: { act: 'remove-no' }, onclick: () => { asking = null; paint(); } }, 'Behalten'));
    }
    return h('div.glim-world', { dataset: { world: w.worldId } },
      h('div.glim-world-text', h('b', { title: w.name }, w.name), h('small', savedText(w)),
        h('small', { class: w.shared ? 'shared' : '', dataset: { where: w.shared ? 'both' : w.sharedBefore ? 'later' : 'local' } },
          w.shared ? 'auf beiden Geräten gesichert' : w.sharedBefore ? 'gemeinsam gesichert, danach hier weitergespielt' : 'nur auf diesem Gerät')),
      h('button.primary', { type: 'button', disabled: !onWorld, dataset: { act: 'open-world' }, onclick: () => run(onWorld, w.worldId) }, 'Öffnen'),
      onExport ? h('button.quiet', { type: 'button', title: 'Als Datei sichern', 'aria-label': `${w.name} als Datei sichern`, dataset: { act: 'export-world' }, onclick: () => run(onExport, w.worldId) }, 'Datei') : null,
      onRemove ? h('button.quiet', { type: 'button', title: 'Welt löschen', 'aria-label': `${w.name} löschen`, dataset: { act: 'remove-world' }, onclick: () => { asking = w.worldId; paint(); } }, 'Löschen') : null);
  }
  let current = worlds;
  function paint() {
    if (!library) return;
    const kids = [h('h2', 'Eure Welten')];
    if (current === null) kids.push(h('p.glim-world-empty', 'Welten werden geladen …'));
    else if (!current.length) kids.push(h('p.glim-world-empty', 'Noch keine Welt auf diesem Gerät. Lege eine neue an oder tritt einer Einladung bei.'));
    else kids.push(...current.map(row));
    rows.replaceChildren(...kids);
    rows.dataset.count = current ? String(current.length) : '';
  }
  paint();

  // ---------- Welt aus Datei ----------
  const file = h('input', { type: 'file', accept: '.world,.json,application/json,text/plain', hidden: true, dataset: { field: 'world-file' },
    onchange: async () => {
      const picked = file.files?.[0];
      file.value = '';
      if (!picked || gone) return;
      let text;
      try { text = await picked.text(); } catch { setNote('Die Datei ließ sich nicht lesen.', 'error'); return; }
      run(onImport, text, picked.name);
    } });
  const more = library && onImport ? h('div.glim-start-more', file,
    h('button', { type: 'button', dataset: { act: 'import-world' }, onclick: () => file.click() }, 'Welt aus Datei laden')) : null;

  function setNote(text, kind = 'info') {
    note.textContent = text || '';
    note.dataset.kind = kind;
    // Die Meldung steht unter Liste und Knöpfen: im kleinen Fenster dorthin rollen, sonst bleibt sie unbemerkt.
    if (text && el.isConnected) note.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  const el = h('div.glim-start', { dataset: { view: 'start' } },
    h('div.glim-start-box',
      h('div', { html: STONE }),
      h('h1', 'Glimmertal'),
      h('p', 'Ein Tal, dessen Licht erlischt – und zwei, die es gemeinsam wieder zum Leuchten bringen.'),
      rows,
      list,
      library ? form : null,
      more,
      note,
      stage ? h('div.glim-start-stage', h('b', stage.label), stage.note ? ` · ${stage.note}` : '') : null));
  root.append(el);
  (el.querySelector('[data-act="open-world"]:not(:disabled)') || list.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });

  function dispose() {
    if (gone) return;
    gone = true;
    el.remove();
  }
  dispose.setWorlds = (next) => { if (gone) return; current = next; if (asking && !next?.some((w) => w.worldId === asking)) asking = null; paint(); };
  dispose.notice = (text, kind) => { if (!gone) setNote(text, kind); };
  return dispose;
}
