// item-info.js — Glimmertal: ein kurzer Satz zu jedem Ding, überall derselbe (Laden, Versandkiste, Kochfenster, Inventar).
// Eigentümer: Bedienung (U). Vertrag: technik.md 11.8. Rein, kennt weder DOM noch Sitzung.
//
// itemInfo(itemId, { day, records, stalls, actorId }) → { text, state, use }
//   text    der Satz, '' wenn es nichts zu sagen gibt
//   use     wozu es sonst gut ist: 'Zutat für Brot, Kuchen und 3 weitere · Verkauf: 12 Münzen', '' wenn zu nichts. Das Inventar
//           zeigt text und use zusammen (infoLine), Laden, Versandkiste und Kochfenster nur text.
//   state   nur bei Saat: 'ok' (heute säen, bei täglichem Gießen wird sie reif) · 'late' (säbar, wird aber nicht mehr reif)
//           · 'off' (falsche Jahreszeit, oder Glimmersaat vor dem Finale). Sonst null.
//           Bei Tieren 'full', wenn auf dem Hof kein Platz frei ist (der Laden zeigt es rot).
//   day     Spieltag, für den der Satz gilt (an der Versandkiste morgen, denn dann kommt die Ware). Ohne day bleibt Saat ohne Satz.
//   records bestätigte Datensätze (Finale, Glimmerwesen)
//   actorId die Figur, die liest. Ohne sie fehlt der Satz zu den Glimmerwesen an der Glimmerbeersaat.
//   stalls  freie Plätze an allen Trögen (content/farm.js · freeStalls). Ohne stalls bleiben Tiere ohne Satz.
// infoLine(itemId, stand) → text und use in einer Zeile
// Gerechnet wird use aus RECIPES und sell. Neue Rezepte und Gegenstände brauchen hier keinen eigenen Text.
// oreText(blockId) → 'Dafür braucht ihr eine Kupferspitzhacke.' zu einem Erz, das block.remove mit no_tool ablehnt, sonst ''
// recipeNewsText([recipeId…]) → 'Neues Rezept: Apfelkuchen' · 'Neue Rezepte: Apfelkuchen und Kirschkuchen' · ohne Rezept ''
// searchHit(suche, [name…]) → true, wenn jedes Wort der Suche in einem der Namen steht, ohne Rücksicht auf Groß- und
//           Kleinschreibung und Umlaute: „mohre“, „MÖHRE“ und „moehre“ finden Möhren. Leere Suche trifft alles.
// SEASON_NAME · seasonSpan([season…], im = false) → 'Frühling' · 'Frühling und Sommer' · 'Frühling bis Herbst' · 'Das ganze Jahr'
//           im: 'im Herbst' · 'im Frühling und Sommer' · 'von Frühling bis Herbst' · 'das ganze Jahr'

import { cropOfSeed, finaleDone, GLIMMER_FRUIT, ripensFrom, sowSeasons } from '../content/farm.js';
import { itemDef } from '../content/items.js';
import { BUFF_NAME, ORE_NEEDS, RECIPES, TOOLS, recipeOf } from '../content/recipes.js';
import { calendarOf } from '../sim/clock.js';
import { seeksPet } from '../sim/farm.js';

export const SEASON_NAME = Object.freeze({ spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' });
export function seasonSpan(seasons, im = false) {
  const names = seasons.map((s) => SEASON_NAME[s]);
  if (names.length > 3) return im ? 'das ganze Jahr' : 'Das ganze Jahr';
  if (names.length > 2) return `${im ? 'von ' : ''}${names[0]} bis ${names.at(-1)}`;
  return `${im ? 'im ' : ''}${names.join(' und ')}`;
}

/** Dauer einer Stärke in Minuten, halbe als „2½“ (1.200 Schritte sind eine Minute). */
function minutes(ticks) {
  const half = Math.max(1, Math.round(ticks / 600));
  return half === 2 ? '1 Minute' : `${half > 1 ? Math.floor(half / 2) : ''}${half % 2 ? '½' : ''} ${half < 2 ? 'Minute' : 'Minuten'}`;
}

/** Wovon die Glimmerbeersaat noch erzählt, solange die Figur kein eigenes Glimmerwesen hat (H16). */
const FABIUS = 'Fabius sagt: „Lasst eine stehen und kommt nachts wieder. Aber leise.“';
function seedInfo(crop, day, records, actorId) {
  if (!Number.isSafeInteger(day) || day < 1) return { text: '', state: null };
  if (crop.glimmer && !finaleDone(records)) return { text: 'Keimt erst, wenn das Tal wieder leuchtet.', state: 'off' };
  const now = sowSeasons(crop).includes(calendarOf(day).season);
  if (crop.tree) {
    return { text: `Pflanzen ${seasonSpan(crop.plant, true)} · trägt ${seasonSpan(crop.seasons, true)}, zum ersten Mal nach ${crop.days} gegossenen Tagen`, state: now ? 'ok' : 'off' };
  }
  if (!now) return { text: `Wächst ${seasonSpan(crop.seasons, true)}, nicht jetzt.`, state: 'off' };
  const base = `${seasonSpan(crop.seasons)} · reif nach ${crop.days} Tagen`;
  if (!ripensFrom(crop, day)) return { text: `${base}. Dafür ist es zu spät, sie würde nicht mehr reif.`, state: 'late' };
  const text = crop.regrow ? `${base}, dann alle ${crop.regrow} Tage` : base;
  return { text: crop.produce === GLIMMER_FRUIT && seeksPet(records, actorId) ? `${text}. ${FABIUS}` : text, state: 'ok' };
}

function foodInfo(def) {
  const buff = def.buff ? `${BUFF_NAME[def.buff.kind]} für ${minutes(def.buff.ticks)}` : '';
  return [def.energy ? `+${def.energy} Energie` : '', buff].filter(Boolean).join(' · ');
}

function animalInfo(stalls) {
  if (!Number.isSafeInteger(stalls)) return { text: '', state: null };
  if (stalls < 1) return { text: 'Bei euch ist kein Platz frei. Baut zuerst einen zweiten Trog.', state: 'full' };
  return { text: `Wohnt am Futtertrog. Bei euch ${stalls === 1 ? 'ist noch 1 Platz' : `sind noch ${stalls} Plätze`} frei.`, state: null };
}

/** Zutat → Namen der Rezepte in der Reihenfolge der Tabelle. */
const USED_IN = new Map();
for (const r of RECIPES) for (const id of Object.keys(r.in)) USED_IN.set(id, [...(USED_IN.get(id) ?? []), r.name]);
function useInfo(itemId, def) {
  const names = USED_IN.get(itemId) ?? [];
  const more = names.length > 3 ? names.length - 2 : 0;
  const list = more ? `${names[0]}, ${names[1]} und ${more} weitere` : listed(names);
  return [list ? `Zutat für ${list}` : '', def?.sell > 0 ? `Verkauf: ${def.sell === 1 ? '1 Münze' : `${def.sell.toLocaleString('de-DE')} Münzen`}` : ''].filter(Boolean).join(' · ');
}

const CAN_POWER = new Map(TOOLS.filter((t) => t.kind === 'can').map((t) => [t.id, t.power]));
export function itemInfo(itemId, { day = null, records = {}, stalls = null, actorId = null } = {}) {
  const crop = cropOfSeed(itemId);
  const def = itemDef(itemId);
  const main = crop ? seedInfo(crop, day, records, actorId) : def?.kind === 'animal' ? animalInfo(stalls)
    : { text: def?.kind === 'food' ? foodInfo(def) : CAN_POWER.has(itemId) ? `Fasst ${CAN_POWER.get(itemId)} Mal Gießen.` : '', state: null };
  return { ...main, use: useInfo(itemId, def) };
}
export function infoLine(itemId, stand) {
  const { text, use } = itemInfo(itemId, stand);
  return [text, use].filter(Boolean).join(/[.“]$/.test(text) ? ' ' : ' · ');
}

/** Welche Spitzhacke ein gewachsenes Erz braucht (Korrekturen H1), '' bei allem anderen. */
export const oreText = (blockId) => (Object.hasOwn(ORE_NEEDS, blockId) ? `Dafür braucht ihr eine ${itemDef(`item.tool.pick.${ORE_NEEDS[blockId]}`).name}.` : '');

const listed = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} und ${names.at(-1)}`);
/** Meldung zu neu verdienten Rezepten (Korrekturen H5). */
export function recipeNewsText(ids) {
  const names = ids.map((id) => recipeOf(id)?.name).filter(Boolean);
  return names.length ? `${names.length > 1 ? 'Neue Rezepte' : 'Neues Rezept'}: ${listed(names)}` : '';
}

const plainText = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
const spelledOut = (s) => plainText(s.toLowerCase().normalize('NFC').replace(/[äöü]/g, (c) => `${plainText(c)}e`));
export function searchHit(query, names) {
  const text = names.flatMap((n) => [plainText(n), spelledOut(n)]).join('\n');
  return plainText(String(query)).split(/\s+/).every((word) => text.includes(word));
}
