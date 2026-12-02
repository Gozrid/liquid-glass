// migrations.js — Glimmertal: Weltdokumente älterer Formatfassungen auf die aktuelle heben. Eigentümer: P.
// Rein: importiert nur versions.js, kein DOM. Läuft im Browser, im Worker und in Node (technik.md 5 und 9.2).
//
//   migrateWorld(state, target = VERSIONS.world, migrations = MIGRATIONS) → unabhängige Kopie in der Zielfassung
//       Das Original bleibt unverändert. Gleiche Fassung: nur die Kopie. Danach prüft codec.js den Stand mit validateWorld.
//   MIGRATIONS[v](state) → Stand  hebt Format v auf v+1. Bekommt eine eigene Kopie und darf sie ändern. Nur anhängen,
//       bestehende Schritte nie ändern. Für Format 1 gibt es noch keinen Schritt.
//   WorldError { name: 'WorldError', field, reason, code (= reason), theirs? }   auch über codec.js exportiert
//
// Gründe beim Heben: not_object (kein Objekt) · unsupported_format (unbekannte Fassung oder kein Weg zur Zielfassung) ·
//   too_new (neuer als die Zielfassung, diese App ist zu alt) · bad_migration (ein Schritt lieferte nicht die nächste Fassung)

import { VERSIONS } from '../versions.js';

/** Fehler eines Weltdokuments: `field` nennt die Stelle (`format`, `blockEdits[3].blockId`), `reason` eine feste Kennung. */
export class WorldError extends Error {
  constructor(field, reason, text, extra) {
    super(`Welt ungültig · ${field}: ${text}`);
    this.name = 'WorldError';
    this.field = field;
    this.reason = reason;
    this.code = reason;
    if (extra) Object.assign(this, extra);
  }
}

/** Schritte je Ausgangsfassung: MIGRATIONS[v] hebt v auf v+1. */
export const MIGRATIONS = Object.freeze([]);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function migrateWorld(state, target = VERSIONS.world, migrations = MIGRATIONS) {
  if (!Number.isInteger(target) || target < 1) throw new TypeError(`migrateWorld: ungültige Zielfassung ${JSON.stringify(target)}`);
  if (!isObj(state)) throw new WorldError('world', 'not_object', 'kein Objekt');
  const from = state.format;
  if (!Number.isInteger(from) || from < 1) {
    throw new WorldError('format', 'unsupported_format', `Fassung ${JSON.stringify(from ?? null)} ist unbekannt`, { theirs: from ?? null });
  }
  if (from > target) {
    throw new WorldError('format', 'too_new', `Fassung ${from} ist neuer als ${target}. Bitte Glimmertal aktualisieren.`, { theirs: from });
  }
  let next = JSON.parse(JSON.stringify(state));
  for (let v = from; v < target; v += 1) {
    const step = migrations[v];
    if (typeof step !== 'function') {
      throw new WorldError('format', 'unsupported_format', `Fassung ${from} lässt sich nicht auf ${target} heben (kein Schritt ${v} → ${v + 1})`, { theirs: from });
    }
    next = step(next);
    if (!isObj(next) || next.format !== v + 1) {
      throw new WorldError('format', 'bad_migration', `der Schritt ${v} → ${v + 1} lieferte Fassung ${JSON.stringify(next?.format ?? null)}`, { theirs: from });
    }
  }
  return next;
}
