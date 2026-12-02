// inventory.js — Glimmertal: Materialmengen je Figur als reine Funktionen. Eigentümer: Spielregeln (S).
//
// Rein: keine Importe, kein DOM. Läuft auf der Gastgeberin, im Gast und in Node.
//
// Datensatz (technik.md 8.4): records.inventory[actorId] = { items: { [itemId]: anzahl } }.
// Jede Funktion liefert ein neues Objekt und lässt ihre Eingaben unverändert. Mengen sind ganze Zahlen > 0,
// leere Posten entfallen, Schlüssel stehen sortiert (kanonisch für Zustandsvergleich und Fingerabdruck).
//
// inventoryOf(state, actorId) → Inventar             Kopie aus dem Zwischenstand, ohne Eintrag ein leeres
// countOf(inv, itemId) → Anzahl                      0, wenn der Posten fehlt
// normalize(inv) → Inventar                          ungültige und leere Posten entfernt, Schlüssel sortiert
// take(inv, itemId, n = 1) → Inventar oder null      null, wenn weniger als n vorhanden sind
// give(inv, itemId, n = 1) → Inventar
// transfer(from, to, itemId, n = 1) → { from, to } oder null
// inventoryRecord(actorId, inv) → { collection: 'inventory', id, value }   Eintrag für Delta.records

const valid = (n) => Number.isSafeInteger(n) && n > 0;

function amount(n) {
  if (!valid(n)) throw new RangeError(`inventory: Menge muss eine ganze Zahl > 0 sein, nicht ${n}`);
  return n;
}

/** Ungültige oder leere Posten entfernen, Schlüssel sortieren. Fehlendes Inventar ergibt ein leeres. */
export function normalize(inv) {
  const src = inv?.items ?? {};
  const items = {};
  for (const id of Object.keys(src).sort()) if (valid(src[id])) items[id] = src[id];
  return { items };
}

export const inventoryOf = (state, actorId) => normalize(state?.records?.inventory?.[actorId]);
export const countOf = (inv, itemId) => (valid(inv?.items?.[itemId]) ? inv.items[itemId] : 0);

/** n Stück entnehmen. Nie negativ: reicht der Bestand nicht, null und keine Änderung. */
export function take(inv, itemId, n = 1) {
  const have = countOf(inv, itemId);
  if (have < amount(n)) return null;
  const out = normalize(inv);
  if (have === n) delete out.items[itemId];
  else out.items[itemId] = have - n;
  return out;
}

/** n Stück gutschreiben. */
export function give(inv, itemId, n = 1) {
  if (typeof itemId !== 'string' || !itemId) throw new TypeError('inventory: Kennung fehlt');
  const total = countOf(inv, itemId) + amount(n);
  return normalize({ items: { ...normalize(inv).items, [itemId]: total } });
}

/** n Stück von einem Inventar ins andere. null, wenn die Quelle nicht genug hat. */
export function transfer(from, to, itemId, n = 1) {
  const left = take(from, itemId, n);
  return left ? { from: left, to: give(to, itemId, n) } : null;
}

export const inventoryRecord = (actorId, inv) => ({ collection: 'inventory', id: actorId, value: normalize(inv) });
