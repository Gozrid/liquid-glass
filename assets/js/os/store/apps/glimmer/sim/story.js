// story.js — Glimmertal: Kapitel prüfen, Schritte mit den Regeln vorrücken und für die Anzeige lesen. Eigentümer: Geschichte (G).
//
// Rein: kennt weder Sitzung noch Darstellung. Läuft im Browser und in Node.
// Fassung 1 führt die Hofprobe fort. Fassung 2 ergänzt unabhängige Zustimmungen (agree) und atomare Folgen (then).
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
//   { op: 'hasItem', itemId, min = 1, who }             who 'any': eine Figur hat mindestens min, 'both': jede Figur, 'team': beide zusammen (H2)
//   { op: 'count', collection, has?, min }              mindestens min Datensätze, wahlweise nur mit gesetztem Feld has
//
// withChapter: Nach einer angenommenen Gruppe bildet es die Sicht danach (Datensätze der Gruppe ersetzen die bestehenden,
// ihre Blöcke überlagern ctx.world.getBlock, Figuren aus ctx.state.actors), prüft den aktuellen Schritt, rückt bei Erfolg zu
// next vor und wiederholt das bis zu einem unerfüllten Schritt oder dem Ende. Bei einer Änderung hängt es
// { collection: 'story', id, value: { step, done } } an dieselbe Gruppe. Ablehnungen, Welten ohne story-Datensatz, ein
// Schritt mit when: null oder ein unbekannter Schritt laufen unverändert durch. flush und alle anderen Felder bleiben.
//
// Schrittfeld memory (Korrektur G18): was der Verlauf im Tagebuch später davon erzählt, höchstens MEMORY_MAX Zeichen, in der Vergangenheit.
//   null: kein eigener Moment, der Verlauf lässt den Schritt weg (den letzten zeigt er mit seinem Text). Ohne Angabe gilt der Text.
//
// View = { chapterId, chapterName, id, index (ab 1), count, title, text, role: 'light' | 'fetch' | null, final }
//
// Fassung 2, Ergänzungen der Phase 6 (technik.md 15.1, 15.2):
//   Bedingung { op: 'bothAtMark', radius }   beide Figuren stehen an der Marke: Fußpunkt waagrecht höchstens radius (0 < r ≤ 8)
//                                            von der Mitte der Markenzelle, Fußhöhe in [y, y + 0,75). Braucht mark.
//   Bedingung { op: 'did', kind, personId? } (Korrekturen G4)   erfüllt von der Aktion kind, die gerade angenommen wurde, mit personId nur
//                                            bei dieser Person. Sie zählt für höchstens einen Schritt eines Kapitels und verträgt kein agree.
//                                            mark ist hier nur Wegweiser: Fehlt der Anker in der Welt, rückt der Schritt trotzdem vor.
//   Bedingung { op: 'evening' } (Korrekturen G6)   Spieluhr ab 18 Uhr, bis der Tag um zwei endet.
//   Bedingung { op: 'newDay' } (Korrekturen G5)   erfüllt, sobald ein späterer Spieltag läuft als der, an dem der Schritt begann. Diesen Tag
//                                            schreibt nextRecord als day in den Kapitelstand, beim Weiterrücken fällt er weg. Verträgt kein agree,
//                                            mark ist wie bei did nur Wegweiser.
//   Reihenfolge (G6)                         Ein Schritt, der schon in done steht, wird beim Weiterrücken übersprungen. So kommen Welten, die
//                                            ihn in einer älteren Reihenfolge erledigt haben, nicht zurück.
//   Kapitelwechsel (G4)                      Erreicht ein Kapitel seinen letzten Schritt, beginnt das Kapitel, das es voraussetzt, bei seinem
//                                            ersten Schritt, solange dort nichts geschehen ist. So bekommen auch Welten, die es noch mit
//                                            einem älteren Anfang vermerkt haben, den neuen Auftakt. Laufende Kapitel bleiben, wo sie sind.
//   Folge { op: 'spend', itemId, count }     nimmt count Stück aus den Beständen beider Figuren (nach Figuren-ID sortiert,
//                                            zuerst die erste), zu wenig zusammen: no_material
//   Folge { op: 'give', itemId, count }      schenkt count Stück der nach Figuren-ID ersten Figur (Korrekturen H2)
//   Folge { op: 'swap', blockId, to, offsets }   ersetzt an Marke + Versatz blockId durch to (Luft erlaubt), andere Blöcke
//                                            bleiben. Ein fester Ersatz in einer Figur: blocked_by_actor
//   Folge { op: 'travel', mark }             versetzt beide Figuren über move (sim/actions.js) auf freie Standzellen am Anker
//                                            (travelCells), ohne Platz: no_room
//   Kapitelfeld travel = { after, basket: { min, max }, ends: { [endId]: { placeId, anchorId, name } } } mit genau zwei
//     Enden. basket sind die Zellen des Korbs relativ zum Anker eines Endes. after nennt den Schritt, nach dessen Abschluss
//     die wiederholbare Fahrt offen ist.
//   story.travel { chapterId, to }   Ziel to ist ein Ende. Prüfreihenfolge: invalid (Nutzdaten, Kapitel ohne travel, unbekanntes
//     Ende) · locked (Kapitel nicht spielbar, after nicht abgeschlossen, nicht genau zwei Figuren) · not_ready (Anker fehlt) ·
//     out_of_reach (Auge bis Mitte des Abfahrtsankers > reach) · partner_away (die andere ist weder in der Nähe noch am Ziel) ·
//     no_room. Danach (Korrektur W7):
//     Die andere steht höchstens TRAVEL_NEAR entfernt: Der erste Druck fragt nur, travelAsk.main = { by, to, tick }. Drückt die andere
//     binnen TRAVEL_ASK, fahren beide in einer Revision (move) und die Frage entfällt. Fragt dieselbe Figur frühestens nach
//     TRAVEL_AGAIN noch einmal, beginnt die Frist neu.
//     Die andere ist schon am anderen Ende (travelEnd): Nur die handelnde Figur fährt, sofort.
//   story.agree meldet out_of_reach und no_sight nur für die handelnde Figur. Fehlt es an der anderen, lautet
//     der Grund partner_away (Korrekturen B1).
//   Rätsel zu zweit (Korrekturen G2): agree 'dials' | 'hold' | 'guide' | 'together' mit dem Schrittfeld puzzle, siehe sim/puzzles.js.
//     Bis auf guide bedient jede ihre Station: story.agree { chapterId, stepId, purpose: agree, station: 'mark' | 'partnerMark' }.
//   Schrittfeld use = { verb, what, partner? } (Korrekturen G1): was „Benutzen“ am Leuchtpunkt heißt, je 1 bis 24 Zeichen. partner
//     { verb, what } gilt für die zweite Station, wenn sie anders heißt. Ohne use: „Bereit melden · Story-Stein“.
//   storyTargetAt({ eye, dir, limit = 5, view, actorId }) → Use | null   „Benutzen“ am Leuchtpunkt des Schritts: Strahl gegen einen Kasten
//     um die Markenzelle (1 Block nach jeder Seite, 2 hoch). limit setzt die Partie auf höchstens einen Block hinter der ersten Wand.
//     { kind: 'story.agree', payload, verb, what, pos } · friedlicher Wächter { panel: 'chapter', verb: 'Entscheiden', what, pos } ·
//     selbst schon zugestimmt { none: true, verb: '', what, pos } · kämpferischer Wächter, Handlung nach dem Rätsel, Schritt ohne Zustimmung: null
//   handsTo(step, personId, goal, { records, actors }) → Boolean   Der Schritt gibt dieser Person etwas (Marke an ihrem Arbeitsplatz), es ist
//     dabei, und goal (storyTargetAt) liegt im Blick: Dann geht das Geben dem Ansprechen vor (Korrekturen G4).
//   bridgeBlockers(step, mark, actors, { BODY, solid }) → [actorId…]   Figuren, die in einer noch offenen Zelle der Folge bridge stehen: Dort passt
//     kein Brett hinein (Korrekturen G24). solid(pos) sagt, ob die Zelle schon gefüllt ist.
//   storyReady(view, actorId, { actors, eye, reach }?) → 'none' | 'me' | 'other' | null   wer beim laufenden Schritt schon zugestimmt hat. Mit actors
//     zählt nur, wer noch am Leuchtpunkt steht (Auge höchstens reach von seiner Mitte): Wer weggeht, ist nicht mehr bereit, die Zustimmung bleibt
//     gespeichert und gilt beim Zurückkommen wieder (Korrekturen G2)
//   travelCells(getBlock, blocks, cell, n) → [[x,y,z]…] oder null   n freie Standzellen am Anker: fester Boden, Zelle und
//     Kopf Luft. Reihenfolge fest: Ring 0 bis 3 um den Anker, je Ring die Höhen 0, +1, −1, darin z, dann x aufsteigend.
//     Die erste Zelle gehört der Figur mit der kleineren ID.
//   travelUse(chapters, cell, { records, anchor, actorId, actors, tick, partner }) → Use oder null      „Benutzen“ am Korb für play.js (Form
//     wie hof.js useOf). Ohne actors fehlen „zu {partner}“ und note:
//     { kind: 'story.travel', payload: { chapterId, to }, verb: 'Fahren', what, note? }        Fahrt offen. note: wer noch gefragt ist
//     { kind: 'story.agree', payload: { chapterId, stepId, purpose }, verb: 'Aufsteigen', what }   Schritt mit travel-Folge,
//                                                                                     Zelle am Korb seiner Abfahrt
//     { none: true, verb: '', what }                                                   Korb ohne mögliche Fahrt
//     null                                                                             Zelle gehört zu keinem Korb
//   travelEnd(chapters, pos, { records, anchor }) → Ende oder null   an welchem Ende der Fahrt eine Figur ist: näher daran als am anderen, im Raum
//     und in der Höhe (wer im Tal unter den Inseln steht, ist im Tal). null, solange die Fahrt nicht offen ist
//   travelJoin(chapters, { records, tick, actorId, pos, anchor, eye, reach }) → { chapterId, to } oder null   Nutzdaten, mit denen die Figur der
//     offenen Frage der anderen zustimmt. null ohne Frage oder zu weit vom Korb
//   storyMarks(chapters, records, anchor) → [{ pos, radius }…]   ruhige Kreise für sim/creatures.js (Korrektur W10)
//   travelJumps(delta, poses, limit = 2) → [actorId…]   Figuren, deren Datensatz actors im Delta weiter als limit von
//     der gezeigten Haltung liegt (sortiert). play.js setzt sie ohne Übergang neu auf.

import { threadActive, litCells, lightsCell } from '../content/thread.js';
import { knownItem } from '../content/items.js';
import { dayLengthOf, timeOf } from './clock.js';
import { AIR, actorInCell, blockDef, checkTarget, hasFields, isCell } from './building.js';
import { bodyOverlapsCell, eyeOf } from './movement.js';
import { countOf, give, inventoryOf, inventoryRecord, take, toBar } from './inventory.js';
import { checkPuzzle, guideStep, isPuzzle, playPuzzle, puzzleView } from './puzzles.js';
import { answered, checkEncounter, encounterText, encounterView, strikeRule, switched } from './encounters.js';
import { storyThanks } from './village.js';

export const STORY_OPS = Object.freeze(['threadOn', 'hasItem', 'count']);
const STORY_OPS_V2 = [...STORY_OPS, 'questDone', 'threadAtMark', 'bothAtMark', 'did', 'evening', 'newDay'];
/** Ab dieser Minute der Spieluhr gilt evening: 18 Uhr. */
const EVENING = 18 * 60;
/** Freischaltungen, die eine Weltvorlage nennen darf (technik.md 10.2). Nur anhängen. */
export const ABILITIES = Object.freeze(['thread', 'farm', 'formstab', 'wasserform', 'steinruf', 'lichtsaat', 'freiform']);
/** Größter Abstand der anderen Figur vom Fußpunkt der handelnden bei story.travel. */
export const TRAVEL_NEAR = 6;
export const TRAVEL_ASK = 600;           // so lange (30 s) gilt die Frage nach der gemeinsamen Fahrt
export const TRAVEL_AGAIN = 100;         // so lange (5 s) ändert ein weiterer Druck derselben Figur nichts
/** Offene Frage nach der Fahrt oder null. */
export const travelAskOf = (records, tick) => {
  const ask = records?.travelAsk?.main;
  return ask && tick >= ask.tick && tick - ask.tick <= TRAVEL_ASK ? ask : null;
};
/** Radius des ruhigen Kreises um ein Ziel der Geschichte und während eines Wächterkampfs (Korrektur W10). */
export const CALM_RADIUS = 6;
export const CALM_FIGHT = 10;
/** Größte Länge eines Schritttexts in Zeichen. */
export const TEXT_MAX = 120;
/** Größte Länge einer Erinnerung für den Verlauf. */
export const MEMORY_MAX = 200;
/** Größte Länge von Kapitelname und Schritttitel. */
const TITLE_MAX = 40;
const USE_MAX = 24;
const USE_DEFAULT = Object.freeze({ verb: 'Bereit melden', what: 'Story-Stein' });
const LATER = ['agree', 'then'];
const STEP_FIELDS = ['id', 'title', 'text', 'when', 'next', 'mark', 'memory'];
const AGREEMENTS = ['start', 'step', 'encounter', 'dials', 'hold', 'guide', 'together'];

/** Feste Ablehnungsgründe von validateChapter. */
export const CHAPTER_REASONS = Object.freeze([
  'not_object', 'bad_id', 'unsupported_format', 'bad_name', 'unknown_field', 'unsupported',
  'bad_world', 'bad_place', 'duplicate_place', 'bad_items', 'unknown_item', 'bad_abilities', 'unknown_ability',
  'bad_steps', 'duplicate_step', 'bad_title', 'bad_text', 'text_too_long',
  'bad_cond', 'unknown_op', 'unknown_block', 'unknown_step', 'bad_next', 'bad_mark', 'unknown_place', 'unknown_anchor',
  'bad_agreement', 'bad_effect', 'bad_encounter', 'bad_requirement', 'bad_use', 'bad_puzzle',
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
function checkCond(when, field, blocks, extended) {
  if (!isObj(when)) fail(field, 'bad_cond', 'Bedingung muss ein Objekt oder null sein');
  const ops = extended ? STORY_OPS_V2 : STORY_OPS;
  if (!ops.includes(when.op)) fail(`${field}.op`, 'unknown_op', `unbekannte Operation ${JSON.stringify(when.op ?? null)} (bekannt: ${ops.join(', ')})`);
  if (when.op === 'threadOn') {
    onlyFields(when, ['op', 'blockId'], field);
    const n = typeof when.blockId === 'string' && Object.hasOwn(blocks.index, when.blockId) ? blocks.index[when.blockId] : -1;
    if (!(n > 0)) fail(`${field}.blockId`, 'unknown_block', `unbekannter Block ${JSON.stringify(when.blockId ?? null)}`);
  } else if (when.op === 'hasItem') {
    onlyFields(when, ['op', 'itemId', 'min', 'who'], field);
    if (!knownItem(blocks, when.itemId)) fail(`${field}.itemId`, 'unknown_item', `unbekannter Gegenstand ${JSON.stringify(when.itemId ?? null)}`);
    if (when.min !== undefined && !(isInt(when.min) && when.min >= 1)) fail(`${field}.min`, 'bad_cond', 'min muss eine ganze Zahl ab 1 sein');
    if (!['any', 'both', 'team'].includes(when.who)) fail(`${field}.who`, 'bad_cond', "who muss 'any', 'both' oder 'team' sein");
  } else if (when.op === 'threadAtMark' || when.op === 'evening' || when.op === 'newDay') {
    onlyFields(when, ['op'], field);
  } else if (when.op === 'bothAtMark') {
    onlyFields(when, ['op', 'radius'], field);
    if (!(Number.isFinite(when.radius) && when.radius > 0 && when.radius <= 8)) fail(`${field}.radius`, 'bad_cond', 'radius muss eine Zahl über 0 bis 8 sein');
  } else if (when.op === 'questDone') {
    onlyFields(when, ['op', 'personId'], field);
    if (!isId(when.personId)) fail(`${field}.personId`, 'bad_cond', 'ungültige Personen-ID');
  } else if (when.op === 'did') {
    onlyFields(when, ['op', 'kind', 'personId'], field);
    if (typeof when.kind !== 'string' || !/^[a-z]+(\.[a-z]+)+$/.test(when.kind)) fail(`${field}.kind`, 'bad_cond', 'kind muss eine Aktionsart sein, etwa village.talk');
    if (when.personId !== undefined && !isId(when.personId)) fail(`${field}.personId`, 'bad_cond', 'ungültige Personen-ID');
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

/** Anker { placeId, anchorId } gegen die bekannten Orte prüfen. */
function checkMark(m, field, anchors) {
  if (!isObj(m)) fail(field, 'bad_mark', 'mark muss { placeId, anchorId } sein');
  onlyFields(m, ['placeId', 'anchorId'], field);
  if (!anchors.has(m.placeId)) fail(`${field}.placeId`, 'unknown_place', `Ort ${JSON.stringify(m.placeId ?? null)} steht nicht in der Weltvorlage`);
  if (!anchors.get(m.placeId).has(m.anchorId)) fail(`${field}.anchorId`, 'unknown_anchor', `Ort „${m.placeId}“ hat keinen Anker ${JSON.stringify(m.anchorId ?? null)}`);
}

const uniqueOffsets = (offsets) => Array.isArray(offsets) && offsets.length > 0 && offsets.every(isCell)
  && new Set(offsets.map((pos) => pos.join(','))).size === offsets.length;

/** Kapitelfeld travel (technik.md 15.1): genau zwei Enden mit Anker und Name, Korbquader, Schritt der ersten Fahrt. */
function checkTravel(travel, steps, anchors) {
  if (!isObj(travel)) fail('travel', 'bad_effect', 'travel muss { after, basket, ends } sein');
  onlyFields(travel, ['after', 'basket', 'ends'], 'travel');
  if (!steps.some((step) => step.id === travel.after)) fail('travel.after', 'unknown_step', `Schritt ${JSON.stringify(travel.after ?? null)} gibt es nicht`);
  const box = travel.basket;
  if (!isObj(box) || !isCell(box.min) || !isCell(box.max) || box.min.some((v, i) => v > box.max[i])) {
    fail('travel.basket', 'bad_effect', 'basket muss { min, max } aus ganzzahligen Versätzen sein');
  }
  onlyFields(box, ['min', 'max'], 'travel.basket');
  if (!isObj(travel.ends) || Object.keys(travel.ends).length !== 2) fail('travel.ends', 'bad_effect', 'travel braucht genau zwei Enden');
  for (const [id, end] of Object.entries(travel.ends)) {
    const field = `travel.ends.${id}`;
    if (!isId(id)) fail(field, 'bad_id', 'ungültige Kennung eines Endes');
    if (!isObj(end)) fail(field, 'bad_mark', 'Ende muss { placeId, anchorId, name } sein');
    onlyFields(end, ['placeId', 'anchorId', 'name'], field);
    if (!isName(end.name)) fail(`${field}.name`, 'bad_name', `Name muss 1 bis ${TITLE_MAX} Zeichen haben`);
    checkMark({ placeId: end.placeId, anchorId: end.anchorId }, field, anchors);
  }
}

/** Prüft die zusätzlichen Schrittoperationen von Fassung 2. */
function checkAgreement(step, field, blocks, anchors) {
  if (step.agree !== undefined && (!AGREEMENTS.includes(step.agree) || !step.mark || step.next === null)) {
    fail(`${field}.agree`, 'bad_agreement', 'eine Zustimmung braucht Art, Weiterführung und Zielanker');
  }
  if (step.agree && ['did', 'newDay'].includes(step.when?.op)) fail(`${field}.agree`, 'bad_agreement', `${step.when.op} rückt von selbst vor und verträgt keine Zustimmung`);
  if (step.use !== undefined) {
    const label = (value, at, more = []) => {
      if (!isObj(value)) fail(at, 'bad_use', 'use muss { verb, what } sein');
      onlyFields(value, ['verb', 'what', ...more], at);
      for (const key of ['verb', 'what']) {
        if (typeof value[key] !== 'string' || !value[key].trim() || value[key].length > USE_MAX) fail(`${at}.${key}`, 'bad_use', `1 bis ${USE_MAX} Zeichen`);
      }
    };
    label(step.use, `${field}.use`, step.partnerMark ? ['partner'] : []);
    if (step.use.partner !== undefined) label(step.use.partner, `${field}.use.partner`);
  }
  const puzzle = isPuzzle(step.agree);
  if (puzzle !== (step.partnerMark !== undefined)) {
    fail(`${field}.partnerMark`, 'bad_mark', 'Zwei Stationen brauchen einen zweiten Zielanker');
  }
  if (puzzle && step.mark.placeId === step.partnerMark?.placeId && step.mark.anchorId === step.partnerMark?.anchorId) {
    fail(`${field}.partnerMark`, 'bad_mark', 'beide Stationen müssen verschieden sein');
  }
  const wrong = puzzle ? checkPuzzle(step) : step.puzzle !== undefined ? 'puzzle gehört zu einem Rätsel' : '';
  if (wrong) fail(`${field}.puzzle`, 'bad_puzzle', wrong);
  if (step.agree === 'encounter') {
    if (!checkEncounter(step.encounter)) fail(`${field}.encounter`, 'bad_encounter', 'ungültige Wächterdaten');
  } else if (step.encounter !== undefined) {
    fail(`${field}.encounter`, 'bad_encounter', 'Wächterdaten brauchen agree: encounter');
  }
  if (step.then === undefined) return;
  if (!Array.isArray(step.then) || !step.then.length || !step.agree) {
    fail(`${field}.then`, 'bad_effect', 'Folgen brauchen eine Zustimmung und eine nichtleere Liste');
  }
  const effects = new Set();
  step.then.forEach((effect, i) => {
    const at = `${field}.then[${i}]`;
    if (!isObj(effect)) fail(at, 'bad_effect', 'Folge muss ein Objekt sein');
    if (effect.op === 'grant') {
      onlyFields(effect, ['op', 'abilityId'], at);
      if (!ABILITIES.includes(effect.abilityId)) fail(`${at}.abilityId`, 'unknown_ability', 'unbekannte Gabe');
    } else if (effect.op === 'spend' || effect.op === 'give') {
      onlyFields(effect, ['op', 'itemId', 'count'], at);
      if (!knownItem(blocks, effect.itemId)) fail(`${at}.itemId`, 'unknown_item', `unbekannter Gegenstand ${JSON.stringify(effect.itemId ?? null)}`);
      if (!(isInt(effect.count) && effect.count >= 1)) fail(`${at}.count`, 'bad_effect', 'count muss eine ganze Zahl ab 1 sein');
    } else if (effect.op === 'swap') {
      onlyFields(effect, ['op', 'blockId', 'to', 'offsets'], at);
      for (const key of ['blockId', 'to']) {
        if (typeof effect[key] !== 'string' || !Object.hasOwn(blocks.index, effect[key])) fail(`${at}.${key}`, 'unknown_block', `unbekannter Block ${JSON.stringify(effect[key] ?? null)}`);
      }
      if (effect.blockId === effect.to) fail(`${at}.to`, 'bad_effect', 'swap muss den Block ändern');
      if (!uniqueOffsets(effect.offsets)) fail(`${at}.offsets`, 'bad_effect', 'Zellen brauchen eindeutige ganzzahlige Versätze');
    } else if (effect.op === 'travel') {
      onlyFields(effect, ['op', 'mark'], at);
      checkMark(effect.mark, `${at}.mark`, anchors);
    } else if (effect.op === 'bridge' || effect.op === 'openPassage') {
      onlyFields(effect, ['op', 'blockId', 'offsets', ...(effect.op === 'bridge' ? ['costPerActor'] : [])], at);
      if (!blocks.list?.[blocks.index[effect.blockId]]?.solid) {
        fail(`${at}.blockId`, 'unknown_block', 'Material muss ein bekannter fester Block sein');
      }
      if (effect.op === 'bridge' && !(isInt(effect.costPerActor) && effect.costPerActor > 0)) {
        fail(`${at}.costPerActor`, 'bad_effect', 'Kosten pro Figur müssen eine positive ganze Zahl sein');
      }
      const offsets = effect.offsets;
      if (!Array.isArray(offsets) || !offsets.length || !offsets.every(isCell)
        || new Set(offsets.map((pos) => pos.join(','))).size !== offsets.length) {
        fail(`${at}.offsets`, 'bad_effect', 'Zellen brauchen eindeutige ganzzahlige Versätze');
      }
    } else {
      fail(`${at}.op`, 'unknown_op', 'unbekannte Folge');
    }
    const key = effect.op === 'grant' ? `grant.${effect.abilityId}` : effect.itemId ? `${effect.op}.${effect.itemId}` : effect.op;
    if (effects.has(key)) fail(at, 'bad_effect', 'Folge steht doppelt');
    effects.add(key);
  });
}

/**
 * Prüft ein Kapitel gegen die Blocktabelle: IDs, Folgen, Operationen und Verweise (Blöcke, Gegenstände, Orte, Anker).
 * Die Folge ist in 1K linear: Schritt i führt zu Schritt i + 1, der letzte hat when: null und next: null.
 * → dasselbe Kapitel. Wirft ChapterError { field, reason }.
 */
export function validateChapter(chapter, { blocks, validatePlace = null, places = [] } = {}) {
  if (!blocks || !isObj(blocks.index)) throw new TypeError('validateChapter: blocks.index fehlt');
  if (validatePlace !== null && typeof validatePlace !== 'function') throw new TypeError('validateChapter: validatePlace muss eine Funktion sein');
  if (!isObj(chapter)) fail('chapter', 'not_object', 'kein Objekt');
  const extended = chapter.format === 2;
  onlyFields(chapter, ['id', 'format', 'name', 'world', 'steps', ...(extended ? ['requires', 'travel'] : [])], '');
  if (!isId(chapter.id)) fail('id', 'bad_id', 'Kapitel-ID fehlt oder ist ungültig (klein, Ziffern, . _ -)');
  if (chapter.format !== 1 && !extended) fail('format', 'unsupported_format', `Fassung ${JSON.stringify(chapter.format ?? null)} wird nicht unterstützt (lesbar: 1, 2)`);
  if (chapter.requires !== undefined && (!isId(chapter.requires) || chapter.requires === chapter.id)) {
    fail('requires', 'bad_requirement', 'ungültiges vorausgesetztes Kapitel');
  }
  if (!isName(chapter.name)) fail('name', 'bad_name', `Name muss 1 bis ${TITLE_MAX} Zeichen haben`);
  const anchors = checkWorld(chapter.world, { blocks, validatePlace });
  if (extended) for (const { place } of places) {
    if (!anchors.has(place.id)) anchors.set(place.id, new Set(place.anchors.map((a) => a.id)));
  }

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
    if (!extended) for (const key of LATER) if (key in step) fail(`${field}.${key}`, 'unsupported', `${key} braucht Kapitelfassung 2`);
    onlyFields(step, extended ? [...STEP_FIELDS, ...LATER, 'encounter', 'partnerMark', 'use', 'puzzle'] : STEP_FIELDS, field);
    if (!isName(step.title)) fail(`${field}.title`, 'bad_title', `Titel muss 1 bis ${TITLE_MAX} Zeichen haben`);
    if (!('when' in step)) fail(`${field}.when`, 'bad_cond', 'when fehlt (Bedingung oder null)');
    if (step.when !== null) checkCond(step.when, `${field}.when`, blocks, extended);
    checkText(step.text, `${field}.text`, step.when !== null);
    if (step.memory !== undefined && step.memory !== null) {
      if (typeof step.memory !== 'string' || !step.memory.trim()) fail(`${field}.memory`, 'bad_text', 'memory muss ein Text oder null sein');
      if (step.memory.length > MEMORY_MAX) fail(`${field}.memory`, 'text_too_long', `${step.memory.length} Zeichen, erlaubt sind ${MEMORY_MAX}`);
    }

    if (!('next' in step)) fail(`${field}.next`, 'bad_next', 'next fehlt (Schritt-ID oder null)');
    const last = i === steps.length - 1;
    if (step.next !== null && !ids.has(step.next)) fail(`${field}.next`, 'unknown_step', `Schritt ${JSON.stringify(step.next)} gibt es nicht`);
    if (step.when === null && !step.agree && step.next !== null) fail(`${field}.next`, 'bad_next', 'ein Schritt ohne Bedingung ist das Ende und hat kein next');
    if (last && step.when !== null) fail(`${field}.when`, 'bad_next', 'der letzte Schritt ist das Ende: when null');
    if (!last && step.next !== steps[i + 1].id) fail(`${field}.next`, 'bad_next', `die Folge ist linear: next muss „${steps[i + 1].id}“ sein`);

    if ((step.when?.op === 'threadAtMark' || step.when?.op === 'bothAtMark') && !step.mark) {
      fail(`${field}.mark`, 'bad_mark', `${step.when.op} braucht einen Anker`);
    }
    if (extended) checkAgreement(step, field, blocks, anchors);
    for (const key of ['mark', 'partnerMark']) {
      if (step[key] !== undefined) checkMark(step[key], `${field}.${key}`, anchors);
    }
  });
  if (chapter.travel !== undefined) checkTravel(chapter.travel, steps, anchors);
  return chapter;
}

// ---------------------------------------------------------------------------
// Bedingungen auswerten
// ---------------------------------------------------------------------------
/** view = { records, actors, getBlock(x,y,z), time: { day, minute } } · rec: Kapitelstand, nur für newDay */
function holds(when, view, mark = null, rec = null) {
  switch (when.op) {
    case 'threadOn': {
      const threads = view.records.thread || {};
      for (const id of Object.keys(threads).sort()) {
        if (!threadActive(threads[id], view.actors[id]?.pos)) continue;
        if (litCells(threads[id].target).some((c) => (!mark || sameCell(c, mark)) && view.getBlock(...c) === when.blockId)) return true;
      }
      return false;
    }
    case 'threadAtMark':
      return Boolean(view.records.ability?.thread) && Object.entries(view.records.thread ?? {}).some(
        ([id, thread]) => lightsCell(thread, view.actors[id]?.pos, mark),
      );
    case 'hasItem': {
      const min = when.min ?? 1;
      const ids = Object.keys(view.actors);
      const stock = (id) => countOf(view.records.inventory?.[id], when.itemId);
      const has = (id) => stock(id) >= min;
      if (when.who === 'team') return ids.reduce((n, id) => n + stock(id), 0) >= min;
      return when.who === 'both' ? ids.length > 0 && ids.every(has) : ids.some(has);
    }
    case 'evening':
      return view.time.minute >= EVENING;
    case 'newDay':
      return (rec?.day ?? 0) < view.time.day;
    case 'questDone':
      return view.records.villageQuest?.[when.personId]?.stage === 'completed';
    case 'bothAtMark': {
      const ids = Object.keys(view.actors);
      return isCell(mark) && ids.length === 2 && ids.every((id) => atMark(view.actors[id]?.pos, mark, when.radius));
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
  const time = timeOf(out.clock ?? ctx.state?.clock?.tick ?? 0, dayLengthOf(records));
  return { records, actors: ctx.state?.actors || {}, getBlock, time };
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
    for (let guard = 0; guard < byId.size && step && !step.agree && step.when !== null && holds(step.when, view); guard++) {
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
    final: step.next === null,
  };
}

// ---------------------------------------------------------------------------
// Fassung 2 · Entscheidungen, Startstein und gemeinsame Folgen
// ---------------------------------------------------------------------------

const sameCell = (a, b) => isCell(a) && isCell(b) && a.every((v, i) => v === b[i]);
const isPos = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
/** Fußpunkt steht an der Markenzelle: waagrecht höchstens radius von ihrer Mitte, Fußhöhe in [y, y + 0,75). */
function atMark(pos, mark, radius) {
  return isPos(pos) && Math.hypot(pos[0] - mark[0] - 0.5, pos[2] - mark[2] - 0.5) <= radius
    && pos[1] >= mark[1] - 1e-6 && pos[1] < mark[1] + 0.75;
}
export const resolved = (anchor, mark) => mark ? anchor(mark.placeId, mark.anchorId) : null;
const markOf = (anchor, step, rec) => step.agree === 'start' && isCell(rec.stone) ? rec.stone : resolved(anchor, step.mark);
export const isPeaceful = (records) => records.storySettings?.main?.peaceful === true;
const inProgress = (chapter, step) => chapter && step && step.next !== null;
const storyRecord = (chapter, value) => ({ collection: 'story', id: chapter.id, value });
const updateStory = (chapter, value) => ({ flush: true, records: [storyRecord(chapter, value)] });
const INVALID = { reject: 'invalid' };
const LOCKED = { reject: 'locked' };
const NOT_READY = { reject: 'not_ready' };

export function canPlay(chapter, byId, records) {
  if (!chapter.requires) return true;
  const previous = byId.get(chapter.requires);
  return !!previous && records.story?.[previous.id]?.step === previous.steps.at(-1).id;
}

function readStep(chapter, records) {
  const rec = records.story?.[chapter.id];
  return { rec, step: rec && chapter.steps.find((s) => s.id === rec.step) };
}

/** Entfernungs- und Sichtprüfung mit laufender Position, auch für eine frühere Zustimmung. */
export function reachGoal(ctx, actor, pos, free) {
  const reason = checkTarget({ ...ctx, actor }, pos);
  if (reason) return reason;
  if (free && ctx.world.getBlock(...pos) !== AIR) return 'occupied';
  const eye = eyeOf(actor.pos, ctx.physics.BODY);
  const direction = pos.map((v, i) => v + 0.5 - eye[i]);
  const distance = Math.hypot(...direction);
  if (distance === 0) return null;
  const hit = ctx.physics.raycast(ctx.world, eye, direction, distance);
  return hit && !sameCell(hit.hit, pos) ? 'no_sight' : null;
}

/** Prüft die Figuren ids der Reihe nach. Kommt eine andere als actorId nicht heran, liegt es nicht an der handelnden: partner_away. */
function available(ctx, ids, pos, purpose, actorId) {
  const free = purpose === 'relocate' || purpose === 'start';
  for (const id of ids) {
    const reason = reachGoal(ctx, ctx.state.actors[id], pos, free);
    if (reason) return { reject: id !== actorId && (reason === 'out_of_reach' || reason === 'no_sight') ? 'partner_away' : reason };
  }
  if (purpose === 'relocate') {
    const [x, y, z] = pos;
    const floor = [x, y - 1, z];
    const head = [x, y + 1, z];
    if (!ctx.world.inBounds(...floor) || !ctx.world.inBounds(...head)) return { reject: 'out_of_bounds' };
    if (!blockDef(ctx, ctx.world.getBlock(...floor))?.solid) return NOT_READY;
    if (ctx.world.getBlock(...head) !== AIR) return { reject: 'occupied' };
    if (actorInCell(ctx, pos) || actorInCell(ctx, head)) return { reject: 'blocked_by_actor' };
  }
  return null;
}

/** Hat die angenommene Aktion getan, was die Bedingung did verlangt? */
const didIt = (when, action) => action?.kind === when.kind && (when.personId === undefined || action.payload?.personId === when.personId);

/** Kapitel, die nach diesem Stand beginnen: ihr unberührter Datensatz springt auf den ersten Schritt (Kopfkommentar, Kapitelwechsel). */
function openNext(chapters, before, changes, byId) {
  const out = [];
  for (const { id, value } of changes) {
    if (value.step !== byId.get(id)?.steps.at(-1).id || before.story?.[id]?.step === value.step) continue;
    for (const chapter of chapters) {
      const rec = chapter.requires === id && before.story?.[chapter.id];
      const first = chapter.steps[0].id;
      if (rec && rec.step !== first && !rec.done?.length && !rec.votes && !rec.stone && !rec.encounter) out.push(storyRecord(chapter, { step: first, done: [] }));
    }
  }
  return out;
}

/** Datensatz nach dem erledigten Schritt am Spieltag day. Was schon in done steht, wird übersprungen (Kopfkommentar, Reihenfolge). */
function nextRecord(chapter, rec, step, day) {
  const done = [...new Set([...(rec.done ?? []), step.id])];
  let next = step.next;
  while (done.includes(next)) next = chapter.steps.find((s) => s.id === next).next;
  const result = { step: next, done };
  if (isCell(rec.stone)) result.stone = rec.stone;
  if (chapter.steps.find((s) => s.id === next).when?.op === 'newDay') result.day = day;
  return result;
}

/** Baut die komplette Delta-Gruppe auf, bevor die Simulation Welt oder Fortschritt bestätigt. */
export function completeStep(ctx, chapter, step, rec, mark, anchor) {
  const out = updateStory(chapter, nextRecord(chapter, rec, step, viewAfter(ctx, {}).time.day));
  // Bestände und Blöcke dieser Gruppe: spätere Folgen sehen die früheren, je Figur steht ein Datensatz inventory.
  const stock = {};
  const charge = (id, inv) => {
    stock[id] = inv;
    const record = inventoryRecord(id, inv);
    const at = out.records.findIndex((r) => r.collection === 'inventory' && r.id === id);
    if (at >= 0) out.records[at] = record; else out.records.push(record);
  };
  const stockOf = (id) => stock[id] ?? inventoryOf(ctx.state, id);
  const blockAt = (pos) => {
    for (let i = (out.blocks ?? []).length - 1; i >= 0; i--) if (sameCell(out.blocks[i].pos, pos)) return out.blocks[i].blockId;
    return ctx.world.getBlock(...pos);
  };
  const ids = Object.keys(ctx.state.actors).sort();
  for (const effect of step.then ?? []) {
    if (effect.op === 'grant') {
      if (!ctx.state.records.ability?.[effect.abilityId]) {
        out.records.push({ collection: 'ability', id: effect.abilityId, value: { from: chapter.id } });
      }
    } else if (effect.op === 'openPassage') {
      for (const offset of effect.offsets) {
        const pos = offset.map((n, i) => n + mark[i]);
        if (!ctx.world.inBounds(...pos)) return { reject: 'out_of_bounds' };
        if (ctx.world.getBlock(...pos) === effect.blockId) (out.blocks ??= []).push({ pos, blockId: AIR });
      }
    } else if (effect.op === 'bridge') {
      const blocks = [];
      for (const offset of effect.offsets) {
        const pos = offset.map((v, i) => v + mark[i]);
        if (!isCell(pos) || !ctx.world.inBounds(...pos)) return { reject: 'out_of_bounds' };
        const before = ctx.world.getBlock(...pos);
        if (blockDef(ctx, before)?.solid) continue;
        if (before !== AIR) return { reject: 'occupied' };
        if (actorInCell(ctx, pos)) return { reject: 'blocked_by_actor' };
        blocks.push({ pos, blockId: effect.blockId });
      }
      for (const id of ids) {
        const left = take(stockOf(id), effect.blockId, effect.costPerActor);
        if (!left) return { reject: 'no_material' };
        charge(id, left);
      }
      (out.blocks ??= []).push(...blocks);
    } else if (effect.op === 'spend') {
      let missing = effect.count;
      for (const id of ids) {
        const n = Math.min(missing, countOf(stockOf(id), effect.itemId));
        if (n > 0) { charge(id, take(stockOf(id), effect.itemId, n)); missing -= n; }
      }
      if (missing > 0) return { reject: 'no_material' };
    } else if (effect.op === 'give') {
      charge(ids[0], toBar(give(stockOf(ids[0]), effect.itemId, effect.count), effect.itemId));
    } else if (effect.op === 'swap') {
      const solid = blockDef(ctx, effect.to)?.solid;
      for (const offset of effect.offsets) {
        const pos = offset.map((v, i) => v + mark[i]);
        if (!ctx.world.inBounds(...pos)) return { reject: 'out_of_bounds' };
        if (blockAt(pos) !== effect.blockId) continue;
        if (solid && actorInCell(ctx, pos)) return { reject: 'blocked_by_actor' };
        (out.blocks ??= []).push({ pos, blockId: effect.to });
      }
    } else if (effect.op === 'travel') {
      const goal = resolved(anchor, effect.mark);
      if (!isCell(goal)) return NOT_READY;
      const cells = travelCells(blockAt, ctx.blocks, goal, ids.length);
      if (!cells) return { reject: 'no_room' };
      out.move = Object.fromEntries(ids.map((id, i) => [id, footOf(cells[i])]));
    }
  }
  return out;
}

const footOf = ([x, y, z]) => [x + 0.5, y, z + 0.5];

/** Ringfolge der Standzellen um einen Anker: Ring 0 bis 3, je Ring Höhe 0, +1, −1, darin z, dann x aufsteigend. */
const RING_OFFSETS = (() => {
  const list = [];
  for (let r = 0; r <= 3; r++) for (const dy of [0, 1, -1]) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) === r) list.push([dx, dy, dz]);
  }
  return Object.freeze(list);
})();

/**
 * n freie Standzellen am Anker cell: fester Boden darunter, Zelle und Kopf Luft. getBlock(pos) liest den Block an [x,y,z].
 * → [[x,y,z]…] in fester Reihenfolge oder null, wenn weniger als n Zellen frei sind.
 */
export function travelCells(getBlock, blocks, cell, n = 2) {
  const solid = (pos) => blocks.list[blocks.index[getBlock(pos)]]?.solid === true;
  const out = [];
  for (const [dx, dy, dz] of RING_OFFSETS) {
    const pos = [cell[0] + dx, cell[1] + dy, cell[2] + dz];
    if (solid([pos[0], pos[1] - 1, pos[2]]) && getBlock(pos) === AIR && getBlock([pos[0], pos[1] + 1, pos[2]]) === AIR) out.push(pos);
    if (out.length === n) return out;
  }
  return null;
}

function parseAgreement(payload) {
  const keys = ['chapterId', 'stepId', 'purpose'];
  switch (payload?.purpose) {
    case 'relocate': return hasFields(payload, [...keys, 'target']) && isCell(payload.target);
    case 'dials':
    case 'hold':
    case 'together': return hasFields(payload, [...keys, 'station']) && ['mark', 'partnerMark'].includes(payload.station);
    case 'riddle': return hasFields(payload, [...keys, 'choice']) && isId(payload.choice);
    case 'start':
    case 'step': return hasFields(payload, keys);
    default: return false;
  }
}

/**
 * Hostregeln für Phasen-4-Kapitel. anchor(placeId, anchorId) liefert die absolute Zelle. Die Welt speichert
 * die Spielweise in storySettings.main. Bei räumlichen Aktionen braucht die Simulationsphysik raycast.
 * story.agree {chapterId, stepId, purpose, target? (relocate), choice? (riddle), station? (Rätsel aus sim/puzzles.js)}
 * story.strike {chapterId, stepId, weapon}   Schlag auf den Wächter, Gründe bei strikeRule in sim/encounters.js
 * story.peaceful {enabled}
 * story.travel {chapterId, to}   wiederholbare Ballonfahrt (Kopfkommentar, technik.md 15.1)
 */
export function withStory(rules, chapters, { anchor = () => null } = {}) {
  const list = Object.values(chapters);
  const modern = list.filter((chapter) => chapter.format === 2);
  const byId = new Map(modern.map((chapter) => [chapter.id, chapter]));
  const legacy = list.filter((chapter) => chapter.format === 1).reduce(withChapter, rules);

  function current(ctx, payload) {
    const chapter = byId.get(payload.chapterId);
    if (!chapter || !canPlay(chapter, byId, ctx.state.records)) return null;
    const { rec, step } = readStep(chapter, ctx.state.records);
    const ids = Object.keys(ctx.state.actors).sort();
    if (!inProgress(chapter, step) || step.id !== payload.stepId || ids.length !== 2) return null;
    const mark = markOf(anchor, step, rec);
    if (step.when && ((step.mark && !isCell(mark)) || !holds(step.when, viewAfter(ctx, {}), mark))) return null;
    return { chapter, step, rec, ids, mark };
  }

  function agree(ctx, { actorId, payload }) {
    if (!parseAgreement(payload)) return INVALID;
    const active = current(ctx, payload);
    if (!active) return LOCKED;
    const { chapter, step, rec, ids, mark } = active;
    const { purpose, choice, target } = payload;
    const expected = step.agree === 'encounter' ? 'riddle' : step.agree;
    if (purpose === 'relocate' ? expected !== 'start' : purpose !== expected) return LOCKED;
    if (purpose === 'riddle' && !isPeaceful(ctx.state.records)) return LOCKED;
    if (purpose === 'riddle' && !step.encounter.choices.includes(choice)) return INVALID;
    if (purpose === 'riddle' && rec.encounter?.calm) return { reject: 'not_needed' };      // die Antwort steht, jetzt handeln beide
    if (isPuzzle(purpose)) {
      const positions = { mark, partnerMark: resolved(anchor, step.partnerMark) };
      if (!isCell(mark) || !isCell(positions.partnerMark)) return NOT_READY;
      return available(ctx, [actorId], positions[payload.station], purpose, actorId)
        ?? playPuzzle(ctx, { chapter, step, rec, ids, mark, anchor }, actorId, payload.station);
    }
    const pos = target ?? mark;
    const ownFailure = available(ctx, [actorId], pos, purpose, actorId);
    if (ownFailure) return ownFailure;

    const value = target ? [...target] : choice ?? true;
    const previous = rec.votes?.[purpose] ?? {};
    const votes = { ...previous, [actorId]: value };
    const matched = ids.every((id) => target ? sameCell(votes[id], value) : votes[id] === value);
    if (!matched) return updateStory(chapter, { ...rec, votes: { ...rec.votes, [purpose]: votes } });

    // Gemeinsam falsch: Die Stimmen sind frei für den nächsten Versuch, und der Wächter antwortet (Korrektur G10)
    const answer = () => {
      const { riddle, ...rest } = rec.votes ?? {}, { votes: old, ...value } = rec;
      return updateStory(chapter, { ...value, ...(Object.keys(rest).length ? { votes: rest } : {}), encounter: answered(rec.encounter, step.encounter, choice) });
    };
    if (purpose === 'riddle' && choice !== step.encounter.answer) return answer();
    const sharedFailure = available(ctx, ids, pos, purpose, actorId);
    if (sharedFailure) return sharedFailure;
    if (purpose === 'riddle') return answer();
    if (purpose !== 'relocate') return completeStep(ctx, chapter, step, rec, mark, anchor);
    return updateStory(chapter, { step: rec.step, done: rec.done, stone: [...target] });
  }

  /** Schlag auf den Wächter (Korrektur W2). Die andere muss nicht herankommen: Sie weicht gerade aus. */
  function attack(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['chapterId', 'stepId', 'weapon'])) return INVALID;
    const active = current(ctx, payload);
    if (!active || active.step.agree !== 'encounter' || isPeaceful(ctx.state.records)) return LOCKED;
    const { chapter, step, rec, mark } = active;
    if (!isCell(mark)) return NOT_READY;
    const result = strikeRule(ctx, { actorId, weapon: payload.weapon, encounter: step.encounter, progress: rec.encounter, mark });
    if (result.reject) return result;
    const out = result.won ? completeStep(ctx, chapter, step, rec, mark, anchor) : updateStory(chapter, { ...rec, encounter: result.progress });
    return out.reject ? out : { ...out, records: [...out.records, ...result.records] };
  }

  function advance(ctx, out, action) {
    if (!modern.length || out.reject || !wellFormed(out)) return out;
    const view = viewAfter(ctx, out);
    const changes = [];
    const opened = [], doused = [];                      // Blöcke, die das Irrlicht freigibt, und Fäden, die dabei erlöschen
    for (const chapter of modern) {
      if (!canPlay(chapter, byId, view.records)) continue;
      const { rec, step } = readStep(chapter, view.records);
      let next = step;
      let value = rec;
      let used = false;                                  // eine Tat zählt für einen Schritt
      for (let count = 0; count < chapter.steps.length && inProgress(chapter, next) && !next.agree && next.when; count++) {
        const mark = markOf(anchor, next, value);
        if (next.when.op === 'did') {
          if (used || !didIt(next.when, action)) break;
          used = true;
        } else if ((next.mark && !isCell(mark) && next.when.op !== 'newDay') || !holds(next.when, view, mark, value)) break;
        value = nextRecord(chapter, value, next, view.time.day);
        next = chapter.steps.find((s) => s.id === value.step);
      }
      if (value !== rec) changes.push(storyRecord(chapter, value));
      const mark = value === rec && step?.agree === 'guide' ? markOf(anchor, step, rec) : null;
      const led = isCell(mark) ? guideStep(ctx, view, { chapter, step, rec, mark, anchor }) : null;
      if (led) { changes.push(...led.records.filter((r) => r.collection === 'story')); doused.push(...led.records.filter((r) => r.collection !== 'story')); opened.push(...(led.blocks ?? [])); }
    }
    const told = [...(out.records ?? []).filter((r) => r.collection === 'story' && r.value && !changes.some((c) => c.id === r.id)), ...changes];
    changes.push(...openNext(modern, ctx.state?.records ?? {}, told, byId));
    if (!changes.length) return out;
    const changedIds = new Set(changes.map((record) => record.id));
    const records = (out.records ?? []).filter((r) => (r.collection !== 'story' || !changedIds.has(r.id)) && !doused.some((d) => d.collection === r.collection && d.id === r.id));
    return { ...out, flush: true, records: [...records, ...doused, ...changes], ...(opened.length ? { blocks: [...(out.blocks ?? []), ...opened] } : {}) };
  }

  /** Wiederholbare Ballonfahrt (technik.md 15.1): gemeinsam, wenn beide am Korb zugestimmt haben, allein zur anderen (Korrektur W7). */
  function travel(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['chapterId', 'to'])) return INVALID;
    const chapter = byId.get(payload.chapterId);
    const ends = chapter?.travel?.ends;
    if (!ends || typeof payload.to !== 'string' || !Object.hasOwn(ends, payload.to)) return INVALID;
    const rec = ctx.state.records.story?.[chapter.id];
    const ids = Object.keys(ctx.state.actors).sort();
    if (!canPlay(chapter, byId, ctx.state.records) || !rec?.done?.includes(chapter.travel.after) || ids.length !== 2) return LOCKED;
    const from = Object.keys(ends).find((id) => id !== payload.to);
    const start = anchor(ends[from].placeId, ends[from].anchorId);
    const goal = anchor(ends[payload.to].placeId, ends[payload.to].anchorId);
    if (!isCell(start) || !isCell(goal)) return NOT_READY;
    const reason = checkTarget(ctx, start);
    if (reason) return { reject: reason };
    const otherId = ids.find((id) => id !== actorId);
    const other = ctx.state.actors[otherId].pos;
    if (!isPos(other)) return { reject: 'partner_away' };
    const { records, clock: { tick } } = ctx.state;
    const askRecord = (value) => ({ collection: 'travelAsk', id: 'main', value });
    const done = records.travelAsk?.main ? [askRecord(null)] : [];
    const cellsAt = (n) => travelCells((pos) => ctx.world.getBlock(...pos), ctx.blocks, goal, n);
    if (spaceOf(other, ctx.actor.pos) > TRAVEL_NEAR) {
      if (!atEnd(other, goal, start)) return { reject: 'partner_away' };
      const free = [6, 5, 4, 3, 2, 1].map(cellsAt).find(Boolean)?.map(footOf).find((p) => Math.hypot(p[0] - other[0], p[2] - other[2]) > 0.7);
      return free ? { flush: true, records: done, move: { [actorId]: free } } : { reject: 'no_room' };
    }
    const cells = cellsAt(ids.length);
    if (!cells) return { reject: 'no_room' };
    const ask = travelAskOf(records, tick), same = ask?.to === payload.to;
    if (same && ask.by === actorId && tick - ask.tick < TRAVEL_AGAIN) return {};
    if (!same || ask.by !== otherId) return { records: [askRecord({ by: actorId, to: payload.to, tick })] };
    return { flush: true, records: done, move: Object.fromEntries(ids.map((id, i) => [id, footOf(cells[i])])) };
  }

  function setPeaceful(ctx, { payload }) {
    if (!hasFields(payload, ['enabled']) || typeof payload.enabled !== 'boolean') return INVALID;
    if (payload.enabled === ctx.state.records.storySettings?.main?.peaceful) return {};
    // Laufende Begegnungen wechseln mit: Runden bleiben, der Schlag oder die Handlung von eben entfällt
    const running = modern.map((chapter) => [chapter, ctx.state.records.story?.[chapter.id]]).filter(([, rec]) => isObj(rec?.encounter));
    return { records: [{ collection: 'storySettings', id: 'main', value: { peaceful: payload.enabled } },
      ...running.map(([chapter, rec]) => storyRecord(chapter, { ...rec, encounter: switched(rec.encounter, payload.enabled) }))] };
  }

  return Object.freeze(Object.fromEntries(
    Object.entries({ ...legacy, 'story.agree': agree, 'story.strike': attack, 'story.peaceful': setPeaceful, 'story.travel': travel }).map(([kind, rule]) => [
      kind, typeof rule === 'function' ? (ctx, action) => storyThanks(ctx.state, advance(ctx, rule(ctx, action) ?? {}, action)) : rule,
    ]),
  ));
}

/** Aktueller Spielschritt und gemeinsame Wahlen für HUD und Tagebuch. partner: Name der anderen für den Satz zur Uneinigkeit. */
export function storyView(chapters, state = {}, actorId, { anchor = () => null, partner = '' } = {}) {
  const modern = Object.values(chapters).filter((chapter) => chapter.format === 2);
  const byId = new Map(modern.map((chapter) => [chapter.id, chapter]));
  const records = state.records ?? {};
  for (const chapter of modern) {
    const { rec, step } = readStep(chapter, records);
    if (!inProgress(chapter, step) || !canPlay(chapter, byId, records)) continue;
    const mark = markOf(anchor, step, rec), base = chapterView(chapter, state, actorId);
    const second = resolved(anchor, step.partnerMark);
    const puzzle = isPuzzle(step.agree) ? puzzleView(step, rec, { mark, partnerMark: second, records, actors: state.actors, actorId, partner }) : null;
    const said = puzzle ? puzzle.text : step.encounter ? encounterText({ encounter: step.encounter, progress: rec.encounter, votes: rec.votes?.riddle, actorId, partner, peaceful: isPeaceful(records) }) : '';
    return {
      ...base,
      text: said || base.text,
      // Das Irrlicht sieht nur eine: Die andere bekommt keinen Ort, auch nicht für Karte und Wegweiser
      mark: step.agree === 'guide' ? puzzle.mark : isCell(mark) ? [...mark] : null,
      ...(step.partnerMark && step.agree !== 'guide' ? { partnerMark: second } : {}),
      ...(puzzle ? { puzzle } : {}),
      agree: step.agree ?? null,
      use: step.use ?? USE_DEFAULT,
      votes: puzzle ? {} : structuredClone(rec.votes ?? {}),      // Stimmen an Stationen aus 1.1 gelten nicht mehr
      peaceful: isPeaceful(records),
      encounter: encounterView(step.encounter, rec.encounter),
    };
  }
  return null;
}

const purposeOf = (view) => (view.agree === 'encounter' ? 'riddle' : view.agree);
const inPeace = (view) => view?.agree && (view.agree !== 'encounter' || (view.peaceful && !view.encounter?.calm));

/** Strahl gegen den Kasten um eine Markenzelle → Entfernung des Eintritts (0: das Auge ist darin) oder Infinity. */
function markDistance(eye, dir, limit, cell) {
  let near = 0, far = limit;
  for (let i = 0; i < 3; i++) {
    const lo = cell[i] - (i === 1 ? 0 : 1), hi = cell[i] + 2;
    if (Math.abs(dir[i]) < 1e-9) { if (eye[i] < lo || eye[i] > hi) return Infinity; continue; }
    const a = (lo - eye[i]) / dir[i], b = (hi - eye[i]) / dir[i];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
  }
  return near <= far ? near : Infinity;
}

/** „Benutzen“ am Leuchtpunkt des laufenden Schritts. Siehe Kopfkommentar. Bei einem Rätsel zählt auch das Rad neben der Station. */
export function storyTargetAt({ eye, dir, limit = 5, view, actorId = null } = {}) {
  if (!inPeace(view) || view.agree === 'guide') return null;
  const { puzzle } = view;
  const distance = (key) => Math.min(...[view[key], puzzle?.wheels[key]].filter(isCell).map((cell) => markDistance(eye, dir, limit, cell)));
  const [hit] = (puzzle ? ['mark', 'partnerMark'] : ['mark']).filter((key) => isCell(view[key]))
    .map((key) => ({ key, at: distance(key) })).filter(({ at }) => at < Infinity).sort((a, b) => a.at - b.at);
  if (!hit) return null;
  const pos = [...view[hit.key]];
  if (view.agree === 'encounter') return { panel: 'chapter', verb: 'Entscheiden', what: 'Wächter', pos };
  const purpose = purposeOf(view);
  const base = view.use ?? USE_DEFAULT;
  const { verb, what } = hit.key === 'partnerMark' ? base.partner ?? base : base;
  if (puzzle ? puzzle.holding && hit.key === 'mark' : view.votes?.[purpose]?.[actorId] === true) return { none: true, verb: '', what, pos };
  const note = puzzle?.notes?.[hit.key];
  return { kind: 'story.agree', payload: { chapterId: view.chapterId, stepId: view.id, purpose, ...(puzzle ? { station: hit.key } : {}) }, verb, what, pos, ...(note ? { note } : {}) };
}

/** Übergabe an eine Person. Siehe Kopfkommentar. */
export function handsTo(step, personId, goal, { records, actors }) {
  return goal?.kind === 'story.agree' && step?.when?.op === 'hasItem' && step.mark?.anchorId === `work.${personId}` && holds(step.when, { records, actors });
}

/** Wer beim Flicken im Weg steht. Siehe Kopfkommentar. */
export function bridgeBlockers(step, mark, actors, { BODY, solid }) {
  const effects = isCell(mark) ? (step?.then ?? []).filter((e) => e.op === 'bridge') : [];
  if (!effects.length) return [];
  const open = effects.flatMap((e) => e.offsets.map((o) => o.map((v, i) => v + mark[i]))).filter((pos) => !solid(pos));
  return Object.keys(actors).filter((id) => isPos(actors[id]?.pos) && open.some((pos) => bodyOverlapsCell(actors[id].pos, pos, BODY))).sort();
}

/** Wer beim laufenden Schritt schon zugestimmt hat. Haben es beide und der Schritt steht trotzdem noch, ist das keine Wartezeit: null. */
export function storyReady(view, actorId, { actors = null, eye = 0, reach = Infinity } = {}) {
  if (!inPeace(view)) return null;
  if (view.puzzle) return view.puzzle.ready;
  const voted = Object.keys(view.votes?.[purposeOf(view)] ?? {});
  if (voted.length > 1) return null;
  const pos = actors?.[voted[0]]?.pos;
  const gone = isPos(pos) && isCell(view.mark) && Math.hypot(view.mark[0] + 0.5 - pos[0], view.mark[1] + 0.5 - pos[1] - eye, view.mark[2] + 0.5 - pos[2]) > reach;
  return !voted.length || gone ? 'none' : voted[0] === actorId ? 'me' : 'other';
}

/** Ruhige Kreise um die Orte der Geschichte: um die Marken jedes laufenden Schritts und, sobald gefahren wird, um beide Ballonkörbe.
 *  Wo ein Wächter kämpft, reicht der Kreis so weit wie das Kampffeld. → [{ pos: Fußpunkt der Markenzelle, radius }…] */
export function storyMarks(chapters, records = {}, anchor = () => null) {
  const modern = Object.values(chapters).filter((chapter) => chapter?.format === 2);
  const byId = new Map(modern.map((chapter) => [chapter.id, chapter]));
  const out = [];
  const add = (cell, radius) => { if (isCell(cell)) out.push({ pos: footOf(cell), radius }); };
  for (const chapter of modern) {
    if (!canPlay(chapter, byId, records)) continue;
    const { rec, step } = readStep(chapter, records);
    if (inProgress(chapter, step)) {
      const radius = step.agree === 'encounter' ? CALM_FIGHT : CALM_RADIUS;
      add(markOf(anchor, step, rec), radius);
      add(resolved(anchor, step.partnerMark), radius);
    }
    if (chapter.travel && rec?.done?.includes(chapter.travel.after)) for (const end of Object.values(chapter.travel.ends)) add(resolved(anchor, end), CALM_RADIUS);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Ballonfahrt für die Partie (technik.md 15.1)
// ---------------------------------------------------------------------------
const within = (cell, base, box) => cell.every((v, i) => v >= base[i] + box.min[i] && v <= base[i] + box.max[i]);
const spaceOf = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Steht pos am Ende end und nicht am anderen? Im Raum und in der Höhe näher: Unter den Inseln liegt Tal. */
const atEnd = (pos, end, far) => spaceOf(pos, footOf(end)) < spaceOf(pos, footOf(far)) && Math.abs(pos[1] - end[1]) < Math.abs(pos[1] - far[1]);

/** Das Kapitel mit offener Fahrt und den Zellen seiner Enden, sonst null. */
function openTravel(chapters, { records = {}, anchor = () => null } = {}) {
  const modern = Object.values(chapters).filter((chapter) => chapter?.format === 2);
  const byId = new Map(modern.map((chapter) => [chapter.id, chapter]));
  const chapter = modern.find((c) => c.travel && records.story?.[c.id]?.done?.includes(c.travel.after) && canPlay(c, byId, records));
  if (!chapter) return null;
  const cells = Object.fromEntries(Object.entries(chapter.travel.ends).map(([id, end]) => [id, resolved(anchor, end)]));
  return Object.values(cells).every(isCell) ? { chapter, cells } : null;
}
const farEnd = (cells, id) => cells[Object.keys(cells).find((other) => other !== id)];

/** An welchem Ende der Fahrt eine Figur ist. Siehe Kopfkommentar. */
export function travelEnd(chapters, pos, options) {
  const open = isPos(pos) ? openTravel(chapters, options) : null;
  return open ? Object.keys(open.cells).find((id) => atEnd(pos, open.cells[id], farEnd(open.cells, id))) ?? null : null;
}

/** Zustimmung zur Frage der anderen. Siehe Kopfkommentar. */
export function travelJoin(chapters, { records = {}, tick = 0, actorId, pos, anchor, eye, reach }) {
  const ask = travelAskOf(records, tick), open = ask && ask.by !== actorId ? openTravel(chapters, { records, anchor }) : null;
  if (!open || !Object.hasOwn(open.cells, ask.to)) return null;
  const start = footOf(farEnd(open.cells, ask.to));
  return spaceOf([pos[0], pos[1] + eye, pos[2]], [start[0], start[1] + 0.5, start[2]]) <= reach ? { chapterId: open.chapter.id, to: ask.to } : null;
}

/** Was „Benutzen“ an der anvisierten Zelle cell eines Korbs täte. Siehe Kopfkommentar. */
export function travelUse(chapters, cell, { records = {}, anchor = () => null, actorId = null, actors = null, tick = 0, partner = 'der anderen' } = {}) {
  if (!isCell(cell)) return null;
  const modern = Object.values(chapters).filter((chapter) => chapter?.format === 2);
  const byId = new Map(modern.map((chapter) => [chapter.id, chapter]));
  for (const chapter of modern) {
    const { travel } = chapter;
    if (!travel) continue;
    const here = Object.keys(travel.ends).find((id) => {
      const base = anchor(travel.ends[id].placeId, travel.ends[id].anchorId);
      return isCell(base) && within(cell, base, travel.basket);
    });
    if (!here) continue;
    const to = Object.keys(travel.ends).find((id) => id !== here);
    const what = travel.ends[to].name;
    const rec = records.story?.[chapter.id];
    if (!rec || !canPlay(chapter, byId, records)) return { none: true, verb: '', what: 'Ballonkorb' };
    if (rec.done?.includes(travel.after)) {
      const ride = { kind: 'story.travel', payload: { chapterId: chapter.id, to }, verb: 'Fahren', what };
      const me = actors?.[actorId]?.pos, other = actors ? Object.entries(actors).find(([id]) => id !== actorId)?.[1]?.pos : null;
      if (!isPos(me) || !isPos(other)) return ride;
      if (spaceOf(me, other) > TRAVEL_NEAR) return travelEnd(chapters, other, { records, anchor }) === to ? { ...ride, what: `zu ${partner}` } : ride;
      const ask = travelAskOf(records, tick);
      return ask?.to === to ? { ...ride, note: ask.by === actorId ? `Warte auf ${partner}.` : `${partner} wartet auf dich.` } : ride;
    }
    const step = chapter.steps.find((s) => s.id === rec.step);
    const ride = step?.then?.find((effect) => effect.op === 'travel');
    const departs = step?.mark && step.mark.placeId === travel.ends[here].placeId && step.mark.anchorId === travel.ends[here].anchorId;
    if (ride && departs) {
      return { kind: 'story.agree', payload: { chapterId: chapter.id, stepId: step.id, purpose: step.agree }, verb: 'Aufsteigen', what };
    }
    return { none: true, verb: '', what: 'Ballonkorb' };
  }
  return null;
}

/** Figuren, die ein Delta weiter als limit von ihrer gezeigten Haltung versetzt (poses = { [actorId]: { pos } }). */
export function travelJumps(delta, poses = {}, limit = 2) {
  const out = new Set();
  for (const r of delta?.records ?? []) {
    if (r?.collection !== 'actors' || !isPos(r.value?.pos)) continue;
    const seen = poses[r.id]?.pos;
    if (!isPos(seen) || Math.hypot(...r.value.pos.map((v, i) => v - seen[i])) > limit) out.add(r.id);
  }
  return [...out].sort();
}
