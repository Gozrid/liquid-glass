// 6s.test.mjs — Freies Formen (technik.md 15.3): Blaupausen kopieren, drehen, spiegeln und setzen. Prüftor aus
// auftraege/phase-6/6s.md. Zwei getrennte Simulationen (Gastgeberin und Gast) über dieselben Deltas, Speichern über das
// Weltdateiformat, Messwerte der größten erlaubten Blaupause als Diagnosezeilen (MESS …).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createBlocks, BLOCKS } = await import(mod('glimmer/content/blocks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { newWorld, hashState, applyDeltas } = await import(mod('glimmer/state.js'));
const { baseRules, formRules, giftRules, createSimulation, REASONS } = await import(mod('glimmer/sim/actions.js'));
const {
  blueprintRules, blueprintCells, blueprintNeed, blueprintMissing, blueprintSkips,
  BLUEPRINT_LIMIT, BLUEPRINT_EDGE, BLUEPRINT_NAME, BLUEPRINT_CELLS, BLUEPRINT_BOUND,
} = await import(mod('glimmer/sim/building.js'));
const { forwardOf } = await import(mod('glimmer/sim/movement.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { chunkOf } = await import(mod('glimmer/world/coords.js'));
const physics = await import(mod('glimmer/world/collision.js'));

const blocks = createBlocks();
const rules = { ...baseRules, ...formRules, ...giftRules, ...blueprintRules };
const FREIFORM = { freiform: { from: 'finale' } };
const AIR = 'block.air';
const MESSAGE_MAX = 256 * 1024;      // a=max-message-size in net/invite.js

// ---------------------------------------------------------------------------
// Prüfwelt
// ---------------------------------------------------------------------------
const spawnPlace = validatePlace({
  id: 'formprobe', format: 1, size: [2, 2, 1], palette: [AIR, 'block.grass'], cells: [[0, 0, 0, 1], [1, 0, 0, 1]],
  anchors: [{ id: 'spawn.1', kind: 'spawn', pos: [0, 1, 0] }, { id: 'spawn.2', kind: 'spawn', pos: [1, 1, 0] }],
}, blocks);

const byCell = (a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0];

function checkpoint({ bounds = { min: [0, 0, 0], max: [48, 32, 48] }, placeAt = [40, 0, 40], edits = [], pos = [], items = [{}, {}], ability = FREIFORM, records = {} } = {}) {
  const cp = newWorld({
    seed: 6, generator: 0, bounds, places: [{ origin: placeAt, place: spawnPlace }], name: 'Formprobe', test: true,
    records: { ...(ability ? { ability } : {}), ...structuredClone(records) },
  });
  slots(cp).forEach((id, i) => {
    if (pos[i]) cp.actors[id].pos = [...pos[i]];
    cp.records.inventory[id] = { items: { ...items[i] } };
  });
  cp.blockEdits = edits.map((e) => ({ pos: [...e.pos], blockId: e.blockId })).sort(byCell);
  return cp;
}
const slots = (state) => Object.values(state.actors).sort((a, b) => a.slot - b.slot).map((a) => a.id);

function local(state) {
  const world = createWorld({ meta: state, places: state.places, edits: state.blockEdits, blocks });
  return { world, sim: createSimulation({ world, state: structuredClone(state), rules, physics }) };
}

/** Gastgeberin und Gast über dieselben Deltas. act(slot, …) sendet für die Figur im Platz slot (0 oder 1). */
function pair(state) {
  const host = local(state);
  const guest = local(state);
  const ids = slots(state);
  function act(slot, kind, payload, actionId) {
    const actorId = ids[slot];
    const id = actionId ?? (host.sim.readState().lastActions?.[actorId]?.actionId ?? 0) + 1;
    const out = host.sim.submitAction({ actorId, actionId: id, kind, payload });
    if (out.delta) assert.equal(guest.sim.applyDelta(structuredClone(out.delta)).applied, true);
    assert.deepEqual(guest.sim.readState(), host.sim.readState());
    return out;
  }
  return { host, guest, ids, act, state: () => host.sim.readState(), block: (...p) => host.world.getBlock(...p) };
}

const reason = (out) => out.result.reason;
const only = (out, ...collections) => assert.deepEqual(out.delta.records.map((r) => r.collection), collections);

// ---------------------------------------------------------------------------
// Haus mit Dach über der Teilstückgrenze x = 15/16
// ---------------------------------------------------------------------------
const HOUSE = { lo: [13, 16, 4], hi: [18, 21, 8] };
function house() {
  const out = [];
  const put = (x, y, z, blockId) => out.push({ pos: [x, y, z], blockId });
  for (let y = 16; y <= 18; y++) {
    for (let z = 4; z <= 8; z++) {
      for (let x = 13; x <= 18; x++) {
        const wall = x === 13 || x === 18 || z === 4 || z === 8;
        if (!wall) continue;
        if (x === 15 && z === 4 && y <= 17) continue;                       // Tür
        put(x, y, z, x === 18 && z === 6 && y === 17 ? 'block.glass' : y === 16 ? 'block.cobble' : 'block.plank');
      }
    }
  }
  put(14, 16, 5, 'block.bed');                                            // ortsgebunden: bleibt aus
  put(17, 16, 7, 'block.chest');
  put(16, 18, 6, 'block.lantern');
  for (let x = 13; x <= 18; x++) {
    put(x, 19, 4, 'block.roof'); put(x, 19, 8, 'block.roof');
    put(x, 20, 5, 'block.roof'); put(x, 20, 7, 'block.roof');
    put(x, 21, 6, 'block.roof');
  }
  for (const x of [13, 18]) { for (const z of [5, 6, 7]) put(x, 19, z, 'block.plank'); put(x, 20, 6, 'block.plank'); }
  put(17, 20, 4, 'block.brick');                                          // Schornstein: macht das Haus unsymmetrisch
  return out;
}
const HOUSE_EDITS = house();
const COPYABLE = HOUSE_EDITS.filter((e) => e.blockId !== 'block.bed' && e.blockId !== 'block.chest');
const HOUSE_NEED = blueprintNeed({ cells: COPYABLE.map((e) => [0, 0, 0, e.blockId]) });

/** Unabhängige Erwartung: spiegeln (Vorzeichen), drehen wie yaw ([x, z] → [z, −x]), kleinste Ecke auf origin. */
function transformed(cells, { turn, mirror }, origin) {
  let pts = cells.map(([x, y, z, id]) => [mirror === 'x' ? -x : x, y, mirror === 'z' ? -z : z, id]);
  for (let i = 0; i < turn; i++) pts = pts.map(([x, y, z, id]) => [z, y, -x, id]);
  const min = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])));
  return pts.map(([x, y, z, id]) => [origin[0] + x - min[0], origin[1] + y - min[1], origin[2] + z - min[2], id]);
}

function housePair({ items, pos, edits = [], records } = {}) {
  return pair(checkpoint({
    edits: [...HOUSE_EDITS, ...edits],
    // b steht vor dem Haus, a am Bauplatz über der Grenze x = 31/32 und z = 31/32
    pos: pos ?? [[27.5, 16, 27.5], [12.5, 16, 2.5]],
    items: items ?? [{ ...HOUSE_NEED }, {}],
    records,
  }));
}
const HOUSE_BP = {
  id: 'bp1', name: 'Haus', size: [6, 6, 5], by: 'x', tick: 0,
  cells: COPYABLE.map((e) => [e.pos[0] - HOUSE.lo[0], e.pos[1] - HOUSE.lo[1], e.pos[2] - HOUSE.lo[2], e.blockId]),
};
const COPY = { from: [18, 22, 8], to: [12, 16, 3], name: 'Unser Haus' };   // ein Rand aus Luft, Ecken vertauscht
const TARGET = [29, 16, 28];

test('Vor der Freischaltung lehnen alle drei Aktionen ab, nichts ändert sich', () => {
  const run = pair(checkpoint({ ability: null, edits: HOUSE_EDITS, pos: [[27.5, 16, 27.5], [12.5, 16, 2.5]], items: [{ ...HOUSE_NEED }, {}],
    records: { blueprint: { bp1: { id: 'bp1', name: 'Alt', size: [1, 1, 1], cells: [[0, 0, 0, 'block.plank']], by: 'x', tick: 0 } } } }));
  const before = run.state();
  for (const [kind, payload] of [['blueprint.copy', COPY], ['blueprint.place', { id: 'bp1', origin: TARGET, turn: 0, mirror: null }], ['blueprint.remove', { id: 'bp1' }]]) {
    for (const slot of [0, 1]) {
      const out = run.act(slot, kind, payload);
      assert.equal(reason(out), 'locked', kind);
      assert.deepEqual(out.delta.blocks, []);
      only(out, 'lastActions');
    }
  }
  assert.deepEqual(run.state().records, before.records);
  assert.deepEqual(run.state().blockEdits, before.blockEdits);
});

test('Haus mit Dach kopieren, eine Vierteldrehung gedreht und gespiegelt über Teilstückgrenzen setzen', async () => {
  const ghost = { '29,20,32': { pos: [29, 20, 32], blockId: 'block.stone', by: 'x' } };   // Zielzelle des Schornsteins
  const run = housePair({ records: { ghost } });
  const [a, b] = run.ids;
  const edits = run.state().blockEdits;

  const copy = run.act(1, 'blueprint.copy', COPY);
  assert.equal(reason(copy), null);
  assert.deepEqual(copy.delta.blocks, [], 'Die Welt ändert sich beim Kopieren nicht');
  assert.deepEqual(run.state().blockEdits, edits);
  const id = `bp${copy.delta.rev}`;
  const bp = run.state().records.blueprint[id];
  assert.deepEqual(Object.keys(bp), ['by', 'cells', 'id', 'name', 'size', 'tick']);
  assert.equal(bp.name, 'Unser Haus');
  assert.equal(bp.by, b);
  assert.deepEqual(bp.size, [6, 6, 5], 'zugeschnitten auf das Haus ohne Luftrand');
  assert.equal(bp.cells.length, COPYABLE.length);
  assert.ok(!bp.cells.some((c) => c[3] === 'block.bed' || c[3] === 'block.chest'), 'Bett und Truhe bleiben aus');
  const source = COPYABLE.map((e) => [e.pos[0] - HOUSE.lo[0], e.pos[1] - HOUSE.lo[1], e.pos[2] - HOUSE.lo[2], e.blockId]);
  const key = (c) => c.join(',');
  assert.deepEqual(bp.cells.map(key).sort(), source.map(key).sort());
  assert.deepEqual(blueprintNeed(bp), HOUSE_NEED);

  const before = run.state();
  const transform = { turn: 1, mirror: 'x' };
  const place = run.act(0, 'blueprint.place', { id, origin: TARGET, ...transform });
  assert.equal(reason(place), null);
  assert.equal(place.delta.rev, before.rev + 1, 'genau eine Revision');
  assert.equal(place.delta.prevRev, before.rev);
  const expect = transformed(source, transform, TARGET);
  assert.equal(place.delta.blocks.length, expect.length);
  for (const [x, y, z, blockId] of expect) {
    assert.equal(run.block(x, y, z), blockId, `Zelle ${x},${y},${z}`);
    assert.equal(run.guest.world.getBlock(x, y, z), blockId);
  }
  const span = new Set(expect.map(([x, y, z]) => chunkOf(x, y, z).join(',')));
  assert.ok(span.size >= 4, `Platzierung über Teilstückgrenzen in x und z (${[...span].join(' ')})`);
  assert.deepEqual(place.delta.blocks.map((e) => e.pos.join(',')).sort(), expect.map(([x, y, z]) => `${x},${y},${z}`).sort());
  // Nur das Haus selbst: rings um die Zielfläche bleibt Luft
  const lo = [0, 1, 2].map((i) => Math.min(...expect.map((c) => c[i]))), hi = [0, 1, 2].map((i) => Math.max(...expect.map((c) => c[i])));
  assert.deepEqual(lo, TARGET);
  assert.deepEqual([hi[0] - lo[0] + 1, hi[1] - lo[1] + 1, hi[2] - lo[2] + 1], [5, 6, 6], 'gedreht: Breite und Tiefe getauscht');
  assert.equal(run.block(TARGET[0] - 1, 16, TARGET[2]), AIR);
  // Schornstein: Quelle Ost (x = 17 von 13…18), Nordwand (z = 4). Gespiegelt in x → West, gedreht wie yaw → Süd und West
  const chimney = expect.find((c) => c[3] === 'block.brick');
  assert.deepEqual(chimney.slice(0, 3), [TARGET[0], 20, TARGET[2] + 4]);

  // Material, Vorschlag und Ergebnis teilen die Revision
  assert.deepEqual(run.state().records.inventory[a].items, {});
  assert.equal(run.state().records.ghost, undefined, 'Vorschlag auf einer Zielzelle verschwindet');
  assert.deepEqual(place.delta.records.map((r) => r.collection), ['inventory', 'ghost', 'lastActions']);
  assert.equal(await hashState(run.guest.sim.readState()), await hashState(run.host.sim.readState()));

  // Dieselbe Aktions-ID verbraucht kein zweites Mal Material
  const again = run.act(0, 'blueprint.place', { id, origin: TARGET, ...transform }, place.result.actionId);
  assert.equal(again.delta, null);
  assert.equal(again.result.accepted, true);
  assert.equal(run.state().rev, place.delta.rev);
  // Journal: Nachspielen der Deltas auf dem Ausgangsstand ergibt denselben Stand
  assert.deepEqual(applyDeltas(before, [place.delta]), run.state());
});

test('Fehlt ein Block, liegt eine Zelle außerhalb, ist belegt oder steht eine Figur darin, ändert sich nichts', () => {
  const short = { ...HOUSE_NEED, 'block.roof': HOUSE_NEED['block.roof'] - 1 };
  const placed = transformed(HOUSE_BP.cells, { turn: 0, mirror: null }, TARGET);
  const last = placed.sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]).at(-1);   // wird zuletzt geprüft
  const cases = [
    ['no_material', { items: [short, {}] }, TARGET],
    ['out_of_bounds', { pos: [[44.5, 16, 27.5], [12.5, 16, 2.5]] }, [44, 16, 28]],
    ['out_of_reach', {}, [40, 16, 40]],
    ['occupied', { edits: [{ pos: last.slice(0, 3), blockId: 'block.stone' }] }, TARGET],
    ['blocked_by_actor', { pos: [[27.5, 16, 27.5], [last[0] + 0.5, last[1] - 1, last[2] + 0.5]] }, TARGET],
  ];
  for (const [expected, options, origin] of cases) {
    const run = housePair({ ...options, records: { blueprint: { bp1: HOUSE_BP } } });
    const id = 'bp1';
    const before = run.state();
    const out = run.act(0, 'blueprint.place', { id, origin, turn: 0, mirror: null });
    assert.equal(reason(out), expected);
    assert.deepEqual(out.delta.blocks, []);
    only(out, 'lastActions');
    assert.deepEqual(run.state().records, before.records, expected);
    assert.deepEqual(run.state().blockEdits, before.blockEdits, expected);
  }
});

test('Grenzen, Namen, Auswahl und Pflege der Blaupausen', () => {
  const run = housePair();
  const copy = (payload, slot = 1) => run.act(slot, 'blueprint.copy', { ...COPY, ...payload });
  assert.equal(reason(copy({ name: '' })), 'invalid');
  assert.equal(reason(copy({ name: '   ' })), 'invalid');
  assert.equal(reason(copy({ name: 'x'.repeat(BLUEPRINT_NAME + 1) })), 'invalid');
  assert.equal(reason(copy({ name: 'Zeile\nZwei' })), 'invalid');
  assert.equal(reason(copy({ name: 7 })), 'invalid');
  assert.equal(reason(run.act(1, 'blueprint.copy', { from: COPY.from, to: COPY.to })), 'invalid');
  assert.equal(reason(run.act(1, 'blueprint.copy', { ...COPY, extra: 1 })), 'invalid');
  assert.equal(reason(copy({ from: [18, 22, 48] })), 'out_of_bounds');
  assert.equal(reason(copy({ from: [12 + BLUEPRINT_EDGE, 22, 8] })), 'invalid', 'Kante 17');
  assert.equal(reason(copy({ from: [12 + BLUEPRINT_EDGE - 1, 22, 8] })), null, 'Kante 16');
  assert.equal(reason(copy({ from: [40, 16, 40], to: [44, 18, 44] })), 'out_of_reach');
  assert.equal(reason(copy({ from: [12, 22, 3], to: [8, 25, 1] })), 'nothing_there', 'nur Luft');
  assert.equal(reason(copy({ from: [14, 16, 5], to: [14, 16, 5] })), 'nothing_there', 'nur ein Bett');
  const named = copy({ name: `  ${'ä'.repeat(BLUEPRINT_NAME)}  ` });
  assert.equal(reason(named), null);
  assert.equal(run.state().records.blueprint[`bp${named.delta.rev}`].name, 'ä'.repeat(BLUEPRINT_NAME));
  assert.equal(run.state().records.blueprint[`bp${named.delta.rev}`].size.length, 3);

  while (Object.keys(run.state().records.blueprint).length < BLUEPRINT_LIMIT) assert.equal(reason(copy({})), null);
  assert.equal(reason(copy({})), 'full');
  const ids = Object.keys(run.state().records.blueprint);
  assert.equal(new Set(ids).size, BLUEPRINT_LIMIT);

  const place = (payload) => run.act(0, 'blueprint.place', { id: ids[0], origin: TARGET, ...payload });
  assert.equal(reason(place({ id: 'bp0' })), 'nothing_there');
  assert.equal(reason(place({ turn: 4 })), 'invalid');
  assert.equal(reason(place({ turn: 1.5 })), 'invalid');
  assert.equal(reason(place({ mirror: 'y' })), 'invalid');
  assert.equal(reason(place({ origin: [1, 2] })), 'invalid');
  assert.equal(reason(place({ extra: true })), 'invalid');

  assert.equal(reason(run.act(1, 'blueprint.remove', { id: ids[0] })), null, 'jede Figur darf löschen');
  assert.equal(reason(run.act(0, 'blueprint.remove', { id: ids[0] })), 'nothing_there');
  assert.equal(reason(run.act(0, 'blueprint.remove', {})), 'invalid');
  assert.equal(reason(copy({})), null, 'nach dem Löschen ist wieder Platz');
  assert.equal(Object.keys(run.state().records.blueprint).length, BLUEPRINT_LIMIT);

  // turn und mirror sind wahlfrei (0 und null)
  const short = run.act(0, 'blueprint.place', { id: ids[1], origin: TARGET });
  assert.equal(reason(short), null);
  assert.deepEqual(new Set(['invalid', 'locked', 'full', 'out_of_bounds', 'out_of_reach', 'nothing_there', 'too_many', 'occupied', 'blocked_by_actor', 'no_material'].filter((r) => !REASONS.includes(r))), new Set(), 'nur bestehende Gründe');
});

test('Eine zu volle Auswahl und eine unlesbare Blaupause werden abgelehnt', () => {
  const edits = [];
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) edits.push({ pos: [x, y, z], blockId: 'block.stone' });
  const run = pair(checkpoint({
    edits, pos: [[20.5, 0, 20.5], [16.5, 0, 16.5]],
    records: { blueprint: {
      bad: { id: 'bad', name: 'Kaputt', size: [1, 1, 1], cells: [[1, 0, 0, 'block.plank']], by: 'x', tick: 0 },
      bed: { id: 'bed', name: 'Bett', size: [1, 1, 1], cells: [[0, 0, 0, 'block.bed']], by: 'x', tick: 0 },
      odd: { id: 'odd', name: 'Fremd', size: [1, 1, 1], cells: [[0, 0, 0, 'block.unbekannt']], by: 'x', tick: 0 },
    } },
  }));
  assert.equal(reason(run.act(1, 'blueprint.copy', { from: [0, 0, 0], to: [15, 15, 15], name: 'Voll' })), 'too_many');
  assert.equal(reason(run.act(1, 'blueprint.copy', { from: [0, 0, 0], to: [15, 7, 15], name: 'Halb' })), null, `genau ${BLUEPRINT_CELLS}`);
  for (const id of ['bad', 'bed', 'odd']) assert.equal(reason(run.act(0, 'blueprint.place', { id, origin: [20, 2, 20] })), 'invalid', id);
});

test('Gastgerät und Rollenwechsel: Blaupausen bleiben nach Speichern und Laden erhalten', async () => {
  const run = housePair({ items: [{ ...HOUSE_NEED }, { ...HOUSE_NEED }] });
  const [a] = run.ids;
  const id = `bp${run.act(1, 'blueprint.copy', COPY).delta.rev}`;
  run.act(1, 'blueprint.copy', { ...COPY, name: 'Zweites' });
  // Das Gastgerät sichert seinen Stand, die Rollen tauschen: Gast wird Gastgeberin.
  const file = encodeWorld(run.guest.sim.readState());
  const loaded = decodeWorld(file, { blocks, validatePlace });
  assert.deepEqual(loaded.records.blueprint, run.state().records.blueprint);
  assert.equal(await hashState(loaded), await hashState(run.state()));
  const swapped = pair(loaded);
  assert.deepEqual(swapped.ids, run.ids);
  // Die Figur der früheren Gastgeberin (Platz 1) setzt nun über das Gastgerät, gespiegelt in z und halb gedreht
  const transform = { turn: 2, mirror: 'z' };
  const origin = TARGET;
  const out = swapped.act(0, 'blueprint.place', { id, origin, ...transform });
  assert.equal(reason(out), null);
  const source = COPYABLE.map((e) => [...e.pos, e.blockId]);
  for (const [x, y, z, blockId] of transformed(source, transform, origin)) assert.equal(swapped.guest.world.getBlock(x, y, z), blockId);
  assert.deepEqual(swapped.state().records.inventory[a].items, {});
  assert.equal(await hashState(swapped.guest.sim.readState()), await hashState(swapped.host.sim.readState()));
  // Nach erneutem Speichern und Laden sind beide Blaupausen und das gesetzte Haus da
  const again = decodeWorld(encodeWorld(swapped.host.sim.readState()), { blocks, validatePlace });
  assert.equal(Object.keys(again.records.blueprint).length, 2);
  assert.deepEqual(again.blockEdits, swapped.state().blockEdits);
});

test('blueprintCells: Drehsinn wie yaw, alle Umformungen, Bedarf und Bestand', () => {
  const bp = { size: [3, 2, 2], cells: [[0, 0, 0, 'block.stone'], [2, 0, 0, 'block.plank'], [2, 1, 1, 'block.glass'], [1, 0, 1, 'block.plank']] };
  // Drehsinn: eine Vierteldrehung bildet die Blickrichtung bei yaw 0 auf die bei yaw π/2 ab
  const arrow = { size: [1, 1, 2], cells: [[0, 0, 0, 'block.stone'], [0, 0, 1, 'block.plank']] };   // Spitze (stone) nach −z
  const turned = blueprintCells(arrow, { turn: 1 });
  const tip = turned.cells.find((c) => c[3] === 'block.stone'), tail = turned.cells.find((c) => c[3] === 'block.plank');
  const dir = forwardOf(Math.PI / 2).map((n) => Math.round(n) + 0);
  assert.deepEqual([tip[0] - tail[0], 0, tip[2] - tail[2]], [dir[0], 0, dir[2]]);
  assert.deepEqual(turned.size, [2, 1, 1]);

  const key = (r) => JSON.stringify(r.cells);
  const seen = new Set();
  for (const mirror of [null, 'x', 'z']) {
    for (const turn of [0, 1, 2, 3]) {
      const out = blueprintCells(bp, { turn, mirror });
      const expect = transformed(bp.cells, { turn, mirror }, [0, 0, 0]).sort((p, q) => p[1] - q[1] || p[2] - q[2] || p[0] - q[0]);
      assert.deepEqual(out.cells, expect, `turn ${turn} mirror ${mirror}`);
      assert.deepEqual(out.size, turn % 2 ? [2, 2, 3] : [3, 2, 2]);
      seen.add(key(out));
    }
  }
  assert.equal(seen.size, 8, 'acht verschiedene Lagen einer unsymmetrischen Form');
  assert.deepEqual(blueprintCells(bp, { mirror: 'x', turn: 2 }), blueprintCells(bp, { mirror: 'z' }));
  assert.deepEqual(blueprintCells(bp), blueprintCells(bp, { turn: 0, mirror: null }));
  assert.throws(() => blueprintCells(bp, { turn: 5 }), RangeError);
  assert.throws(() => blueprintCells(bp, { mirror: 'y' }), RangeError);
  assert.throws(() => blueprintCells({ size: [1, 1, 1], cells: [[1, 0, 0, 'block.stone']] }), TypeError);

  assert.deepEqual(blueprintNeed(bp), { 'block.glass': 1, 'block.plank': 2, 'block.stone': 1 });
  assert.deepEqual(Object.keys(blueprintNeed(bp)), ['block.glass', 'block.plank', 'block.stone']);
  assert.deepEqual(blueprintMissing(bp, { items: { 'block.plank': 5, 'block.glass': 1 } }), { 'block.stone': 1 });
  assert.deepEqual(blueprintMissing(bp, { items: { 'block.plank': 1, 'block.stone': 3, 'block.glass': 2 } }), { 'block.plank': 1 });
  assert.deepEqual(blueprintMissing(bp, { items: { 'block.plank': 2, 'block.stone': 1, 'block.glass': 1 } }), {});
  assert.deepEqual(blueprintMissing(bp, undefined), blueprintNeed(bp));
});

test('Ausgelassene Blöcke folgen aus der Blocktabelle', () => {
  const skip = blueprintSkips(blocks);
  const expect = blocks.list.filter((d) => !d.solid || !d.breakable).map((d) => d.id);
  for (const id of [...expect, ...BLUEPRINT_BOUND]) assert.ok(skip.has(id), id);
  assert.equal(skip.size, new Set([...expect, ...BLUEPRINT_BOUND]).size);
  for (const id of ['block.air', 'block.water', 'block.soil', 'block.soil_sown', 'block.seeds', 'block.lichtsaat', 'block.chest', 'block.bed', 'block.workbench', 'block.barrel']) assert.ok(skip.has(id), id);
  for (const id of ['block.plank', 'block.roof', 'block.glass', 'block.lantern', 'block.fence', 'block.ore_glimmer']) assert.ok(!skip.has(id), id);
  for (const id of BLUEPRINT_BOUND) assert.ok(Object.hasOwn(blocks.index, id), `${id} steht in der Blocktabelle`);
  // Ein angehängter, nicht abbaubarer Ortsblock fällt ohne Änderung an building.js weg
  const more = createBlocks([...BLOCKS, { id: 'block.himmelsmarke', name: 'Marke', solid: true, transparent: false, lightThrough: false, breakable: false }]);
  assert.ok(blueprintSkips(more).has('block.himmelsmarke'));
});

// ---------------------------------------------------------------------------
// Messwert: größte erlaubte Blaupause (Auswahl 16 × 16 × 16, BLUEPRINT_CELLS Blöcke) in der Ecke der Standardwelt
// ---------------------------------------------------------------------------
test('Messwert: Prüfung und Anwendung der größten erlaubten Blaupause', async (t) => {
  // längste kopierbare Kennung der Blocktabelle (bis 6FIN block.ore_glimmer, seit 7B länger, etwa block.shingle_orange)
  const LONG = blocks.list.filter((d) => !blueprintSkips(blocks).has(d.id)).reduce((m, d) => (d.id.length > m.length ? d.id : m), '');
  assert.ok(LONG.length >= 'block.ore_glimmer'.length);
  const lo = [-96, 40, -96];
  const shapes = {
    // Schachbrett: jede zweite Zelle, die ungünstigste Form für Licht und Teilstücke
    schachbrett: (x, y, z) => (x + y + z) % 2 === 0,
    // volle untere Hälfte
    halb: (x, y) => y < 8,
  };
  const results = {};
  for (const [label, filled] of Object.entries(shapes)) {
    const edits = [];
    for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
      if (filled(x, y, z)) edits.push({ pos: [lo[0] + x, lo[1] + y, lo[2] + z], blockId: LONG });
    }
    assert.equal(edits.length, BLUEPRINT_CELLS);
    const bounds = { min: [-96, 0, -96], max: [96, 64, 96] };
    const run = pair(checkpoint({
      bounds, placeAt: [0, 0, 0], edits,
      pos: [[-60.5, 40, -60.5], [-79.5, 40, -79.5]], items: [{ [LONG]: BLUEPRINT_CELLS }, {}],
    }));
    let t0 = performance.now();
    const copy = run.act(1, 'blueprint.copy', { from: [lo[0] + 15, lo[1] + 15, lo[2] + 15], to: lo, name: 'Größte' });
    const copyMs = performance.now() - t0;
    assert.equal(reason(copy), null);
    const id = `bp${copy.delta.rev}`;
    assert.deepEqual(run.state().records.blueprint[id].size, [16, label === 'halb' ? 8 : 16, 16]);
    const origin = [-59, 40, -59];
    // Prüfung aller Zielzellen ohne Anwendung: b hat kein Material, die letzte Prüfung lehnt ab
    t0 = performance.now();
    const check = run.host.sim.submitAction({ actorId: run.ids[1], actionId: 99, kind: 'blueprint.place', payload: { id, origin: [-80, 40, -78], turn: 3, mirror: 'x' } });
    const rejectMs = performance.now() - t0;
    assert.equal(check.result.reason, 'no_material');
    assert.equal(run.guest.sim.applyDelta(structuredClone(check.delta)).applied, true);
    const action = { actorId: run.ids[0], actionId: 99, kind: 'blueprint.place', payload: { id, origin, turn: 3, mirror: 'x' } };
    t0 = performance.now();
    const out = run.host.sim.submitAction(action);
    const placeMs = performance.now() - t0;
    assert.equal(out.result.reason, null);
    assert.equal(out.delta.blocks.length, BLUEPRINT_CELLS);
    t0 = performance.now();
    assert.equal(run.guest.sim.applyDelta(structuredClone(out.delta)).applied, true);
    const guestMs = performance.now() - t0;
    assert.deepEqual(run.guest.sim.readState(), run.host.sim.readState());

    const placeBytes = Buffer.byteLength(JSON.stringify({ type: 'delta', ...out.delta, kind: 'blueprint.place' }));
    const copyBytes = Buffer.byteLength(JSON.stringify({ type: 'delta', ...copy.delta, kind: 'blueprint.copy' }));
    assert.ok(placeBytes < MESSAGE_MAX / 2, `Delta der Platzierung ${placeBytes} B unter der halben Nachrichtengrenze`);
    assert.ok(copyBytes < MESSAGE_MAX / 2);
    results[label] = { copyMs, placeMs, guestMs, rejectMs, placeBytes, copyBytes, chunks: out.chunks.length };
    t.diagnostic(`MESS ${label}: Kopie ${copyMs.toFixed(1)} ms, Setzen (Prüfen und Anwenden) ${placeMs.toFixed(1)} ms, `
      + `Gast ${guestMs.toFixed(1)} ms, Prüfung bis no_material ${rejectMs.toFixed(1)} ms, Teilstücke ${out.chunks.length}, `
      + `Delta Setzen ${placeBytes} B, Delta Kopie ${copyBytes} B`);
  }

  // Ohne Grenze: die volle Auswahl 16 × 16 × 16 als Delta derselben Form (zum Vergleich, nicht über die Regel)
  const full16 = [];
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) full16.push({ blockId: LONG, pos: [-96 + x, 48 + y, -96 + z] });
  const unlimited = Buffer.byteLength(JSON.stringify({ type: 'delta', worldId: 'wt-abcdefghijklmn', prevRev: 99999, rev: 100000, cause: { actorId: 'p-abcdefghijklmn', actionId: 99999 }, blocks: full16, records: [], kind: 'blueprint.place' }));
  t.diagnostic(`MESS ohne Grenze: 4096 Blöcke ergäben ein Delta von ${unlimited} B (${(100 * unlimited / MESSAGE_MAX).toFixed(0)} % der Nachrichtengrenze ${MESSAGE_MAX} B)`);

  // Weltdokument mit zwölf größten Blaupausen: Größe, Sichern (Text), Fingerabdruck, Abgleich als 12-KiB-Teile
  const cells = [];
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) if ((x + y + z) % 2 === 0) cells.push([x, y, z, 'block.ore_glimmer']);
  const blueprint = {};
  for (let i = 1; i <= BLUEPRINT_LIMIT; i++) blueprint[`bp${i}`] = { id: `bp${i}`, name: 'x'.repeat(BLUEPRINT_NAME), size: [16, 16, 16], cells, by: 'p-abcdefghijklmn', tick: 123456789 };
  const empty = checkpoint();
  const full = checkpoint({ records: { blueprint } });
  let t0 = performance.now();
  const text = encodeWorld(full);
  const encodeMs = performance.now() - t0;
  t0 = performance.now();
  decodeWorld(text, { blocks, validatePlace });
  const decodeMs = performance.now() - t0;
  t0 = performance.now();
  await hashState(full);
  const hashMs = performance.now() - t0;
  const fullBytes = Buffer.byteLength(text), emptyBytes = Buffer.byteLength(encodeWorld(empty));
  const perBlueprint = Buffer.byteLength(JSON.stringify(blueprint.bp1));
  t.diagnostic(`MESS Weltdokument: ohne Blaupausen ${emptyBytes} B, mit ${BLUEPRINT_LIMIT} größten ${fullBytes} B `
    + `(je Blaupause ${perBlueprint} B), ${Math.ceil((fullBytes - emptyBytes) / (12 * 1024))} zusätzliche Abgleichsteile zu 12 KiB, `
    + `Text schreiben ${encodeMs.toFixed(1)} ms, lesen und prüfen ${decodeMs.toFixed(1)} ms, Fingerabdruck ${hashMs.toFixed(1)} ms`);
  assert.ok(fullBytes - emptyBytes < 1024 * 1024, 'zwölf größte Blaupausen zusammen unter 1 MiB');
});
