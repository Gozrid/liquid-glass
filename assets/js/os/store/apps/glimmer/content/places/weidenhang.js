// weidenhang.js — Glimmertal: der Hof Weidenhang als Bauplan (PlaceV1, Orts-ID 'weidenhang'), Fassung 2 für Phase 2.
//
// Reine Daten: keine Importe, bei jedem Laden identisch, tief eingefroren. Eigentümer: Baumeister (B).
// Vertrag: technik.md 8.8 (Ortsdatei) und 11.7 (Fassung 2, HOF_PATCHES).
// Exporte: default (der Ort) · WEIDENHANG_ORIGIN · HOF_PATCHES.
//
// Gedacht für den Ursprung WEIDENHANG_ORIGIN [-16,19,-16] auf dem Hofplateau (technik.md 8.3): lokal y = 0 ist die
// Bodenlage und ersetzt dort, wo Zellen stehen, die Grasdecke (Welt y = 19); Figuren stehen auf y = 1 (Welt y = 20).
// Fehlende Zellen lassen das Gelände stehen: im Umkreis 28 um die Weltmitte Gras auf y 19, darunter Stein.
//
// Fassung 1 (Phase 0 und 1) steht unten unverändert und Zelle für Zelle, Lageplan lokal (x nach rechts, z nach unten):
//
//   z  3…11  Hofhaus x 10…18, z 4…10: Plankenboden, Plankenwände mit Steinecken, Innenraum 7×5 mit 4 Zellen
//            lichter Höhe, Tür in der Südwand bei x 14 (1 breit, 2 hoch), vier Fenster, Steindach mit Plankenfirst
//   z  8…9   Holzstapel östlich am Haus (x 20…21)
//   z 11…17  Hofweg aus Stein: von der Tür nach Süden bis z 17, dann nach Osten bis x 31, dahinter der Probestollen (stollen.js)
//   z 13     Startplätze spawn.1 [13,1,13] und spawn.2 [15,1,13] beiderseits des Wegs
//   z 14…21  Beet x 3…9: Plankenrahmen, Grasfläche als Platzhalter fürs Feld, vier Pflöcke an den Ecken
//
// Fassung 2 ergänzt in Weltkoordinaten (x nach Osten, z nach Süden, Boden y 19, Standhöhe y 20). Alles liegt auf dem ebenen
// Plateau und außerhalb des Probestollens (Welt x 4…26, z 0…14 unter dem Hof, Zugang ab x 16 am Ende des Hofwegs):
//
//   Hofhaus innen   Betten an der Westwand [-5,20,-11] und [-5,20,-9], dazwischen ein Nachttisch, Kochherd [1,20,-11] in der
//                   Nordostecke, Esstisch [0,20,-9…-8] unter dem Ostfenster. Tür und Weg zu allem bleiben frei.
//   Versandkiste    [-4,20,-5] vor dem linken Vorderfenster, zwei Schritte neben dem Wegbeginn an der Tür
//   Werkbank        [3,20,-11] an der Ostwand unter einem Vordach aus Dachziegeln auf zwei Stämmen (x 3…6, z -13…-9)
//   Stall und Weide Zaun x 8…18, z -16…-6, Tor bei [13,20,-6]. Hinten ein offener Stall mit Strohdach (z -16…-12), Ziegelsockel,
//                   zwei Glasfenstern und einer Laterne am vorderen Pfosten [18,22,-13], Futtertrog [13,20,-11] in der Mitte: im Umkreis von 4 Blöcken
//                   steht nichts. Laternen bleiben mehr als 14 Schritte vom Hofweg entfernt (Lichtprobe 1I: der Weg ist unbeleuchtet).
//                   Heuballen außen am Stall bei x 19.
//   Bach            aus block.water auf y 19 (jede Zelle eine Quelle), Bett aus dem Stein des Plateaus darunter (y 18), Ufer aus
//                   Erde, Gras, Kies und Sand. Quelle zwischen Felsen am Westrand (x -16…-15, z 12…13), Lauf nach Osten
//                   (z 12…15), Teich x -2…3, z 16…19 mit Laterne am Ufer. Ein Steg aus Planken quert bei x -5.
//   Grabenstelle    Zwischen Bach (z 12) und Beetrahmen (z 5) liegt bei x -10 ebenes Gras: ein Graben über z 11…6 (6 Zellen)
//                   erreicht das Beet. Zwei Bruchsteine [-11,19,11] und [-9,19,11] fassen die Stelle ein.
//   Steinbruch      Felsnase mit Grasdecke x -16…-10, z -16…-12, Abbruchkante nach Südosten mit Kupfererz, davor Kies und
//                   Bruchstein am Boden.
//   Bäume           drei Bäume aus Stamm und Laub: [-6,·,7] zwischen Beet und Bach, [-14,·,18] an der Quelle, [6,·,18] am Teich.
//   Kieswege        vom Hofweg-Knick (x -3, z 2…9) zum Steg (x -5, z 9…11) und vor dem Haus vom Wegbeginn zum Weidetor
//                   (z -5, x -1…13). Beide kreuzen keine Messreihe der Lichtprobe (1i-licht.mjs).
//
// Neue Anker (alle Art 'path', Zelle der Füße, je direkt neben ihrem Ziel): bed.1 [-4,20,-11] und bed.2 [-4,20,-9] (Bett
// westlich daneben), crate [-4,20,-4] (Kiste nördlich), trough [13,20,-10] (Trog nördlich), brook [-9,20,11] (auf dem
// Bruchstein der Grabenstelle, Wasser südlich).
//
// HOF_PATCHES = [{ id: 'hof-2', cells: [{ pos: [x,y,z] Welt, from, to }…] }]: Bach, Bett, Ufer und Quellfelsen gegenüber
// Fassung 1 für ältere Welten (technik.md 11.10). from ist der Block von Fassung 1 an dieser Stelle, ohne Zelle das Gelände
// des Plateaus (y 19 Gras, darüber Luft). Sortiert nach y, z, x.

const AIR = 'block.air', GRASS = 'block.grass', STONE = 'block.stone', PLANK = 'block.plank';
const LANTERN = 'block.lantern', WATER = 'block.water', DIRT = 'block.dirt', SAND = 'block.sand', GRAVEL = 'block.gravel';
const LOG = 'block.log', COBBLE = 'block.cobble', ROOF = 'block.roof', THATCH = 'block.thatch', HAY = 'block.hay';
const LEAVES = 'block.leaves', FENCE = 'block.fence', ORE = 'block.ore_copper', BED_BLOCK = 'block.bed', CRATE = 'block.crate';
const TROUGH = 'block.trough', TABLE = 'block.table', WORKBENCH = 'block.workbench', STOVE = 'block.stove';
const BRICK = 'block.brick', GLASS = 'block.glass';

/** Ursprung des Hofs in der Welt (Hofplateau, oberste feste Zelle y = 19). */
export const WEIDENHANG_ORIGIN = Object.freeze([-16, 19, -16]);

const SIZE = [48, 24, 48];
const SIZE_V1 = [32, 16, 32];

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

// =====================================================================================================================
// Fassung 1 (unverändert)
// =====================================================================================================================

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
const PATH_END = [SIZE_V1[0] - 1, 0, 17];
line(PATH_START, PATH_BEND, STONE);
line(PATH_BEND, PATH_END, STONE);

// ---------- Beet (Platzhalter für das Feld) ----------
const BED = { x0: 3, x1: 9, z0: 14, z1: 21 };
walls([BED.x0, 0, BED.z0], [BED.x1, 0, BED.z1], PLANK);                              // Rahmen in der Bodenlage
box([BED.x0 + 1, 0, BED.z0 + 1], [BED.x1 - 1, 0, BED.z1 - 1], GRASS);               // Beetfläche
for (const x of [BED.x0, BED.x1]) for (const z of [BED.z0, BED.z1]) put(x, 1, z, PLANK);  // Pflöcke

const V1 = new Map(grid);                                   // Stand von Fassung 1, Grundlage für HOF_PATCHES

// =====================================================================================================================
// Fassung 2: neue Teile in Weltkoordinaten (Boden y 19, Standhöhe y 20)
// =====================================================================================================================
const [OX, OY, OZ] = WEIDENHANG_ORIGIN;
const local = (x, y, z) => [x - OX, y - OY, z - OZ];
const wput = (x, y, z, b) => put(...local(x, y, z), b);
const wbox = (from, to, b) => box(local(...from), local(...to), b);
const G = 19;                                               // Bodenlage
const F = 20;                                               // Standhöhe

// ---------- Hofhaus innen: Betten, Nachttisch, Kochherd, Esstisch (ersetzen Luftzellen des Innenraums) ----------
const BED_1 = [-5, F, -11], BED_2 = [-5, F, -9];
wput(...BED_1, BED_BLOCK);
wput(...BED_2, BED_BLOCK);
wput(-5, F, -10, TABLE);                                    // Nachttisch zwischen den Betten
wput(1, F, -11, STOVE);                                     // Kochherd in der Nordostecke
wbox([0, F, -9], [0, F, -8], TABLE);                        // Esstisch unter dem Ostfenster

// ---------- Versandkiste vor dem Haus ----------
const CRATE_AT = [-4, F, -5];
wput(...CRATE_AT, CRATE);

// ---------- Werkbank unter dem Vordach an der Ostwand ----------
wput(3, F, -11, WORKBENCH);
for (const z of [-12, -10]) wbox([6, F, z], [6, F + 2, z], LOG);                     // zwei Stämme als Stützen
wbox([3, F + 3, -13], [6, F + 3, -9], ROOF);                                         // Vordach unter der Traufe (y 23)
wbox([4, F, -13], [5, F, -13], LOG);                                                 // Holzklötze an der Rückseite
wput(4, F + 1, -13, LOG);

// ---------- Stall mit Weide ----------
const PEN = { x0: 8, x1: 18, z0: -16, z1: -6 };
const TROUGH_AT = [13, F, -11];
for (let z = PEN.z0; z <= PEN.z1; z++) { wput(PEN.x0, F, z, FENCE); wput(PEN.x1, F, z, FENCE); }
for (let x = PEN.x0; x <= PEN.x1; x++) wput(x, F, PEN.z1, FENCE);
grid.delete(local(13, F, PEN.z1).join(','));                // Tor: eine Lücke im Zaun
// Stall: Rückwand und Seitenwände aus Planken, Ecken und Stützen aus Stamm, Strohdach in zwei Stufen
wbox([PEN.x0, F, PEN.z0], [PEN.x1, F + 2, PEN.z0], PLANK);
for (const x of [PEN.x0, PEN.x1]) {
  wbox([x, F, PEN.z0 + 1], [x, F + 2, PEN.z0 + 2], PLANK);
  wbox([x, F, PEN.z0], [x, F + 2, PEN.z0], LOG);
  wbox([x, F, PEN.z0 + 3], [x, F + 2, PEN.z0 + 3], LOG);
}
wbox([PEN.x0 - 1, F + 3, PEN.z0], [PEN.x1 + 1, F + 3, PEN.z0 + 4], THATCH);          // y 23, z -16…-12
wbox([PEN.x0 - 1, F + 4, PEN.z0], [PEN.x1 + 1, F + 4, PEN.z0 + 1], THATCH);          // y 24, z -16…-15
wbox([PEN.x0 + 1, F, PEN.z0], [PEN.x1 - 1, F, PEN.z0], BRICK);                    // Sockel aus Ziegeln
for (const x of [PEN.x0, PEN.x1]) { wbox([x, F, PEN.z0 + 1], [x, F, PEN.z0 + 2], BRICK); wput(x, F + 1, PEN.z0 + 1, GLASS); }
wput(PEN.x1, F + 2, PEN.z0 + 3, LANTERN);                   // Stalllaterne oben am vorderen Pfosten, unter der Traufe
wput(...TROUGH_AT, TROUGH);
wbox([19, F, -15], [19, F, -14], HAY);                      // Heuballen außen am Stall
wput(19, F + 1, -15, HAY);

// ---------- Steinbruch: Felsnase mit Abbruchkante und Kupfererz ----------
// Höhe der Felsnase über dem Boden je Spalte (Zeilen z -16…-12, Spalten x -16…-10); oben Gras ab drei Lagen.
const CRAG = [
  [4, 4, 4, 3, 3, 2, 1],
  [4, 4, 3, 3, 2, 2, 0],
  [3, 3, 3, 2, 2, 0, 0],
  [3, 2, 2, 1, 0, 0, 0],
  [2, 2, 1, 0, 0, 0, 0],
];
CRAG.forEach((row, i) => row.forEach((h, j) => {
  const x = -16 + j, z = -16 + i;
  for (let k = 1; k <= h; k++) wput(x, G + k, z, k === h && h >= 3 ? GRASS : STONE);
}));
// Zehn frei liegende Erze reichen für einen Herd, ein Fass und die erste Kupferhacke.
for (const p of [[-16, F + 1, -12], [-16, F + 2, -13], [-10, F, -16], [-12, F + 2, -16], [-12, F, -14], [-11, F, -15], [-13, F + 1, -14], [-14, F, -12], [-13, F, -13], [-15, F + 1, -12]]) wput(...p, ORE);
for (const [x, z] of [[-13, -12], [-12, -13], [-12, -12], [-11, -14], [-11, -13], [-10, -15], [-10, -14]]) wput(x, G, z, GRAVEL);
for (const [x, z] of [[-11, -12], [-12, -11], [-10, -13], [-13, -11]]) wput(x, G, z, COBBLE);
wput(-11, F, -12, COBBLE);                                  // loser Brocken vor der Kante
wput(-10, F, -13, COBBLE);

// ---------- Bäume aus Stamm und Laub ----------
function tree(x, z, h) {
  const top = G + h;                                        // oberste Stammzelle
  for (let y = F; y <= top; y++) wput(x, y, z, LOG);
  for (let dy = -1; dy <= 2; dy++) {
    const y = top + dy;
    const r = dy <= 0 ? 2 : 1;
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (r === 2 && Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;            // runde Ecken
      if (dy === 2 && dx !== 0 && dz !== 0) continue;                                // Spitze als Kreuz
      if (dx === 0 && dz === 0 && y <= top) continue;                                // Stamm bleibt
      wput(x + dx, y, z + dz, LEAVES);
    }
  }
}
tree(-6, 7, 5);
tree(-14, 18, 4);
tree(6, 18, 5);

// ---------- Bach: Quelle, Lauf, Teich (eigene Liste für HOF_PATCHES) ----------
const BROOK = new Map();                                    // 'x,y,z' lokal → blockId, nur der Bach samt Bett
const bput = (x, y, z, b) => { wput(x, y, z, b); BROOK.set(local(x, y, z).join(','), b); };
const water = [];
const run = (x0, x1, z0, z1) => { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) water.push([x, z]); };
run(-16, -15, 12, 13);                                      // Quellbecken am Westrand
run(-14, -8, 12, 13);                                       // Lauf nach Osten
run(-8, -4, 13, 14);                                        // erste Biegung
run(-4, -1, 14, 15);                                        // zweite Biegung
run(-1, 2, 16, 16); run(-2, 3, 17, 18); run(-1, 2, 19, 19); // Teich
const isWater = new Set(water.map(([x, z]) => `${x},${z}`));
const GAP = new Set(['-10,11']);                            // Grabenstelle: bleibt Gras
const MOUTH = [[-11, 11], [-9, 11]];                        // Bruchsteine an der Grabenstelle
const nearPond = (x, z) => z >= 15 && x >= -3;
// Ufer: jede Bodenzelle neben dem Wasser (auch schräg), außer der Grabenstelle
const bank = new Map();
for (const [x, z] of water) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
  const k = `${x + dx},${z + dz}`;
  if (isWater.has(k) || GAP.has(k) || x + dx < -16) continue;
  bank.set(k, [x + dx, z + dz]);
}
for (const [x, z] of [...bank.values()].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
  if (MOUTH.some(([mx, mz]) => mx === x && mz === z)) continue;
  const n = ((x * 7 + z * 13) % 5 + 5) % 5;                // festes Muster statt Zufall
  if (nearPond(x, z)) bput(x, G, z, n < 3 ? SAND : n === 3 ? GRAVEL : DIRT);
  else if (n === 0 || n === 3) bput(x, G, z, DIRT);
  else if (n === 1) bput(x, G, z, GRAVEL);
  // sonst bleibt das Gras des Plateaus als Ufer
}
for (const [x, z] of MOUTH) bput(x, G, z, COBBLE);
for (const [x, z] of water) bput(x, G, z, WATER);
// Quellfelsen am Westrand
for (const [x, z, h] of [[-16, 11, 3], [-15, 11, 2], [-16, 14, 2], [-14, 11, 1], [-15, 14, 1]]) {
  bput(x, G, z, COBBLE);
  for (let k = 1; k <= h; k++) bput(x, G + k, z, k === h && h === 3 ? GRASS : STONE);
}
// Laterne am Teich auf einem Zaunpfahl, weit weg vom Hofweg
wput(4, F, 16, FENCE);
wput(4, F + 1, 16, LANTERN);
// Steg über die erste Biegung
wbox([-5, F, 12], [-5, F, 15], PLANK);

// ---------- Kieswege: vom Hofweg zum Steg und zum Weidetor ----------
wbox([-3, G, 2], [-3, G, 9], GRAVEL);
wbox([-5, G, 9], [-4, G, 9], GRAVEL);
wbox([-5, G, 10], [-5, G, 11], GRAVEL);
wbox([-1, G, -5], [13, G, -5], GRAVEL);

// ---------- Anker (Standplätze auf lokal y = 1) ----------
const ANCHORS = [
  { id: 'door', kind: 'door', pos: DOOR },
  { id: 'path.end', kind: 'path', pos: [PATH_END[0], 1, PATH_END[2]] },
  { id: 'path.start', kind: 'path', pos: [PATH_START[0], 1, PATH_START[2]] },
  { id: 'spawn.1', kind: 'spawn', pos: [13, 1, 13] },
  { id: 'spawn.2', kind: 'spawn', pos: [15, 1, 13] },
  { id: 'bed.1', kind: 'path', pos: local(BED_1[0] + 1, F, BED_1[2]) },
  { id: 'bed.2', kind: 'path', pos: local(BED_2[0] + 1, F, BED_2[2]) },
  { id: 'crate', kind: 'path', pos: local(CRATE_AT[0], F, CRATE_AT[2] + 1) },
  { id: 'trough', kind: 'path', pos: local(TROUGH_AT[0], F, TROUGH_AT[2] + 1) },
  { id: 'brook', kind: 'path', pos: local(-9, F, 11) },
];

// ---------- Zusammensetzen: Palette in fester Reihenfolge, Zellen nach y, z, x ----------
for (const [key, b] of BROOK) if (grid.get(key) !== b) throw new Error(`weidenhang: Bachzelle ${key} überschrieben`);
const ORDER = [AIR, GRASS, STONE, PLANK, LANTERN, WATER, DIRT, SAND, GRAVEL, LOG, COBBLE, BRICK, ROOF, THATCH, HAY, LEAVES, GLASS,
  FENCE, ORE, BED_BLOCK, CRATE, TROUGH, TABLE, WORKBENCH, STOVE];
const used = new Set(grid.values());
for (const b of used) if (!ORDER.includes(b)) throw new Error(`weidenhang: ${b} fehlt in der Palettenfolge`);
const PALETTE = ORDER.filter((b, i) => i === 0 || used.has(b));
const byPos = (a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0];
const cells = [...grid].map(([key, b]) => [...key.split(',').map(Number), PALETTE.indexOf(b)]).sort(byPos);

const freeze = (v) => {
  if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); }
  return v;
};

/** Bach und Bett gegenüber Fassung 1 für ältere Welten (technik.md 11.7, 11.10). */
export const HOF_PATCHES = freeze([{
  id: 'hof-2',
  cells: [...BROOK].map(([key, to]) => {
    const [x, y, z] = key.split(',').map(Number);
    const from = V1.get(key) ?? (y === 0 ? GRASS : AIR);
    return { pos: [x + OX, y + OY, z + OZ], from, to };
  }).sort((a, b) => byPos(a.pos, b.pos)),
}]);

export default freeze({
  format: 1,
  id: 'weidenhang',
  size: [...SIZE],
  palette: [...PALETTE],
  cells,
  anchors: ANCHORS.map((a) => ({ id: a.id, kind: a.kind, pos: [...a.pos] })).sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)),
});
