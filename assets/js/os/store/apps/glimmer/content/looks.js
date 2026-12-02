// looks.js — Glimmertal: Aussehen der Figuren als stabile Auswahltabellen. Rein, in Node ladbar. Eigentümer: Integration (I).
// Vertrag: technik.md 9.5. Die Tabellen wachsen nur am Ende: Kennungen und Farbnummern stehen in Spielständen.
//
// Look = { body, skin, hair, hairColor, eyes, top, topColor, bottomColor }
//   body, hair, top        Kennung aus LOOKS.body / LOOKS.hair / LOOKS.top
//   skin, hairColor, eyes, topColor, bottomColor   Nummer in der gleichnamigen Farbliste (0 … Länge − 1)
// LOOKS                    Auswahltabellen: Formen als [{ id, name }], Farben als [[r,g,b] 0–255]
// DEFAULT_LOOKS            Aussehen je Platz 1 und 2, solange niemand etwas gewählt hat (wie die Figuren der Phase 0)
// defaultLook(slot)        → unabhängige Kopie
// validateLook(value)      → geprüfte, unabhängige Kopie in fester Feldfolge; wirft LookError { field, reason }
// sameLook(a, b)           → boolean
// colorOf(list, n)         → [r,g,b] 0–1 für die Darstellung (list = Name der Farbliste)

const rgb = (hex) => Object.freeze([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]);
const forms = (...pairs) => Object.freeze(pairs.map(([id, name]) => Object.freeze({ id, name })));

export const LOOKS = Object.freeze({
  body: forms(['schmal', 'Schmal'], ['mittel', 'Mittel'], ['kraeftig', 'Kräftig']),
  hair: forms(['kurz', 'Kurz'], ['bob', 'Bob'], ['lang', 'Lang'], ['zopf', 'Zopf'], ['locken', 'Locken'], ['dutt', 'Dutt'], ['kappe', 'Kappe'], ['glatze', 'Glatze']),
  top: forms(['hemd', 'Hemd'], ['latzhose', 'Latzhose'], ['pulli', 'Pulli'], ['kleid', 'Kleid'], ['jacke', 'Jacke']),
  skin: Object.freeze([0xf7cca8, 0xebbd99, 0xdba67c, 0xc68c5f, 0xa66f48, 0x85522f, 0x643c22, 0x47291a].map(rgb)),
  hairColor: Object.freeze([0x704526, 0xe0b85c, 0x2b2320, 0x9a5a2c, 0xc9402b, 0xd8d2c8, 0x8a8f99, 0x3a6ea5, 0x7a4fa3, 0x2f7d6b].map(rgb)),
  eyes: Object.freeze([0x1f1a1f, 0x5a3a22, 0x3d6b8f, 0x4c8a5a, 0x7a7f88, 0x8a5a9c].map(rgb)),
  topColor: Object.freeze([0xed7861, 0x4aada8, 0xf2c14e, 0x6c8ed6, 0x8fbf5a, 0xb072c4, 0xe98fb0, 0xf2efe6, 0x3d4a5c, 0xc8683a, 0x5b9a6f, 0x9aa3ad].map(rgb)),
  bottomColor: Object.freeze([0x4d598f, 0x735745, 0x3d4a5c, 0x5f7a4a, 0x8a4a3a, 0x2f2a33, 0xc9b38a, 0x6a6f7a, 0x7a4f73, 0x2f6b73, 0xa35f2e, 0xe6e1d6].map(rgb)),
});

const FORM_FIELDS = ['body', 'hair', 'top'];
const COLOR_FIELDS = ['skin', 'hairColor', 'eyes', 'topColor', 'bottomColor'];
/** Feldfolge eines geprüften Aussehens. */
export const LOOK_FIELDS = Object.freeze(['body', 'skin', 'hair', 'hairColor', 'eyes', 'top', 'topColor', 'bottomColor']);

export const DEFAULT_LOOKS = Object.freeze({
  1: Object.freeze({ body: 'mittel', skin: 0, hair: 'kurz', hairColor: 0, eyes: 0, top: 'hemd', topColor: 0, bottomColor: 0 }),
  2: Object.freeze({ body: 'mittel', skin: 1, hair: 'kurz', hairColor: 1, eyes: 0, top: 'hemd', topColor: 1, bottomColor: 1 }),
});

export class LookError extends Error {
  constructor(field, reason, message) { super(message); this.name = 'LookError'; this.field = field; this.reason = reason; }
}

export const defaultLook = (slot) => ({ ...(DEFAULT_LOOKS[slot] || DEFAULT_LOOKS[1]) });

export function validateLook(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new LookError(null, 'not_object', 'Aussehen fehlt.');
  const out = {};
  for (const field of LOOK_FIELDS) {
    const v = value[field];
    if (FORM_FIELDS.includes(field)) {
      if (!LOOKS[field].some((f) => f.id === v)) throw new LookError(field, 'unknown', `Unbekannte Auswahl für „${field}“: ${JSON.stringify(v)}.`);
    } else if (!Number.isInteger(v) || v < 0 || v >= LOOKS[field].length) {
      throw new LookError(field, 'out_of_range', `Unbekannte Farbe für „${field}“: ${JSON.stringify(v)}.`);
    }
    out[field] = v;
  }
  for (const key of Object.keys(value)) if (!LOOK_FIELDS.includes(key)) throw new LookError(key, 'unknown_field', `Unbekanntes Feld „${key}“ im Aussehen.`);
  return out;
}

export const sameLook = (a, b) => !!a && !!b && LOOK_FIELDS.every((f) => a[f] === b[f]);

export function colorOf(list, n) {
  if (!COLOR_FIELDS.includes(list)) throw new Error(`Keine Farbliste „${list}“`);
  const c = LOOKS[list][n] || LOOKS[list][0];
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}
