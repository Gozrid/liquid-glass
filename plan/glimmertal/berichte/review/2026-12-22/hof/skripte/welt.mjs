// Gemeinsame Hilfe der Prüfskripte: flaches Prüffeld, echte Regeln und Systeme der Partie, zwei Figuren.
import { mod } from '../../../../../tests/lib.mjs';
const im = (p) => import(mod('glimmer/' + p));
export const F = await im('content/farm.js'), R = await im('content/recipes.js'), I = await im('content/items.js');
export const C = await im('sim/clock.js'), A = await im('sim/actions.js'), FA = await im('sim/farm.js');
export const CR = await im('sim/crafting.js'), T = await im('sim/trade.js'), B = await im('sim/building.js'), V = await im('sim/village.js');
export const U = await im('content/people/unlocks.js'), CB = await im('content/blocks.js'), HOF = await im('hof.js');
const { createWorld } = await im('world/chunks.js');
const { moveBody, BODY, raycast } = await im('world/collision.js');
const { createWater, sourcesOf } = await im('sim/water.js');
export const blocks = CB.createBlocks();
export const RULES = { ...A.baseRules, ...A.formRules, ...A.giftRules, ...B.blueprintRules, ...FA.farmRules, ...FA.farmExtraRules,
  ...CR.craftRules, ...T.tradeRules, ...T.chestRules, ...T.shopRules };
export const SYSTEMS = [C.daySystem, FA.farmSystem, T.tradeSystem, V.friendshipSystem];
export function feld(size = 24, h = 3, extra = []) {
  const palette = ['block.air', 'block.stone', 'block.grass', ...new Set(extra.map((e) => e[3]))];
  const cells = [];
  for (let y = 0; y < h; y++) for (let z = 0; z < size; z++) for (let x = 0; x < size; x++) cells.push([x, y, z, y === h - 1 ? 2 : 1]);
  const over = new Map(cells.map((c) => [c.slice(0, 3).join(','), c]));
  for (const [x, y, z, id] of extra) over.set([x, y, z].join(','), [x, y, z, palette.indexOf(id)]);
  const list = [...over.values()].sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  return { format: 1, id: 'probe-hof', name: 'Prüffeld', size: [size, h + 8, size], palette: [...new Set(palette)], cells: list, anchors: [] };
}
export function start({ records = {}, extra = [], pos = { a: [10.5, 3, 10.5], b: [12.5, 3, 12.5] }, seed = 7, config = {}, tick = 0, size = 24 } = {}) {
  const meta = { seed, generator: 0, bounds: { min: [-8, 0, -8], max: [size + 8, 32, size + 8] } };
  const cp = { format: 1, generator: 0, worldId: 'w', seed, bounds: meta.bounds, rev: 0, places: [{ origin: [0, 0, 0], place: feld(size, 3, extra) }], blockEdits: [],
    actors: Object.fromEntries(Object.entries(pos).map(([id, p], i) => [id, { id, slot: i + 1, pos: p, yaw: 0, pitch: 0 }])),
    clock: { tick }, records: structuredClone({ calendar: { main: { day: C.timeOf(tick).day } }, farmday: { main: { day: C.timeOf(tick).day } }, tradeday: { main: { day: C.timeOf(tick).day } }, purse: { main: { coins: 100 } }, ...records }), lastActions: {} };
  const world = createWorld({ meta, places: cp.places, blocks, edits: [] });
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places: cp.places, edits: [] }) }); water.settle();
  const sim = A.createSimulation({ world, state: cp, rules: RULES, blocks, physics: { moveBody, BODY, raycast }, config: { reach: 5, tickRate: 20, ...config }, systems: SYSTEMS, water });
  const ids = {};
  const g = { sim, world, water, cp,
    act(id, kind, payload) { const o = sim.submitAction({ actorId: id, actionId: ids[id] = (ids[id] ?? 0) + 1, kind, payload }); if (o.delta?.blocks.length) { water.changed(o.delta.blocks); water.settle(); } return o.result.accepted ? 'ok' : o.result.reason; },
    st: () => sim.readState(), inv: (id) => sim.readState().records.inventory?.[id]?.items ?? {},
    step(n = 1) { const d = []; for (let i = 0; i < n; i++) d.push(...sim.step(1 / 20, {}).deltas); return d; },
    morgen(n = 1) { for (let i = 0; i < n; i++) { const d = C.dayOf(sim.readState()); sim.setClock(C.tickAt(d, 2)); g.step(1); } },
    day: () => C.dayOf(sim.readState()) };
  return g;
}
