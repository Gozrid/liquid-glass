// drafts.js — Glimmertal: Ortsentwürfe des Baumeisters dauerhaft ablegen. Eigentümer: P.
// Speicher `drafts` aus db.js, Schlüssel placeId. Kein Import: Datenbank und Ortsprüfung kommen als Parameter
// (validatePlace aus place-format.js, blocks aus content/blocks.js). Kennt weder Oberfläche noch Netz noch Renderer.
//
// createDrafts({ db, validatePlace, blocks }) → { loadDraft, putDraft, listDrafts, deleteDraft }
//   putDraft(place)       → Promise<{ placeId, savedAt }>   erst prüfen, dann unter place.id atomar ersetzen; löst erst
//                                                          nach Abschluss der Transaktion („Gesichert“ ist dann wahr)
//   loadDraft(placeId)    → Promise<PlaceV1 | null>         geprüfte, unabhängige Kopie; null, wenn es keinen Entwurf gibt
//   listDrafts()          → Promise<[{ placeId, savedAt }…]>  nach placeId sortiert
//   deleteDraft(placeId)  → Promise<boolean>                true, wenn ein Entwurf entfernt wurde
//
// Datensatz: { placeId, savedAt (ms seit 1970), place: PlaceV1 in der normalisierten Form von validatePlace }.
// Fehler: DraftError { name: 'DraftError', code, placeId, field, reason, cause }. code:
//   invalid_place   putDraft: der Ort besteht die Prüfung nicht, der bisherige Entwurf bleibt unverändert
//   invalid_draft   loadDraft: der gespeicherte Entwurf besteht die Prüfung nicht mehr; er bleibt unverändert liegen
//   bad_id          placeId ist kein nicht leerer String
// Fehler der Datenbank (GlimmerDbError aus db.js) werden unverändert weitergereicht.

const STORE = 'drafts';

export class DraftError extends Error {
  constructor(code, message, { placeId = null, field = null, reason = null, cause } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = 'DraftError';
    this.code = code;
    this.placeId = placeId;
    this.field = field;
    this.reason = reason;
  }
}

const checkId = (placeId) => {
  if (typeof placeId !== 'string' || !placeId) throw new DraftError('bad_id', `Ungültige Orts-ID: ${JSON.stringify(placeId)}.`, { placeId: null, field: 'id', reason: 'bad_id' });
};

export function createDrafts({ db, validatePlace, blocks }) {
  if (!db || typeof db.tx !== 'function') throw new TypeError('createDrafts: db mit tx() fehlt');
  if (typeof validatePlace !== 'function') throw new TypeError('createDrafts: validatePlace fehlt');

  /** Prüft einen gelesenen Datensatz. → normalisierte Kopie oder DraftError invalid_draft */
  function checked(placeId, record) {
    let place;
    try {
      place = validatePlace(record?.place, blocks);
    } catch (err) {
      throw new DraftError('invalid_draft', `Der gesicherte Entwurf „${placeId}“ ist nicht mehr gültig (${err?.field ?? '?'}: ${err?.reason ?? err?.message}). Er bleibt unverändert gespeichert.`, { placeId, field: err?.field ?? null, reason: err?.reason ?? null, cause: err });
    }
    if (place?.id !== placeId) {
      throw new DraftError('invalid_draft', `Der gesicherte Entwurf unter „${placeId}“ trägt die Orts-ID „${place?.id}“. Er bleibt unverändert gespeichert.`, { placeId, field: 'id', reason: 'mismatch' });
    }
    return place;
  }

  async function loadDraft(placeId) {
    checkId(placeId);
    const record = await db.tx(STORE, 'readonly', (t) => t.get(STORE, placeId));
    return record === undefined ? null : checked(placeId, record);
  }

  async function putDraft(place) {
    let clean;
    try {
      clean = validatePlace(place, blocks);
    } catch (err) {
      const placeId = typeof place?.id === 'string' ? place.id : null;
      throw new DraftError('invalid_place', `Der Ort lässt sich nicht sichern (${err?.field ?? '?'}: ${err?.reason ?? err?.message}). Der bisherige Entwurf bleibt erhalten.`, { placeId, field: err?.field ?? null, reason: err?.reason ?? null, cause: err });
    }
    checkId(clean?.id);
    const record = { placeId: clean.id, savedAt: Date.now(), place: clean };
    await db.tx(STORE, 'readwrite', (t) => t.put(STORE, record));
    return { placeId: record.placeId, savedAt: record.savedAt };
  }

  async function listDrafts() {
    const records = await db.tx(STORE, 'readonly', (t) => t.getAll(STORE));
    return records.map((r) => ({ placeId: r.placeId, savedAt: r.savedAt }));
  }

  async function deleteDraft(placeId) {
    checkId(placeId);
    return db.tx(STORE, 'readwrite', async (t) => {
      const n = await t.count(STORE, placeId);
      if (n) await t.delete(STORE, placeId);
      return n > 0;
    });
  }

  return { loadDraft, putDraft, listDrafts, deleteDraft };
}
