// builds.js — Glimmertal: Was die Bewohner ankündigen, steht danach in der Welt (Korrektur G14). Rein, in Node ladbar. Vertrag: technik.md 12.
//
// VILLAGE_BUILDS = [Bau…], Reihenfolge fest, neue hinten anhängen. Die id steht in Spielständen und bleibt für immer.
//   Bau = { id, when, place, anchor, cells: [[x, y, z, blockId]…], along?, on?, loose? }
//   when    { quest: personId }                 Auftrag abgeschlossen
//           { side: personId, choice? }         Nebengeschichte abgeschlossen, bei choice nur mit dieser Wahl (sideChoice)
//           { fund: id }                        Vorhaben beisammen (G25, FUNDS in wishes.js)
//   cells   relativ zum Anker, y 0 ist Fußhöhe. Ein fünfter Wert nennt einen Block, der hier auch weichen darf (Zaun am Pavillon)
//   along   [[x, y, z]…] Versätze: Es gilt der erste, bei dem alle Zellen frei sind und auf `on` stehen
//   loose   Zellen dürfen ohne Boden darunter stehen (Bretter am Steg)
// buildDay(bau, records) → Spieltag, an dem der Auslöser fiel, oder null    ältere Stände ohne Tag: 0
// buildCells(bau, { origin, getBlock, isSolid }) → [{ pos, blockId }…]      was davon jetzt Platz hat, nur Zellen aus Luft oder mit dem Block, der weichen darf
// sideChoice(records, personId) → 'dorf' | 'hof'   Jorins Linden: sideStory.jorin.choice (G22), ohne Wahl 'dorf'
//
// Vermerk: villageBuild[id] = { day, cells: [[x, y, z]…] } mit den gesetzten Zellen. Er entsteht einmal, danach baut hier niemand nach.
//
// LINDEN = { [gruppe]: Blockgruppe }     Jorins Linden im Dorf als `blocks` einer Szene, die sie nicht zeigen kann. Fremdes an ihrer Stelle bleibt
//
// boardAt(records, pos) → boolean        gehört diese Zelle zu Heddas Tafel?
// boardText(names) → Text am Fadenkreuz  names = [erste, zweite] Figur nach Platz, ohne beide Namen die Fassung ohne
// landmarks({ records, anchor, getBlock, minute, weather }) → Gegenstände fürs Bild: Glocke über der Rathaustür, Schrift auf der Tafel,
//                                        Pims Drache, das Bild von euch. In einer Szene mit eigener Glocke, Tafel oder eigenem Drachen ruht das Gegenstück.

import { LOOKS } from '../looks.js';

const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const linde = (x, z) => [[x, 0, z, 'block.log'], [x, 1, z, 'block.leaves'], [x - 1, 0, z, 'block.fence'], [x + 1, 0, z, 'block.fence']];
// Vorhaben (G25). Ihre Plätze sind gegen alle Szenen, Feste, Stände und Tageswege gerechnet (tests/szenen/bauten.mjs): Auf dem freien Streifen
// südlich des Platzes laufen die Kameras der Feste. Der Pavillon steht deshalb dahinter, am Ende des Marktwegs, und öffnet dort den Zaun.
const lamp = (x, z) => [[x, 0, z, 'block.fence'], [x, 1, z, 'block.lantern']];
const bed = (z, x, row) => row.map((name, i) => [x + i, 0, z, `block.${name}`]);
const column = (x, z, row) => row.map((name, i) => [x, 0, z + i, `block.${name}`]);
/** Mitte des Pavillons von der Platzmitte (Anker market) aus. */
export const PAVILION_FROM_MARKET = freeze([-1, 0, 13]);
const [PX, , PZ] = PAVILION_FROM_MARKET, FENCE = 'block.fence';
const square = (r, y, block, rim = true) => { const out = []; for (let x = -r; x <= r; x++) for (let z = -r; z <= r; z++) if (!rim || Math.max(Math.abs(x), Math.abs(z)) === r) out.push([PX + x, y, PZ + z, block]); return out; };
const PAVILION = [
  ...[-2, 2].flatMap((z) => [-2, 2].flatMap((x) => [0, 1, 2].map((y) => [PX + x, y, PZ + z, 'block.log']))),
  ...[-2, 2].flatMap((x) => [-1, 0, 1].map((z) => [PX + x, 0, PZ + z, 'block.settle', ...(z < 0 ? [FENCE] : [])])),
  ...[-1, 0, 1].map((x) => [PX + x, 0, PZ - 1, 'block.air', FENCE]),
  ...square(2, 3, 'block.shingle_mint'), ...square(1, 4, 'block.shingle_mint', false), [PX, 3, PZ, 'block.lampion'], [PX, 5, PZ, 'block.lantern'],
];

export const VILLAGE_BUILDS = freeze([
  { id: 'bank', when: { quest: 'hedda' }, place: 'lindhain', anchor: 'door.hedda', cells: [-3, -2, -1].map((x) => [x, 0, -2, 'block.plank']) },
  { id: 'tafel', when: { side: 'hedda' }, place: 'lindhain', anchor: 'door.hedda', cells: [0, 1].flatMap((y) => [-2, -1].map((x) => [x, y, -1, 'block.plank'])) },
  { id: 'marken', when: { quest: 'jorin' }, place: 'altwald', anchor: 'eingang', cells: [-2, 2].map((z) => [0, 0, z, 'block.plank']) },
  { id: 'linden.dorf', when: { side: 'jorin', choice: 'dorf' }, place: 'lindhain', anchor: 'spawn.1', cells: [...linde(-1, -4), ...linde(-1, -1)] },
  { id: 'linden.hof', when: { side: 'jorin', choice: 'hof' }, place: 'weidenhang', anchor: 'path.end', cells: [...linde(0, -2), ...linde(0, 2)],
    along: Array.from({ length: 16 }, (_, i) => [-i, 0, 0]), on: 'block.grass' },
  { id: 'bretter', when: { quest: 'ole' }, place: 'spiegelsee', anchor: 'waechter', cells: [-1, 0, 1].map((x) => [x, -1, 4, 'block.plank']), loose: true },
  { id: 'steglicht', when: { side: 'ole' }, place: 'spiegelsee', anchor: 'waechter', cells: [[-1, 0, 3, 'block.log'], [-1, 1, 3, 'block.lantern']] },
  { id: 'stock', when: { side: 'anselm' }, place: 'lindhain', anchor: 'work.anselm', cells: [0, 1].map((y) => [-1, y, 1, 'block.thatch']) },
  { id: 'heimweg', when: { fund: 'heimweg' }, place: 'lindhain', anchor: 'spawn.1',
    cells: [...lamp(-1, 5), ...lamp(3, 5), ...lamp(-1, 8), ...lamp(2, 8), ...lamp(0, 16), ...lamp(2, 18)] },
  { id: 'bluehen', when: { fund: 'bluehen' }, place: 'lindhain', anchor: 'market', cells: [
    ...bed(4, -11, ['planter', 'wild_poppy', 'wild_daisy', 'wild_bluebell', 'planter']), ...bed(10, -5, ['planter', 'wild_poppy', 'planter']),
    ...bed(3, 10, ['planter', 'planter', 'planter']), ...column(12, -6, ['wild_bluebell', 'wild_daisy', 'planter']), ...column(-3, -6, ['wild_daisy', 'wild_poppy', 'planter']),
    ...column(14, 5, ['planter', 'wild_poppy', 'wild_bluebell']), ...bed(-2, -11, ['planter']), ...bed(-4, -11, ['planter']), ...bed(-2, 13, ['planter'])] },
  { id: 'pavillon', when: { fund: 'pavillon' }, place: 'lindhain', anchor: 'market', loose: true, cells: PAVILION },
  { id: 'bild', when: { fund: 'bild' }, place: 'lindhain', anchor: 'door.hedda', cells: [[0, 4, -1, 'block.painting']] },
]);

/** Ausgeblendet, wo die Kamera zwischen ihnen steht oder die Szene vor ihrer Zeit spielt. `build: { [gruppe]: { order: 'zugleich' } }` zeigt sie wieder. */
export const LINDEN = freeze(Object.fromEntries(['log', 'leaves', 'fence'].map((id) => [`linden_${id}`, { at: 'lindhain/spawn.1', only: `block.${id}`, show: 'block.air',
  cells: VILLAGE_BUILDS.find((b) => b.id === 'linden.dorf').cells.filter((c) => c[3] === `block.${id}`).map((c) => c.slice(0, 3)) }])));

/** G25: Die zwei auf dem Bild über der Rathaustür, mit Haut, Haaren und Oberteil, wie sie gerade aussehen. */
const couple = (looks) => Object.keys(looks ?? {}).sort().slice(0, 2).map((id) => Object.fromEntries([['skin', 'skin'], ['hair', 'hairColor'], ['top', 'topColor']].map(([part, field]) => [part, (LOOKS[field][looks[id]?.[field]] ?? LOOKS[field][0]).map((v) => v / 255)])));

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const dayOf = (day) => (Number.isSafeInteger(day) ? day : 0);
/** Wie villageSideStory (sim/village.js): Mit dem Lohn ist eine Nebengeschichte erzählt. */
const sideDone = (records, id) => isObj(records?.sideStory?.[id]?.reward);

export const sideChoice = (records, personId) => (records?.sideStory?.[personId]?.choice === 'hof' ? 'hof' : 'dorf');

export function buildDay({ when }, records) {
  if (when.quest) { const q = records?.villageQuest?.[when.quest]; return q?.stage === 'completed' ? dayOf(q.day) : null; }
  if (when.fund) { const day = records?.villageFund?.main?.done?.[when.fund]; return day === undefined ? null : dayOf(day); }
  if (!sideDone(records, when.side) || (when.choice && sideChoice(records, when.side) !== when.choice)) return null;
  return dayOf(records.sideStory[when.side].reward.day);
}

export function buildCells(build, { origin, getBlock, isSolid }) {
  const free = (pos) => getBlock(...pos) === 'block.air', below = ([x, y, z]) => getBlock(x, y - 1, z);
  let from = origin;
  if (build.along) {
    const fits = (at) => build.cells.every((c) => { const pos = add(at, c); return free(pos) && (c[1] > 0 || below(pos) === build.on); });
    const step = build.along.find((s) => fits(add(origin, s)));
    if (!step) return [];
    from = add(origin, step);
  }
  const out = [], own = new Set();
  for (const c of build.cells) {
    const pos = add(from, c);
    if (c[4] && getBlock(...pos) === c[4]) { own.add(String(pos)); out.push({ pos, blockId: c[3] }); continue; }
    if (!free(pos) || c[3] === 'block.air' || !(build.loose || isSolid(below(pos)) || own.has(String(add(pos, [0, -1, 0]))))) continue;
    own.add(String(pos));
    out.push({ pos, blockId: c[3] });
  }
  return out;
}

const same = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const boardCells = (records) => { const cells = records?.villageBuild?.tafel?.cells; return Array.isArray(cells) ? cells : []; };
export const boardAt = (records, pos) => boardCells(records).some((cell) => same(cell, pos));
export const boardText = ([a = '', b = ''] = []) => `Tafel · Für ${a && b ? `${a} und ${b}` : 'die zwei vom Weidenhang'}, die das Licht heimgebracht haben. Lindhain`;

const middle = ([x, y, z], [dx, dy, dz]) => [x + 0.5 + dx, y + dy, z + 0.5 + dz];
const KITE = { from: 7 * 60, to: 19 * 60 };
export function landmarks({ records, anchor, getBlock, minute, weather }) {
  const out = [], hall = anchor('lindhain', 'door.hedda'), yard = anchor('lindhain', 'work.pim');
  // Unter dem Vordach: ohne Dach hängt keine Glocke
  if (hall && getBlock(...add(hall, [0, 3, -1])) !== 'block.air') out.push({ kind: 'glocke', id: 'dorf.glocke', pos: middle(hall, [0, 2.13, -1]), yaw: 0, size: 0.7, age: 60 });
  if (hall && records?.villageBuild?.bild && getBlock(...add(hall, [0, 4, -1])) === 'block.painting') out.push({ kind: 'portraet', id: 'dorf.portraet', pos: middle(hall, [0, 4, -1.53]), yaw: 0, age: 60, figures: couple(records.look) });
  // Über der Bank: Tiefer verdeckt sie die Schrift, und die Tafel nähme ihr Licht aus der Bank und wäre schwarz
  const board = boardCells(records);
  if (board.length === 4 && board.every((cell) => getBlock(...cell) === 'block.plank')) {
    const at = [0, 1, 2].map((i) => Math.min(...board.map((cell) => cell[i])));
    out.push({ kind: 'tafel', mode: 'gerade', id: 'dorf.tafel', pos: [at[0] + 1, at[1] + 0.42, at[2] - 0.06], yaw: 0, age: 60 });
  }
  if (yard && sideDone(records, 'pim') && weather === 'sun' && minute >= KITE.from && minute < KITE.to) {
    out.push({ kind: 'drachen', id: 'dorf.drachen', pos: middle(yard, [4.5, 13, -3]), yaw: 0.5, size: 1.5, age: 60, tie: middle(yard, [0, 1, -1]) });
  }
  return out;
}
