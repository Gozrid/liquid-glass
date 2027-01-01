// sounds.js — Glimmertal: Ereignisklänge, ganz aus Code. Eigentümer: T. Vertrag: technik.md 11.6 (dazu 11.11 „Anzeige und Klang“)
// und 16.2 (Klänge für Dorf, Geschichte, Gaben, Wächter, Ballon, Blaupausen, Schatzkiste und Inschrift).
//
// Jeder Klang entsteht als kurzer Mono-Puffer aus dem Rechenkern core/forge.js (Oszillatoren, Rauschen, Filter, Hüllkurven, fester
// Startwert je Name). Es gibt keine Klangdateien. Die Wiedergabe hängt je Stimme Quelle → Pegel → Seite an einen gemeinsamen Ausgang
// (Lautstärke, weicher Begrenzer: unter 0,6 unverändert, Spitzen bis 0,98). Ohne Audiokontext (Node, vor resume(), Lautstärke 0) zählt alles weiter, es entsteht nur kein Ton.
//
// Exporte
//   SOUNDS = [name…]                  feste Reihenfolge, wächst nur am Ende (Mindestumfang aus 11.6, Anhang 7T aus 16.2)
//   LOOPS = ['rain', 'water']         Dauerklänge: play(name, { gain }) stellt die Stärke, gain 0 beendet sie
//   MAX_VOICES = 16 · NEAR = 2 · FAR = 24     Stimmen gleichzeitig · bis NEAR Blöcke volle Stärke · ab FAR still
//   KIND_SOUND = { [Aktionsart]: name oder null }     jede Aktionsart aus technik.md 8 bis 16
//   SYSTEM_SOUND = { [cause]: name oder null }        Revisionen ohne Figur: 'sys.day', 'sys.farm', 'sys.trade', 'sys.content',
//                                                     'sim.flush', 'content.2' … 'content.5'
//   MILESTONES = ['story.gift', 'story.chapter', 'story.solve', 'story.step']   Klänge, die der Inhalt einer Revision wählt
//   soundOf(cause, kind?, detail?) → name oder null
//     cause   delta.cause. String: Systemrevision ('sys.day' → 'morning', 'sys.trade' → 'coins') oder eine Aktionsart ('farm.till').
//             Objekt { actorId, actionId } (Aktion): Die Art steht nicht darin, deshalb nennt kind die Aktionsart.
//     detail  wahlfrei bei animal.place, animal.pet, animal.collect: die Tierart ('animal.cow', 'item.animal.cow', 'cow' oder der
//             Datensatz records.animal[id] mit kind). Dann antwortet das Tier selbst. Ohne detail: place 'animal.feed',
//             pet 'gesture', collect 'farm.harvest'.
//   kindOfDelta(delta) → Aktionsart oder null       rein: Art einer fremden Aktion aus den Sammlungen und Blöcken des Deltas
//             (das Gastgerät kennt die Art nicht). null bei Ablehnung (nur lastActions) oder wenn nichts eindeutig ist (nur inventory).
//             Mehrdeutige Inhalte (gleiche Sammlungen, gleiche Blöcke) ergeben die erste Art aus AMBIGUOUS.
//   milestoneOf(delta) → 'story.gift' | 'story.chapter' | 'story.solve' | 'story.step' | null
//             rein: Fortschritt der Geschichte allein aus dem Inhalt einer Aktionsrevision. Neue Freischaltung (ability) →
//             story.gift · ein Kapitel erreicht 'frei' → story.chapter · ein Schritt rückt vor und öffnet einen Durchgang
//             (Blöcke zu Luft, ohne Inventar) → story.solve · sonst ein vorgerückter Schritt → story.step, außer beim Fest
//             (villageFestival in derselben Revision, Folgejahr 15.4: der Festklang bleibt). Eine abgeschlossene Nebengeschichte
//             (sideStory[personId].step 'frei', 6D) → story.step. Systemrevisionen null.
//   soundOfDelta(delta, kind?) → name oder null      Systemrevision: SYSTEM_SOUND. Sonst geht ein Meilenstein (milestoneOf) jeder
//             Art vor, auch einer Hofaktion, die einen Kapitelschritt erfüllt. Danach soundOf mit Art, ohne Art über kindOfDelta.
//             Tierstimme aus records.animal. Gastgeberin und Gastgerät mit derselben Art wählen so für dasselbe Delta denselben Klang.
//   spatial(pos, listener, yaw) → { gain 0…1, pan −1…1, dist }      rein: Stärke und Seite aus Entfernung und Blickrichtung (8.1)
//   renderSound(name, sampleRate = 48000) → Float32Array             rein und bestimmt: derselbe Name ergibt dieselben Werte
//   createSounds({ context?, tones? }) → sounds
//     context   wahlfrei: ein AudioContext (auch OfflineAudioContext oder ein Ersatz) oder eine Funktion, die ihn liefert. Er wird
//               erst in resume() benutzt. Ohne Angabe legt resume() einen eigenen AudioContext an (nach einer Nutzereingabe aufrufen).
//               Klang und Musik können sich so einen Kontext teilen: createSounds({ context: () => ac ??= new AudioContext() }).
//     tones     Warteschlange aus audio/tones.js. Mit ihr rechnet resume() alle Klänge in Ruhe vor. Wird einer vorher gebraucht, entsteht
//               er sofort im Hauptfaden (direct), so wie ohne tones und bei OfflineAudioContext. Die Puffer bleiben, ihre Zahl ist fest.
//   sounds.resume() → boolean          baut den Ausgang, startet laufende Dauerklänge. false ohne Web Audio (Node) oder nach dispose()
//   sounds.play(name, { pos?, gain? }) → boolean      false bei unbekanntem Namen oder nach dispose(). Zählt jeden bekannten Namen,
//               bei Dauerklängen nur gain > 0. Spielt nur mit Kontext, Lautstärke > 0 und Hörweite (≤ FAR).
//   sounds.setListener(pos, yaw)       Hörposition (z. B. Auge der eigenen Figur) und Blickwinkel. Ohne Hörposition gilt jeder Ort als nah.
//   sounds.setVolume(0…1)              Gesamtlautstärke, 0 stumm (es entstehen keine neuen Stimmen)
//   sounds.stats() → { running, played: { [name]: n }, voices, total, silent, evicted, loops: { rain, water }, volume, max,
//                     ready, direct }
//               voices   Stimmen, die jetzt klingen (Dauerklänge eingeschlossen) · total  Summe von played
//               silent   gezählte Klänge ohne Stimme (kein Kontext, Kontext angehalten, Lautstärke 0, zu weit) · evicted  verdrängte Stimmen
//               ready    Klänge mit fertigem Puffer · direct  davon sofort im Hauptfaden gerechnet
//   sounds.dispose()                   beendet alle Stimmen, schließt einen selbst angelegten Kontext. Danach spielt nichts mehr.
//
// Stimmenbegrenzung: Beim 17. Klang weicht die älteste leise Stimme: die mit dem kleinsten geschätzten Restpegel (Pegel mal noch
// verbleibender Anteil der Dauer), bei Gleichstand die älteste. Sie blendet in 30 ms aus. Dauerklänge weichen nie.
// Zeit kommt nur aus context.currentTime. Keine Zufallszahlen: Rauschen und Körner aus festen Startwerten je Name.

import { forge } from '../../../../../core/forge.js';
import { isHeld } from './context.js';

export const SOUNDS = Object.freeze([
  'block.set', 'block.remove', 'farm.till', 'farm.sow', 'farm.water', 'farm.harvest', 'can.fill',
  'animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep', 'animal.feed', 'hive.collect',
  'craft.make', 'food.eat', 'ship.put', 'coins', 'rest', 'morning', 'thread.hold', 'thread.release',
  'gesture', 'reject', 'ui.tap', 'step', 'rain', 'water',
  // 7T · Dorf, Geschichte, Gaben, Ballon, Schatzkiste, Inschrift (technik.md 16.2)
  'village.talk', 'shop.buy', 'village.gift', 'village.quest', 'village.festival',
  'story.agree', 'story.step', 'story.chapter', 'story.gift', 'story.strike', 'story.solve',
  'gift.form', 'gift.water', 'gift.stone', 'gift.light', 'blueprint.copy', 'blueprint.place',
  'balloon', 'cache.open', 'lore.read',
  // 7A · 7K Gefahr und Kampf (technik.md 16.8)
  'combat.hit', 'combat.dispel', 'combat.touch', 'combat.fall', 'combat.revive', 'combat.wake',
  // 7A · 7F Pflanzen und Glimmerwesen (technik.md 16.4)
  'farm.fertilize', 'pet.adopt', 'pet.pet',
  // Szenen (technik.md 17.7): Aufschlag des Ballons, zerspringender Stein, Glocke unter Wasser, Dorfglocke, Vogelrufe, rollender Fels, Sturm
  'scene.crash', 'scene.shatter', 'scene.deepbell', 'scene.bell', 'scene.birds', 'scene.rock', 'scene.storm',
  // Donner zum Blitz (audio/weather.js, Korrektur D11)
  'thunder',
  // Wächterkampf (W2): er holt aus, sein Schlag trifft den Boden, sein Licht liegt frei (spielt play.js kurz nach dem Einschlag)
  'guardian.warn', 'guardian.slam', 'guardian.open',
]);
export const LOOPS = Object.freeze(['rain', 'water']);
export const MAX_VOICES = 16;
export const NEAR = 2;
export const FAR = 24;

const ANIMALS = ['chicken', 'goat', 'cow', 'sheep'];

/** Aktionsart → Klang. Jede Art aus technik.md 8 bis 16. null: bewusst still. */
export const KIND_SOUND = Object.freeze({
  'block.set': 'block.set', 'block.remove': 'block.remove',                                   // 8.4
  'inventory.bar': 'ui.tap', 'look.set': 'ui.tap',                                            // 9.1
  'gesture.show': 'gesture', 'gesture.stop': null,
  'ghost.set': 'ui.tap', 'ghost.remove': 'ui.tap', 'ghost.accept': 'block.set', 'ghost.clear': 'ui.tap',
  'thread.hold': 'thread.hold', 'thread.release': 'thread.release',                           // 10.3
  'seed.take': 'farm.harvest', 'farm.till': 'farm.till', 'farm.sow': 'farm.sow',
  'rest.start': 'rest', 'rest.stop': 'ui.tap',                                                // 11.2
  'farm.water': 'farm.water', 'can.fill': 'can.fill', 'farm.harvest': 'farm.harvest', 'farm.clear': 'block.remove',   // 11.3
  'animal.place': 'animal.feed', 'animal.feed': 'animal.feed', 'animal.pet': 'gesture', 'animal.collect': 'farm.harvest',
  'hive.collect': 'hive.collect',
  'craft.make': 'craft.make', 'craft.start': 'craft.make', 'craft.collect': 'craft.make', 'food.eat': 'food.eat',   // 11.5
  'ship.put': 'ship.put', 'ship.take': 'ship.put', 'order.place': 'coins', 'order.collect': 'ship.put',
  // 7T: Abschnitte 12 bis 16
  'village.talk': 'village.talk', 'village.gift': 'village.gift', 'village.quest.accept': 'village.quest',   // 12 · Lindhain
  'village.quest.complete': 'village.quest', 'village.festival': 'village.festival',
  'shop.buy': 'shop.buy', 'shop.sell': 'coins', 'chest.put': 'ship.put', 'chest.take': 'ship.put',
  'story.agree': 'story.agree', 'story.strike': 'story.strike', 'story.peaceful': 'ui.tap', 'form.place': 'gift.form',   // 13
  'gift.water': 'gift.water', 'gift.stone': 'gift.stone', 'gift.light': 'gift.light',                         // 14
  'story.travel': 'balloon', 'blueprint.copy': 'blueprint.copy', 'blueprint.place': 'blueprint.place', 'blueprint.remove': 'ui.tap',   // 15
  'cache.open': 'cache.open', 'lore.read': 'lore.read',                                                       // 16.1
  'village.wish': 'village.quest', 'village.fund': 'coins',                                                   // Korrektur G25
  'village.side': 'village.quest',                                                                            // 15.4 (6D)
  // 7A · 7K: Schlag (löst sich ein Wesen auf: combat.dispel, soundOfDelta), gehaltenes Licht bewusst still (die Partie meldet es
  // von selbst beim Wechsel der Hand), Aufwachen zu Hause, Wiederbeleben mit dem Faden
  'combat.hit': 'combat.hit', 'combat.carry': null, 'combat.wake': 'combat.wake', 'thread.revive': 'combat.revive',
  'travel.home': 'combat.wake',                                                               // Korrektur W9
  // 7A · 7F: Düngen, ein Glimmerwesen gewinnen und streicheln, sein Mitbringsel nehmen (wie Einsammeln bei den Tieren)
  'farm.fertilize': 'farm.fertilize', 'pet.adopt': 'pet.adopt', 'pet.pet': 'pet.pet', 'pet.collect': 'farm.harvest',
  // 7A · 7M: Markierungen auf der Karte, leise wie eine Taste
  'map.mark': 'ui.tap', 'map.rename': 'ui.tap', 'map.unmark': 'ui.tap',
  // Szenen: Ablauf und Zustimmungen still, das Weitertippen klingt nur am eigenen Gerät (scene/player.js)
  'scene.sync': null, 'scene.start': null, 'scene.resume': null, 'scene.ready': null, 'scene.next': null, 'scene.skip': null, 'scene.fail': null,
});
/** Revisionen ohne Figur (cause als String). */
export const SYSTEM_SOUND = Object.freeze({
  'sys.day': 'morning', 'sys.trade': 'coins', 'sys.farm': null, 'sys.content': null, 'sim.flush': null,
  'content.2': null, 'content.3': null, 'content.4': null, 'content.5': null,
  // 7A · 7K: Wesen entstehen und ziehen still; eine Berührung (combat.touch) oder ein Fall (combat.fall) klingt (soundOfDelta)
  'sys.creatures': null,
  'sys.guardian': null,                                                                       // W2: Phasen des Kampfs (guardianSound)
  // 7A · 7M: besuchte Flächen der Karte und Morgenhilfen der Freundschaft ändern sich still (Geschenke meldet die Versandkiste)
  'sys.map': null, 'sys.friendship': null,
  'sys.wish': null,                                                                           // Korrektur G25: neue Wünsche hängen morgens still aus
});
/** Fortschritt der Geschichte, den der Inhalt einer Revision trägt (milestoneOf), in absteigendem Vorrang. */
export const MILESTONES = Object.freeze(['story.gift', 'story.chapter', 'story.solve', 'story.step']);
/**
 * Inhalte, die mehrere Aktionsarten gleich schreiben. kindOfDelta liefert die erste Art. Die Gastgeberin reicht die Art mit der
 * Live-Nachricht weiter (play.js: { type: 'delta', …, kind }), dann wählen beide Geräte denselben Klang.
 */
export const AMBIGUOUS = Object.freeze([
  ['shop.buy', 'shop.sell'],                                  // Inventar und Kasse
  ['chest.put', 'chest.take'],                                // Inventar und Fach (gleicher Klang)
  ['gift.stone', 'gift.water', 'gift.light'],                 // eine Zelle wird Luft, ohne Inventar (lower, stop, lift)
  ['form.place', 'blueprint.place'],                          // mehrere gleiche Blöcke aus dem Inventar
  ['block.set', 'form.place'],                                // ein einzelner Block aus dem Inventar
  ['ghost.accept', 'form.place', 'blueprint.place'],          // Blöcke und verschwundene Bauvorschläge
  ['pet.adopt', 'pet.collect'],                               // 7A · 7F: Wesen und Inventar (ein ungestreicheltes Wesen mit Laune 3)
  ['story.travel', 'travel.home'],                            // Korrektur W9: nur Uhr und Figurenstände
  ['map.mark', 'map.rename'],                                 // 7A · 7M: eine Markierung mit Namen (gleicher Klang)
]);
const ANIMAL_KINDS = new Set(['animal.place', 'animal.pet', 'animal.collect']);
const AIR = 'block.air';
const TERRAIN = new Set(['block.grass', 'block.dirt', 'block.stone', 'block.sand', 'block.gravel']);
/** Schrittkennung, mit der jedes Kapitel endet (technik.md 13). */
const FINAL_STEP = 'frei';

/** Tierart aus 'animal.cow', 'item.animal.cow', 'cow' oder { kind } → Klangname oder null. */
function animalVoice(detail) {
  const s = typeof detail === 'string' ? detail : typeof detail?.kind === 'string' ? detail.kind : null;
  if (!s) return null;
  const art = s.split('.').pop();
  return ANIMALS.includes(art) ? `animal.${art}` : null;
}

export function soundOf(cause, kind, detail) {
  if (typeof cause === 'string') {
    if (Object.hasOwn(SYSTEM_SOUND, cause)) return SYSTEM_SOUND[cause];
    if (Object.hasOwn(KIND_SOUND, cause)) return (ANIMAL_KINDS.has(cause) && animalVoice(kind ?? detail)) || KIND_SOUND[cause];
    return null;
  }
  if (!cause || typeof cause !== 'object') return null;
  const k = typeof kind === 'string' ? kind : typeof cause.kind === 'string' ? cause.kind : null;
  if (!k || !Object.hasOwn(KIND_SOUND, k)) return null;
  return (ANIMAL_KINDS.has(k) && animalVoice(detail)) || KIND_SOUND[k];
}

/**
 * Aktionsart aus dem Inhalt einer Revision, falls die Live-Nachricht keine Aktionsart mitliefert.
 * Liest nur die Sammlungen und Blöcke des Deltas, keine Welt. null: nicht eindeutig oder abgelehnt (nur lastActions).
 * Tieraktionen ergeben 'animal.pet'; das Tier steht dann in detail (records.animal[id].kind) für soundOf.
 */
export function kindOfDelta(delta) {
  if (!delta || typeof delta !== 'object') return null;
  if (typeof delta.cause === 'string') return Object.hasOwn(KIND_SOUND, delta.cause) ? delta.cause : null;
  const recs = Array.isArray(delta.records) ? delta.records : [], blocks = Array.isArray(delta.blocks) ? delta.blocks : [];
  const by = (c) => recs.find((r) => r?.collection === c);
  const has = (c) => !!by(c), val = (c) => by(c)?.value ?? null;
  if (has('rest')) return val('rest') ? 'rest.start' : 'rest.stop';
  if (has('story') && has('fight')) return 'story.strike';                                                      // W2: Kapitelstand und Takt der Waffe
  // 7A · 7K: Schlag schreibt Wesen und Kampfstand, Aufwachen Kampfstand und Kraft, Wiederbeleben nur den Kampfstand mit revived
  if (has('creature') && has('fight')) return 'combat.hit';
  if (has('fight')) {
    const f = val('fight');
    if (has('energy')) return 'combat.wake';
    return isObj(f?.revived) && f.revived.tick === f.at ? 'thread.revive' : 'combat.carry';
  }
  if (has('thread')) return val('thread') ? 'thread.hold' : 'thread.release';
  if (has('gesture')) return val('gesture') ? 'gesture.show' : 'gesture.stop';
  if (has('ghost')) return blocks.length ? 'ghost.accept' : val('ghost') ? 'ghost.set' : 'ghost.remove';
  if (has('look')) return 'look.set';
  if (has('meal')) return 'food.eat';
  if (has('station')) return val('station') ? 'craft.start' : 'craft.collect';
  if (has('delivery')) return 'order.collect';
  if (has('order')) return 'order.place';
  if (has('shipping')) return 'ship.put';
  if (has('hive')) return 'hive.collect';
  // 7A · 7F: Glimmerwesen. Nur das Wesen: Streicheln; mit Inventar: Gewinnen (neu, Laune 3, nie gestreichelt) oder Mitbringsel
  if (has('pet')) {
    if (!has('inventory')) return 'pet.pet';
    const p = val('pet');
    return isObj(p) && p.mood === 3 && p.petted === undefined ? 'pet.adopt' : 'pet.collect';
  }
  if (has('mapMark')) return val('mapMark') ? 'map.mark' : 'map.unmark';                                        // 7A · 7M
  if (has('animal')) return 'animal.pet';
  if (has('trough')) return 'animal.feed';
  if (has('can')) return has('field') ? 'farm.water' : 'can.fill';
  if (has('field')) {
    const f = val('field');
    if (!f) return 'farm.clear';
    if (blocks.some((b) => b?.blockId === 'block.soil_sown') && f.crop && !f.crop.days) return 'farm.sow';
    if (blocks.some((b) => b?.blockId === 'block.soil') && !f.crop && !has('inventory')) return 'farm.till';
    if (!blocks.length && f.crop?.fertilized && has('inventory')) return 'farm.fertilize';                        // 7A · 7F
    return 'farm.harvest';
  }
  // 7T: Abschnitte 12 bis 16
  if (has('villageFestival')) return 'village.festival';
  if (has('sideStory')) return 'village.side';
  if (has('villageWish')) return 'village.wish';
  if (has('villageFund')) return 'village.fund';
  if (has('villageQuest')) return val('villageQuest')?.stage === 'completed' ? 'village.quest.complete' : 'village.quest.accept';
  if (has('villageTalk')) return has('inventory') ? 'village.gift' : 'village.talk';
  if (has('chest')) return 'chest.put';
  if (has('cache')) return 'cache.open';
  if (has('lore')) return 'lore.read';
  if (has('blueprint')) return val('blueprint') ? 'blueprint.copy' : 'blueprint.remove';
  if (has('purse') && has('inventory')) return 'shop.buy';
  if (has('travelAsk')) return 'story.travel';                                                                 // Korrektur W7
  if (has('storySettings')) return 'story.peaceful';
  if (has('story')) return 'story.agree';
  if (blocks.length) {
    const ids = blocks.map((b) => b?.blockId);
    if (!has('inventory')) {                                                  // Gaben: eine Zelle, kein Verbrauch
      if (ids.includes('block.water')) return 'gift.water';
      if (ids.includes('block.lichtsaat')) return 'gift.light';
      if (ids.length === 1 && (TERRAIN.has(ids[0]) || ids[0] === AIR)) return 'gift.stone';
    } else if (ids.length > 1 && !ids.includes(AIR)) return ids.every((id) => id === ids[0]) ? 'form.place' : 'blueprint.place';
    return ids.includes(AIR) ? 'block.remove' : 'block.set';
  }
  // Ballon: nur Uhr und Figurenstände in einer Aktionsrevision (technik.md 15.1, move)
  const own = recs.filter((r) => r && r.collection !== 'lastActions');
  if (own.length && own.every((r) => r.collection === 'actors' || r.collection === 'clock') && own.some((r) => r.collection === 'actors')) return 'story.travel';
  return null;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
/**
 * Kapiteldatensatz eines vorgerückten Schritts: ohne Wahl (votes), ohne Treffer (encounter) und ohne Rätselstand (puzzle), mindestens ein erledigter Schritt,
 * der aktuelle nicht darunter. Wahl, Treffer und das Versetzen des Startsteins (done noch leer) rücken nicht vor.
 */
function advanced(v) {
  return isObj(v) && !isObj(v.votes) && !isObj(v.encounter) && !isObj(v.puzzle) && typeof v.step === 'string'
    && Array.isArray(v.done) && v.done.length > 0 && !v.done.includes(v.step);
}

export function milestoneOf(delta) {
  if (!isObj(delta) || !isObj(delta.cause)) return null;
  const recs = Array.isArray(delta.records) ? delta.records : [], blocks = Array.isArray(delta.blocks) ? delta.blocks : [];
  if (recs.some((r) => r?.collection === 'lastActions' && r.value?.accepted === false)) return null;
  if (recs.some((r) => r?.collection === 'ability' && isObj(r.value))) return 'story.gift';
  const moved = recs.filter((r) => r?.collection === 'story' && advanced(r.value));
  const side = recs.some((r) => r?.collection === 'sideStory' && r.value?.step === FINAL_STEP);
  if (!moved.length) return side ? 'story.step' : null;
  if (moved.some((r) => r.value.step === FINAL_STEP)) return 'story.chapter';
  if (!recs.some((r) => r?.collection === 'inventory') && blocks.some((b) => b?.blockId === AIR)) return 'story.solve';
  if (!side && recs.some((r) => r?.collection === 'villageFestival')) return null;     // Folgejahr-Fest: der Festklang bleibt
  return 'story.step';
}

/** 7A · 7K: Überlegung der Wesen. Ein Fall (fight.down neu) vor einer Berührung (fight.hit zur Uhr at) vor dem Heimleuchten, sonst still. */
function creatureSound(delta) {
  const fights = (delta.records || []).filter((r) => r?.collection === 'fight' && isObj(r.value)).map((r) => r.value);
  if (fights.some((f) => isObj(f.down) && f.down.tick === f.at)) return 'combat.fall';
  if (fights.some((f) => Number.isFinite(f.hit) && f.hit === f.at)) return 'combat.touch';
  if ((delta.records || []).some((r) => r?.collection === 'inventory')) return 'combat.dispel';   // ein Schatten fand im Faden heim (G16)
  return SYSTEM_SOUND['sys.creatures'];
}

/** W2 und G10: Ausholen, Einschlag, Verneigung und der Schritt danach. Ruhe, Warten und das Zählen der Handlung sind still. */
function guardianSound(delta) {
  const recs = delta.records || [], value = recs.find((r) => r?.collection === 'story')?.value, e = value?.encounter;
  if (advanced(value)) return milestoneOf({ ...delta, cause: {} });
  if (recs.some((r) => r?.collection === 'fight' && isObj(r.value?.down))) return 'combat.fall';
  if (isObj(e?.calm)) return Number.isFinite(e.calm.at) ? 'story.agree' : null;
  return e?.phase === 'warn' ? 'guardian.warn' : e?.phase === 'offen' ? 'guardian.slam' : null;
}
/** G2: Ein Gatter geht auf oder eine Reihe Sturm löst sich (Blöcke werden Luft), das Irrlicht zieht weiter. Sonst null. */
function puzzleSound(delta) {
  const value = (delta.records || []).find((r) => r?.collection === 'story')?.value;
  if (!isObj(value?.puzzle)) return null;
  return (delta.blocks || []).some((b) => b?.blockId === AIR) ? 'story.solve' : (delta.records || []).some((r) => r?.collection === 'thread') ? 'story.step' : null;
}
/** Gemeinsame falsche Antwort (G10): Die Stimmen sind geleert, der Wächter schüttelt den Kopf. */
const wrongAnswer = (delta) => (delta.records || []).some((r) => r?.collection === 'story' && isObj(r.value?.encounter?.wrong) && !isObj(r.value.votes) && !isObj(r.value.encounter.calm) && !r.value.encounter.phase);

/** Klang einer bestätigten Revision: Meilenstein aus dem Inhalt, sonst mit bekannter Art wie soundOf, ohne Art über kindOfDelta. */
export function soundOfDelta(delta, kind) {
  if (!delta || typeof delta !== 'object') return null;
  if (delta.cause === 'sys.creatures') return creatureSound(delta);                                                  // 7A · 7K
  if (delta.cause === 'sys.guardian') return guardianSound(delta);
  if (delta.cause === 'sys.puzzle') return milestoneOf({ ...delta, cause: {} }) ?? ((delta.records || []).some((r) => r?.collection === 'story') ? 'block.set' : null);   // G2: das Gatter fällt zu
  if (typeof delta.cause === 'string' && !Object.hasOwn(KIND_SOUND, delta.cause)) return soundOf(delta.cause);
  const milestone = milestoneOf(delta);
  if (milestone) return milestone;
  const k = typeof kind === 'string' ? kind : kindOfDelta(delta);
  const puzzle = puzzleSound(delta);
  if (puzzle) return puzzle;
  if (k === 'story.agree' && wrongAnswer(delta)) return 'reject';
  if (k === 'combat.hit' && (delta.records || []).some((r) => r?.collection === 'creature' && r.value === null)) return 'combat.dispel';   // 7A · 7K
  // Korrektur W7: Die Frage nach der Fahrt tippt nur, der Ballon klingt, wenn er fährt
  if (k === 'story.travel' && !(delta.records || []).some((r) => r?.collection === 'actors')) return (delta.records || []).some((r) => r?.collection === 'travelAsk') ? 'ui.tap' : null;
  const animal = (delta.records || []).find((r) => r?.collection === 'animal')?.value;
  return k ? soundOf({ kind: k }, k, animal) : null;
}

export function spatial(pos, listener, yaw = 0) {
  if (!Array.isArray(pos) || !Array.isArray(listener)) return { gain: 1, pan: 0, dist: 0 };
  const dx = pos[0] - listener[0], dy = pos[1] - listener[1], dz = pos[2] - listener[2];
  const dist = Math.hypot(dx, dy, dz);
  if (!Number.isFinite(dist)) return { gain: 0, pan: 0, dist: Infinity };
  const x = Math.min(1, Math.max(0, (dist - NEAR) / (FAR - NEAR)));
  const gain = dist >= FAR ? 0 : (1 - x) ** 2;
  const y = Number.isFinite(yaw) ? yaw : 0;
  const side = (dx * Math.cos(y) - dz * Math.sin(y)) / Math.max(1, Math.hypot(dx, dz));     // rechts = [cos yaw, 0, −sin yaw]
  return { gain, pan: Math.max(-1, Math.min(1, side)) * 0.85, dist };
}

// ---------- Klangrezepte ----------
// Jedes Rezept (K, rnd) → Float32Array, Zeiten in Sekunden. Alles weich: Tiefpass, sanfte Einsätze, kurze Dauer.
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const seedOf = (s) => { let x = 2166136261; for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 16777619); return x >>> 0; };

/** Abklingender Ton mit weichem Einsatz, in a gemischt. */
function note(K, a, { f, f2 = 0, at = 0, dur = 0.3, gain = 0.5, attack = 0.006, tau = 0.1, type = 'sine', vib = 0, vibF = 6, over = 0 }) {
  const b = K.buf(dur);
  K.osc(b, { type, f, f2, glide: dur, dur, gain: 1, vib, vibF });
  if (over) K.osc(b, { f: f * 2, f2: f2 ? f2 * 2 : 0, glide: dur, dur, gain: over });
  K.decay(b, { attack, tau });
  K.fade(b, { outT: Math.min(0.03, dur * 0.3) });
  return K.mix(a, b, { at, gain });
}
/** Gefilterter Rauschstoß mit Hüllkurve. */
function hush(K, a, rnd, { at = 0, dur = 0.1, color = 'pink', lp = 0, lp2 = 0, hp = 0, bp = 0, q = 0.8, attack = 0.004, tau = 0.04, gain = 0.5 }) {
  const b = K.noise(K.buf(dur), rnd, color);
  if (hp) K.hp(b, { f: hp });
  if (bp) K.bp(b, { f: bp, q });
  if (lp) K.lp(b, { f: lp, f2: lp2 });
  K.decay(b, { attack, tau });
  K.fade(b, { outT: Math.min(0.02, dur * 0.3) });
  return K.mix(a, K.norm(b, 1), { at, gain });
}
/** Ton mit fester Hüllkurve aus Punkten (linear), für Tierlaute. */
function shaped(K, a, { f, f2 = 0, dur, type = 'sawtooth', vib = 0, vibF = 6, pts, lp, lp2 = 0, formant = 0, fq = 1.2, at = 0, gain = 0.6 }) {
  const b = K.buf(dur);
  K.osc(b, { type, f, f2, glide: dur, dur, gain: 1, vib, vibF });
  const sr = K.SR;
  for (let i = 0, j = 0; i < b.length; i++) {
    const t = i / sr;
    while (j < pts.length - 2 && t >= pts[j + 1][0]) j++;
    const [t0, v0] = pts[j], [t1, v1] = pts[j + 1];
    b[i] *= t <= t0 ? v0 : t >= t1 ? v1 : v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  const body = K.lp(Float32Array.from(b), { f: lp, f2: lp2 });
  if (formant) K.mix(body, K.bp(b, { f: formant, q: fq }), { gain: 0.6 });
  return K.mix(a, K.norm(body, 1), { at, gain });
}
/** Abklingende Teiltöne (Holz, Glas, Münze). modes = [[Hz, tau ms, Pegel]…] */
function knock(K, a, rnd, at, modes, { click = 0.15, clickLp = 2500 } = {}) {
  K.modal(a, { at, modes });
  if (click) hush(K, a, rnd, { at, dur: 0.02, color: 'white', lp: clickLp, tau: 0.004, attack: 0.001, gain: click });
  return a;
}
/** Nahtlose Schleife: hängt die letzten X Sekunden mit gleicher Leistung über den Anfang. */
function loopify(K, a, X) {
  const n = Math.round(X * K.SR), L = a.length - n, out = a.slice(0, L);
  for (let i = 0; i < n; i++) {
    const w = (i / n) * (Math.PI / 2);
    out[i] = a[i] * Math.sin(w) + a[L + i] * Math.cos(w);
  }
  return out;
}

const RECIPES = {
  'block.set': (K, rnd) => {          // Holzklotz setzt auf: dumpfes „tock“
    const a = K.buf(0.22);
    knock(K, a, rnd, 0, [[190, 55, 0.6], [430, 32, 0.32], [980, 12, 0.08]], { click: 0.12 });
    return K.lp(a, { f: 2600 });
  },
  'block.remove': (K, rnd) => {       // bröselndes Lösen mit kleinem Plumps
    const a = K.buf(0.34);
    hush(K, a, rnd, { dur: 0.3, color: 'pink', lp: 1500, lp2: 500, attack: 0.006, tau: 0.08, gain: 0.55 });
    K.grains(a, rnd, { n: 9, t0: 0.02, t1: 0.22, f0: 500, f1: 1600, d0: 0.006, d1: 0.016, q: 2, gain: 0.35 });
    note(K, a, { f: 120, f2: 70, dur: 0.14, tau: 0.04, attack: 0.003, gain: 0.45 });
    return K.lp(a, { f: 2400 });
  },
  'farm.till': (K, rnd) => {          // Hacke in die Erde: Plumps und Kratzen
    const a = K.buf(0.3);
    note(K, a, { f: 96, f2: 58, dur: 0.16, tau: 0.05, attack: 0.002, gain: 0.55 });
    hush(K, a, rnd, { at: 0.005, dur: 0.22, color: 'brown', bp: 520, q: 0.9, attack: 0.012, tau: 0.06, gain: 0.5 });
    K.grains(a, rnd, { n: 6, t0: 0.03, t1: 0.2, f0: 300, f1: 900, d0: 0.006, d1: 0.014, q: 2, gain: 0.25 });
    return K.lp(a, { f: 2000 });
  },
  'farm.sow': (K, rnd) => {           // Samen rieseln: feine, leise Körner
    const a = K.buf(0.42);
    K.grains(a, rnd, { n: 16, t0: 0, t1: 0.32, f0: 1900, f1: 3800, d0: 0.003, d1: 0.007, q: 4, gain: 0.5, dens: 1.3 });
    hush(K, a, rnd, { dur: 0.35, color: 'pink', bp: 2600, q: 0.7, attack: 0.03, tau: 0.12, gain: 0.08 });
    return K.lp(a, { f: 4200 });
  },
  'farm.water': (K, rnd) => {         // Gießkanne: Rauschen mit Blubbern
    const a = K.buf(0.62);
    const b = K.noise(K.buf(0.6), rnd, 'pink');
    K.bp(b, { f: 1250, q: 0.8 });
    K.env(b, [[0, 0.02], [0.07, 1], [0.42, 0.55], [0.6, 0.01]]);
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    for (let i = 0; i < 6; i++) note(K, a, { f: 480 + rnd() * 260, f2: 820 + rnd() * 300, at: 0.05 + rnd() * 0.45, dur: 0.05, tau: 0.016, attack: 0.002, gain: 0.18 });
    return K.lp(a, { f: 3400 });
  },
  'farm.harvest': (K, rnd) => {       // Pflücken: weiches „plopp“ und Blattrascheln
    const a = K.buf(0.3);
    note(K, a, { f: 540, f2: 230, dur: 0.09, tau: 0.03, attack: 0.002, gain: 0.55 });
    K.grains(a, rnd, { n: 8, t0: 0.02, t1: 0.18, f0: 1400, f1: 3200, d0: 0.004, d1: 0.01, q: 2.5, gain: 0.25 });
    return K.lp(a, { f: 3800 });
  },
  'can.fill': (K, rnd) => {           // Kanne füllt sich: vier Glucker, jeder höher
    const a = K.buf(0.56);
    [250, 320, 400, 500].forEach((f, i) => note(K, a, { f, f2: f * 1.6, at: i * 0.1 + rnd() * 0.02, dur: 0.07, tau: 0.03, attack: 0.004, gain: 0.4 }));
    hush(K, a, rnd, { dur: 0.5, color: 'brown', lp: 700, attack: 0.05, tau: 0.2, gain: 0.15 });
    return K.lp(a, { f: 2400 });
  },
  'animal.chicken': (K) => {          // „gock-gock-gock“ in drei kurzen Rufen
    const a = K.buf(0.4);
    [[0, 640], [0.12, 600], [0.21, 700]].forEach(([at, f]) =>
      shaped(K, a, { at, f, f2: f * 0.85, dur: 0.075, type: 'square', pts: [[0, 0], [0.006, 1], [0.05, 0.6], [0.075, 0]], lp: 1500, formant: 1100, fq: 2, gain: 0.5 }));
    return a;
  },
  'animal.goat': (K) => {             // „mäh“ mit Meckern
    const a = K.buf(0.55);
    shaped(K, a, { f: 390, f2: 340, dur: 0.5, vib: 0.045, vibF: 11, pts: [[0, 0], [0.04, 1], [0.32, 0.8], [0.5, 0]], lp: 1700, formant: 950, gain: 0.6 });
    return a;
  },
  'animal.cow': (K) => {              // tiefes, rundes „muuh“, das sich öffnet
    const a = K.buf(0.9);
    shaped(K, a, { f: 128, f2: 112, dur: 0.85, vib: 0.012, vibF: 4.5, pts: [[0, 0], [0.14, 0.9], [0.55, 1], [0.85, 0]], lp: 420, lp2: 900, formant: 520, fq: 1.5, gain: 0.65 });
    return a;
  },
  'animal.sheep': (K) => {            // wolliges, zitterndes „bäh“
    const a = K.buf(0.62);
    shaped(K, a, { f: 300, f2: 280, dur: 0.6, vib: 0.06, vibF: 14, pts: [[0, 0], [0.05, 1], [0.4, 0.75], [0.6, 0]], lp: 1300, formant: 720, gain: 0.6 });
    return a;
  },
  'animal.feed': (K, rnd) => {        // Futter rieselt in den Trog
    const a = K.buf(0.4);
    hush(K, a, rnd, { dur: 0.36, color: 'pink', bp: 1700, q: 0.7, attack: 0.03, tau: 0.12, gain: 0.25 });
    K.grains(a, rnd, { n: 18, t0: 0, t1: 0.3, f0: 800, f1: 2400, d0: 0.004, d1: 0.01, q: 2.5, gain: 0.45 });
    return K.lp(a, { f: 3200 });
  },
  'hive.collect': (K, rnd) => {       // sanftes Summen, dann ein heller Honigtropfen
    const a = K.buf(0.62);
    shaped(K, a, { f: 215, f2: 228, dur: 0.38, vib: 0.02, vibF: 28, pts: [[0, 0], [0.06, 1], [0.26, 0.7], [0.38, 0]], lp: 650, gain: 0.35 });
    K.modal(a, { at: 0.2, modes: [[1047, 260, 0.28], [2094, 110, 0.06]] });
    note(K, a, { f: 520, f2: 880, at: 0.2, dur: 0.06, tau: 0.02, gain: 0.12 });
    return K.lp(a, { f: 3600 });
  },
  'craft.make': (K, rnd) => {         // zwei Holzklopfer, dann ein kleines Glöckchen
    const a = K.buf(0.65);
    knock(K, a, rnd, 0, [[310, 45, 0.55], [740, 22, 0.25], [1500, 8, 0.06]], { click: 0.1 });
    knock(K, a, rnd, 0.13, [[330, 45, 0.5], [780, 22, 0.22], [1560, 8, 0.05]], { click: 0.1 });
    K.modal(a, { at: 0.27, modes: [[880, 280, 0.22], [1760, 130, 0.06]] });
    return K.lp(a, { f: 3400 });
  },
  'food.eat': (K, rnd) => {           // drei kleine Bissen
    const a = K.buf(0.46);
    [0, 0.15, 0.29].forEach((at, i) => {
      hush(K, a, rnd, { at, dur: 0.07, color: 'pink', lp: 1700 - i * 200, attack: 0.004, tau: 0.02, gain: 0.45 });
      K.grains(a, rnd, { n: 4, t0: at, t1: at + 0.05, f0: 900, f1: 2200, d0: 0.003, d1: 0.007, q: 2, gain: 0.2 });
    });
    return K.lp(a, { f: 2600 });
  },
  'ship.put': (K, rnd) => {           // in die Holzkiste gelegt, Deckel klappt
    const a = K.buf(0.36);
    hush(K, a, rnd, { dur: 0.05, color: 'pink', lp: 900, attack: 0.003, tau: 0.015, gain: 0.25 });
    knock(K, a, rnd, 0.01, [[140, 85, 0.55], [330, 45, 0.28], [690, 18, 0.08]], { click: 0.08 });
    knock(K, a, rnd, 0.14, [[180, 50, 0.3], [420, 25, 0.12]], { click: 0.06 });
    return K.lp(a, { f: 2200 });
  },
  'coins': (K, rnd) => {              // drei weiche Münzklänge
    const a = K.buf(0.62);
    [[0, 1568], [0.08, 1865], [0.16, 2093]].forEach(([at, f]) => knock(K, a, rnd, at, [[f, 230, 0.3], [f * 1.5, 120, 0.08], [f * 2.02, 60, 0.03]], { click: 0.05, clickLp: 4000 }));
    return K.lp(a, { f: 4600 });
  },
  'rest': (K) => {                    // Gute Nacht: drei Töne abwärts
    const a = K.buf(1.15);
    [[0, 79], [0.26, 76], [0.52, 72]].forEach(([at, m]) => note(K, a, { f: hz(m), at, dur: 0.6, attack: 0.03, tau: 0.3, gain: 0.4, over: 0.12 }));
    return K.lp(a, { f: 2600 });
  },
  'morning': (K) => {                 // Morgen: helle Folge aufwärts
    const a = K.buf(1.25);
    [[0, 72], [0.12, 76], [0.24, 79], [0.36, 84]].forEach(([at, m]) => note(K, a, { f: hz(m), at, dur: 0.85 - at, attack: 0.012, tau: 0.4, gain: 0.35, over: 0.1 }));
    return K.lp(a, { f: 3600 });
  },
  'thread.hold': (K, rnd) => {        // Glimmerfaden: schimmernder Akkord, der langsam aufgeht
    const a = K.buf(0.85);
    [[69, 0], [76, 0.04], [81, 0.08], [85, 0.12]].forEach(([m, at]) => {
      const b = K.buf(0.8 - at);
      K.osc(b, { f: hz(m), f2: hz(m) * 1.03, glide: 0.4, gain: 1, vib: 0.004, vibF: 5 + m / 20 });
      K.env(b, [[0, 0.01], [0.16, 1], [0.45, 0.5], [0.8 - at, 0.01]]);
      K.mix(a, b, { at, gain: 0.18 });
    });
    hush(K, a, rnd, { dur: 0.7, color: 'white', bp: 3800, q: 1.5, attack: 0.15, tau: 0.2, gain: 0.03 });
    return K.lp(a, { f: 4200 });
  },
  'thread.release': (K) => {          // Faden löst sich: Schimmer gleitet abwärts
    const a = K.buf(0.6);
    [[81, 0], [76, 0.05], [69, 0.1]].forEach(([m, at]) => note(K, a, { f: hz(m), f2: hz(m) * 0.84, at, dur: 0.45, attack: 0.02, tau: 0.16, gain: 0.25 }));
    return K.lp(a, { f: 3600 });
  },
  'gesture': (K) => {                 // freundliches „pling-pling“
    const a = K.buf(0.48);
    note(K, a, { f: hz(81), dur: 0.4, attack: 0.005, tau: 0.14, gain: 0.35, over: 0.1 });
    note(K, a, { f: hz(88), at: 0.09, dur: 0.38, attack: 0.005, tau: 0.14, gain: 0.3, over: 0.08 });
    return K.lp(a, { f: 3800 });
  },
  'reject': (K) => {                  // sanftes, tiefes „bup-bup“, nie schrill
    const a = K.buf(0.32);
    note(K, a, { f: 247, f2: 233, dur: 0.1, attack: 0.006, tau: 0.04, gain: 0.5, over: 0.15 });
    note(K, a, { f: 208, f2: 196, at: 0.13, dur: 0.14, attack: 0.006, tau: 0.05, gain: 0.5, over: 0.15 });
    return K.lp(a, { f: 1600 });
  },
  'ui.tap': (K, rnd) => {             // leises Tippen
    const a = K.buf(0.07);
    note(K, a, { f: 1150, f2: 900, dur: 0.05, attack: 0.002, tau: 0.012, gain: 0.5 });
    hush(K, a, rnd, { dur: 0.01, color: 'white', lp: 3000, attack: 0.001, tau: 0.003, gain: 0.1 });
    return a;
  },
  'step': (K, rnd) => {               // Schritt auf Gras
    const a = K.buf(0.11);
    hush(K, a, rnd, { dur: 0.1, color: 'brown', lp: 700, attack: 0.004, tau: 0.025, gain: 0.5 });
    note(K, a, { f: 90, f2: 62, dur: 0.05, attack: 0.002, tau: 0.018, gain: 0.35 });
    return a;
  },
  'rain': (K, rnd) => {               // Regen: weiches Rauschen und Tropfen, nahtlose Schleife
    const L = 4, X = 0.35, a = K.buf(L + X);
    const b = K.noise(K.buf(L + X), rnd, 'pink');
    K.hp(b, { f: 450 }); K.lp(b, { f: 4200 });
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    const lo = K.noise(K.buf(L + X), rnd, 'brown');
    K.lp(lo, { f: 280 });
    K.mix(a, K.norm(lo, 1), { gain: 0.2 });
    K.grains(a, rnd, { n: 70, t0: 0, t1: L + X - 0.01, f0: 1400, f1: 4200, d0: 0.002, d1: 0.006, q: 3, gain: 0.35 });
    return loopify(K, K.lp(a, { f: 5000 }), X);
  },
  'water': (K, rnd) => {              // Bach: gurgelndes Rauschen mit Blasen, nahtlose Schleife
    const L = 4, X = 0.35, a = K.buf(L + X);
    const b = K.noise(K.buf(L + X), rnd, 'pink');
    K.bp(b, { f: 650, q: 0.6 });
    for (let i = 0; i < b.length; i++) b[i] *= 0.75 + 0.25 * Math.sin((2 * Math.PI * 0.5 * i) / K.SR);
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    for (let i = 0; i < 46; i++) {
      const at = rnd() * (L + X - 0.06), f = 380 + rnd() * 700;
      note(K, a, { f, f2: f * 1.5, at, dur: 0.05, attack: 0.003, tau: 0.014, gain: 0.1 + rnd() * 0.08 });
    }
    return loopify(K, K.lp(a, { f: 3000 }), X);
  },

  // ---------- 7T · Dorf ----------
  'village.talk': (K) => {            // Gespräch: zwei gemurmelte Silben „hm-hm?“, die zweite fragt nach oben
    const a = K.buf(0.5);
    shaped(K, a, { f: 196, f2: 220, dur: 0.15, vib: 0.01, vibF: 7, pts: [[0, 0], [0.025, 1], [0.11, 0.7], [0.15, 0]], lp: 1000, formant: 650, fq: 2, gain: 0.5 });
    shaped(K, a, { at: 0.2, f: 208, f2: 262, dur: 0.24, vib: 0.012, vibF: 6, pts: [[0, 0], [0.03, 1], [0.17, 0.65], [0.24, 0]], lp: 1100, formant: 720, fq: 2, gain: 0.5 });
    return K.lp(a, { f: 2200 });
  },
  'shop.buy': (K, rnd) => {           // Kauf: zwei Münzen in die Hand, Beutel plumpst, das Ladenglöckchen
    const a = K.buf(0.78);
    knock(K, a, rnd, 0, [[1318, 150, 0.24], [1977, 70, 0.06]], { click: 0.05, clickLp: 3500 });
    knock(K, a, rnd, 0.07, [[1480, 150, 0.22], [2220, 70, 0.05]], { click: 0.05, clickLp: 3500 });
    hush(K, a, rnd, { at: 0.16, dur: 0.09, color: 'brown', lp: 520, attack: 0.004, tau: 0.03, gain: 0.4 });
    K.modal(a, { at: 0.25, modes: [[988, 260, 0.3], [2470, 90, 0.05]] });
    return K.lp(a, { f: 3800 });
  },
  'village.gift': (K, rnd) => {       // Geschenk: Papier raschelt, dann eine warme große Terz aufwärts
    const a = K.buf(0.98);
    hush(K, a, rnd, { dur: 0.18, color: 'pink', bp: 2200, q: 0.8, attack: 0.01, tau: 0.06, gain: 0.22 });
    K.grains(a, rnd, { n: 10, t0: 0, t1: 0.16, f0: 1600, f1: 3200, d0: 0.003, d1: 0.008, q: 2, gain: 0.2 });
    note(K, a, { f: hz(67), at: 0.18, dur: 0.75, attack: 0.012, tau: 0.28, gain: 0.35, over: 0.14 });
    note(K, a, { f: hz(71), at: 0.33, dur: 0.62, attack: 0.012, tau: 0.28, gain: 0.35, over: 0.14 });
    return K.lp(a, { f: 3200 });
  },
  'village.quest': (K, rnd) => {      // Auftrag: die Feder kratzt zweimal, drei Töne steigen um eine Quarte
    const a = K.buf(1.02);
    hush(K, a, rnd, { dur: 0.08, color: 'white', bp: 2800, q: 2, attack: 0.005, tau: 0.03, gain: 0.16 });
    hush(K, a, rnd, { at: 0.1, dur: 0.07, color: 'white', bp: 3200, q: 2, attack: 0.005, tau: 0.025, gain: 0.13 });
    [[0.2, 62], [0.34, 67], [0.48, 69]].forEach(([at, m]) => K.modal(a, { at, modes: [[hz(m), 380, 0.3], [hz(m) * 2, 150, 0.08], [hz(m) * 3, 70, 0.025]] }));
    return K.lp(a, { f: 3400 });
  },
  'village.festival': (K, rnd) => {   // Fest: Schellenkranz, vier gezupfte Töne aufwärts und ein Schlussakkord
    const a = K.buf(1.25);
    for (const at of [0, 0.14, 0.28, 0.42]) hush(K, a, rnd, { at, dur: 0.08, color: 'white', bp: 3600, q: 1.4, attack: 0.002, tau: 0.03, gain: 0.12 });
    [[0, 65], [0.1, 69], [0.2, 72], [0.3, 77]].forEach(([at, m]) => K.pluck(a, rnd, { at, f: hz(m), tau: 0.35, bright: 0.45, gain: 0.35 }));
    for (const m of [65, 69, 72]) K.pluck(a, rnd, { at: 0.45, f: hz(m), tau: 0.55, bright: 0.35, gain: 0.3 });
    return K.lp(a, { f: 3600 });
  },

  // ---------- 7T · Geschichte ----------
  'story.agree': (K, rnd) => {        // Zustimmung: zwei Glimmerglocken im Quintabstand, leiser Schimmer
    const a = K.buf(0.68);
    K.modal(a, { modes: [[hz(76), 300, 0.3], [hz(76) * 2.01, 110, 0.06]] });
    K.modal(a, { at: 0.06, modes: [[hz(83), 280, 0.26], [hz(83) * 2.01, 100, 0.05]] });
    hush(K, a, rnd, { dur: 0.5, color: 'white', bp: 3000, q: 2, attack: 0.05, tau: 0.15, gain: 0.025 });
    return K.lp(a, { f: 4000 });
  },
  'story.step': (K) => {              // Schritt erfüllt: schwebender Dreiklang in A-Dur steigt auf, oben eine helle Glocke
    const a = K.buf(1.08);
    [[69, 0], [73, 0.1], [76, 0.2]].forEach(([m, at]) => {
      const b = K.buf(0.95 - at);
      K.osc(b, { f: hz(m), gain: 1, vib: 0.004, vibF: 5.5 });
      K.osc(b, { f: hz(m) * 2, gain: 0.12 });
      K.env(b, [[0, 0.01], [0.03, 1], [0.35, 0.45], [0.95 - at, 0.01]]);
      K.mix(a, b, { at, gain: 0.26 });
    });
    K.modal(a, { at: 0.32, modes: [[hz(81), 380, 0.22], [hz(81) * 2, 140, 0.05]] });
    return K.lp(a, { f: 3600 });
  },
  'story.chapter': (K) => {           // Kapitel erfüllt: ein Akkord schwillt an, darüber fünf Glocken bis zur Oktave
    const a = K.buf(1.3);
    for (const m of [53, 60, 65, 69]) {
      const b = K.buf(1.28);
      K.osc(b, { f: hz(m) * 0.998, gain: 0.5 });
      K.osc(b, { type: 'triangle', f: hz(m) * 1.002, gain: 0.35, phase: 0.4 });
      K.env(b, [[0, 0.01], [0.3, 1], [0.9, 0.6], [1.28, 0.01]]);
      K.mix(a, b, { gain: 0.12 });
    }
    [[0, 72], [0.12, 77], [0.24, 81], [0.36, 84], [0.48, 89]].forEach(([at, m]) => K.modal(a, { at, modes: [[hz(m), 420, 0.42], [hz(m) * 2.02, 140, 0.1]] }));
    return K.lp(a, { f: 3600 });
  },
  'story.gift': (K, rnd) => {         // Gabe erhalten: Obertöne gleiten aufwärts, dann blüht ein heller Akkord mit Funkeln
    const a = K.buf(1.3);
    const b = K.buf(0.6);
    K.osc(b, { f: 330, f2: 990, glide: 0.55, gain: 0.6 });
    K.osc(b, { f: 660, f2: 1980, glide: 0.55, gain: 0.18 });
    K.env(b, [[0, 0.01], [0.3, 1], [0.6, 0.01]]);
    K.mix(a, b, { gain: 0.3 });
    for (const m of [79, 83, 86, 91]) K.modal(a, { at: 0.5, modes: [[hz(m), 520, 0.16], [hz(m) * 2.01, 160, 0.03]] });
    K.grains(a, rnd, { n: 14, t0: 0.5, t1: 1.1, f0: 2200, f1: 3600, d0: 0.004, d1: 0.01, q: 4, gain: 0.12 });
    return K.lp(a, { f: 4000 });
  },
  'story.strike': (K, rnd) => {       // Wächtertreffer: dumpfer Holzschlag, der Wächter brummt tief zurück
    const a = K.buf(0.56);
    knock(K, a, rnd, 0, [[150, 60, 0.6], [340, 28, 0.3], [760, 10, 0.08]], { click: 0.18, clickLp: 1800 });
    K.modal(a, { at: 0.03, modes: [[98, 260, 0.45], [264, 120, 0.15], [530, 50, 0.05]] });
    hush(K, a, rnd, { dur: 0.12, color: 'brown', lp: 700, attack: 0.002, tau: 0.04, gain: 0.3 });
    return K.lp(a, { f: 1800 });
  },
  'story.solve': (K, rnd) => {        // Rätsel gelöst: Stein mahlt zur Seite, es klickt, zwei helle Töne aufwärts
    const a = K.buf(1.05);
    const g = K.noise(K.buf(0.45), rnd, 'brown');
    K.bp(g, { f: 320, q: 1.2 });
    K.trem(g, { f: 14, depth: 0.5 });
    K.env(g, [[0, 0.01], [0.1, 1], [0.35, 0.7], [0.45, 0.01]]);
    K.mix(a, K.norm(g, 1), { gain: 0.4 });
    knock(K, a, rnd, 0.46, [[620, 30, 0.3], [1400, 10, 0.08]], { click: 0.08 });
    note(K, a, { f: hz(79), at: 0.55, dur: 0.48, attack: 0.006, tau: 0.2, gain: 0.32, over: 0.1 });
    note(K, a, { f: hz(84), at: 0.66, dur: 0.38, attack: 0.006, tau: 0.18, gain: 0.32, over: 0.1 });
    return K.lp(a, { f: 3600 });
  },

  // ---------- 7T · Gaben und Blaupausen ----------
  'gift.form': (K, rnd) => {          // Formstab: vier weiche Klötze stapeln sich rasch aufwärts, ein Summen trägt sie
    const a = K.buf(0.7);
    [330, 392, 466, 554].forEach((f, i) => knock(K, a, rnd, i * 0.07, [[f, 55, 0.45], [f * 2.3, 22, 0.18]], { click: 0.08 }));
    const b = K.buf(0.5);
    K.osc(b, { f: 220, f2: 330, glide: 0.4, gain: 1, vib: 0.006, vibF: 9 });
    K.env(b, [[0, 0.01], [0.15, 1], [0.5, 0.01]]);
    K.mix(a, b, { gain: 0.12 });
    return K.lp(a, { f: 2800 });
  },
  'gift.water': (K, rnd) => {         // Wasserform: Blasen steigen glucksend auf, dann ein kleiner Platscher
    const a = K.buf(0.74);
    for (let i = 0; i < 7; i++) {
      const f = 300 + i * 70 + rnd() * 40;
      note(K, a, { f, f2: f * 1.8, at: i * 0.055 + rnd() * 0.015, dur: 0.06, attack: 0.003, tau: 0.02, gain: 0.3 });
    }
    hush(K, a, rnd, { at: 0.42, dur: 0.3, color: 'pink', bp: 1400, q: 0.7, attack: 0.004, tau: 0.08, gain: 0.35 });
    return K.lp(a, { f: 3000 });
  },
  'gift.stone': (K, rnd) => {         // Steinruf: tiefes Grollen aus dem Boden, Kiesel rieseln
    const a = K.buf(0.82);
    const r = K.noise(K.buf(0.8), rnd, 'brown');
    K.lp(r, { f: 260 });
    K.env(r, [[0, 0.01], [0.12, 1], [0.5, 0.5], [0.8, 0.01]]);
    K.mix(a, K.norm(r, 1), { gain: 0.5 });
    note(K, a, { f: 62, f2: 48, dur: 0.6, attack: 0.03, tau: 0.25, gain: 0.45 });
    K.grains(a, rnd, { n: 10, t0: 0.15, t1: 0.65, f0: 600, f1: 1600, d0: 0.005, d1: 0.012, q: 2, gain: 0.22 });
    return K.lp(a, { f: 1500 });
  },
  'gift.light': (K, rnd) => {         // Lichtsaat: ein Glühen steigt sanft auf, darüber feines Funkeln
    const a = K.buf(0.86);
    const b = K.buf(0.82);
    K.osc(b, { f: 587, f2: 880, glide: 0.5, gain: 1, vib: 0.005, vibF: 6 });
    K.osc(b, { f: 1174, f2: 1760, glide: 0.5, gain: 0.15 });
    K.env(b, [[0, 0.01], [0.2, 1], [0.5, 0.6], [0.82, 0.01]]);
    K.mix(a, b, { gain: 0.3 });
    K.grains(a, rnd, { n: 16, t0: 0.08, t1: 0.7, f0: 2400, f1: 3600, d0: 0.003, d1: 0.008, q: 5, gain: 0.2 });
    return K.lp(a, { f: 4200 });
  },
  'blueprint.copy': (K, rnd) => {     // Blaupause kopieren: ein Abtaster streicht hinauf, zwei Häkchen, Papier legt sich
    const a = K.buf(0.72);
    const s = K.noise(K.buf(0.42), rnd, 'pink');
    K.bp(s, { f: 500, f2: 2600, q: 3 });
    K.env(s, [[0, 0.01], [0.08, 1], [0.34, 0.8], [0.42, 0.01]]);
    K.mix(a, K.norm(s, 1), { gain: 0.3 });
    note(K, a, { f: 1320, at: 0.44, dur: 0.05, attack: 0.002, tau: 0.012, gain: 0.35 });
    note(K, a, { f: 1760, at: 0.52, dur: 0.05, attack: 0.002, tau: 0.012, gain: 0.35 });
    hush(K, a, rnd, { at: 0.58, dur: 0.1, color: 'pink', bp: 1800, q: 0.8, attack: 0.008, tau: 0.03, gain: 0.18 });
    return K.lp(a, { f: 3600 });
  },
  'blueprint.place': (K, rnd) => {    // Blaupause setzen: sechs Klötze purzeln abwärts an ihren Platz, ein Glöckchen schließt
    const a = K.buf(0.96);
    [520, 470, 420, 370, 320, 280].forEach((f, i) => knock(K, a, rnd, i * 0.075, [[f, 45, 0.45], [f * 2.4, 18, 0.12]], { click: 0.08 }));
    K.modal(a, { at: 0.5, modes: [[hz(79), 320, 0.25], [hz(79) * 2, 120, 0.05]] });
    return K.lp(a, { f: 3000 });
  },

  // ---------- 7T · Ballon, Schatzkiste, Inschrift ----------
  'balloon': (K, rnd) => {            // Ballonfahrt: der Brenner faucht auf, Wind, ein Ton hebt sich mit
    const a = K.buf(1.3);
    const r = K.noise(K.buf(1.25), rnd, 'pink');
    K.lp(r, { f: 600, f2: 1100 });
    K.env(r, [[0, 0.01], [0.25, 1], [0.6, 0.7], [1.25, 0.01]]);
    K.mix(a, K.norm(r, 1), { gain: 0.42 });
    const t = K.buf(1.1);
    K.osc(t, { f: 196, f2: 294, glide: 1, gain: 1, vib: 0.004, vibF: 4 });
    K.osc(t, { type: 'triangle', f: 392, f2: 588, glide: 1, gain: 0.2 });
    K.env(t, [[0, 0.01], [0.4, 1], [1.1, 0.01]]);
    K.mix(a, t, { at: 0.15, gain: 0.22 });
    return K.lp(a, { f: 2400 });
  },
  'cache.open': (K, rnd) => {         // Schatzkiste: der Deckel knarrt auf, fällt zurück, darin klimpert es
    const a = K.buf(1.02);
    shaped(K, a, { f: 130, f2: 190, dur: 0.3, type: 'sawtooth', vib: 0.08, vibF: 22, pts: [[0, 0], [0.04, 0.8], [0.25, 0.6], [0.3, 0]], lp: 1100, formant: 800, fq: 3, gain: 0.3 });
    knock(K, a, rnd, 0.32, [[150, 70, 0.5], [360, 30, 0.2]], { click: 0.08 });
    [[0.42, 1568], [0.5, 2093], [0.57, 1865], [0.66, 2637]].forEach(([at, f]) => knock(K, a, rnd, at, [[f, 200, 0.18], [f * 1.5, 90, 0.05]], { click: 0.03, clickLp: 4000 }));
    return K.lp(a, { f: 4000 });
  },
  'lore.read': (K, rnd) => {          // Inschrift: ein Hauch aus dem Stein, eine alte leere Quinte summt, eine ferne Glocke
    const a = K.buf(1.12);
    hush(K, a, rnd, { dur: 0.95, color: 'pink', bp: 1100, q: 1.2, attack: 0.25, tau: 0.4, gain: 0.18 });
    const b = K.buf(1.08);
    K.osc(b, { f: 110, gain: 0.6, vib: 0.003, vibF: 3 });
    K.osc(b, { f: 165, gain: 0.45, vib: 0.003, vibF: 3.4 });
    K.osc(b, { type: 'triangle', f: 220, gain: 0.2 });
    K.env(b, [[0, 0.01], [0.3, 1], [0.75, 0.7], [1.08, 0.01]]);
    K.mix(a, b, { gain: 0.35 });
    K.modal(a, { at: 0.35, modes: [[hz(81), 500, 0.08], [hz(81) * 2.76, 150, 0.02]] });
    return K.lp(a, { f: 2600 });
  },

  // ---------- 7A · 7K Gefahr und Kampf ----------
  'combat.hit': (K, rnd) => {         // Schlag: ein kurzes Zischen durch die Luft, dann ein weicher, gedämpfter Puff
    const a = K.buf(0.34);
    const w = K.noise(K.buf(0.16), rnd, 'pink');
    K.bp(w, { f: 500, f2: 1700, q: 2.2 });
    K.env(w, [[0, 0.01], [0.1, 1], [0.16, 0.01]]);
    K.mix(a, K.norm(w, 1), { gain: 0.4 });
    knock(K, a, rnd, 0.13, [[170, 50, 0.5], [390, 20, 0.18]], { click: 0.1, clickLp: 1600 });
    hush(K, a, rnd, { at: 0.13, dur: 0.12, color: 'brown', lp: 900, attack: 0.002, tau: 0.035, gain: 0.3 });
    return K.lp(a, { f: 2600 });
  },
  'combat.dispel': (K, rnd) => {      // Ein Schatten löst sich auf: ein Hauch verweht abwärts, ein Funke klingt hell nach
    const a = K.buf(0.92);
    const w = K.noise(K.buf(0.6), rnd, 'pink');
    K.bp(w, { f: 1400, f2: 420, q: 1.6 });
    K.env(w, [[0, 0.01], [0.06, 1], [0.6, 0.01]]);
    K.mix(a, K.norm(w, 1), { gain: 0.3 });
    knock(K, a, rnd, 0, [[180, 45, 0.35]], { click: 0.08, clickLp: 1400 });
    K.modal(a, { at: 0.3, modes: [[hz(88), 340, 0.2], [hz(88) * 2.01, 120, 0.05]] });
    K.grains(a, rnd, { n: 9, t0: 0.32, t1: 0.75, f0: 2200, f1: 3400, d0: 0.003, d1: 0.008, q: 5, gain: 0.12 });
    return K.lp(a, { f: 3800 });
  },
  'combat.touch': (K, rnd) => {       // Berührt: ein kühler Hauch schwillt an, ein tiefer, fragender Ton sinkt
    const a = K.buf(0.74);
    hush(K, a, rnd, { dur: 0.68, color: 'brown', bp: 380, q: 1.1, attack: 0.12, tau: 0.22, gain: 0.45 });
    note(K, a, { f: hz(57), f2: hz(52), dur: 0.62, attack: 0.05, tau: 0.26, gain: 0.35, vib: 0.01, vibF: 5 });
    return K.lp(a, { f: 1400 });
  },
  'combat.fall': (K, rnd) => {        // Hingefallen: drei weiche Töne abwärts, dann ein sachter Plumps ins Gras
    const a = K.buf(1.1);
    [[0, 72], [0.18, 69], [0.36, 65]].forEach(([at, m]) => note(K, a, { f: hz(m), at, dur: 0.4, attack: 0.01, tau: 0.16, gain: 0.32, type: 'triangle' }));
    note(K, a, { f: 110, f2: 62, at: 0.62, dur: 0.22, tau: 0.07, attack: 0.003, gain: 0.5 });
    hush(K, a, rnd, { at: 0.62, dur: 0.3, color: 'pink', lp: 1200, attack: 0.004, tau: 0.08, gain: 0.25 });
    return K.lp(a, { f: 2200 });
  },
  'combat.revive': (K, rnd) => {      // Wiederbelebt: der Faden zieht hell aufwärts, ein warmer Dreiklang hebt sie auf
    const a = K.buf(1.12);
    const b = K.buf(0.5);
    K.osc(b, { f: 392, f2: 784, glide: 0.45, gain: 1, vib: 0.004, vibF: 7 });
    K.env(b, [[0, 0.01], [0.3, 1], [0.5, 0.01]]);
    K.mix(a, b, { gain: 0.28 });
    for (const [at, m] of [[0.4, 72], [0.47, 76], [0.54, 79]]) note(K, a, { f: hz(m), at, dur: 0.56, attack: 0.008, tau: 0.22, gain: 0.26, over: 0.1 });
    K.grains(a, rnd, { n: 8, t0: 0.05, t1: 0.45, f0: 1800, f1: 3000, d0: 0.003, d1: 0.007, q: 5, gain: 0.1 });
    return K.lp(a, { f: 3600 });
  },
  'combat.wake': (K, rnd) => {        // Zu Hause aufgewacht: ein Gähnen gleitet hinauf, zwei ruhige Töne wie ein Hofglöckchen
    const a = K.buf(0.86);
    shaped(K, a, { f: 220, f2: 300, dur: 0.36, type: 'triangle', pts: [[0, 0], [0.08, 0.8], [0.26, 1], [0.36, 0]], lp: 900, gain: 0.35 });
    K.modal(a, { at: 0.36, modes: [[hz(76), 300, 0.24], [hz(76) * 2, 110, 0.05]] });
    K.modal(a, { at: 0.52, modes: [[hz(81), 300, 0.24], [hz(81) * 2, 110, 0.05]] });
    return K.lp(a, { f: 3000 });
  },

  // ---------- 7A · 7F Pflanzen und Glimmerwesen ----------
  'farm.fertilize': (K, rnd) => {     // Düngen: krümelige Erde rieselt dumpf, ein satter kleiner Plumps
    const a = K.buf(0.58);
    hush(K, a, rnd, { dur: 0.44, color: 'brown', bp: 700, q: 0.8, attack: 0.02, tau: 0.14, gain: 0.35 });
    K.grains(a, rnd, { n: 14, t0: 0.02, t1: 0.4, f0: 350, f1: 1100, d0: 0.005, d1: 0.012, q: 1.8, gain: 0.4 });
    note(K, a, { f: 140, f2: 90, at: 0.36, dur: 0.16, tau: 0.05, attack: 0.003, gain: 0.4 });
    return K.lp(a, { f: 1800 });
  },
  'pet.adopt': (K, rnd) => {          // Ein Glimmerwesen kommt mit: ein heller Lauf aufwärts, Funkeln, ein freundliches Gurren
    const a = K.buf(1.2);
    [76, 79, 83, 88].forEach((m, i) => note(K, a, { f: hz(m), at: i * 0.09, dur: 0.42, attack: 0.005, tau: 0.16, gain: 0.26, over: 0.08 }));
    K.grains(a, rnd, { n: 12, t0: 0.1, t1: 0.7, f0: 2400, f1: 3600, d0: 0.003, d1: 0.008, q: 5, gain: 0.12 });
    shaped(K, a, { at: 0.6, f: 300, f2: 360, dur: 0.45, type: 'triangle', vib: 0.05, vibF: 18, pts: [[0, 0], [0.06, 1], [0.3, 0.7], [0.45, 0]], lp: 1200, gain: 0.3 });
    return K.lp(a, { f: 3800 });
  },
  'pet.pet': (K, rnd) => {            // Streicheln: ein weiches Schnurren, zwei kleine helle Zirper
    const a = K.buf(0.66);
    const b = K.noise(K.buf(0.5), rnd, 'brown');
    K.lp(b, { f: 320 });
    K.trem(b, { f: 24, depth: 0.8 });
    K.env(b, [[0, 0.01], [0.1, 1], [0.38, 0.8], [0.5, 0.01]]);
    K.mix(a, K.norm(b, 1), { gain: 0.45 });
    note(K, a, { f: 1320, f2: 1600, at: 0.42, dur: 0.07, attack: 0.003, tau: 0.02, gain: 0.22 });
    note(K, a, { f: 1480, f2: 1800, at: 0.52, dur: 0.07, attack: 0.003, tau: 0.02, gain: 0.2 });
    return K.lp(a, { f: 2600 });
  },

  // ---------- Szenen (technik.md 17.7) ----------
  'scene.crash': (K, rnd) => {        // Aufschlag des Ballons: Holz splittert, dumpfer Schlag, Stoff sackt zusammen
    const a = K.buf(2.4);
    note(K, a, { f: 92, f2: 38, dur: 0.6, tau: 0.16, attack: 0.002, gain: 0.95 });
    hush(K, a, rnd, { dur: 0.5, color: 'brown', lp: 900, attack: 0.002, tau: 0.13, gain: 0.7 });
    for (const [at, f] of [[0.03, 310], [0.11, 240], [0.2, 420], [0.34, 200], [0.52, 290]]) knock(K, a, rnd, at, [[f, 46, 0.34], [f * 2.3, 24, 0.16]], { click: 0.16 });
    K.grains(a, rnd, { n: 26, t0: 0.05, t1: 0.9, f0: 400, f1: 1700, d0: 0.004, d1: 0.014, q: 2, gain: 0.3 });
    hush(K, a, rnd, { at: 0.55, dur: 1.7, color: 'pink', bp: 620, q: 0.6, attack: 0.35, tau: 0.5, gain: 0.3 });
    return K.lp(a, { f: 3000 });
  },
  'scene.shatter': (K, rnd) => {      // Der Glimmstein zerspringt: heller Riss, gläserner Schauer, ein Ton bleibt stehen
    const a = K.buf(2.6);
    hush(K, a, rnd, { dur: 0.09, color: 'white', lp: 5200, attack: 0.001, tau: 0.02, gain: 0.5 });
    note(K, a, { f: 180, f2: 70, dur: 0.35, tau: 0.09, attack: 0.002, gain: 0.5 });
    [[0, 88], [0.04, 95], [0.09, 91], [0.15, 98], [0.23, 86], [0.33, 93]].forEach(([at, m]) => K.modal(a, { at, modes: [[hz(m), 420, 0.17], [hz(m) * 2.76, 160, 0.06]] }));
    K.grains(a, rnd, { n: 40, t0: 0.02, t1: 1.3, f0: 2400, f1: 5200, d0: 0.003, d1: 0.01, q: 7, gain: 0.2 });
    note(K, a, { f: hz(76), at: 0.35, dur: 2.1, attack: 0.3, tau: 0.7, gain: 0.14, vib: 0.004, vibF: 5 });
    return K.lp(a, { f: 6200 });
  },
  'scene.deepbell': (K, rnd) => {     // Glocke unter Wasser: tief, weich, wabernd, ein paar Blasen
    const a = K.buf(4.6);
    K.modal(a, { modes: [[131, 2100, 0.6], [262.5, 1300, 0.28], [313, 900, 0.2], [392, 700, 0.12], [525, 420, 0.07]] });
    K.trem(a, { f: 1.7, depth: 0.32 });
    hush(K, a, rnd, { dur: 1.6, color: 'brown', lp: 380, attack: 0.12, tau: 0.5, gain: 0.16 });
    for (const [at, f] of [[0.5, 420], [0.62, 520], [0.71, 610], [1.9, 460], [2.0, 580]]) note(K, a, { f, f2: f * 1.7, at, dur: 0.09, attack: 0.008, tau: 0.03, gain: 0.08 });
    return K.lp(a, { f: 760 });
  },
  'scene.bell': (K, rnd) => {         // Dorfglocke: ein warmer Schlag mit langem Nachklang
    const a = K.buf(3.8);
    K.modal(a, { modes: [[294, 1700, 0.34], [587, 1300, 0.4], [699, 900, 0.2], [881, 700, 0.17], [1175, 480, 0.12], [1760, 240, 0.05]] });
    hush(K, a, rnd, { dur: 0.05, color: 'white', bp: 2100, attack: 0.001, tau: 0.012, gain: 0.16 });
    return K.lp(a, { f: 3600 });
  },
  'scene.birds': (K, rnd) => {        // Vogelrufe: drei Sänger, kurz und weich versetzt
    const a = K.buf(3.2), chirp = (at, f, f2, dur, gain) => shaped(K, a, { at, f, f2, dur, type: 'sine', vib: 0.03, vibF: 32, pts: [[0, 0], [dur * 0.25, 1], [dur * 0.7, 0.7], [dur, 0]], lp: 6000, gain });
    for (const t of [0, 1.55]) { chirp(t, 2300, 3100, 0.13, 0.3); chirp(t + 0.18, 2500, 3300, 0.11, 0.28); chirp(t + 0.34, 3300, 2400, 0.2, 0.3); }
    for (let i = 0; i < 6; i++) chirp(0.8 + i * 0.09, 3900 - i * 60, 3500 - i * 60, 0.06, 0.15);
    chirp(1.05, 1750, 1500, 0.3, 0.2); chirp(2.35, 1750, 1420, 0.36, 0.2);
    void rnd;
    return K.lp(a, { f: 5600 });
  },
  'scene.rock': (K, rnd) => {         // Rollender Fels: tiefes Grollen, Brocken poltern hinterher
    const a = K.buf(3), b = K.noise(K.buf(3), rnd, 'brown');
    K.lp(b, { f: 210 });
    K.trem(b, { f: 6.3, depth: 0.45 });
    K.env(b, [[0, 0.01], [0.5, 0.9], [1.6, 1], [3, 0.01]]);
    K.mix(a, K.norm(b, 1), { gain: 0.75 });
    for (const [at, f] of [[0.35, 105], [0.75, 88], [1.05, 122], [1.45, 78], [1.7, 110], [2.1, 92], [2.35, 130]]) knock(K, a, rnd, at, [[f, 85, 0.4], [f * 2.7, 34, 0.14]], { click: 0.05, clickLp: 1100 });
    K.grains(a, rnd, { n: 40, t0: 0.4, t1: 2.8, f0: 260, f1: 1100, d0: 0.006, d1: 0.02, q: 1.6, gain: 0.24 });
    return K.lp(a, { f: 1500 });
  },
  'scene.storm': (K, rnd) => {        // Sturm: zwei Böen, die auf- und abschwellen, fernes Pfeifen
    const a = K.buf(5.2);
    for (const [at, dur, f, f2, gain] of [[0, 3.1, 320, 900, 0.8], [1.9, 3.2, 420, 1150, 0.9]]) {
      const b = K.noise(K.buf(dur), rnd, 'pink');
      K.bp(b, { f, f2, q: 0.9 });
      K.env(b, [[0, 0.01], [dur * 0.45, 1], [dur * 0.65, 0.75], [dur, 0.01]]);
      K.mix(a, K.norm(b, 1), { at, gain });
    }
    shaped(K, a, { at: 0.8, f: 520, f2: 760, dur: 1.6, type: 'sine', vib: 0.02, vibF: 4, pts: [[0, 0], [0.8, 1], [1.6, 0]], lp: 1500, gain: 0.07 });
    shaped(K, a, { at: 2.7, f: 610, f2: 480, dur: 1.9, type: 'sine', vib: 0.02, vibF: 3.4, pts: [[0, 0], [0.7, 1], [1.9, 0]], lp: 1500, gain: 0.08 });
    return K.lp(a, { f: 2400 });
  },
  // ---------- Wächterkampf (W2) ----------
  'guardian.warn': (K, rnd) => {      // Er holt aus: ein tiefes Knarren steigt an, zwei leise Töne warnen
    const a = K.buf(1.1), g = K.noise(K.buf(0.95), rnd, 'brown');
    K.bp(g, { f: 240, q: 1.3 });
    K.trem(g, { f: 11, depth: 0.45 });
    K.env(g, [[0, 0.01], [0.6, 0.8], [0.85, 1], [0.95, 0.01]]);
    K.mix(a, K.norm(g, 1), { gain: 0.4 });
    note(K, a, { f: hz(45), f2: hz(52), dur: 0.95, attack: 0.2, tau: 0.6, gain: 0.4, type: 'triangle' });
    for (const at of [0.1, 0.42]) note(K, a, { f: hz(69), at, dur: 0.24, attack: 0.01, tau: 0.09, gain: 0.2 });
    return K.lp(a, { f: 1600 });
  },
  'guardian.slam': (K, rnd) => {      // Einschlag: ein satter, weicher Stoß in den Boden, Erde rieselt nach
    const a = K.buf(0.9);
    note(K, a, { f: 96, f2: 44, dur: 0.4, attack: 0.003, tau: 0.13, gain: 0.8 });
    hush(K, a, rnd, { dur: 0.4, color: 'brown', lp: 620, lp2: 180, attack: 0.004, tau: 0.12, gain: 0.6 });
    K.grains(a, rnd, { n: 12, t0: 0.16, t1: 0.7, f0: 500, f1: 1100, d0: 0.004, d1: 0.012, q: 3, gain: 0.12 });
    return K.lp(a, { f: 1500 });
  },
  'guardian.open': (K) => {           // Sein Licht liegt frei: drei helle Töne aufwärts, klar und kurz
    const a = K.buf(0.9);
    [[0, 76], [0.09, 81], [0.18, 88]].forEach(([at, m]) => K.modal(a, { at, modes: [[hz(m), 340, 0.34], [hz(m) * 2.01, 110, 0.07]] }));
    return K.lp(a, { f: 3800 });
  },
  thunder: (K, rnd) => {              // Donner: kurzer dumpfer Anschlag, dann rollt er in drei Wellen aus
    const a = K.buf(2.8);
    hush(K, a, rnd, { dur: 0.45, color: 'brown', lp: 420, lp2: 130, attack: 0.012, tau: 0.13, gain: 0.8 });
    for (const [at, dur, lp, gain] of [[0.06, 1.3, 210, 1], [0.6, 1.5, 150, 0.75], [1.25, 1.5, 115, 0.5]]) hush(K, a, rnd, { at, dur, color: 'brown', lp, attack: 0.16, tau: 0.42, gain });
    K.trem(a, { f: 5.1, depth: 0.22 });
    return K.lp(a, { f: 600 });
  },
};
/** Spitzenpegel je Klang nach dem Normieren: leise Bedienklänge, kräftigere Hofklänge, Dauerklänge darunter. */
const LEVEL = {
  'ui.tap': 0.3, 'step': 0.28, 'reject': 0.42, 'farm.sow': 0.42, 'rain': 0.4, 'water': 0.4, 'coins': 0.45, 'rest': 0.42,
  'animal.chicken': 0.4, 'animal.goat': 0.4, 'animal.cow': 0.45, 'animal.sheep': 0.4,          // gehaltene Laute klingen lauter
  'scene.birds': 0.3, 'scene.storm': 0.46,
};
const PEAK = 0.5;

const kernels = new Map();
export function renderSound(name, sampleRate = 48000) {
  const recipe = RECIPES[name];
  if (!recipe) throw new Error(`unbekannter Klang: ${name}`);
  let K = kernels.get(sampleRate);
  if (!K) { K = forge(sampleRate); kernels.set(sampleRate, K); }
  const a = recipe(K, K.rng(seedOf(name)));
  if (!LOOPS.includes(name)) { K.dc(a); K.fade(a, { inT: 0.0015, outT: Math.min(0.02, a.length / sampleRate / 4) }); }
  return K.norm(a, LEVEL[name] ?? PEAK);
}

// ---------- Wiedergabe ----------
const FADE_OUT = 0.03;
/** Kennlinie des Begrenzers über Eingänge −HEADROOM … +HEADROOM (der Eingang wird vorher durch HEADROOM geteilt). */
const HEADROOM = 4;
const LIMIT_CURVE = (() => {
  const n = 2049, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = ((i / (n - 1)) * 2 - 1) * HEADROOM, a = Math.abs(x);
    c[i] = Math.sign(x) * (a <= 0.6 ? a : 0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
  }
  return c;
})();
const clamp01 = (v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const isOffline = (ctx) => typeof ctx?.startRendering === 'function';

export function createSounds({ context = null, tones = null } = {}) {
  const played = Object.fromEntries(SOUNDS.map((n) => [n, 0]));
  const loops = Object.fromEntries(LOOPS.map((n) => [n, { gain: 0, pos: null, voice: null }]));
  const buffers = new Map();
  let ctx = null, own = false, out = null, master = null, running = false, disposed = false;
  let volume = 1, listener = null, yaw = 0, voices = [], silent = 0, evicted = 0, direct = 0, nextId = 1;
  let stock = [];                                                          // Bestellungen des Vorrats

  const now = () => ctx?.currentTime ?? 0;
  const rate = () => ctx.sampleRate || 48000;
  function keep(name, data) {
    const b = ctx.createBuffer(1, data.length, rate());
    b.getChannelData(0).set(data);
    buffers.set(name, b);
    return b;
  }
  function bufferOf(name) {
    const b = buffers.get(name);
    if (b) return b;
    direct += 1;
    return keep(name, renderSound(name, rate()));
  }
  /** Rechnet alle Klänge vor, hinter Musik und Stimmen. */
  function prepare() {
    if (!tones || isOffline(ctx)) return;
    stock = SOUNDS.filter((name) => !buffers.has(name)).map((name) => tones.ask({ art: 'sound', name, rate: rate() }, 'stock', (data) => {
      if (data && !disposed && !buffers.has(name)) keep(name, data);
    }));
  }
  const prune = () => { const t = now(); voices = voices.filter((v) => v.loop ? !v.stopped : v.end > t); };
  /** Restpegel: Pegel mal verbleibender Anteil der Dauer. Dauerklänge zählen voll und weichen nie. */
  const rest = (v, t) => (v.loop ? Infinity : v.gain * Math.max(0, (v.end - t) / Math.max(1e-6, v.end - v.start)));
  function evict() {
    const t = now();
    let victim = null;
    for (const v of voices) {
      if (v.loop) continue;
      if (!victim || rest(v, t) < rest(victim, t) || (rest(v, t) === rest(victim, t) && v.id < victim.id)) victim = v;
    }
    if (!victim) return false;
    try {
      victim.g.gain.cancelScheduledValues(t);
      victim.g.gain.setValueAtTime(victim.gain, t);
      victim.g.gain.linearRampToValueAtTime(0, t + FADE_OUT);
      victim.src.stop(t + FADE_OUT + 0.005);
    } catch { /* schon beendet */ }
    voices = voices.filter((v) => v !== victim);
    evicted += 1;
    return true;
  }
  function chain(name, gain, pan, loop) {
    const src = ctx.createBufferSource();
    src.buffer = bufferOf(name);
    src.loop = loop;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    let p = null;
    if (typeof ctx.createStereoPanner === 'function') { p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(master); }
    else g.connect(master);
    src.onended = () => { try { src.disconnect(); g.disconnect(); p?.disconnect(); } catch { /* egal */ } };
    return { src, g, p };
  }
  function startLoop(name) {
    const L = loops[name];
    const { gain, pan } = spatial(L.pos, listener, yaw);
    const t = now(), target = L.gain * gain;
    const { src, g, p } = chain(name, 0, pan, true);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(target, t + 0.5);
    src.start(t);
    L.voice = { id: nextId++, name, loop: true, start: t, end: Infinity, gain: target, src, g, p, stopped: false };
    voices.push(L.voice);
  }
  function updateLoop(name) {
    const L = loops[name];
    if (!running) return;
    const v = L.voice;
    if (L.gain <= 0) {
      if (v) {
        const t = now();
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setValueAtTime(v.gain, t);
        v.g.gain.linearRampToValueAtTime(0, t + 0.5);
        try { v.src.stop(t + 0.55); } catch { /* egal */ }
        v.stopped = true;
        L.voice = null;
      }
      return;
    }
    if (!v) { prune(); if (voices.length >= MAX_VOICES) evict(); startLoop(name); return; }
    const { gain, pan } = spatial(L.pos, listener, yaw), t = now();
    v.gain = L.gain * gain;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(v.gain, t, 0.15);
    if (v.p) v.p.pan.setTargetAtTime(pan, t, 0.15);
  }

  function resume() {
    if (disposed) return false;
    if (running) return true;
    if (!ctx) {
      const given = typeof context === 'function' ? context() : context;
      if (given) ctx = given;
      else {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        own = true;
      }
    }
    master = ctx.createGain();
    master.gain.value = volume;
    if (typeof ctx.createWaveShaper === 'function') {                      // Begrenzer: unter 0,6 unverändert, darüber weich bis 0,98
      out = ctx.createGain();
      out.gain.value = 1 / HEADROOM;
      const shaper = ctx.createWaveShaper();
      shaper.curve = LIMIT_CURVE;
      master.connect(out);
      out.connect(shaper);
      shaper.connect(ctx.destination);
      out.shaper = shaper;
    } else master.connect(ctx.destination);
    if (ctx.state === 'suspended' && !isOffline(ctx) && typeof ctx.resume === 'function') {
      try { const p = ctx.resume(); p?.catch?.(() => {}); } catch { /* egal */ }
    }
    running = true;
    for (const name of LOOPS) if (loops[name].gain > 0) updateLoop(name);
    prepare();
    return true;
  }

  function play(name, { pos = null, gain = 1 } = {}) {
    if (disposed || !SOUNDS.includes(name)) return false;
    const g0 = clamp01(gain);
    if (LOOPS.includes(name)) {
      if (g0 > 0) played[name] += 1;
      loops[name].gain = g0;
      loops[name].pos = Array.isArray(pos) ? pos.slice(0, 3) : null;
      updateLoop(name);
      return true;
    }
    played[name] += 1;
    const sp = spatial(pos, listener, yaw), level = g0 * sp.gain;
    if (!running || volume <= 0 || level <= 0.001 || isHeld(ctx)) { silent += 1; return true; }
    prune();
    if (voices.length >= MAX_VOICES) evict();
    const t = now();
    const { src, g, p } = chain(name, level, sp.pan, false);
    src.start(t);
    const dur = src.buffer.duration ?? src.buffer.length / (src.buffer.sampleRate || 48000);
    voices.push({ id: nextId++, name, loop: false, start: t, end: t + dur, gain: level, src, g, p });
    return true;
  }

  function setListener(pos, yawNew = 0) {
    listener = Array.isArray(pos) && pos.length >= 3 && pos.every(Number.isFinite) ? pos.slice(0, 3) : null;
    yaw = Number.isFinite(yawNew) ? yawNew : 0;
    if (loops.water.voice && loops.water.pos) updateLoop('water');
  }

  function setVolume(v) {
    volume = clamp01(v);
    if (master) { const t = now(); master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(volume, t, 0.03); }
  }

  function stats() {
    prune();
    const total = Object.values(played).reduce((s, n) => s + n, 0);
    return {
      running, played: { ...played }, voices: voices.length, total, silent, evicted,
      loops: Object.fromEntries(LOOPS.map((n) => [n, loops[n].gain])), volume, max: MAX_VOICES,
      ready: buffers.size, direct,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const v of voices) { try { v.src.stop(); } catch { /* egal */ } try { v.src.disconnect(); v.g.disconnect(); v.p?.disconnect(); } catch { /* egal */ } }
    voices = [];
    for (const ticket of stock) tones.cancel(ticket);
    for (const n of LOOPS) { loops[n].voice = null; loops[n].gain = 0; }
    try { master?.disconnect(); out?.disconnect(); out?.shaper?.disconnect(); } catch { /* egal */ }
    if (own && ctx && typeof ctx.close === 'function') { try { ctx.close()?.catch?.(() => {}); } catch { /* egal */ } }
    running = false;
    ctx = null;
    buffers.clear();
  }

  return { resume, play, setListener, setVolume, stats, dispose };
}
