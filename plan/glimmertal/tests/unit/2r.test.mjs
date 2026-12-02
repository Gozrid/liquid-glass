// 2r.test.mjs — Glimmertal: Darstellung des Hofs (2R), reine Prüfungen:  node --test plan/glimmertal/tests/unit/2r.test.mjs
// Eigentümer: Darstellung (R). Vertrag: technik.md 11.9 (mit 11.1, 11.4). Ohne DOM und WebGL.
// Prüft: Stile der neuen Blöcke (atlas.js), Wasser ohne Blockflächen und Ausschnitte (mesh.js materialsFrom/buildMesh),
// Wasserflächen (buildWater: Stufen, Fall, lückenlose Ränder auch über Teilstückgrenzen, Drehsinn), Pflanzen, Felder, Tiere,
// Arbeit an Stationen, ruhende Figur, Werkzeug in der Hand (actors.js), Wetter (sky.js), Jahreszeitenart (seasonOf, packMesh).

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { buildAtlas, styleOf, seasonOf, STYLES, KIND } = await import(mod('glimmer/render/atlas.js'));
const { buildMesh, materialsFrom, padIndex, buildWater, waterHeight, WATER_STRIDE } = await import(mod('glimmer/render/mesh.js'));
const A = await import(mod('glimmer/render/actors.js'));
const { weatherLook, weatherColor, flashAt, WEATHER_KINDS } = await import(mod('glimmer/render/sky.js'));
const { packMesh, SEASONS } = await import(mod('glimmer/render/renderer.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { itemDef } = await import(mod('glimmer/content/items.js'));

const blocks = createBlocks();
const N = blocks.index;
const atlas = buildAtlas(blocks);
const NEW = blocks.list.slice(8).map((d) => d.id);
const sig = (parts) => parts.map((p) => [...p.m, ...p.color, p.alpha ?? 1].map((v) => v.toFixed(3)).join(',')).join('|');
const centre = (p) => [p.m[12], p.m[13], p.m[14]];
const rgb01 = (c) => c.map((v) => v / 255);
const near = (a, b, eps = 1e-6) => a.every((v, i) => Math.abs(v - b[i]) <= eps);
const hasColor = (parts, c) => parts.some((p) => near(p.color, c, 1e-3));

// ---------- Stile ----------
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function features(layer) {
  const px = [];
  for (let i = 0; i < 256; i++) { const o = (layer * 256 + i) * 4; px.push([atlas.pixels[o], atlas.pixels[o + 1], atlas.pixels[o + 2], atlas.pixels[o + 3]]); }
  const opaque = px.filter((c) => c[3] > 127);
  const mean = [0, 1, 2].map((k) => opaque.reduce((s, c) => s + c[k], 0) / Math.max(1, opaque.length));
  const l = opaque.map(lum);
  const m = l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
  const std = Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / Math.max(1, l.length));
  return { px, mean, std, cover: opaque.length / 256 };
}
const layer = (id, kind) => atlas.layerOf[N[id] * 3 + kind];
const fdist = (a, b) => Math.hypot(a.mean[0] - b.mean[0], a.mean[1] - b.mean[1], a.mean[2] - b.mean[2]) + Math.abs(a.std - b.std) + 255 * Math.abs(a.cover - b.cover);

test('Stile: jeder neue Block hat seinen Stil (Kennung ohne block.), jeder Stil ist bekannt', () => {
  assert.equal(blocks.list.length, 34);
  for (const id of NEW) {
    const st = styleOf(blocks.list[N[id]]);
    assert.equal(st, id.slice(6), id);
    assert.ok(STYLES.has(st), `${st} in STYLES`);
  }
});

test('Stile: alle Blöcke paarweise unterscheidbar (oben und seitlich, Mittel, Streuung, Deckung)', () => {
  const ids = blocks.list.slice(1).map((d) => d.id).filter((id) => id !== 'block.water');
  const f = Object.fromEntries(ids.map((id) => [id, { top: features(layer(id, KIND.top)), side: features(layer(id, KIND.side)) }]));
  let min = Infinity, pair = '';
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = f[ids[i]], b = f[ids[j]];
    const d = Math.max(fdist(a.top, b.top), fdist(a.side, b.side));
    if (d < min) { min = d; pair = `${ids[i]} / ${ids[j]}`; }
    assert.ok(d > 12, `${ids[i]} gegen ${ids[j]}: Abstand ${d.toFixed(1)}`);
  }
  assert.ok(min > 12, `kleinster Abstand ${min.toFixed(1)} (${pair})`);
});

test('Stile: mehrseitige Blöcke haben oben eine eigene Kachel, Zaun hat Lücken, Laub ist dicht genug', () => {
  for (const id of ['block.log', 'block.hay', 'block.bed', 'block.crate', 'block.trough', 'block.hive', 'block.table', 'block.workbench',
    'block.oven', 'block.stove', 'block.forge', 'block.loom', 'block.barrel', 'block.fence']) {
    assert.notEqual(layer(id, KIND.top), layer(id, KIND.side), `${id}: oben ≠ seitlich`);
    const d = fdist(features(layer(id, KIND.top)), features(layer(id, KIND.side)));
    assert.ok(d > 8, `${id}: oben und seitlich verschieden (${d.toFixed(1)})`);
  }
  const fence = features(layer('block.fence', KIND.side));
  assert.ok(fence.cover > 0.25 && fence.cover < 0.8, `Zaun deckt ${(fence.cover * 100).toFixed(0)} %`);
  assert.ok(features(layer('block.leaves', KIND.top)).cover > 0.7, 'Laub fast dicht');
  for (const id of ['block.stone', 'block.brick', 'block.oven']) assert.equal(features(layer(id, KIND.side)).cover, 1, `${id} ohne Lücken`);
  // Ofen und Esse: glühende Öffnung (sehr helle, warme Pixel)
  const hot = (id) => features(layer(id, KIND.side)).px.filter((c) => c[0] > 220 && c[1] > 110 && c[2] < 110).length;
  assert.ok(hot('block.oven') >= 6, `Ofen glüht (${hot('block.oven')})`);
  // Erze: Kupfer grün-orange Einsprengsel, Eisen beige-rosa – deutlich mehr bunte Pixel als Stein
  const chroma = (id) => features(layer(id, KIND.side)).px.filter((c) => Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]) > 50).length;
  assert.ok(chroma('block.ore_copper') > chroma('block.stone') + 10 && chroma('block.ore_iron') > chroma('block.stone') + 5, 'Erze mit Einsprengseln');
  assert.deepEqual(buildAtlas(createBlocks()).pixels, atlas.pixels, 'gleiche Eingabe, gleiche Pixel');
});

test('seasonOf: Gras 1, Laub 2, sonst 0; packMesh legt die Art in die oberen Bits des Leuchtbytes', () => {
  const s = seasonOf(blocks);
  assert.equal(s[N['block.grass']], 1);
  assert.equal(s[N['block.leaves']], 2);
  for (const id of ['block.stone', 'block.plank', 'block.hay', 'block.fence', 'block.lantern']) assert.equal(s[N[id]], 0, id);
  assert.deepEqual(SEASONS, ['spring', 'summer', 'autumn', 'winter']);
  const sub = {
    quads: 1, positions: new Float32Array(12), normals: new Int8Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]),
    material: new Uint16Array([N['block.grass'], N['block.grass'], N['block.lantern'], N['block.lantern']]), light: new Uint8Array(4),
  };
  const glow = new Uint8Array(blocks.list.length); glow[N['block.lantern']] = 14;
  const a = packMesh(sub, atlas.layerOf, blocks.list.length, glow);
  const b = packMesh(sub, atlas.layerOf, blocks.list.length, glow, s);
  assert.deepEqual([a[5], a[13], a[21]], [0, 0, 14], 'ohne season wie bisher');
  assert.deepEqual([b[5], b[13], b[21]], [16, 16, 14], 'Gras trägt Art 1, Laterne nur ihr Leuchten');
});

// ---------- Netz: Wasser und Ausschnitte ----------
function input(cells) {
  const b = new Uint16Array(18 ** 3), light = new Uint8Array(18 ** 3).fill(0xf0);
  for (const [x, y, z, id] of cells) b[padIndex(x, y, z)] = N[id];
  return { chunkPos: [0, 0, 0], jobId: 1, blocks: b, light };
}
test('mesh: block.water erzeugt keine Flächen, das Bett darunter bleibt sichtbar; Zaun und Laub im undurchsichtigen Netz', () => {
  const mats = materialsFrom(blocks);
  assert.equal(mats.skip[N['block.water']], 1);
  assert.equal(mats.skip[N['block.glass']], 0);
  assert.equal(mats.cut[N['block.fence']], 1);
  assert.equal(mats.cut[N['block.leaves']], 1);
  assert.equal(mats.cut[N['block.glass']], 0, 'Glas bleibt durchsichtig');
  const only = buildMesh(input([[5, 5, 5, 'block.water']]), mats, { merge: false });
  assert.equal(only.faces.total, 0, 'Wasser allein: keine Flächen');
  const bed = buildMesh(input([[5, 4, 5, 'block.sand'], [5, 5, 5, 'block.water']]), mats, { merge: false });
  assert.equal(bed.faces.total, 6, 'Sand unter Wasser zeigt auch die Oberseite');
  const f = buildMesh(input([[3, 3, 3, 'block.fence'], [8, 8, 8, 'block.leaves'], [12, 3, 3, 'block.glass']]), mats, { merge: false });
  assert.equal(f.faces.opaque, 12, 'Zaun und Laub: je sechs Flächen im undurchsichtigen Netz');
  assert.equal(f.faces.transparent, 6, 'Glas wie bisher im durchsichtigen Netz');
  // ohne die neuen Felder (alte Materialtabelle) wie bisher
  const legacy = { count: mats.count, clear: mats.clear };
  assert.equal(buildMesh(input([[3, 3, 3, 'block.fence']]), legacy, { merge: false }).faces.transparent, 6);
});

// ---------- Wasserflächen ----------
function quadsOf(w) {
  const f = new Float32Array(w.data.buffer, w.data.byteOffset, w.data.byteLength / 4);
  const out = [];
  for (let q = 0; q < w.quads; q++) {
    const v = [];
    for (let k = 0; k < 4; k++) {
      const o = (q * 4 + k) * WATER_STRIDE;
      v.push({ p: [f[o / 4], f[o / 4 + 1], f[o / 4 + 2]], face: w.data[o + 12], light: w.data[o + 13], flags: w.data[o + 14], level: w.data[o + 15] });
    }
    out.push(v);
  }
  return out;
}
const DIR = { 0: [1, 0, 0], 1: [-1, 0, 0], 2: [0, 1, 0], 4: [0, 0, 1], 5: [0, 0, -1] };
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

test('Wasser: Höhe nach Stufe, freie Zelle mit Oberseite und vier Seiten, keine Unterseite, von außen gegen den Uhrzeigersinn', () => {
  assert.ok(Math.abs(waterHeight(8) - 0.9) < 1e-9 && Math.abs(waterHeight(1) - 0.165) < 1e-9);
  for (let l = 1; l < 8; l++) assert.ok(waterHeight(l + 1) > waterHeight(l));
  for (const level of [8, 4, 1]) {
    const w = buildWater([{ pos: [3, 2, 5], level }], [0, 0, 0]);
    assert.equal(w.quads, 5);
    assert.deepEqual(w.faces, { top: 1, side: 4 });
    const qs = quadsOf(w);
    const top = qs.find((q) => q[0].face === 2);
    assert.ok(top.every((v) => Math.abs(v.p[1] - (2 + waterHeight(level))) < 1e-5), `Stufe ${level}: Fläche auf ${waterHeight(level).toFixed(3)}`);
    assert.ok(qs.every((q) => q.every((v) => v.level === level && v.light === 0xf0)));
    for (const q of qs) {
      const n = cross(sub3(q[1].p, q[0].p), sub3(q[2].p, q[0].p));
      const d = DIR[q[0].face];
      assert.ok(n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0, `Fläche ${q[0].face} zeigt nach außen`);
    }
  }
  // Licht und Weltlage relativ zum Teilstück
  const w = buildWater([{ pos: [-1, 17, 33], level: 8 }], [-1, 1, 2], { lightOf: () => 0x93 });
  const p = quadsOf(w)[0][0];
  assert.deepEqual([p.p[0] >= 15 && p.p[0] <= 16, p.p[1] >= 1 && p.p[1] <= 2, p.p[2] >= 1 && p.p[2] <= 2], [true, true, true]);
  assert.equal(p.light, 0x93);
  // ungültige Einträge werden übergangen
  assert.equal(buildWater([{ pos: [0, 0] , level: 3 }, { pos: [1, 1, 1], level: 0 }, null], [0, 0, 0]).quads, 0);
});

test('Wasser: fallendes Wasser als volle Wand, ebene Stufen ohne Lücke, Ränder über Teilstückgrenzen deckungsgleich', () => {
  // Fall: Säule über drei Zellen, darunter ein Auslauf
  const col = [{ pos: [2, 3, 2], level: 8 }, { pos: [2, 2, 2], level: 8 }, { pos: [2, 1, 2], level: 8 }, { pos: [3, 1, 2], level: 7 }];
  const w = buildWater(col, [0, 0, 0]);
  const qs = quadsOf(w);
  const fallSides = qs.filter((q) => q[0].flags & 2);
  assert.ok(fallSides.length >= 8, `${fallSides.length} Flächen fallenden Wassers`);
  assert.ok(!qs.some((q) => q[0].face === 2 && q[0].p[1] < 3.5 && q[0].p[0] < 3 && q[0].flags & 2), 'unter Wasser keine Oberseite');
  const wall = qs.filter((q) => q[0].face === 1 && q.some((v) => v.p[1] > 2.99) && q.some((v) => Math.abs(v.p[1] - 2) < 1e-6));
  assert.ok(wall.length >= 1, 'die Seite der mittleren Fallzelle reicht von 2 bis 3');
  // Treppe aus Stufen: Nachbarn teilen ihre Eckhöhen → keine Seite zwischen zwei Wasserzellen, nur außen
  const run = [8, 7, 6, 5, 4].map((level, i) => ({ pos: [i, 0, 0], level }));
  const r = quadsOf(buildWater(run, [0, 0, 0]));
  const inner = r.filter((q) => (q[0].face === 0 || q[0].face === 1) && q.every((v) => v.p[0] > 0.5 && v.p[0] < 4.5));
  assert.equal(inner.length, 0, 'zwischen den Stufen keine Wand');
  const topAt = (qs2, x, z) => qs2.filter((q) => q[0].face === 2).flatMap((q) => q.map((v) => v.p)).filter((p) => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[2] - z) < 1e-6).map((p) => p[1]);
  for (let x = 1; x <= 4; x++) { const ys = topAt(r, x, 0); assert.ok(ys.length >= 2 && Math.max(...ys) - Math.min(...ys) < 1e-6, `Ecke x=${x}: ${ys}`); }
  // über die Teilstückgrenze x = 16: beide Seiten mit levelOf aus der ganzen Welt
  const world = new Map([[15, 6], [16, 5], [17, 4]].map(([x, l]) => [`${x},4,7`, l]));
  const levelOf = (x, y, z) => world.get(`${x},${y},${z}`) || 0;
  const a = quadsOf(buildWater([{ pos: [15, 4, 7], level: 6 }], [0, 0, 0], { levelOf }));
  const b = quadsOf(buildWater([{ pos: [16, 4, 7], level: 5 }, { pos: [17, 4, 7], level: 4 }], [1, 0, 0], { levelOf }));
  const ya = topAt(a, 16, 7).concat(topAt(a, 16, 8));
  const yb = topAt(b, 0, 7).concat(topAt(b, 0, 8));
  assert.deepEqual(ya.map((v) => v.toFixed(5)), yb.map((v) => v.toFixed(5)), 'gleiche Eckhöhen an der Grenze');
  assert.equal(a.filter((q) => q[0].face === 0).length, 0, 'keine Wand zur Nachbarzelle im anderen Teilstück');
  assert.equal(b.filter((q) => q[0].face === 1).length, 0);
});

// ---------- Pflanzen und Felder ----------
const IDS = Object.keys(A.CROP_LOOK);
const height = (parts) => Math.max(...parts.map((p) => p.m[13] + Math.abs(p.m[5]) / 2));

test('Pflanzen: 16 Arten, je Stufe verschieden, Keim klein, reif mit Frucht in cropColor, Arten untereinander verschieden', () => {
  assert.equal(IDS.length, 16);
  const pos = [4, 0, 9];
  const ripe = new Set();
  for (const id of IDS) {
    const st = [0, 1, 2, 3].map((stage) => A.cropParts({ pos, id, stage }));
    assert.ok(st.every((p) => p.length > 0), id);
    assert.equal(new Set(st.map(sig)).size, 4, `${id}: vier verschiedene Stufen`);
    assert.ok(height(st[0]) < pos[1] + 1.3, `${id}: Keim klein`);
    assert.ok(height(st[3]) > height(st[0]), `${id}: reif höher als Keim`);
    assert.ok(st.every((p) => p.every((q) => Math.abs(q.m[12] - 4.5) < 0.75 && Math.abs(q.m[14] - 9.5) < 0.75)), `${id}: bleibt auf dem Feld`);
    assert.ok(hasColor(st[3], A.cropColor(id)), `${id}: Frucht oder Blüte in der Erntefarbe`);
    ripe.add(sig(st[3]));
  }
  assert.equal(ripe.size, 16, 'reife Pflanzen je Art verschieden');
  // Erntefarbe: aus itemDef, sonst Ersatzfarbe
  for (const id of IDS) {
    const item = itemDef(`item.crop.${id.slice(5)}`);
    assert.deepEqual(A.cropColor(id), item?.color ? rgb01(item.color) : A.CROP_LOOK[id].fruit, id);
  }
});

test('Pflanzen: tot grau und geknickt, unbekannte Art neutral, Felder gegossen dunkler', () => {
  const pos = [0, 0, 0];
  for (const id of IDS) {
    const live = A.cropParts({ pos, id, stage: 3 });
    const dead = A.cropParts({ pos, id, stage: 3, dead: true });
    assert.notEqual(sig(dead), sig(live));
    const sat = (c) => Math.max(...c) - Math.min(...c);
    assert.ok(dead.every((p) => sat(p.color) < 0.22), `${id}: tot grau`);
    const my = (ps) => ps.reduce((a, q) => a + centre(q)[1], 0) / ps.length;
    assert.ok(my(dead) < my(live), `${id}: tot eingesunken`);
    // geknickt: die gemittelte Hochachse aller Teile neigt sich deutlich aus der Senkrechten
    const lean = (ps) => { const u = [0, 0, 0]; for (const q of ps) { const l = Math.hypot(q.m[4], q.m[5], q.m[6]); u[0] += q.m[4] / l; u[1] += q.m[5] / l; u[2] += q.m[6] / l; } return Math.atan2(Math.hypot(u[0], u[2]), u[1]); };
    assert.ok(lean(dead) > lean(live) + 0.2, `${id}: geknickt (${lean(live).toFixed(2)} → ${lean(dead).toFixed(2)})`);
  }
  const u1 = A.cropParts({ pos, id: 'crop.unbekannt', stage: 3 });
  const u2 = A.cropParts({ pos, id: 'crop.anders', stage: 3 });
  assert.ok(u1.length > 0 && sig(u1) === sig(u2), 'unbekannte Arten: dieselbe neutrale Pflanze');
  assert.deepEqual(A.cropParts({ pos: [1, 2], id: 'crop.carrot', stage: 1 }), [], 'ohne gültige Zelle nichts');
  // Feld: gegossen eine dunkle durchscheinende Schicht auf der Oberkante, trocken nichts
  assert.deepEqual(A.fieldParts({ pos: [2, 0, 3], wet: false }), []);
  const wet = A.fieldParts({ pos: [2, 0, 3], wet: true });
  assert.equal(wet.length, 1);
  assert.ok(wet[0].alpha > 0.3 && wet[0].alpha < 1 && lum(wet[0].color) < 0.2);
  assert.ok(Math.abs(wet[0].m[13] - 1) < 0.01 && Math.abs(wet[0].m[0] - 1) < 1e-6 && Math.abs(wet[0].m[10] - 1) < 1e-6, 'deckt die Feldoberkante');
});

// ---------- Tiere und Arbeit ----------
test('Tiere: vier Arten verschieden, Zeichen bei ready, Laufen bewegt die Beine, im Stand nickt der Kopf', () => {
  const kinds = ['animal.chicken', 'animal.goat', 'animal.cow', 'animal.sheep'];
  const at = { pos: [3.5, 1, 2.5], yaw: 0.4, mood: 3 };
  const sigs = kinds.map((id) => sig(A.animalParts({ ...at, id })));
  assert.equal(new Set(sigs).size, 4);
  for (const id of kinds) {
    assert.equal(A.animalKind(id), id.slice(7));
    const calm = A.animalParts({ ...at, id }, { time: 1 });
    const ready = A.animalParts({ ...at, id, ready: true }, { time: 1 });
    const sign = ready.slice(calm.length);
    assert.ok(sign.length >= 3 && sign.every((p) => p.glow === 1), `${id}: leuchtendes Zeichen`);
    assert.ok(Math.min(...sign.map((p) => centre(p)[1])) > Math.max(...calm.map((p) => centre(p)[1])), `${id}: Zeichen über dem Tier`);
    // Laufen: andere Beinstellung je Phase; im Stand ändert sich mit der Zeit nur der Kopf (Nicken)
    const w1 = A.animalParts({ ...at, id }, { walk: 1, phase: 0.8 });
    const w2 = A.animalParts({ ...at, id }, { walk: 1, phase: 2.4 });
    assert.notEqual(sig(w1), sig(w2), `${id}: Beine schwingen`);
    const frames = [0, 0.4, 0.8, 1.2, 1.6, 2.0, 2.4, 3, 4, 5, 6, 7, 8, 9].map((t) => A.animalParts({ ...at, id }, { time: t }));
    assert.ok(new Set(frames.map(sig)).size > 1, `${id}: nickt im Stand`);
  }
  const odd = A.animalParts({ ...at, id: 'animal.drache' });
  assert.ok(odd.length > 0 && A.animalKind('animal.drache') === null, 'unbekanntes Tier: neutrale Figur');
});

test('Arbeit an Stationen: in Arbeit Dampfwölkchen, fertig ein Zeichen; propParts verteilt, Unbekanntes ergibt nichts', () => {
  const work = A.jobParts({ pos: [1, 1, 1], ready: false }, { time: 2 });
  assert.ok(work.length >= 3 && work.every((p) => p.alpha < 1), 'Wölkchen durchscheinend');
  const done = A.jobParts({ pos: [1, 1, 1], ready: true }, { time: 2 });
  assert.ok(done.some((p) => p.glow === 1 && p.add) && done.some((p) => p.glow === 1 && !p.add), 'Zeichen mit Hof');
  assert.ok(done.every((p) => centre(p)[1] > 2), 'über der Station');
  assert.equal(sig(A.propParts({ kind: 'crop', pos: [0, 0, 0], id: 'crop.kale', stage: 2 })), sig(A.cropParts({ pos: [0, 0, 0], id: 'crop.kale', stage: 2 })));
  assert.deepEqual(A.propParts({ kind: 'drache', pos: [0, 0, 0] }), []);
  assert.deepEqual(A.propParts(null), []);
  // Instanzdaten: 24 Zahlen je Teil
  const buf = A.packParts(done, 0xa3);
  assert.equal(A.INSTANCE_FLOATS, 24);
  assert.ok(buf.length >= done.length * 24);
  assert.deepEqual([...buf.subarray(16, 24)].map((v) => +v.toFixed(3)), [...done[0].color, done[0].alpha ?? 1, 10 / 15, 3 / 15, 1, 0].map((v) => +v.toFixed(3)));
});

// ---------- Figuren: Ruhe und Werkzeug ----------
test('Ruhe: Figur liegt auf dem Bett, Kopf am Kissen (−z), Decke, „Zzz“; ohne rest unverändert', () => {
  const bed = [4, 1, -3];
  const actor = { id: 'a', slot: 1, pos: [4.5, 1, -2.5], yaw: 0.7, pitch: 0 };
  const stand = A.actorParts(actor, { time: 2 });
  const rest = A.actorParts({ ...actor, rest: { bed } }, { time: 2, blocks });
  assert.notEqual(sig(rest), sig(stand));
  assert.equal(sig(A.actorParts({ ...actor, rest: null }, { time: 2 })), sig(stand), 'ohne Bett wie bisher');
  const solid = rest.filter((p) => !(p.alpha < 1));
  assert.ok(solid.every((p) => { const c = centre(p); return c[0] > bed[0] - 0.1 && c[0] < bed[0] + 1.1 && c[2] > bed[2] - 0.1 && c[2] < bed[2] + 1.1; }), 'liegt auf dem Bett');
  assert.ok(Math.max(...solid.map((p) => centre(p)[1])) < bed[1] + 1.6, 'liegt flach');
  assert.ok(Math.max(...stand.map((p) => centre(p)[1])) > actor.pos[1] + 1.4, 'stehend höher');
  assert.ok(solid.some((p) => centre(p)[2] < bed[2] + 0.55 && centre(p)[1] > bed[1] + 1.2), 'Kopf am Kissenende');
  assert.ok(hasColor(rest, rgb01(blocks.list[N['block.bed']].color)), 'Decke in der Farbe des Betts');
  assert.ok(rest.filter((p) => p.alpha < 1 && p.glow === 1).length >= 6, 'Zzz');
});

test('Werkzeug: Hacke und Kanne in der Farbe der Stufe, Beutel für andere Gegenstände bleibt', () => {
  assert.equal(A.toolKind('item.tool.hoe.iron'), 'hoe');
  assert.equal(A.toolKind('item.tool.can.wood'), 'can');
  assert.equal(A.toolKind('item.egg'), null);
  assert.equal(A.toolKind('block.stone'), null);
  const actor = { id: 'a', slot: 2, pos: [0, 1, 0], yaw: 0, pitch: 0 };
  const plain = A.actorParts(actor, { time: 1 });
  const sigs = new Set();
  for (const id of ['item.tool.hoe.wood', 'item.tool.hoe.copper', 'item.tool.hoe.iron', 'item.tool.hoe.glimmer', 'item.tool.can.wood', 'item.tool.can.copper', 'item.tool.can.iron', 'item.tool.can.glimmer']) {
    const parts = A.actorParts({ ...actor, held: id }, { time: 1 });
    assert.ok(parts.length >= plain.length + 4, `${id}: Werkzeug aus mehreren Teilen`);
    assert.ok(hasColor(parts, rgb01(itemDef(id).color)), `${id}: Farbe der Stufe`);
    sigs.add(sig(parts));
  }
  assert.equal(sigs.size, 8);
  const hoe = A.actorParts({ ...actor, held: 'item.tool.hoe.iron' }, { time: 1 });
  const can = A.actorParts({ ...actor, held: 'item.tool.can.iron' }, { time: 1 });
  assert.notEqual(hoe.length - plain.length, 0);
  assert.notEqual(sig(hoe.slice(plain.length)), sig(can.slice(plain.length)));
  const egg = A.actorParts({ ...actor, held: 'item.egg' }, { time: 1 });
  assert.ok(egg.length > plain.length && egg.length < hoe.length + 4, 'anderer Gegenstand: Beutel wie bisher');
});

// ---------- Wetter ----------
test('Wetter: Sonne wie bisher, Regen und Gewitter mit Teilchen, Schnee, Nebel rückt heran, Blitz fest aus der Zeit', () => {
  assert.deepEqual(WEATHER_KINDS, ['sun', 'rain', 'storm', 'snow', 'fog']);
  const sun = weatherLook(null, { fogFar: 112 });
  assert.deepEqual([sun.kind, sun.grey, sun.dim, sun.far, sun.rain, sun.snow, sun.flash], ['sun', 0, 1, 112, 0, 0, 0]);
  assert.deepEqual(weatherLook({ kind: 'hagel', strength: 1 }), weatherLook(null), 'unbekannt: Sonne');
  const rain = weatherLook({ kind: 'rain', strength: 1 });
  assert.ok(rain.rain > 300 && rain.snow === 0 && rain.far < 112 && rain.grey > 0.3);
  assert.ok(weatherLook({ kind: 'rain', strength: 0.5 }).rain < rain.rain, 'Stärke skaliert');
  assert.equal(weatherLook({ kind: 'rain', strength: 0 }).rain, 0);
  const snow = weatherLook({ kind: 'snow', strength: 1 });
  assert.ok(snow.snow > 300 && snow.rain === 0);
  const fog = weatherLook({ kind: 'fog', strength: 1 });
  assert.ok(fog.far <= 34 && fog.near <= 4 && fog.fogMax === 1 && fog.rain === 0);
  const storm = weatherLook({ kind: 'storm', strength: 1 });
  assert.ok(storm.rain > rain.rain && storm.dim < rain.dim);
  let flashes = 0;
  for (let t = 0; t < 600; t += 0.05) if (flashAt(t) > 0.5) flashes += 1;
  assert.ok(flashes > 10 && flashes < 2000, `${flashes} helle Augenblicke in 10 Minuten`);
  for (const t of [0, 13.37, 99.9]) assert.equal(flashAt(t), flashAt(t), 'fest aus der Zeit');
  assert.ok(Math.max(...Array.from({ length: 2000 }, (_, i) => weatherLook({ kind: 'storm', strength: 1 }, { time: i * 0.1 }).flash)) > 0.8);
  // Farbe: ohne Wetter unverändert, mit Regen grauer, mit Blitz heller
  const c = [0.5, 0.7, 0.95];
  assert.deepEqual(weatherColor(c, sun), c);
  const g = weatherColor(c, rain);
  assert.ok(Math.max(...g) - Math.min(...g) < Math.max(...c) - Math.min(...c));
  assert.ok(lum(weatherColor(c, { grey: 0, flash: 1 })) > lum(c));
});
