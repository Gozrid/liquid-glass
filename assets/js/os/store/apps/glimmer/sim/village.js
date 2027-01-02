// village.js — Glimmertal: Lindhain mit Tageswegen, Gesprächen, Aufträgen, Festen und dem Jahr nach dem Finale. Eigentümer: Dorf (D).
// Rein: läuft auf der Gastgeberin, im Gast und in Node. Vertrag: technik.md 12 und 15.4.
//
// createVillage({ world, places, records?, dayLength? }) → { personAt(id, tick, records?, part?), peopleAt(tick, records?, part?),
//                                                changed(blocks?), marketAt(), festivalWays(), rules }
//   records       wahlfrei: () → aktuelle Datensätze (state.records). Nach dem Finale wechseln einzelne Tagesziele
//                 (ROUTINES_AFTER). personAt und peopleAt lesen den Stand aus ihrem dritten bzw. zweiten Argument, sonst aus
//                 diesem Zugriff, sonst gilt der Stand vor dem Finale. Die Regeln reichen immer ctx.state.records herein.
//   dayLength     wahlfrei (7N): 10, 14 oder 20. Fehlt sie, gilt die Tageslänge der gelesenen Datensätze (dayLengthOf aus
//                 sim/clock.js, records.world.info.dayLength), sonst 14. Abfahrt, Mittag, Feierabend und Fest liegen auf
//                 festen Uhrzeiten der Spieluhr, die Bewohner gehen in jeder Tageslänge gleich schnell (TICKS_PER_CELL je
//                 Zelle). Bei 10 Minuten beginnt der Rückweg vom Markt frühestens, wenn der Hinweg geschafft ist.
// villageFestival(tick, records?, dayLength?) → Fest oder null   mit records nach dem Finale die Fassung des Folgejahrs:
//                                                       { ...Fest, name, description, after: { marker, gift, visited } }
//                                                       dayLength fehlt: Tageslänge aus records, sonst 14
// festivalToday(tick, records?, dayLength?) → Fest des Tages oder null, den ganzen Tag lang: { ...Fest, finale, from } (Festschmuck, G15)
// darkEarly(day) → boolean                                Festtag mit Beginn am Abend (Lichterabend): Das Bild dunkelt schon am Nachmittag
//                                                       (lanternMinute in render/sky.js). Regeln und Uhr fragen nie danach
// nextFestival(day, records?) → { id, name, short, season, dayOfSeason, day, inDays, from, to }   das nächste Fest ab diesem Spieltag, am Festtag
//                                                       selbst inDays 0 (G11). name wie auf der Tafel, short der Name im Satz, from
//                                                       und to volle Stunden aus FESTIVALS
// villageDates(day, records?) → { fest, fabius }          zwei Sätze für die Dorfseite im Tagebuch
// festivalAhead(tick, records?, dayLength?) → Name oder null  Fest, das heute noch kommt oder läuft und das ihr dieses Jahr noch
//                                                       nicht mitgefeiert habt (Hinweis am Bett, H17). Am Lichterabend gehört der Faden dazu
// finaleDone(records) → boolean                          story.finale.done enthält 'abspann'
// villageSideStory(state, personId) → SideView oder null  null, solange die Geschichte noch nicht an der Reihe ist (opens, G22), und für
//                                                       Unbekannte. Eine begonnene Geschichte schließt sich nie wieder
// sideWait(records, personId, day) → '' oder worauf sie noch wartet: 'nach dem Spiegelsee', 'nach dem Finale', 'morgen', 'in 3 Tagen'
//   SideView = { id, personId, title, stage: 'locked' | 'active' | 'completed', requiredReputation, reward, count,
//                index (ab 1), step: { id, kind, text, label?, request?, choices?, votes? } oder null, text }
//   votes = { [actorId]: Wahl } bei kind 'choose'. villageConversation macht daraus mine und theirs (Wahl der eigenen und der anderen Figur)
// villageConversation(state, id, actorId, { well }) → { …, text, talkOpen, giftOpen, side: SideView oder null }
//   text      der letzte Satz dieser Person an actorId, solange er von heute ist, sonst ihr Gruß (am Fest die Festbeschreibung)
//   talkOpen  ob „Reden“ noch etwas bringt: einmal je Tag, Person und Figur. Ein Anlass (Geschichte, Fest) öffnet es noch einmal.
//   giftOpen  ob ein Geschenk noch zählt: eines je Woche und Person, für beide zusammen. Ruf: Reden einmal je Woche +1, Geschenk +2 (G23).
//            Die Woche folgt aus talkDay und giftDay, ein eigenes Feld gibt es nicht
//   Alle Texte der Sicht sind mit den Namen der Figuren ausgefüllt (7N, addressText aus content/people): text, gift.text, alsoLikes.text,
//   quest.text, quest.done, side.text, side.step.text. Angesprochen wird actorId, die andere Figur ist die Partnerin.
// fabiusReturn(day) → { season, dayOfSeason } oder null   nächster Besuchstag von Fabius, null: Er ist an diesem Spieltag da
// playerNames(state, actorId) → { self, other }   Namen aus look[actorId].name und dem Aussehen der anderen Figur, sonst ''
// Datensätze und Regeln halten die Texte unverändert mit Platzhaltern (villageTalk.text). Wer sie anzeigt, füllt sie mit
// addressText(text, playerNames(state, actorId)).
// villageRules: village.talk, village.gift, village.quest.accept, village.quest.complete, village.festival und
//   village.side { personId, stepId, choice? }: führt den aktuellen Schritt der Nebengeschichte aus (talk, bring, together, choose).
//   choice gehört zu choose: Der Schritt ist getan, sobald alle Figuren dasselbe gewählt haben. Umentscheiden geht bis dahin.
//   Verlangtes nehmen Auftrag und Nebengeschichte zuerst aus der eigenen Tasche, den Rest aus der anderen (takeShared, H2).
//   Ablehnungen: invalid, nothing_there, out_of_reach (auch: die andere Figur fehlt beim gemeinsamen Gang), locked (noch nicht
//   an der Reihe oder zu wenig Ruf), not_needed (abgeschlossen oder veralteter Schritt), no_material.
//
// village.talk wählt den Satz (G8), der erste passende gilt. Zweites Gespräch am selben Tag ohne neuen Anlass: not_needed.
//   1. Die Geschichte wartet auf diese Person: Schritt auftakt oder heimkehr (G4)       2. Fest
//   3. Auftrag oder Nebengeschichte heute abgeschlossen: ihr Schlusssatz
//   4. Hat die andere Figur heute schon gefragt: derselbe Satz
//   5. Der Ballon wartet auf Stoff und Planken (H2, BALLOON) oder das Kapitel dieser Person läuft: beim ersten Gespräch und danach jeden
//      zweiten Gesprächstag ihr Satz dazu, abwechselnd, wenn beides gilt
//   6. Zuletzt abgeschlossenes Kapitel noch nicht besprochen: der Satz dazu, einmal je Person
//   7. Hedda an den zwei Tagen vor einem Fest (G11)
//   8. Vorrat: Alltag, Jahreszeit, Wetter, nach dem Finale zwei mehr. Es kommt der Satz, der am längsten nicht dran war. Weil immer
//      mindestens neun passen, liegen zwischen zwei gleichen Sätzen mindestens neun Gesprächstage.
//   villageDaily[personId] = { talkDay, giftDay, n, told: { [actorId]: [Anlass…] }, line, last: { [Kennung]: n }, during: { chapter, n } }
//     during.chapter 'ballon' steht für den Satz aus BALLOON · n Gesprächstage mit dieser Person · told und line gelten nur am Tag talkDay
//   villageHeard[personId] = { chapter, day }   zuletzt besprochenes Kapitel. Beides fehlt in älteren Welten, die Regeln beginnen dann neu.
//
// villageFestival[id] = { year, day, first?, by?, sorts?, shared?, given? }
//   first   Jahr des ersten Fests nach dem Finale. Danach gelten die Sätze aus again (G19)
//   by      { [actorId]: itemId } Beiträge (G21) · sorts { [actorId]: [itemId × 3] } nur Erntefest. Ohne by: Fassung 1.1, gilt als besucht
//   shared  Schritt des gemeinsamen Moments · given  Spieltag, an dem es das Andenken gab (am Fest selbst oder am Morgen danach)
//   village.festival { itemId? }: ein eigener Gegenstand, ohne Angabe die Leihgabe. Ablehnungen: invalid (passt nicht), no_material,
//   not_ready (kein Fest), not_needed (schon beigetragen), nothing_there, out_of_reach. Der erste Beitrag bringt bei allen Gästen 1 Ruf
// festShare(state, actorId, { well }) → Stand für Tafel und Fadenkreuz. well: false nennt den Marktplatz statt des Brunnens · festSystem · festGiftNote(day, records)
//
// Nebengeschichten (G22):
//   sideStory[personId] = { step, done: [Schritt…], votes?, choice? }, abgeschlossen { step: SIDE_END, done, choice?, reward: { itemId, count, by, day } }
//   villagePace.main = { day }              Spieltag des Abspanns. Fehlt er nach dem Finale (Welt aus 1.1), sind alle Geschichten offen
//   villagePace.news = { day, fresh, known }   paceSystem: Personen, deren Geschichte an diesem Morgen neu offen steht, und alle bisherigen
// storyThanks(state, out) → out             Ruf aus der Geschichte, in derselben Revision wie der Kapitelschritt (sim/story.js · withStory):
//   heimkehr +HOME_REPUTATION bei der Person, die dankt; abspann hebt den Ruf bei allen auf mindestens FINALE_REPUTATION und merkt sich den Tag
// paceNote(day, records) → Satz für die Morgenkarte oder ''
//
// Wünsche und Vorhaben (G25, content/people/wishes.js):
//   villageWish.main = { n, open: [{ n, id }…], done, day, last: { [id]: n } }   n zählt die ausgehängten Wünsche, done die erfüllten, day der
//     letzte Morgen, an dem ausgehängt wurde, last je Wunsch seine letzte Nummer. Fehlt der Datensatz, gibt es noch keine Wünsche.
//   villageFund.main = { coins, done: { [id]: Spieltag } }   coins gilt dem ersten Vorhaben, das in done fehlt. Der Bau steht am Morgen danach
//   village.wish { n }        bei Hedda oder der Person, die es sich wünscht. Bezahlt wird aus beiden Taschen (takeShared), der Lohn geht in die
//                             gemeinsame Kasse. Ablehnungen: invalid, not_needed (hängt nicht mehr), nothing_there, out_of_reach, no_material, full
//   village.fund { amount }   bei Hedda. Nimmt höchstens den Rest. Ablehnungen: invalid, locked (noch keine Wünsche), not_needed (Geld
//                             beisammen oder alles gebaut), nothing_there, out_of_reach, no_coins (weniger Geld als amount und Rest)
//   villageWishes(state) → { open: [{ n, id, personId, name, text, itemId, count, have, reward, until }…], done, fund } oder null
//     until = '' oder 'Gilt, solange Frühling ist.' für Wünsche, deren Ernte nur in manchen Jahreszeiten wächst
//     fund = { id, name, text, coins, price, rest, wishes, missing, built: [id…] }, ohne weiteres Vorhaben { id: null, built }
//   fundLine(fund) → 'Pavillon: 1.850 von 3.000 Münzen, noch 2 Wünsche' · wishLimit(records) → 2, mit Heddas dritter Stufe 3
//   wishSystem   einmal je neuem Tag, vor tradeSystem · wishNote(day, records) → Satz für die Morgenkarte oder ''
//
// Datensätze nach dem Finale:
//   story.folgejahr.done erhält beim ersten Besuch je Fest 'fest.<jahreszeit>', beide Figuren die gemeinsame Gabe.

import { FABIUS_DAYS, FESTIVALS, FESTIVALS_AFTER, PEOPLE, ROUTINES_AFTER, SIDE_END, addressText, giftOf, personDef, sideStoryOf } from '../content/people/index.js';
import { BALLOON, CHAPTER_ORDER, FESTIVAL_EVE, FESTIVAL_EVE_LATE, linesOf } from '../content/people/lines.js';
import { FEST_SHARE, festLight, litByThread, withoutWell } from '../content/people/festbeitrag.js';
import { FUNDS, WISHES, WISH_LIMIT, WISH_QUESTS, WISH_THANKS, seedReputation, wishCrops, wishDef, wishInSeason, wishOpen, wishReward } from '../content/people/wishes.js';
import { WELL_FROM_MARKET } from '../content/places/lindhain.js';
import { itemDef } from '../content/items.js';
import { threadActive } from '../content/thread.js';
import folgejahr from '../content/chapters/folgejahr.js';
import { solidAt } from '../world/collision.js';
import { actorInCell, checkTarget, hasFields } from './building.js';
import { calendarOf, clockFor, SEASON_DAYS, DAY_START, dayLengthOf, DEFAULT_DAY_LENGTH, restore, tickAt, timeOf } from './clock.js';
import { countOf, give, inventoryOf, inventoryRecord, take, toBar } from './inventory.js';

const PLACE_ID = 'lindhain';
const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const TICKS_PER_CELL = 10;
const keyOf = ([x, , z]) => `${x},${z}`;
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];

function festivalOn(day) {
  const { seasonIndex, dayOfSeason } = calendarOf(day);
  const event = FESTIVALS[seasonIndex];
  return event.dayOfSeason === dayOfSeason ? event : null;
}

/** Das Fest dieses Kalendertags, zu jeder Uhrzeit: { ...Fest, finale, from } oder null. from = Uhrstand, zu dem es beginnt. */
export function festivalToday(tick, records, dayLength = dayLengthOf(records)) {
  if (!Number.isSafeInteger(tick) || tick < 0) return null;
  const { day } = timeOf(tick, dayLength), event = festivalOn(day);
  return event && { ...event, finale: finaleDone(records), from: tickAt(day, event.from, 0, dayLength) };
}

const isObj = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const doneOf = (rec) => (Array.isArray(rec?.done) ? rec.done : []);

/** Das Finale gilt als beendet, sobald beide den Abspann bestätigt haben. */
export const finaleDone = (records) => doneOf(records?.story?.finale).includes('abspann');

const festVisited = (records, after) => doneOf(records?.story?.folgejahr).includes(after.marker);

/** Jahr des ersten Fests nach dem Finale. Welten ohne first: Steht der Festvermerk, war es das gespeicherte Jahr. */
function festFirst(records, event) {
  const saved = records?.villageFestival?.[event.id];
  return saved?.first ?? (festVisited(records, FESTIVALS_AFTER[event.season]) ? saved?.year : undefined);
}
const festAgain = (records, event, day) => calendarOf(day).year > (festFirst(records, event) ?? Infinity);

export function villageFestival(tick, records, dayLength = dayLengthOf(records)) {
  if (!Number.isSafeInteger(tick) || tick < 0) return null;
  const { day, minute } = timeOf(tick, dayLength);
  const today = festivalOn(day);
  if (!today || minute < today.from * 60 || minute >= today.to * 60) return null;
  const { from, to, ...event } = today;
  if (!finaleDone(records)) return event;
  const after = FESTIVALS_AFTER[event.season];
  const again = festAgain(records, event, day) ? after.again : null;
  return {
    ...event, name: after.name, description: again?.description ?? after.description,
    after: { marker: after.marker, gift: { ...after.gift }, visited: festVisited(records, after) },
  };
}

/** Was diese Person auf dem Fest sagt: nach dem Finale ihre eigene Zeile, sonst die Beschreibung. */
function festivalLine(records, event, day, id) {
  const { lines, again } = (event.after && FESTIVALS_AFTER[event.season]) ?? {};
  return (event.after && festAgain(records, event, day) && again?.lines?.[id]) || (lines?.[id] ?? event.description);
}

export function nextFestival(day, records) {
  if (!Number.isSafeInteger(day) || day < 1) return null;
  let next = day;
  while (!festivalOn(next)) next += 1;
  const { id, season, dayOfSeason, name, from, to } = festivalOn(next);
  return { id, name: finaleDone(records) ? FESTIVALS_AFTER[season].name : name, short: name, season, dayOfSeason, day: next, inDays: next - day, from, to };
}

/** Kalender der Dorfseite: { fest, fabius }, zwei fertige Sätze (G11). */
export function villageDates(day, records) {
  const { short, season, dayOfSeason, inDays, from, to } = nextFestival(day, records);
  const when = inDays === 0 ? 'heute' : inDays === 1 ? 'morgen' : `in ${inDays} Tagen`;
  return {
    fest: `Nächstes Fest: ${short} am ${dayOfSeason}. ${SEASON_TEXT[season]}, ${when}, ${from} bis ${to} Uhr auf dem Marktplatz.`,
    fabius: `Fabius kommt am ${FABIUS_DAYS.slice(0, -1).map((n) => `${n}.`).join(', ')} und ${FABIUS_DAYS.at(-1)}. Tag jeder Jahreszeit.`,
  };
}

export function festivalAhead(tick, records, dayLength = dayLengthOf(records)) {
  if (!Number.isSafeInteger(tick) || tick < 0) return null;
  const { day, minute } = timeOf(tick, dayLength);
  const today = festivalOn(day);
  const event = today && minute < today.to * 60 ? villageFestival(tickAt(day, today.from, 0, dayLength), records, dayLength) : null;
  const saved = records?.villageFestival?.[event?.id], done = saved?.year === calendarOf(day).year && (!saved.by || (event.season === 'winter' ? Number.isSafeInteger(saved.shared) : Object.keys(saved.by).length > 1));
  return event && !done ? event.name : null;
}

function walkable(world, [x, y, z]) {
  return world.inBounds(x, y - 1, z) && world.inBounds(x, y + 1, z)
    && solidAt(world, x, y - 1, z) && !solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z)
    && world.getBlock(x, y, z) !== 'block.water';
}

// Suche auf derselben Standhöhe, über vier Nachbarzellen in fester Reihenfolge.
// Die Auflage begrenzt die Suche auch dann, wenn ein Bauentwurf eine Verbindung unterbricht.
function treeFrom(cells, start) {
  const parents = new Map([[keyOf(start), null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const [x, , z] = queue[i];
    for (const [dx, dz] of DIRECTIONS) {
      const key = `${x + dx},${z + dz}`;
      if (!cells.has(key) || parents.has(key)) continue;
      parents.set(key, queue[i]);
      queue.push(cells.get(key));
    }
  }
  return parents;
}

function routeFrom(tree, cells, target) {
  if (!tree.has(keyOf(target))) return null;
  const cellsInRoute = [];
  for (let point = target; point; point = tree.get(keyOf(point))) cellsInRoute.push(point);
  return cellsInRoute.reverse().map((cell) => cells.get(keyOf(cell)));
}

const gridDistance = ([x, , z], [a, , b]) => Math.max(Math.abs(x - a), Math.abs(z - b));

function possibleVisits(cells, market, radius) {
  return [...cells.values()].filter((cell) => gridDistance(cell, market) <= radius)
    .sort((a, b) => Math.hypot(a[0] - market[0], a[2] - market[2]) - Math.hypot(b[0] - market[0], b[2] - market[2])
      || a[2] - b[2] || a[0] - b[0]);
}

function planRoutes(world, placed) {
  const anchors = new Map(world.anchors().filter((a) => a.placeId === PLACE_ID).map((a) => [a.id, a.pos]));
  const market = anchors.get('market');
  if (!market) return null;
  const [ox, , oz] = placed.origin;
  const [sx, , sz] = placed.place.size;
  const y = market[1];
  const cells = new Map();
  for (let z = oz; z < oz + sz; z++) {
    for (let x = ox; x < ox + sx; x++) {
      const cell = [x, y, z];
      if (walkable(world, cell)) cells.set(keyOf(cell), cell);
    }
  }

  const visits = possibleVisits(cells, market, 3);
  const anchorsInUse = PEOPLE.flatMap(({ id }) => [anchors.get(`work.${id}`), anchors.get(`door.${id}`)]).filter(Boolean).map(keyOf);
  const reserved = new Set(anchorsInUse);
  const festivalCandidates = possibleVisits(cells, market, 6).filter((cell) => gridDistance(cell, market) >= 2);
  const festivalStands = [];
  const festivalReserved = new Set(anchorsInUse);
  const routes = new Map();
  for (const person of PEOPLE) {
    const { id } = person;
    const valid = (cell) => cell && cell[1] === y && cells.has(keyOf(cell));
    const door = anchors.get(`door.${id}`);
    const work = anchors.get(`work.${id}`);
    const home = valid(door) ? door : valid(work) ? work : null;
    if (!home) continue;

    const fromHome = treeFrom(cells, home);
    const toWork = valid(work) ? routeFrom(fromHome, cells, work) : null;
    const station = toWork ? work : home;
    const fromWork = treeFrom(cells, station);
    const visit = visits.find((cell) => !reserved.has(keyOf(cell)) && fromWork.has(keyOf(cell))) ?? station;
    reserved.add(keyOf(visit));
    const toMarket = routeFrom(fromWork, cells, visit);
    // Die Platzmitte bleibt frei. Kleine oder verstellte Entwürfe dürfen den Abstand verkürzen.
    const available = festivalCandidates.filter((cell) => !festivalReserved.has(keyOf(cell)) && fromHome.has(keyOf(cell)));
    const festival = available.find((cell) => festivalStands.every((other) => gridDistance(other, cell) >= 2))
      ?? available[0];
    if (festival) {
      festivalStands.push(festival);
      festivalReserved.add(keyOf(festival));
    }
    const toFestival = festival ? routeFrom(fromHome, cells, festival) : null;
    routes.set(id, { home, station, visit, toWork, toMarket, toFestival });
  }

  // Nach dem Finale: freie Zelle neben dem neuen Anker, erreichbar von der Haustür. Ohne Platz bleibt der alte Weg.
  const taken = new Set([...reserved, ...[...anchors.values()].map(keyOf)]);
  for (const person of PEOPLE) {
    const routine = ROUTINES_AFTER[person.id];
    const route = routes.get(person.id);
    const near = routine && anchors.get(routine.near);
    if (!route || !near || near[1] !== y) continue;
    const fromHome = treeFrom(cells, route.home);
    const spot = [...cells.values()]
      .filter((cell) => gridDistance(cell, near) <= 2 && !taken.has(keyOf(cell)) && fromHome.has(keyOf(cell)))
      .sort((a, b) => Math.hypot(a[0] - near[0], a[2] - near[2]) - Math.hypot(b[0] - near[0], b[2] - near[2])
        || a[2] - b[2] || a[0] - b[0])[0];
    if (!spot) continue;
    taken.add(keyOf(spot));
    const fromSpot = treeFrom(cells, spot);
    const visit = fromSpot.has(keyOf(route.visit)) ? route.visit : spot;
    route.after = { station: spot, visit, toWork: routeFrom(fromHome, cells, spot), toMarket: routeFrom(fromSpot, cells, visit) };
  }
  return { market, routes };
}

/** Ab dieser Stunde beginnt ein Fest erst am Abend: Bis zum Nachmittag geht jede ihrer Arbeit nach (G21). */
const LATE_FEST = 15;

export const darkEarly = (day) => festivalOn(day)?.from >= LATE_FEST;

// Die Gäste eines Fests brechen früh genug auf, um vorher anzukommen.
function itinerary(route, index, festival, clock) {
  const perMinute = clock.ticksPerMinute;
  const tickOfMinute = (minute) => (minute - DAY_START) * perMinute;
  const { home, station, visit, toWork, toMarket, toFestival } = route;
  const late = festival?.from >= LATE_FEST;
  const fest = [];
  if (festival && toFestival) {
    const arrival = tickOfMinute(festival.from * 60);
    const departure = tickOfMinute(festival.to * 60) + index * 6;
    fest.push(
      { at: Math.max(0, arrival - (toFestival.length - 1) * TICKS_PER_CELL - index * 6), path: toFestival },
      { at: arrival - index * 6, cell: toFestival.at(-1), activity: 'festival' },
      { at: departure, path: [...toFestival].reverse() },
      { at: departure + (toFestival.length - 1) * TICKS_PER_CELL, cell: home, activity: 'door' },
    );
  }
  if (festival && !late) return [{ at: 0, cell: home, activity: 'door' }, ...fest];
  const depart = tickOfMinute(7 * 60 + index * 3);
  const lunch = tickOfMinute(12 * 60 + index * 7);
  // Kürzere Tage: der Rückweg beginnt erst, wenn der Hinweg zum Markt geschafft ist (bei 14 und 20 reicht die Mittagspause).
  const pause = 34 * perMinute;
  const back = lunch + (perMinute < DEFAULT_DAY_LENGTH ? Math.max(pause, (toMarket.length - 1) * TICKS_PER_CELL + 4 * perMinute) : pause);
  const job = toWork ?? [home];
  // Vor einem Abendfest gehen alle früher heim und brechen von dort auf
  const evening = late && fest.length ? Math.min(tickOfMinute(LATE_FEST * 60 + index * 3), fest[0].at - job.length * TICKS_PER_CELL) : tickOfMinute(18 * 60 + index * 3);
  const traveling = (at, path, cell, activity) => [
    { at, path }, { at: at + (path.length - 1) * TICKS_PER_CELL, cell, activity },
  ];
  return [
    { at: 0, cell: home, activity: 'door' },
    ...traveling(depart, job, station, toWork ? 'work' : 'door'),
    ...traveling(lunch, toMarket, visit, 'market'),
    ...traveling(back, [...toMarket].reverse(), station, toWork ? 'work' : 'door'),
    ...traveling(evening, [...job].reverse(), home, 'door'),
    ...fest,
  ];
}

function sample(schedule, offset) {
  let segment = schedule[0];
  for (const candidate of schedule) {
    if (candidate.at <= offset) segment = candidate;
  }
  if (!segment.path) return { pos: center(segment.cell), activity: segment.activity };
  const progress = (offset - segment.at) / TICKS_PER_CELL;
  const n = Math.min(segment.path.length - 1, Math.floor(progress));
  const from = center(segment.path[n]), to = center(segment.path[n + 1] ?? segment.path[n]);
  return {
    pos: from.map((value, i) => value + (to[i] - value) * Math.min(1, progress - n)),
    activity: 'walking',
    yaw: Math.atan2(from[0] - to[0], from[2] - to[2]),
  };
}

/** Ein Dienst je Welt. Nach Blockdeltas changed(blocks) aufrufen, nach Ortsersatz changed(). */
export function createVillage({ world, places, records: current = null, dayLength = null }) {
  const placed = places?.find(({ place }) => place.id === PLACE_ID);
  const schedules = new Map();
  let plan;
  function changed(blocks) {
    if (blocks && !blocks.some(({ pos: [x, y, z] }) => {
      if (!placed || !plan?.market) return false;
      const [ox, , oz] = placed.origin;
      const [sx, , sz] = placed.place.size;
      return x >= ox && x < ox + sx && z >= oz && z < oz + sz && Math.abs(y - plan.market[1]) <= 1;
    })) return;
    plan = undefined;
    schedules.clear();
  }

  const ensurePlan = () => {
    if (plan === undefined) plan = placed ? planRoutes(world, placed) : null;
    return plan;
  };

  const recordsNow = () => (typeof current === 'function' ? current() : undefined);

  /** part: Bruchteil des laufenden Schritts, nur fürs Bild. Regeln und Aufträge rechnen mit dem ganzen Schritt. */
  function personAt(id, tick, records = recordsNow(), part = 0) {
    if (!Number.isSafeInteger(tick) || tick < 0) return null;
    const person = personDef(id);
    if (!person) return null;
    const clock = clockFor(dayLength ?? dayLengthOf(records));
    const { day } = clock.timeOf(tick);
    if (id === 'fabius' && !FABIUS_DAYS.includes(calendarOf(day).dayOfSeason)) return null;
    const route = ensurePlan()?.routes.get(id);
    if (!route) return null;
    const festival = festivalOn(day);
    const after = Boolean(route.after) && finaleDone(records);
    const key = `${id}:${festival?.id ?? ''}:${after}:${clock.dayLength}`;
    if (!schedules.has(key)) schedules.set(key, itinerary(after ? { ...route, ...route.after } : route, PEOPLE.indexOf(person), festival, clock));
    const { name, role, look } = person;
    return { id, name, role, look, ...sample(schedules.get(key), Math.min(tick % clock.dayTicks + part, clock.dayTicks - 0.001)) };
  }

  const peopleAt = (tick, records = recordsNow(), part = 0) => PEOPLE.map(({ id }) => personAt(id, tick, records, part)).filter(Boolean);
  /** Zellen 'x,z', auf denen die Gäste eines Festes gehen und stehen: Dort steht kein sperriger Festschmuck. */
  const festivalWays = () => new Set([...(ensurePlan()?.routes.values() ?? [])].flatMap(({ toFestival }) => (toFestival ?? []).map(keyOf)));
  return Object.freeze({ personAt, peopleAt, changed, festivalWays, marketAt: () => ensurePlan()?.market?.slice() ?? null, rules: villageRules });
}

export function villageReputation(state, id) {
  const value = personDef(id) && state?.records?.villageReputation?.[id]?.value;
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

/** Schritt fürs Gespräch. until: ein Satz mehr, solange der genannte Kapitelschritt noch aussteht. */
const sideStep = ({ id, kind, text, label, request, choices, until }, records, saved) => ({
  id, kind, text: until && !finaleDone(records) && !doneOf(records.story?.[until.chapter]).includes(until.step) ? `${text} ${until.text}` : text,
  ...(label ? { label } : {}), ...(request ? { request: { ...request } } : {}),
  ...(choices ? { choices: choices.map((c) => ({ ...c })), votes: { ...saved?.votes } } : {}),
});
const sideDoneText = (story, records) => story.doneBy?.[records.sideStory?.[story.personId]?.choice] ?? story.done;

/** Ist eine Nebengeschichte zu Ende erzählt (Datensatz aus sideStory)? */
const sideTold = (saved) => isObj(saved) && (saved.step === SIDE_END || isObj(saved.reward));

const AFTER_CHAPTER = Object.freeze({ prolog: 'nach der Bruchlandung', altwald: 'nach dem Altwald', spiegelsee: 'nach dem Spiegelsee', kammgebirge: 'nach dem Kammgebirge', daemmermoor: 'nach dem Dämmermoor' });

export function sideWait(records, personId, day) {
  const { opens } = sideStoryOf(personId);
  if (opens.chapter) return chapterDone(records, opens.chapter) || finaleDone(records) ? '' : AFTER_CHAPTER[opens.chapter];
  if (!finaleDone(records)) return 'nach dem Finale';
  const main = records.villagePace?.main?.day;
  const left = Number.isSafeInteger(main) ? main + opens.after - day : 0;
  return left <= 0 ? '' : left === 1 ? 'morgen' : `in ${left} Tagen`;
}

/** Stand der Nebengeschichte für Regel und Gespräch, null solange sie nicht an der Reihe ist. */
export function villageSideStory(state, personId) {
  const records = state?.records;
  const story = personDef(personId) && sideStoryOf(personId);
  if (!story || !records) return null;
  const saved = isObj(records.sideStory?.[personId]) ? records.sideStory[personId] : null;
  if (!saved && sideWait(records, personId, timeOf(state.clock?.tick ?? 0, dayLengthOf(records)).day)) return null;
  const { id, title, steps, reward } = story, done = sideDoneText(story, records);
  const finished = doneOf(saved);
  const base = { id, personId, title, requiredReputation: story.reputation, reward: { ...reward }, count: steps.length };
  if (sideTold(saved)) {
    return { ...base, stage: 'completed', index: steps.length, step: null, text: done };
  }
  if (!saved && villageReputation(state, personId) < story.reputation) {
    return { ...base, stage: 'locked', index: 0, step: null, text: '' };
  }
  let index = saved ? steps.findIndex((step) => step.id === saved.step) : 0;
  if (index < 0) index = steps.findIndex((step) => !finished.includes(step.id));
  if (index < 0) return { ...base, stage: 'completed', index: steps.length, step: null, text: done };
  const step = sideStep(steps[index], records, saved);
  return { ...base, stage: 'active', index: index + 1, step, text: step.text };
}

export function fabiusReturn(day) {
  if (!Number.isSafeInteger(day) || day < 1 || FABIUS_DAYS.includes(calendarOf(day).dayOfSeason)) return null;
  let next = day + 1;
  while (!FABIUS_DAYS.includes(calendarOf(next).dayOfSeason)) next += 1;
  const { season, dayOfSeason } = calendarOf(next);
  return { season, dayOfSeason };
}

/** Namen für die Anrede: die angesprochene Figur und die andere Figur der Welt. Ohne Namen leere Zeichenfolgen. */
export function playerNames(state, actorId) {
  const looks = state?.records?.look ?? {};
  const nameOf = (id) => (typeof looks[id]?.name === 'string' ? looks[id].name : '');
  const ids = Object.keys(state?.actors ?? looks).sort();
  const other = ids.find((id) => id !== actorId) ?? null;
  return { self: nameOf(actorId), other: other ? nameOf(other) : '' };
}

// ---------------------------------------------------------------------------
// Was eine Person sagt (G8, G4, G11, G19). Reihenfolge im Kopfkommentar.
// ---------------------------------------------------------------------------
const chapterDone = (records, id) => records?.story?.[id]?.step === 'frei' || (id === 'finale' && finaleDone(records));
const lastChapter = (records) => CHAPTER_ORDER.filter((id) => chapterDone(records, id)).at(-1) ?? null;

/** Schritt des laufenden Kapitels, in dem diese Person euch losschickt, sonst null. */
function ownStep(records, story) {
  const step = story && records?.story?.[story.chapter]?.step;
  const before = story && CHAPTER_ORDER[CHAPTER_ORDER.indexOf(story.chapter) - 1];
  return step && !chapterDone(records, story.chapter) && chapterDone(records, before) ? step : null;
}

/** Was beide Figuren zusammen von einer Sache haben. */
export const sharedCount = (records, itemId) => Object.values(records?.inventory ?? {}).reduce((n, inv) => n + countOf(inv, itemId), 0);

/** count Stück aus beiden Taschen: zuerst aus der eigenen, der Rest aus der anderen. → { [Figur]: Inventar } mit der eigenen und jeder
 *  geänderten Tasche oder null, wenn es zusammen nicht reicht. */
export function takeShared(state, actorId, itemId, count) {
  const out = { [actorId]: inventoryOf(state, actorId) };
  let missing = count;
  for (const id of [actorId, ...Object.keys(state.actors).filter((id) => id !== actorId).sort()]) {
    const inventory = inventoryOf(state, id);
    const n = Math.min(missing, countOf(inventory, itemId));
    if (n > 0) { out[id] = take(inventory, itemId, n); missing -= n; }
  }
  return missing > 0 ? null : out;
}
const bagRecords = (bags) => Object.entries(bags).map(([id, inventory]) => inventoryRecord(id, inventory));

/** Satz zum kaputten Ballon (H2) oder null: ab dem Ende des Kammgebirges, bis er geflickt ist. */
function balloonLine(records, id) {
  if (!Object.hasOwn(BALLOON, id) || !chapterDone(records, 'kammgebirge') || chapterDone(records, 'finale') || doneOf(records.story.finale).includes('ballon')) return null;
  return (id === 'hedda' ? BALLOON.hedda[sharedCount(records, 'item.cloth')] : BALLOON[id]) ?? null;
}

/** Anlässe, für die „Reden“ am selben Tag noch einmal öffnet: [{ key, text }…], der wichtigste zuerst. */
function occasions(state, id, tick, day) {
  const { records } = state;
  const { chapters, story } = linesOf(id);
  const step = ownStep(records, story);
  const out = [];
  if (step === 'auftakt') out.push({ key: `${story.chapter}/auftakt`, text: story.before });
  if (step === 'heimkehr') out.push({ key: `${story.chapter}/heimkehr`, text: story.home ?? chapters[story.chapter], heard: story.home ? null : story.chapter });
  const fest = villageFestival(tick, records);
  // Wer das Kapitel nicht mit einem Gespräch beendet (Brannik bekommt Erz), bedankt sich, sobald man ihn danach anspricht
  const thanks = story?.home && lastChapter(records) === story.chapter && records.villageHeard?.[id]?.chapter !== story.chapter;
  if (thanks) out.push({ key: `${story.chapter}/danach`, text: chapters[story.chapter], heard: story.chapter });
  if (fest) out.push({ key: 'fest', text: festivalLine(records, fest, day, id), fest: true });
  return out;
}

/** Passende Sätze des Vorrats: [[Kennung, Text]…]. Was zu heute passt, steht vorn und kommt bei Gleichstand zuerst. */
function stock(person, state, day) {
  const { daily, seasons, rain, snow, after } = linesOf(person.id);
  const { season } = calendarOf(day);
  const weather = weatherOf(state.seed ?? 0, day);
  return [
    ...(wetsFields(weather) ? [['regen', rain]] : weather === 'snow' ? [['schnee', snow]] : []),
    [season, seasons[season]],
    ...(finaleDone(state.records) ? after.map((text, i) => [`nach.${i}`, text]) : []),
    ...[person.greeting, person.familiar, ...daily].map((text, i) => [`tag.${i}`, text]),
  ];
}

/** Was „Reden“ jetzt bringt: { text, daily, heard? } mit dem neuen Tagesstand der Person, oder null, wenn heute alles gesagt ist. */
function talkOf(state, person, actorId, tick, day) {
  const { records } = state;
  const { id } = person;
  const own = linesOf(id);
  const saved = records.villageDaily?.[id] ?? {};
  const first = saved.talkDay !== day;
  const told = (!first && saved.told) || {};
  const mine = told[actorId] ?? [];
  const occasion = occasions(state, id, tick, day).find(({ key }) => !mine.includes(key));
  if (!occasion && mine.length) return null;
  const n = (Number.isSafeInteger(saved.n) ? saved.n : 0) + (first ? 1 : 0);
  const { line, ...rest } = saved;
  const daily = { ...rest, ...(first || !line ? {} : { line }), talkDay: day, n, told: { ...told, [actorId]: [...mine, occasion?.key ?? 'tag'] } };
  const say = (text, more = {}, chapter = null) => ({ text, daily: { ...daily, line: text, ...more }, ...(chapter ? { heard: { chapter, day } } : {}) });

  if (occasion) return occasion.fest ? { text: occasion.text, daily } : say(occasion.text, {}, occasion.heard);
  if (records.villageQuest?.[id]?.stage === 'completed' && records.villageQuest[id].day === day) return { text: person.quest.done, daily };
  if (records.sideStory?.[id]?.reward?.day === day) return { text: sideDoneText(sideStoryOf(id), records), daily };
  if (daily.line) return { text: daily.line, daily };
  const step = ownStep(records, own.story);
  const balloon = balloonLine(records, id);
  const topics = [...(balloon ? [['ballon', balloon]] : []),
    ...(step && (!own.story.steps || own.story.steps.includes(step)) ? [[own.story.chapter, own.story.during]] : [])];
  const spoken = topics.some(([topic]) => topic === saved.during?.chapter);
  if (topics.length && (!spoken || saved.during.n <= n - 2)) {
    const [topic, text] = topics.find(([name]) => name !== saved.during?.chapter) ?? topics[0];
    return say(text, { during: { chapter: topic, n } });
  }
  const chapter = lastChapter(records);
  if (chapter && records.villageHeard?.[id]?.chapter !== chapter) return say(own.chapters[chapter], {}, chapter);
  const next = id === 'hedda' && nextFestival(day), eve = next && (next.from >= LATE_FEST ? FESTIVAL_EVE_LATE : FESTIVAL_EVE)[next.inDays];
  if (eve) return say(eve);
  const last = isObj(saved.last) ? saved.last : {};
  const [key, text] = stock(person, state, day).reduce((best, entry) => ((last[entry[0]] ?? 0) < (last[best[0]] ?? 0) ? entry : best));
  return say(text, { last: { ...last, [key]: n } });
}

const voicesOf = (votes, actorId) => ({ mine: votes[actorId] ?? null, theirs: Object.entries(votes).find(([id]) => id !== actorId)?.[1] ?? null });

export function villageConversation(state, id, actorId, { well = true } = {}) {
  const person = personDef(id);
  if (!person) return null;
  const { name, role, gift, alsoLikes, quest } = person;
  const names = playerNames(state, actorId);
  const fill = (text) => (typeof text === 'string' ? addressText(text, names) : text);
  const reputation = villageReputation(state, id);
  const stage = state?.records?.villageQuest?.[id]?.stage ?? 'available';
  const recent = state?.records?.villageTalk?.[actorId];
  const tick = state?.clock?.tick ?? 0;
  const { day } = timeOf(tick, dayLengthOf(state)), event = villageFestival(tick, state?.records);
  // Heute gesprochen, am Fest erst nach seinem Beginn: Dann gilt das Gesagte. Sonst grüßt das Fest (G15) oder die Person (G8)
  const spoke = recent?.personId === id && timeOf(recent.tick, dayLengthOf(state)).day === day && (!event || recent.tick >= festivalToday(tick, state.records).from);
  const words = spoke ? recent.text : event?.description ?? linesOf(id).hello;
  const text = event && !well ? withoutWell(words) : words;      // Ohne Brunnen nennt auch die Festbeschreibung den Marktplatz
  const side = villageSideStory(state, id);
  return {
    id, name, role, text: fill(text), talkOpen: talkOf({ ...state, records: state?.records ?? {} }, person, actorId, tick, day) !== null, giftOpen: !sameWeek(state?.records?.villageDaily?.[id]?.giftDay, day), gift: { ...gift, text: fill(gift.text) }, alsoLikes: { ...alsoLikes, text: fill(alsoLikes.text) },
    quest: { ...quest, text: fill(quest.text), done: fill(quest.done), stage }, reputation,
    side: side && { ...side, text: fill(side.text), step: side.step && { ...side.step, text: fill(side.step.text), ...(side.step.votes ? voicesOf(side.step.votes, actorId) : {}) } },
  };
}

const record = (collection, id, value) => ({ collection, id, value });
/** Dieselbe Woche: Tage 1 bis 7 oder 8 bis 14 einer Jahreszeit (G23). */
const sameWeek = (a, b) => Number.isSafeInteger(a) && Math.floor((a - 1) / 7) === Math.floor((b - 1) / 7);
const rep = (state, id, more) => record('villageReputation', id, { value: Math.min(Number.MAX_SAFE_INTEGER, villageReputation(state, id) + more) });
const message = (actorId, personId, text, tick) => record('villageTalk', actorId, { personId, text, tick });

function withPerson(fields, run, optional = []) {
  return (ctx, { actorId, payload }) => {
    if (!hasFields(payload, ['personId', ...fields], optional)) return { reject: 'invalid' };
    const person = personDef(payload.personId);
    if (!person) return { reject: 'invalid' };
    const tick = ctx.state.clock.tick;
    const target = ctx.config.village?.personAt(person.id, tick, ctx.state.records);
    if (!target) return { reject: 'nothing_there' };
    const cell = target.pos.map(Math.floor);
    const problem = checkTarget(ctx, cell);
    if (problem) return { reject: problem };
    const { day } = timeOf(tick, dayLengthOf(ctx.state));
    const records = run({ ctx, cell, state: ctx.state, actorId, payload, person, tick, day });
    return Array.isArray(records) ? { records, flush: true } : records;
  };
}

// ---------------------------------------------------------------------------
// Feste zu zweit (Korrektur G21). Beiträge: content/people/festbeitrag.js. Vertrag im Kopfkommentar unter villageFestival.
// ---------------------------------------------------------------------------
/** Die Stücke eines Beitrags aus einer Tasche: zuerst das genannte, dann möglichst verschiedene. null, wenn sie nicht reichen. */
function festPieces({ count, fits }, inventory, itemId) {
  if (countOf(inventory, itemId) < 1) return null;
  const left = Object.fromEntries(Object.keys(inventory.items ?? {}).filter(fits).sort().map((id) => [id, countOf(inventory, id)]));
  const out = [itemId];
  left[itemId] -= 1;
  while (out.length < count) {
    const ids = Object.keys(left).filter((id) => left[id] > 0), next = ids.find((id) => !out.includes(id)) ?? ids[0];
    if (!next) return null;
    out.push(next);
    left[next] -= 1;
  }
  return out;
}

/** Was der gemeinsame Moment einbringt: vor dem Finale das Andenken, danach einmal die Gabe samt Festvermerk. bags nimmt die Taschen auf. */
function festReward(state, season, bags) {
  const { records } = state, after = finaleDone(records) ? FESTIVALS_AFTER[season] : null;
  if (after && festVisited(records, after)) return [];
  const { itemId, count } = after ? after.gift : FEST_SHARE[season].keepsake;
  for (const id of Object.keys(state.actors)) bags[id] = toBar(give(bags[id] ?? inventoryOf(state, id), itemId, count), itemId);
  if (!after) return [];
  // Ein Hof ohne Kapitelstand folgejahr (ältere Fassung) erhält ihn hier mit dem ersten Festvermerk.
  const story = isObj(records.story?.folgejahr) && typeof records.story.folgejahr.step === 'string' ? records.story.folgejahr : { step: folgejahr.steps[0].id, done: [] };
  return [record('story', 'folgejahr', { ...story, done: [...doneOf(story), after.marker] })];
}

function festMoment(state, event, value, bags, tick) {
  const out = festReward(state, event.season, bags), ids = Object.keys(state.actors).sort();
  // Sommertafel: Jede isst, was die andere mitgebracht hat
  if (event.season === 'summer') for (const id of ids) {
    const dish = itemDef(value.by[ids.find((other) => other !== id)]);
    out.push(restore(state, id, dish?.energy ?? 0));
    if (dish?.buff?.ticks > 0) out.push(record('buff', id, { kind: dish.buff.kind, until: tick + dish.buff.ticks }));
  }
  return [record('villageFestival', event.id, { ...value, shared: tick, given: value.day }), ...out, ...bagRecords(Object.fromEntries(Object.keys(bags).sort().map((id) => [id, bags[id]])))];
}

/** Stand des laufenden Fests für eine Figur: { act, own, need, lend, bring, options, mine, theirs, shared, old, missing } oder null. */
export function festShare(state, actorId, { well = true } = {}) {
  const { records } = state, tick = state.clock?.tick ?? 0, event = villageFestival(tick, records);
  if (!event) return null;
  const share = FEST_SHARE[event.season], say = well ? (text) => text : withoutWell, own = say(share.own), stored = records.villageFestival?.[event.id];
  const saved = stored?.year === calendarOf(timeOf(tick, dayLengthOf(records)).day).year ? stored : null, by = saved?.by ?? {};
  const mine = by[actorId] ?? null, theirs = Object.entries(by).find(([id]) => id !== actorId)?.[1] ?? null;
  const shared = Number.isSafeInteger(saved?.shared), old = !!saved && !saved.by && !(event.after && !event.after.visited);
  const bag = inventoryOf(state, actorId), options = mine ? [] : Object.keys(bag.items ?? {}).filter((id) => share.fits(id) && festPieces(share, bag, id)).sort();
  const other = playerNames(state, actorId).other || 'Die andere';
  const missing = old || shared ? '' : mine && theirs ? say(share.wait ?? '') : mine ? `${other} fehlt noch: ${share.need}.`
    : theirs ? `${other} hat schon etwas gebracht. Es ${share.count > 1 ? 'fehlen' : 'fehlt'} noch ${own}.` : `Es fehlt noch: von jeder ${share.need}.`;
  return { act: say(share.act), own, need: share.need, lend: { ...share.lend, act: say(share.lend.act) }, bring: say('Bringt es zum Brunnen auf dem Marktplatz.'), options, mine, theirs, shared, old, missing };
}

/** festSystem (Gastgeberin), nach paceSystem: am Lichterabend der Moment, sobald der Faden die große Laterne berührt. Am Morgen nach einem
 *  Fest, zu dem nur eine kam oder dessen Moment ausblieb, das Andenken für beide. */
export const festSystem = Object.freeze({
  id: 'fest',
  run({ state, world, config }) {
    const { records } = state, tick = state.clock.tick, notes = Object.entries(records.villageFestival ?? {}).filter(([, v]) => v?.by && !v.given);
    if (!notes.length) return null;
    const { day } = timeOf(tick, dayLengthOf(records));
    for (const [id, value] of notes) {
      const event = FESTIVALS.find((f) => f.id === id);
      if (!event) continue;
      const bags = {};
      if (value.day < day) {
        const out = festReward(state, event.season, bags);
        return { records: [record('villageFestival', id, { ...value, given: day }), ...out, ...bagRecords(bags)] };
      }
      const market = config?.village?.marketAt(), actors = Object.keys(state.actors);
      if (event.season !== 'winter' || !market || !villageFestival(tick, records) || actors.length < 2 || !actors.every((a) => value.by[a])) continue;
      const light = festLight({ market, well: world.getBlock(...market.map((v, i) => v + WELL_FROM_MARKET[i])) === 'block.water' });
      const held = actors.some((a) => { const t = records.thread?.[a]; return t && threadActive(t, state.actors[a].pos) && litByThread(t.target, light); });
      if (held || !records.ability?.thread) return { records: festMoment(state, event, value, bags, tick) };
    }
    return null;
  },
});

/** Satz für die Morgenkarte, wenn das Andenken erst heute kam, sonst ''. */
export function festGiftNote(day, records) {
  const found = Object.entries(records?.villageFestival ?? {}).find(([, v]) => v?.given === day && v.day < day);
  return found ? `Vom ${FESTIVALS.find((f) => f.id === found[0])?.name ?? 'Fest'} haben euch die Leute etwas aufgehoben. Es liegt in euren Taschen.` : '';
}

export const villageRules = Object.freeze({
  'village.talk': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id } = person;
    const said = talkOf(state, person, actorId, tick, day);
    if (!said) return { reject: 'not_needed' };
    const records = [message(actorId, id, said.text, tick)];
    if (!sameWeek(state.records.villageDaily?.[id]?.talkDay, day)) records.push(rep(state, id, 1));
    records.push(record('villageDaily', id, said.daily));
    if (said.heard) records.push(record('villageHeard', id, said.heard));
    return records;
  }),
  'village.gift': withPerson(['itemId'], ({ state, actorId, person, tick, day, payload }) => {
    const { id } = person;
    const gift = giftOf(person, payload.itemId);
    if (!gift) return { reject: 'invalid' };
    const daily = state.records.villageDaily?.[id] ?? {};
    if (sameWeek(daily.giftDay, day)) return { reject: 'not_needed' };
    const inventory = take(inventoryOf(state, actorId), gift.itemId);
    if (!inventory) return { reject: 'no_material' };
    return [inventoryRecord(actorId, inventory), rep(state, id, 2),
      record('villageDaily', id, { ...daily, giftDay: day }), message(actorId, id, gift.text, tick)];
  }),
  'village.quest.accept': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id, quest } = person;
    if (state.records.villageQuest?.[id]) return { reject: 'not_needed' };
    return [record('villageQuest', id, { stage: 'accepted', day }), message(actorId, id, quest.text, tick)];
  }),
  'village.quest.complete': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id, quest } = person;
    if (state.records.villageQuest?.[id]?.stage !== 'accepted') return { reject: 'not_ready' };
    const { request, reward } = quest;
    const bags = takeShared(state, actorId, request.itemId, request.count);
    if (!bags) return { reject: 'no_material' };
    bags[actorId] = toBar(give(bags[actorId], reward.itemId, reward.count), reward.itemId);
    return [...bagRecords(bags), rep(state, id, 4),
      record('villageQuest', id, { stage: 'completed', day }), message(actorId, id, quest.done, tick)];
  }),
  'village.side': withPerson(['stepId'], ({ ctx, cell, state, actorId, payload, person, tick, day }) => {
    const { id } = person;
    if (typeof payload.stepId !== 'string' || ('choice' in payload && typeof payload.choice !== 'string')) return { reject: 'invalid' };
    const view = villageSideStory(state, id);
    if (!view || view.stage === 'locked') return { reject: 'locked' };
    if (view.stage === 'completed' || payload.stepId !== view.step.id) return { reject: 'not_needed' };
    const story = sideStoryOf(id);
    const step = story.steps[view.index - 1];
    const old = state.records.sideStory?.[id];
    let choice = old?.choice;
    if ((step.kind === 'choose') !== ('choice' in payload)) return { reject: 'invalid' };
    if (step.kind === 'choose') {
      if (!step.choices.some((c) => c.id === payload.choice)) return { reject: 'invalid' };
      const votes = { ...old?.votes, [actorId]: payload.choice }, ids = Object.keys(state.actors);
      if (ids.length < 2 || ids.some((other) => votes[other] !== payload.choice)) {
        if (old?.votes?.[actorId] === payload.choice) return { reject: 'not_needed' };
        return [record('sideStory', id, { ...old, step: step.id, done: doneOf(old), votes })];
      }
      choice = payload.choice;
    }
    const chosen = choice ? { choice } : {};
    const bags = step.kind === 'bring' ? takeShared(state, actorId, step.request.itemId, step.request.count) : { [actorId]: inventoryOf(state, actorId) };
    if (!bags) return { reject: 'no_material' };
    if (step.kind === 'together') {
      const ids = Object.keys(state.actors).sort();
      if (ids.length < 2) return { reject: 'out_of_reach' };
      for (const other of ids) {
        const problem = checkTarget({ ...ctx, actor: state.actors[other] }, cell);
        if (problem) return { reject: problem };
      }
    }
    const done = [...new Set([...doneOf(old), step.id])];
    const last = view.index === story.steps.length;
    const records = [];
    if (last) {
      const { itemId, count } = story.reward;
      bags[actorId] = toBar(give(bags[actorId], itemId, count), itemId);
      records.push(record('sideStory', id, { step: SIDE_END, done, ...chosen, reward: { itemId, count, by: actorId, day } }), rep(state, id, 3));
    } else {
      records.push(record('sideStory', id, { step: story.steps[view.index].id, done, ...chosen }));
    }
    if (step.kind === 'bring' || last) records.push(...bagRecords(bags));
    records.push(message(actorId, id, step.reply, tick));
    return records;
  }, ['choice']),
  'village.festival'(ctx, { actorId, payload }) {
    if (!hasFields(payload, [], ['itemId'])) return { reject: 'invalid' };
    const { state } = ctx, { records } = state, tick = state.clock.tick;
    const event = villageFestival(tick, records);
    if (!event) return { reject: 'not_ready' };
    const market = ctx.config.village?.marketAt();
    if (!market || !walkable(ctx.world, market)) return { reject: 'nothing_there' };
    const well = market.map((v, i) => v + WELL_FROM_MARKET[i]);
    const problem = checkTarget(ctx, market);
    if (problem && !(ctx.world.getBlock(...well) === 'block.water' && !checkTarget(ctx, well))) return { reject: problem };
    const { day } = timeOf(tick, dayLengthOf(state)), { year } = calendarOf(day);
    const old = records.villageFestival?.[event.id], saved = old?.year === year ? old : null;
    // Ein Vermerk ohne by (Fassung 1.1) gilt als besucht, außer die Gabe des Folgejahrs steht noch aus
    if (saved && !saved.by && !(event.after && !event.after.visited)) return { reject: 'not_needed' };
    if (saved?.by?.[actorId]) return { reject: 'not_needed' };
    const share = FEST_SHARE[event.season], bags = {};
    let itemId = share.lend.itemId, pieces = Array(share.count).fill(itemId);
    if (Object.hasOwn(payload, 'itemId')) {
      if (typeof payload.itemId !== 'string' || !share.fits(payload.itemId)) return { reject: 'invalid' };
      itemId = payload.itemId;
      pieces = festPieces(share, inventoryOf(state, actorId), itemId);
      if (!pieces) return { reject: 'no_material' };
      bags[actorId] = pieces.reduce((bag, id) => take(bag, id, 1), inventoryOf(state, actorId));
    }
    const first = event.after && (festFirst(records, event) ?? year);
    const value = { year, day: saved?.day ?? day, ...(event.after ? { first } : {}), by: { ...saved?.by, [actorId]: itemId },
      ...(share.count > 1 ? { sorts: { ...saved?.sorts, [actorId]: pieces } } : {}) };
    const out = saved ? [] : ctx.config.village.peopleAt(tick, records).map(({ id }) => rep(state, id, 1));
    const all = Object.keys(state.actors).length > 1 && Object.keys(state.actors).every((id) => value.by[id]);
    if (all && !(event.season === 'winter' && records.ability?.thread)) out.push(...festMoment(state, event, value, bags, tick));
    else out.push(record('villageFestival', event.id, value), ...bagRecords(bags));
    return { records: out, flush: true };
  },
  'village.wish'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['n']) || !Number.isSafeInteger(payload.n)) return { reject: 'invalid' };
    const { state } = ctx, { records } = state, main = records.villageWish?.main;
    const entry = main?.open.find(({ n }) => n === payload.n), wish = entry && wishDef(entry.id);
    if (!wish) return { reject: 'not_needed' };
    const near = [wish.personId, 'hedda'].map((id) => ({ id, problem: besideProblem(ctx, id) })), host = near.find(({ problem }) => !problem);
    if (!host) return { reject: near[1].problem };
    const bags = takeShared(state, actorId, wish.itemId, wish.count);
    if (!bags) return { reject: 'no_material' };
    const coins = purseOf(records) + wishReward(wish);
    if (!Number.isSafeInteger(coins)) return { reject: 'full' };
    const tick = state.clock.tick, { day } = timeOf(tick, dayLengthOf(state)), next = { ...main, open: main.open.filter((o) => o !== entry), done: main.done + 1 };
    const closed = closeFund(records.villageFund?.main, next.done, day);
    return { records: [...bagRecords(bags), record('purse', 'main', { coins }), record('villageWish', 'main', next), ...(closed ? [record('villageFund', 'main', closed.main)] : []),
      message(actorId, host.id, host.id === 'hedda' && closed ? closed.ready : WISH_THANKS[host.id === wish.personId ? host.id : 'hall'], tick)], flush: true };
  },
  'village.fund'(ctx, { actorId, payload }) {
    if (!hasFields(payload, ['amount']) || !Number.isSafeInteger(payload.amount) || payload.amount < 1) return { reject: 'invalid' };
    const { state } = ctx, { records } = state, view = villageWishes(state)?.fund;
    if (!view) return { reject: 'locked' };
    if (!view.id || !view.rest) return { reject: 'not_needed' };
    const problem = besideProblem(ctx, 'hedda');
    if (problem) return { reject: problem };
    const paid = Math.min(payload.amount, view.rest), coins = purseOf(records);
    if (coins < paid) return { reject: 'no_coins' };
    const tick = state.clock.tick, { day } = timeOf(tick, dayLengthOf(state)), main = { done: {}, ...records.villageFund?.main, coins: view.coins + paid };
    const closed = closeFund(main, records.villageWish.main.done, day);
    return { records: [record('purse', 'main', { coins: coins - paid }), record('villageFund', 'main', closed?.main ?? main), ...(closed ? [message(actorId, 'hedda', closed.ready, tick)] : [])], flush: true };
  },
});

// ---------------------------------------------------------------------------
// Wünsche und Vorhaben (Korrektur G25). Vertrag im Kopfkommentar.
// ---------------------------------------------------------------------------
const purseOf = (records) => (Number.isSafeInteger(records?.purse?.main?.coins) ? records.purse.main.coins : 0);
/** '' in Reichweite der Person, sonst der Grund. */
function besideProblem(ctx, id) {
  const target = ctx.config.village?.personAt(id, ctx.state.clock.tick, ctx.state.records);
  return target ? checkTarget(ctx, target.pos.map(Math.floor)) ?? '' : 'nothing_there';
}

const openFund = (main) => FUNDS.find(({ id }) => main?.done?.[id] === undefined) ?? null;
/** Sind Münzen und Wünsche des laufenden Vorhabens beisammen: { ready: Heddas Satz, main: neuer Datensatz } oder null. Das letzte kostet nichts: Fehlte nur noch der Pavillon, ist es im selben Moment beisammen. */
function closeFund(main, done, day) {
  const ready = [];
  let next = main;
  for (let fund; (fund = openFund(next)) && (next?.coins ?? 0) >= fund.price && done >= fund.wishes;) {
    ready.push(fund.ready);
    next = { coins: 0, done: { ...next?.done, [fund.id]: day } };
  }
  return ready.length ? { ready: ready.join(' '), main: next } : null;
}

export const wishLimit = (records) => friendHelps(records, 'wishes').reduce((n, u) => Math.max(n, u.limit), WISH_LIMIT);

/** Bis zu welcher Jahreszeit der Zettel hängt: die letzte am Stück, in der alles darin wächst. */
function wishUntil(wish, today) {
  if (!Number.isSafeInteger(today) || !wishCrops(wish).length) return '';
  let last = null;
  for (let day = today, n = 0; n < 4; day += SEASON_DAYS, n += 1) { if (!wishInSeason(wish, day)) return `Gilt, solange ${SEASON_TEXT[last ?? calendarOf(today).season]} ist.`; last = calendarOf(day).season; }
  return '';
}
export function villageWishes(state) {
  const records = state?.records, main = records?.villageWish?.main;
  if (!main) return null;
  const today = records.calendar?.main?.day;
  const open = main.open.flatMap(({ n, id }) => {
    const wish = wishDef(id);
    return wish ? [{ n, ...wish, name: personDef(wish.personId).name, have: sharedCount(records, wish.itemId), reward: wishReward(wish), until: wishUntil(wish, today) }] : [];
  });
  const saved = records.villageFund?.main, fund = openFund(saved), built = Object.keys(saved?.done ?? {}), coins = saved?.coins ?? 0;
  return { open, done: main.done, fund: fund ? { id: fund.id, name: fund.name, text: fund.text, coins, price: fund.price, rest: Math.max(0, fund.price - coins), wishes: fund.wishes, missing: Math.max(0, fund.wishes - main.done), built } : { id: null, built } };
}

const thousands = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
export function fundLine(fund) {
  if (!fund?.id) return '';
  const parts = [...(fund.price ? [`${thousands(fund.coins)} von ${thousands(fund.price)} Münzen`] : []), ...(fund.missing ? [`noch ${fund.missing} ${fund.missing > 1 ? 'Wünsche' : 'Wunsch'}`] : [])];
  return `${fund.name.replace(/^Der /, '')}: ${fund.missing || fund.rest ? parts.join(', ') : 'Alles ist beisammen'}`;
}

/** Seltene Saat gibt es bei Rosweth erst mit Ruf: Davor wünscht sich niemand, was daraus wächst. */
const seedsOpen = (wish, records) => wishCrops(wish).every((crop) => seedReputation(crop.seed) <= villageReputation({ records }, 'rosweth'));

/** Der nächste Wunsch für heute: nie zwei von derselben Person, einer der offenen geht das ganze Jahr, sonst der, der am längsten nicht hing. */
function nextWish({ n, open, last }, day, records) {
  const held = open.map(({ id }) => wishDef(id)).filter(Boolean), steady = held.some((w) => !wishCrops(w).length);
  const rank = WISHES.map((wish, i) => ({ wish, key: [(wishCrops(wish).length === 0) === steady ? 1 : 0, last?.[wish.id] ?? 0, (i * 11 + n * 5) % WISHES.length] }))
    .filter(({ wish }) => wishOpen(wish, day) && seedsOpen(wish, records) && !held.some((w) => w.personId === wish.personId || w.itemId === wish.itemId));
  return rank.sort((a, b) => a.key[0] - b.key[0] || a.key[1] - b.key[1] || a.key[2] - b.key[2])[0]?.wish ?? null;
}

export const wishSystem = Object.freeze({
  id: 'wish',
  run({ state }) {
    const { records } = state, today = records.calendar?.main?.day, main = records.villageWish?.main;
    if (!Number.isSafeInteger(today) || main?.day >= today) return null;
    if (!main) {
      if (Object.values(records.villageQuest ?? {}).filter((q) => q?.stage === 'completed').length < WISH_QUESTS) return null;
      return { records: [record('villageWish', 'main', { n: 0, open: [], done: 0, day: today, last: {} })] };
    }
    // Was in dieser Jahreszeit nicht mehr wächst, geht ab, außer ihr habt es schon beisammen
    const next = { ...main, day: today, last: { ...main.last }, open: main.open.filter(({ id }) => { const w = wishDef(id); return w && (wishInSeason(w, today) || sharedCount(records, w.itemId) >= w.count); }) };
    for (let wish; next.open.length < wishLimit(records) && (wish = nextWish(next, today, records));) {
      next.n += 1;
      next.open = [...next.open, { n: next.n, id: wish.id }];
      next.last[wish.id] = next.n;
    }
    return { records: [record('villageWish', 'main', next)] };
  },
});

export function wishNote(day, records) {
  const main = records?.villageWish?.main, done = records?.villageFund?.main?.done ?? {}, last = Math.max(...Object.values(done).filter((d) => d < day));
  const fresh = FUNDS.filter(({ id }) => done[id] === last && (records.villageBuild?.[id]?.day ?? day) === day);
  // Höchstens drei Sätze: Von mehreren Vorhaben an einem Morgen kommt je der erste, bei zweien das letzte ganz.
  // Ab dreien steht für das Bild nur die Einladung für heute Abend, und zwar zuerst
  const first = ({ note }) => note.split('. ')[0].replace(/\.?$/, '.'), end = fresh.at(-1);
  if (fresh.length > 2) return (end.id === 'bild' ? [end.note.split('. ')[1], ...fresh.slice(-3, -1).map(first)] : fresh.map(first)).join(' ');
  if (fresh.length) return [...fresh.slice(0, -1).map(first), end.note].join(' ');
  // Den Abend im Pavillon verpasst niemand: Er wartet, bis ihr kommt
  if (records?.villageBuild?.bild && records.scene?.meta && !records.sceneSeen?.['dorf.bild']) return 'Abends ab 18 Uhr warten alle im Pavillon auf euch.';
  return main?.day === day && main.done === 0 && main.open.length && main.open.length === main.n ? 'Am Rathaus hängen die ersten Wünsche aus. Hedda weiß mehr.' : '';
}

// ---------------------------------------------------------------------------
// Freundschaft (7M, technik.md 16.9). Daten: content/people/unlocks.js. Eigener Block, eine Aufrufstelle: die Partie hängt
// friendshipSystem nach tradeSystem an die Systeme der Gastgeberin. Alles Übrige sind reine Abfragen für Regeln und Ansichten.
//
// friendUnlocked(records, unlockId) → boolean       Ruf bei der Person ≥ unlock.reputation. Ruf sinkt nie: einmal wirksam, bleibt es.
// friendView(records) → [{ personId, name, role, reputation, unlocks: [{ …Unlock, unlocked, missing }], next: Unlock+missing | null }]
//                                                   Dorftagebuch in der Reihenfolge von PEOPLE; missing = fehlende Herzen (Ruf)
// friendNext(records, n = 3) → [Unlock+{ missing, name }]   die n nächsten Freischaltungen über alle Personen (wenigste Herzen zuerst)
// friendNews(before, after) → [Unlock]              zwischen zwei Ständen neu wirksam gewordene Freischaltungen (für eine Meldung)
// friendText(unlock) → 'Lotte: …'                   Satz der Person zu ihrer Freischaltung, für die Meldung (Korrekturen B26)
// friendRecipeLock(recipeId, records) → '' | Hinweis  Rezeptsperre der Freundschaft (ohne die Truhe, die sperrt recipeLock selbst) und der
//                                                   verdienten Rezepte aus RECIPE_GIFTS (Korrekturen H5)
// recipeNews(before, after) → [recipeId…]           zwischen zwei Ständen neu offene Rezepte beider Tabellen, für „Neues Rezept: …“
// friendHelps(records, help) → [Unlock]             wirksame Hilfen einer Art, je Person nur die höchste Stufe
// markLimit(records) → 16 oder 32                   eigene Markierungen auf der Karte (Selma, Stufe 2)
// friendshipSystem = { id: 'friendship', run(ctx) }  Morgenhilfen. friendHelp.main = { day }: Tag der letzten Hilfe. Fehlt der
//   Datensatz (ältere Welt), nur friendHelp = heute. Sonst einmal je neuem Tag (calendar.main.day) eine Gruppe: Geschenke in
//   delivery.main (Versandkiste, order.collect), Beete gießen (field.wet = heute, nicht bei Regen), Tröge füllen. Übersprungene Tage
//   geben nichts nach. Ohne calendar.main nichts.
import { FRIEND_UNLOCKS, MARK_LIMIT, RECIPE_GIFTS } from '../content/people/unlocks.js';
import { SEASON_TEXT } from '../content/blocks.js';
import { CROPS, FEED, TROUGH_MAX, ripensFrom, weatherOf, wetsFields } from '../content/farm.js';
import { needsWater } from '../content/farm.js';

const friendRep = (records, personId) => villageReputation({ records }, personId);

export function friendUnlocked(records, unlockId) {
  const unlock = FRIEND_UNLOCKS.find(({ id }) => id === unlockId);
  return Boolean(unlock) && friendRep(records, unlock.personId) >= unlock.reputation;
}

export function friendView(records) {
  return PEOPLE.map(({ id, name, role }) => {
    const reputation = friendRep(records, id);
    const unlocks = FRIEND_UNLOCKS.filter((u) => u.personId === id)
      .map((u) => ({ ...u, unlocked: reputation >= u.reputation, missing: Math.max(0, u.reputation - reputation) }));
    return { personId: id, name, role, reputation, unlocks, next: unlocks.find((u) => !u.unlocked) ?? null };
  });
}

export function friendNext(records, n = 3) {
  return friendView(records).flatMap(({ name, next }) => (next ? [{ ...next, name }] : []))
    .sort((a, b) => a.missing - b.missing || PEOPLE.findIndex((p) => p.id === a.personId) - PEOPLE.findIndex((p) => p.id === b.personId))
    .slice(0, n);
}

export const friendNews = (before, after) => FRIEND_UNLOCKS.filter((u) =>
  friendRep(before, u.personId) < u.reputation && friendRep(after, u.personId) >= u.reputation);

export const friendText = (unlock) => `${personDef(unlock.personId).name}: ${unlock.text}`;

/** Ist die Bedingung einer Zeile aus RECIPE_GIFTS erfüllt? Alles steht schon in den Datensätzen, nichts wird dafür gespeichert. */
function giftEarned({ quest, side, chapter, storyOnly }, records) {
  if (storyOnly && !records?.story?.kammgebirge) return true;
  if (quest) return records?.villageQuest?.[quest]?.stage === 'completed';
  if (side) return sideTold(records?.sideStory?.[side]);
  return doneOf(records?.story?.[chapter.id]).includes(chapter.step);
}

const EARNED = [...FRIEND_UNLOCKS.filter((u) => u.kind === 'recipe' && !u.existing), ...RECIPE_GIFTS].flatMap((u) => u.recipes);
export const recipeNews = (before, after) => EARNED.filter((id) => friendRecipeLock(id, before) && !friendRecipeLock(id, after));

export function friendRecipeLock(recipeId, records) {
  const gift = RECIPE_GIFTS.find((g) => g.recipes.includes(recipeId));
  if (gift) return giftEarned(gift, records) ? '' : gift.hint;
  const unlock = FRIEND_UNLOCKS.find((u) => u.kind === 'recipe' && !u.existing && u.recipes.includes(recipeId));
  if (!unlock || friendRep(records, unlock.personId) >= unlock.reputation) return '';
  return `Rezept ab gemeinsamem Ruf ${unlock.reputation} bei ${personDef(unlock.personId).name}.`;
}

export function friendHelps(records, help) {
  const best = new Map();
  for (const u of FRIEND_UNLOCKS) {
    if (u.kind === 'help' && u.help === help && friendRep(records, u.personId) >= u.reputation) best.set(u.personId, u);
  }
  return [...best.values()];
}

export const markLimit = (records) => friendHelps(records, 'marks').reduce((n, u) => Math.max(n, u.limit), MARK_LIMIT);

/** Geschenk eines Morgens: Gegenstände oder Saat, nach Plan der Person (ganzzahlig, für beide Geräte gleich). Saat nur, wenn sie ab
 *  heute noch reif wird: keine Bäume, Glimmersaat erst nach dem Finale. Wird am Ende der Jahreszeit nichts mehr reif, gibt es Futter. */
function morningGift(unlock, day, records) {
  const { seasonIndex, dayOfSeason } = calendarOf(day);
  if (unlock.visit) return (unlock.visit === 'all' ? FABIUS_DAYS : FABIUS_DAYS.slice(0, 1)).includes(dayOfSeason - 1) ? unlock.items : null;
  const offset = PEOPLE.findIndex((p) => p.id === unlock.personId);
  if ((day + offset) % unlock.every !== 0) return null;
  if (!unlock.seeds) return unlock.items;
  const seeds = CROPS.filter((c) => !c.tree && (!c.glimmer || finaleDone(records)) && ripensFrom(c, day));
  if (!seeds.length) return { [FEED]: 3 };
  return { [seeds[(Math.floor(day / unlock.every) + seasonIndex) % seeds.length].seed]: unlock.seeds };
}

const bagSorted = (items) => Object.fromEntries(Object.keys(items).sort()
  .filter((k) => Number.isSafeInteger(items[k]) && items[k] > 0).map((k) => [k, items[k]]));

export const friendshipSystem = Object.freeze({
  id: 'friendship',
  run(ctx) {
    const records = ctx?.state?.records ?? {};
    const today = records.calendar?.main?.day;
    if (!Number.isSafeInteger(today)) return null;
    const last = records.friendHelp?.main?.day;
    const mark = record('friendHelp', 'main', { day: today });
    if (!Number.isSafeInteger(last)) return { records: [mark] };
    if (last >= today) return null;
    const out = [];
    // Geschenke in die Versandkiste
    let delivery = { ...(isObj(records.delivery?.main?.items) ? records.delivery.main.items : {}) };
    let given = false;
    for (const unlock of friendHelps(records, 'gift')) {
      const items = morningGift(unlock, today, records);
      for (const [itemId, n] of Object.entries(items ?? {})) {
        delivery[itemId] = (Number.isSafeInteger(delivery[itemId]) ? delivery[itemId] : 0) + n;
        given = true;
      }
    }
    if (given) out.push(record('delivery', 'main', { items: bagSorted(delivery) }));
    // Beete gießen (Rosweth): bepflanzt, heute trocken, auf besätem Beet, und Wasser hilft noch (H12)
    const beds = friendHelps(records, 'water').reduce((n, u) => n + u.beds, 0);
    if (beds > 0 && !wetsFields(weatherOf(ctx.state.seed, today))) {
      const fields = records.field ?? {};
      const dry = Object.keys(fields).sort().filter((k) => {
        const f = fields[k];
        return needsWater(f?.crop) && f.wet !== today && Array.isArray(f.pos)
          && ctx.world.getBlock(...f.pos) === 'block.soil_sown';
      }).slice(0, beds);
      for (const k of dry) out.push(record('field', k, { ...fields[k], wet: today }));
    }
    // Tröge füllen (Ole): die höchste Stufe bestimmt, wie oft
    for (const unlock of friendHelps(records, 'feed')) {
      if (today % unlock.every !== 0) continue;
      const troughs = records.trough ?? {};
      for (const k of Object.keys(troughs).sort()) {
        const t = troughs[k];
        const feed = Number.isSafeInteger(t?.feed) ? t.feed : 0;
        if (!Array.isArray(t?.pos) || feed >= TROUGH_MAX || ctx.world.getBlock(...t.pos) !== 'block.trough') continue;
        out.push(record('trough', k, { ...t, feed: Math.min(TROUGH_MAX, feed + unlock.feed) }));
      }
    }
    out.push(mark);
    return { records: out };
  },
});

// ---------------------------------------------------------------------------
// Bauten der Bewohner (Korrektur G14). Daten: content/people/builds.js. Eine Aufrufstelle: die Partie hängt das System nach
// friendshipSystem an die Systeme der Gastgeberin.
//
// createBuildSystem({ anchor }) → { id: 'village', run(ctx) }   Ist ein Auslöser an einem früheren Tag gefallen und fehlt villageBuild[id],
//   entsteht der Bau: am nächsten Morgen, in älteren Welten gleich nach dem Laden. Gesetzt werden nur Zellen aus Luft. Steht eine Figur
//   dort oder fehlt der Ort noch, wartet er. Der Vermerk entsteht auch, wenn nichts Platz hatte.
import { VILLAGE_BUILDS, buildCells, buildDay } from '../content/people/builds.js';

export function createBuildSystem({ anchor }) {
  return Object.freeze({
    id: 'village',
    run(ctx) {
      const { records = {}, actors } = ctx.state, today = records.calendar?.main?.day;
      if (!Number.isSafeInteger(today)) return null;
      const isSolid = (id) => ctx.blocks.list[ctx.blocks.index[id]]?.solid === true;
      for (const build of VILLAGE_BUILDS) {
        if (records.villageBuild?.[build.id]) continue;
        const day = buildDay(build, records);
        if (day === null || day >= today) continue;
        const origin = anchor(build.place, build.anchor);
        if (!origin) continue;
        const cells = buildCells(build, { origin, getBlock: ctx.world.getBlock, isSolid });
        if (cells.some(({ pos }) => Object.keys(actors).length && actorInCell(ctx, pos))) continue;
        return { blocks: cells, records: [record('villageBuild', build.id, { day: today, cells: cells.map(({ pos }) => pos) })] };
      }
      return null;
    },
  });
}

// ---------------------------------------------------------------------------
// Tempo der Geschichten (Korrektur G22). Vertrag im Kopfkommentar unter „Nebengeschichten“.
//
// paceSystem = { id: 'pace', run(ctx) }   einmal je neuem Tag, vor tradeSystem: Die Morgenkarte liest news. Welten ohne news beginnen still,
//   was dort nach dem Finale schon offen stand, wird nicht nachträglich angekündigt.
export const HOME_REPUTATION = 3;
export const FINALE_REPUTATION = 4;

export function storyThanks(state, out) {
  if (out?.reject || !Array.isArray(out?.records)) return out;
  const before = state?.records ?? {}, records = [...out.records], at = (id) => records.findIndex((r) => r.collection === 'villageReputation' && r.id === id);
  const raise = (id, change) => {
    const i = at(id), now = i >= 0 ? records[i].value.value : villageReputation(state, id), value = change(now);
    if (value === now) return;
    if (i >= 0) records[i] = record('villageReputation', id, { value }); else records.push(record('villageReputation', id, { value }));
  };
  for (const { collection, id, value } of out.records) {
    if (collection !== 'story' || !value) continue;
    const fresh = doneOf(value).filter((step) => !doneOf(before.story?.[id]).includes(step));
    const host = fresh.includes('heimkehr') && PEOPLE.find((p) => linesOf(p.id).story?.chapter === id);
    if (host) raise(host.id, (n) => n + HOME_REPUTATION);
    if (id !== 'finale' || !fresh.includes('abspann')) continue;
    for (const p of PEOPLE) raise(p.id, (n) => Math.max(n, FINALE_REPUTATION));
    records.push(record('villagePace', 'main', { day: timeOf(state.clock?.tick ?? 0, dayLengthOf(before)).day }));
  }
  return records.length === out.records.length && records.every((r, i) => r === out.records[i]) ? out : { ...out, records };
}

export const paceSystem = Object.freeze({
  id: 'pace',
  run({ state }) {
    const { records } = state, today = records.calendar?.main?.day, news = records.villagePace?.news;
    if (!Number.isSafeInteger(today) || !records.story?.prolog || news?.day >= today) return null;
    const waiting = PEOPLE.map(({ id }) => id).filter((id) => !records.sideStory?.[id] && villageSideStory(state, id)?.stage === 'active');
    const write = (fresh, known) => ({ records: [record('villagePace', 'news', { day: today, fresh, known: [...new Set([...known, ...fresh])].sort() })] });
    if (!news) return write([], finaleDone(records) && !records.villagePace?.main ? waiting : []);
    return write(waiting.filter((id) => !news.known.includes(id)), news.known);
  },
});

export function paceNote(day, records) {
  const news = records?.villagePace?.news;
  const names = news?.day === day ? news.fresh.filter((id) => !records.sideStory?.[id]).map((id) => personDef(id).name) : [];
  if (names.length > 2) return `In Lindhain warten ${names.length} neue Geschichten auf euch.`;
  return names.length ? `${names.join(' und ')} ${names.length > 1 ? 'haben' : 'hat'} etwas mit euch vor.` : '';
}
