// welt.mjs — baut zu jeder Szene eine Welt, in der ihr Auslöser gerade gilt. Rein: läuft in Node und in der Werkstatt. Vertrag: technik.md 17.10.
//
// sceneWorld(szene, { peaceful = true, day = 3, hour = 10, names }) → Checkpoint
//   Die Welt kennt alle Szenen (scene.meta.known) und hat alles vor dem Auslöser hinter sich. Ältere Szenen stehen als 'alt' im Gedächtnis,
//   die gesuchte fehlt dort noch. Öffnet eine Partie diese Welt, beginnt die Szene also von selbst über ihren echten Auslöser:
//     chapter+step   alle Schritte bis dahin erledigt samt ihren Folgen (Brücke gebaut, Tor offen, Gabe da), beide stehen an der Marke
//     world          frische Welt, Uhr auf dem ersten Schritt
//     region         beide stehen am ersten Anker des Gebiets (eingang, spawn.1 …), das Kapitel davor ist fertig
//     scene          Auslöser der Vorgängerin erledigt, die Vorgängerin selbst schon gesehen
//     festival       Festtag nach dem Finale, beide auf dem Marktplatz und nach ihrem gemeinsamen Moment
//     side           Nebengeschichte abgeschlossen, beide bei der Person, das Kapitel gerade geschafft, nach dem sie beginnt (G22),
//                    mit der Wahl aus when.chosen
//     build          alle vier Vorhaben stehen (G25), am Abend danach, beide am Ort der Szene
//   builds: true stellt dazu alle Dorfbauten hinein (content/people/builds.js), als wäre alles längst gebaut: Spielt eine Szene in einer alten Welt
//   oder beim Wiedersehen, stehen sie im Bild. Nur was die Szene selbst erst bringt, fehlt (ownBuild). Der Checkpoint trägt dann builtCells = [{ id, pos: [x, y, z] }…]
//     hug            zwei Schritte vor der Umarmung: Die Prüfung sendet sie selbst (gesture.show)
// playedWorld(chapterId, stepId, opts) → Checkpoint   Stand direkt nach diesem Schritt, ohne Szenen
// open(checkpoint) → { blocks, world, setting, anchors, anchor, village, sim, ids }   Welt zum Rechnen in Node

const APP = new URL('../../../../assets/js/os/store/apps/glimmer/', import.meta.url);
const load = (file) => import(new URL(file, APP).href);
const { WORLD, STORY_CHAPTERS, blockTable, storyWorld } = await load('content/catalog.js');
const { newWorld } = await load('state.js');
const { createWorld } = await load('world/chunks.js');
const { BODY, moveBody, raycast } = await load('world/collision.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { withStory, travelCells } = await load('sim/story.js');
const { createVillage, villageRules, villageFestival } = await load('sim/village.js');
const { tickAt, dayOf } = await load('sim/clock.js');
const { SIDE_END, sideStoryOf } = await load('content/people/index.js');
const { PAVILION_FROM_MARKET, VILLAGE_BUILDS, buildCells } = await load('content/people/builds.js');
const { FUNDS } = await load('content/people/wishes.js');
const { settingOf } = await load('scene/setting.js');
const { SCENES, allScenes } = await load('scene/list.js');
const { createSceneRules } = await load('sim/scenes.js');
const { DEFAULT_LOOKS } = await load('content/looks.js');
const { hashState } = await load('state.js');

const MAIN = ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale'];
const clone = (v) => JSON.parse(JSON.stringify(v));

export function open(checkpoint, { scenes = allScenes() } = {}) {
  const blocks = blockTable(), setting = settingOf(checkpoint);
  const world = createWorld({ meta: checkpoint, places: setting.places, blocks, edits: checkpoint.blockEdits });
  const { list, anchor } = setting.anchorsOf(world);
  const village = createVillage({ world, places: setting.places });
  const scene = createSceneRules({ scenes, anchor, places: setting.places });
  const sim = createSimulation({ world, state: checkpoint, physics: { BODY, moveBody, raycast }, blocks, config: { ...WORLD.config, village },
    rules: withStory({ ...baseRules, ...villageRules, ...scene.rules, 'pruefung.setzen': (ctx, { payload }) => payload }, STORY_CHAPTERS, { anchor }) });
  return { blocks, world, setting, anchors: list, anchor, village, scene, sim, ids: Object.keys(checkpoint.actors).sort((a, b) => checkpoint.actors[a].slot - checkpoint.actors[b].slot) };
}

/** Folgen eines erledigten Schritts, wie sim/story.js sie bucht: Blöcke und Gaben. */
function effects(w, chapter, step) {
  const mark = step.mark ? w.anchor(step.mark.placeId, step.mark.anchorId) : null, blocks = [], records = [];
  for (const e of step.then ?? []) {
    if (e.op === 'grant') records.push({ collection: 'ability', id: e.abilityId, value: { from: chapter.id } });
    if (!mark || !e.offsets) continue;
    for (const o of e.offsets) {
      const pos = o.map((v, i) => v + mark[i]), was = w.world.getBlock(...pos);
      if (e.op === 'openPassage' && was === e.blockId) blocks.push({ pos, blockId: 'block.air' });
      if (e.op === 'swap' && was === e.blockId) blocks.push({ pos, blockId: e.to });
      if (e.op === 'bridge' && was === 'block.air') blocks.push({ pos, blockId: e.blockId });
    }
  }
  return { blocks, records };
}

function base({ day, hour, names, peaceful, seed }) {
  const looks = clone(DEFAULT_LOOKS);
  for (const [slot, name] of Object.entries(names)) looks[slot].name = name;
  const state = newWorld({ generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), seed, name: 'Szenenprobe', looks, tick: tickAt(day, hour) });
  state.records.storySettings = { main: { peaceful } };
  for (const key of ['calendar', 'farmday', 'tradeday']) state.records[key] = { main: { day } };
  return state;
}
let counter = 0;
function put(w, out) {
  const r = w.sim.submitAction({ actorId: w.ids[0], actionId: ++counter, kind: 'pruefung.setzen', payload: { flush: true, ...out } });
  if (!r.result.accepted) throw new Error(`Prüfwelt: ${r.result.reason}`);
}
/** Beide Figuren an eine Zelle stellen, mit Platz für zwei. */
function stand(w, cell) {
  const cells = travelCells((p) => w.world.getBlock(...p), w.blocks, cell, 2);
  if (!cells) throw new Error(`Kein Platz für zwei an ${cell}`);
  put(w, { move: Object.fromEntries(w.ids.map((id, i) => [id, [cells[i][0] + 0.5, cells[i][1], cells[i][2] + 0.5]])) });
}

/** Alle Schritte bis einschließlich stepId erledigen. */
function play(w, chapterId, stepId) {
  const order = chapterId === 'folgejahr' ? [...MAIN, 'folgejahr'] : MAIN.slice(0, MAIN.indexOf(chapterId) + 1);
  let last = null;
  for (const id of order) {
    const chapter = STORY_CHAPTERS[id], done = [];
    const started = (next) => (chapter.steps.find((s) => s.id === next).when?.op === 'newDay' ? { day: dayOf(w.sim.readState()) } : {});   // wie nextRecord
    for (const step of chapter.steps) {
      if (step.next === null) break;
      done.push(step.id);
      const fx = effects(w, chapter, step);
      put(w, { blocks: fx.blocks, records: [...fx.records, { collection: 'story', id, value: { step: step.next, done: [...done], ...started(step.next) } }] });
      if (step.mark) last = step.mark;
      if (id === chapterId && step.id === stepId) return last;
    }
  }
  return last;
}
const finishAll = (w, until = 'finale') => { const c = STORY_CHAPTERS[until]; return play(w, until, c.steps.at(-2)?.id); };
/** Vorgängerkapitel eines Gebiets. */
const before = { altwald: 'prolog', spiegelsee: 'altwald', kammgebirge: 'spiegelsee', daemmermoor: 'kammgebirge', himmelsinseln: 'daemmermoor' };

/** at [Ort, Anker]: Platz der beiden, sonst die letzte Marke der Geschichte. */
export function playedWorld(chapterId, stepId, { at = null, peaceful = true, day = 3, hour = 10, seed = 20261223, names = { 1: 'Ada', 2: 'Bo' } } = {}) {
  const w = open(base({ day, hour, names, peaceful, seed }));
  const mark = chapterId ? play(w, chapterId, stepId) : null, cell = at ? w.anchor(...at) : mark && w.anchor(mark.placeId, mark.anchorId);
  if (cell) stand(w, cell);
  return clone(w.sim.readState());
}

/** Stellt einen Bau hin wie das Morgensystem der Gastgeberin → gesetzte Zellen. */
function raise(w, b, day) {
  const isSolid = (id) => w.blocks.list[w.blocks.index[id]]?.solid === true;
  const cells = buildCells(b, { origin: w.anchor(b.place, b.anchor), getBlock: w.world.getBlock, isSolid });
  put(w, { blocks: cells, records: [{ collection: 'villageBuild', id: b.id, value: { day, cells: cells.map((c) => c.pos) } }] });
  return cells.map((c) => c.pos);
}
/** Diesen Bau kündigt die Szene selbst erst an, er kommt am Morgen danach. Von den zwei Lindenplätzen steht im Spiel nur einer, hier beide. */
const ownBuild = (b, after) => !!b.when.side && b.when.side === after.side;

export function sceneWorld(scene, { scenes = allScenes(SCENES.some((s) => s.id === scene.id) ? [] : [scene]), peaceful = true, day = 3, hour = 10, seed = 20261223, names = { 1: 'Ada', 2: 'Bo' }, builds = false } = {}) {
  const byId = new Map(scenes.map((s) => [s.id, s]));
  let root = scene;
  const seen = [];
  while (root.after.scene) { seen.push(root.after.scene); root = byId.get(root.after.scene); if (!root) throw new Error(`Vorgängerin ${seen.at(-1)} fehlt`); }
  const a = root.after;
  if (a.world) { day = 1; hour = 6; }
  const state = base({ day, hour, names, peaceful, seed });
  if (a.world) state.clock.tick = 0;
  let w = open(state, { scenes });
  const at = (placeId, id) => w.anchor(placeId, id);
  if (a.chapter) { const m = play(w, a.chapter, a.step), cell = m && at(m.placeId, m.anchorId); if (cell) stand(w, cell); }
  if (a.region) {
    // Wer ein Gebiet betritt, war vorher bei der Person, die dorthin schickt (Korrekturen G4)
    if (before[a.region]) play(w, a.region === 'himmelsinseln' ? 'finale' : a.region, 'auftakt');
    const list = w.anchors.filter((x) => x.placeId === a.region);
    const cell = (list.find((x) => x.id === 'eingang') ?? list.find((x) => x.id === 'spawn.1') ?? list.find((x) => x.id === 'story-stein') ?? list[0]).pos;
    stand(w, a.region === 'himmelsinseln' ? at('himmelsinseln', 'korb-inseln') ?? cell : cell);
  }
  if (a.festival) finishAll(w);
  if (a.side) finishAll(w, sideStoryOf(a.side).opens.chapter ?? 'finale');
  if (a.festival) {
    // erster Festtag dieser Jahreszeit, zur Festzeit
    let tick = null;
    for (let d = 1; d <= 60 && tick === null; d += 1) for (const h of [18, 19, 17, 20, 12]) { const t = tickAt(d, h), f = villageFestival(t, w.sim.readState().records); if (f?.after && f.season === a.festival) { tick = t; day = d; break; } }
    if (tick === null) throw new Error(`Kein Fest im ${a.festival} gefunden`);
    const next = clone(w.sim.readState());
    next.clock.tick = tick;
    for (const key of ['calendar', 'farmday', 'tradeday']) next.records[key] = { main: { day } };
    w = open(next, { scenes });
    stand(w, w.village.marketAt());
    // Beide tragen etwas bei, danach gilt der gemeinsame Moment (G21). Ohne Faden im Bestand kommt er auch am Lichterabend sofort
    const { thread } = w.sim.readState().records.ability;
    if (thread) put(w, { records: [{ collection: 'ability', id: 'thread', value: null }] });
    for (const actorId of w.ids) {
      const { result } = w.sim.submitAction({ actorId, actionId: ++counter, kind: 'village.festival', payload: {} });
      if (!result.accepted) throw new Error(`Prüfwelt, Fest: ${result.reason}`);
    }
    if (thread) put(w, { records: [{ collection: 'ability', id: 'thread', value: thread }] });
  }
  if (a.side) {
    const story = sideStoryOf(a.side), chosen = [scene.when?.chosen].flat().filter(Boolean).map((ref) => ref.split('/')).find(([id]) => id === a.side)?.[1];
    put(w, { records: [{ collection: 'sideStory', id: a.side, value: { step: SIDE_END, done: story.steps.map((s) => s.id), ...(chosen ? { choice: chosen } : {}), reward: { ...story.reward, by: w.ids[0], day } } }] });
    const person = w.village.personAt(a.side, w.sim.readState().clock.tick, w.sim.readState().records);
    stand(w, person ? person.pos.map(Math.floor) : at('lindhain', 'market'));
  }
  if (a.build) {
    finishAll(w);
    const next = clone(w.sim.readState());
    next.clock.tick = tickAt(day, 19);
    w = open(next, { scenes });
    for (const b of VILLAGE_BUILDS.filter((x) => x.when.fund)) raise(w, b, day);
    put(w, { records: [{ collection: 'villageWish', id: 'main', value: { n: 22, open: [], done: 20, day, last: {} } }, { collection: 'villageFund', id: 'main', value: { coins: 0, done: Object.fromEntries(FUNDS.map((f, i) => [f.id, Math.max(0, day - 4 + i)])) } }] });
    stand(w, at('lindhain', 'market').map((v, i) => v + PAVILION_FROM_MARKET[i]));
  }
  const built = builds ? VILLAGE_BUILDS.filter((b) => !ownBuild(b, a) && !w.sim.readState().records.villageBuild?.[b.id]).flatMap((b) => raise(w, b, day).map((pos) => ({ id: b.id, pos }))) : [];
  const out = clone(w.sim.readState());
  // Alles andere, was schon gilt, ist alt. Die Vorgängerinnen sind gespielt, die gesuchte Szene steht noch aus.
  const records = out.records, view = { ...out, bounds: out.bounds };
  records.sceneSeen = {};
  for (const s of scenes) if (s.id !== scene.id && !seen.includes(s.id) && (w.scene.holds(s, view, w.village) || w.scene.past(s, view, records.sceneSeen))) records.sceneSeen[s.id] = { day, how: 'alt' };
  for (const id of seen) records.sceneSeen[id] = { day, how: 'gespielt' };
  records.scene = { meta: { run: 0, known: scenes.map((s) => s.id).sort() } };
  out.lastActions = {};
  out.rev = 0;
  if (builds) Object.defineProperty(out, 'builtCells', { value: built, enumerable: false });
  return out;
}
export { hashState };
