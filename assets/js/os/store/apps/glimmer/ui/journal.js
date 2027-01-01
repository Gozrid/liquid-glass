// Das Tagebuch zeigt bestätigten Weltstand. Änderungen laufen über die gewöhnlichen Spielaktionen. Eigentümer: Bedienung (U).
//
// mountJournal(root, { onAct, onClose, onForm, onGift, onFreeform?, onCredits?, blocks?, items?, helpers? })
//   → { open(data), update(data), close(), isOpen(), dispose() }
//   data = { view, chapters, records, actorId, actors, yaw? (Blickrichtung in Grad ab Norden im Uhrzeigersinn, turnOf aus ui/compass.js), target, anchors, feedback, formActive, gift, peaceful, recap?,
//            away? ({ [actorId]: true }, stationsAway), names? (playerNames),
//            page? ('chapter' | 'map' | 'history' | 'blueprints'), freeform? (Hand aus ui/hud.js), balloon? ([{ pos, placeId? }]) }
//   Seiten: Kapitel, Karte, Verlauf und ab ability.freiform „Blaupausen“ (15.5): zwei Ecken benennen und speichern
//   (onAct('blueprint.copy', { from, to, name })), Liste mit Größe, Blockzahl und Bedarf gegen records.inventory[actorId],
//   Vorlage wählen, drehen und spiegeln mit Draufsicht, löschen mit Rückfrage (onAct('blueprint.remove', { id })).
//   onFreeform(event) meldet Ereignisse für freeformNext: { type: 'copy', hold: true } · { type: 'copy' } · { type: 'pick', id }
//   · { type: 'turn' } · { type: 'mirror', axis } · { type: 'hold' }. hold: Gabe in die Hand nehmen und das Tagebuch schließen.
//   onCredits() Abspann zeigen: beim Schritt finale/abspann statt „Zustimmen“, nach dem Finale als „Abspann wiedersehen“.
//   Seite „Szenen“ (17.9): nur mit data.scenes = [{ id, name }…], den gesehenen Szenen; onScene(id) zeigt eine noch einmal.
//   helpers = { blueprintCells, blueprintNeed } aus sim/building.js; ohne blueprintCells keine Draufsicht.
// Rein: journalActors · journalPins (Orte, Himmelsinseln kind 'sky', Ballon kind 'balloon') · journalHistory · CREDITS_STEP
//   · isCreditsStep(view) · creditsSeen(records) · journalLore(lore, records) · mapView(points, seen, grid)
//   · journalStories(records, { day?, nameOf? }) → { told, count, rows: [{ personId, name, stage, text }] }, offene zuerst. stage 'waiting':
//     noch nicht an der Reihe (sideWait, G22). Vor der ersten offenen Geschichte keine Zeilen
//
// 7M (technik.md 16.9): mountJournal(root, { …, map? }) und data.lore?
//   map    Kartenmaler aus createValleyMap. Mit ihm zeigt die Karte das Geländebild der besuchten Flächen (sim/map.js), ohne ihn
//          wie bisher nur Stecknadeln auf einem Raster. Ausschnitt: besuchte Flächen, Stecknadeln und Markierungen (mapView).
//          Eigene Markierungen (Datensatz mapMark): Tippen oder Klicken auf das Bild wählt eine Stelle, „An meiner Position“
//          die eigene. Setzen onAct('map.mark', { pos, name }), Umbenennen onAct('map.rename', { id, name }), Entfernen mit
//          Rückfrage onAct('map.unmark', { id }). Liste mit Nummer, Name, Richtung und Abstand von der eigenen Figur.
//          Stecknadeln kind 'mark' (data-id, data-n) und 'spot' (gewählte Stelle). data-key: map-mark-name, map-mark, map-here,
//          map-rename-<id>, map-rename-name, map-rename-save, map-rename-cancel, map-remove-<id>, map-remove-yes, map-remove-no.
//   Seite „Dorf“ (tab-village): je Person Ruf als Herzen und ihre drei Freischaltungen (friendView aus sim/village.js), oben die
//          nächsten drei („Noch 2 Herzen bis …“). Ab der ersten Nebengeschichte darüber „Geschichten: 7 von 12 erzählt“ und je
//          Person eine Zeile (journalStories). data.day = Spieltag, damit Fabius' nächster Besuch dabeisteht.
//   Seite „Inschriften“ (tab-lore): nur mit data.lore = [{ id, order, title, text }…] (content/lore.js, 7W). Gelesene Einträge
//          (records.lore[id] = { by, tick, pos }) in der Reihenfolge der Vorgeschichte, ungelesene als Lücke; mit Miras erster
//          Freischaltung mit Titel. Fünf erzählt die Geschichte selbst (LORE_BY_CHAPTER, Korrektur G3), dort steht das Kapitel.
// createValleyMap({ world, blocks, places, budget = 3, auto = true }) → Kartenmaler
//   { image (ImageData des ganzen Tals), pixels, grid, update(records), changed(blocks?), pump(ms) → fertig?, ready(), heightAt(x, z) → Standhöhe | null,
//     onChange(fn) → abmelden, stats() → { tiles, filled, pending, ms, slices, worst }, dispose() }
//   Rechnet die Oberfläche je Kachel (16 × 16 Säulen) nur für besuchte Flächen und setzt das Bild in Zeilenscheiben zusammen,
//   höchstens budget Millisekunden je Bild (requestAnimationFrame, auto). Öffnen des Tagebuchs rechnet nichts nach.
import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { controlSvg } from './pixels.js';
import { MAP_HALO, TILE, createMapSurface, mapGrid, mapMarks, mapPixels, seenOf, tilesToFill, MARK_NAME, cleanMarkName } from '../sim/map.js';
import { fabiusReturn, friendHelps, friendNext, friendUnlocked, friendView, fundLine, markLimit, sideWait, villageDates, villageWishes, villageReputation, villageSideStory } from '../sim/village.js';
import { dayLengthOf, tickAt, timeOf } from '../sim/clock.js';
import { arrowFocus, controlText, panelKeys, touchOn, freeformHand, copyCheck, copyPayload, cleanName, blueprintName, blueprintRows, blueprintShape,
  sizeText, turnText, thingDef, SEASON_NAME, COPY_PROBLEMS, FREEFORM_LIMITS } from './hud.js';
import { itemDef } from '../content/items.js';
import { LORE_BY_CHAPTER, chapterLore } from '../content/lore.js';
import { PEOPLE, sideStoryOf } from '../content/people/index.js';
import { keep, patch, runs } from './patch.js';
import { compass } from './compass.js';

style('glimmer-journal', `
.glim-journal { position: absolute; inset: 0; z-index: 20; display: grid; place-items: center;
  padding: clamp(8px, 3%, 24px); background: #101e19a8; pointer-events: auto; container-type: size; }
.glim-journal[hidden] { display: none; }
.glim-journal-box { display: flex; flex-direction: column; width: min(660px, 100%); max-height: 100%; min-height: 0;
  box-sizing: border-box; padding: clamp(10px, 2.5cqw, 18px); font: 500 14px/1.45 system-ui, sans-serif; }
.glim-journal-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.glim-journal-head h2, .glim-journal h3, .glim-journal h4, .glim-journal p, .glim-journal ul, .glim-journal ol { margin: 0; }
.glim-journal-head h2 { font: bold 26px/1.1 Georgia, serif; color: #ffe3af; }
.glim-journal h3 { font: bold 22px/1.15 Georgia, serif; color: #ffe3af; overflow-wrap: anywhere; }
.glim-journal h4 { font-size: 15px; color: #ffe3af; }
.glim-journal button { min-width: 44px; min-height: 44px; padding: 6px 12px; font: inherit; font-weight: 700;
  cursor: pointer; touch-action: manipulation; }
.glim-journal button:disabled { opacity: .58; cursor: default; }
.glim .glim-journal .glim-board button[aria-pressed="true"], .glim .glim-journal .glim-board button[aria-checked="true"] { box-shadow: var(--lit); }
.glim-journal nav, .glim-journal-actions { display: flex; flex-wrap: wrap; gap: 6px; }
.glim-journal nav { margin: 9px 0; }
.glim-journal nav button { flex: 1 1 auto; }
.glim-journal-body { overflow: auto; overscroll-behavior: contain; scrollbar-gutter: stable;
  display: grid; align-content: start; gap: 10px; padding: 2px 6px 4px 2px; }
.glim-journal-card { display: grid; gap: 8px; padding: 10px 12px; }
.glim-journal-votes { list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 6px; padding: 0; }
.glim-journal-votes li { padding: 5px 8px; color: #f3ead1; background: #182b236b; border-left: 3px solid #81947c; }
.glim-journal-votes li[data-voted="true"] { border-color: #e3c180; }
.glim-journal-votes b { display: block; color: #ffe3af; }
.glim-journal-small, .glim-journal-caption { color: #ebdab8; font-size: 13px; }
.glim-journal-feedback:not(:empty) { padding: 5px 2px 0; color: #ffd298; }
.glim-journal-progress { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 4px 12px; }
.glim-journal-gifts, .glim-journal-legend { list-style: none; padding: 0; display: grid; gap: 4px; }
.glim-journal-gifts li, .glim-journal-legend li { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; }
.glim-journal-gifts [data-unlocked="true"] b { color: #caf0ad; }
.glim-journal-legend li { align-items: center; }
.glim-journal-legend li span { display: flex; align-items: center; gap: 8px; }
.glim-journal-legend li small { font-family: ui-monospace, monospace; color: #ebdab8; }
.glim-journal-legend div { display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: baseline; gap: 0 10px; flex: 1 1 0; min-width: 160px; text-align: right; }
.glim-journal-legend b { font-weight: 500; color: #f3ead1; }
.glim-journal-legend b + small { font-size: 11px; opacity: .8; }
.glim-journal-map { position: relative; min-height: clamp(155px, 36cqw, 270px); overflow: hidden;
  border: 2px solid #1e3125; background-color: #314c3b;
  background-image: linear-gradient(90deg, #90ac751f 1px, transparent 1px), linear-gradient(#90ac751f 1px, transparent 1px);
  background-size: 18px 18px; box-shadow: inset 0 0 0 2px #76906f; }
.glim-journal-north { position: absolute; top: 5px; right: 7px; color: #fff3d8; font: bold 13px ui-monospace, monospace; }
.glim-journal-pin { display: inline-block; flex: none; width: 10px; height: 10px; box-sizing: border-box;
  background: #d7bc91; border: 1px solid #25392b; box-shadow: 0 0 0 1px #172a20; }
.glim-journal-map .glim-journal-pin { position: absolute; transform: translate(-50%, -50%); }
.glim-journal-pin[data-kind="self"] { z-index: 1; width: 16px; height: 18px; background: none; border: 0; box-shadow: none; filter: drop-shadow(0 0 1px #0f1a14) drop-shadow(0 0 1px #0f1a14); }
.glim-journal-pin[data-kind="self"]::before { content: ''; display: block; width: 100%; height: 100%; background: linear-gradient(#f1ffe2, #9be08c);
  clip-path: polygon(50% 0, 100% 100%, 50% 74%, 0 100%); transform: rotate(var(--turn, 0deg)); }
.glim-journal-pin[data-kind="other"] { background: #a4d3ff; border: 2px solid #e6f4ff; }
.glim-journal-pin[data-kind="goal"] { width: 13px; height: 13px; background: #ffd467; transform: rotate(45deg); box-shadow: 0 0 0 1px #ffe4a0, 0 0 12px #f7bd4d; }
.glim-journal-map .glim-journal-pin[data-kind="goal"] { transform: translate(-50%, -50%) rotate(45deg); }
.glim-journal-pin[data-kind="proposal"] { background: transparent; border: 2px solid #d5bdff; }
.glim-journal-pin[data-kind="sky"] { width: 14px; height: 9px; background: #eef7ff; border: 1px solid #6f8fb3; box-shadow: 0 0 0 1px #1b2c3a, 0 0 9px #cfe8ff; }
.glim-journal-pin[data-kind="find"] { border-radius: 50%; background: #ffd46738; border: 2px dashed #ffe4a0; box-shadow: 0 0 0 1px #10201a99; }
.glim-journal-pin[data-kind="balloon"] { width: 10px; height: 13px; background: linear-gradient(#e8695a 0 55%, transparent 55% 75%, #8a5a2e 75%);
  border: 0; box-shadow: none; }
.glim-journal-memory { padding: 8px 0 4px 1.4em; display: grid; gap: 8px; }
.glim-journal details summary { min-height: 44px; padding-block: 10px; box-sizing: border-box; font-weight: 700; cursor: pointer; }
.glim-journal details summary:focus-visible { outline: 2px solid #fff4bf; }
.glim-journal nav button[hidden] { display: none; }
.glim-journal label { display: grid; gap: 4px; font-weight: 700; }
.glim-journal input[type="text"] { min-height: 44px; box-sizing: border-box; width: 100%; padding: 6px 10px; font: inherit; }
.glim-journal input[type="text"]:focus-visible { outline: 3px solid #fff4bf; outline-offset: -5px; }
.glim-journal-prints { list-style: none; padding: 0; display: grid; gap: 8px; }
.glim-journal-prints > li { display: grid; gap: 6px; padding: 8px 10px; background: #182b236b; border-left: 3px solid #81947c; }
.glim-journal-prints > li[data-selected="true"] { border-color: #e3c180; }
.glim-journal-prints > li[data-ready="false"] .glim-journal-ready { color: #ffc9a8; }
.glim-journal-print-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 10px; }
.glim-journal-print-head h4 { overflow-wrap: anywhere; }
.glim-journal-need { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 6px; font-size: 13px; }
.glim-journal-need li { padding: 2px 7px; background: #24352e; border: 1px solid #4b5d4f; }
.glim-journal-need li[data-missing="true"] { border-color: #e1866b; color: #ffd6c6; }
.glim-journal-ask { color: #ffd298; font-weight: 700; }
.glim-journal-shape { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; }
.glim-journal-shape svg { flex: none; width: clamp(96px, 30cqw, 150px); height: auto; max-height: 150px; image-rendering: pixelated;
  background: #24352e; border: 2px solid #1e3125; box-shadow: inset 0 0 0 1px #76906f; }
.glim-journal-shape p { flex: 1 1 140px; }
.glim-journal-frame { position: relative; margin-inline: auto; max-width: 100%; overflow: hidden; touch-action: manipulation;
  border: 2px solid #1e3125; box-shadow: inset 0 0 0 2px #76906f, 0 0 0 1px #0f1a14; background: #26392f; cursor: crosshair; }
.glim-journal-frame canvas { position: absolute; inset: 0; width: 100%; height: 100%; image-rendering: pixelated; image-rendering: crisp-edges; }
.glim-journal-frame .glim-journal-pin { position: absolute; transform: translate(-50%, -50%); }
.glim-journal-frame .glim-journal-pin[data-kind="goal"] { transform: translate(-50%, -50%) rotate(45deg); }
.glim-journal-frame .glim-journal-north { z-index: 1; text-shadow: 1px 1px #10201a; }
.glim-journal-pending { position: absolute; left: 5px; bottom: 5px; z-index: 1; max-width: calc(100% - 10px); box-sizing: border-box; padding: 2px 7px;
  background: #182b23d9; color: #ebdab8; font-size: 13px; pointer-events: none; }
.glim-journal-pin[data-kind="mark"] { width: 16px; height: 16px; background: #fff1c4; border: 2px solid #6b3d22; color: #4a2512;
  font: bold 10px/12px ui-monospace, monospace; text-align: center; box-shadow: 0 0 0 1px #fff7dd, 1px 2px 0 #10201a; }
.glim-journal-pin[data-kind="mark"][data-selected="true"] { background: #ffd467; box-shadow: 0 0 0 2px #fff7dd, 0 0 10px #ffd467; }
.glim-journal-pin[data-kind="spot"] { width: 15px; height: 15px; background: transparent; border: 2px dashed #fff4bf; box-shadow: 0 0 0 1px #10201a; }
.glim-journal-marks { list-style: none; padding: 0; display: grid; gap: 6px; }
.glim-journal-marks > li { display: grid; gap: 4px; padding: 6px 8px; background: #182b236b; border-left: 3px solid #e3c180; }
.glim-journal-marks .glim-journal-print-head b { font-family: ui-monospace, monospace; color: #ffe3af; margin-right: 6px; }
.glim-journal-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: end; }
.glim-journal-row label { flex: 1 1 160px; }
.glim-journal-hearts { display: inline-flex; flex-wrap: wrap; gap: 1px; vertical-align: middle; }
.glim-journal-hearts svg { width: 12px; height: 12px; color: #ff7aa2; }
.glim-journal-hearts svg[data-on="false"] { color: #5d6e62; }
.glim-journal-people { list-style: none; padding: 0; display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(min(250px, 100%), 1fr)); }
.glim-journal-people > li { display: grid; gap: 4px; align-content: start; padding: 8px 10px; background: #182b236b; border-left: 3px solid #81947c; }
.glim-journal-people .glim-journal-print-head h4 { font-size: 15px; }
.glim-journal-unlocks { list-style: none; padding: 0; display: grid; gap: 3px; font-size: 13px; }
.glim-journal-unlocks li { padding-left: 16px; position: relative; color: #d9ccb0; }
.glim-journal-unlocks li[data-stage="active"] { color: #ffe3af; }
.glim-journal-unlocks small { display: block; color: #ebdab8; font-size: 12px; }
.glim-journal-unlocks li::before { content: '·'; position: absolute; left: 4px; color: #9fb093; }
.glim-journal-unlocks li[data-unlocked="true"] { color: #caf0ad; }
.glim-journal-unlocks li[data-unlocked="true"]::before { content: '✓'; color: #caf0ad; left: 1px; }
.glim-journal-lore { list-style: none; padding: 0; display: grid; gap: 8px; counter-reset: lore; }
.glim-journal-lore > li { display: grid; gap: 4px; padding: 8px 10px; background: #182b236b; border-left: 3px solid #e3c180; }
.glim-journal-lore > li[data-read="false"] { border-left-style: dashed; border-color: #5d6e62; color: #b9b29d; background: #1a2a2240; }
.glim-journal-lore p { font-family: Georgia, serif; font-style: italic; }
/* Handy quer im Fenster: unter 300 Pixel Höhe rücken Reiter und Schließen in eine Zeile, der Inhalt bekommt den Platz. Der Titel bleibt für Vorlesehilfen */
@container (min-width: 600px) and (max-height: 300px) {
  .glim-journal-box { position: relative; width: 100%; margin-block: -16px; max-height: calc(100% + 32px); padding: 8px 10px; }
  .glim-journal-head { position: absolute; top: 8px; right: 10px; }
  .glim-journal-head h2 { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .glim-journal nav { margin: 0 52px 6px 0; }
  .glim-journal nav button { padding: 6px 8px; }
}
`);

const same = (a, b) => a && b && a.every((value, i) => value === b[i]);
const hasPos = (pos) => Array.isArray(pos) && pos.length === 3 && pos.every(Number.isFinite);
const coords = (pos) => hasPos(pos) ? pos.join(' / ') : '';
const label = (id) => id ? id[0].toUpperCase() + id.slice(1).replace(/[-_]/g, ' ') : '';
const SITES = {
  weidenhang: { name: 'Hof Weidenhang', anchor: 'door' },
  lindhain: { name: 'Dorf Lindhain', anchor: 'market' },
  altwald: { name: 'Altwald', anchor: 'eingang' },
  spiegelsee: { name: 'Spiegelsee', anchor: 'eingang' },
  kammgebirge: { name: 'Kammgebirge', anchor: 'eingang' },
  daemmermoor: { name: 'Dämmermoor', anchor: 'eingang' },
  himmelsinseln: { name: 'Himmelsinseln', anchor: 'korb-inseln', kind: 'sky' },
  stollen: { name: 'Probestollen', anchor: 'eingang', trial: true },        // nur in Welten der Hofprobe auf der Karte (B27)
};
/** Anker, die den Ballon tragen (Kennung beginnt mit ballon oder korb). Die Partie kann die Orte auch selbst als balloon übergeben. */
const BALLOON = /^(ballon|korb)/;

/** Die eigene Figur zuerst. Die andere heißt wie im Spiel (names aus playerNames), ohne Namen „Die andere“ (Korrekturen B16). */
export function journalActors(actors, actorId, names = null) {
  return Object.entries(actors ?? {}).map(([id, actor]) => ({
    id,
    kind: id === actorId ? 'self' : 'other',
    name: id === actorId ? 'Du' : names?.other || 'Die andere',
    pos: hasPos(actor.pos) ? actor.pos.map(Math.floor) : null,
  })).sort((a, b) => Number(b.id === actorId) - Number(a.id === actorId));
}

/**
 * Der aktuell gültige Marker kommt aus dem Interpreter, auch nach einem Ruf an eine neue Stelle.
 * Orte: ein Stecknadel je Ort (Himmelsinseln mit kind 'sky'). Ballon: je Ort ein Pin kind 'balloon' am ersten Anker
 * ballon… oder korb… (genau 'ballon' bevorzugt); balloon = [{ pos, placeId? }] ersetzt diese Ableitung.
 * trial: Welt der Hofprobe, nur dort steht der Probestollen auf der Karte.
 * find: Kreis um den wandernden Fund { pos, radius } (sim/finds.js, W8), ein Pin kind 'find' mit radius.
 */
export function journalPins({ actors, actorId, anchors, view, balloon = null, names = null, trial = false, find = null }) {
  const sites = new Map();
  const balloons = new Map();
  for (const { placeId, id, pos } of anchors ?? []) {
    if (!hasPos(pos)) continue;
    const site = SITES[placeId];
    if (site?.trial && !trial) continue;
    if (!sites.has(placeId) || id === site?.anchor) {
      sites.set(placeId, { id: placeId, kind: site?.kind ?? 'place', name: site?.name ?? label(placeId), pos });
    }
    if (!balloon && BALLOON.test(id) && (!balloons.has(placeId) || id === 'ballon')) balloons.set(placeId, pos);
  }
  const ships = (balloon ?? [...balloons].map(([placeId, pos]) => ({ placeId, pos }))).filter((b) => hasPos(b?.pos));
  const ballonPins = ships.map(({ placeId, pos }, i) => ({ id: `balloon-${placeId ?? i}`, kind: 'balloon',
    name: ships.length > 1 && placeId ? `Ballon · ${SITES[placeId]?.name ?? label(placeId)}` : 'Ballon', pos }));
  const goal = hasPos(view?.mark) ? [{ id: 'goal', kind: 'goal', name: view.agree === 'start' ? 'Story-Stein' : view.title, pos: view.mark }] : [];
  if (hasPos(view?.partnerMark)) goal.push({ id: 'partnerMark', kind: 'goal', name: 'Zweite Station', pos: view.partnerMark });
  const figures = journalActors(actors, actorId, names);
  const proposal = (view?.agree === 'start' ? figures : []).flatMap(({ id, name }) => {
    const pos = view.votes?.relocate?.[id];
    return hasPos(pos) ? [{ id, kind: 'proposal', name: `${name} · Rufziel`, pos }] : [];
  });
  const glint = hasPos(find?.pos) ? [{ id: 'find', kind: 'find', name: 'Etwas glitzert hier', pos: find.pos, radius: find.radius }] : [];
  return [...sites.values(), ...ballonPins, ...glint, ...figures.filter(({ pos }) => pos), ...goal, ...proposal];
}

/**
 * Verlauf: je begonnenem Kapitel die erledigten Schritte und am Ende der Abschluss. Schritte mit memory: null fehlen (G18).
 * text ist, was der Verlauf erzählt: memory, sonst der Text des Schritts.
 */
export function journalHistory(chapters, records) {
  return Object.values(chapters ?? {}).flatMap((chapter) => {
    const record = records?.story?.[chapter.id];
    if (!record) return [];
    const complete = record.step === chapter.steps.at(-1)?.id;
    const steps = chapter.steps.filter(({ id, next, memory }) => (next === null ? complete : record.done?.includes(id) && memory !== null))
      .map(({ id, title, text, memory }) => ({ id, title, text: memory ?? text.both }));
    return steps.length ? [{ id: chapter.id, name: chapter.name, complete, steps }] : [];
  });
}

/** Spieltag eines Datensatzes (Inschrift gelesen, Markierung gesetzt) nach der Tageslänge der Welt (7N), nicht der festen 14. */
export const recordDay = (tick, records) => timeOf(tick, dayLengthOf(records)).day;

const heartsText = (n) => `${n} ${n === 1 ? 'Herz' : 'Herzen'}`;
const STORY_ORDER = ['active', 'locked', 'waiting', 'completed'];
/** Stand aller Nebengeschichten: je Person eine Zeile, offene zuerst. Vor der ersten gibt es keine Zeilen. */
export function journalStories(records, { day = null, nameOf = (id) => id } = {}) {
  const state = { records: records ?? {}, clock: { tick: day ? tickAt(day, 6, 0, dayLengthOf(records)) : 0 } };
  const views = PEOPLE.map(({ id, name }) => ({ id, name, side: villageSideStory(state, id) }));
  if (views.every(({ side }) => !side)) return { told: 0, count: 0, rows: [] };
  const rows = views.map(({ id, name, side }) => {
    if (!side) return { personId: id, name, stage: 'waiting', text: `${sideStoryOf(id).title} · ${sideWait(state.records, id, day ?? 1)}` };
    const { title, stage, step, index, count } = side;
    const parts = [title];
    if (stage === 'locked') parts.push(`noch ${heartsText(side.requiredReputation - villageReputation(state, id))}`);
    else if (stage === 'completed') parts.push('erzählt');
    else {
      parts.push(`Schritt ${index} von ${count}`);
      if (step.request) parts.push(`braucht ${step.request.count} × ${nameOf(step.request.itemId)}`);
      if (step.kind === 'together') parts.push('kommt beide');
      if (step.kind === 'choose') parts.push('einigt euch');
    }
    const back = id === 'fabius' ? fabiusReturn(day) : null;
    if (back) parts.push(`wieder da am ${back.dayOfSeason}. ${SEASON_NAME[back.season]}`);
    return { personId: id, name, stage, text: parts.join(' · ') };
  });
  return { told: rows.filter(({ stage }) => stage === 'completed').length, count: rows.length,
    rows: rows.sort((a, b) => STORY_ORDER.indexOf(a.stage) - STORY_ORDER.indexOf(b.stage)) };
}

/**
 * Inschriften in der Reihenfolge der Vorgeschichte: gelesen mit Text, ungelesen als Lücke (7W liefert lore, technik.md 16.1).
 * chapter: Kennung des Kapitels, das diese Inschrift erzählt (auch vorher), sonst null. Mit seinem Schritt gilt sie als gelesen.
 */
export function journalLore(lore, records) {
  const read = records?.lore && typeof records.lore === 'object' ? records.lore : {};
  return (Array.isArray(lore) ? lore : []).filter((e) => e && typeof e.id === 'string')
    .map((e, i) => ({ e, i })).sort((a, b) => (a.e.order ?? a.i) - (b.e.order ?? b.i) || a.i - b.i)
    .map(({ e }, n) => {
      const r = Object.hasOwn(read, e.id) ? read[e.id] : null;
      const known = Boolean(r || chapterLore(e.id, records));
      return { id: e.id, n: n + 1, title: e.title, text: known ? e.text : null, read: known, by: r?.by ?? null, tick: r?.tick ?? null, chapter: LORE_BY_CHAPTER[e.id]?.chapter ?? null };
    });
}

/**
 * Ausschnitt der Karte in Blöcken { x0, z0, w, d }: umfasst Punkte und besuchte Zellen mit Rand, mindestens 48 Blöcke,
 * Seitenverhältnis zwischen 4:5 und 3:2, innerhalb der Weltgrenzen (grid). Ohne grid: nur die Punkte.
 */
export function mapView(points, seen = null, grid = null) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  const add = (x, z) => { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, z + 1); };
  for (const p of points) add(Math.floor(p[0]), Math.floor(p[2]));
  if (seen && grid) {
    for (let i = 0; i < grid.cells; i++) {
      if (!((seen.ground[i >> 3] | seen.sky[i >> 3]) >> (i & 7) & 1)) continue;
      const x = grid.x0 + (i % grid.cols) * grid.cell, z = grid.z0 + Math.floor(i / grid.cols) * grid.cell;
      add(x, z); add(x + grid.cell - 1, z + grid.cell - 1);
    }
  }
  if (x0 === Infinity) return grid ? { x0: grid.x0, z0: grid.z0, w: grid.w, d: grid.d } : { x0: -24, z0: -24, w: 48, d: 48 };
  const pad = 6;
  x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
  const grow = (lo, hi, size) => { const more = size - (hi - lo); return more > 0 ? [lo - Math.floor(more / 2), hi + Math.ceil(more / 2)] : [lo, hi]; };
  [x0, x1] = grow(x0, x1, 48);
  [z0, z1] = grow(z0, z1, 48);
  if ((x1 - x0) / (z1 - z0) > 1.5) [z0, z1] = grow(z0, z1, Math.ceil((x1 - x0) / 1.5));
  if ((x1 - x0) / (z1 - z0) < 0.8) [x0, x1] = grow(x0, x1, Math.ceil((z1 - z0) * 0.8));
  if (grid) {
    const fit = (lo, hi, min, max) => {
      const size = Math.min(hi - lo, max - min);
      const a = Math.max(min, Math.min(lo, max - size));
      return [a, a + size];
    };
    [x0, x1] = fit(x0, x1, grid.x0, grid.x0 + grid.w);
    [z0, z1] = fit(z0, z1, grid.z0, grid.z0 + grid.d);
  }
  return { x0, z0, w: x1 - x0, d: z1 - z0 };
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Kartenmaler je Partie: Oberfläche und Bild der besuchten Flächen, in kleinen Scheiben je Bild gerechnet (siehe Kopf). */
export function createValleyMap({ world, blocks, places = [], budget = 3, auto = true } = {}) {
  const grid = mapGrid(world.bounds);
  const surface = createMapSurface(world, { places });
  const { w, d } = surface;
  const pixels = new Uint8ClampedArray(w * d * 4);
  // Nur Bytes, keine eigene Leinwand: das Tagebuch kopiert seinen Ausschnitt mit putImageData (kein Rücklesen von der GPU).
  const image = typeof ImageData === 'function' ? new ImageData(pixels, w, d) : null;
  const dirty = new Uint8Array(d);
  let dirtyCount = 0;
  let seen = { ground: new Uint8Array(grid.bytes), sky: new Uint8Array(grid.bytes), places: false };
  let key = null;
  let contours = false;
  let queue = [];
  let frame = 0;
  let disposed = false;
  const listeners = new Set();
  const stats = { tiles: 0, filled: 0, started: null, readyAt: null, slices: 0, worst: 0 };

  const markRows = (z0, z1) => {
    for (let z = Math.max(0, z0); z < Math.min(d, z1); z++) if (!dirty[z]) { dirty[z] = 1; dirtyCount++; }
  };
  const begin = () => { if (stats.readyAt !== null || stats.started === null) { stats.started = now(); stats.readyAt = null; } };
  function requeue() {
    queue = tilesToFill(surface, seen, grid);
    stats.tiles = stats.filled + queue.length;
    if (queue.length || dirtyCount) begin();
    kick();
  }
  function kick() {
    if (!auto || frame || disposed || (!queue.length && !dirtyCount)) return;
    const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    frame = raf(() => { frame = 0; if (!pump(budget)) kick(); });
  }
  function pump(ms = budget) {
    if (disposed) return true;
    const t0 = now();
    let painted = false;
    while (queue.length && now() - t0 < ms) {
      const [tx, tz] = queue.shift();
      surface.fillTile(tx, tz);
      stats.filled++;
      markRows(tz * TILE - MAP_HALO, (tz + 1) * TILE + MAP_HALO);
    }
    while (dirtyCount && now() - t0 < ms) {
      let z0 = dirty.indexOf(1);
      let z1 = z0;
      while (z1 < d && dirty[z1] && z1 - z0 < 24) { dirty[z1] = 0; dirtyCount--; z1++; }
      mapPixels(surface, seen, grid, { blocks, contours, out: pixels, rows: [z0, z1] });
      painted = true;
    }
    const spent = now() - t0;
    if (spent > 0 || painted) { stats.slices++; stats.worst = Math.max(stats.worst, spent); }
    const done = !queue.length && !dirtyCount;
    if (done && stats.readyAt === null && stats.started !== null) stats.readyAt = now();
    if (painted) for (const fn of listeners) fn();
    return done;
  }
  return {
    image, pixels, grid, surface,
    update(records) {
      const next = JSON.stringify([records?.mapSeen?.main ?? null, friendHelps(records ?? {}, 'contours').length > 0]);
      if (next === key) return;
      key = next;
      seen = seenOf(records, grid);
      contours = friendHelps(records ?? {}, 'contours').length > 0;
      markRows(0, d);
      requeue();
    },
    changed(blocks) {
      const tiles = surface.invalidate(blocks ?? null);
      stats.filled = Math.max(0, stats.filled - tiles.length);
      requeue();
    },
    pump,
    ready: () => !queue.length && !dirtyCount,
    seen: () => seen,
    /** Standhöhe über der gezeichneten Oberfläche oder null (Kachel noch nicht gerechnet). */
    heightAt(x, z) {
      const lx = Math.floor(x) - grid.x0, lz = Math.floor(z) - grid.z0;
      if (lx < 0 || lz < 0 || lx >= w || lz >= d || !surface.ready[Math.floor(lx / TILE) + Math.floor(lz / TILE) * surface.tiles[0]]) return null;
      const i = lx + lz * w;
      const skyY = surface.skyY[i];
      const inSky = skyY >= 0 && (seen.sky[(Math.floor(lx / grid.cell) + Math.floor(lz / grid.cell) * grid.cols) >> 3] >> ((Math.floor(lx / grid.cell) + Math.floor(lz / grid.cell) * grid.cols) & 7)) & 1;
      const y = inSky ? skyY : surface.topY[i];
      return y >= 0 ? y + 1 : null;
    },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    stats: () => ({ tiles: stats.tiles, filled: stats.filled, pending: queue.length, rows: dirtyCount,
      ms: stats.readyAt !== null && stats.started !== null ? stats.readyAt - stats.started : null, slices: stats.slices, worst: stats.worst }),
    dispose() { disposed = true; listeners.clear(); },
  };
}

/** Was bei einer Lücke steht (Korrektur W3). Fünf erzählt die Geschichte selbst, sie stehen auf keinem Stein. */
const LORE_GAP = Object.freeze({
  stone: 'Noch nicht gefunden. Es gibt Steine am See, im Berg, im Moor und über den Wolken.',
  chapter: 'Noch nicht erfahren. Davon erzählt euch eure Geschichte.',
});

function historyCard(history, opened, onToggle, recap) {
  return h('section.glim-inset.glim-journal-card', {},
    h('h3', recap ? 'Erlebnisse wiederholen' : 'Wo waren wir?'),
    history.length ? history.map(({ id, name, complete, steps }) => {
      const summary = runs(h('summary', { dataset: { key: `history-${id}` } }, name, complete ? ' · abgeschlossen' : ''),
        { click: (event) => onToggle(id, !event.currentTarget.parentElement.open) });
      return h('details', { open: opened.has(id), dataset: { id } }, summary,
        h('ol.glim-journal-memory', {}, steps.map(({ title, text }) => h('li', {}, h('h4', title), h('p', text)))));
    }) : h('p', 'Eure abgeschlossenen Stationen erscheinen hier.'));
}

/** Der Abspann gehört zu diesem Schritt (15.2). */
export const CREDITS_STEP = Object.freeze({ chapterId: 'finale', stepId: 'abspann' });
export const isCreditsStep = (view) => view?.chapterId === CREDITS_STEP.chapterId && view?.id === CREDITS_STEP.stepId;
/** Der Abspann ist beendet (story.finale.done enthält abspann): das Tagebuch bietet ihn zum Wiedersehen an. */
export const creditsSeen = (records) => Boolean(records?.story?.[CREDITS_STEP.chapterId]?.done?.includes(CREDITS_STEP.stepId));

export function mountJournal(root, { onAct = () => {}, onClose = () => {}, onForm = () => {}, onGift = () => {}, onFreeform = () => {},
  onCredits = () => {}, onScene = () => {}, blocks = null, items = itemDef, helpers = {}, map = null } = {}) {
  const button = (text, key, { onclick, ...props } = {}) => runs(h('button', { type: 'button', dataset: { key }, ...props }, text), { click: onclick });
  /** Eingabefeld: jede Eingabe an onInput(text), enable(text) schaltet den Knopf mit dem Schlüssel save frei, die Eingabetaste drückt ihn. */
  const field = (key, value, save, { onInput, enable, ...props }) => runs(h('input', { type: 'text', value, autocomplete: 'off', spellcheck: false,
    dataset: { key, save }, ...props }), { input: (event) => { onInput(event.target.value); at(save).disabled = !enable(event.target.value); } });
  /** Das gezeichnete Element zu einem Schlüssel. */
  const at = (key) => [...body.querySelectorAll('[data-key]')].find((item) => item.dataset.key === key);
  const body = h('div.glim-journal-body');
  const feedback = h('p.glim-journal-feedback', { role: 'status' });
  const closeButton = button('×', 'close', { 'aria-label': 'Tagebuch schließen', onclick: () => close(true) });
  const tabs = new Map([['chapter', 'Kapitel'], ['map', 'Karte'], ['history', 'Verlauf'], ['village', 'Dorf'], ['lore', 'Inschriften'], ['scenes', 'Szenen'],
    ['blueprints', 'Blaupausen']].map(([key, name]) => [
    key, button(name, `tab-${key}`, { onclick: () => select(key) }),
  ]));
  const dialog = h('div.glim-board.glim-journal-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Tagebuch' },
    h('header.glim-journal-head', {}, h('h2', 'Tagebuch'), closeButton),
    h('nav', { 'aria-label': 'Tagebuchseiten' }, [...tabs.values()]), body, feedback);
  const el = h('div.glim-journal', { hidden: true, dataset: { glimUi: '', view: 'journal', open: 'false' } }, dialog);
  root.append(el);

  let page = 'chapter';
  let data = {};
  let release;
  let previousFocus;
  let signature;
  let drawn = null;              // Seite, die gerade im Bild steht
  let disposed = false;
  let recap = false;
  let confirming = null;         // Blaupause, deren Löschen gerade nachgefragt wird
  let draft = { key: '', name: '' };   // Name der neuen Blaupause, je Eckenpaar
  const opened = new Set();
  const isOpen = () => !el.hidden;
  // Karte (7M): gewählte Stelle, Name der neuen Markierung, laufendes Umbenennen und Rückfrage beim Entfernen
  let spot = null;
  let markDraft = '';
  let renaming = null;            // { id, name }
  let removing = null;            // Kennung der Markierung
  let shownView = null;           // Ausschnitt des zuletzt gezeichneten Bilds
  const mapCanvas = map ? h('canvas', { 'aria-hidden': 'true' }) : null;
  function drawMap() {
    if (!mapCanvas || !shownView) return;
    const { x0, z0, w, d } = shownView;
    if (mapCanvas.width !== w) mapCanvas.width = w;
    if (mapCanvas.height !== d) mapCanvas.height = d;
    const g = mapCanvas.getContext('2d');
    if (!g || !map.image) return;
    const sx = x0 - map.grid.x0, sz = z0 - map.grid.z0;
    g.putImageData(map.image, -sx, -sz, sx, sz, w, d);
  }
  // Neue Bildzeilen nur ins Bild kopieren; ist der Maler fertig, verschwindet der Hinweis „wird noch gezeichnet“.
  const offMap = map?.onChange(() => {
    if (!isOpen() || page !== 'map') return;
    if (map.ready() && body.querySelector('[data-view="map-pending"]')) { signature = null; render(); } else drawMap();
  });

  const voteText = (value) => value === true ? 'Zugestimmt' : typeof value === 'string' ? label(value) : hasPos(value) ? coords(value) : 'Offen';
  const votes = (figures, values = {}, name = 'Zustimmungen') => h('ul.glim-journal-votes', { 'aria-label': name },
    figures.map(({ id, kind, name }) => h('li', { dataset: { who: kind, voted: String(Object.hasOwn(values, id)) } },
      h('b', name), voteText(values[id]))));
  const from = () => (data.names?.other ? `von ${data.names.other}` : 'der anderen');
  const act = (text, key, kind, payload, props) => button(text, key, { onclick: () => onAct(kind, payload), ...props });

  function stoneCard(view, figures, target, payload) {
    const values = view.votes?.relocate;
    const own = values?.[data.actorId];
    const other = values?.[figures.find(({ kind }) => kind === 'other')?.id];
    const agree = (text, key, pos, props) => act(text, key, 'story.agree', { ...payload, purpose: 'relocate', target: pos }, props);
    return h('section.glim-inset.glim-journal-card', { dataset: { id: 'stone' } }, h('h4', 'Story-Stein hierher rufen'),
      h('p.glim-journal-small', 'Visiere vor dem Öffnen eine freie Zelle auf festem Boden in eurer gemeinsamen Reichweite an.'),
      votes(figures, values, 'Vorschläge für den neuen Story-Stein'),
      h('div.glim-journal-actions', {}, agree('Anvisierten Platz vorschlagen', 'relocate', target,
        { disabled: !hasPos(target), 'aria-pressed': String(Boolean(same(own, target))) }),
      hasPos(other) ? agree(`Platz ${from()} übernehmen`, 'relocate-other', other, { class: 'main' }) : null),
      hasPos(target) ? h('p.glim-journal-small', `Anvisierter Platz ${coords(target)}`) : null);
  }

  function progression(view, figures, target) {
    const payload = { chapterId: view.chapterId, stepId: view.id };
    const purpose = view.agree;
    const common = h('section.glim-inset.glim-journal-card', { dataset: { id: `${view.chapterId}/${view.id}` } },      // neuer Schritt, neue Knöpfe
      h('h3', view.title), h('p.glim-journal-caption', view.chapterName), h('p', view.text));
    if (isCreditsStep(view)) {
      const values = view.votes?.[purpose || 'step'];
      const own = values?.[data.actorId] === true;
      common.append(votes(figures, values),
        h('p.glim-journal-small', own ? `Du hast den Abspann gesehen. Sobald ${data.names?.other || 'die andere'} ihn auch beendet, geht es weiter.`
          : 'Schaut euch den Abspann an. Am Ende oder beim Überspringen stimmst du dem Abschluss zu.'),
        h('div.glim-journal-actions', {}, button(own ? 'Abspann noch einmal ansehen' : 'Abspann ansehen', 'credits',
          { class: 'main', onclick: () => onCredits() })));
      return common;
    }
    if (purpose === 'start' || purpose === 'step') {
      const values = view.votes?.[purpose];
      common.append(votes(figures, values), h('div.glim-journal-actions', {}, act(
        purpose === 'start' ? 'Kapitel beginnen' : 'Zustimmen', 'agree', 'story.agree', { ...payload, purpose },
        { class: 'main', 'aria-pressed': String(values?.[data.actorId] === true) })));
    }
    if (purpose === 'stations') {
      const current = view.votes?.stations ?? {};
      const titles = { mark: 'Erste Station', partnerMark: 'Zweite Station' };
      common.append(votes(figures, Object.fromEntries(Object.entries(current).map(([id, station]) =>
          [id, data.away?.[id] ? `${titles[station]} · bestätigt, aber nicht mehr am Platz` : titles[station]]))),
        h('div.glim-journal-actions', {}, Object.entries(titles).map(([station, name]) =>
          act(`${name} bedienen · ${coords(view[station])}`, station, 'story.agree', { ...payload, purpose, station },
            { 'aria-pressed': String(current[data.actorId] === station) }))));
    }
    if (purpose === 'encounter' && view.encounter) {
      const fight = view.encounter;
      if (view.peaceful) {
        const values = view.votes?.riddle;
        if (!fight.calm) common.append(h('h4', fight.ask), votes(figures, Object.fromEntries(Object.entries(values ?? {}).map(([id, choice]) => [id, fight.labels[choice] ?? choice])), 'Eure Antworten'),
          h('div.glim-journal-actions', {}, fight.choices.map((choice) => act(fight.labels[choice], `riddle-${choice}`, 'story.agree',
            { ...payload, purpose: 'riddle', choice }, { 'aria-pressed': String(values?.[data.actorId] === choice) }))));
      } else {
        common.append(h('p', {}, `Runde ${fight.round} von ${fight.requiredHits}.`), h('p.glim-journal-small', 'Lieber mit Köpfchen? Stellt auf Friedlich um.'));
      }
    }
    return purpose === 'start' ? [common, stoneCard(view, figures, target, payload)] : common;
  }

  function settings(abilities, peaceful, formActive) {
    const gifts = { wasserform: 'Wasserform', steinruf: 'Steinruf', lichtsaat: 'Lichtsaat', freiform: 'Freies Formen' };
    return h('section.glim-inset.glim-journal-card', { dataset: { id: 'settings' } },
      h('div.glim-journal-progress', {}, h('h4', 'Spielweise'),
        act(`Friedlich: ${peaceful ? 'an' : 'aus'}`, 'peaceful', 'story.peaceful', { enabled: !peaceful },
          { role: 'switch', 'aria-checked': String(peaceful) })),
      h('p.glim-journal-small', 'Gilt für euch beide. Nachts kommen keine Schatten und keine Wesen, und Wächter löst ihr mit einem Rätsel statt mit Schlägen. Ihr könnt jederzeit wechseln.'),
      h('h4', 'Gaben'), h('ul.glim-journal-gifts', {}, [['thread', 'Glimmerfaden'], ['formstab', 'Formstab'], ...Object.entries(gifts)].map(([id, name]) =>
        h('li', { dataset: { ability: id, unlocked: String(Boolean(abilities?.[id])) } }, name,
          h('b', !abilities?.[id] ? 'Noch verborgen' : `Freigeschaltet · ${id === 'thread' ? controlText('thread', touchOn(root)) : 'unten auswählen'}`)))),
      abilities?.formstab ? h('div.glim-journal-actions', {}, button(formActive ? 'Formstab ablegen' : 'Formstab benutzen',
        'formstab', { 'aria-pressed': String(Boolean(formActive)), onclick: () => onForm() })) : null,
      h('div.glim-journal-actions', {}, Object.entries(gifts).filter(([id]) => abilities?.[id]).map(([id, name]) =>
        button(name + (data.gift === id ? ' ablegen' : ' benutzen'), id,
          { 'aria-pressed': String(data.gift === id), onclick: () => onGift(id) }))),
      creditsSeen(data.records) ? h('div.glim-journal-actions', {}, button('Abspann wiedersehen', 'credits', { onclick: () => onCredits() })) : null);
  }

  /** Seite „Blaupausen“ (15.5): neue Blaupause benennen, Liste mit Bedarf, Vorlage umformen und in die Hand nehmen. */
  function blueprintPage() {
    const records = data.records ?? {};
    const prints = records.blueprint ?? {};
    const inventory = records.inventory?.[data.actorId] ?? { items: {} };
    const hand = freeformHand(data.freeform);
    const rows = blueprintRows(prints, inventory, helpers.blueprintNeed);
    const count = rows.length;
    const nameOf = (id) => thingDef(blocks, id, items)?.name ?? label(String(id).replace(/^(block|item)\./, ''));
    const free = (text, key, event, props) => button(text, key, { onclick: () => onFreeform(event), ...props });
    const intro = h('section.glim-inset.glim-journal-card', {},
      h('div.glim-journal-progress', {}, h('h3', 'Freies Formen'), h('span.glim-journal-small', `${count} von ${FREEFORM_LIMITS.blueprints} Blaupausen`)),
      h('p.glim-journal-small', 'Markiere mit Setzen zwei Ecken eines Bauwerks und gib ihm einen Namen. Eine Blaupause setzt ihr später gedreht oder gespiegelt aus eurem eigenen Material neu.'),
      h('div.glim-journal-actions', {}, free(hand.mode === 'copy' && hand.corners.length ? 'Ecken neu markieren' : 'Ecken markieren', 'bp-mark',
        { type: 'copy', hold: true }, { disabled: count >= FREEFORM_LIMITS.blueprints })),
      count >= FREEFORM_LIMITS.blueprints ? h('p.glim-journal-small', COPY_PROBLEMS.full) : null);
    const cards = [intro];

    if (hand.mode === 'copy' && hand.corners.length === 2) {
      const check = copyCheck({ hand, blueprints: prints });
      const key = hand.corners.map((c) => c.join(',')).join('|');
      if (draft.key !== key) draft = { key, name: blueprintName(prints) };
      const save = button('Speichern', 'bp-save', { class: 'main', onclick: () => {
        const payload = copyPayload(hand, draft.name);
        if (payload && check.ok) onAct('blueprint.copy', payload);
      } });
      const enable = (name) => check.ok && !!cleanName(name);
      const input = field('bp-name', draft.name, 'bp-save', { maxLength: FREEFORM_LIMITS.name, onInput: (name) => { draft.name = name; }, enable });
      save.disabled = !enable(draft.name);
      cards.push(h('section.glim-inset.glim-journal-card', { dataset: { id: 'bp-new', view: 'bp-new' } }, h('h4', 'Neue Blaupause'),
        h('p.glim-journal-small', `Von ${coords(hand.corners[0])} bis ${coords(hand.corners[1])} · ${sizeText(check.size)}`),
        check.ok ? null : h('p.glim-journal-ask', COPY_PROBLEMS[check.reason]),
        h('label', {}, 'Name', input),
        h('div.glim-journal-actions', {}, save, free('Verwerfen', 'bp-discard', { type: 'copy' }))));
    }

    const chosen = hand.mode === 'place' ? prints[hand.id] : null;
    if (chosen) {
      const row = rows.find(({ id }) => id === hand.id);
      const shape = blueprintShape(chosen, hand, helpers.blueprintCells);
      const size = shape?.size ?? row?.size;
      cards.push(h('section.glim-inset.glim-journal-card', { dataset: { view: 'bp-shape', id: hand.id, turn: String(hand.turn), mirror: hand.mirror ?? '' } },
        h('h4', `Vorlage: ${row?.name ?? hand.id}`),
        h('div.glim-journal-shape', {}, shapeSvg(shape),
          h('p.glim-journal-small', `${sizeText(size)} Blöcke Platz · ${turnText(hand.turn, hand.mirror) || 'wie kopiert'}. `,
            'Die markierte Ecke kommt an die Zelle, auf die du zielst. Norden ist oben.')),
        h('div.glim-journal-actions', {},
          free('Drehen ↻', 'bp-turn', { type: 'turn' }),
          ...[[null, 'Nicht spiegeln'], ['x', 'An X spiegeln'], ['z', 'An Z spiegeln']].map(([axis, text]) =>
            free(text, `bp-mirror-${axis ?? 'none'}`, { type: 'mirror', axis }, { 'aria-pressed': String(hand.mirror === axis) }))),
        row && !row.ready ? h('p.glim-journal-ask', 'Dir fehlt noch Material, siehe Liste.') : null,
        h('div.glim-journal-actions', {}, free('Zum Setzen in die Hand nehmen', 'bp-hold', { type: 'hold' }, { class: 'main' }))));
    }

    cards.push(h('section.glim-inset.glim-journal-card', { dataset: { id: 'bp-list' } }, h('h4', 'Eure Blaupausen'),
      rows.length ? h('ul.glim-journal-prints', {}, rows.map((row) => {
        const selected = hand.mode === 'place' && hand.id === row.id;
        const ask = confirming === row.id;
        return h('li', { dataset: { id: row.id, selected: String(selected), ready: String(row.ready) } },
          h('div.glim-journal-print-head', {}, h('h4', row.name), h('span.glim-journal-small', `${sizeText(row.size)} · ${row.blocks} Blöcke`)),
          h('ul.glim-journal-need', { 'aria-label': `Bedarf für ${row.name}` }, row.need.map((n) => h('li', { dataset: { item: n.id, missing: String(n.missing > 0) } },
            `${nameOf(n.id)} ${n.need} · ${n.have} da`))),
          h('p.glim-journal-small.glim-journal-ready', row.ready ? 'Dein Bestand reicht.' : `Es fehlen ${row.need.filter((n) => n.missing).map((n) => `${n.missing} × ${nameOf(n.id)}`).join(', ')}.`),
          ask ? h('p.glim-journal-ask', `„${row.name}“ wirklich löschen? Das gilt für euch beide.`) : null,
          h('div.glim-journal-actions', {}, ask ? [
            button('Ja, löschen', `bp-remove-${row.id}`, { onclick: () => { confirming = null; onAct('blueprint.remove', { id: row.id }); } }),
            button('Behalten', `bp-keep-${row.id}`, { class: 'main', onclick: () => { confirming = null; signature = null; render(); } }),
          ] : [
            free(selected ? 'Gewählt' : 'Wählen', `bp-pick-${row.id}`, { type: 'pick', id: row.id }, { 'aria-pressed': String(selected) }),
            button('Löschen', `bp-delete-${row.id}`, { onclick: () => { confirming = row.id; signature = null; render(); } }),
          ]));
      })) : h('p', 'Noch keine Blaupausen. Markiert zuerst zwei Ecken eines Bauwerks.')));
    return cards;
  }

  /** Draufsicht der umgeformten Vorlage: je Säule die Farbe des obersten Blocks, die kleinste Ecke markiert. */
  function shapeSvg(shape) {
    if (!shape) return h('p.glim-journal-small', 'Vorschau nicht verfügbar.');
    const [w, , d] = shape.size;
    const top = new Map();
    for (const [x, y, z, blockId] of shape.cells) {
      const k = `${x},${z}`;
      if (!top.has(k) || top.get(k)[0] < y) top.set(k, [y, blockId]);
    }
    const color = (id) => {
      const c = thingDef(blocks, id, items)?.color;
      return Array.isArray(c) ? `rgb(${c.join(',')})` : typeof c === 'string' ? c : '#a9b3a0';
    };
    const rects = [...top].map(([k, [y, id]]) => {
      const [x, z] = k.split(',');
      return `<rect x="${x}" y="${z}" width="1" height="1" fill="${color(id)}" opacity="${0.72 + 0.28 * (y + 1) / shape.size[1]}"/>`;
    }).join('');
    const svg = h('span', { style: { display: 'contents' }, html: `<svg viewBox="-0.5 -0.5 ${w + 1} ${d + 1}" shape-rendering="crispEdges" role="img" `
      + `aria-label="Draufsicht ${w} mal ${d}">${rects}<rect x="-0.35" y="-0.35" width="0.7" height="0.7" fill="#ffd467" stroke="#3b2a10" stroke-width="0.12"/></svg>` });
    const el = svg.firstChild;
    el.dataset.size = shape.size.join(',');
    el.dataset.cells = shape.cells.map((c) => c.join(',')).join(' ');
    return svg;
  }

  const ownPos = () => journalActors(data.actors, data.actorId).find(({ kind }) => kind === 'self')?.pos;
  /** Karte (7M): Geländebild der besuchten Flächen mit Stecknadeln und eigenen Markierungen. */
  function mapPage(pins) {
    const records = data.records ?? {};
    const marks = mapMarks(records);
    const limit = markLimit(records);
    const me = journalActors(data.actors, data.actorId).find(({ kind }) => kind === 'self');
    const around = pins.filter(({ radius }) => radius).flatMap(({ pos: [x, y, z], radius: r }) => [[x - r, y, z - r], [x + r, y, z + r]]);   // Kreise ganz im Bild
    const view = mapView([...pins.map(({ pos }) => pos), ...around, ...marks.map(({ pos }) => pos), ...(spot ? [spot] : [])],
      map ? map.seen() : null, map ? map.grid : null);
    shownView = view;
    const pct = (v, a, len) => `${(100 * (v + 0.5 - a) / len).toFixed(3)}%`;
    const place = (pos) => ({ left: pct(pos[0], view.x0, view.w), top: pct(pos[2], view.z0, view.d) });
    const pin = (kind, props = {}) => h('i.glim-journal-pin', { 'aria-hidden': 'true', dataset: { kind }, ...props });
    const turn = ({ kind }) => (kind === 'self' ? { '--turn': `${data.yaw ?? 0}deg` } : null);      // der Pfeil zeigt, wohin die eigene Figur schaut
    const idOf = ({ kind, id }) => (kind === 'proposal' ? `ruf-${id}` : id);         // das Rufziel trägt die Kennung seiner Figur
    const wide = ({ radius: r }) => (r ? { width: `${(200 * r / view.w).toFixed(3)}%`, height: `${(200 * r / view.d).toFixed(3)}%` } : null);
    const ratio = view.w / view.d;
    const frame = h(map ? 'div.glim-journal-map.glim-journal-frame' : 'div.glim-journal-map', {
      'aria-hidden': 'true', dataset: { key: 'map-frame', view: `${view.x0},${view.z0},${view.w},${view.d}` },
      style: { width: `min(100%, ${(56 * ratio).toFixed(2)}vh)`, aspectRatio: `${view.w} / ${view.d}`, minHeight: '0' },
    }, mapCanvas && keep(mapCanvas), h('span.glim-journal-north', '↑ N'),
    pins.map((p) => pin(p.kind, { dataset: { kind: p.kind, id: idOf(p), pos: p.pos.join(',') }, style: { ...place(p.pos), ...turn(p), ...wide(p) } })),
    marks.map((m) => h('i.glim-journal-pin', { 'aria-hidden': 'true', dataset: { kind: 'mark', id: m.id, n: String(m.n), pos: m.pos.join(',') },
      style: place(m.pos) }, String(m.n))),
    spot ? pin('spot', { dataset: { kind: 'spot', id: 'spot', pos: spot.join(',') }, style: place(spot) }) : null,
    // im Bild statt darunter: Der Hinweis kommt und geht beim Laufen, die Knöpfe darunter sollen dabei nicht verrutschen
    map && !map.ready() ? h('span.glim-journal-pending', { dataset: { id: 'pending', view: 'map-pending' } }, 'Die Karte wird noch gezeichnet …') : null);
    if (map) {
      runs(frame, { click: (event) => {
        const r = event.currentTarget.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const { x0, z0, w, d } = shownView;
        const x = x0 + Math.min(w - 1, Math.max(0, Math.floor((event.clientX - r.left) / r.width * w)));
        const z = z0 + Math.min(d - 1, Math.max(0, Math.floor((event.clientY - r.top) / r.height * d)));
        spot = [x, map.heightAt(x, z) ?? Math.floor(ownPos()?.[1] ?? 20), z];
        signature = null;
        render();
      } });
    }
    const card = h('section.glim-inset.glim-journal-card', {}, h('h3', 'Karte des Tals'), frame,
      pins.length ? h('ul.glim-journal-legend', { 'aria-label': 'Orte und Positionen · X / Höhe / Z' }, pins.map((p) =>
        h('li', { dataset: { kind: p.kind, id: idOf(p) } }, h('span', {}, pin(p.kind, { style: turn(p) }), p.name),
          h('div', {}, p.kind === 'self' ? null : h('b', compass(me?.pos, p.pos)), p.radius ? h('small', 'irgendwo im Kreis') : h('small', coords(p.pos)))))) : h('p', 'Keine Orte eingetragen.'));
    return map ? [card, marksCard(marks, limit, me)] : card;
  }

  function marksCard(marks, limit, me) {
    const full = marks.length >= limit;
    const setButton = button('Markierung setzen', 'map-mark', { class: 'main', onclick: () => {
      const name = cleanMarkName(markDraft);
      if (!spot || !name || full) return;
      onAct('map.mark', { pos: [...spot], name });
      spot = null;
      markDraft = '';
      at('map-mark-name').value = '';                       // mit der Eingabetaste gesetzt, hat das Feld noch den Fokus
      signature = null;
      render();
    } });
    const enable = (name) => !!spot && !!cleanMarkName(name) && !full;
    const input = field('map-mark-name', markDraft, 'map-mark', { maxLength: MARK_NAME, placeholder: 'etwa: Erdbeeren am Bach',
      onInput: (name) => { markDraft = name; }, enable });
    setButton.disabled = !enable(markDraft);
    const who = (by) => (by === data.actorId ? 'von dir' : `von ${data.names?.other || 'der anderen'}`);
    return h('section.glim-inset.glim-journal-card', { dataset: { view: 'marks' } },
      h('div.glim-journal-progress', {}, h('h4', 'Eigene Markierungen'), h('span.glim-journal-small', `${marks.length} von ${limit}`)),
      h('p.glim-journal-small', spot ? `Gewählte Stelle ${coords(spot)} · ${compass(me?.pos, spot)}` : 'Tippe auf die Karte, um eine Stelle zu wählen, oder nimm deine Position.'),
      h('div.glim-journal-row', {}, h('label', {}, 'Name', input), setButton,
        button('An meiner Position', 'map-here', { disabled: !me?.pos, onclick: () => { spot = ownPos().map(Math.floor); signature = null; render(); } })),
      full ? h('p.glim-journal-ask', 'Alle Plätze sind belegt. Entfernt eine Markierung, bevor ihr eine neue setzt.') : null,
      marks.length ? h('ol.glim-journal-marks', { 'aria-label': 'Eure Markierungen' }, marks.map((m) => {
        const editing = renaming?.id === m.id;
        const asking = removing === m.id;
        let actions;
        if (editing) {
          const save = button('Speichern', 'map-rename-save', { class: 'main', onclick: () => {
            const name = cleanMarkName(renaming.name);
            if (name && name !== m.name) onAct('map.rename', { id: m.id, name });
            renaming = null; signature = null; render();
          } });
          const input = field('map-rename-name', renaming.name, 'map-rename-save', { maxLength: MARK_NAME, 'aria-label': `Neuer Name für ${m.name}`,
            onInput: (name) => { renaming.name = name; }, enable: (name) => !!cleanMarkName(name) });
          save.disabled = !cleanMarkName(renaming.name);
          actions = h('div.glim-journal-row', {}, h('label', {}, 'Neuer Name', input), save,
            button('Abbrechen', 'map-rename-cancel', { onclick: () => { renaming = null; signature = null; render(); } }));
        } else if (asking) {
          actions = [h('p.glim-journal-ask', `„${m.name}“ entfernen? Das gilt für euch beide.`), h('div.glim-journal-actions', {},
            button('Ja, entfernen', 'map-remove-yes', { onclick: () => { removing = null; onAct('map.unmark', { id: m.id }); signature = null; render(); } }),
            button('Behalten', 'map-remove-no', { class: 'main', onclick: () => { removing = null; signature = null; render(); } }))];
        } else {
          actions = h('div.glim-journal-actions', {},
            button('Umbenennen', `map-rename-${m.id}`, { onclick: () => { renaming = { id: m.id, name: m.name }; removing = null; signature = null; render(); } }),
            button('Entfernen', `map-remove-${m.id}`, { onclick: () => { removing = m.id; renaming = null; signature = null; render(); } }));
        }
        return h('li', { dataset: { id: m.id, n: String(m.n) } },
          h('div.glim-journal-print-head', {}, h('h4', {}, h('b', String(m.n)), m.name), h('small', coords(m.pos))),
          h('p.glim-journal-small', `${compass(me?.pos, m.pos)} · gesetzt ${who(m.by)}, Tag ${recordDay(m.tick ?? 0, data.records)}`), actions);
      })) : h('p.glim-journal-small', 'Noch keine eigenen Markierungen. Merkt euch Fundorte, schöne Plätze oder halbfertige Bauten.'));
  }

  const heartIcon = controlSvg('heart');
  function hearts(value, max = 10) {
    const on = Math.min(value, max);
    return h('span.glim-journal-hearts', { 'aria-label': `${value} Herzen`, role: 'img',
      html: Array.from({ length: max }, (_, i) => heartIcon.replace('<svg ', `<svg data-on="${i < on}" `)).join('') + (value > max ? '<b>+</b>' : '') });
  }

  /** Dorftagebuch (7M): Ruf je Person als Herzen, Freischaltungen und der Ausblick auf die nächsten. */
  function villagePage() {
    const records = data.records ?? {};
    const people = friendView(records);
    const next = friendNext(records, 3);
    const dates = data.day ? villageDates(data.day, records) : null;
    const wishes = villageWishes({ records });
    const stories = journalStories(records, { day: data.day, nameOf: (id) => thingDef(blocks, id, items)?.name ?? id });
    return [
      h('section.glim-inset.glim-journal-card', { dataset: { view: 'village-next' } }, h('h3', 'Lindhain'),
        dates && [h('p', { dataset: { id: 'fest' } }, dates.fest), h('p.glim-journal-small', { dataset: { id: 'fabius' } }, dates.fabius)],
        h('p.glim-journal-small', 'Ein Gespräch und ein Geschenk in der Woche bringen Herzen, Aufträge und Geschichten viele auf einmal. Sie zählen für euch beide, und was ihr freischaltet, bleibt.'),
        wishes && [h('h4', 'Wünsche'),                                                        // G25
          wishes.open.length ? h('ul.glim-journal-unlocks', { dataset: { id: 'wishes' } }, wishes.open.map((w) => h('li', { dataset: { id: w.id, unlocked: String(w.have >= w.count) } },
            `${w.text} Lohn: ${w.reward} Münzen`, h('small', `Ihr habt zusammen ${w.have} von ${w.count}. ${w.personId === 'hedda' ? 'Bringt es ihr' : `Bringt es zu ${w.name} oder zu Hedda`}.${w.until ? ` ${w.until}` : ''}`)))) : h('p', 'Heute sind alle Wünsche erfüllt. Morgen hängen neue aus.'),
          fundLine(wishes.fund) ? [h('h4', 'Dorfkasse'), h('p', { dataset: { id: 'fund' } }, fundLine(wishes.fund)), h('p.glim-journal-small', 'Einzahlen könnt ihr bei Hedda, so oft und so viel ihr wollt.')] : null],
        stories.count ? [h('h4', `Geschichten: ${stories.told} von ${stories.count} erzählt`),
          h('ul.glim-journal-unlocks', { dataset: { id: 'stories' } }, stories.rows.map((s) =>
            h('li', { dataset: { id: `story-${s.personId}`, stage: s.stage, unlocked: String(s.stage === 'completed') } }, h('b', s.name), ` · ${s.text}`)))] : null,
        h('h4', 'Als Nächstes'),
        next.length ? h('ul.glim-journal-unlocks', {}, next.map((u) => h('li', { dataset: { id: u.id, unlocked: 'false' } },
          `Noch ${heartsText(u.missing)} bei ${u.name} bis: ${u.title}`))) : h('p', 'Alles freigeschaltet. Lindhain ist euer Zuhause.')),
      h('section.glim-inset.glim-journal-card', {}, h('h4', 'Bewohner'),
        h('ul.glim-journal-people', {}, people.map((p) => h('li', { dataset: { person: p.personId } },
          h('div.glim-journal-print-head', {}, h('h4', p.name), h('small.glim-journal-small', p.role)),
          h('div.glim-journal-progress', {}, hearts(p.reputation), h('small.glim-journal-small', `Ruf ${p.reputation}`)),
          h('ul.glim-journal-unlocks', {}, p.unlocks.map((u) => h('li', { dataset: { id: u.id, unlocked: String(u.unlocked) } },
            u.unlocked ? u.title : `${u.title} · noch ${heartsText(u.missing)}`, h('small', u.text)))),
          p.next ? null : h('p.glim-journal-small', 'Alle Stufen freigeschaltet.'))))),
    ];
  }

  /** Inschriften (7M): Vorgeschichte in Erzählreihenfolge, Lücken für ungelesene. */
  function lorePage() {
    const records = data.records ?? {};
    const entries = journalLore(data.lore, records);
    const titles = friendUnlocked(records, 'mira.1');
    const read = entries.filter((e) => e.read).length;
    return h('section.glim-inset.glim-journal-card', { dataset: { view: 'lore' } },
      h('div.glim-journal-progress', {}, h('h3', 'Inschriften der Former'), h('span.glim-journal-small', `${read} von ${entries.length} gelesen`)),
      h('p.glim-journal-small', 'An alten Orten und in Ruinen erzählen Steine, wie das Tal entstand. Was ihr gelesen habt, steht hier in der Reihenfolge der Geschichte.'),
      h('ol.glim-journal-lore', {}, entries.map((e) => h('li', { dataset: { id: e.id, read: String(e.read) } },
        e.read ? [h('h4', `${e.n} · ${e.title}`), h('p', e.text),
          h('small.glim-journal-small', e.by === null ? `Erfahren im Kapitel „${data.chapters?.[e.chapter]?.name ?? ''}“` : `Gelesen ${e.by === data.actorId ? 'von dir' : `von ${data.names?.other || 'der anderen'}`}${Number.isSafeInteger(e.tick) ? `, Tag ${recordDay(e.tick, data.records)}` : ''}`)]
          : [h('h4', `${e.n} · ${titles ? `„${e.title}“` : 'Eine Lücke'}`), h('small.glim-journal-small', LORE_GAP[e.chapter ? 'chapter' : 'stone'])]))));
  }

  /** Szenen (17.9): alles, was ihr gesehen habt, zum Wiedersehen. Nur auf diesem Gerät, ohne Wirkung auf die Welt. */
  function scenesPage() {
    return h('section.glim-inset.glim-journal-card', { dataset: { view: 'scenes' } }, h('h3', 'Szenen'),
      h('p.glim-journal-small', 'Seht euch eine Szene noch einmal an. Sie läuft nur auf deinem Gerät und ändert nichts an eurer Welt.'),
      h('div.glim-journal-actions', {}, data.scenes.map((s) => button(s.name, `scene-${s.id}`, { onclick: () => onScene(s.id) }))));
  }

  function render() {
    const { view, actors, actorId, records, chapters, anchors, target } = data;
    const peaceful = view?.peaceful ?? data.peaceful ?? false;
    const message = data.feedback || '';
    if (feedback.textContent !== message) feedback.textContent = message;
    const unlocked = Boolean(records?.ability?.freiform);
    const printsTab = tabs.get('blueprints');
    printsTab.hidden = !unlocked;
    printsTab.disabled = !unlocked;
    if (page === 'blueprints' && !unlocked) page = 'chapter';
    const hasLore = Array.isArray(data.lore) && data.lore.length > 0;
    tabs.get('lore').hidden = !hasLore;
    tabs.get('lore').disabled = !hasLore;
    if (page === 'lore' && !hasLore) page = 'chapter';
    const hasScenes = !!data.scenes?.length;
    tabs.get('scenes').hidden = !hasScenes;
    tabs.get('scenes').disabled = !hasScenes;
    if (page === 'scenes' && !hasScenes) page = 'chapter';
    map?.update(records ?? {});
    for (const [key, tab] of tabs) tab.setAttribute('aria-pressed', String(page === key));
    const pins = page === 'map' ? journalPins({ view, actors, actorId, anchors, balloon: data.balloon ?? null, names: data.names, trial: !!records?.story?.fadenprobe, find: data.find ?? null }) : null;
    const history = page === 'history' ? journalHistory(chapters, records) : null;
    const figures = page === 'chapter' ? journalActors(actors, actorId, data.names).map(({ id, kind, name }) => ({ id, kind, name })) : null;
    const prints = page === 'blueprints' ? [records?.blueprint, records?.inventory?.[actorId], data.freeform, confirming] : null;
    const next = JSON.stringify([page, data.names?.other, pins, history, figures, prints, page === 'chapter' && [view, target, peaceful, data.away, data.formActive, data.gift, records?.ability,
      creditsSeen(records)], page === 'history' && creditsSeen(records),
      page === 'map' && [data.yaw, records?.mapMark, records?.mapSeen, spot, renaming?.id ?? null, removing, map?.ready() ?? true, markLimit(records ?? {})],
      page === 'village' && [records?.villageReputation, records?.sideStory, records?.story, records?.villagePace, records?.villageWish, records?.villageFund, records?.inventory, creditsSeen(records), data.day],
      page === 'scenes' && data.scenes,
      page === 'lore' && [data.lore?.map((e) => e.id), records?.lore, records?.story, friendUnlocked(records ?? {}, 'mira.1')]]);
    if (signature === next) return;
    signature = next;
    const active = body.contains(document.activeElement) ? document.activeElement : null;
    const focus = active?.dataset.key ?? null;
    const caret = active?.tagName === 'INPUT' ? [active.selectionStart, active.selectionEnd] : null;
    const scroll = body.scrollTop;
    const content = page === 'map' ? mapPage(pins)
      : page === 'village' ? villagePage()
      : page === 'lore' ? lorePage()
      : page === 'scenes' ? scenesPage()
      : page === 'blueprints' ? blueprintPage()
      : page === 'history' ? [historyCard(history, opened, (id, on) => on ? opened.add(id) : opened.delete(id), recap),
        creditsSeen(records) ? h('section.glim-inset.glim-journal-card', {}, h('h4', 'Abspann'),
          h('div.glim-journal-actions', {}, button('Abspann wiedersehen', 'credits-history', { onclick: () => onCredits() }))) : null]
      : [view ? progression(view, figures, target) : h('section.glim-inset.glim-journal-card', {}, h('h3', 'Kein offenes Kapitel')),
        settings(records?.ability, peaceful, data.formActive)];
    if (drawn !== page) body.replaceChildren();              // eine andere Seite beginnt leer
    drawn = page;
    patch(body, content);
    if (page === 'map') drawMap();
    if (focus && (document.activeElement !== active || active.disabled)) {      // das Element ist weggefallen oder gesperrt
      const match = [...body.querySelectorAll('[data-key]')].find((item) => item.dataset.key === focus && !item.disabled);
      (match ?? tabs.get(page)).focus({ preventScroll: true });
      if (match && caret) match.setSelectionRange(...caret);
    }
    if (body.scrollTop !== scroll) body.scrollTop = scroll;
  }

  function select(key) {
    page = key;
    confirming = null;
    renaming = null;
    removing = null;
    body.scrollTop = 0;
    render();
  }

  function close(user = false) {
    if (!isOpen()) return;
    el.hidden = true;
    el.dataset.open = 'false';
    release?.();
    release = null;
    previousFocus?.focus?.({ preventScroll: true });
    previousFocus = null;
    if (user) onClose();
  }

  function open(nextData) {
    if (disposed) return;
    data = nextData ?? {};
    if (isOpen()) { render(); return; }
    previousFocus = document.activeElement;
    recap = Boolean(data.recap);
    page = recap ? 'history' : tabs.has(data.page) ? data.page : 'chapter';
    confirming = null;
    if (recap) journalHistory(data.chapters, data.records).forEach(({ id }) => opened.add(id));
    el.hidden = false;
    el.dataset.open = 'true';
    signature = null;
    render();
    body.scrollTop = 0;
    tabs.get(page).focus();
    release = panelKeys(el, (event) => {
      if (event.key === 'Escape') { close(true); return true; }
      if (event.key !== 'Tab' && event.target?.tagName === 'INPUT') {
        // panelKeys hält die Taste vor dem Feld an, deshalb steht die Eingabetaste hier
        if (event.key !== 'Enter' || event.isComposing) return false;
        at(event.target.dataset.save)?.click();
        return true;
      }
      if (event.key !== 'Tab') return arrowFocus(dialog, event.key);
      const focusable = [...dialog.querySelectorAll('button:not(:disabled), summary, input')];
      const first = focusable[0];
      const last = focusable.at(-1);
      const current = document.activeElement;
      if (!dialog.contains(current) || (event.shiftKey ? current === first : current === last)) {
        (event.shiftKey ? last : first)?.focus();
        return true;
      }
      return false;
    });
  }

  return {
    open,
    update(nextData) { if (isOpen()) { data = nextData ?? {}; render(); } },
    close: () => close(),
    isOpen,
    dispose() { close(); disposed = true; offMap?.(); el.remove(); },
  };
}
