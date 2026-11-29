// export.js — Klangschmiede: Ausgabe-Dialog, Code-Erzeugung, Ablage, Einsatz in Sperrzone, Feld „Ziel“
// PLATZHALTER aus Paket G: gleiche Exporte wie im Plan (Vertrag 7.6). openExport sagt nur Bescheid, patchToCode druckt den Patch
// als Kommentar, einsatz merkt sich Einträge unter db 'einsatz', ohne das Spiel zu berühren. Paket X ersetzt die Datei ganz.

import { h } from '../../../../core/util.js';
import { appStore } from '../../../kit.js';

/** Dialog „Ausgeben“; ohne items der aktuelle Klang, sonst Einträge der Bibliothek. */
export function openExport(app, { items = null } = {}) { // eslint-disable-line no-unused-vars
  return app.sheet({ title: 'Ausgeben', text: 'Die Ausgabe als WAV, ZIP, Patch und Code folgt in Kürze. Sichern (⌘S) legt den Patch schon jetzt als .klang.json ab.' });
}

/** → Text ('rezept' | 'make' | 'tones') */
export function patchToCode(patch, { as = 'rezept', name = '', meta = null } = {}) { // eslint-disable-line no-unused-vars
  return `// ${name || patch?.name || 'Klang'} (${as}) – Code-Ausgabe folgt\n// ${JSON.stringify(patch)}\n`;
}

/** Feld „Ziel“ im Editor → { destroy() } */
export function mountTarget(host, app) { // eslint-disable-line no-unused-vars
  const el = h('div.sfx-ph-target', h('span.kit-muted', 'Ziel: Datei · Sperrzone · Tonfolge – folgt'));
  host.append(el);
  return { destroy() { el.remove(); } };
}

const KEY = 'einsatz';
const db = appStore('sfx');
const read = () => db.get(KEY, null)?.shooter || {};
const write = (shooter) => db.set(KEY, { shooter });
/** Ersatz-Klänge für Sperrzone, gespeichert unter db 'einsatz' als { shooter: { <rezept>: { patch, gain, at } } }. */
export const einsatz = {
  list: () => Object.keys(read()),
  set(name, patch, gain = 0) { write({ ...read(), [name]: { patch, gain, at: Date.now() } }); return true; },
  remove(name) { const s = read(); delete s[name]; write(s); return true; },
  clear() { write({}); },
};
