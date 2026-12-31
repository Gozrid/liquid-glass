// panels.js — Glimmertal: Tafeln für Herstellen, Fass und Versandkiste (Verkaufen, Bestellen, Abholen).
// Eigentümer: Bedienung (U). Vertrag: technik.md 11.8 (Aktionen und Nutzdaten aus 11.5).
//
// mountPanels(root, { blocks, onAct(kind, payload), onClose?, items? }) → { openCraft(data), openCrate(data), update(data), close(), isOpen(), dispose }
//   blocks   Blocktabelle (8.2): Namen und Farben von Blöcken. items: (id) → ItemDef, Vorgabe itemDef aus content/items.js
//            (Name, Farbe, sell, buy, energy). Rezepte und Katalog kommen nur über die Daten, nichts aus content/recipes.js.
//   openCraft({ station: { id, name, pos } | null, recipes: [Recipe…], inventory, job?: { recipeId, ready, today } })
//            Recipe = { id, name, station, in: { [itemId]: n }, out: { [itemId]: n }, days? }. Liste der Rezepte mit Zutaten
//            (vorhanden/gebraucht) und Ergebnis, Anzahl 1…COUNT_MAX (höchstens so viel, wie die Zutaten hergeben). Gesperrte
//            Rezepte bleiben wählbar und sagen, was fehlt. Rezepte mit days setzt „Ansetzen“ an (craft.start); ein laufender
//            Auftrag (job) zeigt die Tage bis fertig und „Entnehmen“, sobald ready ≤ today.
//   openCrate({ pos, inventory, shipping, delivery, order, catalog: [itemId…], coins })
//            shipping, delivery, order: Datensatz { items } oder die Zuordnung selbst. Drei Bereiche (data-tab):
//            'sell'    Inventar mit Preis je Stück (sell) und was in der Kiste liegt (zurücknehmbar) samt erwartetem Erlös
//            'order'   Katalog mit Preis (buy), das Geld und was für morgen bestellt ist
//            'collect' nur, wenn eine Lieferung da ist: „Alles abholen“. Mit Lieferung öffnet die Kiste dort.
//            Saat trägt unter dem Preis den Satz aus ui/item-info.js. Was gerade nicht wächst (late, off), steht abgeblendet unter
//            „Wächst gerade nicht“ und bleibt bestellbar.
//   Beide nehmen wahlfrei day (Spieltag, für den der Satz gilt: an der Kiste morgen) und records.
//   update(data)   übernimmt den bestätigten Stand (alle oder einzelne Felder der offenen Tafel), Auswahl, Anzahl und Bereich
//                  bleiben (die Anzahl rückt höchstens an die neue Grenze). Ohne offene Tafel wirkungslos.
//   say(text)      Meldung unten in der offenen Tafel, bis zur nächsten Betätigung ('' nimmt sie weg)
//   close()        schließt ohne Meldung · isOpen() · dispose() entfernt alles, mehrfach aufrufbar
//   onAct(kind, payload) genau einmal je Betätigung:
//     'craft.make'    { recipeId, pos?, count }       pos nur an einer Station
//     'craft.start'   { pos, recipeId }               'craft.collect' { pos }
//     'ship.put'      { pos, itemId, count }          'ship.take'     { pos, itemId, count }
//     'order.place'   { pos, itemId, count }          'order.collect' { pos }
//   onClose()      Esc, „Fertig“, × oder ein Tipp neben die Tafel
//
// Wurzel [data-glim-ui][data-view="craft" | "crate"] mit data-open, data-tab, data-sel ('<bereich>:<kennung>' · ''), data-count.
// Bedienelemente tragen data-act (recipe · item · tab · group · ready · less · more · max · make · start · collect · put · take · order ·
// pickup · close · done) und data-recipe, data-item, data-area, data-tab bzw. data-group. Alle Flächen mindestens 44 × 44 CSS-Pixel.
// Gliederung (7A · 7B): Ab CRAFT_GROUP_MIN Rezepten aus mindestens zwei Gruppen zeigt die Herstelltafel über der Liste eine
// umbrechende Reihe „Alle · Natur · Baustoff · Farbe · Möbel · Licht · Gegenstände“ (Gruppe des ersten Ergebnisses, blockGroupOf aus
// ui/hud.js) und zeigt nur die Rezepte der gewählten Gruppe. Wurzel data-group = gewählte Gruppe ('' ohne Gliederung). Die Reihe
// ist ein Raster gleich breiter Felder (7U-Editor), kein Knopf steht allein über die ganze Breite.
// Ab CRAFT_GROUP_MIN Rezepten steht vor „Alle“ der Schalter „Herstellbar“ (data-act="ready", Wurzel data-ready): nur Rezepte, für die
// alles da ist, auch zusammen mit einer Gruppe. Seine Zahl gilt für die gewählte Gruppe. „Alle“ nimmt Gruppe und Schalter zurück.
// Darüber das Feld „Suchen“ (data-field="search", Wurzel data-find): Name des Ergebnisses und der Zutaten (searchHit). Beides ist beim
// Öffnen leer. Das Feld bekommt den Fokus nie von selbst, und solange es ihn hat, sind alle Tasten außer Esc und Tab Text.
// Tasten (solange die Tafel oben liegt, panelKeys aus hud.js): Esc schließt, Pfeiltasten wandern, + und − ändern die Anzahl,
// Eingabe und Leertaste drücken das fokussierte Element.
//
// stepper(count, max) → Mengenwahl als Element, stepTo(act, count, max) → neue Anzahl. Beide nutzt auch der Dorfladen (ui/village.js).
// Reine Hilfen: COUNT_MAX = 20 · itemsOf(x) → { [id]: n > 0 } · recipeCheck(recipe, inventory) → { max, missing: [{ id, n }] }
//   · jobState(job) → { recipeId, left, ready } | null · shipValue(items, price) · listText([{ id, n }], nameOf) · daysText(n) · coinsText(n)

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { itemSvg, swatchStyle } from './item-icons.js';
import { itemDef } from '../content/items.js';
import { patch } from './patch.js';
import { itemInfo, searchHit } from './item-info.js';
import { thingDef, panelKeys, arrowFocus, trapTab, searchField, BLOCK_GROUPS, blockGroupOf } from './hud.js';

// ---------- rein ----------
export const COUNT_MAX = 20;
const de = (n) => Math.round(n).toLocaleString('de-DE');
/** Zuordnung Kennung → Anzahl aus { items } oder der Zuordnung selbst; nur ganze Anzahlen über 0. */
export function itemsOf(x) {
  const m = x && typeof x === 'object' ? (x.items && typeof x.items === 'object' && !Array.isArray(x.items) ? x.items : x) : {};
  const out = {};
  for (const [id, n] of Object.entries(m)) if (Number.isFinite(n) && n >= 1) out[id] = Math.floor(n);
  return out;
}
/** Wie oft das Rezept aus dem Inventar geht (0…COUNT_MAX) und was für ein Stück fehlt. */
export function recipeCheck(recipe, inventory) {
  const have = itemsOf(inventory);
  const need = Object.entries(recipe?.in || {}).filter(([, n]) => Number.isFinite(n) && n > 0);
  let max = COUNT_MAX;
  const missing = [];
  for (const [id, n] of need) {
    const got = have[id] || 0;
    max = Math.min(max, Math.floor(got / n));
    if (got < n) missing.push({ id, n: n - got });
  }
  return { max: Math.max(0, max), missing };
}
/** Laufender Auftrag einer Station: Tage bis fertig (nie unter 0) und ob er fertig ist. */
export function jobState(job) {
  if (!job || typeof job.recipeId !== 'string' || !Number.isFinite(job.ready)) return null;
  const left = Math.max(0, Math.ceil(job.ready - (Number.isFinite(job.today) ? job.today : 0)));
  return { recipeId: job.recipeId, left, ready: left === 0 };
}
/** Summe price(id) · n über eine Zuordnung. */
export function shipValue(items, price) {
  let sum = 0;
  for (const [id, n] of Object.entries(itemsOf(items))) sum += (Number(price(id)) || 0) * n;
  return sum;
}
/** '2 Möhre, 1 Ei und 3 Mehl' */
export function listText(list, nameOf = (id) => id) {
  const parts = list.map((x) => `${de(x.n)} ${nameOf(x.id)}`);
  return parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} und ${parts.at(-1)}`;
}
export const daysText = (n) => (n === 1 ? '1 Tag' : `${de(n)} Tage`);
export const coinsText = (n) => (n === 1 ? '1 Münze' : `${de(n)} Münzen`);

// ---------- Darstellung ----------
style('glimmer-panels', `
.glim-pan { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; padding: 16px; box-sizing: border-box; container-type: size;
  background: rgba(6, 10, 18, .5); -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); color: #f6f1e4;
  font: 500 14px/1.35 system-ui, -apple-system, sans-serif; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
.glim-pan[hidden] { display: none; }
.glim-pan-box { display: flex; flex-direction: column; gap: 10px; width: min(660px, 100%); max-height: 100%; box-sizing: border-box; padding: 16px 18px;
  border-radius: 22px; border: .5px solid rgba(255, 232, 180, .3); box-shadow: 0 18px 60px rgba(0, 0, 0, .5); overflow: hidden;
  background: radial-gradient(70% 40% at 50% 0%, rgba(255, 214, 130, .2), transparent 70%), linear-gradient(180deg, rgba(20, 35, 58, .97), rgba(29, 63, 58, .97)); }
.glim-pan-head { flex: none; display: flex; align-items: center; gap: 10px; }
.glim-pan-head h2 { flex: 1; min-width: 0; margin: 0; font-size: 22px; font-weight: 700; overflow-wrap: anywhere; }
.glim-pan-purse { display: inline-flex; align-items: center; gap: 7px; padding: 6px 12px 6px 9px; border-radius: 13px; background: rgba(0, 0, 0, .22);
  font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
.glim-pan-coin { flex: none; width: 15px; height: 15px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(0, 0, 0, .5), inset 0 0 0 1.5px rgba(150, 100, 20, .7);
  background: radial-gradient(circle at 36% 30%, #fff4c8 0 16%, #f6cf72 17% 58%, #c8923a 59%); }
.glim-pan-body { flex: 1 1 auto; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; padding: 2px; margin: -2px; overscroll-behavior: contain; }
.glim-pan h3 { margin: 4px 0 0; font-size: 12.5px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: rgba(246, 241, 228, .68); }
.glim-pan p { margin: 0; font-size: 13.5px; color: rgba(246, 241, 228, .8); overflow-wrap: anywhere; }
.glim-pan button { min-width: 44px; min-height: 44px; border: .5px solid rgba(255, 232, 180, .32); border-radius: 14px; background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; font-weight: 600; touch-action: manipulation; cursor: pointer; transition: background .15s, transform .12s, box-shadow .15s; }
.glim-pan button:not(:disabled):hover { background: rgba(255, 244, 214, .22); }
.glim-pan button:not(:disabled):active { transform: scale(.97); }
.glim-pan button:disabled { opacity: .45; cursor: default; }
.glim-pan button:focus-visible { outline: 2.5px solid #ffe2a6; outline-offset: 2px; }
.glim-pan button.main { padding: 0 18px; background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-pan button.main:not(:disabled):hover { background: #ffd98a; }
.glim-pan button[data-act="close"] { flex: none; width: 44px; padding: 0; font-size: 22px; line-height: 1; }
.glim-pan-tabs { flex: none; display: flex; gap: 6px; padding: 4px; border-radius: 16px; background: rgba(0, 0, 0, .2); }
.glim-pan-tabs button { flex: 1; min-width: 0; padding: 0 10px; border-color: transparent; background: transparent; overflow-wrap: anywhere; }
.glim-pan-tabs button[aria-selected="true"] { background: rgba(255, 226, 166, .24); box-shadow: inset 0 0 0 2px #ffe2a6; }
.glim-pan-tabs button[data-tab="collect"] { color: #c8f5bf; }
.glim-pan-tabs button[data-tab="collect"] b { display: inline-grid; place-items: center; min-width: 20px; height: 20px; margin-left: 5px; padding: 0 5px; box-sizing: border-box;
  border-radius: 10px; background: #a6ec9a; color: #17301a; font-size: 12px; }
/* 7U-Editor: gleich breite Felder in Zeilen, so viele nebeneinander wie die längste Beschriftung erlaubt (kein Knopf allein über die
   ganze Breite). Wird es doch zu eng, rückt die Zahl unter den Namen. */
.glim-pan-groups { flex: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 9.5em), 1fr)); gap: 6px; }
.glim-pan-groups button { min-width: 0; padding: 0 10px; display: inline-flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0 6px;
  overflow-wrap: anywhere; }
.glim-pan-groups button small { font-size: 11.5px; font-weight: 600; opacity: .7; font-variant-numeric: tabular-nums; }
.glim-pan-groups button[aria-pressed="true"] { background: rgba(255, 226, 166, .3); box-shadow: inset 0 0 0 2.5px #ffe2a6; }
.glim-pan-groups button[data-act="ready"] { border-color: rgba(166, 236, 154, .62); }
.glim-pan-groups button[data-act="ready"][aria-pressed="true"] { background: rgba(166, 236, 154, .3); box-shadow: inset 0 0 0 2.5px #a6ec9a; }
.glim-pan-foot p[data-say] { flex: 1 1 100%; display: block; font-size: 13.5px; }
.glim-pan-list { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 196px), 1fr)); gap: 8px; }
.glim-pan-list button { display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 7px 11px 7px 9px; text-align: left; }
.glim-pan-list button.is-sel { background: rgba(255, 226, 166, .3); box-shadow: inset 0 0 0 2.5px #ffe2a6, 0 0 14px rgba(255, 226, 166, .45); }
.glim-pan-list button.is-locked:not(.is-sel) { background: rgba(0, 0, 0, .16); border-style: dashed; }
.glim-pan-list button.is-locked .glim-pan-sw { filter: grayscale(.7); opacity: .6; }
.glim-pan-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.glim-pan-name small { display: block; margin-top: 1px; font-size: 12px; font-weight: 500; color: rgba(246, 241, 228, .74); }
.glim-pan-name small .miss, .glim-pan .miss { color: #ffb3a6; }
.glim-pan-name small .ok { color: #c8f5bf; }
.glim-pan-sw { flex: none; width: 30px; height: 30px; }
.glim-pan-sw.is-block { background-color: var(--c); width: 32px; height: 32px; border-radius: 8px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-pan-sw.sm { width: 18px; height: 18px; }
.glim-pan-sw.sm.is-block { width: 18px; height: 18px; border-radius: 4px; }
.glim-pan-empty { padding: 12px; border-radius: 14px; background: rgba(0, 0, 0, .18); text-align: center; }
.glim-pan-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.glim-pan-chips > span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px 4px 5px; border-radius: 11px; font-size: 13px; background: rgba(255, 255, 255, .08);
  overflow-wrap: anywhere; }
.glim-pan-chips > span.miss { background: rgba(255, 120, 100, .16); box-shadow: inset 0 0 0 1px rgba(255, 160, 140, .5); }
.glim-pan-chips > span.ok { box-shadow: inset 0 0 0 1px rgba(166, 236, 154, .45); }
.glim-pan-total { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 9px 12px; border-radius: 14px; background: rgba(0, 0, 0, .2); font-weight: 650; }
.glim-pan-total b { color: #ffe2a6; font-variant-numeric: tabular-nums; }
.glim-pan-job { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 10px 12px; border-radius: 16px; background: rgba(0, 0, 0, .22);
  box-shadow: inset 0 0 0 1px rgba(255, 232, 180, .24); }
.glim-pan-job[data-ready="true"] { background: rgba(80, 130, 60, .3); box-shadow: inset 0 0 0 1.5px rgba(166, 236, 154, .7); }
.glim-pan-job > div { flex: 1 1 180px; min-width: 0; }
.glim-pan-job b { display: block; overflow-wrap: anywhere; }
.glim-pan-sel { flex: none; display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 16px; background: rgba(0, 0, 0, .24);
  box-shadow: inset 0 0 0 1px rgba(255, 232, 180, .2); }
.glim-pan-what { display: flex; align-items: center; gap: 10px; }
.glim-pan-what > div { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.glim-pan-what b { display: block; font-size: 15px; }
.glim-pan-what small { display: block; font-size: 12.5px; color: rgba(246, 241, 228, .76); }
.glim-pan-do { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.glim-pan-step { display: flex; align-items: center; gap: 4px; margin-right: auto; }
.glim-pan-step button { width: 44px; padding: 0; font-size: 20px; line-height: 1; }
.glim-pan-step button[data-act="max"] { width: auto; padding: 0 12px; font-size: 14px; }
.glim-pan-count { min-width: 40px; text-align: center; font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
.glim-pan-do button.main { flex: 0 1 auto; overflow-wrap: anywhere; }
.glim-pan-do button.main small { font-weight: 600; opacity: .8; }
.glim-pan-foot { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.glim-pan-foot p { flex: 1 1 200px; font-size: 12.5px; }
.glim-pan-foot button { padding: 0 18px; }
@container (max-width: 520px) { .glim-pan-box { padding: 14px; gap: 9px; } .glim-pan-head h2 { font-size: 20px; } .glim-pan-foot p { display: none; } }
@container (max-height: 640px) { .glim-pan-box { gap: 8px; padding-top: 12px; padding-bottom: 12px; } .glim-pan-list button { min-height: 50px; } }
/* Wenig Höhe (Handy quer): nicht nur die Liste, sondern die ganze Tafel rollt; der Kopf mit dem Schließen-Knopf bleibt oben stehen. */
@container (max-height: 480px) {
  /* 100cqh ist die Innenhöhe von .glim-pan (ohne deren 16 px Rand oben und unten): die Tafel nutzt bis auf 4 px die ganze Höhe */
  .glim-pan-box { max-height: calc(100cqh + 24px); overflow: hidden auto; overscroll-behavior: contain; scroll-padding-top: 66px; padding-top: 0; }
  .glim-pan-head { position: sticky; top: 0; z-index: 2; padding-top: 6px; background: #14233a; }
  .glim-pan-head h2 { font-size: 19px; }
  .glim-pan-body { flex: none; overflow: visible; }
}
@media (prefers-reduced-motion: reduce) { .glim-pan button { transition: none; } }
`);

const TABS = [['sell', 'Verkaufen'], ['order', 'Bestellen'], ['collect', 'Abholen']];
/** 7B: Gliederung der Herstelltafel ab so vielen Rezepten; Gruppen der Blöcke, dazu Gegenstände. */
export const CRAFT_GROUP_MIN = 12;
const CRAFT_GROUPS = Object.freeze([...BLOCK_GROUPS.map((g) => ({ id: g.id, name: g.name })), { id: 'item', name: 'Gegenstände' }]);

/** Mengenwahl mit −, + und „Alle“ (data-act less · more · max). Bedienen: stepTo(act, count, max). */
export function stepper(count, max) {
  return h('div.glim-pan-step', { role: 'group', 'aria-label': 'Anzahl' },
    h('button', { type: 'button', dataset: { act: 'less' }, disabled: count <= 1, 'aria-label': 'Eins weniger' }, '−'),
    h('span.glim-pan-count', { 'aria-live': 'polite', dataset: { count: String(count) } }, String(count)),
    h('button', { type: 'button', dataset: { act: 'more' }, disabled: count >= max, 'aria-label': 'Eins mehr' }, '+'),
    h('button', { type: 'button', dataset: { act: 'max' }, disabled: count >= max, 'aria-label': `Höchstens ${max}` }, max > 1 ? `Alle ${max}` : 'Alle'));
}
export const stepTo = (act, count, max) => (act === 'max' ? max : Math.max(1, Math.min(max, count + (act === 'more' ? 1 : -1))));

export function mountPanels(root, { blocks, onAct = () => {}, onClose = () => {}, items = itemDef } = {}) {
  const defOf = (id) => thingDef(blocks, id, items) || { id, name: id, color: null, kind: 'item', type: 'item' };
  const nameOf = (id) => defOf(id).name;
  const sellOf = (id) => defOf(id).sell || 0;
  const buyOf = (id) => defOf(id).buy || 0;
  const infoOf = (id) => itemInfo(id, data ?? {});
  const call = (fn, ...args) => { try { fn(...args); } catch (err) { console.error('[glimmer/tafel]', err); } };
  let gone = false;
  let view = null;              // 'craft' | 'crate' | 'chest' | null
  let data = null;
  let tab = 'sell';
  let sel = null;               // { area: 'recipe' | 'sell' | 'crate' | 'order' | 'store' | 'stored', id }
  let count = 1;
  let release = null;
  let group = 'all';            // 7B: gewählte Rezeptgruppe der Herstelltafel
  let ready = false;            // nur, was sich jetzt herstellen lässt
  let find = '';                // Text im Suchfeld
  let said = '';                // Meldung unten in der Tafel

  const box = h('div.glim-pan-box', { role: 'dialog', 'aria-modal': 'true' });
  const el = h('div.glim-pan', { hidden: true, dataset: { glimUi: '', view: '', open: 'false', tab: '', sel: '', count: '' } }, box);
  root.append(el);

  const sw = (id, sm = false) => { const d = defOf(id); return h('span.glim-pan-sw', { class: [d.kind === 'block' ? 'is-block' : '', sm ? 'sm' : ''].filter(Boolean).join(' '), html: itemSvg(d), style: swatchStyle(d) }); };
  const chip = (id, text, cls = '') => h('span', { class: cls, dataset: { item: id } }, sw(id, true), text);
  const keyOf = (b) => (b ? [b.dataset.act, b.dataset.area || '', b.dataset.item || b.dataset.recipe || b.dataset.tab || b.dataset.group || ''].join(':') : '');

  // ---------- Daten der offenen Tafel ----------
  const recipes = () => (Array.isArray(data?.recipes) ? data.recipes.filter((r) => r && typeof r.id === 'string') : []);
  const recipeOf = (id) => recipes().find((r) => r.id === id) || null;
  const firstOut = (r) => Object.keys(r?.out || {})[0] || null;
  const recipeName = (r) => r?.name || nameOf(firstOut(r)) || r?.id || '';
  const recipeGroup = (r) => { const id = firstOut(r); return id && defOf(id).kind === 'block' ? blockGroupOf(id) : 'item'; };
  const stationPos = () => (Array.isArray(data?.station?.pos) ? data.station.pos.slice(0, 3) : null);
  const cratePos = () => (Array.isArray(data?.pos) ? data.pos.slice(0, 3) : null);
  const coins = () => (Number.isFinite(data?.coins) ? Math.max(0, Math.floor(data.coins)) : 0);
  const sellable = () => Object.entries(itemsOf(data?.inventory)).filter(([id]) => sellOf(id) > 0).map(([id, n]) => ({ id, n }));
  const catalog = () => (Array.isArray(data?.catalog) ? [...new Set(data.catalog.filter((id) => typeof id === 'string' && buyOf(id) > 0))] : []);
  const hasDelivery = () => Object.keys(itemsOf(data?.delivery)).length > 0;
  const storageItems = (area) => itemsOf(area === 'stored' ? data?.chest : data?.inventory);

  /** Grenze der Anzahl für die Auswahl (0: geht nicht) und was sonst dazu gehört. */
  function selInfo() {
    if (!sel) return null;
    if (sel.area === 'recipe') {
      const r = recipeOf(sel.id);
      if (!r) return null;
      const job = jobState(data?.job);
      const check = recipeCheck(r, data?.inventory);
      const max = r.days ? Math.min(1, check.max) : check.max;
      const blocked = r.locked || (r.days && job ? 'Hier läuft schon etwas – erst entnehmen, dann neu ansetzen.' : '');
      return { r, max: blocked ? 0 : max, missing: check.missing, blocked };
    }
    if (sel.area === 'store' || sel.area === 'stored') {
      const have = storageItems(sel.area)[sel.id] ?? 0;
      return { have, max: Math.min(have, data.transferMax) };
    }
    if (sel.area === 'sell') { const n = itemsOf(data?.inventory)[sel.id] || 0; return { have: n, max: sellOf(sel.id) > 0 ? n : 0 }; }
    if (sel.area === 'crate') { const n = itemsOf(data?.shipping)[sel.id] || 0; return { have: n, max: n }; }
    if (sel.area === 'order') {
      const buy = buyOf(sel.id);
      const afford = buy > 0 ? Math.floor(coins() / buy) : 0;
      return { buy, afford, max: catalog().includes(sel.id) ? Math.min(COUNT_MAX, afford) : 0 };
    }
    return null;
  }
  /** Auswahl noch gültig? Sonst fällt sie weg. Anzahl in 1…max. */
  function settle() {
    if (sel) {
      const ok = view === 'chest' ? storageItems(sel.area)[sel.id] > 0
        : sel.area === 'recipe' ? !!recipeOf(sel.id)
        : sel.area === 'sell' ? sellable().some((x) => x.id === sel.id)
          : sel.area === 'crate' ? (itemsOf(data?.shipping)[sel.id] || 0) > 0
            : sel.area === 'order' ? catalog().includes(sel.id) : false;
      if (!ok) sel = null;
    }
    if (view === 'crate' && tab === 'collect' && !hasDelivery()) tab = 'sell';
    const info = selInfo();
    count = Math.max(1, Math.min(Math.max(1, info?.max ?? 1), Math.floor(count) || 1));
  }

  // ---------- Zeichnen ----------
  function itemButton(area, id, small, extra = {}) {
    const on = sel?.area === area && sel.id === id;
    return h('button', { type: 'button', dataset: { act: 'item', area, item: id }, class: [on ? 'is-sel' : '', extra.cls || ''].filter(Boolean).join(' '),
      'aria-pressed': String(on), 'aria-label': `${nameOf(id)}, ${small}` },
    sw(id), h('span.glim-pan-name', nameOf(id), h('small', small)));
  }
  function head(title, extra = null) {
    return h('div.glim-pan-head', h('h2', title), extra, h('button', { type: 'button', dataset: { act: 'close' }, 'aria-label': 'Schließen' }, '×'));
  }
  const foot = (text) => h('div.glim-pan-foot', h('p', { role: 'status', class: said ? 'miss' : '', dataset: said ? { id: 'say', say: '' } : { id: 'say' }, hidden: !said }, said), text ? h('p', text) : null, h('button', { type: 'button', dataset: { act: 'done' } }, 'Fertig'));

  function drawCraft() {
    const station = data?.station && typeof data.station === 'object' ? data.station : null;
    const list = recipes();
    const job = jobState(data?.job);
    const body = [];
    if (job) {
      const r = recipeOf(job.recipeId);
      const what = r ? recipeName(r) : nameOf(job.recipeId);
      body.push(h('div.glim-pan-job', { dataset: { ready: String(job.ready), recipe: job.recipeId, left: String(job.left) } },
        firstOut(r) ? sw(firstOut(r)) : null,
        h('div', h('b', job.ready ? `Fertig: ${what}` : `In Arbeit: ${what}`), h('p', job.ready ? 'Du kannst es jetzt entnehmen.' : `Noch ${daysText(job.left)}, dann ist es fertig.`)),
        h('button.main', { type: 'button', dataset: { act: 'collect' }, disabled: !job.ready }, 'Entnehmen')));
    }
    body.push(h('h3', 'Rezepte'));
    // 7B: Gliederung nach der Gruppe des Ergebnisses, sobald die Liste lang wird
    const groupsHere = CRAFT_GROUPS.filter((g) => list.some((r) => recipeGroup(r) === g.id));
    const grouped = list.length >= CRAFT_GROUP_MIN && groupsHere.length >= 2;
    if (!grouped || (group !== 'all' && !groupsHere.some((g) => g.id === group))) group = 'all';
    el.dataset.group = grouped ? group : '';
    const long = list.length >= CRAFT_GROUP_MIN;
    if (!long) { ready = false; find = ''; }
    el.dataset.ready = String(ready);
    el.dataset.find = find;
    const goes = (r) => !r.locked && recipeCheck(r, data?.inventory).max > 0;
    const inGroup = group === 'all' ? list : list.filter((r) => recipeGroup(r) === group);
    const fits = ready ? inGroup.filter(goes) : inGroup;
    const shownList = find ? fits.filter((r) => searchHit(find, [recipeName(r), ...[...Object.keys(r.out || {}), ...Object.keys(r.in || {})].map(nameOf)])) : fits;
    if (long) {
      body.push(searchField(find, (text) => { find = text; render(); }));
      const count = (name, n) => [name, h('small', String(n))];
      body.push(h('div.glim-pan-groups', { role: 'group', 'aria-label': 'Rezeptgruppen', dataset: { id: 'groups' } },
        h('button', { type: 'button', dataset: { act: 'ready' }, 'aria-pressed': String(ready) }, count('Herstellbar', inGroup.filter(goes).length)),
        h('button', { type: 'button', dataset: { act: 'group', group: 'all' }, 'aria-pressed': String(group === 'all' && !ready) }, count('Alle', list.length)),
        ...(grouped ? groupsHere : []).map((g) => h('button', { type: 'button', dataset: { act: 'group', group: g.id }, 'aria-pressed': String(group === g.id) },
          count(g.name, list.filter((r) => recipeGroup(r) === g.id).length)))));
    }
    if (!list.length) body.push(h('p.glim-pan-empty', 'Hier gibt es noch keine Rezepte.'));
    else if (!shownList.length) body.push(h('p.glim-pan-empty', fits.length ? 'Nichts gefunden.' : 'Dafür fehlt noch Material. Unter „Alle“ siehst du, was du brauchst.'));
    else {
      body.push(h('div.glim-pan-list', { role: 'group', 'aria-label': 'Rezepte', dataset: { id: 'recipes' } }, ...shownList.map((r) => {
        const check = recipeCheck(r, data?.inventory);
        const have = itemsOf(data?.inventory);
        const on = sel?.area === 'recipe' && sel.id === r.id;
        const out = firstOut(r);
        const parts = Object.entries(r.in || {}).map(([id, n]) => h('span', { class: (have[id] || 0) >= n ? 'ok' : 'miss' }, `${nameOf(id)} ${have[id] || 0}/${n}`));
        const small = h('small', ...parts.flatMap((p, i) => (i ? [' · ', p] : [p])), r.days ? ` · ${daysText(r.days)}` : '');
        const locked = !!r.locked || check.max === 0;
        const reason = r.locked ? `. ${r.locked}` : locked ? `, es fehlen ${listText(check.missing, nameOf)}` : '';
        return h('button', { type: 'button', dataset: { act: 'recipe', recipe: r.id, locked: String(locked) }, class: [on ? 'is-sel' : '', locked ? 'is-locked' : ''].filter(Boolean).join(' '),
          'aria-pressed': String(on), 'aria-label': recipeName(r) + reason },
        out ? sw(out) : null, h('span.glim-pan-name', recipeName(r), r.locked ? h('small', out?.startsWith('item.food.') ? 'Rezept fehlt' : 'Bauplan fehlt') : small));
      })));
    }
    const info = selInfo();
    let detail;
    if (!info) detail = h('p', list.length ? 'Wähle ein Rezept.' : 'Nichts zu tun.');
    else {
      const { r } = info;
      const out = Object.entries(r.out || {});
      const what = out.map(([id]) => infoOf(id).text).filter(Boolean).join(' · ');
      const have = itemsOf(data?.inventory);
      const k = r.days ? 1 : count;
      const missingNow = info.blocked ? '' : info.max === 0 ? `Es fehlen noch ${listText(info.missing, nameOf)}.` : '';
      const act = r.days ? 'start' : 'make';
      detail = [
        h('div.glim-pan-what', firstOut(r) ? sw(firstOut(r)) : null, h('div', h('b', recipeName(r)),
          h('small', `Ergibt ${out.map(([id, n]) => `${de(n * k)} ${nameOf(id)}`).join(', ')}${r.days ? ` nach ${r.days === 1 ? '1 Tag' : `${de(r.days)} Tagen`}` : ''}${what ? ` · ${what}` : ''}`))),
        h('div.glim-pan-chips', { 'aria-label': 'Zutaten: vorhanden von gebraucht' }, ...Object.entries(r.in || {}).map(([id, n]) => {
          const got = have[id] || 0;
          return chip(id, `${nameOf(id)} ${got}/${n * k}`, got >= n * k ? 'ok' : 'miss');
        })),
        info.blocked || missingNow ? h('p.miss', { dataset: { missing: '' } }, info.blocked || missingNow) : null,
        h('div.glim-pan-do', r.days ? null : stepper(count, Math.max(1, info.max)),
          h('button.main', { type: 'button', dataset: { act, recipe: r.id }, disabled: info.max === 0 }, r.days ? 'Ansetzen' : count > 1 ? `${de(count)}× herstellen` : 'Herstellen')),
      ];
    }
    box.setAttribute('aria-label', station?.name || 'Herstellen');
    patch(box, [head(station?.name ? String(station.name) : 'Von Hand herstellen'),
      h('div.glim-pan-body', { dataset: { id: `craft-${group}` } }, ...body),
      h('div.glim-pan-sel', { dataset: { area: info ? 'recipe' : '' } }, detail),
      foot(station ? 'Zutaten kommen aus dem Inventar, das Ergebnis landet dort.' : 'Ohne Werkstatt geht nur Einfaches.')]);
  }

  function drawCrate() {
    const purse = h('span.glim-pan-purse', { dataset: { coins: String(coins()) }, 'aria-label': `${coinsText(coins())} in der Kasse` }, h('span.glim-pan-coin', { 'aria-hidden': 'true' }), de(coins()));
    const delivery = Object.entries(itemsOf(data?.delivery));
    const tabs = h('div.glim-pan-tabs', { role: 'tablist' }, ...TABS.filter(([t]) => t !== 'collect' || delivery.length).map(([t, label]) =>
      h('button', { type: 'button', role: 'tab', dataset: { act: 'tab', tab: t }, 'aria-selected': String(tab === t) }, label,
        t === 'collect' ? h('b', String(delivery.reduce((s, [, n]) => s + n, 0))) : null)));
    const body = [];
    const info = selInfo();
    let detail = null;
    if (tab === 'sell') {
      const inv = sellable();
      const ship = Object.entries(itemsOf(data?.shipping));
      body.push(h('h3', 'Aus dem Inventar'));
      body.push(inv.length ? h('div.glim-pan-list', { role: 'group', 'aria-label': 'Verkaufen', dataset: { id: 'sell' } }, ...inv.map(({ id, n }) => itemButton('sell', id, `${de(n)} Stück · je ${coinsText(sellOf(id))}`)))
        : h('p.glim-pan-empty', 'Nichts dabei, was sich verkaufen lässt.'));
      body.push(h('h3', 'In der Kiste'));
      body.push(ship.length ? h('div.glim-pan-list', { role: 'group', 'aria-label': 'In der Kiste', dataset: { id: 'crate' } }, ...ship.map(([id, n]) => itemButton('crate', id, `${de(n)} Stück · ${sellOf(id) > 0 ? coinsText(sellOf(id) * n) : 'unverkäuflich, nehmt es zurück'}`)))
        : h('p.glim-pan-empty', 'Die Kiste ist noch leer.'));
      const total = shipValue(data?.shipping, sellOf);
      body.push(h('div.glim-pan-total', { dataset: { value: String(total) } }, 'Erwarteter Erlös:', h('b', coinsText(total)), h('span', '– wird heute Nacht abgeholt.')));
      if (info && sel.area === 'sell') {
        detail = [h('div.glim-pan-what', sw(sel.id), h('div', h('b', nameOf(sel.id)), h('small', `${de(info.have)} im Inventar · je ${coinsText(sellOf(sel.id))}`))),
          h('div.glim-pan-do', stepper(count, Math.max(1, info.max)), h('button.main', { type: 'button', dataset: { act: 'put', item: sel.id }, disabled: info.max === 0 },
            'In die Kiste ', h('small', `· ${coinsText(sellOf(sel.id) * count)}`)))];
      } else if (info && sel.area === 'crate') {
        detail = [h('div.glim-pan-what', sw(sel.id), h('div', h('b', nameOf(sel.id)), h('small', `${de(info.have)} in der Kiste · bis heute Nacht zurücknehmbar`))),
          h('div.glim-pan-do', stepper(count, Math.max(1, info.max)), h('button.main', { type: 'button', dataset: { act: 'take', item: sel.id }, disabled: info.max === 0 }, 'Zurücknehmen'))];
      } else detail = h('p', 'Wähle, was in die Kiste soll – oder etwas aus der Kiste, um es zurückzunehmen.');
    } else if (tab === 'order') {
      const cat = catalog();
      const ordered = Object.entries(itemsOf(data?.order));
      body.push(h('p', `Ihr habt ${coinsText(coins())}. Was ihr bestellt, liegt morgen früh in der Kiste.`));
      const wait = cat.filter((id) => ['late', 'off'].includes(infoOf(id).state));
      const goods = (ids, id, label) => h('div.glim-pan-list', { role: 'group', 'aria-label': label, dataset: { id } }, ...ids.map((x) =>
        itemButton('order', x, [`je ${coinsText(buyOf(x))}`, infoOf(x).text].filter(Boolean).join(' · '), { cls: buyOf(x) > coins() || wait.includes(x) ? 'is-locked' : '' })));
      body.push(cat.length ? [goods(cat.filter((id) => !wait.includes(id)), 'goods', 'Katalog'),
        wait.length ? [h('h3', 'Wächst gerade nicht'), goods(wait, 'wait', 'Wächst gerade nicht')] : null]
        : h('p.glim-pan-empty', 'Heute gibt es nichts zu bestellen.'));
      body.push(h('h3', 'Für morgen bestellt'));
      body.push(ordered.length ? h('div.glim-pan-chips', { dataset: { list: 'order' } }, ...ordered.map(([id, n]) => chip(id, `${de(n)} × ${nameOf(id)}`)))
        : h('p.glim-pan-empty', 'Noch nichts bestellt.'));
      if (info && sel.area === 'order') {
        const cost = info.buy * count;
        detail = [h('div.glim-pan-what', sw(sel.id), h('div', h('b', nameOf(sel.id)), h('small', `je ${coinsText(info.buy)} · ihr habt ${coinsText(coins())}`), infoOf(sel.id).text ? h('small', infoOf(sel.id).text) : null)),
          info.max === 0 ? h('p.miss', { dataset: { missing: '' } }, 'Dafür reicht euer Geld nicht.') : null,
          h('div.glim-pan-do', stepper(count, Math.max(1, info.max)), h('button.main', { type: 'button', dataset: { act: 'order', item: sel.id }, disabled: info.max === 0 },
            'Bestellen ', h('small', `· ${coinsText(cost)}`)))];
      } else detail = h('p', 'Wähle eine Ware aus dem Katalog.');
    } else {
      body.push(h('p', 'Eure Lieferung ist angekommen:'));
      body.push(h('div.glim-pan-chips', { dataset: { list: 'delivery' } }, ...delivery.map(([id, n]) => chip(id, `${de(n)} × ${nameOf(id)}`))));
      detail = h('div.glim-pan-do', h('p', { style: { flex: '1 1 160px' } }, 'Alles wandert in dein Inventar.'),
        h('button.main', { type: 'button', dataset: { act: 'pickup' } }, 'Alles abholen'));
    }
    box.setAttribute('aria-label', 'Versandkiste');
    patch(box, [head('Versandkiste', purse), tabs, h('div.glim-pan-body', { role: 'tabpanel', dataset: { id: `crate-${tab}` } }, ...body),
      h('div.glim-pan-sel', { dataset: { area: info ? sel.area : '' } }, detail), foot('Verkauft wird nachts, Bestelltes kommt am Morgen.')]);
  }

  function drawChest() {
    const list = (area, label, empty) => {
      const items = Object.entries(storageItems(area));
      return [h('h3', label), items.length
        ? h('div.glim-pan-list', { role: 'group', 'aria-label': label, dataset: { id: area } }, ...items.map(([id, n]) => itemButton(area, id, `${de(n)} Stück`)))
        : h('p.glim-pan-empty', empty)];
    };
    const info = selInfo();
    const deposit = sel?.area === 'store';
    const detail = info
      ? [h('div.glim-pan-what', sw(sel.id), h('b', nameOf(sel.id))),
        h('div.glim-pan-do', stepper(count, info.max),
          h('button.main', { type: 'button', dataset: { act: deposit ? 'put' : 'take' }, disabled: !info.max }, deposit ? 'Einlagern' : 'Entnehmen'))]
      : h('p', 'Wähle einen Gegenstand zum Einlagern oder Entnehmen.');
    box.setAttribute('aria-label', 'Gemeinschaftstruhe');
    patch(box, [head('Gemeinschaftstruhe'),
      h('div.glim-pan-body', { dataset: { id: 'chest' } }, ...list('stored', 'In dieser Truhe', 'Die Truhe ist leer.'),
        ...list('store', 'Im Inventar', 'Dein Inventar ist leer.')),
      h('div.glim-pan-sel', detail), foot('Ihr könnt beide auf diese Truhe zugreifen.')]);
  }

  function render() {
    if (!view) return;
    const focused = el.contains(document.activeElement) ? keyOf(document.activeElement) : '';
    settle();
    if (view === 'craft') drawCraft();
    else if (view === 'chest') drawChest();
    else drawCrate();
    Object.assign(el.dataset, { view, tab: view === 'crate' ? tab : '', sel: sel ? `${sel.area}:${sel.id}` : '', count: sel ? String(count) : '' });
    if (focused) {
      const all = [...box.querySelectorAll('button')];
      (all.find((b) => keyOf(b) === focused && !b.disabled) || null)?.focus({ preventScroll: true });
    }
  }

  // ---------- Bedienen ----------
  function act(kind, payload) { call(onAct, kind, payload); }
  function press(b) {
    if (!b || gone || !view || b.disabled) return;
    const a = b.dataset.act;
    said = '';
    const info = selInfo();
    if (a === 'close' || a === 'done') { hide(true); return; }
    if (a === 'tab') { if (b.dataset.tab !== tab) { tab = b.dataset.tab; sel = null; count = 1; render(); } return; }
    if (a === 'group') { group = b.dataset.group; if (group === 'all') ready = false; render(); return; }
    if (a === 'ready') { ready = !ready; render(); return; }
    if (a === 'recipe' || a === 'item') {
      const next = { area: a === 'recipe' ? 'recipe' : b.dataset.area, id: a === 'recipe' ? b.dataset.recipe : b.dataset.item };
      const same = sel && sel.area === next.area && sel.id === next.id;
      sel = same ? null : next;
      if (!same) count = 1;
      render();
      return;
    }
    if (a === 'less' || a === 'more' || a === 'max') {
      count = stepTo(a, count, Math.max(1, info?.max ?? 1));
      render();
      return;
    }
    if (view === 'craft') {
      const pos = stationPos();
      if (a === 'make' && info?.r && info.max > 0) act('craft.make', { recipeId: info.r.id, ...(data?.station && pos ? { pos } : {}), count: Math.min(count, info.max) });
      else if (a === 'start' && info?.r && info.max > 0 && pos) act('craft.start', { pos, recipeId: info.r.id });
      else if (a === 'collect' && pos && jobState(data?.job)?.ready) act('craft.collect', { pos });
      return;
    }
    const pos = cratePos();
    if (!pos) return;
    if (view === 'chest') {
      const allowed = a === 'put' && sel?.area === 'store' || a === 'take' && sel?.area === 'stored';
      if (allowed && info.max > 0) act(`chest.${a}`, { pos, itemId: sel.id, count: Math.min(count, info.max) });
      return;
    }
    if (a === 'put' && sel?.area === 'sell' && info.max > 0) act('ship.put', { pos, itemId: sel.id, count: Math.min(count, info.max) });
    else if (a === 'take' && sel?.area === 'crate' && info.max > 0) act('ship.take', { pos, itemId: sel.id, count: Math.min(count, info.max) });
    else if (a === 'order' && sel?.area === 'order' && info.max > 0) act('order.place', { pos, itemId: sel.id, count: Math.min(count, info.max) });
    else if (a === 'pickup' && hasDelivery()) act('order.collect', { pos });
  }
  el.addEventListener('click', (e) => {
    if (e.target === el) { hide(true); return; }        // Tipp neben die Tafel
    press(e.target.closest('button'));
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  function onKey(e) {
    if (e.key === 'Escape') { hide(true); return true; }
    if (e.key !== 'Tab' && document.activeElement?.tagName === 'INPUT') return false;      // im Suchfeld ist alles andere Text
    if (e.code === 'KeyC' && view === 'craft' && !data?.station) { if (!e.repeat) hide(true); return true; }   // ein zweites C schließt
    if (e.key === '+' || e.code === 'NumpadAdd') { press(box.querySelector('[data-act="more"]')); return true; }
    if (e.key === '-' || e.key === '−' || e.code === 'NumpadSubtract') { press(box.querySelector('[data-act="less"]')); return true; }
    if (e.key === 'Tab') return trapTab(box, e);
    return arrowFocus(box, e.key);
  }
  function hide(user) {
    if (!view) return;
    view = null;
    data = null;
    sel = null;
    release?.();
    release = null;
    el.hidden = true;
    Object.assign(el.dataset, { view: '', open: 'false', tab: '', sel: '', count: '' });
    if (el.contains(document.activeElement)) document.activeElement.blur();
    box.replaceChildren();
    if (user) call(onClose);
  }
  function show(kind, next) {
    if (gone) return;
    const fresh = view !== kind;
    if (fresh || next?.station?.id !== data?.station?.id) group = 'all';   // 7B: andere Tafel, wieder alle Rezepte
    ready = false;
    find = '';
    said = '';
    view = kind;
    data = { ...(next || {}) };
    sel = null;
    count = 1;
    tab = kind === 'crate' && hasDelivery() ? 'collect' : 'sell';
    if (!release) release = panelKeys(el, onKey);
    el.hidden = false;
    el.dataset.open = 'true';
    render();
    if (fresh || !el.contains(document.activeElement)) {
      const first = box.querySelector('.glim-pan-body button:not(:disabled), .glim-pan-tabs button[aria-selected="true"]') || box.querySelector('button');
      first?.focus({ preventScroll: true });
    }
  }

  return {
    openCraft(d) { show('craft', d); },
    openCrate(d) { show('crate', d); },
    openChest(d) { show('chest', d); },
    update(d) {
      if (gone || !view || !d || typeof d !== 'object') return;
      data = { ...data, ...d };
      render();
    },
    say(text) { if (!view || said === text) return; said = text; render(); },
    close() { hide(false); },
    isOpen: () => !!view,
    dispose() {
      if (gone) return;
      hide(false);
      gone = true;
      el.remove();
    },
  };
}
