// stollen.js — Glimmertal: der Probestollen am Ende des Hofwegs als Bauplan (PlaceV1, Orts-ID 'stollen').
//
// Reine Daten: keine Importe, bei jedem Laden identisch, tief eingefroren. Eigentümer: Integration (I), technik.md 9.3.
// Standard-Export: der Ort. Gedacht für den Ursprung STOLLEN_ORIGIN [4,13,0] östlich des Hofs Weidenhang im Fels des
// Hofplateaus (oberste feste Zelle y = 19). Der Ort besteht fast nur aus ausdrücklichen Luftzellen: Sie räumen den Fels frei.
//
// Verlauf in Weltkoordinaten (x nach Osten, z nach Süden, Gang 2 breit und 3 hoch):
//
//   Zugang    Der Hofweg endet bei x 15, z 1. Zwei Steinplatten (x 16…17) führen zum Tor aus Planken bei x 18.
//   Treppe    sieben Stufen nach Osten hinab, x 18…24, Standhöhe y 19…13. Hier fällt das Tageslicht noch hinein.
//   Absatz    x 25…26, z 1…2, Standhöhe y 13
//   Südgang   x 25…26, z 3…12: nach wenigen Schritten ohne Himmelslicht
//   Biegung   bei z 11…12 nach Westen
//   Westgang  x 24…9, z 11…12: kreuzt die Teilstückgrenze bei x 16 und führt unter den Hof
//   Nische    x 4…8, z 9…14, vier Zellen hoch: die Kammer am Ende (Hofprobe 1K)
//
// Anker: eingang (door, vor dem Tor), biegung (path, in der Ecke des Südgangs), nische (path, Mitte der Kammer).

const AIR = 'block.air', STONE = 'block.stone', PLANK = 'block.plank';

/** Ursprung des Stollens in der Welt. */
export const STOLLEN_ORIGIN = Object.freeze([4, 13, 0]);

const SIZE = [23, 10, 15];
const [OX, OY, OZ] = STOLLEN_ORIGIN;

// ---------- Bauhelfer in Weltkoordinaten: spätere Aufrufe überschreiben frühere ----------
const grid = new Map();                                     // 'x,y,z' lokal → blockId
const put = (x, y, z, b) => grid.set(`${x - OX},${y - OY},${z - OZ}`, b);
function box([x0, y0, z0], [x1, y1, z1], b) {
  for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) put(x, y, z, b);
}

const FLOOR = 13;                                           // Standhöhe der Gänge
const TOP = 19;                                             // oberste feste Zelle des Plateaus

// Zugang: zwei Wegplatten und das Tor
box([16, TOP, 1], [17, TOP, 1], STONE);
for (const z of [0, 3]) box([18, TOP + 1, z], [18, TOP + 2, z], PLANK);     // Pfosten
box([18, TOP + 3, 0], [18, TOP + 3, 3], PLANK);                             // Sturz

// Treppe: Stufe i steht eine Zelle tiefer und eine weiter östlich. Über der Plateaukante ist ohnehin Luft.
for (let i = 1; i <= 7; i++) {
  const x = 17 + i, feet = TOP + 1 - i;
  box([x, feet, 1], [x, Math.min(TOP, feet + 2), 2], AIR);
}
box([25, FLOOR, 1], [26, FLOOR + 2, 2], AIR);               // Absatz
box([25, FLOOR, 3], [26, FLOOR + 2, 12], AIR);              // Südgang mit Biegung
box([9, FLOOR, 11], [24, FLOOR + 2, 12], AIR);              // Westgang
box([4, FLOOR, 9], [8, FLOOR + 3, 14], AIR);                // Nische

const ANCHORS = [
  { id: 'biegung', kind: 'path', pos: [25, FLOOR, 11] },
  { id: 'eingang', kind: 'door', pos: [17, TOP + 1, 1] },
  { id: 'nische', kind: 'path', pos: [6, FLOOR, 11] },
];

// ---------- Zusammensetzen: Palette in fester Reihenfolge, Zellen nach y, z, x ----------
const PALETTE = [AIR, STONE, PLANK];
const cells = [...grid].map(([key, b]) => [...key.split(',').map(Number), PALETTE.indexOf(b)])
  .sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);

const freeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
  return v;
};

export default freeze({
  format: 1,
  id: 'stollen',
  size: [...SIZE],
  palette: [...PALETTE],
  cells,
  anchors: ANCHORS.map((a) => ({ id: a.id, kind: a.kind, pos: [a.pos[0] - OX, a.pos[1] - OY, a.pos[2] - OZ] })),
});
