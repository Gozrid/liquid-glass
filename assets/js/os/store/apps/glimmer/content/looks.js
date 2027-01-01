// looks.js — Glimmertal: Aussehen der Figuren als stabile Auswahltabellen. Rein, in Node ladbar. Eigentümer: Integration (I),
// Namen und Kleiderschrank: 7N. Vertrag: technik.md 9.5 und 16.6. Die Tabellen wachsen nur am Ende: Kennungen und
// Farbnummern stehen in Spielständen.
//
// Look = { body, skin, hair, hairColor, eyes, top, topColor, bottomColor, extra?, name? }
//   body, hair, top        Kennung aus LOOKS.body / LOOKS.hair / LOOKS.top
//   skin, hairColor, eyes, topColor, bottomColor   Nummer in der gleichnamigen Farbliste (0 … Länge − 1)
//   extra                  wahlfrei (7N): Zubehör aus LOOKS.extra. 'ohne' und ein fehlendes Feld sind gleich, die geprüfte
//                          Kopie lässt es dann weg.
//   name                   wahlfrei (7N): Name der Figur, 1 bis NAME_MAX Zeichen (Buchstaben, Ziffern, Leerzeichen, - ' ’ .),
//                          beginnt mit einem Buchstaben. Die Prüfung fasst Leerraum zusammen, schneidet ihn ab und wandelt nach
//                          Unicode NFC. Leer heißt: kein Name, die geprüfte Kopie lässt das Feld weg.
// LOOKS                    Auswahltabellen: Formen als [{ id, name }], Farben als [[r,g,b] 0–255]
// LOOK_FIELDS              die acht Pflichtfelder in fester Folge · LOOK_OPTIONAL = ['extra', 'name']
// DEFAULT_LOOKS            Aussehen je Platz 1 und 2, solange niemand etwas gewählt hat (wie die Figuren der Phase 0)
// defaultLook(slot)        → unabhängige Kopie
// validateLook(value)      → geprüfte, unabhängige Kopie in fester Feldfolge; wirft LookError { field, reason }
//                            Gründe: not_object, unknown, out_of_range, unknown_field, bad_name (kein Text), name_too_long,
//                            name_chars
// cleanName(value)         → geprüfter Name ('' für keinen) oder LookError wie oben
// nameOf(look)             → Name oder ''
// sameLook(a, b)           → boolean (alle Felder samt extra und name)
// colorOf(list, n)         → [r,g,b] 0–1 für die Darstellung (list = Name der Farbliste)
//
// Kleiderschrank (7N). Die ersten BASE_COUNT Einträge jeder Tabelle stehen allen offen. Was danach kommt, schaltet die Welt frei:
//   BASE_COUNT = { top: 5, topColor: 12, bottomColor: 12, extra: 1 }
//   lockKey(field, value)    → 'top.weste' · 'topColor.12' · 'extra.strohhut' oder null (frei von Anfang an)
//   WARDROBE                 [Piece…]  Piece = { id, name, kind: 'top' | 'extra' | 'color', unlocks: [Schlüssel…], item?, source, hint }
//     source                 { kind: 'shop', personId } · { kind: 'loom', recipeId } · { kind: 'chapter', chapter, step }
//                            · { kind: 'side', personId }: Lohn einer Nebengeschichte (G22). War sie schon mit einem anderen Lohn zu Ende,
//                            ist das Stück offen, damit es keiner Welt fehlt
//     item                   Gegenstand 'item.wear.<id>' für Laden und Webstuhl (GOODS in content/recipes.js, Block 7N)
//     hint                   kurzer Hinweis für den Editor, woher das Stück kommt
//   pieceOf(key) · pieceOfItem(itemId) → Piece oder null
//   records.wardrobe.main = { open: [Schlüssel…] }   gemeinsam, sortiert, ohne Doppel: was Laden und Webstuhl geöffnet haben.
//                            Andenken der Kapitel folgen aus records.story (Kapitel beim Schritt step oder step in done) und
//                            brauchen keinen Eintrag, so erhalten auch ältere Welten mit beendeten Kapiteln ihre Andenken.
//   keepsakesOf(records)     → [Piece…] erreichte Andenken
//   openKeys(records)        → Set der offenen Schlüssel (Datensatz und Andenken)
//   lockedKeys(look, records) → [Schlüssel…] die das Aussehen nutzt und die noch nicht offen sind
//   wardrobeState(key, records, inventory?) → 'free' | 'open' | 'carried' (Stück liegt im Inventar) | 'locked'
//   openRecord(records, keys) → { collection: 'wardrobe', id: 'main', value: { open } }
//   look.set (sim/clock.js) nimmt ein Aussehen mit gesperrten Teilen nur an, wenn die handelnde Figur das Stück im Inventar
//   trägt: dieselbe Revision nimmt es heraus und öffnet es im Datensatz für beide. Sonst Ablehnung locked.

const rgb = (hex) => Object.freeze([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]);
const forms = (...pairs) => Object.freeze(pairs.map(([id, name]) => Object.freeze({ id, name })));
// 7N: vier Farben, die in beiden Kleiderlisten an derselben Stelle (12 bis 15) angehängt sind
// G22: Farbe 16, Abendrot · G25: 17 Mitternachtsblau, 18 Pfirsich, 19 Mondsilber, 20 Brombeer
const NEW_COLORS = [0xe8a317, 0x9e2a4a, 0x35574a, 0x5fd0e8, 0xe0603f, 0x232f6b, 0xffb389, 0xc3ccdb, 0x5a2450];

export const LOOKS = Object.freeze({
  body: forms(['schmal', 'Schmal'], ['mittel', 'Mittel'], ['kraeftig', 'Kräftig']),
  hair: forms(['kurz', 'Kurz'], ['bob', 'Bob'], ['lang', 'Lang'], ['zopf', 'Zopf'], ['locken', 'Locken'], ['dutt', 'Dutt'], ['kappe', 'Kappe'], ['glatze', 'Glatze']),
  top: forms(['hemd', 'Hemd'], ['latzhose', 'Latzhose'], ['pulli', 'Pulli'], ['kleid', 'Kleid'], ['jacke', 'Jacke'],
    // 7N
    ['weste', 'Weste'], ['strickjacke', 'Strickjacke'], ['mantel', 'Mantel'], ['kittel', 'Kittel'], ['umhang', 'Glimmerumhang'], ['tracht', 'Festtracht']),
  skin: Object.freeze([0xf7cca8, 0xebbd99, 0xdba67c, 0xc68c5f, 0xa66f48, 0x85522f, 0x643c22, 0x47291a].map(rgb)),
  hairColor: Object.freeze([0x704526, 0xe0b85c, 0x2b2320, 0x9a5a2c, 0xc9402b, 0xd8d2c8, 0x8a8f99, 0x3a6ea5, 0x7a4fa3, 0x2f7d6b].map(rgb)),
  eyes: Object.freeze([0x1f1a1f, 0x5a3a22, 0x3d6b8f, 0x4c8a5a, 0x7a7f88, 0x8a5a9c].map(rgb)),
  topColor: Object.freeze([0xed7861, 0x4aada8, 0xf2c14e, 0x6c8ed6, 0x8fbf5a, 0xb072c4, 0xe98fb0, 0xf2efe6, 0x3d4a5c, 0xc8683a, 0x5b9a6f, 0x9aa3ad, ...NEW_COLORS].map(rgb)),
  bottomColor: Object.freeze([0x4d598f, 0x735745, 0x3d4a5c, 0x5f7a4a, 0x8a4a3a, 0x2f2a33, 0xc9b38a, 0x6a6f7a, 0x7a4f73, 0x2f6b73, 0xa35f2e, 0xe6e1d6, ...NEW_COLORS].map(rgb)),
  // 7N: Zubehör, wahlfrei
  extra: forms(['ohne', 'Ohne'], ['strohhut', 'Strohhut'], ['halstuch', 'Halstuch'], ['fliegerbrille', 'Fliegerbrille'], ['blattkranz', 'Blattkranz'],
    ['muschelkette', 'Muschelkette'], ['grubenlampe', 'Grubenlampe'], ['moorlicht', 'Moorlicht']),
});

const FORM_FIELDS = ['body', 'hair', 'top'];
const COLOR_FIELDS = ['skin', 'hairColor', 'eyes', 'topColor', 'bottomColor'];
/** Feldfolge eines geprüften Aussehens (Pflichtfelder). */
export const LOOK_FIELDS = Object.freeze(['body', 'skin', 'hair', 'hairColor', 'eyes', 'top', 'topColor', 'bottomColor']);
/** Wahlfreie Felder (7N), in dieser Folge hinter den Pflichtfeldern. */
export const LOOK_OPTIONAL = Object.freeze(['extra', 'name']);
export const NAME_MAX = 16;

export const DEFAULT_LOOKS = Object.freeze({
  1: Object.freeze({ body: 'mittel', skin: 0, hair: 'kurz', hairColor: 0, eyes: 0, top: 'hemd', topColor: 0, bottomColor: 0 }),
  2: Object.freeze({ body: 'mittel', skin: 1, hair: 'kurz', hairColor: 1, eyes: 0, top: 'hemd', topColor: 1, bottomColor: 1 }),
});

export class LookError extends Error {
  constructor(field, reason, message) { super(message); this.name = 'LookError'; this.field = field; this.reason = reason; }
}

export const defaultLook = (slot) => ({ ...(DEFAULT_LOOKS[slot] || DEFAULT_LOOKS[1]) });

const NAME_CHARS = /^\p{L}[\p{L}\p{M}0-9 .'’-]*$/u;

/** Geprüfter Name: '' für keinen Namen, sonst die bereinigte Fassung. Wirft LookError. */
export function cleanName(value) {
  if (typeof value !== 'string') throw new LookError('name', 'bad_name', 'Der Name muss ein Text sein.');
  const name = value.normalize('NFC').replace(/\s+/gu, ' ').trim();
  if (!name) return '';
  if ([...name].length > NAME_MAX) throw new LookError('name', 'name_too_long', `Der Name darf höchstens ${NAME_MAX} Zeichen lang sein.`);
  if (!NAME_CHARS.test(name)) throw new LookError('name', 'name_chars', 'Der Name beginnt mit einem Buchstaben und enthält nur Buchstaben, Ziffern, Leerzeichen, Bindestrich, Punkt und Apostroph.');
  return name;
}

export const nameOf = (look) => (look && typeof look.name === 'string' ? look.name : '');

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
  for (const key of Object.keys(value)) {
    if (!LOOK_FIELDS.includes(key) && !LOOK_OPTIONAL.includes(key)) throw new LookError(key, 'unknown_field', `Unbekanntes Feld „${key}“ im Aussehen.`);
  }
  if (value.extra !== undefined) {
    if (!LOOKS.extra.some((f) => f.id === value.extra)) throw new LookError('extra', 'unknown', `Unbekannte Auswahl für „extra“: ${JSON.stringify(value.extra)}.`);
    if (value.extra !== 'ohne') out.extra = value.extra;
  }
  if (value.name !== undefined) {
    const name = cleanName(value.name);
    if (name) out.name = name;
  }
  return out;
}

export const sameLook = (a, b) => !!a && !!b && LOOK_FIELDS.every((f) => a[f] === b[f])
  && (a.extra ?? 'ohne') === (b.extra ?? 'ohne') && nameOf(a) === nameOf(b);

export function colorOf(list, n) {
  if (!COLOR_FIELDS.includes(list)) throw new Error(`Keine Farbliste „${list}“`);
  const c = LOOKS[list][n] || LOOKS[list][0];
  return [c[0] / 255, c[1] / 255, c[2] / 255];
}

// ---------------------------------------------------------------------------
// Kleiderschrank (7N)
// ---------------------------------------------------------------------------
export const BASE_COUNT = Object.freeze({ top: 5, topColor: 12, bottomColor: 12, extra: 1 });

/** Schlüssel eines Teils, das die Welt erst freischalten muss, sonst null. */
export function lockKey(field, value) {
  if (!Object.hasOwn(BASE_COUNT, field)) return null;
  const index = FORM_FIELDS.includes(field) || field === 'extra' ? LOOKS[field].findIndex((f) => f.id === value) : value;
  if (!Number.isInteger(index) || index < BASE_COUNT[field]) return null;
  return `${field}.${field === 'top' || field === 'extra' ? value : index}`;
}

const piece = (id, name, kind, unlocks, source, hint) => Object.freeze({
  id, name, kind, unlocks: Object.freeze(unlocks), ...(source.kind === 'chapter' ? {} : { item: `item.wear.${id}` }),
  source: Object.freeze(source), hint,
});
const shop = (personId) => ({ kind: 'shop', personId });
const loom = (id) => ({ kind: 'loom', recipeId: `recipe.wear.${id}` });
const side = (personId) => ({ kind: 'side', personId });
const chapter = (id, step = 'frei') => ({ kind: 'chapter', chapter: id, step });
const both = (n) => [`topColor.${n}`, `bottomColor.${n}`];

export const WARDROBE = Object.freeze([
  piece('weste', 'Weste', 'top', ['top.weste'], shop('fabius'), 'Bei Fabius im Wagen'),
  piece('strohhut', 'Strohhut', 'extra', ['extra.strohhut'], shop('rosweth'), 'In Rosweths Gärtnerei'),
  piece('glimmerblau', 'Glimmerblau', 'color', both(15), shop('fabius'), 'Farbe bei Fabius im Wagen'),
  piece('strickjacke', 'Strickjacke', 'top', ['top.strickjacke'], loom('strickjacke'), 'Webstuhl: 3 Wolle'),
  piece('mantel', 'Mantel', 'top', ['top.mantel'], loom('mantel'), 'Webstuhl: 3 Stoff'),
  piece('kittel', 'Kittel', 'top', ['top.kittel'], loom('kittel'), 'Webstuhl: 2 Stoff'),
  piece('halstuch', 'Halstuch', 'extra', ['extra.halstuch'], loom('halstuch'), 'Webstuhl: 1 Stoff'),
  piece('sonnengelb', 'Sonnengelb', 'color', both(12), loom('sonnengelb'), 'Webstuhl: Stoff und 2 Sonnenblumen'),
  piece('ruebenrot', 'Rübenrot', 'color', both(13), loom('ruebenrot'), 'Webstuhl: Stoff und 2 Rüben'),
  piece('kohlgruen', 'Kohlgrün', 'color', both(14), loom('kohlgruen'), 'Webstuhl: Stoff und 2 Grünkohl'),
  piece('fliegerbrille', 'Fliegerbrille', 'extra', ['extra.fliegerbrille'], chapter('prolog'), 'Andenken an „Bruchlandung“'),
  piece('blattkranz', 'Blattkranz', 'extra', ['extra.blattkranz'], chapter('altwald'), 'Andenken an „Das flüsternde Holz“'),
  piece('muschelkette', 'Muschelkette', 'extra', ['extra.muschelkette'], chapter('spiegelsee'), 'Andenken an „Was der See vergisst“'),
  piece('grubenlampe', 'Grubenlampe', 'extra', ['extra.grubenlampe'], chapter('kammgebirge'), 'Andenken an „Herz aus Stein“'),
  piece('moorlicht', 'Moorlicht', 'extra', ['extra.moorlicht'], chapter('daemmermoor'), 'Andenken an „Nebel über dem Moor“'),
  piece('umhang', 'Glimmerumhang', 'top', ['top.umhang'], chapter('finale', 'abspann'), 'Andenken an das Finale'),
  piece('tracht', 'Festtracht', 'top', ['top.tracht'], chapter('folgejahr'), 'Andenken an „Ein Jahr danach“'),
  piece('abendrot', 'Abendrot', 'color', both(16), side('fabius'), 'Farbe von Fabius, am Ende seiner Geschichte'),
  ...[['mitternachtsblau', 'Mitternachtsblau', 17], ['pfirsich', 'Pfirsich', 18], ['mondsilber', 'Mondsilber', 19], ['brombeer', 'Brombeer', 20]]   // G25
    .map(([id, name, n]) => piece(id, name, 'color', both(n), shop('fabius'), 'Einzelstück aus Fabius’ Wagen')),
]);

const BY_KEY = new Map(WARDROBE.flatMap((p) => p.unlocks.map((key) => [key, p])));
const BY_ITEM = new Map(WARDROBE.filter((p) => p.item).map((p) => [p.item, p]));
export const pieceOf = (key) => BY_KEY.get(key) ?? null;
export const pieceOfItem = (itemId) => BY_ITEM.get(itemId) ?? null;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const reached = (records, { chapter: id, step }) => {
  const rec = records?.story?.[id];
  return isObj(rec) && (rec.step === step || (Array.isArray(rec.done) && rec.done.includes(step)));
};

/** Die Nebengeschichte endete, bevor es dieses Stück als Lohn gab. */
const missed = (records, p) => { const reward = records?.sideStory?.[p.source.personId]?.reward; return isObj(reward) && reward.itemId !== p.item; };

export const keepsakesOf = (records) => WARDROBE.filter((p) => (p.source.kind === 'chapter' && reached(records, p.source)) || (p.source.kind === 'side' && missed(records, p)));

const savedOpen = (records) => {
  const open = records?.wardrobe?.main?.open;
  return Array.isArray(open) ? open.filter((k) => typeof k === 'string' && BY_KEY.has(k)) : [];
};

export function openKeys(records) {
  const out = new Set(savedOpen(records));
  for (const p of keepsakesOf(records)) for (const key of p.unlocks) out.add(key);
  return out;
}

/** Schlüssel der Teile dieses Aussehens, die die Welt noch nicht geöffnet hat. */
export function lockedKeys(look, records) {
  const open = openKeys(records);
  const keys = [];
  for (const field of ['top', 'topColor', 'bottomColor', 'extra']) {
    const key = lockKey(field, look?.[field] ?? (field === 'extra' ? 'ohne' : undefined));
    if (key && !open.has(key)) keys.push(key);
  }
  return keys;
}

export function wardrobeState(key, records, inventory = null) {
  if (!key) return 'free';
  if (openKeys(records).has(key)) return 'open';
  const item = pieceOf(key)?.item;
  return item && Number.isSafeInteger(inventory?.items?.[item]) && inventory.items[item] > 0 ? 'carried' : 'locked';
}

export function openRecord(records, keys) {
  const open = [...new Set([...savedOpen(records), ...keys])].sort();
  return { collection: 'wardrobe', id: 'main', value: { open } };
}
