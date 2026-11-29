// presets.js — Klangschmiede: Werksklänge, Zufallsgeneratoren, Zwillinge der Sperrzone-Rezepte – rein
// PLATZHALTER aus Paket G: gleiche Exporte wie im Plan (Vertrag 7.6), noch ohne Inhalt. Paket W ersetzt die Datei ganz.

/** Werksklänge: [{ id, name, cat, tags, twin?, patch }] */
export const PRESETS = [];
/** Zufallsgeneratoren: [{ id, name, cat, hint, make(rnd) → Patch }] */
export const GENERATORS = [];
/** Rezept der Sperrzone → id des Werksklangs, der ihm nachgebaut ist */
export const TWINS = {};

export const presetById = (id) => PRESETS.find((p) => p.id === id) || null;
export const generatorById = (id) => GENERATORS.find((g) => g.id === id) || null;
