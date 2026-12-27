// 2U · Bedienung des Hofs — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2u.test.mjs
// Vertrag: technik.md 11.8. Wie 1k-u.test.mjs ersetzt ein Lade-Haken core/util.js und os/kit.js durch kleine Ersatzmodule, damit
// ui/hud.js und ui/panels.js ohne DOM laden. Geprüft: Herkunft und Kopf, Meldungen zu allen Gründen aus 11.2, Kalender-, Energie-,
// Hinweis- und Morgentexte, Dinge mit Preisen (thingDef), Gruppen des Inventars, reine Teile der Tafeln (Rezepte, Aufträge, Erlös).
// Ersatz für fehlende Nachbarn (F, K): Gegenstände mit sell, buy und energy über den Parameter items.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { APPS, mod } from '../lib.mjs';

const js = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = {
  '/assets/js/core/util.js': js(`export const h = () => { throw new Error('kein DOM'); };
    export const coarse = { matches: false, addEventListener() {} };`),
  '/assets/js/os/kit.js': js('export const style = () => {};'),
};
registerHooks({
  resolve(specifier, context, next) {
    const out = next(specifier, context);
    for (const [end, url] of Object.entries(STUBS)) if (out.url.endsWith(end)) return { url, format: 'module', shortCircuit: true };
    return out;
  },
});

const hud = await import(mod('glimmer/ui/hud.js'));
const panels = await import(mod('glimmer/ui/panels.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { itemDef } = await import(mod('glimmer/content/items.js'));
const { SEASONS, calendarOf } = await import(mod('glimmer/sim/clock.js'));
const { REASONS: SIM_REASONS } = await import(mod('glimmer/sim/actions.js'));

const NEW_REASONS = ['too_early', 'no_energy', 'no_tool', 'no_water', 'not_needed', 'not_ripe', 'wrong_season', 'not_ready', 'no_room',
  'no_station', 'unknown_recipe', 'no_coins', 'not_for_sale', 'full'];        // technik.md 11.2, in dieser Reihenfolge
const WEATHER = ['sun', 'rain', 'storm', 'snow', 'fog'];                      // technik.md 11.3
const STUB = {
  'item.crop.carrot': { id: 'item.crop.carrot', name: 'Möhre', color: [236, 128, 40], kind: 'crop', sell: 12 },
  'item.egg': { id: 'item.egg', name: 'Ei', color: [246, 236, 214], kind: 'product', sell: 15 },
  'item.feed': { id: 'item.feed', name: 'Futter', color: [190, 170, 90], kind: 'feed', buy: 3 },
  'item.food.soup': { id: 'item.food.soup', name: 'Möhrensuppe', color: [232, 120, 50], kind: 'food', energy: 30, sell: 40 },
};
const items = (id) => STUB[id] || itemDef(id);

test('Herkunft: panels.js nur mit erlaubten Importen, Rezepte nur über Parameter; Köpfe nennen 11.8', () => {
  const root = path.join(APPS, 'glimmer');
  const src = fs.readFileSync(path.join(root, 'ui/panels.js'), 'utf8');
  const allowed = ['../../../../../core/util.js', '../../../../kit.js', '../content/items.js', './hud.js', './item-info.js', './item-icons.js', './patch.js'];
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(specs.sort(), [...allowed].sort());
  for (const s of specs) assert.ok(fs.existsSync(path.resolve(path.join(root, 'ui'), s)), s);
  assert.doesNotMatch(src, /recipes\.js['"]/, 'nichts aus content/recipes.js importieren');
  for (const rel of ['ui/panels.js', 'ui/hud.js', 'ui/input.js']) {
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    assert.doesNotMatch(text, /plan\/|\/Users\//, `${rel}: kein Verweis auf plan/ oder ein Benutzerverzeichnis`);
    assert.match(text.split('\n').slice(0, 2).join(' '), /^\/\/ \S+\.js — Glimmertal: .*Eigentümer: Bedienung \(U\)/, `${rel}: Kopfkommentar`);
  }
  for (const rel of ['ui/panels.js', 'ui/hud.js']) assert.match(fs.readFileSync(path.join(root, rel), 'utf8').split('\n').slice(0, 3).join(' '), /Vertrag: technik\.md .*11\.8/, `${rel}: 11.8`);
  assert.doesNotMatch(src, /\b(Math\.random|Date\.now)\b/, 'keine Zufallszahlen und keine Wanduhr');
});

test('Meldungen: jeder Grund aus 11.2 als ein Satz, unterscheidbar, ohne Tastennamen; alle Gründe der Simulation übersetzt', () => {
  const texts = NEW_REASONS.map((c) => hud.reasonText(c));
  for (const [i, c] of NEW_REASONS.entries()) {
    const t = texts[i];
    assert.ok(hud.REASONS[c], `${c}: in REASONS`);
    assert.notEqual(t, c);
    assert.match(t, /^[A-ZÄÖÜ][^.!?]*[.!]$/, `${c}: genau ein Satz („${t}“)`);
    assert.ok(t.length <= 64, `${c}: passt in die Meldung (${t.length} Zeichen)`);
    assert.doesNotMatch(t, /\b(Q|T|E|Taste|Klick)\b/, `${c}: ohne Tastennamen (gilt für Computer und Touch)`);
  }
  assert.equal(new Set(texts).size, NEW_REASONS.length, 'unterscheidbar');
  const keys = Object.keys(hud.REASONS);
  const start = keys.indexOf(NEW_REASONS[0]);
  assert.deepEqual(keys.slice(start, start + NEW_REASONS.length), NEW_REASONS, 'Reihenfolge aus 11.2');
  for (const c of [...SIM_REASONS, ...NEW_REASONS]) assert.notEqual(hud.reasonText(c), c, `${c}: übersetzt`);
  assert.doesNotMatch(hud.reasonText('nothing_there'), /Abbauen/, 'nothing_there gilt seit Phase 2 auch für Bett, Kiste, Trog, Tier, Lieferung');
  assert.equal(hud.reasonText('out_of_reach'), 'Zu weit weg.', 'bisherige Meldungen bleiben');
  assert.equal(hud.reasonText('not_soil'), 'Säen geht nur auf Ackerboden – grab erst Gras um.');
  assert.equal(hud.reasonText('etwas_neues'), 'etwas_neues');
});

test('Datum: Jahreszeiten und Wetter mit Namen, dateText aus calendarOf', () => {
  assert.deepEqual(Object.keys(hud.SEASON_NAME), [...SEASONS]);
  assert.deepEqual(Object.values(hud.SEASON_NAME), ['Frühling', 'Sommer', 'Herbst', 'Winter']);
  assert.deepEqual(Object.keys(hud.WEATHER_NAME), WEATHER);
  for (const w of WEATHER) assert.ok(hud.ICONS[w], `${w}: Zeichen`);
  assert.equal(hud.dateText(calendarOf(3)), '3. Frühling, Jahr 1');
  assert.equal(hud.dateText(calendarOf(15)), '1. Sommer, Jahr 1');
  assert.equal(hud.dateText(calendarOf(56)), '14. Winter, Jahr 1');
  assert.equal(hud.dateText(calendarOf(57)), '1. Frühling, Jahr 2');
  assert.equal(hud.dateText({ season: 'autumn', dayOfSeason: 7 }), '7. Herbst', 'ohne Jahr nur Tag und Jahreszeit');
  for (const bad of [null, {}, { season: 'regen', dayOfSeason: 1, year: 1 }, { season: 'spring', dayOfSeason: 0, year: 1 }, { season: 'spring', dayOfSeason: 1.5 }]) {
    assert.equal(hud.dateText(bad), '', JSON.stringify(bad));
  }
});

test('Energie: Zahl oder { value, max }, begrenzt, unter 20 deutlich', () => {
  assert.equal(hud.LOW_ENERGY, 20);
  assert.deepEqual(hud.energyView({ value: 72, max: 100 }), { value: 72, max: 100, ratio: 0.72, low: false });
  assert.deepEqual(hud.energyView(90), { value: 90, max: 100, ratio: 0.9, low: false });
  assert.equal(hud.energyView({ value: 20, max: 100 }).low, false);
  assert.equal(hud.energyView({ value: 19, max: 100 }).low, true);
  assert.deepEqual(hud.energyView({ value: 140, max: 120 }), { value: 120, max: 120, ratio: 1, low: false });
  assert.deepEqual(hud.energyView({ value: -5, max: 100 }), { value: 0, max: 100, ratio: 0, low: true });
  assert.equal(hud.energyView({ value: 50 }).max, 100, 'ohne max gilt 100');
  for (const bad of [null, undefined, {}, { value: NaN }, 'voll']) assert.equal(hud.energyView(bad), null);
});

test('Hinweis: Taste am Computer, Flächenname bei Touch', () => {
  assert.deepEqual(hud.HINT_NAME, { use: 'Benutzen', break: 'Abbauen', place: 'Setzen' });
  assert.equal(hud.hintKey('use'), 'Q', 'Q aus KEYS.use');
  assert.equal(hud.hintKey('break'), 'Linksklick');
  assert.equal(hud.hintKey('place'), 'Rechtsklick');
  assert.equal(hud.hintKey('jump'), '');
});

test('Morgen: Hinweise zur Energie, eigener Satz bleibt, nach 12 s zu', () => {
  assert.deepEqual(Object.keys(hud.SUMMARY_NOTES), ['late', 'awake', 'exhausted']);
  for (const [k, t] of Object.entries(hud.SUMMARY_NOTES)) {
    assert.equal(hud.noteText(k), t);
    assert.match(t, /^[A-ZÄÖÜ][^.!?]*[.!]$/, k);
  }
  assert.equal(hud.noteText('Ihr habt lange geschlafen.'), 'Ihr habt lange geschlafen.');
  assert.equal(hud.noteText(null), '');
  assert.equal(hud.SUMMARY_TIME, 12000);
});

test('Dinge: thingDef mit Art und Preisen, Blöcke vor Gegenständen, slotDef bleibt wie in 1K', () => {
  const blocks = createBlocks();
  assert.deepEqual(hud.thingDef(blocks, 'block.crate'), { id: 'block.crate', name: 'Versandkiste', color: blocks.list[blocks.index['block.crate']].color, kind: 'block', type: 'block' });
  assert.deepEqual(hud.thingDef(blocks, 'item.food.soup', items), { id: 'item.food.soup', name: 'Möhrensuppe', color: [232, 120, 50], kind: 'item', type: 'food', sell: 40, energy: 30 });
  assert.deepEqual(hud.thingDef(blocks, 'item.feed', items), { id: 'item.feed', name: 'Futter', color: [190, 170, 90], kind: 'item', type: 'feed', buy: 3 });
  assert.equal(hud.thingDef(blocks, 'item.seed.carrot').type, 'seed', 'Vorgabe: itemDef aus content/items.js');
  assert.equal(hud.thingDef(blocks, 'item.tool.can.wood').name, 'Holzkanne');
  for (const bad of ['block.air', 'item.gibt.es.nicht', '', null]) assert.equal(hud.thingDef(blocks, bad, items), null, String(bad));
  assert.deepEqual(Object.keys(hud.slotDef(blocks, 'item.seed.carrot')), ['id', 'name', 'color', 'kind'], 'slotDef unverändert');
});

test('Inventar: Gruppen nach Art in fester Reihenfolge, Reihenfolge innerhalb bleibt, Unbekanntes unter Sonstiges', () => {
  const blocks = createBlocks();
  assert.deepEqual(hud.ITEM_GROUPS.map((g) => g.type), ['block', 'seed', 'crop', 'product', 'feed', 'animal', 'tool', 'material', 'food', 'wear']);
  const ids = ['item.food.soup', 'block.grass', 'item.egg', 'item.seed.carrot', 'block.plank', 'item.crop.carrot', 'item.feed', 'item.tool.hoe.wood', 'x.unbekannt'];
  const groups = hud.groupIds(ids, (id) => hud.thingDef(blocks, id, items));
  assert.deepEqual(groups.map((g) => [g.name, g.ids]), [
    ['Blöcke', ['block.grass', 'block.plank']], ['Saat', ['item.seed.carrot']], ['Ernte', ['item.crop.carrot']], ['Tierprodukte', ['item.egg']],
    ['Futter', ['item.feed']], ['Werkzeuge', ['item.tool.hoe.wood']], ['Gerichte', ['item.food.soup']], ['Sonstiges', ['x.unbekannt']]]);
  assert.deepEqual(hud.groupIds([], () => null), []);
});

test('Tafeln: itemsOf nimmt Datensatz oder Zuordnung, nur ganze Anzahlen über 0', () => {
  assert.deepEqual(panels.itemsOf({ items: { a: 2, b: 0, c: -1, d: 1.7 }, bar: ['a'] }), { a: 2, d: 1 });
  assert.deepEqual(panels.itemsOf({ a: 3 }), { a: 3 });
  assert.deepEqual(panels.itemsOf({ items: {} }), {});
  assert.deepEqual(panels.itemsOf(null), {});
  assert.deepEqual(panels.itemsOf({ bar: [null] }), {}, 'Inventar ohne items');
});

test('Tafeln: recipeCheck zählt, wie oft das Rezept geht (höchstens 20), und was für ein Stück fehlt', () => {
  const soup = { id: 'r.soup', in: { 'item.crop.carrot': 2, 'item.crop.potato': 1 }, out: { 'item.food.soup': 1 } };
  assert.equal(panels.COUNT_MAX, 20);
  assert.deepEqual(panels.recipeCheck(soup, { items: { 'item.crop.carrot': 7, 'item.crop.potato': 2 } }), { max: 2, missing: [] });
  assert.deepEqual(panels.recipeCheck(soup, { items: { 'item.crop.carrot': 1 } }), { max: 0, missing: [{ id: 'item.crop.carrot', n: 1 }, { id: 'item.crop.potato', n: 1 }] });
  assert.deepEqual(panels.recipeCheck(soup, { items: { 'item.crop.carrot': 999, 'item.crop.potato': 999 } }), { max: 20, missing: [] });
  assert.deepEqual(panels.recipeCheck({ id: 'leer', in: {}, out: { x: 1 } }, {}), { max: 20, missing: [] });
});

test('Tafeln: jobState, shipValue und Texte', () => {
  assert.deepEqual(panels.jobState({ recipeId: 'r', ready: 7, today: 5 }), { recipeId: 'r', left: 2, ready: false });
  assert.deepEqual(panels.jobState({ recipeId: 'r', ready: 7, today: 7 }), { recipeId: 'r', left: 0, ready: true });
  assert.deepEqual(panels.jobState({ recipeId: 'r', ready: 7, today: 9 }), { recipeId: 'r', left: 0, ready: true });
  assert.equal(panels.jobState(null), null);
  assert.equal(panels.jobState({ ready: 3 }), null);
  const sell = (id) => items(id)?.sell || 0;
  assert.equal(panels.shipValue({ items: { 'item.crop.carrot': 3, 'item.egg': 2, 'item.feed': 4 } }, sell), 3 * 12 + 2 * 15);
  assert.equal(panels.shipValue({}, sell), 0);
  const name = (id) => items(id)?.name || id;
  assert.equal(panels.listText([{ id: 'item.egg', n: 1 }], name), '1 Ei');
  assert.equal(panels.listText([{ id: 'item.egg', n: 1 }, { id: 'item.crop.carrot', n: 2 }], name), '1 Ei und 2 Möhre');
  assert.equal(panels.listText([{ id: 'item.egg', n: 1 }, { id: 'item.crop.carrot', n: 2 }, { id: 'item.feed', n: 3 }], name), '1 Ei, 2 Möhre und 3 Futter');
  assert.equal(panels.daysText(1), '1 Tag');
  assert.equal(panels.daysText(3), '3 Tage');
  assert.equal(panels.coinsText(1), '1 Münze');
  assert.equal(panels.coinsText(1240), '1.240 Münzen');
});
