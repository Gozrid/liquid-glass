// k25.test.mjs — Glimmertal, Korrekturen W5, W6, G16, W7 und W9: Waffen und Beute, Wände und Hof, Heimleuchten, Ballon allein, Heimweg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { blocks, placed, scene } from '../browser/pages/7k-fixture.mjs';
import { CASUAL, night } from '../kampf.mjs';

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
