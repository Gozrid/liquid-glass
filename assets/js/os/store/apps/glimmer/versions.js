// versions.js — Glimmertal: Fassungen von App, Protokoll, Weltformat, Ortsformat und Generator.
// Rein: keine Importe, läuft im Browser, im Worker und in Node. Eigentümer: Integration (I).

/**
 * Was diese Fassung selbst schreibt und spricht. `app` steht genauso im Store-Katalog (catalog/spiele.js).
 * Fassung 1.2 trägt alle Regeländerungen der Korrekturstufen 3 und 4 unter einer gemeinsamen Erhöhung: Protokoll 11, Inhaltsstand 6
 * (CONTENT in save/migrations.js) und Generator 3. Kein weiteres Paket dieser Stufen ändert diese Zahlen (technik.md 18).
 */
export const VERSIONS = Object.freeze({ app: '1.2', protocol: 11, world: 1, place: 1, generator: 3 });

/**
 * Was diese Fassung lesen kann. Generator 0 ist die leere Prüfwelt (nur Luft), Generator 1 das Tal mit Hofplateau,
 * Generator 2 dasselbe Tal mit Wildnis (Seen, Ruinen, Wiesenpflanzen), Generator 3 die Wildnis nach den Korrekturen W4 und W8.
 * Welche Fassung neue Geschichtswelten erhalten, sagt WORLD.storyGenerator: bis world/terrain.js Generator 3 baut (W4), noch 2.
 * Bestehende Welten behalten ihren.
 */
export const SUPPORTED = Object.freeze({
  protocol: Object.freeze([11]),
  world: Object.freeze([1]),
  place: Object.freeze([1]),
  generator: Object.freeze([0, 1, 2, 3]),
});

/** Geländefassungen mit Tal, Hof und Geschichte. Generator 0 (flach) bleibt ohne Kapitel und ohne Dorf. */
export const STORY_GENERATORS = Object.freeze([1, 2, 3]);

/** Ausbaustufe im lokalen Store: steuert, welche Wege das Startmenü anbietet. */
export const STAGE = Object.freeze({ id: '7', label: 'Vollversion', note: 'Die ganze Geschichte von der Bruchlandung bis zum Herz des Tals. Danach geht das Jahr weiter, mit Festen, Nebengeschichten, Glimmerwesen und dem Freien Formen.' });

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
