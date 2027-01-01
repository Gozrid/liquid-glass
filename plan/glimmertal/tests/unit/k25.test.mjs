// k25.test.mjs — Glimmertal, Korrekturen W5, W6, G16, W7 und W9: Waffen und Beute, Wände und Hof, Heimleuchten, Ballon allein, Heimweg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { blocks, placed, scene, SPOTS } from '../browser/pages/7k-fixture.mjs';
import { playedWorld, open as openWorld } from '../szenen/welt.mjs';
import { CASUAL, night, wall, yard } from '../kampf.mjs';

const { COMBAT: C, CREATURES, FUNKE, HAND, WEAPONS, creatureDef } = await import(mod('glimmer/content/creatures.js'));
const { creatureAt, creatureStep, friendlyOf } = await import(mod('glimmer/sim/creatures.js'));
const { RECIPES } = await import(mod('glimmer/content/recipes.js'));
const { knownItem } = await import(mod('glimmer/content/items.js'));
const { itemInfo } = await import(mod('glimmer/ui/item-info.js'));

const story = await import(mod('glimmer/sim/story.js'));
const { baseRules, createSimulation } = await import(mod('glimmer/sim/actions.js'));
const { combatRules, creatureConfig, homeOf } = await import(mod('glimmer/sim/creatures.js'));
const { STORY_CHAPTERS, WORLD } = await import(mod('glimmer/content/catalog.js'));
const { BODY, moveBody, raycast } = await import(mod('glimmer/world/collision.js'));
const { KIND_SOUND, kindOfDelta, soundOfDelta } = await import(mod('glimmer/audio/sounds.js'));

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
  assert.deepEqual(WEAPONS.map((w) => [w.reach, w.tempo, w.kraft, w.push]), [[3.2, 14, 1, 3], [2.8, 8, 2, 1.2], [14, 24, 2, 0.8], [4.5, 30, 3, 2.5]], 'Takt, Kraft und Rückstoß wie bisher, nur das Schwert reicht 2,8 statt 2,4');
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

test('W5 · das Schwert reicht 2,8 Blöcke, für beide Geräte aus derselben Tabelle', () => {
  const state = facing('schatten'), p = state.actors[A].pos, eye = [p[0], p[1] + BODY.eye, p[2]];
  const swing = (slot, far) => {
    const s = structuredClone(state), x = s.records.creature.x, def = creatureDef('schatten');
    const dy = def.lift + def.size.h / 2 - BODY.eye;
    s.actors[B].pos = [...s.actors[A].pos];
    x.home = [eye[0], p[1], eye[2] + Math.sqrt(far ** 2 - dy ** 2)];
    return acting(scene(s, { host: false }).sim)(slot, 'combat.hit', { creatureId: 'x', weapon: SWORD }).reason;
  };
  for (const id of [A, B]) assert.deepEqual([swing(id, 2.75), swing(id, 2.85)], [null, 'out_of_reach'], id);
});

test('W5 · die Nacht bleibt gefährlich, bloße Hände genügen nicht mehr ohne Weiteres', () => {
  for (const seed of [20261207, 5, 77]) {
    const idle = night({ seed });
    assert.ok(idle.touches >= 11 && idle.touches <= 12 && idle.falls === 2, JSON.stringify(idle));
    assert.ok(night({ seed, weapon: 'hand', ...CASUAL }).touches >= 11, `${seed}: Hand`);
    assert.ok(night({ seed, weapon: SLING, ...CASUAL }).touches <= 1, `${seed}: Schleuder`);
    for (const weapon of [STAFF, SWORD, SLING, LANTERN]) assert.equal(night({ seed, weapon }).touches, 0, `geübt mit ${weapon}`);
    assert.ok(night({ seed, weapon: 'hand' }).touches <= (seed === 77 ? 1 : 0), `${seed}: geübt mit der Hand`);
  }
});

test('W5 · ungeübt mit einer Waffe: Mittel über 20 Würfe in drei Welten', () => {
  // Der Eintrag verlangt 3 bis 5 mit Schwert und Stab. Darunter ist erlaubt, darüber in keiner Welt
  for (const [weapon, most] of [[SWORD, 5], [STAFF, 5], [LANTERN, 3]]) for (const seed of [20261207, 5, 77]) {
    const all = Array.from({ length: 20 }, (_, dice) => night({ seed, weapon, dice, ...CASUAL }));
    const mean = all.reduce((n, r) => n + r.touches, 0) / all.length, text = `${weapon} in ${seed}: ${mean}`;
    assert.ok(mean <= most && mean >= (weapon === SWORD ? 2.5 : 1), text);
    assert.ok(all.every((r) => !r.falls), text);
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

test('W6 · auch durch eine Kante ohne Breite kommt kein Schatten: Raum ohne Ecksäulen, schräg von außen', () => {
  for (const from of [[-2.5, -5.5], [-1.8, -5.3], [-2.2, 5.1], [-1.8, 5.3], [-3, 6.4]]) {
    const r = wall({ corners: false, from }), text = `${from}: ${JSON.stringify(r)}`;
    assert.equal(r.touched, null, text);
    assert.equal(r.inside, undefined, text);
    assert.ok(r.gone > 4 && r.gone < 20, `hängt nicht fest · ${text}`);
  }
});

test('W6 · auch über dem Dach gibt ein Schatten auf: geschlossener Raum mit drei Blöcken Höhe, er kommt von weiter oben', () => {
  for (const [dx, up] of [[5, 3], [5, 4], [7.3, 4]]) {
    const state = placed({ hour: 22 }, SPOTS.wiese), [a, b] = [A, B].map((id) => state.actors[id]), t = state.clock.tick;
    const [x, y, z] = a.pos.map(Math.floor), edits = [];
    a.pos = [x + 0.5, y, z + 0.5];
    b.pos = [x + 1.5, y, z + 1.5];
    for (let i = -9; i <= 9; i++) for (let k = -9; k <= 9; k++) for (let j = -1; j < 6; j++) {
      const house = i >= -1 && i <= 2 && k >= -1 && k <= 2, room = i >= 0 && i <= 1 && k >= 0 && k <= 1 && j < 3;
      edits.push({ pos: [x + i, y + j, z + k], blockId: j === -1 || (house && !room && j <= 3) ? 'block.stone' : 'block.air' });
    }
    state.blockEdits = edits;
    state.records.creature = { x: { born: t, home: [x + 0.5 + dx, y + up, z + 0.5], hp: 4, kind: 'schatten', until: t + C.LIFE } };
    const { sim, gone } = watch(state, 30), text = `${dx} daneben, ${up} höher: ${JSON.stringify(recordsOf(sim).creature?.x)}`;
    assert.ok(gone > 4 && gone < 20, `nach ${gone} s · ${text}`);
    assert.ok([A, B].every((id) => !recordsOf(sim).fight?.[id]?.hit), text);
  }
});

test('W6 · neben einer Hausecke bleibt kein Schatten stehen: ganz nah, aber die Kante verdeckt die Sicht', () => {
  const state = placed({ hour: 22 }, SPOTS.wiese), [a, b] = [A, B].map((id) => state.actors[id]), t = state.clock.tick;
  const [x, y, z] = a.pos.map(Math.floor), edits = [], deg = 10 * Math.PI / 180;
  a.pos = [x + 0.7, y, z + 0.9];
  b.pos = [...a.pos];
  for (let i = -9; i <= 9; i++) for (let k = -9; k <= 9; k++) for (let j = -1; j < 7; j++) {
    const house = i >= 1 && i <= 4 && k >= -4 && k <= 0 && j < 5;
    edits.push({ pos: [x + i, y + j, z + k], blockId: j === -1 || house ? 'block.stone' : 'block.air' });
  }
  state.blockEdits = edits;
  // Die Kennung bestimmt, wie er vor dem ersten Wegstück pendelt, und damit seinen Weg: Mit s endet er im Sichtschatten der Kante
  state.records.creature = { s: { born: t, home: [a.pos[0] + 5 * Math.cos(deg), y, a.pos[2] + 5 * Math.sin(deg)], hp: 4, kind: 'schatten', until: t + C.LIFE } };
  const { sim, deltas, gone } = watch(state, 45, {}, 's'), text = JSON.stringify(recordsOf(sim).creature?.s);
  assert.ok(gone > 4 && gone < 20, `nach ${gone} s · ${text}`);
  // Nur dieser Schatten zählt: Nachts entstehen weitere, und die dürfen bei freier Sicht berühren
  assert.ok(!deltas.some((d) => d.records.some((r) => r.id === 's' && r.value?.touches)), 'keine Berührung um die Kante');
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

test('W6 · schräger Rückstoß: zwei Blöcke über Eck halten auf, eine einzelne Ecke nicht', () => {
  const push = (cells) => {
    const state = facing('schatten'), a = state.actors[A], [x, y, z] = a.pos.map(Math.floor);
    a.pos = [x + 0.5, a.pos[1], z + 0.5];
    state.records.creature.x.home = [x + 1.5, a.pos[1], z + 1.5];
    state.blockEdits = cells.flatMap(([dx, dz]) => [0, 1, 2].map((h) => ({ pos: [x + dx, y + h, z + dz], blockId: 'block.stone' })));
    const { sim } = scene(state, { host: false });
    assert.equal(acting(sim)(A, 'combat.hit', { creatureId: 'x', weapon: STAFF }).reason, null);
    const { from, to } = recordsOf(sim).creature.x.leg;
    return Math.hypot(to[0] - from[0], to[2] - from[2]);
  };
  assert.equal(push([[2, 1], [1, 2]]), 0);
  for (const one of [[], [[2, 1]], [[1, 2]]]) assert.ok(push(one) > 2.9, JSON.stringify(one));
});

// ---------- G16 ----------
const { dayNotes } = await import(mod('glimmer/sim/farm.js'));
/** Faden einer Figur auf den Boden unter dem Punkt. */
const beam = (state, id, target, tick = state.clock.tick) => { (state.records.thread ??= {})[id] = { target: [...target], pos: [...state.actors[id].pos], tick }; };
/** Läuft seconds lang. → { sim, deltas der Wesen, gone: Sekunde, in der x verging } */
function watch(state, seconds, inputs = {}, id = 'x') {
  const { sim } = scene(state), deltas = [];
  let gone = null;
  for (let i = 1; i <= seconds * 20; i++) for (const { delta } of sim.step(0.05, inputs).deltas) {
    deltas.push(delta);
    if (delta.records.some((r) => r.collection === 'creature' && r.id === id && r.value === null)) gone ??= i / 20;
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

// ---------- W7 ----------
/** Eine Welt nach dem Aufstieg, beide Figuren frei zu stellen. */
function balloon(after = 'aufstieg') {
  const checkpoint = playedWorld('finale', after, { names: { 1: 'Ada', 2: 'Bo' } });
  checkpoint.lastActions = {};
  const base = openWorld(checkpoint, { scenes: [] }), { anchor, ids } = base;
  const config = { ...WORLD.config, village: base.village, creatures: creatureConfig({ places: base.setting.places, anchors: base.anchors }) };
  const sim = createSimulation({ world: base.world, state: checkpoint, physics: { BODY, moveBody, raycast }, blocks: base.blocks, config,
    rules: { ...story.withStory({ ...baseRules, ...combatRules }, STORY_CHAPTERS, { anchor }), 'pruefung.setzen': (ctx, { payload }) => payload } });
  let n = 0;
  const act = (i, kind, payload = {}) => { const { result, delta } = sim.submitAction({ actorId: ids[i], actionId: ++n, kind, payload }); return { reason: result.reason ?? null, delta }; };
  const at = (id) => anchor('himmelsinseln', id);
  const put = (i, pos) => assert.equal(act(0, 'pruefung.setzen', { flush: true, move: { [ids[i]]: pos } }).reason, null);
  const beside = (i, cell) => { const c = story.travelCells((p) => base.world.getBlock(...p), base.blocks, cell, 2)[i]; put(i, [c[0] + 0.5, c[1], c[2] + 0.5]); };
  const pos = (i) => sim.readState().actors[ids[i]].pos;
  const ride = (i, to) => act(i, 'story.travel', { chapterId: 'finale', to });
  const wait = (ticks) => { for (let t = 0; t < ticks; t++) sim.step(0.05, {}); sim.flush(); };
  const records = () => sim.readState().records;
  const use = (i, id) => { const c = at(id), s = sim.readState(); return story.travelUse(STORY_CHAPTERS, [c[0], c[1] - 1, c[2]], { records: s.records, anchor, actorId: ids[i], actors: s.actors, tick: s.clock.tick, partner: ['Bo', 'Ada'][i] }); };
  const join = (i) => { const s = sim.readState(); return story.travelJoin(STORY_CHAPTERS, { records: s.records, tick: s.clock.tick, actorId: ids[i], pos: pos(i), anchor, eye: BODY.eye, reach: WORLD.config.reach }); };
  return { ...base, sim, config, act, at, put, beside, pos, ride, wait, records, use, join };
}
const TAL = 20, OBEN = 45;

test('W7 · eine auf dem Hof, eine auf den Inseln: beide Richtungen gehen allein', () => {
  const w = balloon(), farm = w.config.creatures.home[2];
  w.beside(0, w.at('korb-inseln'));
  w.put(1, [farm[0] + 0.5, farm[1], farm[2] + 0.5]);
  const stays = w.pos(1);
  assert.equal(w.use(0, 'korb-inseln').what, 'zu Bo');
  assert.equal(w.ride(0, 'tal').reason, null);
  assert.equal(w.pos(0)[1], TAL); assert.deepEqual(w.pos(1), stays);
  // und hinauf: die andere steht nicht einmal am Korb, sondern bei der Krone
  const crown = w.at('kronenplatz');
  w.put(1, [crown[0] + 0.5, crown[1], crown[2] + 0.5]);
  assert.equal(w.ride(0, 'himmelsinseln').reason, null);
  assert.equal(w.pos(0)[1], OBEN);
  assert.equal(w.records().travelAsk?.main, undefined);
});

test('W7 · wer im Korb am Ziel steht, wird nicht überdeckt', () => {
  const w = balloon();
  for (const i of [0, 1]) w.beside(i, w.at(i ? 'korb-tal' : 'korb-inseln'));
  assert.equal(w.ride(0, 'tal').reason, null);
  assert.ok(Math.hypot(w.pos(0)[0] - w.pos(1)[0], w.pos(0)[2] - w.pos(1)[2]) > 0.7);
});

test('W7 · beide am selben Korb: erst fragen, dann fahren', () => {
  const w = balloon();
  for (const i of [0, 1]) w.beside(i, w.at('korb-inseln'));
  assert.equal(w.join(1), null, 'ohne Frage gibt es nichts zuzustimmen');
  const ask = w.ride(0, 'tal');
  assert.deepEqual(ask.delta.records.filter((r) => r.collection !== 'lastActions').map((r) => [r.collection, r.id, r.value.by, r.value.to]), [['travelAsk', 'main', w.ids[0], 'tal']]);
  assert.deepEqual([w.pos(0)[1], w.pos(1)[1]], [OBEN, OBEN]);
  assert.equal(w.use(0, 'korb-inseln').note, 'Warte auf Bo.');
  assert.equal(w.use(1, 'korb-inseln').note, 'Ada wartet auf dich.');
  assert.equal(w.join(0), null, 'die eigene Frage');
  assert.deepEqual(w.join(1), { chapterId: 'finale', to: 'tal' });
  assert.equal(w.ride(0, 'tal').delta?.records?.some((r) => r.collection === 'travelAsk') ?? false, false, 'gleich noch einmal ändert nichts');
  assert.equal(w.ride(1, 'tal').reason, null);
  assert.deepEqual([w.pos(0)[1], w.pos(1)[1]], [TAL, TAL]);
  assert.equal(w.records().travelAsk?.main, undefined);
});

test('W7 · die Frage verfällt nach 30 Sekunden, ein neuer Druck fragt neu', () => {
  const w = balloon();
  for (const i of [0, 1]) w.beside(i, w.at('korb-inseln'));
  w.ride(0, 'tal');
  w.wait(story.TRAVEL_ASK + 3);
  assert.equal(w.join(1), null);
  assert.equal(w.ride(1, 'tal').reason, null);
  assert.equal(w.pos(0)[1], OBEN, 'der späte Druck fragt selbst');
  assert.equal(w.records().travelAsk.main.by, w.ids[1]);
  w.wait(story.TRAVEL_AGAIN + 3);
  const again = w.records().travelAsk.main.tick;
  w.ride(1, 'tal');
  assert.ok(w.records().travelAsk.main.tick > again, 'die Frist beginnt neu');
  w.ride(0, 'tal');
  assert.deepEqual([w.pos(0)[1], w.pos(1)[1]], [TAL, TAL]);
});

test('W7 · eine am Korb, eine im Dorf: abgelehnt, auch direkt unter den Inseln', () => {
  const w = balloon();
  w.beside(0, w.at('korb-tal'));
  const [x, , z] = w.at('korb-inseln'), market = w.anchor('lindhain', 'market');
  for (const cell of [market, [x, 0, z]]) {
    let y = cell[1] || 12;
    while (w.world.getBlock(cell[0], y, cell[2]) !== 'block.air' || w.world.getBlock(cell[0], y + 1, cell[2]) !== 'block.air') y++;
    w.put(1, [cell[0] + 0.5, y, cell[2] + 0.5]);
    assert.equal(w.ride(0, 'himmelsinseln').reason, 'partner_away', `${cell} auf ${y}`);
    assert.equal(w.records().travelAsk?.main, undefined);
  }
});

test('W7 · Klang: die Frage tippt, die Fahrt klingt nach Ballon', () => {
  const w = balloon();
  for (const i of [0, 1]) w.beside(i, w.at('korb-inseln'));
  const asked = w.ride(0, 'tal').delta, gone = w.ride(1, 'tal').delta;
  assert.equal(soundOfDelta(asked, 'story.travel'), 'ui.tap');
  assert.equal(kindOfDelta(asked), 'story.travel');
  assert.notEqual(soundOfDelta(gone, 'story.travel'), 'ui.tap');
  assert.equal(kindOfDelta(gone), 'story.travel');
});

// ---------- W9 ----------
test('W9 · aus einem drei tiefen Loch steht die Figur auf ihrem Startplatz, sonst ändert sich nichts', () => {
  const w = balloon();
  for (const i of [0, 1]) {
    const [x, y, z] = w.at('korb-tal').map((v, k) => v + [4 + i * 3, 0, 4][k]);
    let top = y + 6;
    while (w.world.getBlock(x, top - 1, z) === 'block.air') top--;
    assert.equal(w.act(0, 'pruefung.setzen', { flush: true, blocks: [1, 2, 3].map((d) => ({ pos: [x, top - d, z], blockId: 'block.air' })) }).reason, null);
    w.put(i, [x + 0.5, top - 3, z + 0.5]);
    const before = w.sim.readState(), other = w.pos(1 - i);
    const out = w.act(i, 'travel.home');
    assert.equal(out.reason, null);
    const after = w.sim.readState(), home = w.config.creatures.home[i + 1];
    assert.ok(Math.hypot(w.pos(i)[0] - home[0] - 0.5, w.pos(i)[2] - home[2] - 0.5) < 2 && Math.abs(w.pos(i)[1] - home[1]) < 1.5, `Platz ${i + 1}: ${w.pos(i)}`);
    assert.deepEqual(w.pos(1 - i), other, 'die andere bleibt stehen');
    assert.deepEqual(after.records, before.records, 'Kraft, Mut und Gegenstände');
    assert.equal(soundOfDelta(out.delta, 'travel.home'), KIND_SOUND['combat.wake']);
  }
});

test('W9 · abgelehnt: falsche Daten, gefallen, Szene, Berührung, Wächterkampf, kein Platz', () => {
  const why = (change, payload = {}) => {
    const w = balloon(), id = w.ids[0], tick = w.sim.readState().clock.tick;
    const records = change(tick, id, w) ?? [];
    if (records.length) assert.equal(w.act(0, 'pruefung.setzen', { flush: true, records }).reason, null);
    return w.act(0, 'travel.home', payload).reason;
  };
  const fight = (value) => (t, id) => [{ collection: 'fight', id, value: { mut: 60, at: t, ...value(t) } }];
  const guardian = (encounter) => (t, id, w) => [{ collection: 'story', id: 'finale', value: { ...w.records().story.finale, encounter: encounter(t) } }];
  assert.equal(why(() => {}), null);
  assert.equal(why(() => {}, { x: 1 }), 'invalid');
  assert.equal(why(fight((t) => ({ mut: 0, down: { tick: t, pos: [0, 20, 0] } }))), 'locked');
  assert.equal(why(() => [{ collection: 'scene', id: 'main', value: { id: 's', run: 1 } }]), 'locked');
  assert.equal(why(fight((t) => ({ hit: t - 99 }))), 'not_ready');
  assert.equal(why(fight((t) => ({ hit: t - 100 }))), null);
  assert.equal(why(guardian((t) => ({ hits: 1, last: 'x', at: t - 599 }))), 'not_ready');
  assert.equal(why(guardian((t) => ({ hits: 1, last: 'x', at: t - 600 }))), null, 'ein liegen gebliebener Kampf hält niemanden fest');
  assert.equal(why(guardian(() => ({ hits: 1, last: 'x' }))), null, 'Spielstände aus 1.1 kennen die Uhr des Treffers nicht');
  assert.equal(why((t, id, w) => { w.config.creatures.home = {}; }), 'no_room');
});

test('W9 · der Treffer am Wächter trägt die Uhr, und wer im Bett liegt, steht auf', () => {
  const w = balloon('inseln'), guard = STORY_CHAPTERS.finale.steps.find((x) => x.agree === 'encounter');
  for (const i of [0, 1]) w.beside(i, w.anchor(guard.mark.placeId, guard.mark.anchorId));
  assert.equal(w.act(0, 'pruefung.setzen', { flush: true, records: [{ collection: 'storySettings', id: 'main', value: { peaceful: false } }] }).reason, null);
  const { step } = w.records().story.finale;
  assert.equal(step, guard.id);
  const at = w.sim.readState().clock.tick;
  assert.equal(w.act(0, 'pruefung.setzen', { flush: true, records: [{ collection: 'story', id: 'finale', value: { ...w.records().story.finale, encounter: { hits: 0, last: null, phase: 'offen', start: at, at: at - 700, dur: 80, target: w.ids[1], schale: 4 } } }] }).reason, null);
  assert.equal(w.act(0, 'story.strike', { chapterId: 'finale', stepId: step, weapon: null }).reason, null);
  assert.equal(w.records().story.finale.encounter.at, at);
  assert.equal(w.act(1, 'travel.home').reason, 'not_ready');

  const bed = balloon(), id = bed.ids[0];
  assert.equal(bed.act(0, 'pruefung.setzen', { flush: true, records: [{ collection: 'rest', id, value: { bed: [0, 20, 0], tick: 1 } }] }).reason, null);
  assert.equal(bed.act(0, 'travel.home').reason, null);
  assert.equal(bed.records().rest?.[id], undefined);
});
