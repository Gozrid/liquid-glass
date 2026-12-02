// story.js — Glimmertal: Kapitel prüfen, Schritte mit den Regeln vorrücken und für die Anzeige lesen. Eigentümer: Geschichte (G).
//
// Rein: importiert nur aus content/, kennt weder Sitzung noch Darstellung. Läuft im Browser und in Node. Vertrag: technik.md 10.4.
// In 1K die Teilmenge aus Abschnitt 6: Schritte mit ID, Bedingung (when) und Folge (next). Zustimmungen (agree) und Folgen
// mit Operationen (then) bringt Phase 4 auf demselben Datensatz story[chapterId].
//
//   STORY_OPS = ['threadOn', 'hasItem', 'count']
//   validateChapter(chapter, { blocks, validatePlace? }) → chapter       dasselbe Objekt, sonst ChapterError { field, reason }
//     blocks         Blocktabelle { list, index } (createBlocks)
//     validatePlace  wahlfrei, aus place-format.js: prüft jeden Ort der Weltvorlage vollständig (Feld
//                    world.places[i].place.<Feld des Orts>, Grund aus PlaceError). sim/ importiert place-format.js nicht,
//                    deshalb reicht der Aufrufer die Prüfung herein (wie bei validateWorld in save/codec.js).
//   withChapter(rules, chapter) → rules                                 eingefroren, jede Regel umhüllt
//   chapterView(chapter, { records, actors }, actorId) → View oder null
//   CHAPTER_REASONS, ABILITIES, TEXT_MAX, ChapterError
//
// Bedingungen (Cond):
//   { op: 'threadOn', blockId }                         ein aktiver Faden beleuchtet eine Zelle mit diesem Block
//   { op: 'hasItem', itemId, min = 1, who }             who 'any': eine Figur hat mindestens min, 'both': jede Figur
//   { op: 'count', collection, has?, min }              mindestens min Datensätze, wahlweise nur mit gesetztem Feld has
//
// withChapter: Nach einer angenommenen Gruppe bildet es die Sicht danach (Datensätze der Gruppe ersetzen die bestehenden,
// ihre Blöcke überlagern ctx.world.getBlock, Figuren aus ctx.state.actors), prüft den aktuellen Schritt, rückt bei Erfolg zu
// next vor und wiederholt das bis zu einem unerfüllten Schritt oder dem Ende. Bei einer Änderung hängt es
// { collection: 'story', id, value: { step, done } } an dieselbe Gruppe. Ablehnungen, Welten ohne story-Datensatz, ein
// Schritt mit when: null oder ein unbekannter Schritt laufen unverändert durch. flush und alle anderen Felder bleiben.
//
// View = { chapterId, chapterName, id, index (ab 1), count, title, text, role: 'light' | 'fetch' | null, final }

import { threadActive, litCells } from '../content/thread.js';
import { knownItem } from '../content/items.js';

export const STORY_OPS = Object.freeze(['threadOn', 'hasItem', 'count']);
/** Freischaltungen, die eine Weltvorlage nennen darf (technik.md 10.2). Nur anhängen. */
export const ABILITIES = Object.freeze(['thread', 'farm']);
/** Größte Länge eines Schritttexts in Zeichen. */
export const TEXT_MAX = 120;
/** Größte Länge von Kapitelname und Schritttitel. */
const TITLE_MAX = 40;
/** Felder eines Schritts, die erst Phase 4 auswertet. */
const LATER = ['agree', 'then'];

/** Feste Ablehnungsgründe von validateChapter. */
export const CHAPTER_REASONS = Object.freeze([
  'not_object', 'bad_id', 'unsupported_format', 'bad_name', 'unknown_field', 'unsupported',
  'bad_world', 'bad_place', 'duplicate_place', 'bad_items', 'unknown_item', 'bad_abilities', 'unknown_ability',
  'bad_steps', 'duplicate_step', 'bad_title', 'bad_text', 'text_too_long',
  'bad_cond', 'unknown_op', 'unknown_block', 'unknown_step', 'bad_next', 'bad_mark', 'unknown_place', 'unknown_anchor',
]);

export class ChapterError extends Error {
  constructor(field, reason, text) {
    super(`Kapitel ungültig · ${field}: ${text}`);
    this.name = 'ChapterError';
    this.field = field;
    this.reason = reason;
  }
}
const fail = (field, reason, text) => { throw new ChapterError(field, reason, text); };

const ID = /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*$/;
const isId = (v) => typeof v === 'string' && v.length <= 64 && ID.test(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isInt = (v) => Number.isSafeInteger(v);
const isName = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= TITLE_MAX;
/** Sammlungen, die eine Bedingung zählen darf: ein Name wie in records, nie die Felder der Simulation. */
const COLLECTION = /^[a-z][a-zA-Z0-9_]*$/;
const SIM_ONLY = ['actors', 'clock', 'lastActions'];

function onlyFields(value, allowed, field) {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) fail(field ? `${field}.${key}` : key, 'unknown_field', `unbekanntes Feld „${key}“`);
  }
}

// ---------------------------------------------------------------------------
// Prüfen
// ---------------------------------------------------------------------------
function checkCond(when, field, blocks) {
  if (!isObj(when)) fail(field, 'bad_cond', 'Bedingung muss ein Objekt oder null sein');
  if (!STORY_OPS.includes(when.op)) fail(`${field}.op`, 'unknown_op', `unbekannte Operation ${JSON.stringify(when.op ?? null)} (bekannt: ${STORY_OPS.join(', ')})`);
  if (when.op === 'threadOn') {
    onlyFields(when, ['op', 'blockId'], field);
    const n = typeof when.blockId === 'string' && Object.hasOwn(blocks.index, when.blockId) ? blocks.index[when.blockId] : -1;
    if (!(n > 0)) fail(`${field}.blockId`, 'unknown_block', `unbekannter Block ${JSON.stringify(when.blockId ?? null)}`);
  } else if (when.op === 'hasItem') {
    onlyFields(when, ['op', 'itemId', 'min', 'who'], field);
    if (!knownItem(blocks, when.itemId)) fail(`${field}.itemId`, 'unknown_item', `unbekannter Gegenstand ${JSON.stringify(when.itemId ?? null)}`);
    if (when.min !== undefined && !(isInt(when.min) && when.min >= 1)) fail(`${field}.min`, 'bad_cond', 'min muss eine ganze Zahl ab 1 sein');
    if (!['any', 'both'].includes(when.who)) fail(`${field}.who`, 'bad_cond', "who muss 'any' oder 'both' sein");
  } else {
    onlyFields(when, ['op', 'collection', 'has', 'min'], field);
    if (typeof when.collection !== 'string' || !COLLECTION.test(when.collection) || SIM_ONLY.includes(when.collection)) {
      fail(`${field}.collection`, 'bad_cond', `ungültige Sammlung ${JSON.stringify(when.collection ?? null)}`);
    }
    if (when.has !== undefined && !(typeof when.has === 'string' && when.has)) fail(`${field}.has`, 'bad_cond', 'has muss ein Feldname sein');
    if (!(isInt(when.min) && when.min >= 1)) fail(`${field}.min`, 'bad_cond', 'min muss eine ganze Zahl ab 1 sein');
  }
}

function checkText(text, field, allowRoles) {
  if (!isObj(text)) fail(field, 'bad_text', 'text muss { both, light?, fetch? } sein');
  onlyFields(text, ['both', 'light', 'fetch'], field);
  for (const key of ['both', 'light', 'fetch']) {
    if (key !== 'both' && text[key] === undefined) continue;
    const v = text[key];
    if (typeof v !== 'string' || !v.trim()) fail(`${field}.${key}`, 'bad_text', key === 'both' ? 'text.both fehlt' : `text.${key} muss ein Text sein`);
    if (v.length > TEXT_MAX) fail(`${field}.${key}`, 'text_too_long', `${v.length} Zeichen, erlaubt sind ${TEXT_MAX}`);
    if (key !== 'both' && !allowRoles) fail(`${field}.${key}`, 'bad_text', 'Rollentexte gibt es nur in Schritten mit Bedingung');
  }
}

/** Orte der Weltvorlage: Form, eindeutige IDs, wahlweise vollständig mit validatePlace. → Map placeId → Set der Anker-IDs */
function checkWorld(world, { blocks, validatePlace }) {
  if (!isObj(world)) fail('world', 'bad_world', 'Weltvorlage fehlt');
  onlyFields(world, ['name', 'seed', 'places', 'startItems', 'abilities'], 'world');
  if (!isName(world.name)) fail('world.name', 'bad_name', `Weltname muss 1 bis ${TITLE_MAX} Zeichen haben`);
  if (!(isInt(world.seed) && world.seed >= 0 && world.seed <= 0xffffffff)) fail('world.seed', 'bad_world', 'seed muss eine ganze Zahl 0…2³²−1 sein');
  if (!Array.isArray(world.places)) fail('world.places', 'bad_world', 'places muss eine Liste sein');
  const anchors = new Map();
  world.places.forEach((entry, i) => {
    const field = `world.places[${i}]`;
    if (!isObj(entry)) fail(field, 'bad_place', 'Eintrag muss { origin, place } sein');
    onlyFields(entry, ['origin', 'place'], field);
    if (!Array.isArray(entry.origin) || entry.origin.length !== 3 || !entry.origin.every(isInt)) fail(`${field}.origin`, 'bad_place', 'origin muss [x,y,z] aus ganzen Zahlen sein');
    const place = entry.place;
    if (validatePlace) {
      try {
        validatePlace(place, blocks);
      } catch (err) {
        if (err?.name !== 'PlaceError') throw err;
        throw new ChapterError(`${field}.place.${err.field}`, err.reason, err.message);
      }
    }
    if (!isObj(place) || !isId(place.id) || !Array.isArray(place.anchors)) fail(`${field}.place`, 'bad_place', 'Ort braucht id und anchors');
    if (anchors.has(place.id)) fail(`${field}.place.id`, 'duplicate_place', `Ort „${place.id}“ gibt es doppelt`);
    anchors.set(place.id, new Set(place.anchors.map((a) => a?.id)));
  });

  if (!isObj(world.startItems)) fail('world.startItems', 'bad_items', 'startItems muss { itemId: Anzahl } sein');
  for (const [id, n] of Object.entries(world.startItems)) {
    if (!knownItem(blocks, id)) fail(`world.startItems.${id}`, 'unknown_item', `unbekannter Gegenstand „${id}“`);
    if (!(isInt(n) && n > 0)) fail(`world.startItems.${id}`, 'bad_items', 'Anzahl muss eine ganze Zahl ab 1 sein');
  }
  if (!Array.isArray(world.abilities)) fail('world.abilities', 'bad_abilities', 'abilities muss eine Liste sein');
  world.abilities.forEach((id, i) => {
    if (!ABILITIES.includes(id)) fail(`world.abilities[${i}]`, 'unknown_ability', `unbekannte Freischaltung ${JSON.stringify(id)} (bekannt: ${ABILITIES.join(', ')})`);
    if (world.abilities.indexOf(id) !== i) fail(`world.abilities[${i}]`, 'bad_abilities', `„${id}“ steht doppelt`);
  });
  return anchors;
}

/**
 * Prüft ein Kapitel gegen die Blocktabelle: IDs, Folgen, Operationen und Verweise (Blöcke, Gegenstände, Orte, Anker).
 * Die Folge ist in 1K linear: Schritt i führt zu Schritt i + 1, der letzte hat when: null und next: null.
 * → dasselbe Kapitel. Wirft ChapterError { field, reason }.
 */
export function validateChapter(chapter, { blocks, validatePlace = null } = {}) {
  if (!blocks || !isObj(blocks.index)) throw new TypeError('validateChapter: blocks.index fehlt');
  if (validatePlace !== null && typeof validatePlace !== 'function') throw new TypeError('validateChapter: validatePlace muss eine Funktion sein');
  if (!isObj(chapter)) fail('chapter', 'not_object', 'kein Objekt');
  onlyFields(chapter, ['id', 'format', 'name', 'world', 'steps'], '');
  if (!isId(chapter.id)) fail('id', 'bad_id', 'Kapitel-ID fehlt oder ist ungültig (klein, Ziffern, . _ -)');
  if (chapter.format !== 1) fail('format', 'unsupported_format', `Fassung ${JSON.stringify(chapter.format ?? null)} wird nicht unterstützt (lesbar: 1)`);
  if (!isName(chapter.name)) fail('name', 'bad_name', `Name muss 1 bis ${TITLE_MAX} Zeichen haben`);
  const anchors = checkWorld(chapter.world, { blocks, validatePlace });

  const steps = chapter.steps;
  if (!Array.isArray(steps) || !steps.length) fail('steps', 'bad_steps', 'mindestens ein Schritt ist nötig');
  const ids = new Set();
  steps.forEach((step, i) => {
    const field = `steps[${i}]`;
    if (!isObj(step)) fail(field, 'bad_steps', 'Schritt muss ein Objekt sein');
    if (!isId(step.id)) fail(`${field}.id`, 'bad_id', 'Schritt-ID fehlt oder ist ungültig');
    if (ids.has(step.id)) fail(`${field}.id`, 'duplicate_step', `Schritt „${step.id}“ gibt es doppelt`);
    ids.add(step.id);
  });
  steps.forEach((step, i) => {
    const field = `steps[${i}]`;
    for (const key of LATER) if (key in step) fail(`${field}.${key}`, 'unsupported', `${key} bringt erst Phase 4`);
    onlyFields(step, ['id', 'title', 'text', 'when', 'next', 'mark'], field);
    if (!isName(step.title)) fail(`${field}.title`, 'bad_title', `Titel muss 1 bis ${TITLE_MAX} Zeichen haben`);
    if (!('when' in step)) fail(`${field}.when`, 'bad_cond', 'when fehlt (Bedingung oder null)');
    if (step.when !== null) checkCond(step.when, `${field}.when`, blocks);
    checkText(step.text, `${field}.text`, step.when !== null);

    if (!('next' in step)) fail(`${field}.next`, 'bad_next', 'next fehlt (Schritt-ID oder null)');
    const last = i === steps.length - 1;
    if (step.next !== null && !ids.has(step.next)) fail(`${field}.next`, 'unknown_step', `Schritt ${JSON.stringify(step.next)} gibt es nicht`);
    if (step.when === null && step.next !== null) fail(`${field}.next`, 'bad_next', 'ein Schritt ohne Bedingung ist das Ende und hat kein next');
    if (last && step.when !== null) fail(`${field}.when`, 'bad_next', 'der letzte Schritt ist das Ende: when null');
    if (!last && step.next !== steps[i + 1].id) fail(`${field}.next`, 'bad_next', `die Folge ist linear: next muss „${steps[i + 1].id}“ sein`);

    if (step.mark !== undefined) {
      const m = step.mark;
      if (!isObj(m)) fail(`${field}.mark`, 'bad_mark', 'mark muss { placeId, anchorId } sein');
      onlyFields(m, ['placeId', 'anchorId'], `${field}.mark`);
      if (!anchors.has(m.placeId)) fail(`${field}.mark.placeId`, 'unknown_place', `Ort ${JSON.stringify(m.placeId ?? null)} steht nicht in der Weltvorlage`);
      if (!anchors.get(m.placeId).has(m.anchorId)) fail(`${field}.mark.anchorId`, 'unknown_anchor', `Ort „${m.placeId}“ hat keinen Anker ${JSON.stringify(m.anchorId ?? null)}`);
    }
  });
  return chapter;
}

// ---------------------------------------------------------------------------
// Bedingungen auswerten
// ---------------------------------------------------------------------------
/** view = { records, actors, getBlock(x,y,z) } */
function holds(when, view) {
  switch (when.op) {
    case 'threadOn': {
      const threads = view.records.thread || {};
      for (const id of Object.keys(threads).sort()) {
        if (!threadActive(threads[id], view.actors[id]?.pos)) continue;
        if (litCells(threads[id].target).some((c) => view.getBlock(c[0], c[1], c[2]) === when.blockId)) return true;
      }
      return false;
    }
    case 'hasItem': {
      const min = when.min ?? 1;
      const ids = Object.keys(view.actors);
      const has = (id) => (view.records.inventory?.[id]?.items?.[when.itemId] ?? 0) >= min;
      return when.who === 'both' ? ids.length > 0 && ids.every(has) : ids.some(has);
    }
    case 'count': {
      const values = Object.values(view.records[when.collection] || {});
      const n = when.has === undefined ? values.length : values.filter((v) => v?.[when.has] !== undefined && v[when.has] !== null).length;
      return n >= when.min;
    }
    default:
      return false;
  }
}

/** Sicht nach einer angenommenen Gruppe: Datensätze ersetzt, Blöcke überlagert, Figuren aus dem laufenden Stand. */
function viewAfter(ctx, out) {
  const base = ctx.state?.records || {};
  const records = { ...base };
  for (const r of out.records ?? []) {
    const map = { ...(records[r.collection] || {}) };
    if (r.value === null) delete map[r.id]; else map[r.id] = r.value;
    records[r.collection] = map;
  }
  const overlay = new Map((out.blocks ?? []).map((e) => [`${e.pos[0]},${e.pos[1]},${e.pos[2]}`, e.blockId]));
  const getBlock = (x, y, z) => overlay.get(`${x},${y},${z}`) ?? ctx.world.getBlock(x, y, z);
  return { records, actors: ctx.state?.actors || {}, getBlock };
}

const wellFormed = (out) => (out.records === undefined || Array.isArray(out.records)) && (out.blocks === undefined || Array.isArray(out.blocks))
  && (out.records ?? []).every((r) => isObj(r) && typeof r.collection === 'string' && typeof r.id === 'string')
  && (out.blocks ?? []).every((e) => isObj(e) && Array.isArray(e.pos) && e.pos.length === 3);

/**
 * Umhüllt jede Regel: nach einer angenommenen Gruppe rückt der Schritt des Kapitels in derselben Revision vor.
 * Eine fehlerhaft geformte Gruppe reicht es unverändert weiter, die Simulation wirft dann wie bisher.
 */
export function withChapter(rules, chapter) {
  if (!isObj(rules)) throw new TypeError('withChapter: rules muss ein Objekt sein');
  if (!isObj(chapter) || typeof chapter.id !== 'string' || !Array.isArray(chapter.steps)) throw new TypeError('withChapter: Kapitel mit id und steps nötig');
  const byId = new Map(chapter.steps.map((s) => [s.id, s]));

  const advance = (ctx, out) => {
    const rec = ctx.state?.records?.story?.[chapter.id];
    if (!isObj(rec) || !byId.has(rec.step) || byId.get(rec.step).when === null) return out;
    if (out.reject || !wellFormed(out)) return out;
    const view = viewAfter(ctx, out);
    let step = byId.get(rec.step);
    const done = Array.isArray(rec.done) ? [...rec.done] : [];
    let moved = false;
    for (let guard = 0; guard < byId.size && step && step.when !== null && holds(step.when, view); guard++) {
      if (!done.includes(step.id)) done.push(step.id);
      moved = true;
      step = byId.get(step.next);
    }
    if (!moved || !step) return out;
    return { ...out, records: [...(out.records ?? []), { collection: 'story', id: chapter.id, value: { step: step.id, done } }] };
  };

  const wrapped = {};
  for (const [kind, rule] of Object.entries(rules)) {
    wrapped[kind] = typeof rule !== 'function' ? rule : (ctx, action) => {
      const out = rule(ctx, action);
      const group = out ?? {};
      const next = advance(ctx, group);
      return next === group ? out : next;               // ohne Vorrücken genau das Ergebnis der Regel
    };
  }
  return Object.freeze(wrapped);
}

// ---------------------------------------------------------------------------
// Anzeige
// ---------------------------------------------------------------------------
/** Schritt des Kapitels für eine Figur: Rolle aus den aktiven Fäden, Text der Rolle oder ersatzweise text.both. */
export function chapterView(chapter, { records, actors } = {}, actorId) {
  const rec = records?.story?.[chapter?.id];
  if (!isObj(rec)) return null;
  const index = chapter.steps.findIndex((s) => s.id === rec.step);
  if (index < 0) return null;
  const step = chapter.steps[index];
  const threads = records.thread || {};
  const active = (id) => threadActive(threads[id], actors?.[id]?.pos);
  const role = active(actorId) ? 'light' : Object.keys(threads).some((id) => id !== actorId && active(id)) ? 'fetch' : null;
  return {
    chapterId: chapter.id,
    chapterName: chapter.name,
    id: step.id,
    index: index + 1,
    count: chapter.steps.length,
    title: step.title,
    text: (role && step.text[role]) || step.text.both,
    role,
    final: step.when === null,
  };
}
