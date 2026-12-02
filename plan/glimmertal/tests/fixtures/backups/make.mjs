// make.mjs — erzeugt die beiden kleinen fableOS-Sicherungen für das Prüftor „Systemsicherung“ (1I, browser/1i-sicherung.mjs):
//   node plan/glimmertal/tests/fixtures/backups/make.mjs            schreibt beide Dateien neben dieses Skript
//
// alt-ohne-abschnitt.json   Sicherung im Format vor Glimmertal (fableOS 5.1, kein appData): ein Dateibaum mit genau einer
//                           Merkdatei, Einstellungen mit Benutzername „Alte Sicherung“ und Akzent Türkis, Apps ohne Glimmertal.
// mit-abschnitt.json        dieselbe Form im heutigen Format mit appData.glimmer = Mustersicherung saves/backup-v1.json
//                           (2 Welten, 1 Entwurf, erwartete Werte in saves/backup-v1.expect.json), Glimmertal installiert.
// Beide Dateien entstehen ohne Zufall und ohne Uhrzeit: ein erneuter Aufruf schreibt dieselben Bytes.

import fs from 'node:fs';
import path from 'node:path';
import { FIXTURES } from '../index.mjs';

const OUT = import.meta.dirname;
const T = Date.UTC(2026, 10, 20, 9, 30);                   // 20.11.2026, 09:30 UTC
const PRE = ['calendar', 'photos', 'music', 'weather', 'clock'];
const PINS = ['launchpad', 'files', 'web', 'notes', 'calendar', 'photos', 'music', 'terminal', 'store', 'settings'];

const D = (c = {}) => ({ t: 'd', c, m: T });
const F = (d) => ({ t: 'f', d, mime: 'text/plain', m: T });
const tree = (file, text) => D({ Benutzer: D({ gast: D({ Dokumente: D({ [file]: F(text) }) }) }) });

function backup({ version, user, accent, file, text, glimmer = null }) {
  const installed = Object.fromEntries(PRE.map((id) => [id, { v: '1.0', at: T, pre: true }]));
  if (glimmer) installed.glimmer = { v: glimmer.v, at: T, size: 0 };
  const local = {
    'fableos.settings': JSON.stringify({ firstRun: false, saverAfter: 0, user, accent }),
    'fableos.apps': JSON.stringify({ installed, pins: PINS, web: [], seeded: PRE }),
    'fableos.session': '[]',
  };
  const data = { app: 'fableOS', version, date: new Date(T).toISOString(), fs: tree(file, text), local };
  if (glimmer) data.appData = { glimmer: glimmer.section };
  return data;
}

const old = backup({ version: '5.1', user: 'Alte Sicherung', accent: '#14b8c4', file: 'Aus-alter-Sicherung.txt', text: 'Diese Datei stammt aus einer fableOS-Sicherung ohne Glimmertal.\n' });
const section = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/backup-v1.json'), 'utf8'));
const withSection = backup({ version: '5.2', user: 'Mustersicherung', accent: '#8b5cff', file: 'Aus-Mustersicherung.txt', text: 'Diese Datei stammt aus der Mustersicherung mit Glimmertal-Abschnitt.\n', glimmer: { v: '0.4', section } });

fs.writeFileSync(path.join(OUT, 'alt-ohne-abschnitt.json'), `${JSON.stringify(old)}\n`);
fs.writeFileSync(path.join(OUT, 'mit-abschnitt.json'), `${JSON.stringify(withSection)}\n`);
console.log('geschrieben: alt-ohne-abschnitt.json, mit-abschnitt.json');
