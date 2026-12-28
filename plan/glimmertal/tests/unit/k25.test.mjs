// k25.test.mjs — Glimmertal, Korrekturen W5, W6, G16, W7 und W9: Waffen und Beute, Wände und Hof, Heimleuchten, Ballon allein, Heimweg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { blocks, placed, scene, SPOTS } from '../browser/pages/7k-fixture.mjs';
import { CASUAL, night, wall, yard } from '../kampf.mjs';

const { COMBAT: C, CREATURES, FUNKE, HAND, WEAPONS, creatureDef } = await import(mod('glimmer/content/creatures.js'));
const { creatureAt, creatureStep, friendlyOf } = await import(mod('glimmer/sim/creatures.js'));
const { RECIPES } = await import(mod('glimmer/content/recipes.js'));
const { knownItem } = await import(mod('glimmer/content/items.js'));
const { itemInfo } = await import(mod('glimmer/ui/item-info.js'));

const [A, B] = ['p-eins', 'p-zwei'];
const SWORD = 'item.weapon.sword.copper', STAFF = 'item.weapon.staff', LANTERN = 'item.weapon.lantern', SLING = 'item.weapon.sling';
const items = (sim, id = A) => sim.readState().records.inventory[id].items;
const recordsOf = (sim) => sim.readState().records;
/** Aktion einer Figur mit der nächsten Kennung. → Ablehnungsgrund oder null, delta hängt daran */
function acting(sim) {
  let n = 0;
  return (actorId, kind, payload = {}) => {
    const out = sim.submitAction({ actorId, actionId: ++n + 1000, kind, payload });
    return Object.assign(() => out, { reason: out.result.reason, delta: out.delta });
  };
}
/** Ein ruhendes Wesen dz Blöcke vor der ersten Figur. */
function facing(kind, { dz = 1.5, hp, ...more } = {}, options = {}) {
  const state = placed({ hour: 22, ...options }), a = state.actors[A], t = state.clock.tick;
  state.records.creature = { x: { born: t, home: [a.pos[0], a.pos[1], a.pos[2] + dz], hp: hp ?? creatureDef(kind).hp, kind, until: t + C.LIFE, ...more } };
  return state;
}

// ---------- W5 ----------
test('W5 · Leben und Schaden: so viele Schläge braucht jede Waffe', () => {
  const blows = (kind) => [HAND, ...WEAPONS].map((w) => { const def = creatureDef(kind), n = def.shy ? w.shy : w.damage; return n ? Math.ceil(def.hp / n) : null; });
  // Hand, Wanderstab, Kupferschwert, Schleuder, Glimmerlaterne
  assert.deepEqual(blows('schatten'), [4, 2, 2, 2, 1]);
  assert.deepEqual(blows('dornigel'), [5, 3, 2, 3, null]);
  assert.deepEqual(blows('nebelkroete'), [4, 2, 2, 2, null]);
  assert.deepEqual(blows('steinkaefer'), [7, 4, 3, 4, null]);
  assert.deepEqual(blows('nebelfalter'), [3, 2, 1, 2, null]);
  assert.deepEqual(blows('boeenspatz'), [3, 2, 1, 2, null]);
  assert.deepEqual(WEAPONS.map((w) => [w.reach, w.tempo, w.kraft, w.push]), [[3.2, 14, 1, 3], [2.4, 8, 2, 1.2], [14, 24, 2, 0.8], [4.5, 30, 3, 2.5]], 'Takt, Reichweite, Kraft und Rückstoß wie bisher');
});

test('W5 · Beute geht an die Figur, die den letzten Schlag setzt, und nur dann', () => {
  const LOOT = { dornigel: ['item.crop.thyme', 2], nebelkroete: ['item.crop.mint', 1], steinkaefer: ['block.ore_copper', 1], nebelfalter: [FUNKE, 1], boeenspatz: ['item.seed.sunflower', 1], schatten: [FUNKE, 1] };
  for (const [kind, [id, n]] of Object.entries(LOOT)) {
    assert.deepEqual(creatureDef(kind).loot, { [id]: n }, kind);
    const state = facing(kind, { dz: 1, hp: 4 }), { sim } = scene(state, { host: false }), act = acting(sim), had = items(sim)[id] ?? 0;
    state.actors[B].pos = [...state.actors[A].pos];
    assert.equal(act(A, 'combat.hit', { creatureId: 'x', weapon: SWORD }).reason, null, kind);
    assert.equal(items(sim)[id] ?? 0, had, `${kind}: der erste Schlag gibt nichts`);
    const before = items(sim, B)[id] ?? 0;
    sim.step(0.05, {});
    assert.equal(act(B, 'combat.hit', { creatureId: 'x', weapon: SLING }).reason, null, kind);
    assert.equal(recordsOf(sim).creature?.x, undefined, kind);
    assert.deepEqual([items(sim)[id] ?? 0, items(sim, B)[id] ?? 0], [had, before + n], kind);
  }
  assert.ok(CREATURES.every((c) => !c.loot || Object.keys(c.loot).every((id) => knownItem(blocks, id))));
});

test('W5 · nach einem Treffer 1,5 s Pause, eine längere nach einer Berührung bleibt', () => {
  const rest = (more) => {
    const state = facing('schatten', more), { sim } = scene(state, { host: false });
    assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: STAFF }).reason, null);
    return recordsOf(sim).creature.x.rest - state.clock.tick;
  };
  assert.equal(rest({}), 30);
  const t = placed({ hour: 22 }).clock.tick;
  assert.equal(rest({ rest: t + 140 }), 140, 'berührt vor einer Sekunde');
  assert.equal(rest({ rest: t - 50 }), 30);
});

test('W5 · freundliche Wesen sind kein Ziel, auch nicht für die Laterne', () => {
  const calm = { altwald: { step: 'gabe', done: ['waechter'] } };
  for (const [kind, story] of [['moosling', {}], ['dornigel', calm]]) {
    const state = facing(kind, { dz: 1 });
    Object.assign(state.records.story, story);
    const { sim } = scene(state, { host: false }), p = state.actors[A].pos;
    const ray = { eye: [p[0], p[1] + 0.3, p[2]], dir: [0, 0, 1], limit: 5, records: state.records, tick: state.clock.tick };
    assert.equal(creatureAt(ray), null, kind);
    assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: null }).reason, 'not_needed', kind);
    assert.equal(friendlyOf(creatureDef(kind), state.records), true);
  }
  const wild = facing('dornigel', { dz: 1 }), p = wild.actors[A].pos;
  assert.equal(creatureAt({ eye: [p[0], p[1] + 0.3, p[2]], dir: [0, 0, 1], limit: 5, records: wild.records, tick: wild.clock.tick }).id, 'x');
  const state = facing('schatten');
  state.records.creature.moos = { ...state.records.creature.x, kind: 'moosling', hp: 2 };
  const { sim } = scene(state, { host: false });
  assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: LANTERN }).reason, null);
  assert.deepEqual(recordsOf(sim).creature.moos, state.records.creature.moos, 'der Umkreis der Laterne lässt Freundliche in Ruhe');
});

test('W5 · ein laufender Kampf aus 1.1 geht weiter: altes Leben, alte Pause', () => {
  const t = placed({ hour: 22 }).clock.tick;
  const state = facing('schatten', { hp: 2, rest: t + 160, hurt: t - 5, touches: 1 }), { sim } = scene(state), act = acting(sim);
  assert.equal(act(A, 'combat.hit', { creatureId: 'x', weapon: null }).reason, null);
  assert.deepEqual([recordsOf(sim).creature.x.hp, recordsOf(sim).creature.x.rest], [1, t + 160]);
  for (let i = 0; i < 24; i++) sim.step(0.05, {});
  const left = act(A, 'combat.hit', { creatureId: 'x', weapon: SLING });
  assert.equal(left.reason, null);
  assert.equal(recordsOf(sim).creature?.x, undefined);
});

test('W5 · Funken haben einen Zweck: Glimmerlaterne und Funkendünger', () => {
  const of = (id) => RECIPES.find((r) => r.id === `recipe.${id}`);
  assert.deepEqual([of('weapon.lantern').in, of('weapon.lantern').station], [{ 'block.lantern': 1, 'item.ingot.copper': 1, [FUNKE]: 3 }, 'workbench']);
  const mix = of('fertilizer.funke');
  assert.deepEqual([mix.name, mix.station, mix.in, mix.out], ['Funkendünger', null, { 'block.dirt': 2, [FUNKE]: 2 }, { 'item.fertilizer': 4 }]);
  assert.equal(itemInfo(FUNKE).use, 'Zutat für Glimmerlaterne und Funkendünger · Verkauf: 12 Münzen');
});

test('W5 · die Nacht bleibt gefährlich, bloße Hände genügen nicht mehr ohne Weiteres', () => {
  for (const seed of [20261207, 5]) {
    const idle = night({ seed });
    assert.ok(idle.touches >= 11 && idle.touches <= 12 && idle.falls === 2, JSON.stringify(idle));
    const casual = Object.fromEntries(['hand', STAFF, SWORD, SLING, LANTERN].map((weapon) => [weapon, night({ seed, weapon, ...CASUAL })]));
    const n = Object.values(casual).map((r) => r.touches), text = `${seed}: ${n}`;
    assert.ok(n[0] >= 11, text);
    assert.ok(n[1] <= 5 && n[2] <= 7 && n[4] <= 3 && n[3] === 0, text);
    assert.ok(Object.entries(casual).every(([weapon, r]) => weapon === 'hand' || !r.falls), text);
    for (const weapon of ['hand', STAFF, SWORD, SLING, LANTERN]) assert.equal(night({ seed, weapon }).touches, 0, `geübt mit ${weapon}`);
  }
});

// ---------- W6 ----------
test('W6 · keine Berührung durch die Wand, mit und ohne Laterne: der Schatten bleibt davor und gibt auf', () => {
  for (const lamp of [false, true]) {
    const r = wall({ lamp }), text = `Laterne ${lamp}: ${JSON.stringify(r)}`;
    assert.equal(r.touched, null, text);
    assert.equal(r.inside, undefined, `nie im Stein · ${text}`);
    assert.ok(r.least >= 2.7, text);
    assert.ok(r.gone > 4 && r.gone < 15, `nach drei vergeblichen Wegstücken fort · ${text}`);
  }
});

test('W6 · auf dem Hof beachtet kein Schatten die Figur, auch am Rand nicht; davor schon', () => {
  for (const where of ['mitte', 'ost', 'nord']) assert.equal(yard(where), null, where);
  // im Stollen unter dem Hof bleibt es gefährlich
  const stollen = placed({ hour: 12 }, SPOTS.stollen, 15), a = stollen.actors[A], t = stollen.clock.tick;
  stollen.records.creature = { x: { born: t, home: [a.pos[0] - 0.5, a.pos[1], a.pos[2]], hp: 4, kind: 'schatten', until: t + C.LIFE, cave: true } };
  const { sim } = scene(stollen);
  for (let i = 0; i < 600 && !recordsOf(sim).fight?.[A]?.hit && !recordsOf(sim).fight?.[B]?.hit; i++) sim.step(0.05, {});
  assert.ok(recordsOf(sim).fight?.[A]?.hit || recordsOf(sim).fight?.[B]?.hit);
});

/** Eine Überlegung zum Stand, mit Blöcken. → Datensatz des Wesens x danach */
function think(state, edits = []) {
  state.clock.tick -= state.clock.tick % C.THINK;
  state.blockEdits = edits;
  const { sim, world, config } = scene(state, { host: false });
  const out = creatureStep({ world, blocks, state: sim.readState(), config });
  return out?.records.find((r) => r.collection === 'creature' && r.id === 'x')?.value;
}
/** Mauer quer vor der ersten Figur, high Blöcke hoch, dz Blöcke entfernt. */
const rampart = (state, dz, high) => {
  const [x, y, z] = state.actors[A].pos.map(Math.floor), out = [];
  for (let dx = -6; dx <= 6; dx++) for (let h = -1; h < high; h++) out.push({ pos: [x + dx, y + h, z + dz], blockId: 'block.stone' });
  return out;
};

test('W6 · über einen Wall fliegt der Schatten hinweg, vor einer Mauer zählt er mit und gibt nach dem dritten Mal auf', () => {
  const at = (dz) => { const s = facing('schatten', { dz }); s.actors[B].pos = [...s.actors[A].pos]; return s; };
  const free = think(at(7)), low = at(7), over = think(low, rampart(low, 4, 2));
  assert.equal(free.wary, undefined);
  assert.ok(over.leg.to[1] > free.leg.to[1] && over.leg.to[2] < low.actors[A].pos[2] + 4 && over.wary === undefined, JSON.stringify(over.leg));
  const high = at(5), stuck = think(high, rampart(high, 4, 8));
  assert.ok(stuck.leg.to[2] >= high.actors[A].pos[2] + 4.9 && stuck.wary === 1, JSON.stringify(stuck));
  const tired = at(5);
  tired.records.creature.x.wary = C.WARY;
  assert.equal(think(tired, rampart(tired, 4, 8)), null);
});

test('W6 · auch die Wesen der Gegenden berühren nicht durch eine Wand', () => {
  for (const [kind, dy] of [['dornigel', 0], ['nebelkroete', 0], ['steinkaefer', 0]]) {
    const touch = (edits) => {
      const state = facing(kind, { dz: 1.2 });
      state.actors[B].pos = [...state.actors[A].pos];
      const world = scene(state, { host: false }).world, p = state.actors[A].pos;
      const regions = [{ id: creatureDef(kind).where, min: p.map((v) => v - 20), max: p.map((v) => v + 20) }];
      state.clock.tick -= state.clock.tick % C.THINK;
      if (edits) world.applyChanges([{ pos: [Math.floor(p[0]), p[1] + dy, Math.floor(p[2]) + 1], blockId: 'block.stone' }, { pos: [Math.floor(p[0]), p[1] - 1, Math.floor(p[2]) + 1], blockId: 'block.stone' }]);
      return creatureStep({ world, blocks, state, config: { creatures: { regions } } })?.records.some((r) => r.collection === 'fight' && r.value.hit) ?? false;
    };
    assert.deepEqual([touch(false), touch(true)], [true, false], kind);
  }
});

test('W6 · der Rückstoß schiebt kein Wesen durch eine Wand', () => {
  const push = (edits) => {
    const state = facing('schatten', { dz: 1.5 });
    state.blockEdits = edits(state);
    const { sim } = scene(state, { host: false });
    assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: STAFF }).reason, null);
    const { from, to } = recordsOf(sim).creature.x.leg;
    return to[2] - from[2];
  };
  assert.ok(push(() => []) > 2.9);
  assert.equal(push((state) => rampart(state, 3, 4)), 0);
});

// ---------- G16 ----------
const { soundOfDelta } = await import(mod('glimmer/audio/sounds.js'));
const { dayNotes } = await import(mod('glimmer/sim/farm.js'));
/** Faden einer Figur auf den Boden unter dem Punkt. */
const beam = (state, id, target, tick = state.clock.tick) => { (state.records.thread ??= {})[id] = { target: [...target], pos: [...state.actors[id].pos], tick }; };
/** Läuft seconds lang. → { sim, deltas der Wesen, gone: Sekunde, in der x verging } */
function watch(state, seconds, inputs = {}) {
  const { sim } = scene(state), deltas = [];
  let gone = null;
  for (let i = 1; i <= seconds * 20; i++) for (const { delta } of sim.step(0.05, inputs).deltas) {
    deltas.push(delta);
    if (delta.records.some((r) => r.collection === 'creature' && r.id === 'x' && r.value === null)) gone ??= i / 20;
  }
  return { sim, deltas, gone };
}

test('G16 · vier Sekunden Faden lösen einen Schatten und geben genau einen Funken', () => {
  const state = facing('schatten', { dz: 5 }), foot = state.records.creature.x.home, had = [A, B].map((id) => state.records.inventory[id].items[FUNKE] ?? 0);
  beam(state, B, foot);
  const { sim, deltas, gone } = watch(state, 6);
  assert.ok(gone > 2 && gone <= 4.05, `nach ${gone} s`);
  assert.deepEqual([A, B].map((id) => items(sim, id)[FUNKE] ?? 0), [had[0], had[1] + 1], 'den Funken bekommt, wer den Faden hält');
  const end = deltas.find((d) => d.records.some((r) => r.id === 'x' && r.value === null));
  assert.equal(soundOfDelta(end), 'combat.dispel');
  assert.ok(!deltas.some((d) => d.records.some((r) => r.collection === 'fight')));
});

test('G16 · im Licht bleibt er stehen und berührt nicht, auch dicht vor der Figur', () => {
  const state = facing('schatten', { dz: 1 }), foot = state.records.creature.x.home;
  beam(state, A, foot);
  const { world, config } = scene(state, { host: false });
  state.clock.tick -= state.clock.tick % C.THINK;
  const x = creatureStep({ world, blocks, state, config }).records.find((r) => r.id === 'x').value;
  assert.equal(x.lit, 1);
  assert.deepEqual(x.leg.from, x.leg.to);
  const r = watch(state, 6);
  assert.equal(recordsOf(r.sim).fight?.[A]?.hit, undefined);
  // ohne Faden berührt derselbe Schatten sofort
  const bare = facing('schatten', { dz: 1 });
  assert.ok(watch(bare, 3).deltas.some((d) => d.records.some((q) => q.collection === 'fight' && q.value.hit)));
});

test('G16 · zwei Fäden geben nicht zwei Funken, der ältere zählt', () => {
  const state = facing('schatten', { dz: 5 }), foot = state.records.creature.x.home, had = [A, B].map((id) => state.records.inventory[id].items[FUNKE] ?? 0);
  beam(state, A, foot);
  beam(state, B, foot, state.clock.tick - 30);
  const { sim } = watch(state, 5);
  assert.deepEqual([A, B].map((id) => items(sim, id)[FUNKE] ?? 0), [had[0], had[1] + 1]);
});

test('G16 · nur zwei Überlegungen in Folge zählen, ein erloschener Faden und eine Gefallene leuchten nicht', () => {
  const base = facing('schatten', { dz: 5 }), foot = base.records.creature.x.home;
  base.clock.tick -= base.clock.tick % C.THINK;
  const stepX = (edit) => {
    const state = structuredClone(base);
    beam(state, A, foot);
    edit(state);
    const { world, config } = scene(state, { host: false });
    return creatureStep({ world, blocks, state, config }).records.find((r) => r.id === 'x')?.value;
  };
  assert.equal(stepX(() => {}).lit, 1);
  assert.equal(stepX((s) => { s.records.creature.x.lit = 1; }), null);
  assert.equal(stepX((s) => { s.records.creature.x.lit = 1; delete s.records.thread; }).lit, undefined, 'dunkel: es zählt von vorn');
  assert.equal(stepX((s) => { s.records.thread[A].pos[0] -= 3; }).lit, undefined, 'die Halterin ist weggegangen');
  assert.equal(stepX((s) => { s.records.fight = { [A]: { mut: 0, at: 1, down: { tick: 1, pos: [0, 0, 0] } } }; }).lit, undefined);
  assert.equal(stepX((s) => { s.records.thread[A].target[2] += 3; }).lit, undefined, 'zu weit daneben');
});

test('G16 · Wesen der Gegenden reagieren nicht, Schlagen geht weiter', () => {
  for (const kind of ['dornigel', 'nebelkroete', 'steinkaefer', 'nebelfalter']) {
    const state = facing(kind, { dz: 3 });
    beam(state, A, state.records.creature.x.home);
    const { world } = scene(state, { host: false }), p = state.actors[A].pos;
    state.clock.tick -= state.clock.tick % C.THINK;
    const config = { creatures: { regions: [{ id: creatureDef(kind).where, min: p.map((v) => v - 20), max: p.map((v) => v + 20) }] } };
    const x = creatureStep({ world, blocks, state, config })?.records.find((r) => r.id === 'x')?.value;
    assert.ok(x !== null && x?.lit === undefined, kind);
  }
  const state = facing('schatten', { dz: 2.5, lit: 1 });
  beam(state, B, state.records.creature.x.home);
  const { sim } = scene(state, { host: false });
  assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: SLING }).reason, null);
  assert.equal(recordsOf(sim).creature.x.hp, 2);
});

test('G16 · der Satz auf der Morgenkarte', () => {
  assert.deepEqual(dayNotes(5, {}, { shadows: true }), ['Mira meint, die Schatten folgen dem Faden. Probiert es aus.']);
  assert.deepEqual(dayNotes(5, {}, {}), []);
});
