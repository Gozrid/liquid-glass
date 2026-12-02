// 1K-R · Darstellung der Hofprobe — reine Prüfungen:  node --test plan/glimmertal/tests/unit/1k-r.test.mjs
// Stile soil, sown, seeds und styleOf mit def.style (atlas.js), Glimmerfaden mit Arm und Band auch bei hidden, Marken lit und
// goal, Beutel in der Hand (actors.js). Ohne DOM und WebGL. Vertrag: technik.md 10.6.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { hofprobe, testBlocks } from '../fixtures/index.mjs';

const { buildAtlas, styleOf, KIND } = await import(mod('glimmer/render/atlas.js'));
const { actorParts, markParts, threadParts, threadStart } = await import(mod('glimmer/render/actors.js'));
const { forward, right } = await import(mod('glimmer/render/camera.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { itemDef } = await import(mod('glimmer/content/items.js'));
const { DEFAULT_LOOKS, colorOf } = await import(mod('glimmer/content/looks.js'));

const blocks = createBlocks();
const atlas = buildAtlas(blocks);
const N = blocks.index;
const close = (a, b, eps) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps);
const centre = (p) => [p.m[12], p.m[13], p.m[14]];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const sig = (parts) => parts.map((p) => [...p.m, ...p.color, p.alpha ?? 1].map((v) => v.toFixed(3)).join(',')).join('|');

/** Pixel einer Kachel: [[r,g,b]…] (16 × 16, zeilenweise) */
function tilePx(layer) {
  const out = [];
  for (let i = 0; i < 256; i++) { const o = (layer * 256 + i) * 4; out.push([atlas.pixels[o], atlas.pixels[o + 1], atlas.pixels[o + 2]]); }
  return out;
}
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function features(layer) {
  const px = tilePx(layer);
  const mean = [0, 1, 2].map((k) => px.reduce((s, c) => s + c[k], 0) / px.length);
  const l = px.map(lum);
  const m = l.reduce((a, b) => a + b, 0) / l.length;
  const std = Math.sqrt(l.reduce((s, v) => s + (v - m) ** 2, 0) / l.length);
  const rows = Array.from({ length: 16 }, (_, y) => l.slice(y * 16, y * 16 + 16).reduce((a, b) => a + b, 0) / 16);
  return { px, mean, std, rows };
}
const top = (id) => atlas.layerOf[N[id] * 3 + KIND.top];
const side = (id) => atlas.layerOf[N[id] * 3 + KIND.side];

// ---------- Stile ----------
test('styleOf: def.style gilt vor der Namensregel, unbekannte Stilnamen werden übergangen', () => {
  assert.equal(styleOf(blocks.list[N['block.soil']]), 'soil');
  assert.equal(styleOf(blocks.list[N['block.soil_sown']]), 'sown');
  assert.equal(styleOf(blocks.list[N['block.seeds']]), 'seeds');
  assert.equal(styleOf({ id: 'block.grass', style: 'stone' }), 'stone', 'style schlägt den Namen');
  assert.equal(styleOf({ id: 'block.plank', style: 'unbekannt' }), 'wood', 'unbekannter Stil: Namensregel');
  assert.equal(styleOf({ id: 'block.soil' }), 'dirt', 'ohne style wie bisher');
  assert.equal(styleOf({ id: 'block.misc', style: 42 }), 'plain');
  for (const id of ['block.grass', 'block.stone', 'block.plank', 'block.lantern']) assert.equal(styleOf(blocks.list[N[id]]), styleOf({ id, light: blocks.list[N[id]].light }), id);
});

test('Atlas: bisherige Blöcke behalten Ebenen und Pixel, die neuen haben eigene Kacheln je Flächenart', () => {
  const old = buildAtlas(testBlocks());
  assert.deepEqual([...atlas.layerOf.subarray(0, old.layerOf.length)], [...old.layerOf], 'Ebenen der Blöcke 0–4 unverändert');
  assert.deepEqual(atlas.pixels.subarray(0, old.pixels.length), old.pixels, 'Pixel der bisherigen Kacheln unverändert');
  for (const id of ['block.soil', 'block.soil_sown', 'block.seeds']) {
    const n = N[id];
    assert.notEqual(atlas.layerOf[n * 3 + KIND.top], atlas.layerOf[n * 3 + KIND.side], `${id}: oben eigene Kachel`);
    assert.ok(atlas.layerOf[n * 3 + KIND.top] >= old.layers);
  }
  assert.notEqual(atlas.layerOf[N['block.seeds'] * 3 + KIND.bottom], side('block.seeds'), 'Bündel unten eigene Kachel');
  assert.deepEqual(buildAtlas(createBlocks()).pixels, atlas.pixels, 'gleiche Eingabe, gleiche Pixel');
});

test('Stile: Ackerboden, Beet und Bündel unterscheiden sich untereinander und von Gras, Stein und Planke', () => {
  const tiles = {
    gras: features(top('block.grass')), stein: features(top('block.stone')), planke: features(top('block.plank')),
    acker: features(top('block.soil')), beet: features(top('block.soil_sown')), buendel: features(top('block.seeds')), sack: features(side('block.seeds')),
  };
  const names = Object.keys(tiles);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = tiles[names[i]], b = tiles[names[j]];
    const d = dist(a.mean, b.mean) + Math.abs(a.std - b.std);
    assert.ok(d > 12, `${names[i]} gegen ${names[j]}: Abstand ${d.toFixed(1)}`);
  }
  // Ackerboden: Furchen – die Zeilenhelligkeit schwankt mit der Periode 4 (Kamm hell, Rinne dunkel)
  const r = tiles.acker.rows;
  const phase = [0, 1, 2, 3].map((k) => (r[k] + r[k + 4] + r[k + 8] + r[k + 12]) / 4);
  assert.ok(Math.max(...phase) - Math.min(...phase) > 20, `Furchen: ${phase.map((v) => v.toFixed(0)).join(' / ')}`);
  // Beet: helle Saatkörner auf dunklem Grund, die der Ackerboden nicht hat
  const seeds = (t) => t.px.filter((c) => c[0] > 200 && c[1] > 180 && c[2] > 120).length;
  assert.ok(seeds(tiles.beet) >= 16 && seeds(tiles.acker) === 0, `Saatkörner: Beet ${seeds(tiles.beet)}, Acker ${seeds(tiles.acker)}`);
  assert.ok(lum(tiles.beet.mean) < lum(tiles.acker.mean), 'Beet dunkler und feucht');
  // Bündel: oben Körner in Gold und Orange, seitlich die eingestickte Möhre (orange) und Blätter (grün)
  const grain = tiles.buendel.px.filter((c) => c[0] > 190 && c[1] > 120 && c[1] < 210 && c[2] < 110).length;
  assert.ok(grain > 60, `${grain} Körnerpixel oben`);
  const carrot = tiles.sack.px.filter((c) => c[0] > 190 && c[1] < 150 && c[2] < 80).length;
  const leaf = tiles.sack.px.filter((c) => c[1] > c[0] + 30 && c[1] > c[2] + 40).length;
  assert.ok(carrot >= 8 && leaf >= 3, `Möhre ${carrot}, Blätter ${leaf}`);
});

// ---------- Glimmerfaden ----------
const fix = hofprobe();
const holder = fix.draw.actors.find((a) => a.thread);
const target = holder.thread.target;
const slot1 = colorOf('topColor', DEFAULT_LOOKS[1].topColor);

test('Faden: actorParts liefert Arm zum Ziel und ein Lichtband von der Hand bis zum Ziel in der Farbe des Platzes', () => {
  const plain = actorParts({ ...holder, thread: undefined }, { time: 1 });
  const parts = actorParts(holder, { time: 1, blocks });
  const band = parts.filter((p) => p.add);
  const body = parts.filter((p) => !p.add);
  assert.ok(band.length >= 30, `${band.length} Bandteile`);
  assert.ok(band.every((p) => !p.xray && p.glow === 1 && p.alpha < 1), 'Band mit Tiefentest, leuchtend, durchscheinend');
  assert.equal(body.length, plain.length + 1, 'Figur wie ohne Faden, dazu die zeigende Hand');
  // Arm: die rechte Hand liegt näher am Ziel als ohne Faden
  const nearest = (ps) => Math.min(...ps.map((p) => dist(centre(p), target)));
  assert.ok(nearest(body) < nearest(plain) - 0.3, `Hand ${nearest(plain).toFixed(2)} → ${nearest(body).toFixed(2)}`);
  // Band: beginnt an der Hand, endet am Ziel, dazwischen nah an der Strecke
  const hand = body.reduce((best, p) => (dist(centre(p), target) < dist(centre(best), target) ? p : best));
  const ends = band.map(centre);
  assert.ok(Math.min(...ends.map((c) => dist(c, centre(hand)))) < 0.25, 'Anfang an der Hand');
  assert.ok(Math.min(...ends.map((c) => dist(c, target))) < 0.1, 'Glanz am Ziel');
  assert.ok(ends.every((c) => dist(c, target) < dist(centre(hand), target) + 0.4), 'nichts hinter der Hand');
  assert.ok(band.some((p) => close(p.color, slot1, 1e-6)), 'Hof in der Farbe des Platzes');
  const b2 = actorParts({ ...holder, slot: 2 }, { time: 1 }).filter((p) => p.add);
  assert.ok(b2.some((p) => close(p.color, colorOf('topColor', DEFAULT_LOOKS[2].topColor), 1e-6)), 'Platz 2 in seiner Farbe');
  // wellt mit der Zeit, an den Enden fest
  assert.notEqual(sig(threadParts([0, 2, 0], [0, 2, -8], slot1, { time: 1 }).slice(0, 40)), sig(threadParts([0, 2, 0], [0, 2, -8], slot1, { time: 1.3 }).slice(0, 40)));
  const straight = threadParts([0, 2, 0], [0, 2, -8], slot1, { time: 0.7 });
  const off = Math.max(...straight.slice(0, 200).map((p) => Math.hypot(p.m[12], p.m[13] - 2)));
  assert.ok(off > 0.05 && off < 0.4, `Auslenkung ${off.toFixed(2)} (wellt, bleibt ein Band)`);
});

test('Faden: Vorrang vor einer Geste für den Arm, unbrauchbares Ziel wird übergangen', () => {
  const withLook = actorParts({ ...holder, gesture: { kind: 'wave', age: 1.5 } }, { time: 1.5 }).filter((p) => !p.add);
  const only = actorParts(holder, { time: 1.5 }).filter((p) => !p.add);
  const nearest = (ps) => Math.min(...ps.map((p) => dist(centre(p), target)));
  assert.ok(Math.abs(nearest(withLook) - nearest(only)) < 0.05, 'der Arm zeigt zum Ziel, nicht nach oben');
  const bad = actorParts({ ...holder, thread: { target: [1, 2] } }, { time: 1 });
  assert.equal(sig(bad), sig(actorParts({ ...holder, thread: undefined }, { time: 1 })));
});

test('Faden bei hidden: nur das Band, unten rechts im Bild beginnend; ohne Faden nichts', () => {
  const view = { eye: [10.5, 2.62, 4.5], yaw: 0.67, pitch: -0.3, fovY: 1.2, aspect: 1.6 };
  const parts = actorParts({ ...holder, hidden: true }, { time: 1, view, eye: view.eye });
  assert.ok(parts.length >= 30 && parts.every((p) => p.add), 'nur Bandteile');
  assert.deepEqual(actorParts({ ...holder, hidden: true, thread: undefined }, { time: 1, view }), []);
  const start = threadStart(view);
  assert.ok(Math.min(...parts.map((p) => dist(centre(p), start))) < 0.2, 'Anfang am Bildpunkt unten rechts');
  assert.ok(Math.min(...parts.map((p) => dist(centre(p), target))) < 0.1, 'Ende am Ziel');
  // Anfang im Kameraraum: vor dem Auge, rechts, unten
  const d = start.map((v, i) => v - view.eye[i]);
  const f = forward(view.yaw, view.pitch), r = right(view.yaw);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const up = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  assert.ok(dot(d, f) > 0.5 && dot(d, r) > 0.2 && dot(d, up) < -0.15, `vorn ${dot(d, f).toFixed(2)}, rechts ${dot(d, r).toFixed(2)}, oben ${dot(d, up).toFixed(2)}`);
  // nahe der Kamera dünn: kein Kernglied dicker als 0,02
  const nearCore = parts.filter((p) => dist(centre(p), view.eye) < 1.2 && p.alpha === 0.9);
  assert.ok(nearCore.length > 0 && nearCore.every((p) => Math.hypot(p.m[4], p.m[5], p.m[6]) < 0.02), 'schmal vor der Kamera');
  // ohne view: vom Auge der Figur aus
  const own = actorParts({ ...holder, hidden: true }, { time: 1 });
  assert.ok(own.length === parts.length && own.every((p) => p.add));
});

// ---------- Marken ----------
test('Marken: lit schimmert golden um die Zelle (mit Tiefentest), goal leuchtet ruhig durch Wände', () => {
  const cell = fix.draw.marks.find((m) => m.kind === 'lit').pos;
  const lit = markParts({ pos: cell, kind: 'lit', slot: 1 }, { time: 1 });
  const mid = cell.map((v) => v + 0.5);
  assert.ok(lit.length >= 6 && lit.every((p) => p.add && !p.xray && p.glow === 1));
  assert.ok(lit.every((p) => dist(centre(p), mid) < 1.3), 'um die Zelle');
  assert.ok(lit.some((p) => close(centre(p), mid, 1e-6) && p.m[0] > 1), 'Hülle etwas größer als die Zelle');
  assert.ok(lit.every((p) => p.color[0] > 0.95 && p.color[1] > 0.75 && p.color[2] < 0.6), 'golden');
  assert.notEqual(sig(lit), sig(markParts({ pos: cell, kind: 'lit', slot: 1 }, { time: 1.4 })), 'schimmert');

  const goalPos = fix.draw.marks.find((m) => m.kind === 'goal').pos;
  const goal = markParts({ pos: goalPos, kind: 'goal' }, { time: 1, eye: [16, 4, 8] });
  assert.ok(goal.length >= 3 && goal.every((p) => p.xray && p.glow === 1), 'durch Wände');
  assert.ok(close(centre(goal[0]), goalPos, 1e-6) && Math.min(...goal[0].color) > 0.85, 'cremeweißer Kern am Punkt');
  const beacon = markParts({ pos: goalPos, kind: 'beacon', slot: 1 }, { time: 1, eye: [16, 4, 8] });
  assert.ok(!close(goal[0].color, beacon[0].color, 0.1), 'andere Farbe als der beacon');
  // ruhig: Geometrie über die Zeit gleich (nur der Hof atmet), der beacon dreht sich
  const geo = (ps) => ps.map((p) => [...p.m].map((v) => v.toFixed(4)).join(',')).join('|');
  assert.equal(geo(goal), geo(markParts({ pos: goalPos, kind: 'goal' }, { time: 2.3, eye: [16, 4, 8] })));
  assert.notEqual(geo(beacon), geo(markParts({ pos: goalPos, kind: 'beacon', slot: 1 }, { time: 2.3, eye: [16, 4, 8] })));
  // Strahl nach unten statt nach oben
  const below = (ps) => ps.some((p) => p.m[13] < goalPos[1] - 0.2), above = (ps) => ps.some((p) => p.m[13] > goalPos[1] + 0.2);
  assert.ok(below(goal) && !above(goal) && above(beacon));
  // bisherige Marken unverändert
  assert.equal(markParts({ pos: [0, 0, 0], kind: 'hit' }).length, 12);
  assert.ok(markParts({ pos: [0, 0, 0], kind: 'hit' }).every((p) => !p.add));
});

// ---------- Gegenstand in der Hand ----------
test('Gegenstand aus ITEMS in der Hand: kleiner Beutel in itemDef(id).color; Blöcke wie bisher', () => {
  const base = { id: 'b', slot: 2, pos: [0, 0, 0], yaw: 0, pitch: 0 };
  const plain = actorParts(base);
  const pouch = actorParts({ ...base, held: 'item.seed.carrot' }, { blocks });
  const c = itemDef('item.seed.carrot').color.map((v) => v / 255);
  const bag = pouch.filter((p) => close(p.color, c, 1e-6));
  assert.equal(bag.length, 1, 'Beutelkörper in Saatfarbe');
  assert.ok(pouch.length > plain.length + 1, 'Körper, Hals und Schnur');
  const m = bag[0].m;
  assert.ok(m[13] > 0.4 && m[13] < 1.1 && m[14] < 0 && Math.hypot(m[0], m[1], m[2]) < 0.25, 'klein, in Handhöhe vor der Figur');
  assert.ok(pouch.every((p) => !p.add && !p.xray));
  const plank = actorParts({ ...base, held: 'block.plank' }, { blocks });
  assert.equal(plank.length, plain.length + 1, 'Block in der Hand wie bisher');
  const unknown = actorParts({ ...base, held: 'item.unbekannt' }, { blocks });
  assert.equal(unknown.length, plain.length + 1, 'unbekannte Kennung: grauer Block wie bisher');
});
