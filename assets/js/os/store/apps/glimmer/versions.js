// versions.js — Glimmertal: Fassungen von App, Protokoll, Weltformat, Ortsformat und Generator.
// Rein: keine Importe, läuft im Browser, im Worker und in Node. Eigentümer: Integration (I).

/** Was diese Fassung selbst schreibt und spricht. `app` steht genauso im Store-Katalog (catalog/spiele.js). */
export const VERSIONS = Object.freeze({ app: '0.9', protocol: 7, world: 1, place: 1, generator: 2 });

/**
 * Was diese Fassung lesen kann. Generator 0 ist die leere Prüfwelt (nur Luft), Generator 1 das Tal mit Hofplateau,
 * Generator 2 dasselbe Tal mit Wildnis (Seen, Ruinen, Wiesenpflanzen). Neue Geschichtswelten erhalten Generator 2
 * (WORLD.storyGenerator), bestehende Welten behalten ihren.
 */
export const SUPPORTED = Object.freeze({
  protocol: Object.freeze([7]),
  world: Object.freeze([1]),
  place: Object.freeze([1]),
  generator: Object.freeze([0, 1, 2]),
});

/** Ausbaustufe im lokalen Store: steuert, welche Wege das Startmenü anbietet. */
export const STAGE = Object.freeze({ id: '5', label: 'Vorabfassung · Die Wege der Former', note: 'Vom Hof führt euer Tagebuch über den Altwald zum Spiegelsee, in die Tiefmine und ins Dämmermoor. Drei neue Gaben begleiten euch nach Hause.' });

/**
 * Prüft die Angaben einer Gegenstelle (Nachricht `hello`: protocol, format, generator).
 * → { ok: true } oder { ok: false, field, mine, theirs } – das erste unverträgliche Feld.
 */
export function compatible(theirs) {
  const pairs = [['protocol', 'protocol'], ['format', 'world'], ['generator', 'generator']];
  for (const [field, key] of pairs) {
    const value = theirs?.[field];
    if (!SUPPORTED[key].includes(value)) return { ok: false, field, mine: [...SUPPORTED[key]], theirs: value ?? null };
  }
  return { ok: true };
}
