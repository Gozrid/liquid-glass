// geschichte.mjs — echte Geschichtswelt für reine Prüfungen: Generator 2, alle Orte, dieselben Regeln wie play.js, zwei Figuren, ohne Browser.
//
// partie({ records?, items?, state?, systems? }) → g    records und items kommen zur neuen Welt dazu; state lädt einen fertigen Stand
//   systems({ chapters, anchor }) → Systeme der Gastgeberin, sie rechnen in g.run(n) → Deltas
//   g.ids · g.st() · g.view(id?) · g.anchor(ort, marke) · g.world() · g.village()
//   g.act(id, art, daten) → 'ok' oder Ablehnung     g.edit(state => …)  Stand ändern und neu laden     g.tick(schritt)
//   g.stand({ [id]: Zelle })                        g.give(id, sache, zahl)
//   g.beside(personId)                              beide neben eine Person stellen
//   g.talk(id, personId) → 'ok' oder Ablehnung      g.said(id) → zuletzt gehörter Satz (Rohtext)
//   g.solve() → [Ergebnis…]                         den offenen Schritt für beide lösen: Gespräch, Faden, Begegnung, Zustimmung, Tat am Hof (deed),
//                                                   Abend (stellt die Uhr auf 18 Uhr, wenn es früher ist), neuer Tag (Uhr auf den nächsten Morgen)
//   g.deed(art, id?) → 'ok' oder Ablehnung          eine Tat auf dem Hof mit allem, was sie braucht (k29): 'farm.sow' hackt vorher eine Zelle Wiese,
//                                                   dazu 'form.place', 'gift.water', 'gift.stone', 'gift.light'
//   g.until(kapitel, schritt)                       lösen bis zu diesem Schritt; gibt es ihn nicht mehr, bis zum Ende
// atStep(kapitel, schritt, done?) → story-Datensätze einer Welt, die gerade dort steht: Vorgänger fertig, Nachfolger unberührt

import { mod } from '../lib.mjs';
import { actCalm, winFight } from '../waechter.mjs';
import { solvePuzzle } from '../raetsel.mjs';

const im = (file) => import(mod(`glimmer/${file}`));
const CAT = await im('content/catalog.js'), ST = await im('sim/story.js'), V = await im('sim/village.js');
const A = await im('sim/actions.js'), B = await im('sim/building.js'), FA = await im('sim/farm.js'), CR = await im('sim/crafting.js'), T = await im('sim/trade.js');
const W = await im('sim/wild.js'), CB = await im('sim/creatures.js'), TH = await im('sim/thread.js'), M = await im('sim/map.js');
const CL = await im('sim/clock.js'), { CROPS } = await im('content/farm.js');
const { createGuardianSystem } = await im('sim/encounters.js'), { GUARDIANS } = await im('content/creatures.js');
const { newWorld } = await im('state.js'), { createWorld } = await im('world/chunks.js'), { moveBody, BODY, raycast } = await im('world/collision.js');

const blocks = CAT.blockTable();
const RULES = { ...A.baseRules, ...A.formRules, ...A.giftRules, ...B.blueprintRules, ...W.wildRules, ...FA.farmRules, ...CR.craftRules, ...T.tradeRules, ...T.chestRules,
  ...T.shopRules, ...V.villageRules, ...CB.combatRules, ...TH.reviveRules, ...FA.farmExtraRules, ...M.mapRules };
const CHAPTERS = CAT.STORY_CHAPTERS;
const plain = (v) => JSON.parse(JSON.stringify(v));

export function atStep(chapterId, stepId, done = null) {
  const ids = Object.keys(CHAPTERS);
  const at = ids.indexOf(chapterId);
  return Object.fromEntries(ids.map((id, i) => {
    const steps = CHAPTERS[id].steps.map((s) => s.id);
    if (i < at) return [id, { step: steps.at(-1), done: steps.slice(0, -1) }];
    if (i > at) return [id, { step: steps[0], done: [] }];
    return [id, { step: stepId, done: done ?? steps.slice(0, steps.indexOf(stepId)) }];
  }));
}

export function partie({ seed = 20261222, records = {}, items = {}, state: loaded = null, systems = () => [] } = {}) {
  let state = loaded ? plain(loaded) : newWorld({ seed, generator: CAT.WORLD.storyGenerator, bounds: CAT.WORLD.bounds, ...CAT.storyWorld() });
  const ids = Object.keys(state.actors).sort((a, b) => state.actors[a].slot - state.actors[b].slot);
  for (const [k, v] of Object.entries(records)) state.records[k] = { ...(state.records[k] ?? {}), ...plain(v) };
  for (const id of ids) for (const [k, n] of Object.entries(items)) state.records.inventory[id].items[k] = (state.records.inventory[id].items[k] ?? 0) + n;
  const has = new Set(state.places.map(({ place }) => place.id));
  const places = [...state.places, ...CAT.REGIONS.filter(({ place }) => !has.has(place.id)).map(({ origin, place }) => ({ origin: [...origin], place }))];
  let world, sim, anchors, village;
  const anchor = (p, id) => anchors.get(`${p}/${id}`) ?? null;
  function edit(change = () => {}) {
    if (sim) state = plain(sim.readState());
    const before = JSON.stringify(state.blockEdits);
    change(state);
    if (!world || JSON.stringify(state.blockEdits) !== before) {   // dieselben Blöcke: Welt, Marken und Dorf bleiben stehen
      world = createWorld({ meta: state, places, blocks, edits: state.blockEdits ?? [] });
      anchors = new Map(world.anchors().map((a) => [`${a.placeId}/${a.id}`, a.pos]));
      village = V.createVillage({ world, places, records: () => sim?.readState().records ?? state.records });
    }
    sim = A.createSimulation({ world, state, blocks, physics: { moveBody, BODY, raycast }, config: { ...CAT.WORLD.config, village },
      rules: ST.withStory(RULES, { ...CAT.CHAPTERS, ...CHAPTERS }, { anchor }), systems: systems({ chapters: CHAPTERS, anchor }) });
  }
  edit();
  const guardians = createGuardianSystem({ chapters: CHAPTERS, anchor });
  const g = {
    ids, edit, anchor,
    st: () => sim.readState(),
    world: () => world,
    village: () => village,
    run(n = 1, inputs = {}) { const out = []; for (let i = 0; i < n; i++) out.push(...sim.step(1 / 20, inputs).deltas.map(({ delta }) => delta)); return out; },
    apply: (delta) => sim.applyDelta(delta).applied,
    send: (id, kind, payload) => sim.submitAction({ actorId: id, actionId: (sim.readState().lastActions?.[id]?.actionId ?? 0) + 1, kind, payload }),
    act(id, kind, payload) {
      const out = g.send(id, kind, payload);
      return out.result.accepted ? 'ok' : out.result.reason;
    },
    stand: (map) => edit((s) => { for (const [id, p] of Object.entries(map)) s.actors[id].pos = [p[0] + 0.5, p[1], p[2] + 0.5]; }),
    give: (id, item, n) => edit((s) => { const bag = s.records.inventory[id].items; bag[item] = (bag[item] ?? 0) + n; if (bag[item] <= 0) delete bag[item]; }),
    tick: (t) => edit((s) => { s.clock.tick = t; }),
    beside(personId) {
      const [x, y, z] = village.personAt(personId, sim.readState().clock.tick).pos.map(Math.floor);
      g.stand({ [ids[0]]: [x, y, z + 1], [ids[1]]: [x + 1, y, z + 1] });
    },
    talk(id, personId) { g.beside(personId); return g.act(id, 'village.talk', { personId }); },
    said: (id) => sim.readState().records.villageTalk?.[id]?.text,
    view: (id = ids[0]) => ST.storyView(CHAPTERS, sim.readState(), id, { anchor }),
    vote(id, extra = {}) {
      const v = g.view(id);
      return g.act(id, 'story.agree', { chapterId: v.chapterId, stepId: v.id, purpose: v.agree === 'encounter' ? 'riddle' : v.agree, ...extra });
    },
    deed(kind, id = ids[0]) {
      const [ox, oy, oz] = anchor('weidenhang', 'path.start');
      const at = (x, y, z) => world.getBlock(x, y, z);
      // eine freie Zelle Wiese am Hofweg, daneben Platz für die Figur
      for (let r = 2; r < 12; r++) for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) for (const dy of [0, 1, -1]) {
        const [x, y, z] = [ox + dx, oy - 1 + dy, oz + dz];
        if (at(x, y, z) !== 'block.grass' || at(x, y + 1, z) !== 'block.air' || !world.getBlock(x - 1, y, z).match(/grass|dirt|path/) || at(x - 1, y + 1, z) !== 'block.air' || at(x - 1, y + 2, z) !== 'block.air') continue;
        g.stand({ [id]: [x - 1, y + 1, z] });
        if (kind === 'farm.sow') {
          const { season } = CL.calendarOf(CL.dayOf(sim.readState()));
          const seed = CROPS.find((c) => !c.glimmer && c.seasons.includes(season)).seed;
          g.give(id, seed, 1);
          const out = g.act(id, 'farm.till', { pos: [x, y, z] });
          return out === 'ok' ? g.act(id, kind, { pos: [x, y, z], itemId: seed }) : out;
        }
        const above = [x, y + 1, z];
        if (kind === 'form.place') { g.give(id, 'block.plank', 1); return g.act(id, kind, { from: above, to: above, blockId: 'block.plank' }); }
        if (kind === 'gift.stone') return g.act(id, kind, { pos: [x, y, z], mode: 'raise' });
        return g.act(id, kind, { pos: above, mode: kind === 'gift.water' ? 'source' : 'plant' });
      }
      throw new Error('deed: keine freie Wiese');
    },
    solve() {
      const [a, b] = ids;
      const v = g.view();
      const m = v.mark;
      const step = CHAPTERS[v.chapterId].steps.find((s) => s.id === v.id);
      if (step.when?.op === 'did') return [step.when.kind === 'village.talk' ? g.talk(a, step.when.personId) : g.deed(step.when.kind)];
      if (step.when?.op === 'newDay') {
        const length = CL.dayLengthOf(sim.readState());
        g.tick(CL.tickAt(CL.dayOf(sim.readState()) + 1, 6, 0, length));
        return [g.act(a, 'story.peaceful', { enabled: sim.readState().records.storySettings?.main?.peaceful === true })];
      }
      if (step.when?.op === 'evening') {
        const now = sim.readState().clock.tick, { day, minute } = CL.timeOf(now, CL.dayLengthOf(sim.readState()));
        if (minute < 18 * 60) g.tick(CL.tickAt(day, 18, 0, CL.dayLengthOf(sim.readState())));
      }
      if (v.puzzle) return solvePuzzle(g.puzzle());
      const near = v.id === 'vereint' ? [[m[0] - 1, m[1] - 1, m[2]], [m[0] + 1, m[1] - 1, m[2]]] : [m, [m[0], m[1], m[2] + 1]];
      g.stand({ [a]: near[0], [b]: near[1] });
      if (step.when?.op === 'threadAtMark') { const t = g.act(a, 'thread.hold', { target: v.id === 'vereint' ? [m[0] - 0.02, m[1] + 0.5, m[2] + 0.5] : [m[0] + 0.5, m[1] + 0.1, m[2] + 0.5] }); if (t !== 'ok') return [`faden: ${t}`]; }
      if (v.agree === 'encounter') {
        // Runden (W2) und Handlung nach der Antwort (G10) rechnet das Wächtersystem aus play.js
        const def = GUARDIANS[step.encounter.id], strikes = [];
        const env = { system: guardians, world: () => world, blocks, physics: { moveBody, BODY, raycast }, ids, chapterId: v.chapterId, mark: m, kind: def.riddle.calm.kind,
          last: (rec) => def.fight.beide && (rec.encounter?.hits ?? 0) === step.encounter.hits - 1 };
        const run = { state: g.st, edit, strike: (id) => strikes.push(g.act(id, 'story.strike', { chapterId: v.chapterId, stepId: v.id, weapon: null })) };
        if (!v.peaceful) { winFight(run, env); return strikes; }
        const votes = g.st().records.story[v.chapterId].encounter?.calm ? ['ok'] : ids.map((id) => g.vote(id, { choice: step.encounter.answer }));
        if (votes.every((x) => x === 'ok')) actCalm(run, env);
        return votes;
      }
      return [g.vote(a), g.vote(b)];
    },
    /** Antrieb für raetsel.mjs am offenen Rätsel. */
    puzzle() {
      const v = g.view(), step = CHAPTERS[v.chapterId].steps.find((s) => s.id === v.id), solid = (p) => blocks.list[blocks.index[world.getBlock(...p)]].solid;
      return { step, ids, mark: anchor(step.mark.placeId, step.mark.anchorId), partnerMark: anchor(step.partnerMark.placeId, step.partnerMark.anchorId), rec: () => g.st().records.story[v.chapterId],
        at: (p, q) => g.stand({ [ids[0]]: p, [ids[1]]: q }), agree: (id, station) => g.vote(id, { station }), hold: (id, target) => g.act(id, 'thread.hold', { target }),
        stand: ([x, y, z]) => solid([x, y - 1, z]) && !solid([x, y, z]) && !solid([x, y + 1, z]),
        clear: (eye, to) => { const dir = to.map((n, i) => n - eye[i]), d = Math.hypot(...dir); return !raycast(world, eye, dir, d - 0.5); } };
    },
    until(chapterId, stepId) {
      for (let i = 0; i < 80; i++) {
        const v = g.view();
        if (!v || (v.chapterId === chapterId && v.id === stepId)) return v;
        const out = g.solve();
        if (out.some((x) => x !== 'ok')) throw new Error(`${v.chapterId}/${v.id}: ${out}`);
      }
      throw new Error(`${chapterId}/${stepId} nicht erreicht`);
    },
  };
  return g;
}
