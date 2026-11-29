// sources.js — Klangschmiede: Sammlungen – die Klänge der Programme als einheitliche Einträge
// PLATZHALTER aus Paket G: gleiche Exporte wie im Plan (Vertrag 7.6), noch ohne Sammlungen. Paket B ersetzt die Datei ganz.
//
// Eintrag = { id, label, group, variants, variantLabel?(v), meta: { … }, loop, patch?: () => Patch | null, get(v) → Promise<{ ch, sr }> }

/** [{ id, name, kind: 'presets' | 'app' | 'shooter' | 'project', appId?, hint }] */
export const COLLECTIONS = [];

/** → Promise<{ items: [Eintrag], groups: [Name] }> */
export async function loadCollection(id, app) { // eslint-disable-line no-unused-vars
  return { items: [], groups: [] };
}
