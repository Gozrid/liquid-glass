// Echte Geschichtswelt (Generator 2, alle Orte, Regeln und Systeme wie play.js), zwei Figuren a und b, in Node ohne Browser.
import { registerHooks } from 'node:module';
import { mod } from '../../../../../tests/lib.mjs';
const js = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = { '/assets/js/core/util.js': js(`export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };`),
  '/assets/js/os/kit.js': js('export const style = () => {};') };
registerHooks({ resolve(s, c, next) { const out = next(s, c); for (const [end, url] of Object.entries(STUBS)) if (out.url.endsWith(end)) return { url, format: 'module', shortCircuit: true }; return out; } });
const im = (p) => import(mod('glimmer/' + p));
export const CAT = await im('content/catalog.js'), ST = await im('sim/story.js'), V = await im('sim/village.js'), C = await im('sim/clock.js');
export const P = await im('content/people/index.js'), HUD = await im('ui/hud.js');
const A = await im('sim/actions.js'), B = await im('sim/building.js'), FA = await im('sim/farm.js'), CR = await im('sim/crafting.js'), T = await im('sim/trade.js');
const W = await im('sim/wild.js'), CB = await im('sim/creatures.js'), TH = await im('sim/thread.js'), M = await im('sim/map.js');
const { newWorld } = await im('state.js'), { createWorld } = await im('world/chunks.js'), { moveBody, BODY, raycast } = await im('world/collision.js');
export const blocks = CAT.blockTable();
export const RULES = { ...A.baseRules, ...A.formRules, ...A.giftRules, ...B.blueprintRules, ...W.wildRules, ...FA.farmRules, ...CR.craftRules, ...T.tradeRules, ...T.chestRules,
  ...T.shopRules, ...V.villageRules, ...CB.combatRules, ...TH.reviveRules, ...FA.farmExtraRules, ...M.mapRules };
const plain = (v) => JSON.parse(JSON.stringify(v));
export function partie({ seed = 20261222, records = {}, items = {} } = {}) {
  let state = newWorld({ seed, generator: CAT.WORLD.storyGenerator, bounds: CAT.WORLD.bounds, ...CAT.storyWorld() });
  const ids = Object.keys(state.actors).sort();
  for (const [k, v] of Object.entries(records)) state.records[k] = { ...(state.records[k] ?? {}), ...plain(v) };
  for (const id of ids) for (const [k, n] of Object.entries(items)) state.records.inventory[id].items[k] = (state.records.inventory[id].items[k] ?? 0) + n;
  const places = [...state.places, ...CAT.REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
  let world, sim, anchors, village;
  const anchor = (p, id) => anchors.get(p + '/' + id) ?? null;
  function open(change = () => {}) {
    if (sim) state = plain(sim.readState());
    change(state);
    world = createWorld({ meta: state, places, blocks, edits: state.blockEdits ?? [] });
    anchors = new Map(world.anchors().map((a) => [a.placeId + '/' + a.id, a.pos]));
    village = V.createVillage({ world, places, records: () => sim?.readState().records ?? state.records });
    sim = A.createSimulation({ world, state, blocks, physics: { moveBody, BODY, raycast }, config: { ...CAT.WORLD.config, village },
      rules: ST.withStory(RULES, { ...CAT.CHAPTERS, ...CAT.STORY_CHAPTERS }, { anchor }), systems: [] });
  }
  open();
  const g = {
    ids, open, anchor, st: () => sim.readState(), world: () => world, village: () => village,
    act(id, kind, payload) {
      const s = sim.readState();
      const o = sim.submitAction({ actorId: id, actionId: (s.lastActions?.[id]?.actionId ?? 0) + 1, kind, payload });
      return o.result.accepted ? 'ok' : o.result.reason;
    },
    /** Figuren neben Zellen stellen (Fußpunkt in der Zelle, wahlweise versetzt). */
    stand: (map) => open((s) => { for (const [id, p] of Object.entries(map)) s.actors[id].pos = [p[0] + 0.5, p[1], p[2] + 0.5]; }),
    give: (id, item, n) => open((s) => { const it = s.records.inventory[id].items; it[item] = (it[item] ?? 0) + n; if (it[item] <= 0) delete it[item]; }),
    tick: (t) => open((s) => { s.clock.tick = t; }),
    view: (id) => ST.storyView(CAT.STORY_CHAPTERS, sim.readState(), id, { anchor }),
    vote(id, extra = {}) {
      const v = g.view(id);
      return g.act(id, 'story.agree', { chapterId: v.chapterId, stepId: v.id, purpose: v.agree === 'encounter' ? 'riddle' : v.agree, ...extra });
    },
    /** Beide neben der Marke, Faden bei Bedarf, zustimmen. */
    solve() {
      const v = g.view(ids[0]); const [a, b] = ids; const m = v.mark;
      if (v.agree === 'stations') { g.stand({ [a]: m, [b]: v.partnerMark }); return [g.vote(a, { station: 'mark' }), g.vote(b, { station: 'partnerMark' })]; }
      const near = v.id === 'vereint' ? [[m[0] - 1, m[1] - 1, m[2]], [m[0] + 1, m[1] - 1, m[2]]] : [m, [m[0], m[1], m[2] + 1]];
      g.stand({ [a]: near[0], [b]: near[1] });
      const step = CAT.STORY_CHAPTERS[v.chapterId].steps.find((s) => s.id === v.id);
      if (step.when?.op === 'threadAtMark') { const t = g.act(a, 'thread.hold', { target: [m[0] + 0.5, m[1] + 0.1, m[2] + 0.5] }); if (t !== 'ok') return ['faden: ' + t]; }
      if (v.agree === 'encounter') {
        if (v.peaceful) { const ch = step.encounter.answer; return [g.vote(a, { choice: ch }), g.vote(b, { choice: ch })]; }
        const out = []; for (let i = 0; i < step.encounter.hits; i++) out.push(g.act(ids[i % 2], 'story.strike', { chapterId: v.chapterId, stepId: v.id })); return out;
      }
      return [g.vote(a), g.vote(b)];
    },
    until(chapterId, stepId) { for (let i = 0; i < 60; i++) { const v = g.view(ids[0]); if (!v || (v.chapterId === chapterId && v.id === stepId)) return v; const r = g.solve(); if (r.some((x) => x !== 'ok')) throw new Error(`${v.chapterId}/${v.id}: ${r}`); } },
  };
  return g;
}
export const FERTIG = { villageQuest: { hedda: { stage: 'completed', day: 1 } } };
