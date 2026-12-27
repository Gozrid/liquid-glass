// 1R · Grafik und Kameras — reine Prüfungen:  node --test plan/glimmertal/tests/unit/1r.test.mjs
// Himmel über den Tag (sky.js), Zielstrahl und ruckfreie Kameras (camera.js), Figuren aus dem Aussehen, Gesten und Marken
// (actors.js), Laternenkachel und Leuchten im Packformat (atlas.js, renderer.js), Modulgrenzen von render/. Ohne DOM und WebGL.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { APPS, mod } from '../lib.mjs';

const { skyAt, NIGHT_LIGHT, SUNRISE, SUNSET } = await import(mod('glimmer/render/sky.js'));
const { createCamera, aimFrom, forward, EYE } = await import(mod('glimmer/render/camera.js'));
const { actorParts, markParts, beaconParts, SLOT_STYLE } = await import(mod('glimmer/render/actors.js'));
const { buildAtlas, styleOf, glowOf, KIND } = await import(mod('glimmer/render/atlas.js'));
const { packMesh, MAX_LIGHTS } = await import(mod('glimmer/render/renderer.js'));
const { buildMesh, padIndex } = await import(mod('glimmer/render/mesh.js'));
const { LOOKS, DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { GESTURES } = await import(mod('glimmer/content/gestures.js'));
const { createBlocks } = await import(mod('glimmer/content/blocks.js'));
const { raycast } = await import(mod('glimmer/world/collision.js'));

const blocks = createBlocks();
const close = (a, b, eps) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= eps);
/** Geometrie einer Teileliste als vergleichbarer Text (Matrix und Farbe, gerundet). */
const sig = (parts) => parts.map((p) => [...p.m, ...p.color].map((v) => v.toFixed(3)).join(',')).join('|');
const centre = (p) => [p.m[12], p.m[13], p.m[14]];

// ---------- Himmel ----------
test('Himmel: Form der Ausgabe und Tageszeiten', () => {
  for (const m of [0, 360, 720, 1200, 1439.5]) {
    const s = skyAt(m);
    assert.equal(s.color.length, 3);
    assert.ok(s.color.every((v) => v >= 0 && v <= 1));
    assert.ok(s.light >= NIGHT_LIGHT && s.light <= 1);
    assert.ok(s.stars >= 0 && s.stars <= 1);
    for (const dir of [s.sun, s.moon]) if (dir) assert.ok(Math.abs(Math.hypot(...dir) - 1) < 1e-9, 'Richtung hat Länge 1');
  }
  const night = skyAt(0), noon = skyAt(720);
  assert.equal(night.light, NIGHT_LIGHT, 'Mitternacht: kleinster Wert');
  assert.equal(night.sun, null);
  assert.ok(night.moon && night.moon[1] > 0.3, 'Mond steht nachts am Himmel');
  assert.equal(night.stars, 1);
  assert.ok(night.tint[2] > night.tint[0], 'Mondlicht kühl');
  assert.equal(noon.light, 1);
  assert.ok(noon.sun && noon.sun[1] > 0.8, 'Sonne mittags hoch');
  assert.equal(noon.moon, null);
  assert.equal(noon.stars, 0);
  assert.deepEqual(noon.tint, [1, 1, 1]);
  const evening = skyAt(1150), morning = skyAt(380);
  assert.ok(evening.tint[0] > evening.tint[2] && morning.tint[0] > morning.tint[2], 'Morgen und Abend warm');
  assert.ok(skyAt(SUNRISE + 60).sun[0] > 0 && skyAt(SUNSET - 60).sun[0] < 0, 'Aufgang im Osten (+X), Untergang im Westen');
  assert.ok(skyAt(360).light > 0.6, '06:00 (Tagesbeginn der Uhr) ist schon hell');
  assert.deepEqual(skyAt(1440), skyAt(0), 'der Tag faltet sich');
  assert.deepEqual(skyAt(-60), skyAt(1380));
});

test('Himmel: weiche Übergänge ohne Sprünge, nie dunkler als NIGHT_LIGHT', () => {
  let prev = skyAt(0);
  let min = 1;
  for (let m = 0.5; m <= 1440; m += 0.5) {
    const s = skyAt(m);
    min = Math.min(min, s.light);
    assert.ok(Math.abs(s.light - prev.light) < 0.012, `Licht bei ${m}`);
    for (const k of ['color', 'zenith', 'tint']) assert.ok(close(s[k], prev[k], 0.015), `${k} bei ${m}`);
    assert.ok(Math.abs(s.stars - prev.stars) < 0.03, `Sterne bei ${m}`);
    prev = s;
  }
  assert.equal(min, NIGHT_LIGHT);
  assert.ok(NIGHT_LIGHT >= 0.3 && NIGHT_LIGHT < 0.6);
});

// ---------- Kameras ----------
/** Ersatzwelt: Steinwand bei z = −6 (x −10…10, y 0…10), sonst Luft. */
const wallWorld = {
  blocks,
  getIndex: (x, y, z) => (z === -6 && x >= -10 && x <= 10 && y >= 0 && y <= 10 ? blocks.index['block.stone'] : 0),
};
const ray = (o, d, m) => raycast(wallWorld, o, d, m);

test('Kameras: derselbe Zielstrahl vom Auge, das Fadenkreuz liegt in beiden Arten auf demselben Zielblock', () => {
  for (const pose of [{ pos: [0.5, 1, 0.5], yaw: 0, pitch: 0.1 }, { pos: [1.2, 2, -1.3], yaw: 0.4, pitch: -0.2 }, { pos: [-2.7, 3, 0.1], yaw: -0.3, pitch: 0.25 }]) {
    const aim = aimFrom(pose, ray, 8);
    assert.deepEqual(aim.origin, [pose.pos[0], pose.pos[1] + EYE, pose.pos[2]], 'Strahl beginnt am Auge');
    assert.ok(aim.hit, 'Wand in Reichweite');
    for (const mode of ['first', 'shoulder']) {
      const cam = createCamera({ mode, converge: true });
      const view = cam.update(pose, ray);
      const seen = raycast(wallWorld, view.eye, forward(view.yaw, view.pitch), 30);
      assert.deepEqual(seen.hit, aim.hit.hit, `${mode}: Fadenkreuz auf ${aim.hit.hit}`);
      if (mode === 'shoulder') assert.ok(Math.hypot(view.eye[0] - aim.origin[0], view.eye[2] - aim.origin[2]) > 1, 'Schulterkamera steht hinter der Figur');
    }
  }
  // ohne converge bleibt die Schulterkamera wie in 0B-R parallel zum Blick
  const legacy = createCamera().update({ pos: [0, 0, 0], yaw: 0.4, pitch: 0.2 });
  assert.equal(legacy.yaw, 0.4);
  assert.equal(legacy.pitch, 0.2);
  assert.equal(aimFrom({ pos: [0, 0, 20], yaw: Math.PI, pitch: 0 }, ray, 5).hit, null, 'nichts in Reichweite');
});

test('Kameras: Wechsel mit dt gleitet ruckfrei, ohne dt sofort wie bisher', () => {
  const pose = { pos: [0, 1, 0], yaw: 0.3, pitch: 0 };
  const cam = createCamera();
  let prev = cam.update(pose, null, 1 / 60);
  const shoulderEye = prev.eye;
  cam.setMode('first');
  let maxStep = 0;
  let frames = 0;
  for (; frames < 60; frames += 1) {
    const v = cam.update(pose, null, 1 / 60);
    maxStep = Math.max(maxStep, Math.hypot(v.eye[0] - prev.eye[0], v.eye[1] - prev.eye[1], v.eye[2] - prev.eye[2]));
    prev = v;
    if (Math.hypot(v.eye[0] - pose.pos[0], v.eye[1] - pose.pos[1] - EYE, v.eye[2] - pose.pos[2]) < 1e-9) break;
  }
  const dist = Math.hypot(shoulderEye[0], shoulderEye[1] - 1 - EYE, shoulderEye[2]);
  assert.ok(frames > 10 && frames < 30, `Wechsel dauert ${frames} Bilder`);
  assert.ok(maxStep < dist / 6, `größter Schritt ${maxStep.toFixed(3)} von ${dist.toFixed(2)}`);
  cam.setMode('shoulder');
  const back = [];
  for (let i = 0; i < 30; i += 1) back.push(cam.update(pose, null, 1 / 60).eye);
  assert.ok(close(back.at(-1), shoulderEye, 1e-6), 'zurück an der Schulter');
  // Bewegt sich die Figur während des Wechsels, wandert die Kamera mit (Versatz zum Kopf gleitet, nicht die Weltposition)
  const c2 = createCamera({ mode: 'first' });
  c2.update(pose, null, 1 / 60);
  c2.setMode('shoulder');
  const moved = c2.update({ ...pose, pos: [5, 1, 0] }, null, 1 / 60);
  assert.ok(Math.abs(moved.eye[0] - 5) < 0.5, 'folgt der Figur');
  // ohne dt: sofort (0B-R-Verhalten)
  const c3 = createCamera();
  c3.update(pose);
  c3.setMode('first');
  assert.deepEqual(c3.update(pose).eye, [0, 1 + EYE, 0]);
});

test('Kameras: Schulterkamera rückt vor Wänden heran, auch mit converge und dt', () => {
  const cam = createCamera({ converge: true });
  const pose = { pos: [0.5, 1, -4.5], yaw: Math.PI, pitch: 0 };        // Rücken zur Wand bei z = −6
  const v = cam.update(pose, ray, 1 / 60);
  assert.ok(v.eye[2] > -5.8, `vor der Wand: ${v.eye[2].toFixed(2)}`);
});

// ---------- Figuren ----------
const look = (over = {}) => ({ ...DEFAULT_LOOKS[1], ...over });
const figure = (over = {}, extra = {}) => actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0, look: look(over), ...extra });

test('Figuren: jede Körperform, Frisur und jedes Oberteil ergibt eine eigene Teileliste', () => {
  for (const field of ['body', 'hair', 'top']) {
    const seen = new Set();
    for (const { id } of LOOKS[field]) seen.add(sig(figure({ [field]: id })));
    assert.equal(seen.size, LOOKS[field].length, `${field}: ${seen.size} verschiedene`);
  }
  for (const field of ['skin', 'hairColor', 'eyes', 'topColor', 'bottomColor']) {
    if (field === 'hairColor') continue;
    const seen = new Set(LOOKS[field].map((_, n) => sig(figure({ [field]: n }))));
    assert.equal(seen.size, LOOKS[field].length, `${field}: jede Farbe sichtbar`);
  }
  const hair = new Set(LOOKS.hairColor.map((_, n) => sig(figure({ hairColor: n }))));
  assert.equal(hair.size, LOOKS.hairColor.length, 'Haarfarbe sichtbar (Glatze ausgenommen)');
  // Höhe bleibt figurengroß, die Breite folgt der Körperform
  const width = (parts) => Math.max(...parts.map((p) => Math.abs(p.m[12]) + Math.hypot(p.m[0], p.m[1], p.m[2]) / 2));
  assert.ok(width(figure({ body: 'schmal' })) < width(figure({ body: 'mittel' })) && width(figure({ body: 'mittel' })) < width(figure({ body: 'kraeftig' })));
});

test('Figuren: Vorgabe je Platz entspricht den Figuren der Phase 0', () => {
  for (const slot of [1, 2]) {
    const plain = actorParts({ id: 'a', slot, pos: [3, 4, 5], yaw: 0.7, pitch: 0.2 });
    const dflt = actorParts({ id: 'a', slot, pos: [3, 4, 5], yaw: 0.7, pitch: 0.2, look: DEFAULT_LOOKS[slot] });
    assert.equal(sig(plain), sig(dflt), 'ohne look gilt DEFAULT_LOOKS[slot]');
    assert.equal(plain.length, 15, 'gleich viele Teile wie in Phase 0');
    const st = SLOT_STYLE[slot];
    const colors = plain.map((p) => p.color);
    for (const key of ['shirt', 'pants', 'hair', 'skin']) assert.ok(colors.some((c) => close(c, st[key], 0.01)), `${key} wie bisher`);
  }
  const unknown = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, look: { body: 'riese', hair: 7, top: null } });
  assert.equal(unknown.length, 15, 'unbekannte Werte fallen auf die Vorgabe');
});

test('Figuren: gehaltener Block in der Hand, leuchtende Blöcke leuchten', () => {
  const plain = figure();
  const plank = figure({}, { held: 'block.plank' });
  const lantern = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, held: 'block.lantern' }, { blocks });
  const plankB = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, held: 'block.plank' }, { blocks });
  assert.equal(plank.length, plain.length + 1);
  const cube = plankB.find((p) => close(p.color, [186 / 255, 140 / 255, 86 / 255], 1e-6));
  assert.ok(cube, 'Plankenfarbe');
  assert.ok(cube.m[13] > 0.6 && cube.m[13] < 1.2 && cube.m[0] > 0.2 && cube.m[0] < 0.3 && cube.m[14] < 0, 'in Handhöhe vor der Figur, klein');
  assert.ok(lantern.some((p) => p.glow === 1 && close(p.color, [1, 206 / 255, 112 / 255], 1e-6)), 'Laterne leuchtet');
});

test('Gesten: jede verändert die Haltung, alle unterscheiden sich', () => {
  const at = (kind, age = 1.2, extra = {}) => actorParts({ id: 'a', slot: 2, pos: [0, 0, 0], yaw: 0, pitch: 0, gesture: { kind, age, ...extra } }, { time: age });
  const none = sig(actorParts({ id: 'a', slot: 2, pos: [0, 0, 0], yaw: 0, pitch: 0 }));
  const seen = new Set([none]);
  for (const g of GESTURES) {
    const s = sig(at(g.id, 1.2, g.target ? { target: [2, 3, -5] } : {}));
    assert.notEqual(s, none, `${g.id} verändert die Haltung`);
    seen.add(s);
  }
  assert.equal(seen.size, GESTURES.length + 1, 'jede Geste eigen');
  // weich eingeblendet: am Anfang fast die Grundhaltung
  assert.equal(sig(at('wave', 0)), none);
  // Bewegung: Winken und Tanzen ändern sich mit der Zeit, Sitzen nicht
  assert.notEqual(sig(at('wave', 1.0)), sig(at('wave', 1.15)));
  assert.notEqual(sig(at('dance', 1.0)), sig(at('dance', 1.2)));
  assert.equal(sig(at('sit', 1.0)), sig(at('sit', 2.0)));
  assert.equal(sig(at('nonsense', 1)), none, 'unbekannte Geste: Grundhaltung');
});

test('Gesten: Herz über dem Kopf, Sitzen senkt, Winken hebt den Arm, Zeigen mit Leuchtpunkt am Ziel', () => {
  const at = (kind, extra = {}) => actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0, gesture: { kind, age: 1.5, ...extra } }, { time: 1.5 });
  const top = (parts) => Math.max(...parts.map((p) => p.m[13]));
  const base = actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0 });
  assert.ok(at('heart').some((p) => p.glow === 1 && p.m[13] > 1.95 && p.color[0] === 1 && p.color[2] > 0.5), 'rosa Herz über dem Kopf');
  assert.ok(top(at('sit')) < top(base) - 0.4, 'Sitzen senkt den Körper');
  assert.ok(top(at('wave')) > top(base), 'Winken hebt die Hand über den Kopf');
  const look = at('look', { target: [4, 2, -6] });
  const beacon = look.filter((p) => p.xray);
  assert.ok(beacon.length >= 2, 'Leuchtpunkt durch Wände');
  assert.ok(beacon.some((p) => close(centre(p), [4, 2, -6], 1e-4)), 'am Ziel');
  // Zeigen: die rechte Hand liegt näher am Ziel als in der Grundhaltung
  const hand = (parts) => parts.filter((p) => !p.xray).reduce((best, p) => {
    const d = Math.hypot(p.m[12] - 4, p.m[13] - 2, p.m[14] + 6);
    return d < best ? d : best;
  }, Infinity);
  assert.ok(hand(look) < hand(base) - 0.4, 'Arm zeigt zum Ziel');
});

test('Gesten: Umarmen öffnet die Arme, mit with einander zugewandt', () => {
  const a = { id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, pitch: 0 };
  const eyes = (parts) => parts.filter((p) => p.color[0] < 0.2 && Math.abs(p.m[13] - 1.62) < 0.1);
  const offer = actorParts({ ...a, gesture: { kind: 'hug', age: 1 } });
  const width = (parts) => Math.max(...parts.map((p) => Math.abs(p.m[12])));
  assert.ok(width(offer) > width(actorParts(a)) + 0.1, 'Arme geöffnet');
  // Partnerin steht rechts (+X): die Figur dreht sich zu ihr, die Augen wandern nach +X
  const hug = actorParts({ ...a, gesture: { kind: 'hug', age: 1, with: 'b' } }, { partner: [2, 0, 0] });
  assert.ok(eyes(hug).every((p) => p.m[12] > 0.15), 'zugewandt');
  assert.ok(width(hug) < width(offer), 'Arme schließen sich um die andere');
});

// ---------- Marken ----------
test('Marken: Bauvorschlag durchscheinend in Blockfarbe, eigen und fremd unterscheidbar; Leuchtpunkt durch Wände', () => {
  const mine = markParts({ pos: [2, 3, 4], kind: 'ghost', blockId: 'block.plank', mine: true }, { blocks });
  const theirs = markParts({ pos: [2, 3, 4], kind: 'ghost', blockId: 'block.plank', mine: false }, { blocks });
  for (const parts of [mine, theirs]) {
    const body = parts.filter((p) => (p.alpha ?? 1) < 1 && !p.xray);
    assert.equal(body.length, 1);
    assert.ok(close(body[0].color, [186 / 255, 140 / 255, 86 / 255], 1e-6), 'Farbe der Planke');
    assert.ok(close(centre(body[0]), [2.5, 3.5, 4.5], 1e-6));
  }
  // Seit k13 (B25) schimmert der Vorschlag der anderen durch Wände, der eigene nicht
  assert.ok(mine.every((p) => !p.xray));
  const through = theirs.filter((p) => p.xray);
  assert.equal(through.length, 1);
  assert.ok(through[0].alpha < 0.3 && close(centre(through[0]), [2.5, 3.5, 4.5], 1e-6));
  assert.notEqual(sig(mine), sig(theirs));
  assert.ok(mine.some((p) => close(p.color, [1, 1, 1], 0)) && !theirs.some((p) => close(p.color, [1, 1, 1], 0)), 'eigene weiß gerahmt, fremde nicht');
  const b1 = markParts({ pos: [1, 2, 3], kind: 'beacon', slot: 1 });
  const b2 = markParts({ pos: [1, 2, 3], kind: 'beacon', slot: 2 });
  assert.ok(b1.length > 0 && b1.every((p) => p.xray && p.glow === 1));
  assert.notDeepEqual(b1[0].color, b2[0].color, 'Farbe je Platz');
  const near = beaconParts([0, 0, 0], [1, 0, 0], { eye: [0, 0, 2] }), far = beaconParts([0, 0, 0], [1, 0, 0], { eye: [0, 0, 60] });
  assert.ok(far[0].m[0] ** 2 + far[0].m[1] ** 2 > near[0].m[0] ** 2 + near[0].m[1] ** 2, 'wächst mit dem Abstand');
  // bisherige Marken bleiben
  assert.equal(markParts({ pos: [0, 0, 0], kind: 'hit' }).length, 12);
  assert.equal(markParts({ pos: [0, 0, 0], kind: 'hit' }, { blocks, time: 3, eye: [1, 1, 1] }).length, 12);
});

// ---------- Laterne und Leuchten ----------
test('Laterne: eigene, helle Kachel; Leuchten steht im Packformat', () => {
  const L = blocks.index['block.lantern'];
  assert.equal(styleOf(blocks.list[L]), 'lantern');
  assert.equal(styleOf({ id: 'block.glimmer', light: 9 }), 'lantern', 'leuchtende Blöcke ohne Namen');
  assert.equal(styleOf({ id: 'block.misc' }), 'plain');
  const atlas = buildAtlas(blocks);
  const layer = atlas.layerOf[L * 3 + KIND.side];
  assert.ok(layer > 0 && atlas.layerOf[L * 3 + KIND.top] === layer);
  const px = atlas.pixels.subarray(layer * 16 * 16 * 4, (layer + 1) * 16 * 16 * 4);
  let bright = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i] > 230 && px[i + 1] > 180) bright += 1;
  assert.ok(bright > 60, `${bright} helle Pixel`);
  const glow = glowOf(blocks);
  assert.equal(glow[L], 14);
  assert.equal(glow[blocks.index['block.stone']], 0);
  // ein Laternenblock neben Stein: Laternenflächen tragen 14, Steinflächen 0
  const b = new Uint16Array(18 ** 3);
  b[padIndex(4, 4, 4)] = L;
  b[padIndex(5, 4, 4)] = blocks.index['block.stone'];
  const r = buildMesh({ chunkPos: [0, 0, 0], jobId: 1, blocks: b, light: new Uint8Array(18 ** 3) }, blocks);
  const packed = packMesh(r.opaque, atlas.layerOf, blocks.list.length, glow);
  const byMat = new Map();
  for (let v = 0; v < r.opaque.quads * 4; v += 1) byMat.set(r.opaque.material[v], packed[v * 8 + 5]);
  assert.equal(byMat.get(L), 14);
  assert.equal(byMat.get(blocks.index['block.stone']), 0);
  assert.equal(packMesh(r.opaque, atlas.layerOf, blocks.list.length)[5], 0, 'ohne glow wie bisher');
  assert.equal(MAX_LIGHTS, 4);
});

// ---------- Modulgrenzen ----------
test('render/: nur relative Importe, nur reine Inhalte, Worker nur mit mesh.js, Kopfkommentare', () => {
  const dir = path.join(APPS, 'glimmer/render');
  // 1K-R: ../content/items.js (reine Tabelle) für die Farbe gehaltener Gegenstände (technik.md 10.6)
  const allowed = new Set(['../content/looks.js', '../content/gestures.js', '../content/blocks.js', '../content/items.js']);
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.js'))) {
    const src = fs.readFileSync(path.join(dir, name), 'utf8');
    assert.match(src.split('\n')[0], new RegExp(`^// ${name.replace('.', '\\.')} — Glimmertal`), `${name}: Kopfkommentar`);
    const specs = [...src.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
    for (const spec of specs) assert.ok(spec.startsWith('./') || allowed.has(spec), `${name}: ${spec}`);
    assert.ok(!/plan\//.test(specs.join(' ')), `${name}: nichts aus plan/`);
    if (name === 'mesh-worker.js') assert.deepEqual(specs, ['./mesh.js']);
  }
  for (const name of ['sky.js', 'figure.js']) assert.ok(fs.existsSync(path.join(dir, name)), `${name} vorhanden`);
});
