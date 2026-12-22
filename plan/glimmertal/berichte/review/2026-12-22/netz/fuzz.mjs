// NETZ: Zwei Geräte ohne Browser (Welt, Simulation, Wasser, Dorf wie in play.js) am steuerbaren Testtransport. Zufällige Wünsche beider
// Figuren, verzögerte Zustellung, Trennungen an beliebiger Stelle, Gastgeberwechsel. Nach jeder Runde: Fingerabdruck beider Stände, Stand
// aus Journal, Wasser und Dorf gegen einen frisch geladenen Stand.   node …/fuzz.mjs [Läufe] [Schritte] [Startwert]
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
import { createTransportPair } from '../../../../tests/fixtures/transport.mjs';
import { fakeData, fakeDb } from '../../../../tests/fixtures/fake-db.mjs';
const G = (f) => import(mod(`glimmer/${f}`));
const [{ blockTable, WORLD, CHAPTERS, STORY_CHAPTERS, playablePlaces, storyWorld }, { createWorld }, { moveBody, BODY, raycast }, A, B, F, C, T, V, W, M, S, CL, WI, CR, TH, MAP, TER, ST, LK, WS, CO, PF, SY, CAT] = await Promise.all([
  'content/catalog.js', 'world/chunks.js', 'world/collision.js', 'sim/actions.js', 'sim/building.js', 'sim/farm.js', 'sim/crafting.js', 'sim/trade.js', 'sim/village.js', 'sim/water.js',
  'save/migrations.js', 'sim/story.js', 'sim/clock.js', 'sim/wild.js', 'sim/creatures.js', 'sim/thread.js', 'sim/map.js', 'world/terrain.js', 'state.js', 'content/looks.js', 'save/world-store.js', 'save/codec.js', 'place-format.js', 'net/sync.js', 'content/items.js'].map(G));
const altwald = (await G('content/places/altwald.js')).default; const { HOF_PATCHES } = await G('content/places/weidenhang.js');
const blocks = blockTable();
const RULES = { ...A.baseRules, ...A.formRules, ...A.giftRules, ...B.blueprintRules, ...WI.wildRules, ...F.farmRules, ...C.craftRules, ...T.tradeRules, ...T.chestRules, ...T.shopRules, ...V.villageRules, ...CR.combatRules, ...TH.reviveRules, ...F.farmExtraRules, ...MAP.mapRules };
let seed = Number(process.argv[4] || 1); const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)); const pick = (l) => l[int(0, l.length - 1)];
const kinds = Object.keys(RULES).concat(Object.keys(S.withStory(RULES, { ...CHAPTERS, ...STORY_CHAPTERS }, { anchor: () => null }))).filter((k, i, l) => l.indexOf(k) === i);

function device(cp, host) {
  const placement = M.storyPlacement(cp); const base = playablePlaces(cp); const regions = M.regionPlacements(cp, placement);
  const wa = placement && !base.some(({ place }) => place.id === altwald.id) ? [...base, { origin: placement.origin, place: altwald }] : base;
  const places = [...wa, ...regions.filter((r) => !wa.some(({ place }) => place.id === r.place.id))];
  const meta = { seed: cp.seed, generator: cp.generator, bounds: cp.bounds };
  const world = createWorld({ meta, places, blocks, edits: cp.blockEdits });
  const anchors = world.anchors().filter((a) => world.inBounds(...a.pos));
  for (const [k, pos] of Object.entries(placement?.anchors ?? {})) { const [placeId, id] = k.split('/'); anchors.push({ placeId, id, pos }); }
  const by = new Map(anchors.map((a) => [`${a.placeId}/${a.id}`, a.pos])); const anchor = (p, i) => by.get(`${p}/${i}`) ?? null;
  let sim; const village = V.createVillage({ world, places, records: () => sim?.readState().records ?? cp.records });
  const config = { ...WORLD.config, village, hives: F.hiveSites(places), creatures: CR.creatureConfig({ places, anchors }) };
  const water = W.createWater({ world, blocks, sources: [...W.sourcesOf({ world, places, edits: cp.blockEdits }), ...TER.generatedWater(meta).filter((p) => world.getBlock(...p) === 'block.water')] }); water.settle();
  let pending = M.contentOf(cp) < M.CONTENT;
  const content = { id: 'content', run(ctx) { if (!pending) return null; pending = false; const l = M.upgradeContent({ ...ctx.state, blockEdits: cp.blockEdits }, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks, placement, regions }); return l ? { blocks: l.blocks, records: l.records } : null; } };
  sim = A.createSimulation({ world, state: cp, rules: S.withStory(RULES, { ...CHAPTERS, ...STORY_CHAPTERS }, { anchor }), config, physics: { moveBody, BODY, raycast }, blocks, water,
    systems: host ? [content, CL.daySystem, CR.createCreatureSystem(), F.farmSystem, T.tradeSystem, MAP.createMapSystem({ places }), V.friendshipSystem] : [] });
  return { sim, world, water, village, host, anchors, changed(d) { if (d.blocks?.length) { water.changed(d.blocks); village.changed(d.blocks); } water.step(256); } };
}
const ids = Object.keys(CAT).length ? [...blocks.list.map((b) => b.id), ...(CAT.ITEMS ? Object.keys(CAT.ITEMS) : [])] : [];
function wish(dev, cp, actorId) {
  const p = cp.actors[actorId].pos.map(Math.floor); const near = () => [p[0] + int(-4, 4), p[1] + int(-2, 4), p[2] + int(-4, 4)];
  const inv = Object.keys(cp.records.inventory?.[actorId]?.items ?? {}); const item = () => (rnd() < 0.8 && inv.length ? pick(inv) : pick(ids));
  const kind = rnd() < 0.55 ? pick(['block.set', 'block.remove', 'block.remove', 'ghost.set', 'ghost.accept', 'farm.till', 'farm.sow', 'farm.water', 'can.fill', 'gift.water', 'gift.stone', 'gift.light', 'form.place', 'blueprint.copy', 'blueprint.place', 'food.eat', 'rest.start', 'rest.stop', 'thread.hold']) : pick(kinds);
  const pos = rnd() < 0.05 ? pick([[1e9, 0, 0], null, 'x', [NaN, 1, 1], [0.5, 1, 1]]) : near();
  const mode = { 'gift.water': ['source', 'stop'], 'gift.stone': ['raise', 'lower'], 'gift.light': ['plant', 'lift'] }[kind];
  const blockish = rnd() < 0.3 ? 'block.water' : item();
  const all = { pos, blockId: blockish, itemId: item(), seedId: item(), mode: mode ? pick(mode) : pick(['a', 'b']), from: near(), to: near(), target: near(), n: int(-1, 5), count: int(-1, 5), id: pick(['a', 'main', 'bp-1', 'fadenprobe', 'prolog', 'finale']), origin: near(), turn: int(0, 3), mirror: null,
    bed: near(), kind: pick(['wave', 'look', 'hug']), personId: pick(['hedda', 'rosweth', 'fabius']), choice: 'ja', bar: [...inv.slice(0, 9), ...Array(9).fill(null)].slice(0, 9), name: 'Probe', actorId: pick(Object.keys(cp.actors)), chapterId: pick(Object.keys(STORY_CHAPTERS)), recipeId: 'x', all: true };
  const shapes = { 'block.set': ['pos', 'blockId'], 'block.remove': ['pos'], 'ghost.set': ['pos', 'blockId'], 'ghost.accept': rnd() < 0.5 ? ['pos'] : ['all'], 'farm.till': ['pos'], 'farm.sow': ['pos', 'itemId'], 'farm.water': ['pos'], 'can.fill': ['pos'], 'gift.water': ['pos', 'mode'], 'gift.stone': ['pos', 'mode'], 'gift.light': ['pos', 'mode'], 'form.place': ['from', 'to', 'blockId'], 'blueprint.copy': ['from', 'to', 'name'], 'blueprint.place': ['id', 'origin', 'turn', 'mirror'], 'rest.start': ['pos'], 'rest.stop': [], 'food.eat': ['itemId'], 'thread.hold': ['target'] };
  const keys = shapes[kind] ?? Object.keys(all).filter(() => rnd() < 0.25);
  return { actorId, kind, payload: Object.fromEntries(keys.map((k) => [k, all[k]])) };
}
const hash = ST.hashState; const problems = new Map(); const note = (k, x) => { if (!problems.has(k)) problems.set(k, { n: 0, x }); problems.get(k).n++; };
const validate = (cp) => CO.validateWorld(cp, { blocks, validatePlace: PF.validatePlace });
const tick = () => new Promise((r) => setImmediate(r)); const wait = async (fn, what) => { for (let i = 0; i < 20000; i++) { if (fn()) return true; await tick(); } note(`hängt: ${what}`, ''); return false; };
const stat = { runden: 0, wuensche: 0, angenommen: {}, trennungen: 0, abgleich: {}, revisionen: 0, groesstesDelta: 0 };
async function run(start, steps) {
  const libs = ['a', 'b'].map(() => WS.createWorldLibrary({ db: fakeDb(fakeData()), applyDeltas: ST.applyDeltas, hashState: hash, validate, flushEvery: 5 }));
  const worldId = start.worldId; (await libs[0].create(start, { actorId: Object.keys(start.actors)[0] })).close(); let hostIs = 0;
  for (let round = 0; round < 6; round++) {
    stat.runden++;
    const stores = [null, null]; stores[hostIs] = await libs[hostIs].open(worldId); stores[1 - hostIs] = libs[1 - hostIs].guest();
    if (!stores[hostIs]) { note('Gastgeberin ohne Welt', round); break; }
    const pair = createTransportPair({ auto: true }); const ready = [null, null]; const play = [null, null]; const early = [[], []]; const paused = [null, null]; const peers = [];
    const deliver = [];
    const syncs = [0, 1].map((i) => { let sync; peers[i] = pair.end(i ? 'b' : 'a', { onMessage: (c, m) => { if (sync.receive(c, m)) return; if (!play[i]) { early[i].push(m); return; } deliver[i](m); }, onState: (s) => sync?.connection(s) });
      sync = SY.createSync({ peer: peers[i], store: stores[i], onReady: (x) => { ready[i] = x; }, onPause: (x) => { paused[i] = x; }, onChoice: () => note('unerwartete Wahl', round) }); return sync; });
    pair.connect(); syncs[hostIs].begin('host'); syncs[1 - hostIs].begin('guest');
    if (!await wait(() => (ready[0] && ready[1]) || paused[0] || paused[1], 'Abgleich')) break;
    if (paused[0] || paused[1]) { note('Abgleich gescheitert', JSON.stringify(paused)); break; }
    stat.abgleich[ready[1].how] = (stat.abgleich[ready[1].how] || 0) + 1;
    if (ready[0].actorId === ready[1].actorId) note('beide dieselbe Figur', '');
    const cps = await Promise.all(stores.map((s) => s.exportState()));
    if (await hash(cps[0]) !== await hash(cps[1])) note('Stände nach Abgleich verschieden', round);
    const H = hostIs, Q = 1 - hostIs; let gapped = false; const log = [];
    const h = device(cps[H], true), g = device(cps[Q], false);
    const out = (d, kind) => { const bytes = JSON.stringify(d).length; stat.groesstesDelta = Math.max(stat.groesstesDelta, bytes); stat.revisionen++; h.changed(d); stores[H].append(d); peers[H].send('reliable', { type: 'delta', ...d, kind }); };
    const act = (a) => { let r; try { r = h.sim.submitAction(a); } catch (e) { note(`Regel wirft: ${a.kind}: ${String(e.message).replace(/[-\d.,]+/g, '#').slice(0, 110)}`, JSON.stringify(a).slice(0, 300)); return { accepted: false }; } if (r.delta) out(r.delta, a.kind); if (r.result.accepted) stat.angenommen[a.kind] = (stat.angenommen[a.kind] || 0) + 1; return r.result; };
    deliver[H] = (m) => { if (m.type === 'action') { const r = act({ actorId: m.actorId, actionId: m.actionId, kind: m.kind, payload: m.payload }); peers[H].send('reliable', { type: 'result', ...r }); } };
    deliver[Q] = (m) => { if (m.type !== 'delta') return; const { type, kind, ...d } = m; try { const r = g.sim.applyDelta(d); if (r.gap) { gapped = true; note('Lücke', round); } if (r.applied) { g.changed(d); stores[Q].append(d); } } catch (e) { note(`Gast wirft: ${e.message.slice(0, 120)}`, ''); } };
    play[H] = h; play[Q] = g; for (const i of [H, Q]) for (const m of early[i]) deliver[i](m);
    const cnt = {}; for (const i of [H, Q]) cnt[i] = cps[H].lastActions?.[ready[i].actorId]?.actionId || 0; const cut = rnd() < 0.6 ? int(5, steps) : Infinity; pair.hold(); let inputs = {};
    for (let n = 0; n < steps; n++) {
      if (n % 10 === 0) inputs = Object.fromEntries([H, Q].map((i) => [ready[i].actorId, { right: int(-1, 1), forward: int(-1, 1), jump: rnd() < 0.3, yaw: rnd() * 6, pitch: 0 }]));
      if (rnd() < 0.01) { try { h.sim.setClock(cps[H].clock.tick + n + int(100, 4000)); } catch { /* zurück geht nicht */ } }
      for (const { delta } of h.sim.step(0.05, inputs).deltas) out(delta);
      const state = h.sim.readState();
      for (const i of [H, Q]) if (rnd() < 0.5) { stat.wuensche++; const w = { ...wish(h, state, ready[i].actorId), actionId: ++cnt[i] }; if (i === H) act(w); else { peers[Q].send('reliable', { type: 'action', ...w }); if (rnd() < 0.05) peers[Q].send('reliable', { type: 'action', ...w }); } }
      if (rnd() < 0.4) pair.pump(int(0, 6)); if (rnd() < 0.02) { const f = h.sim.flush(); if (f) out(f); }
      if (n === cut) { stat.trennungen++; pair.disconnect(); break; }
      if (n % 25 === 0) await tick();
    }
    if (pair.open) {
      pair.pump(); const f = h.sim.flush(); if (f) out(f); pair.pump();
      const [x, y] = [h.sim.readState(), g.sim.readState()]; const [hx, hy] = [await hash(x), await hash(y)];
      if (hx !== hy) note('Stände in der Partie verschieden', `rev ${x.rev}/${y.rev}`);
      const full = async (s, rev) => { const cp = await s.exportState(); const l = await s.deltas(cp.rev, rev); if (!l) { note('Journal lückenhaft', `${cp.rev}→${rev}`); return cp; } return ST.applyDeltas(cp, l); };
      const jx = await full(stores[H], x.rev), jy = await full(stores[Q], y.rev);
      if (await hash(jx) !== hx) note('Journal der Gastgeberin weicht vom Spiel ab', `rev ${x.rev} Journal ${jx.rev} ` + JSON.stringify(Object.keys(x).filter((k) => ST.canonicalJson(x[k]) !== ST.canonicalJson(jx[k]))));
      if (await hash(jy) !== hy) note('Journal des Gasts weicht vom Spiel ab', '');
      const fresh = device(JSON.parse(JSON.stringify(x)), false); h.water.settle(); g.water.settle();
      if (h.water.hash() !== g.water.hash()) note('Wasser der beiden Geräte verschieden', `${h.water.hash()} ${g.water.hash()}`);
      if (h.water.hash() !== fresh.water.hash()) note('Wasser nach Neuladen anders', `${h.water.hash()} ${fresh.water.hash()}`);
      for (const t of [100, 4000, 9000]) { const k = x.clock.tick + t; const s = [h, g, fresh].map((d) => JSON.stringify(d.village.peopleAt(k))); if (s[0] !== s[1]) note('Dorf der Geräte verschieden', k); if (s[0] !== s[2]) note('Dorf nach Neuladen anders', k); }
    } else { const f = h.sim.flush(); if (f) { h.changed(f); stores[H].append(f); } }
    for (const s of syncs) s.dispose(); await stores[H].put(h.sim.readState()); if (!gapped) await stores[Q].put(g.sim.readState());
    for (const s of stores) await s.close(); if (rnd() < 0.5) hostIs = 1 - hostIs;
  }
}
const runs = Number(process.argv[2] || 6), steps = Number(process.argv[3] || 200);
const saves = ['glimmertal-vollversion-1.0', 'lindhain-0.7', 'lindhain-drei-gaben-0.9'].map((n) => { const d = CO.decodeWorld ? CO.decodeWorld(fs.readFileSync(new URL(`../../../../tests/fixtures/saves/${n}.glimmertal.world`, import.meta.url), 'utf8'), { blocks, validatePlace: PF.validatePlace }) : null; return d?.state ?? d; });
const t0 = Date.now();
for (let i = 0; i < runs; i++) {
  const start = i % 4 === 0 ? ST.newWorld({ seed: int(1, 1e9), generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), name: 'Fuzz', looks: LK.DEFAULT_LOOKS }) : JSON.parse(JSON.stringify(saves[i % 4 - 1]));
  await run(start, steps);
}
console.log(JSON.stringify({ ...stat, sekunden: Math.round((Date.now() - t0) / 1000) }, null, 1)); console.log(problems.size ? 'AUFFÄLLIG' : 'Keine Abweichung'); for (const [k, v] of problems) console.log(`${v.n}× ${k} | ${v.x}`);
process.exit(0);
