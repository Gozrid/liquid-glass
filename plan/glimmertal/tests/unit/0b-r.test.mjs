// 0B-R · Darstellung — reine Prüfungen:  node --test plan/glimmertal/tests/unit/0b-r.test.mjs
// Sichtbare Flächen (Einzelblock, Nachbarn, Teilstückgrenze am Testort, durchsichtig neben undurchsichtig), Form und Typen der
// Ausgabe, Zusammenfassen, Ecklicht, GPU-Packformat, Texturstapel, Kamera und Figurenteile. Ohne DOM und ohne WebGL.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { testBlocks, edgePlace } from '../fixtures/index.mjs';

const { buildMesh, materialsFrom, padIndex, PAD } = await import(mod('glimmer/render/mesh.js'));
const { buildAtlas, KIND, styleOf } = await import(mod('glimmer/render/atlas.js'));
const { createCamera, forward, EYE } = await import(mod('glimmer/render/camera.js'));
const { actorParts, markParts, SLOT_STYLE } = await import(mod('glimmer/render/actors.js'));

const N = PAD ** 3;
const blocks = testBlocks();
const I = blocks.index;

/** 18³-Felder eines Teilstücks aus einer getBlock-Funktion (Weltkoordinaten), wie world.meshInput es liefern soll. */
function meshInput(getBlock, chunkPos, jobId = 1) {
  const b = new Uint16Array(N);
  const light = new Uint8Array(N);
  const [cx, cy, cz] = chunkPos.map((v) => v * 16);
  for (let y = -1; y <= 16; y += 1) {
    for (let z = -1; z <= 16; z += 1) {
      for (let x = -1; x <= 16; x += 1) {
        b[padIndex(x, y, z)] = blocks.index[getBlock(cx + x, cy + y, cz + z)] ?? 0;
      }
    }
  }
  // Phase-0-Licht: Himmel 15 oberhalb der obersten undurchsichtigen Zelle je Spalte (innerhalb des Felds), sonst 0
  for (let z = -1; z <= 16; z += 1) {
    for (let x = -1; x <= 16; x += 1) {
      let open = true;
      for (let y = 16; y >= -1; y -= 1) {
        const i = padIndex(x, y, z);
        if (b[i] && !blocks.list[b[i]].lightThrough) open = false;
        light[i] = open ? 0xf0 : 0;
      }
    }
  }
  return { chunkPos, jobId, blocks: b, light };
}
const world = (cells) => (x, y, z) => cells[`${x},${y},${z}`] || 'block.air';

test('Einzelblock hat sechs Außenflächen', () => {
  const r = buildMesh(meshInput(world({ '5,5,5': 'block.stone' }), [0, 0, 0]), blocks);
  assert.equal(r.faces.total, 6);
  assert.equal(r.faces.opaque, 6);
  assert.equal(r.opaque.quads, 6);
  assert.equal(r.transparent.quads, 0);
});

test('zwei undurchsichtige Nachbarn haben zusammen zehn Flächen', () => {
  const r = buildMesh(meshInput(world({ '5,5,5': 'block.stone', '6,5,5': 'block.plank' }), [0, 0, 0]), blocks);
  assert.equal(r.faces.total, 10);
  const same = buildMesh(meshInput(world({ '5,5,5': 'block.stone', '5,6,5': 'block.stone' }), [0, 0, 0]), blocks);
  assert.equal(same.faces.total, 10, 'auch übereinander');
});

test('Testort über die Teilstückgrenze: Teilstück 0 fünf, Teilstück 1 neun, zusammen 14', () => {
  const edge = edgePlace();
  const cells = {};
  for (const [x, y, z, pi] of edge.place.cells) {
    cells[`${edge.origin[0] + x},${edge.origin[1] + y},${edge.origin[2] + z}`] = edge.place.palette[pi];
  }
  const get = world(cells);
  for (const e of edge.expect.void.blocks) assert.equal(get(...e.pos), e.blockId, `Testwelt bei ${e.pos}`);
  const want = edge.expect.void.faces;
  const c0 = buildMesh(meshInput(get, edge.expect.void.chunks.floor15, 7), blocks);
  const c1 = buildMesh(meshInput(get, edge.expect.void.chunks.floor16, 8), blocks);
  assert.equal(c0.faces.total, want.chunk0);
  assert.equal(c1.faces.total, want.chunk1);
  assert.equal(c0.faces.total + c1.faces.total, want.total);
  // ohne Zusammenfassen ist jedes Viereck genau eine Blockfläche
  const raw0 = buildMesh(meshInput(get, [0, 0, 0]), blocks, { merge: false });
  const raw1 = buildMesh(meshInput(get, [1, 0, 0]), blocks, { merge: false });
  assert.equal(raw0.opaque.quads + raw1.opaque.quads, want.total);
  // keine Fläche an der Grenzebene x = 16 (lokal 16 in Teilstück 0, lokal 0 in Teilstück 1)
  const onPlane = (sub, xLocal) => {
    let n = 0;
    for (let q = 0; q < sub.quads; q += 1) {
      const xs = [0, 1, 2, 3].map((k) => sub.positions[(q * 4 + k) * 3]);
      if (xs.every((x) => x === xLocal) && sub.normals[q * 12] !== 0) n += 1;
    }
    return n;
  };
  assert.equal(onPlane(raw0.opaque, 16), 0, 'Teilstück 0 zeichnet keine Fläche zur Nachbarplanke');
  assert.equal(onPlane(raw1.opaque, 0), 0, 'Teilstück 1 zeichnet keine Fläche zur Nachbarplanke');
  assert.deepEqual(c0.chunkPos, [0, 0, 0]);
  assert.equal(c0.jobId, 7);
  assert.equal(c1.jobId, 8);
});

test('Form und Typen der Ausgabefelder', () => {
  // Teilstück [2,-1,3] beginnt bei Welt [32,-16,48]: Ecke, gegenüberliegende Ecke und ein Block im Inneren
  const r = buildMesh(meshInput(world({ '32,-16,48': 'block.grass', '47,-1,63': 'block.plank', '35,-15,50': 'block.stone' }), [2, -1, 3], 42), blocks, { merge: false });
  assert.deepEqual(Object.keys(r).sort(), ['chunkPos', 'faces', 'jobId', 'opaque', 'transparent']);
  assert.deepEqual(r.chunkPos, [2, -1, 3]);
  assert.equal(r.jobId, 42);
  for (const sub of [r.opaque, r.transparent]) {
    assert.ok(sub.positions instanceof Float32Array);
    assert.ok(sub.normals instanceof Int8Array);
    assert.ok(sub.material instanceof Uint16Array);
    assert.ok(sub.light instanceof Uint8Array);
    assert.ok(sub.indices instanceof Uint32Array);
    const v = sub.quads * 4;
    assert.equal(sub.positions.length, v * 3);
    assert.equal(sub.normals.length, v * 3);
    assert.equal(sub.material.length, v);
    assert.equal(sub.light.length, v);
    assert.equal(sub.indices.length, sub.quads * 6);
    for (const p of sub.positions) assert.ok(p >= 0 && p <= 16, 'Position relativ zum Teilstück');
    for (let i = 0; i < v; i += 1) {
      const n = [...sub.normals.subarray(i * 3, i * 3 + 3)];
      assert.equal(n.filter((c) => c !== 0).length, 1, 'genau eine Achse');
      assert.ok(n.every((c) => c >= -1 && c <= 1));
      assert.ok(sub.material[i] > 0, 'Luft wird nie gezeichnet');
    }
    for (const ix of sub.indices) assert.ok(ix < v);
  }
  assert.equal(r.faces.total, 18);
  // Wicklung: jedes Dreieck zeigt mit der Flächennormale nach außen (gegen den Uhrzeigersinn von außen)
  const s = r.opaque;
  for (let t = 0; t < s.indices.length; t += 3) {
    const P = [0, 1, 2].map((k) => [...s.positions.subarray(s.indices[t + k] * 3, s.indices[t + k] * 3 + 3)]);
    const e1 = P[1].map((c, i) => c - P[0][i]), e2 = P[2].map((c, i) => c - P[0][i]);
    const cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const n = [...s.normals.subarray(s.indices[t] * 3, s.indices[t] * 3 + 3)];
    assert.ok(cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2] > 0, `Dreieck ${t / 3} zeigt nach außen`);
  }
});

test('nur Luft ergibt keine Flächen; unbekannte Indizes gelten als undurchsichtig', () => {
  const input = meshInput(() => 'block.air', [0, 0, 0]);
  assert.equal(buildMesh(input, blocks).faces.total, 0);
  input.blocks[padIndex(4, 4, 4)] = 999;
  input.blocks[padIndex(5, 4, 4)] = 2;
  const r = buildMesh(input, blocks);
  assert.equal(r.faces.opaque, 10);
});

test('durchsichtiger Block neben undurchsichtigem', () => {
  const withGlass = {
    list: [...blocks.list, { id: 'block.glass', name: 'Glas', solid: true, transparent: true, lightThrough: true, breakable: true, color: [200, 230, 240] }],
  };
  withGlass.index = Object.fromEntries(withGlass.list.map((d, i) => [d.id, i]));
  const G = withGlass.index['block.glass'];
  const b = new Uint16Array(N);
  b[padIndex(4, 4, 4)] = G;
  b[padIndex(5, 4, 4)] = I['block.stone'];
  const r = buildMesh({ chunkPos: [0, 0, 0], jobId: 1, blocks: b, light: new Uint8Array(N).fill(0xf0) }, withGlass);
  assert.equal(r.faces.opaque, 6, 'Stein zeigt auch die Fläche zum Glas');
  assert.equal(r.faces.transparent, 5, 'Glas verbirgt die Fläche zum Stein');
  assert.ok(r.transparent.material.every((m) => m === G));
  // zwei Glasblöcke nebeneinander: die gemeinsame Fläche entfällt
  b[padIndex(5, 4, 4)] = G;
  const two = buildMesh({ chunkPos: [0, 0, 0], jobId: 2, blocks: b, light: null }, materialsFrom(withGlass));
  assert.equal(two.faces.transparent, 10);
  assert.equal(two.faces.opaque, 0);
});

test('Zusammenfassen: eine volle Plankenlage ergibt sechs Vierecke, gezählt werden 576 Blockflächen', () => {
  const cells = {};
  for (let x = 0; x < 16; x += 1) for (let z = 0; z < 16; z += 1) cells[`${x},3,${z}`] = 'block.plank';
  // volles Himmelslicht (light: null): alle Ecken gleich hell, also lässt sich jede Seite zu einem Viereck zusammenfassen
  const r = buildMesh({ ...meshInput(world(cells), [0, 0, 0]), light: null }, blocks);
  assert.equal(r.faces.total, 256 + 256 + 64);
  assert.equal(r.opaque.quads, 6);
  // mit Phase-0-Licht: die Unterseite ist innen gleichmäßig dunkel, am Rand fällt Licht darunter – sie bleibt dort einzeln
  const lit = buildMesh(meshInput(world(cells), [0, 0, 0]), blocks);
  assert.equal(lit.faces.total, 576);
  assert.ok(lit.opaque.quads < 576 / 4, `${lit.opaque.quads} Vierecke`);
  const raw = buildMesh(meshInput(world(cells), [0, 0, 0]), blocks, { merge: false });
  assert.equal(raw.opaque.quads, 576);
});

test('Ecklicht: Himmel oben, Schatten darunter, Verdeckung in Ecken', () => {
  const r = buildMesh(meshInput(world({ '5,5,5': 'block.stone' }), [0, 0, 0]), blocks, { merge: false });
  const s = r.opaque;
  const lightOf = (axis, sign) => {
    const out = [];
    for (let v = 0; v < s.quads * 4; v += 1) if (s.normals[v * 3 + axis] === sign) out.push(s.light[v]);
    return out;
  };
  assert.ok(lightOf(1, 1).every((l) => l >> 4 === 15), 'Oberseite unter freiem Himmel');
  assert.ok(lightOf(1, -1).every((l) => l >> 4 < 15), 'Unterseite liegt im Schatten der Spalte (weich vom Rand her aufgehellt)');
  // Block in einer Ecke aus zwei Wänden: die Ecke an beiden Wänden ist dunkler als die freie Ecke
  const corner = buildMesh(meshInput(world({ '5,5,5': 'block.stone', '4,6,5': 'block.stone', '5,6,4': 'block.stone' }), [0, 0, 0]), blocks, { merge: false });
  const top = [];
  for (let v = 0; v < corner.opaque.quads * 4; v += 1) {
    const p = [...corner.opaque.positions.subarray(v * 3, v * 3 + 3)];
    if (corner.opaque.normals[v * 3 + 1] === 1 && p[1] === 6 && p[0] >= 5 && p[0] <= 6 && p[2] >= 5 && p[2] <= 6) top.push({ p, sky: corner.opaque.light[v] >> 4 });
  }
  const at = (x, z) => top.find((t) => t.p[0] === x && t.p[2] === z).sky;
  assert.ok(at(5, 5) < at(6, 6), `verdeckte Ecke ${at(5, 5)} < freie Ecke ${at(6, 6)}`);
});

test('GPU-Packformat: 8 Bytes je Ecke mit Texturebene je Flächenart', async () => {
  const { packMesh } = await import(mod('glimmer/render/renderer.js'));
  const atlas = buildAtlas(blocks);
  const r = buildMesh(meshInput(world({ '1,1,1': 'block.grass' }), [0, 0, 0]), blocks);
  const packed = packMesh(r.opaque, atlas.layerOf, blocks.list.length);
  assert.equal(packed.length, r.opaque.quads * 4 * 8);
  const layers = new Map();
  for (let v = 0; v < r.opaque.quads * 4; v += 1) layers.set(packed[v * 8 + 3], packed[v * 8 + 6] | (packed[v * 8 + 7] << 8));
  const G = I['block.grass'];
  assert.equal(layers.get(2), atlas.layerOf[G * 3 + KIND.top], 'oben');
  assert.equal(layers.get(3), atlas.layerOf[G * 3 + KIND.bottom], 'unten');
  assert.equal(layers.get(0), atlas.layerOf[G * 3 + KIND.side], 'Seite');
});

test('Texturstapel: Gras hat drei Kacheln, die anderen eine, gleiche Eingabe gleiche Pixel', () => {
  const a = buildAtlas(blocks);
  const b = buildAtlas(testBlocks());
  assert.equal(a.size, 16);
  assert.equal(a.pixels.length, 16 * 16 * 4 * a.layers);
  assert.equal(a.layers, 1 + 3 + 1 + 1, 'Ersatzkachel, Gras ×3, Stein, Planke');
  assert.deepEqual(a.pixels, b.pixels);
  const G = I['block.grass'];
  const set = new Set([a.layerOf[G * 3], a.layerOf[G * 3 + 1], a.layerOf[G * 3 + 2]]);
  assert.equal(set.size, 3);
  for (const id of ['block.stone', 'block.plank']) {
    const n = I[id];
    assert.equal(new Set([a.layerOf[n * 3], a.layerOf[n * 3 + 1], a.layerOf[n * 3 + 2]]).size, 1, id);
  }
  assert.equal(styleOf({ id: 'block.plank' }), 'wood');
  // Grundfarbe der Planke erkennbar: Mittelwert nahe color
  const n = I['block.plank'];
  const L = a.layerOf[n * 3];
  let sum = [0, 0, 0];
  for (let i = 0; i < 256; i += 1) for (let c = 0; c < 3; c += 1) sum[c] += a.pixels[(L * 256 + i) * 4 + c];
  sum = sum.map((s) => s / 256);
  blocks.list[n].color.forEach((c, i) => assert.ok(Math.abs(sum[i] - c) < 30, `Kanal ${i}: ${sum[i].toFixed(0)} ~ ${c}`));
});

test('Kamera: Ich-Sicht am Auge, Schulter dahinter, rückt vor Wänden heran', () => {
  const pose = { pos: [16.5, 1, 0.5], yaw: 0, pitch: 0 };
  const cam = createCamera();
  assert.equal(cam.mode, 'shoulder');
  const s = cam.update(pose);
  assert.ok(s.eye[2] > pose.pos[2] + 2.5, 'hinter der Figur (Blick nach −Z)');
  assert.ok(s.eye[0] > pose.pos[0], 'rechts versetzt');
  assert.equal(s.yaw, 0);
  assert.ok(s.fovY > 0.5 && s.fovY < 2);
  cam.setMode('first');
  assert.equal(cam.mode, 'first');
  const f = cam.update(pose);
  assert.deepEqual(f.eye, [16.5, 1 + EYE, 0.5]);
  assert.equal(cam.setMode('kino'), 'first', 'unbekannte Art wird ignoriert');
  // Blickrichtung nach 8.1
  const d = forward(Math.PI / 2, 0);
  assert.ok(Math.abs(d[0] + 1) < 1e-9 && Math.abs(d[2]) < 1e-9, 'yaw = π/2 schaut nach −X (links gedreht)');
  // Wand 1 Block hinter der Schulter
  const near = createCamera();
  const wall = (origin, dir, max) => (dir[2] > 0.5 ? { distance: Math.min(max, 1) } : null);
  const w = near.update(pose, wall);
  assert.ok(w.eye[2] - pose.pos[2] < 1.2, `vor der Wand: ${w.eye[2].toFixed(2)}`);
  // ohne Wand gleitet sie weich zurück
  const again = near.update(pose, () => null);
  assert.ok(again.eye[2] > w.eye[2] && again.eye[2] < s.eye[2]);
});

test('Figuren: zwei Plätze mit eigener Farbe, aus Quadern, ausgerichtet nach yaw', () => {
  assert.notDeepEqual(SLOT_STYLE[1].shirt, SLOT_STYLE[2].shirt);
  const a = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0 });
  const b = actorParts({ id: 'b', slot: 2, pos: [0, 0, 0], yaw: 0, pitch: 0 });
  assert.ok(a.length >= 8);
  assert.notDeepEqual(a.map((p) => p.color), b.map((p) => p.color));
  // Ausdehnung: alle Ecken aller Quader zwischen Fuß (0) und etwa 1,85, Breite innerhalb der Körperbreite
  const corners = (parts) => parts.flatMap((p) => [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => {
    const m = p.m;
    return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  }))));
  const ys = corners(a).map((c) => c[1]);
  assert.ok(Math.min(...ys) >= -0.01 && Math.max(...ys) <= 1.86, `Höhe ${Math.min(...ys).toFixed(2)}…${Math.max(...ys).toFixed(2)}`);
  // Augen sitzen vorn (−Z bei yaw = 0) und wandern mit yaw = π/2 nach −X
  const eyes = (parts) => parts.filter((p) => p.color[0] < 0.2).map((p) => [p.m[12], p.m[14]]);
  assert.ok(eyes(a).every(([, z]) => z < -0.15));
  const turned = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: Math.PI / 2, pitch: 0 });
  assert.ok(eyes(turned).every(([x]) => x < -0.15));
  // Zielrahmen: zwölf Leisten um die Zelle
  const m = markParts({ pos: [16, 1, 0], kind: 'adjacent' });
  assert.equal(m.length, 12);
  const mc = corners(m);
  assert.ok(mc.every(([x, y, z]) => x > 15.9 && x < 17.1 && y > 0.9 && y < 2.1 && z > -0.1 && z < 1.1));
});
