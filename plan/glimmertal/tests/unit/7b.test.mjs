// 7b.test.mjs — Glimmertal 7B · Baustoffe und Möbel, reine Prüfungen:  node --test plan/glimmertal/tests/unit/7b.test.mjs
// Vertrag: technik.md 16.7 mit 8.2 (Blocktabelle), 9.3 (Licht), 11.5 (Herstellen), 11.9 (Darstellung).
// Prüft: Tabelle bis 6FIN unverändert (Fingerabdruck), jede neue Art mit Kachel, Stil, Namen, Gruppe und Rezept aus erreichbaren
// Stoffen, Färberegel, Ausschnitte und Durchsicht, Lampen über world/light.js mit ihrer Reichweite, Unterscheidbarkeit der
// Farben bei Tag und im Laternenlicht, Gruppen der Leiste, Uhr, Musterwelten unverändert, Atlasgröße und Aufbauzeit.
// Die neuen Blöcke stehen hier nur über ihre Kennung, nie über einen festen Index (7W und 7F hängen gleichzeitig an).

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { mod } from '../lib.mjs';
import { FIXTURES } from '../fixtures/index.mjs';

const B = await import(mod('glimmer/content/blocks.js'));
const R = await import(mod('glimmer/content/recipes.js'));
const { ITEMS, knownItem } = await import(mod('glimmer/content/items.js'));
const A = await import(mod('glimmer/render/atlas.js'));
const { materialsFrom, CUT_STYLES } = await import(mod('glimmer/render/mesh.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { chunksIn } = await import(mod('glimmer/world/coords.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const C = await import(mod('glimmer/save/codec.js'));
const { timeOf, calendarOf, tickAt } = await import(mod('glimmer/sim/clock.js'));

const blocks = B.createBlocks();
const N = blocks.index;
const def = (id) => blocks.list[N[id]];

/** Ende der Tabelle am Basis-Commit affdb63 (nach 6FIN): 44 Einträge, letzter block.crown_glow. */
const BASE_LAST = 'block.crown_glow';
const BASE_COUNT = 44;
const BASE_PRINT = '10a682c63e7010483acf143f0218ff98f763f2456f21edf8ab3f4c5fed046783';
const BASE_LAYERS = 78;

const FAMILY = ['wool', 'plaster', 'shingle'];
const DYE = ['yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'mint', 'green', 'brown'];
const NEW = {
  color: FAMILY.flatMap((f) => [`block.${f}`, ...DYE.map((d) => `block.${f}_${d}`)]),
  build: ['plank_dark', 'plank_light', 'parquet', 'beam', 'timber', 'slate', 'copper_roof', 'stone_brick', 'paving', 'flagstone',
    'sandstone', 'tiles', 'casement', 'glass_lead', 'stained', 'lattice', 'cobble_moss'].map((n) => `block.${n}`),
  nature: ['clay', 'moss', 'pebbles', 'mulch'].map((n) => `block.${n}`),
  furniture: ['chair', 'stool', 'settle', 'armchair', 'shelf', 'cupboard', 'dresser', 'clock', 'painting', 'tapestry', 'mirror',
    'flowerpot', 'planter', 'tiled_stove'].map((n) => `block.${n}`),
  light: ['candle', 'lampion', 'torch', 'floor_lamp', 'star', 'fireplace', 'chandelier', 'lamp_post'].map((n) => `block.${n}`),
};
const ALL = Object.values(NEW).flat();
const LIGHTS = { 'block.candle': 8, 'block.lampion': 10, 'block.torch': 11, 'block.floor_lamp': 12, 'block.star': 12,
  'block.fireplace': 13, 'block.chandelier': 14, 'block.lamp_post': 15, 'block.tiled_stove': 6 };
const CUT = ['block.lattice', 'block.chair', 'block.stool', 'block.settle', 'block.armchair', 'block.flowerpot', 'block.planter',
  'block.candle', 'block.lampion', 'block.torch', 'block.floor_lamp', 'block.star', 'block.chandelier', 'block.lamp_post'];
const GLASS = ['block.casement', 'block.glass_lead', 'block.stained'];

// ---------------------------------------------------------------------------
// Tabelle
// ---------------------------------------------------------------------------
test('Tabelle: bestehende Kennungen und Reihenfolge unverändert (Fingerabdruck bis block.crown_glow)', () => {
  assert.equal(N[BASE_LAST], BASE_COUNT - 1);
  const print = createHash('sha256').update(JSON.stringify(blocks.list.slice(0, BASE_COUNT))).digest('hex');
  assert.equal(print, BASE_PRINT, 'Definitionen der Blöcke 0 bis 43 wie am Basis-Commit');
  for (const id of ALL) assert.ok(N[id] >= BASE_COUNT, `${id} hängt hinten an`);
  assert.equal(new Set(blocks.list.map((b) => b.name)).size, blocks.list.length, 'jeder Name eigen');
  assert.ok(blocks.list.length >= 115, `${blocks.list.length} Blockarten`);
  t7.count = blocks.list.length;
});
const t7 = {};

test('Tabelle: 73 neue Arten mit Name, Farbe, Stil gleich Kennung und Gruppe; Form nach Art', () => {
  assert.equal(ALL.length, 73);
  for (const [group, ids] of Object.entries(NEW)) {
    for (const id of ids) {
      const d = def(id);
      assert.ok(d, `${id} fehlt`);
      assert.ok(d.name && d.name !== d.id && d.name.length <= 24, id);
      assert.ok(Array.isArray(d.color) && d.color.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), id);
      assert.equal(d.style, id.slice(6), id);
      assert.equal(A.styleOf(d), id.slice(6), id);
      assert.ok(A.STYLES.has(d.style), `${id}: Stil bekannt`);
      assert.equal(B.groupOf(id), group, id);
      assert.equal(d.solid && d.breakable, true, `${id}: fest und abbaubar`);
      const cut = CUT.includes(id), glass = GLASS.includes(id);
      assert.equal(d.transparent, cut || glass, `${id}: transparent`);
      assert.equal(d.lightThrough, cut || glass, `${id}: lightThrough`);
      assert.equal(d.light, LIGHTS[id] ?? 0, `${id}: light`);
      assert.ok(id.length <= 20, `${id}: Kennung kurz genug für Blaupausen`);
    }
  }
});

// ---------------------------------------------------------------------------
// Kacheln
// ---------------------------------------------------------------------------
const atlas = A.buildAtlas(blocks);
const coverOf = (layer) => { let n = 0; for (let i = 0; i < 256; i++) if (atlas.pixels[(layer * 256 + i) * 4 + 3] > 127) n++; return n / 256; };
const meanOf = (layer) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < 256; i++) { const o = (layer * 256 + i) * 4; if (atlas.pixels[o + 3] < 128) continue; n++; for (let k = 0; k < 3; k++) s[k] += atlas.pixels[o + k]; } return s.map((v) => v / Math.max(1, n)); };

test('Kacheln: jede neue Art hat eigene Kacheln hinter den bisherigen, alte Kacheln bleiben gleich', async () => {
  const old = A.buildAtlas(B.createBlocks(B.BLOCKS.slice(0, BASE_COUNT)));
  assert.equal(old.layers, BASE_LAYERS);
  assert.ok(Buffer.from(old.pixels).equals(Buffer.from(atlas.pixels.subarray(0, old.pixels.length))), 'Pixel der bisherigen Ebenen');
  assert.ok(old.layerOf.every((v, i) => v === atlas.layerOf[i]), 'Ebenen der bisherigen Blöcke');
  // Blöcke anderer Pakete (7W) können zwischen dem Basisstand und 7B stehen: 7B-Kacheln liegen hinter allen davor
  const before = A.buildAtlas(B.createBlocks(B.BLOCKS.slice(0, Math.min(...ALL.map((id) => N[id]))))).layers;
  const seen = new Set();
  for (const id of ALL) {
    for (const kind of [A.KIND.top, A.KIND.side, A.KIND.bottom]) {
      const layer = atlas.layerOf[N[id] * 3 + kind];
      assert.ok(layer >= before && layer < atlas.layers, `${id}: Ebene ${layer}`);
      seen.add(layer);
    }
    assert.ok(coverOf(atlas.layerOf[N[id] * 3 + A.KIND.side]) > 0.12, `${id}: seitlich sichtbar`);
  }
  const until = A.buildAtlas(B.createBlocks(B.BLOCKS.slice(0, Math.max(...ALL.map((id) => N[id])) + 1))).layers;   // dahinter hängen spätere Pakete an
  assert.equal(seen.size, until - before, 'keine leeren Ebenen');
  assert.ok(atlas.layers <= 200, `${atlas.layers} Ebenen: Platz für 7W und 7F unter 256 (WebGL-2-Mindestwert für MAX_ARRAY_TEXTURE_LAYERS)`);
  // gleiche Eingabe → gleiche Pixel
  assert.ok(Buffer.from(A.buildAtlas(B.createBlocks()).pixels).equals(Buffer.from(atlas.pixels)));
});

test('Kacheln: Ausschnitte haben Lücken, Fenster scheinen durch, Wände sind dicht', () => {
  const mats = materialsFrom(blocks);
  for (const id of CUT) {
    assert.ok(CUT_STYLES.has(def(id).style), `${id} in CUT_STYLES`);
    assert.equal(mats.cut[N[id]], 1, `${id}: Ausschnitt`);
    assert.equal(mats.clear[N[id]], 1, `${id}: Nachbarflächen sichtbar`);
    const side = coverOf(atlas.layerOf[N[id] * 3 + A.KIND.side]);
    assert.ok(side < 0.95, `${id}: seitlich mit Lücken (${(side * 100).toFixed(0)} %)`);
  }
  for (const id of GLASS) {
    assert.equal(mats.cut[N[id]], 0, id);
    assert.equal(mats.clear[N[id]], 1, id);
    const layer = atlas.layerOf[N[id] * 3];
    let thin = 0;
    for (let i = 0; i < 256; i++) if (atlas.pixels[(layer * 256 + i) * 4 + 3] < 200) thin++;
    assert.ok(thin > 64, `${id}: durchscheinende Scheiben`);
  }
  for (const id of ALL.filter((x) => !CUT.includes(x) && !GLASS.includes(x))) {
    assert.equal(mats.clear[N[id]], 0, id);
    for (const kind of [0, 1, 2]) assert.equal(coverOf(atlas.layerOf[N[id] * 3 + kind]), 1, `${id}: dicht`);
  }
});

// ---------------------------------------------------------------------------
// Farben
// ---------------------------------------------------------------------------
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
function lab(c) {
  const [r, g, b] = c.map(lin);
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, Y = 0.2126 * r + 0.7152 * g + 0.0722 * b, Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const deltaE = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
/** Laternenlicht wie im Renderer (WARM = 1, 0,84, 0,6) bei mittlerer Stärke. */
const LANTERN = [1, 0.84, 0.6].map((v) => v * 0.55);

test('Farben: Färberegel aus DYES und COLOR_FAMILIES, Quelle aus Blumen, Ernte oder Erz, Atlas kennt dieselben Farben', () => {
  assert.deepEqual(B.DYES.map((d) => d.id), DYE);
  assert.deepEqual([...A.DYE_SUFFIXES], DYE);
  assert.deepEqual(B.COLOR_FAMILIES.map((f) => f.id), FAMILY);
  for (const dye of B.DYES) {
    assert.ok(knownItem(blocks, dye.source), `${dye.id}: ${dye.source} ist ein Gegenstand oder Block`);
    assert.ok(/^item\.crop\.|^block\.(ore_|dirt)/.test(dye.source), `${dye.id}: Blume, Ernte oder Erz (${dye.source})`);
  }
  for (const f of B.COLOR_FAMILIES) {
    for (const dye of B.DYES) {
      const id = B.dyedBlock(f.base, dye.id);
      assert.equal(id, `${f.base}_${dye.id}`);
      const made = R.RECIPES.filter((r) => Object.hasOwn(r.out, id));
      assert.equal(made.length, 1, `${id}: genau ein Rezept`);
      assert.deepEqual([made[0].station, made[0].in, made[0].out], [f.station, { [f.base]: 4, [dye.source]: 1 }, { [id]: 4 }], id);
      assert.equal(made[0].id, `recipe.${f.id}.${dye.id}`);
      assert.equal(made[0].name, def(id).name, `${id}: Rezept heißt wie der Block`);
    }
  }
  assert.equal(B.dyedBlock('block.stone', 'red'), null);
  assert.equal(B.dyedBlock('block.wool', 'gold'), null);
});

test('Farben: je Familie bei Tag und im Laternenlicht paarweise unterscheidbar', (t) => {
  const out = {};
  for (const f of B.COLOR_FAMILIES) {
    const ids = [f.base, ...DYE.map((d) => `${f.base}_${d}`)];
    for (const [when, light, min] of [['Tag', [1, 1, 1], 14], ['Nacht', LANTERN, 11]]) {
      const L = ids.map((id) => lab(meanOf(atlas.layerOf[N[id] * 3]).map((v, k) => v * light[k])));
      let worst = Infinity, pair = '';
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const d = deltaE(L[i], L[j]);
        if (d < worst) { worst = d; pair = `${ids[i]} / ${ids[j]}`; }
      }
      out[`${f.id} ${when}`] = `${worst.toFixed(1)} (${pair})`;
      assert.ok(worst >= min, `${f.id} ${when}: kleinster Farbabstand ΔE ${worst.toFixed(1)} bei ${pair}`);
    }
  }
  for (const [k, v] of Object.entries(out)) t.diagnostic(`MESS ΔE ${k}: ${v}`);
});

// ---------------------------------------------------------------------------
// Erreichbar
// ---------------------------------------------------------------------------
/** Was jede Welt hergibt: Ernte und Tierprodukte aus Saat und Tieren (Katalog), dazu Stein, Erde, Sand, Stamm und Kupfererz. */
const FARM_RAW = ITEMS.filter((i) => i.kind === 'crop' || i.kind === 'product').map((i) => i.id);
const NATURE = ['block.stone', 'block.dirt', 'block.sand', 'block.log', 'block.ore_copper'];

test('Erreichbar: jede neue Art aus einem Rezept, dessen Kette bei Ernte, Tierprodukten oder Gestein beginnt', () => {
  const have = new Set([...FARM_RAW, ...NATURE]);
  const done = new Set();
  for (let changed = true; changed;) {
    changed = false;
    for (const r of R.RECIPES) {
      if (done.has(r.id)) continue;
      if (r.station !== null && !have.has(R.stationBlock(r.station))) continue;
      if (!Object.keys(r.in).every((id) => have.has(id))) continue;
      done.add(r.id);
      for (const id of Object.keys(r.out)) have.add(id);
      changed = true;
    }
  }
  for (const id of ALL) assert.ok(have.has(id), `${id} ist nicht erreichbar`);
  for (const r of R.RECIPES.filter((x) => Object.keys(x.out).some((id) => ALL.includes(id)))) {
    assert.ok(done.has(r.id), `${r.id} nicht herstellbar`);
    assert.ok(!r.days, `${r.id}: ohne Wartezeit`);
    for (const id of Object.keys(r.in)) assert.ok(knownItem(blocks, id), `${r.id}: Zutat ${id} unbekannt`);
  }
  // Saat der 16 Hofpflanzen steht im Katalog der Versandkiste, die der Pflanzen aus 7F verkaufen die Dorfläden.
  const sold = new Set(Object.values(R.SHOPS).flatMap((s) => s.buy.map((o) => o.itemId)));
  for (const id of FARM_RAW.filter((i) => i.startsWith('item.crop.'))) {
    const seed = id.replace('item.crop.', 'item.seed.');
    assert.ok(R.CATALOG.includes(seed) || sold.has(seed), `${id}: Saat im Katalog oder im Laden`);
  }
});

test('Erreichbar: Rezepte stehen als 7B-Block hinter der Truhe, Kennungen eindeutig', () => {
  const at = R.RECIPES.findIndex((r) => r.id === 'recipe.chest');
  const mine = R.RECIPES.slice(at + 1, at + 1 + 73);
  assert.ok(mine.every((r) => Object.keys(r.out).every((id) => ALL.includes(id))), 'zusammenhängend direkt hinter der Truhe');
  assert.equal(R.RECIPES.filter((r) => Object.keys(r.out).some((id) => ALL.includes(id))).length, 73, 'ein Rezept je neuer Art');
  assert.equal(new Set(R.RECIPES.map((r) => r.id)).size, R.RECIPES.length);
  for (const r of mine) assert.ok(Object.isFrozen(r) && Object.isFrozen(r.in) && Object.isFrozen(r.out), r.id);
  assert.equal(R.recipeOf('recipe.clock').station, 'workbench');
  assert.ok(R.recipesAt('loom').some((r) => r.id === 'recipe.wool.red'));
  assert.equal(R.RECIPES.filter((r) => Object.hasOwn(r.out, 'block.table')).length, 1, 'Tisch unverändert (7G)');
});

// ---------------------------------------------------------------------------
// Licht über world/light.js
// ---------------------------------------------------------------------------
const META = { seed: 1, generator: 0, bounds: { min: [0, 0, 0], max: [48, 32, 48] } };

test('Lampen: jede leuchtet über world/light.js mit ihrer Reichweite, durch Fenster ja, durch Putz nicht', () => {
  for (const [id, L] of Object.entries(LIGHTS)) {
    const src = [10, 10, 10];
    const world = createWorld({ meta: META, places: [], blocks, edits: [{ pos: src, blockId: id }] });
    assert.equal(world.lightAt(...src).local, L, `${id}: eigene Zelle`);
    for (let k = 1; k <= 16; k++) {
      const got = world.lightAt(src[0] + k, src[1], src[2]).local;
      assert.equal(got, Math.max(0, L - k), `${id}: Abstand ${k}`);
    }
    assert.equal(world.lightAt(src[0], src[1] + L, src[2]).local, 0, `${id}: nach ${L} Schritten dunkel`);
  }
  // Wand hinter der Kerze: Glas lässt durch, Putz hält auf
  const wall = (blockId) => createWorld({ meta: META, places: [], blocks, edits: [
    { pos: [10, 10, 10], blockId: 'block.lamp_post' },
    ...[-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dz) => ({ pos: [12, 10 + dy, 10 + dz], blockId }))),
  ].sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]) });
  assert.equal(wall('block.casement').lightAt(13, 10, 10).local, 12, 'durchs Fenster');
  assert.ok(wall('block.plaster').lightAt(13, 10, 10).local < 12, 'Putz verdeckt (Licht nur auf Umwegen)');
  assert.equal(wall('block.plaster').lightAt(12, 10, 10).local, 0, 'Putz selbst ohne Licht');
});

test('Lampen: Leuchten in glowOf, Ausschnitt-Lampen lassen Himmelslicht durch', () => {
  const glow = A.glowOf(blocks);
  for (const [id, L] of Object.entries(LIGHTS)) assert.equal(glow[N[id]], L, id);
  const world = createWorld({ meta: META, places: [], blocks, edits: [{ pos: [5, 5, 5], blockId: 'block.chandelier' }, { pos: [8, 5, 5], blockId: 'block.fireplace' }] });
  assert.equal(world.lightAt(5, 4, 5).sky, 15, 'unter dem Kronleuchter Himmelslicht');
  assert.equal(world.lightAt(8, 4, 5).sky, 14, 'unter dem Kamin nur seitliches Himmelslicht');
});

// ---------------------------------------------------------------------------
// Gruppen der Leiste
// ---------------------------------------------------------------------------
test('Gruppen: fünf Gruppen, jeder Block hat eine, bisherige Blöcke sinnvoll zugeordnet, Fremdes fällt zurück', () => {
  assert.deepEqual(B.BLOCK_GROUPS.map((g) => [g.id, g.name]), [['nature', 'Natur'], ['build', 'Baustoff'], ['color', 'Farbe'], ['furniture', 'Möbel'], ['light', 'Licht']]);
  const ids = blocks.list.slice(1).map((b) => b.id);
  const groups = B.groupIds(ids);
  assert.deepEqual(groups.map((g) => g.id), ['nature', 'build', 'color', 'furniture', 'light']);
  assert.equal(groups.reduce((n, g) => n + g.ids.length, 0), ids.length, 'jede Kennung genau einmal');
  for (const g of groups) assert.ok(g.ids.every((id, i, a) => i === 0 || N[a[i - 1]] < N[id]), `${g.id}: Tabellenfolge`);
  const expect = { 'block.grass': 'nature', 'block.stone': 'nature', 'block.water': 'nature', 'block.ore_glimmer': 'nature', 'block.plank': 'build',
    'block.brick': 'build', 'block.glass': 'build', 'block.fence': 'build', 'block.lantern': 'light', 'block.bed': 'furniture', 'block.table': 'furniture',
    'block.chest': 'furniture', 'block.oven': 'furniture', 'block.crown_glow': 'nature' };
  for (const [id, g] of Object.entries(expect)) assert.equal(B.groupOf(id), g, id);
  assert.equal(B.groupOf({ id: 'block.firefly_jar', light: 9 }), 'light', 'fremder Block mit Leuchten');
  assert.equal(B.groupOf({ id: 'block.birch_log' }), 'nature', 'fremder Block ohne Gruppe');
  assert.equal(B.groupOf({ id: 'block.ruin_wall', group: 'build' }), 'build', 'fremder Block mit Gruppe');
  assert.equal(B.groupOf({ id: 'block.x', group: 'quatsch' }), 'nature');
  const extra = { list: [...blocks.list, { id: 'block.glowcap', light: 7 }], index: { ...N, 'block.glowcap': blocks.list.length } };
  assert.deepEqual(B.groupIds(['block.glowcap', 'block.candle'], extra), [{ id: 'light', name: 'Licht', ids: ['block.glowcap', 'block.candle'] }]);
  assert.deepEqual(B.groupIds([]), []);
});

// ---------------------------------------------------------------------------
// Uhr
// ---------------------------------------------------------------------------
test('Uhr: Block mit Anzeige von Tageszeit, Tag und Jahreszeit aus timeOf und calendarOf', () => {
  assert.equal(B.CLOCK_BLOCK, 'block.clock');
  assert.ok(B.isClock('block.clock') && !B.isClock('block.table') && !B.isClock(null));
  const read = (day, hour, min) => { const t = timeOf(tickAt(day, hour, min)); return B.clockReading({ ...t, ...calendarOf(t.day) }); };
  assert.deepEqual(read(3, 14, 20), { time: '14:20', part: 'Nachmittag', day: 3, season: 'spring', dayOfSeason: 3, year: 1, text: '14:20 Uhr, Nachmittag · Tag 3 · 3. Frühling, Jahr 1' });
  assert.equal(read(1, 6, 0).text, '06:00 Uhr, Morgen · Tag 1 · 1. Frühling, Jahr 1');
  assert.equal(read(20, 12, 5).part, 'Mittag');
  assert.equal(read(60, 23, 30).text, '23:30 Uhr, Nacht · Tag 60 · 4. Frühling, Jahr 2');
  assert.equal(read(43, 1, 15).text, '01:15 Uhr, Nacht · Tag 43 · 1. Winter, Jahr 1');
  assert.equal(read(30, 19, 0).part, 'Abend');
  assert.equal(B.clockReading({ label: '10:30' }).text, '10:30 Uhr, Vormittag', 'ohne Kalender nur die Zeit');
  assert.equal(B.clockReading().text, '--:-- Uhr');
});

// ---------------------------------------------------------------------------
// Musterwelten
// ---------------------------------------------------------------------------
test('Musterwelten: laden mit der neuen Tabelle, bleiben bytegleich und zeigen Zelle für Zelle dieselben Blöcke und dasselbe Licht', (t) => {
  const table = blockTable();
  const old = B.createBlocks(B.BLOCKS.slice(0, BASE_COUNT));
  const files = fs.readdirSync(path.join(FIXTURES, 'saves')).filter((f) => f.endsWith('.glimmertal.world'));
  assert.ok(files.length >= 5);
  for (const file of files) {
    const text = fs.readFileSync(path.join(FIXTURES, 'saves', file), 'utf8');
    const s = C.decodeWorld(text, { blocks: table, validatePlace });
    assert.equal(C.encodeWorld(s), text, `${file}: bytegleich`);
    const meta = { seed: s.seed, generator: s.generator, bounds: s.bounds };
    // Welten mit Blöcken nach der alten Tabelle (Musterwelt der Vollversion, 7Q: Stuhl, Werkbank) laden nur mit der neuen, ebenso
    // alle mit Generator 2 (Musterwelten 1.1): Er setzt selbst Blöcke der neuen Tabelle.
    if (s.generator >= 2 || s.blockEdits.some(({ blockId }) => old.index[blockId] === undefined)) {
      const b = createWorld({ meta, places: s.places, blocks: table, edits: s.blockEdits });
      const last = new Map(s.blockEdits.map(({ pos, blockId }) => [pos.join(), { pos, blockId }]));
      for (const { pos, blockId } of last.values()) assert.equal(b.getBlock(...pos), blockId, `${file} ${pos}: Block`);
      t.diagnostic(`${file}: neue Blöcke, nur mit der neuen Tabelle geladen`);
      continue;
    }
    const a = createWorld({ meta, places: s.places, blocks: old, edits: s.blockEdits });
    const b = createWorld({ meta, places: s.places, blocks: table, edits: s.blockEdits });
    let n = 0;
    for (const c of chunksIn(s.bounds)) {
      const ma = a.meshInput(c, 0), mb = b.meshInput(c, 0);
      assert.ok(Buffer.from(ma.blocks.buffer).equals(Buffer.from(mb.blocks.buffer)), `${file} ${c}: Blöcke`);
      assert.ok(Buffer.from(ma.light).equals(Buffer.from(mb.light)), `${file} ${c}: Licht`);
      n++;
    }
    t.diagnostic(`${file}: ${n} Teilstücke gleich`);
  }
});

// ---------------------------------------------------------------------------
// Messwert
// ---------------------------------------------------------------------------
test('Messwert: Atlasgröße und Aufbauzeit vorher und nachher', (t) => {
  const old = B.createBlocks(B.BLOCKS.slice(0, BASE_COUNT));
  const time = (bl) => { const runs = []; for (let i = 0; i < 7; i++) { const t0 = performance.now(); A.buildAtlas(bl); runs.push(performance.now() - t0); } return runs.sort((x, y) => x - y)[3]; };
  const a0 = A.buildAtlas(old), a1 = atlas;
  const ms0 = time(old), ms1 = time(blocks);
  t.diagnostic(`MESS Atlas vorher: ${old.list.length} Blöcke, ${a0.layers} Ebenen, ${a0.pixels.length} B, Aufbau ${ms0.toFixed(1)} ms (Median aus 7, Node)`);
  t.diagnostic(`MESS Atlas nachher: ${blocks.list.length} Blöcke, ${a1.layers} Ebenen, ${a1.pixels.length} B, Aufbau ${ms1.toFixed(1)} ms (Median aus 7, Node)`);
  assert.ok(ms1 < 400, 'Aufbau bleibt kurz');
});
