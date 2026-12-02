// weidenhang.js — Glimmertal: der erste Hof Weidenhang als Bauplan (PlaceV1, Orts-ID 'weidenhang').
//
// Reine Daten: keine Importe, bei jedem Laden identisch, tief eingefroren. Eigentümer: Baumeister (B).
// Standard-Export: der Ort. Gedacht für den Ursprung WEIDENHANG_ORIGIN [-16,19,-16] auf dem Hofplateau (technik.md 8.3):
// lokal y = 0 ist die Bodenlage und ersetzt dort, wo Zellen stehen, die Grasdecke (Welt y = 19); Figuren stehen auf y = 1.
// Fehlende Zellen lassen die Wiese des Geländes stehen.
//
// Lageplan (lokal, Blick von oben, x nach rechts, z nach unten; −z ist bei yaw 0 „vorn“):
//
//   z  3…11  Hofhaus x 10…18, z 4…10: Plankenboden, Plankenwände mit Steinecken, Innenraum 7×5 mit 4 Zellen
//            lichter Höhe, Tür in der Südwand bei x 14 (1 breit, 2 hoch), vier Fenster, Steindach mit Plankenfirst
//   z  8…9   Holzstapel östlich am Haus (x 20…21)
//   z 11…17  Hofweg aus Stein: von der Tür nach Süden bis z 17, dann nach Osten bis zum Rand x 31 (dort später der Bach)
//   z 13     Startplätze spawn.1 [13,1,13] und spawn.2 [15,1,13] beiderseits des Wegs
//   z 14…21  Beet x 3…9: Plankenrahmen, Grasfläche als Platzhalter fürs Feld, vier Pflöcke an den Ecken

const AIR = 'block.air', GRASS = 'block.grass', STONE = 'block.stone', PLANK = 'block.plank';

/** Ursprung des Hofs in der Welt (Hofplateau, oberste feste Zelle y = 19). */
export const WEIDENHANG_ORIGIN = Object.freeze([-16, 19, -16]);

const SIZE = [32, 16, 32];

// ---------- Bauhelfer: spätere Aufrufe überschreiben frühere ----------
const grid = new Map();                                     // 'x,y,z' → blockId
const put = (x, y, z, b) => grid.set(`${x},${y},${z}`, b);
const span = (a, b) => (a <= b ? [a, b] : [b, a]);

/** Quader von `from` bis `to` (beide Ecken eingeschlossen) füllen. */
function box(from, to, b) {
  const [x0, x1] = span(from[0], to[0]), [y0, y1] = span(from[1], to[1]), [z0, z1] = span(from[2], to[2]);
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, b);
}
/** Wandring: Umfang des Rechtecks von `from` bis `to` in x/z, über die Höhen from[1]…to[1]. */
function walls(from, to, b) {
  const [x0, x1] = span(from[0], to[0]), [y0, y1] = span(from[1], to[1]), [z0, z1] = span(from[2], to[2]);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) { put(x, y, z0, b); put(x, y, z1, b); }
    for (let z = z0; z <= z1; z++) { put(x0, y, z, b); put(x1, y, z, b); }
  }
}
/** Achsparallele Linie von `from` bis `to`. */
function line(from, to, b) {
  const axes = [0, 1, 2].filter((i) => from[i] !== to[i]);
  if (axes.length > 1) throw new Error('weidenhang: Linie muss achsparallel sein');
  box(from, to, b);
}

// ---------- Hofhaus ----------
const HOUSE = { x0: 10, x1: 18, z0: 4, z1: 10, top: 4 };   // Wände y 1…4
const DOOR = [14, 1, HOUSE.z1];

box([HOUSE.x0, 0, HOUSE.z0], [HOUSE.x1, 0, HOUSE.z1], PLANK);                       // Boden
walls([HOUSE.x0, 1, HOUSE.z0], [HOUSE.x1, HOUSE.top, HOUSE.z1], PLANK);             // Wände
for (const x of [HOUSE.x0, HOUSE.x1]) for (const z of [HOUSE.z0, HOUSE.z1]) line([x, 1, z], [x, HOUSE.top, z], STONE);  // Ecken
box([HOUSE.x0 + 1, 1, HOUSE.z0 + 1], [HOUSE.x1 - 1, HOUSE.top, HOUSE.z1 - 1], AIR); // Innenraum freiräumen
line(DOOR, [DOOR[0], 2, DOOR[2]], AIR);                                              // Tür 1×2
box([11, 2, HOUSE.z1], [12, 3, HOUSE.z1], AIR);                                      // Fenster vorn links
box([16, 2, HOUSE.z1], [17, 3, HOUSE.z1], AIR);                                      // Fenster vorn rechts
line([HOUSE.x0, 2, 7], [HOUSE.x0, 3, 7], AIR);                                       // Fenster West
line([HOUSE.x1, 2, 7], [HOUSE.x1, 3, 7], AIR);                                       // Fenster Ost

// Satteldach mit Überstand, First in x-Richtung
for (let i = 0; i <= 4; i++) {
  const y = HOUSE.top + 1 + i;                                                       // y 5…9
  box([HOUSE.x0 - 1, y, HOUSE.z0 - 1 + i], [HOUSE.x1 + 1, y, HOUSE.z1 + 1 - i], i === 4 ? PLANK : STONE);
}

// Holzstapel an der Ostwand
box([20, 1, 8], [21, 1, 9], PLANK);
line([20, 2, 9], [21, 2, 9], PLANK);

// ---------- Hofweg ----------
const PATH_START = [DOOR[0], 0, HOUSE.z1 + 1];
const PATH_BEND = [DOOR[0], 0, 17];
const PATH_END = [SIZE[0] - 1, 0, 17];
line(PATH_START, PATH_BEND, STONE);
line(PATH_BEND, PATH_END, STONE);

// ---------- Beet (Platzhalter für das Feld) ----------
const BED = { x0: 3, x1: 9, z0: 14, z1: 21 };
walls([BED.x0, 0, BED.z0], [BED.x1, 0, BED.z1], PLANK);                              // Rahmen in der Bodenlage
box([BED.x0 + 1, 0, BED.z0 + 1], [BED.x1 - 1, 0, BED.z1 - 1], GRASS);               // Beetfläche
for (const x of [BED.x0, BED.x1]) for (const z of [BED.z0, BED.z1]) put(x, 1, z, PLANK);  // Pflöcke

// ---------- Anker (Standplätze auf lokal y = 1) ----------
const ANCHORS = [
  { id: 'door', kind: 'door', pos: DOOR },
  { id: 'path.end', kind: 'path', pos: [PATH_END[0], 1, PATH_END[2]] },
  { id: 'path.start', kind: 'path', pos: [PATH_START[0], 1, PATH_START[2]] },
  { id: 'spawn.1', kind: 'spawn', pos: [13, 1, 13] },
  { id: 'spawn.2', kind: 'spawn', pos: [15, 1, 13] },
];

// ---------- Zusammensetzen: Palette in fester Reihenfolge, Zellen nach y, z, x ----------
const PALETTE = [AIR, GRASS, STONE, PLANK];
const cells = [...grid].map(([key, b]) => [...key.split(',').map(Number), PALETTE.indexOf(b)])
  .sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);

const freeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
  return v;
};

export default freeze({
  format: 1,
  id: 'weidenhang',
  size: [...SIZE],
  palette: [...PALETTE],
  cells,
  anchors: ANCHORS.map((a) => ({ id: a.id, kind: a.kind, pos: [...a.pos] })),
});
