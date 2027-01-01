// besuch.js — Glimmertal: Kapitelschritte, die ein Gespräch in Lindhain oder eine Tat am Hof löst (Korrekturen G4, G5, technik.md 14). Reine Daten.
//
// workOf(personId) → Marke am Arbeitsplatz der Person in Lindhain
// visit(id, personId, title, both, next, memory) → Schritt   rückt vor, sobald eine von euch die Person dort angesprochen und „Reden“ gewählt hat.
//                                                      auftakt ist der erste Schritt eines Kapitels, heimkehr steht vor frei. Was die Person
//                                                      dabei sagt, steht in content/people/lines.js (story.before und der Kapitelsatz).
// probe(kind, title, both, next = 'heimkehr') → Schritt 'probe'   rückt vor, sobald eine von euch die neue Gabe einmal angewendet hat (kind).
//                                                      Der Text ist ein Wunsch und keine Bedingung, die Marke am Hofhaus nur Wegweiser.

export const workOf = (personId) => ({ placeId: 'lindhain', anchorId: `work.${personId}` });

export const visit = (id, personId, title, both, next, memory) => ({
  id, title, text: { both }, memory, mark: workOf(personId), when: { op: 'did', kind: 'village.talk', personId }, next,
});

export const probe = (kind, title, both, next = 'heimkehr') => ({
  id: 'probe', title, text: { both }, memory: null, mark: { placeId: 'weidenhang', anchorId: 'door' }, when: { op: 'did', kind }, next,
});
