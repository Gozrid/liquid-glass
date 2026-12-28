// inventory.js — Glimmertal: Materialmengen und Schnellleiste je Figur als reine Funktionen. Eigentümer: Spielregeln (S).
//
// Rein: keine Importe, kein DOM. Läuft auf der Gastgeberin, im Gast und in Node.
//
// Datensatz (technik.md 8.4 und 9.7): records.inventory[actorId] = { items: { [itemId]: anzahl }, bar?: [itemId oder null × 9] }.
// Jede Funktion liefert ein neues Objekt und lässt ihre Eingaben unverändert. Mengen sind ganze Zahlen > 0,
// leere Posten entfallen, Schlüssel stehen sortiert (kanonisch für Zustandsvergleich und Fingerabdruck).
// Die Leiste darf Gegenstände mit Menge 0 zeigen. Ein Inventar ohne gültige Leiste hat genau die Form { items } der Phase 0.
//
// BAR_SLOTS = 9
// isBar(bar) → boolean                               neun Plätze, je Kennung (nicht leer) oder null, jede Kennung höchstens einmal
// inventoryOf(state, actorId) → Inventar             Kopie aus dem Zwischenstand, ohne Eintrag ein leeres
// countOf(inv, itemId) → Anzahl                      0, wenn der Posten fehlt
// normalize(inv) → Inventar                          ungültige und leere Posten entfernt, Schlüssel sortiert, gültige bar behalten
// barOf(inv, fallback = []) → [itemId oder null × 9] die Leiste des Inventars; ohne sie die Plätze aus fallback (ungültige
//                                                    oder doppelte Einträge werden null), immer neun Plätze
// toBar(inv, itemId) → Inventar                      hat das Inventar eine Leiste und liegt itemId auf keinem Platz, kommt er auf
//                                                    den ersten freien, bei voller Leiste auf den ersten, dessen Gegenstand
//                                                    aufgebraucht ist (Korrekturen B27); sonst unverändert
// take(inv, itemId, n = 1) → Inventar oder null      null, wenn weniger als n vorhanden sind
// give(inv, itemId, n = 1) → Inventar
// transfer(from, to, itemId, n = 1) → { from, to } oder null
// inventoryRecord(actorId, inv) → { collection: 'inventory', id, value }   Eintrag für Delta.records

export const BAR_SLOTS = 9;

const valid = (n) => Number.isSafeInteger(n) && n > 0;

function amount(n) {
  if (!valid(n)) throw new RangeError(`inventory: Menge muss eine ganze Zahl > 0 sein, nicht ${n}`);
  return n;
}

export function isBar(bar) {
  if (!Array.isArray(bar) || bar.length !== BAR_SLOTS) return false;
  const seen = new Set();
  for (const id of bar) {                          // for…of liest auch Lücken eines dünn besetzten Felds (undefined)
    if (id === null) continue;
    if (typeof id !== 'string' || !id || seen.has(id)) return false;
    seen.add(id);
  }
  return true;
}

/** Ungültige oder leere Posten entfernen, Schlüssel sortieren, eine gültige Leiste kopieren. Fehlendes Inventar ergibt ein leeres. */
export function normalize(inv) {
  const src = inv?.items ?? {};
  const items = {};
  for (const id of Object.keys(src).sort()) if (valid(src[id])) items[id] = src[id];
  return isBar(inv?.bar) ? { items, bar: [...inv.bar] } : { items };
}

export const inventoryOf = (state, actorId) => normalize(state?.records?.inventory?.[actorId]);
export const countOf = (inv, itemId) => (valid(inv?.items?.[itemId]) ? inv.items[itemId] : 0);

export function barOf(inv, fallback = []) {
  if (isBar(inv?.bar)) return [...inv.bar];
  const src = Array.isArray(fallback) ? fallback : [];
  const out = [];
  for (let i = 0; i < BAR_SLOTS; i++) {
    const id = src[i];
    out.push(typeof id === 'string' && id && !out.includes(id) ? id : null);
  }
  return out;
}

export function toBar(inv, itemId) {
  const out = normalize(inv);
  if (!out.bar || out.bar.includes(itemId)) return out;
  const empty = out.bar.indexOf(null);
  const free = empty >= 0 ? empty : out.bar.findIndex((id) => !countOf(out, id));
  if (free >= 0) out.bar[free] = itemId;
  return out;
}

/** n Stück entnehmen. Nie negativ: reicht der Bestand nicht, null und keine Änderung. Die Leiste bleibt. */
export function take(inv, itemId, n = 1) {
  const have = countOf(inv, itemId);
  if (have < amount(n)) return null;
  const out = normalize(inv);
  if (have === n) delete out.items[itemId];
  else out.items[itemId] = have - n;
  return out;
}

/** n Stück gutschreiben. Die Leiste bleibt unverändert, toBar legt einen neuen Posten darauf. */
export function give(inv, itemId, n = 1) {
  if (typeof itemId !== 'string' || !itemId) throw new TypeError('inventory: Kennung fehlt');
  const total = countOf(inv, itemId) + amount(n);
  const out = normalize(inv);
  return normalize({ ...out, items: { ...out.items, [itemId]: total } });
}

/** n Stück von einem Inventar ins andere. null, wenn die Quelle nicht genug hat. */
export function transfer(from, to, itemId, n = 1) {
  const left = take(from, itemId, n);
  return left ? { from: left, to: give(to, itemId, n) } : null;
}

export const inventoryRecord = (actorId, inv) => ({ collection: 'inventory', id: actorId, value: normalize(inv) });
