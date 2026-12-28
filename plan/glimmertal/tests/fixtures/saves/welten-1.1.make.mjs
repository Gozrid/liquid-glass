// welten-1.1.make.mjs — erzeugt die Musterwelten der ausgelieferten Fassung 1.1 (Protokoll 10, Inhaltsstand 5) mit deren eigenem Code.
//
//   node plan/glimmertal/tests/fixtures/saves/welten-1.1.make.mjs            vergleicht mit den abgelegten Dateien, schreibt nichts
//   node plan/glimmertal/tests/fixtures/saves/welten-1.1.make.mjs schreiben  legt sie neu ab
//
// Der Code kommt mit `git archive` aus dem Commit unten in einen eigenen Ordner unter dem Temporärverzeichnis, nie aus der Arbeitskopie.
// Gespielt wird über die echten Regeln und Systeme der Partie von 1.1, jede Aktion muss angenommen werden. Drei Abkürzungen: Figuren
// werden neben ihr Ziel gestellt statt gelaufen (stelle), Material wird mitgebracht (gib), und die Uhr springt (morgen, um).
// Kennungen und Startwerte sind fest, deshalb ergibt jeder Lauf dieselben Bytes.
//
// frueh   Tag 3, Prolog steht auf glimmerfaden: Beete, Truhe, Bauvorschläge, erste Bestellung, Heddas Auftrag angenommen
// mitte   Kampf statt friedlich: Altwald geschafft, Schleusenwächter einmal getroffen. Eigene Blöcke auf dem Marktplatz (Brunnen, G15)
//         und vor dem Rathaus (Bank, G14), eine Figur steht dort, wo der Stamm des Leuchtbaums wächst (P2)
// weit    Folgejahr, Winter: alle Kapitel, Gaben und Aufträge, sechs Nebengeschichten, großer Hof, Tiere, Bienen, Fässer, Wildnis,
//         Blaupause, ein Haus am Fuß des Leuchtbaums, ein abgebauter Trog mit Tieren

import { registerHooks } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const COMMIT = '9709e0c24f6a772289c86049faaab72cb1a91fed';
const HERE = import.meta.dirname;
const ROOT = path.resolve(HERE, '../../../../..');
const WRITE = process.argv[2] === 'schreiben';

// ---------- Code von 1.1 ----------
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'glimmertal-1.1-'));
process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
execFileSync('tar', ['-xf', '-'], { cwd: dir, input: execFileSync('git', ['archive', COMMIT, '--', 'assets/js'], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 }) });
const js = (src) => `data:text/javascript,${encodeURIComponent(src)}`;
const STUBS = {
  '/assets/js/core/util.js': js("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };"),
  '/assets/js/os/kit.js': js('export const style = () => {};'),
};
registerHooks({ resolve(spec, ctx, next) {
  const out = next(spec, ctx);
  for (const [end, url] of Object.entries(STUBS)) if (out.url.endsWith(end)) return { url, format: 'module', shortCircuit: true };
  return out;
} });
const im = (rel) => import(pathToFileURL(path.join(dir, 'assets/js/os/store/apps/glimmer', rel)).href);
const { VERSIONS } = await im('versions.js');
if (VERSIONS.app !== '1.1' || VERSIONS.protocol !== 10) throw new Error(`Der Commit trägt Fassung ${VERSIONS.app}, erwartet 1.1`);
const CAT = await im('content/catalog.js'), ST = await im('sim/story.js'), V = await im('sim/village.js'), C = await im('sim/clock.js');
const A = await im('sim/actions.js'), B = await im('sim/building.js'), F = await im('sim/farm.js'), K = await im('sim/crafting.js'), T = await im('sim/trade.js');
const W = await im('sim/wild.js'), CR = await im('sim/creatures.js'), TH = await im('sim/thread.js'), M = await im('sim/map.js'), SC = await im('sim/scenes.js');
const { newWorld, hashState } = await im('state.js');
const { createWorld } = await im('world/chunks.js');
const { terrainHeight, wildSites, generatedWater } = await im('world/terrain.js');
const { moveBody, BODY, raycast } = await im('world/collision.js');
const { createWater, sourcesOf } = await im('sim/water.js');
const { settingOf } = await im('scene/setting.js');
const { allScenes } = await im('scene/list.js');
const { encodeWorld, decodeWorld } = await im('save/codec.js');
const { contentOf } = await im('save/migrations.js');
const { validatePlace } = await im('place-format.js');
const { DEFAULT_LOOKS } = await im('content/looks.js');
const { PEOPLE, sideStoryOf } = await im('content/people/index.js');
const { knownItem } = await im('content/items.js');

const blocks = CAT.blockTable();
const RULES = { ...A.baseRules, ...A.formRules, ...A.giftRules, ...B.blueprintRules, ...W.wildRules, ...F.farmRules, ...K.craftRules, ...T.tradeRules, ...T.chestRules,
  ...T.shopRules, ...V.villageRules, ...CR.combatRules, ...TH.reviveRules, ...F.farmExtraRules, ...M.mapRules };
const plain = (v) => JSON.parse(JSON.stringify(v));
const add = (p, q) => p.map((n, i) => n + q[i]);

function neueWelt(seed, name, dayLength) {
  let n = seed;
  const real = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(crypto), 'getRandomValues');
  Object.defineProperty(crypto, 'getRandomValues', { configurable: true, value: (list) => { for (let i = 0; i < list.length; i++) list[i] = n = (Math.imul(n, 1103515245) + 12345) >>> 7; return list; } });
  try {
    return C.applyDayLength(newWorld({ seed, generator: CAT.WORLD.storyGenerator, bounds: CAT.WORLD.bounds, ...CAT.storyWorld(), name, looks: DEFAULT_LOOKS }), dayLength);
  } finally {
    delete crypto.getRandomValues;
    if (!real) throw new Error('crypto.getRandomValues fehlt');
  }
}

/** Eine Partie wie in play.js von 1.1: dieselben Orte, Regeln und Systeme, die Gastgeberin rechnet. */
function partie(seed, name, dayLength) {
  let state = neueWelt(seed, name, dayLength);
  const [a, b] = Object.values(state.actors).sort((p, q) => p.slot - q.slot).map(({ id }) => id);
  let world, sim, water, anchor, village, places;
  const st = () => sim.readState();
  const time = () => C.clockFor(dayLength);

  function open(change = () => {}) {
    if (sim) { state = plain(st()); }
    change(state);
    const setting = settingOf(state);
    places = setting.places;
    const meta = { seed: state.seed, generator: state.generator, bounds: state.bounds };
    world = createWorld({ meta, places, blocks, edits: state.blockEdits });
    const { list: anchors, anchor: find } = setting.anchorsOf(world);
    anchor = find;
    village = V.createVillage({ world, places, records: () => sim?.readState().records ?? state.records });
    water = createWater({ world, blocks, sources: [...sourcesOf({ world, places, edits: state.blockEdits }),
      ...generatedWater(meta).filter((pos) => world.getBlock(...pos) === 'block.water')] });
    water.settle();
    const scenes = SC.createSceneRules({ scenes: allScenes(), anchor, places });
    sim = A.createSimulation({ world, state, blocks, water, physics: { moveBody, BODY, raycast },
      config: { ...CAT.WORLD.config, village, hives: F.hiveSites(places), creatures: CR.creatureConfig({ places, anchors }) },
      rules: ST.withStory({ ...RULES, ...scenes.rules }, { ...CAT.CHAPTERS, ...CAT.STORY_CHAPTERS }, { anchor }),
      systems: [C.daySystem, CR.createCreatureSystem(), F.farmSystem, T.tradeSystem, M.createMapSystem({ places }), V.friendshipSystem] });
    g.scenes = scenes;
  }
  function versuch(id, kind, payload = {}) {
    const out = sim.submitAction({ actorId: id, actionId: (st().lastActions?.[id]?.actionId ?? 0) + 1, kind, payload });
    if (out.delta?.blocks.length) { water.changed(out.delta.blocks); water.settle(); village.changed(out.delta.blocks); }
    return out.result.accepted ? 'ok' : out.result.reason;
  }
  const g = {
    a, b, st, versuch,
    get world() { return world; },
    get village() { return village; },
    anchor: (p, id) => anchor(p, id),
    tu(id, kind, payload) {
      const why = versuch(id, kind, payload);
      if (why !== 'ok') throw new Error(`${name}: ${kind} ${JSON.stringify(payload)} abgelehnt (${why}), Figur bei ${st().actors[id].pos}`);
    },
    stelle: (map) => open((s) => { for (const [id, p] of Object.entries(map)) s.actors[id].pos = [p[0] + 0.5, p[1], p[2] + 0.5]; }),
    /** Mitgebrachtes Material. */
    gib: (id, items) => open((s) => { const bag = s.records.inventory[id].items; for (const [k, n] of Object.entries(items)) { if (!knownItem(blocks, k)) throw new Error('unbekannt: ' + k); bag[k] = (bag[k] ?? 0) + n; } }),
    muenzen: (n) => open((s) => { s.records.purse.main.coins += n; }),
    kraft: () => open((s) => { for (const id of [a, b]) s.records.energy = { ...s.records.energy, [id]: { ...C.energyOf(s, id), value: C.energyOf(s, id).max } }; }),
    /** Schritte rechnen und die Uhr in den bestätigten Stand übernehmen. */
    schritt: (n = 1) => { for (let i = 0; i < n; i++) sim.step(1 / 20, {}); sim.flush(); },
    tag: () => time().timeOf(st().clock.tick).day,
    /** Uhr auf eine Stunde des laufenden oder eines späteren Tages. */
    um(hour, day = g.tag()) { sim.setClock(time().tickAt(day, hour)); g.schritt(); },
    morgen(n = 1) { for (let i = 0; i < n; i++) { sim.setClock(time().tickAt(g.tag() + 1, 6)); g.schritt(3); } },
    /** Beide schlafen am Hof, der nächste Morgen beginnt. */
    schlaf() {
      const beds = ['bed.1', 'bed.2'].map((id) => { const p = anchor('weidenhang', id); for (const d of [[-1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, -1]]) if (world.getBlock(...add(p, d)) === 'block.bed') return { p, bed: add(p, d) }; throw new Error('Bett fehlt'); });
      if (time().timeOf(st().clock.tick).minute < 20 * 60) g.um(20);
      g.stelle({ [a]: beds[0].p, [b]: beds[1].p });
      g.tu(a, 'rest.start', { pos: beds[0].bed });
      g.tu(b, 'rest.start', { pos: beds[1].bed });
      g.schritt(3);
    },
    /** Neben eine Zelle auf Hofhöhe stellen und handeln. */
    bei(id, pos, kind, payload) { g.stelle({ [id]: [pos[0], pos[1] + 1, pos[2] + 1] }); g.tu(id, kind, payload ?? { pos }); },
    /** Der Händler ist nur an Markttagen im Dorf. */
    da: (personId) => Boolean(village.personAt(personId, st().clock.tick)),
    zu(personId, both = true) {
      const c = village.personAt(personId, st().clock.tick).pos.map(Math.floor);
      g.stelle({ [a]: [c[0], c[1], c[2] + 1], [b]: both ? [c[0] + 1, c[1], c[2] + 1] : [c[0] + 30, c[1] + 12, c[2]] });
    },
    view: () => ST.storyView(CAT.STORY_CHAPTERS, st(), a, { anchor }),
    stimme(id, extra = {}) { const v = g.view(); g.tu(id, 'story.agree', { chapterId: v.chapterId, stepId: v.id, purpose: v.agree === 'encounter' ? 'riddle' : v.agree, ...extra }); },
    /** Den laufenden Kapitelschritt zu zweit erledigen. */
    loese() {
      const v = g.view(), m = v.mark, key = { chapterId: v.chapterId, stepId: v.id };
      const step = CAT.STORY_CHAPTERS[v.chapterId].steps.find((s) => s.id === v.id);
      if (v.agree === 'stations') { g.stelle({ [a]: m, [b]: v.partnerMark }); g.stimme(a, { station: 'mark' }); g.stimme(b, { station: 'partnerMark' }); return; }
      const high = v.chapterId === 'finale' && ['vereint', 'gabe', 'abspann'].includes(v.id);
      g.stelle(high ? { [a]: add(m, [-1, -1, 0]), [b]: add(m, [1, -1, 0]) } : { [a]: m, [b]: add(m, [0, 0, 1]) });
      if (step.when?.op === 'threadAtMark') g.tu(a, 'thread.hold', { target: [m[0] + 0.5, m[1] + 0.1, m[2] + 0.5] });
      if (v.agree === 'encounter' && !v.peaceful) { for (let i = 0; i < step.encounter.hits; i++) g.tu(i % 2 ? b : a, 'story.strike', key); return; }
      const extra = v.agree === 'encounter' ? { choice: step.encounter.answer } : {};
      g.stimme(a, extra); g.stimme(b, extra);
      if (st().records.thread?.[a]) g.versuch(a, 'thread.release');
    },
    bis(chapterId, stepId) {
      for (let i = 0; i < 60; i++) { const v = g.view(); if (v.chapterId === chapterId && v.id === stepId) return; g.loese(); g.szenen(); }
      throw new Error(`${name}: ${chapterId}/${stepId} nicht erreicht`);
    },
    /** Fällige Szenen beginnen und zu zweit überspringen, wie es die Partie tut. */
    szenen() {
      g.versuch(a, 'scene.sync');
      for (let i = 0; i < 8; i++) {
        const id = g.scenes.due(st(), village);
        if (!id) return;
        g.tu(a, 'scene.start', { sceneId: id, who: [a, b] });
        const run = st().records.scene.main?.run;
        if (run === undefined) continue;
        g.tu(a, 'scene.skip', { run, on: true });
        if (st().records.scene.main) g.tu(b, 'scene.skip', { run, on: true });
      }
    },
    auftrag(person) {
      const { request } = person.quest;
      g.zu(person.id);
      g.tu(a, 'village.quest.accept', { personId: person.id });
      g.gib(b, { [request.itemId]: request.count });
      g.tu(b, 'village.quest.complete', { personId: person.id });
    },
    /** Freie Grasflächen auf dem Hofplateau, nach z und x. */
    wiese() {
      const out = [];
      for (let z = -27; z <= 27; z++) for (let x = -27; x <= 27; x++) {
        if (x * x + z * z >= 27 * 27 || world.getBlock(x, 19, z) !== 'block.grass') continue;
        if ([20, 21, 22].every((y) => [-1, 0, 1].every((d) => world.getBlock(x + d, y, z) === 'block.air' && world.getBlock(x, y, z + d) === 'block.air'))) out.push([x, 19, z]);
      }
      return out;
    },
    /** n Felder in einer Reihe nach Osten, davor (Süden) freie Fläche zum Stehen. */
    reihe(n, skip = () => false) {
      const free = new Set(g.wiese().map((p) => p.join()));
      for (const key of free) {
        const [x, y, z] = key.split(',').map(Number);
        if (Array.from({ length: n + 2 }, (_, i) => i - 1).every((i) => [-1, 0, 1].every((d) => free.has([x + i, y, z + d].join()) && !skip([x + i, y, z + d])))) return Array.from({ length: n }, (_, i) => [x + i, y, z]);
      }
      throw new Error(`${name}: keine Reihe aus ${n} freien Feldern`);
    },
    beet(pos, seed, { giessen = true } = {}) {
      g.stelle({ [a]: add(pos, [0, 1, 1]) });
      g.tu(a, 'farm.till', { pos });
      if (seed) g.tu(a, 'farm.sow', { pos, itemId: seed });
      if (giessen) g.giesse(pos);
    },
    /** a gießt; ist die Kanne leer, füllt a sie vorher am Bach. Bei Regen ist das Feld schon nass (not_needed). */
    giesse(pos) {
      const steh = () => g.stelle({ [a]: add(pos, [0, 1, 1]) });
      steh();
      let why = g.versuch(a, 'farm.water', { pos });
      if (why === 'no_water') { g.kanne(); steh(); why = g.versuch(a, 'farm.water', { pos }); }
      if (!['ok', 'not_needed', 'not_soil'].includes(why)) throw new Error(`${name}: gießen bei ${pos} abgelehnt (${why})`);
    },
    kanne() {
      const [x, y, z] = anchor('weidenhang', 'brook');
      g.stelle({ [a]: [x, y, z] });
      for (let dy = 1; dy >= -2; dy--) for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (g.versuch(a, 'can.fill', { pos: [x + dx, y + dy, z + dz] }) === 'ok') return;
      throw new Error(`${name}: am Bach ist kein Wasser`);
    },
    /** Oberster fester Block unter den Himmelsinseln, auch auf Bäumen und Dächern. */
    boden: (x, z) => { let y = terrainHeight(state, x, z); while (blocks.list[world.getIndex(x, y + 1, z)].solid && y < 40) y++; return y; },
  };
  open();
  g.versuch(a, 'scene.sync');
  return g;
}

// ---------------------------------------------------------------------------
function frueh() {
  const g = partie(20261224, 'Früher Abend', 14); const { a, b } = g;
  g.bis('prolog', 'glimmerfaden');
  g.gib(a, { 'block.chest': 1, 'item.seed.carrot': 6, 'item.seed.potato': 2 });
  g.gib(b, { 'block.fence': 4 });
  const beete = g.reihe(6);
  beete.slice(0, 4).forEach((p, i) => g.beet(p, i < 3 ? 'item.seed.carrot' : 'item.seed.potato'));
  g.beet(beete[4], null, { giessen: false });                              // gehackt, leer
  // Der Anfang einer Hütte: vier Wände begonnen, ein Fenster aus Vorschlägen
  const bau = g.reihe(5, (p) => beete.some((q) => Math.abs(q[2] - p[2]) < 4));
  g.stelle({ [a]: add(bau[2], [0, 1, 1]), [b]: add(bau[4], [1, 1, 1]) });
  for (const [i, p] of bau.slice(0, 4).entries()) for (const y of i % 3 ? [1] : [1, 2]) g.tu(a, 'block.set', { pos: add(p, [0, y, 0]), blockId: 'block.plank' });
  g.tu(b, 'ghost.set', { pos: add(bau[1], [0, 2, 0]), blockId: 'block.plank' });
  g.tu(b, 'ghost.set', { pos: add(bau[2], [0, 2, 0]), blockId: 'block.plank' });
  g.tu(a, 'ghost.set', { pos: add(bau[4], [0, 1, 0]), blockId: 'block.stone' });
  const truhe = add(bau[2], [0, 1, 2]);
  g.stelle({ [a]: add(truhe, [0, 0, 1]) });
  g.tu(a, 'block.set', { pos: truhe, blockId: 'block.chest' });
  g.tu(a, 'chest.put', { pos: truhe, itemId: 'block.stone', count: 5 });
  g.tu(a, 'map.mark', { pos: truhe, name: 'Unsere erste Truhe' });
  g.um(12);
  g.zu('hedda'); g.tu(b, 'village.quest.accept', { personId: 'hedda' });
  g.zu('pim'); g.tu(b, 'village.talk', { personId: 'pim' });
  const kiste = add(g.anchor('weidenhang', 'crate'), [0, 0, -1]);
  g.stelle({ [b]: g.anchor('weidenhang', 'crate') });
  g.tu(b, 'order.place', { pos: kiste, itemId: 'item.seed.lettuce', count: 2 });
  g.schlaf(); g.szenen();
  g.stelle({ [b]: g.anchor('weidenhang', 'crate') });
  g.tu(b, 'order.place', { pos: kiste, itemId: 'item.seed.potato', count: 1 });
  g.schlaf(); g.szenen();
  // Eine hat am Glimmerfaden schon zugestimmt, die andere steht noch am Beet
  const m = g.view().mark;
  g.stelle({ [a]: m, [b]: add(beete[5], [0, 1, 0]) });
  g.stimme(a);
  return g;
}

// ---------------------------------------------------------------------------
function mitte() {
  const g = partie(4711, 'Zwischen Wald und See', 10); const { a, b } = g;
  g.gib(a, { 'block.plank': 40, 'item.seed.marigold': 6, 'item.cloth': 1, 'item.animal.chicken': 2, 'item.feed': 12 });
  g.gib(b, { 'block.plank': 30, 'item.weapon.sword.copper': 1, 'item.weapon.staff': 1, 'block.ore_copper': 4 });
  g.bis('prolog', 'ankunft');
  g.um(12); g.auftrag(PEOPLE.find((p) => p.id === 'hedda')); g.szenen();
  g.tu(a, 'story.peaceful', { enabled: false });
  g.schlaf(); g.szenen();
  // Eigene Blöcke im Dorf: einer auf der Fläche des Brunnens (lokal 23/18), einer auf der Bank vor dem Rathaus (lokal 3/21)
  const dorf = CAT.WORLD.places.find((p) => p.placeId === 'lindhain').origin;
  for (const [x, z] of [[23, 18], [3, 21]]) { const pos = add(dorf, [x, 8, z]); g.stelle({ [a]: add(pos, [0, 0, 1]) }); g.tu(a, 'block.set', { pos, blockId: 'block.lantern' }); }
  // Zwei Hühner am Trog des Hofs
  const trog = add(g.anchor('weidenhang', 'trough'), [0, 0, -1]);
  g.stelle({ [a]: g.anchor('weidenhang', 'trough') });
  g.tu(a, 'animal.place', { pos: trog, itemId: 'item.animal.chicken' });
  g.tu(a, 'animal.place', { pos: trog, itemId: 'item.animal.chicken' });
  g.tu(a, 'animal.feed', { pos: trog });
  g.bis('spiegelsee', 'waechter');
  g.schlaf(); g.szenen();
  const v = g.view();
  g.stelle({ [a]: v.mark, [b]: add(v.mark, [0, 0, 1]) });
  g.tu(a, 'story.strike', { chapterId: 'spiegelsee', stepId: 'waechter' });
  // Der nächste Stamm wächst um (62, −54): b steht genau dort
  g.stelle({ [b]: [62, g.boden(62, -54) + 1, -54] });
  g.tu(b, 'map.mark', { pos: [62, g.boden(62, -54) + 1, -54], name: 'Schöne Lichtung' });
  g.schritt(2);
  return g;
}

// ---------------------------------------------------------------------------
function weit() {
  const g = partie(20270101, 'Ein Jahr in Lindhain', 20); const { a, b } = g;
  g.gib(a, { 'block.plank': 160, 'block.stone': 60, 'item.cloth': 6, 'block.ore_glimmer': 4, 'item.tool.can.iron': 1, 'item.tool.hoe.iron': 1, 'item.tool.pick.iron': 1, 'item.seed.apple': 2,
    'item.seed.cherry': 1, 'item.seed.marigold': 6, 'item.seed.sunflower': 3, 'item.feed': 60, 'item.fertilizer': 3, 'block.fence': 12 });
  g.gib(b, { 'block.plank': 80, 'block.stone': 40, 'item.weapon.lantern': 1, 'item.weapon.sling': 1, 'item.weapon.staff': 2, 'item.animal.cow': 2, 'item.animal.goat': 1, 'item.animal.sheep': 1,
    'item.animal.chicken': 2, 'block.hive': 5, 'block.barrel': 3, 'block.trough': 1, 'block.chest': 2, 'item.milk.cow': 6, 'item.crop.cabbage': 4, 'item.wear.halstuch': 1 });
  g.muenzen(2400);
  g.tu(a, 'story.peaceful', { enabled: true });
  g.bis('prolog', 'ankunft');
  g.um(12);
  const auftraege = () => { for (const p of PEOPLE) if (g.da(p.id) && !g.st().records.villageQuest?.[p.id]) { g.auftrag(p); g.szenen(); } };
  auftraege();

  // ---- Hof: Obstbäume, Blumen, Tiere, Bienen ----
  const garten = g.reihe(9);
  garten.slice(0, 3).forEach((p, i) => g.beet(p, i < 2 ? 'item.seed.apple' : 'item.seed.cherry'));
  garten.slice(3, 9).forEach((p) => g.beet(p, 'item.seed.marigold'));
  const nah = (list, d) => (p) => list.some((q) => Math.abs(q[2] - p[2]) < d && Math.abs(q[0] - p[0]) < 12);
  const imkerei = g.reihe(5, (p) => nah(garten, 2)(p) || !garten.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 9));
  g.stelle({ [b]: add(imkerei[2], [0, 1, 1]) });
  for (const p of imkerei) g.tu(b, 'block.set', { pos: add(p, [0, 1, 0]), blockId: 'block.hive' });
  const werk = g.reihe(8, (p) => nah([...garten, ...imkerei], 3)(p));
  const auf = (i) => add(werk[i], [0, 1, 0]);
  g.stelle({ [b]: add(werk[3], [0, 1, 1]) });
  g.tu(b, 'block.set', { pos: auf(1), blockId: 'block.barrel' });
  g.tu(b, 'block.set', { pos: auf(2), blockId: 'block.barrel' });
  g.tu(b, 'block.set', { pos: auf(3), blockId: 'block.barrel' });
  g.tu(b, 'block.set', { pos: auf(4), blockId: 'block.chest' });
  g.tu(b, 'block.set', { pos: auf(6), blockId: 'block.trough' });
  g.tu(b, 'craft.start', { pos: auf(1), recipeId: 'recipe.food.mountain_cheese' });
  g.tu(b, 'chest.put', { pos: auf(4), itemId: 'block.stone', count: 12 });
  g.tu(b, 'chest.put', { pos: auf(4), itemId: 'item.weapon.staff', count: 1 });
  const trog = add(g.anchor('weidenhang', 'trough'), [0, 0, -1]);
  g.stelle({ [b]: g.anchor('weidenhang', 'trough') });
  for (const kind of ['cow', 'goat', 'sheep']) g.tu(b, 'animal.place', { pos: trog, itemId: `item.animal.${kind}` });
  g.stelle({ [b]: add(werk[6], [0, 1, 1]), [a]: add(werk[5], [0, 1, 1]) });
  for (const kind of ['cow', 'chicken', 'chicken']) g.tu(b, 'animal.place', { pos: auf(6), itemId: `item.animal.${kind}` });
  const fuettern = () => { for (const p of [trog, auf(6)]) { if (g.world.getBlock(...p) !== 'block.trough') continue; g.stelle({ [a]: add(p, [0, 0, 1]) }); g.gib(a, { 'item.feed': 40 }); g.versuch(a, 'animal.feed', { pos: p }); } };
  const giessen = () => { for (const p of garten) g.giesse(p); };
  const tag = (n = 1) => { for (let i = 0; i < n; i++) { g.kraft(); fuettern(); giessen(); g.schlaf(); g.szenen(); } };
  tag(2);

  // ---- Geschichte bis zum Abspann, dazwischen Alltag ----
  g.bis('spiegelsee', 'start'); tag();
  const m0 = g.view().mark, neu = add(m0, [2, 0, 0]);                       // den Story-Stein gemeinsam versetzen, wo Platz ist
  if (g.world.getBlock(...neu) === 'block.air' && blocks.list[g.world.getIndex(neu[0], neu[1] - 1, neu[2])].solid) {
    g.stelle({ [a]: m0, [b]: add(m0, [0, 0, 1]) });
    if (g.versuch(a, 'story.agree', { chapterId: 'spiegelsee', stepId: 'start', purpose: 'relocate', target: neu }) === 'ok') g.versuch(b, 'story.agree', { chapterId: 'spiegelsee', stepId: 'start', purpose: 'relocate', target: neu });
  }
  g.bis('kammgebirge', 'start'); tag();
  g.bis('daemmermoor', 'start'); tag();
  g.bis('finale', 'start'); tag();
  g.bis('folgejahr', 'jahr');

  // ---- Gaben, Bauen, Blaupause ----
  const haus = g.reihe(7, (p) => nah([...garten, ...imkerei, ...werk], 4)(p));
  const h = (x, y, z) => add(haus[0], [x, y + 1, z]);
  g.stelle({ [a]: h(3, 0, 2), [b]: h(5, 0, 2) });
  g.tu(a, 'form.place', { from: h(0, 0, 0), to: h(3, 1, 0), blockId: 'block.plank' });
  g.tu(b, 'gift.stone', { pos: h(6, -1, 1), mode: 'raise' });
  g.tu(b, 'gift.light', { pos: h(5, 0, 0), mode: 'plant' });
  g.tu(b, 'ghost.set', { pos: h(4, 1, 1), blockId: 'block.stone' });
  g.tu(b, 'ghost.set', { pos: h(4, 2, 1), blockId: 'block.stone' });
  g.tu(a, 'blueprint.copy', { from: h(0, 0, 0), to: h(3, 1, 0), name: 'Gartenwand' });
  // Haus am Fuß des Leuchtbaums, dessen Stamm später um (62, −54) in den Boden wächst (P2)
  const fuss = g.boden(60, -54) + 1;
  g.stelle({ [a]: [58, g.boden(58, -52) + 1, -52] });
  for (const [x, dy, z] of [[60, 0, -54], [60, 1, -54], [60, 0, -53], [60, 1, -53], [60, 2, -54]]) if (g.world.getBlock(x, fuss + dy, z) === 'block.air') g.tu(a, 'block.set', { pos: [x, fuss + dy, z], blockId: 'block.plank' });

  // ---- Wildnis ----
  const sites = wildSites(g.st());
  const near = (blockId, max) => {
    const out = [];
    for (const ruin of sites.ruins) for (let x = ruin.x - 8; x <= ruin.x + 8; x++) for (let z = ruin.z - 8; z <= ruin.z + 8; z++) for (let y = 1; y < 60; y++) if (g.world.inBounds(x, y, z) && g.world.getBlock(x, y, z) === blockId) out.push([x, y, z]);
    return [...new Map(out.map((p) => [p.join(), p])).values()].slice(0, max);
  };
  const luft = (p) => { for (const d of [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 0, -1], [0, 1, 0]]) if (g.world.getBlock(...add(p, d)) === 'block.air' && g.world.getBlock(...add(p, add(d, [0, 1, 0]))) === 'block.air') return add(p, d); return add(p, [0, 1, 0]); };
  const kisten = near('block.former_cache', 9);
  kisten.slice(0, Math.max(1, kisten.length - 1)).forEach((p, i) => { g.stelle({ [i % 2 ? b : a]: luft(p) }); g.tu(i % 2 ? b : a, 'cache.open', { pos: p }); });
  near('block.inscription', 3).forEach((p) => { g.stelle({ [a]: luft(p) }); g.tu(a, 'lore.read', { pos: p }); });
  if (kisten[0]) g.tu(a, 'map.mark', { pos: kisten[0], name: 'Ruine mit Kiste' });

  // ---- Durchs Jahr: Feste, Freundschaft, Nebengeschichten ----
  const FERTIG = ['pim', 'jorin', 'ole', 'brannik', 'hedda', 'gerda'];
  const nebenan = (id, bisEnde) => {
    for (let i = 0; i < 6; i++) {
      const v = V.villageSideStory(g.st(), id);
      if (v?.stage !== 'active') return;
      g.zu(id);
      if (v.step.kind === 'bring') g.gib(a, { [v.step.request.itemId]: v.step.request.count });
      g.tu(a, 'village.side', { personId: id, stepId: v.step.id });
      if (!bisEnde) return;
    }
  };
  const feste = [12, 26, 40];
  while (g.tag() < 45) {
    const day = g.tag();
    g.um(12);
    for (const person of PEOPLE.slice(day % 4 * 3, day % 4 * 3 + 3)) if (g.da(person.id)) { g.zu(person.id); g.tu(day % 2 ? a : b, 'village.talk', { personId: person.id }); }
    auftraege();
    if (feste.includes(day)) { const p = g.village.marketAt(); g.stelle({ [a]: p, [b]: add(p, [1, 0, 0]) }); g.tu(a, 'village.festival'); g.szenen(); }
    if (day === 20) FERTIG.slice(0, 3).forEach((id) => nebenan(id, true));
    if (day === 30) FERTIG.slice(3).forEach((id) => nebenan(id, true));
    if (day === 34) { nebenan('mira', false); nebenan('rosweth', false); }
    if (day === 41) { g.kraft(); g.gib(b, { 'item.crop.cabbage': 2 }); }
    tag();
  }

  // ---- Letzte Woche: Winterbeete, Glimmerwesen, und alles offen, was eine Welt offen haben kann ----
  const winter = g.reihe(6, (p) => nah([...garten, ...imkerei, ...werk, ...haus], 3)(p));
  g.gib(a, { 'item.seed.glimmerberry': 3, 'item.seed.snowdrop': 2, 'item.crop.glimmerberry': 2 });
  g.kraft();
  winter.forEach((p, i) => (i < 5 ? g.beet(p, i < 3 ? 'item.seed.glimmerberry' : 'item.seed.snowdrop') : g.beet(p, null, { giessen: false })));
  for (let i = 0; i < 7; i++) { g.kraft(); winter.slice(0, 5).forEach(g.giesse); tag(); }
  g.um(21);
  g.stelle({ [a]: add(winter[1], [0, 1, 1]) });
  g.tu(a, 'pet.adopt', { pos: winter[1] });
  tag();
  g.um(12);
  g.stelle({ [b]: add(werk[3], [0, 1, 1]) });
  g.gib(b, { 'item.crop.cabbage': 2 });
  g.tu(b, 'craft.start', { pos: auf(2), recipeId: 'recipe.food.sauerkraut' });         // läuft; im ersten Fass liegt fertiger Bergkäse
  g.stelle({ [b]: add(werk[6], [0, 1, 1]) });
  g.tu(b, 'block.remove', { pos: auf(6) });                                             // Trog weg, die Tiere darin bleiben (G11)
  const kiste = add(g.anchor('weidenhang', 'crate'), [0, 0, -1]);
  g.gib(b, { 'item.weapon.staff': 1, 'item.honey': 3 });
  g.stelle({ [b]: g.anchor('weidenhang', 'crate') });
  g.tu(b, 'ship.put', { pos: kiste, itemId: 'item.honey', count: 2 });
  g.tu(b, 'ship.put', { pos: kiste, itemId: 'item.weapon.staff', count: 1 });            // Waffen kauft 1.1 noch an (H1)
  g.tu(b, 'order.place', { pos: kiste, itemId: 'item.seed.carrot', count: 3 });
  g.stelle({ [a]: h(5, 0, 3) });
  g.tu(a, 'gift.stone', { pos: h(5, -1, 1), mode: 'lower' });
  g.tu(a, 'gift.water', { pos: h(5, -1, 1), mode: 'source' });                          // eigener kleiner Teich
  g.tu(b, 'look.set', { look: { ...g.st().records.look[b], extra: 'halstuch', name: 'Bo' } });
  g.tu(a, 'look.set', { look: { ...g.st().records.look[a], name: 'Alma' } });
  return g;
}

// ---------------------------------------------------------------------------
const MADE = 'fixtures/saves/welten-1.1.make.mjs mit dem Code aus Commit 9709e0c2; Material mitgebracht, Figuren versetzt, Uhr gestellt';
const count = (o) => Object.keys(o ?? {}).length;
let anders = 0;
for (const [id, build] of Object.entries({ frueh, mitte, weit })) {
  const g = build();
  const text = encodeWorld(g.st());
  const read = decodeWorld(text, { blocks, validatePlace });
  const state = read.checkpoint ?? read;
  if (await hashState(state) !== await hashState(g.st())) throw new Error(`${id}: 1.1 liest die eigene Datei anders`);
  const { records } = state, name = `tal-${id}-1.1`;
  const expect = { file: `${name}.glimmertal.world`, made: MADE, version: VERSIONS.app, worldId: state.worldId, name: records.world.info.name, rev: state.rev,
    hash: await hashState(state), content: contentOf(state), generator: state.generator, dayLength: C.dayLengthOf(state), tick: state.clock.tick, day: g.tag(),
    chapter: `${g.view().chapterId}/${g.view().id}`, edits: state.blockEdits.length,
    records: Object.fromEntries(Object.keys(records).sort().map((key) => [key, count(records[key])])) };
  for (const [file, body] of [[expect.file, text], [`${name}.expect.json`, `${JSON.stringify(expect, null, 2)}\n`]]) {
    const full = path.join(HERE, file);
    const same = fs.existsSync(full) && fs.readFileSync(full, 'utf8') === body;
    if (WRITE) fs.writeFileSync(full, body); else if (!same) anders++;
    console.log(`${WRITE ? 'geschrieben' : same ? 'gleich' : 'ANDERS'}  ${file}  ${Math.round(body.length / 1024)} KB`);
  }
}
process.exitCode = anders ? 1 : 0;
