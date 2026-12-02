// Zweigeräte-Prüfstand für das Hofjahr. Schritte, Regeln und Revisionen kommen aus der Partie.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mod } from '../lib.mjs';

export const catalog = await import(mod('glimmer/content/catalog.js'));
export const crops = await import(mod('glimmer/content/farm.js'));
export const clock = await import(mod('glimmer/sim/clock.js'));
export const codec = await import(mod('glimmer/save/codec.js'));
export const migration = await import(mod('glimmer/save/migrations.js'));
export const { itemDef } = await import(mod('glimmer/content/items.js'));
export const { inventoryOf, countOf } = await import(mod('glimmer/sim/inventory.js'));
const { HOF_PATCHES } = await import(mod('glimmer/content/places/weidenhang.js'));
const { DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { eyeOf, WALK_SPEED } = await import(mod('glimmer/sim/movement.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { farmRules, farmSystem } = await import(mod('glimmer/sim/farm.js'));
const { craftRules } = await import(mod('glimmer/sim/crafting.js'));
const { tradeRules, tradeSystem } = await import(mod('glimmer/sim/trade.js'));
const { withChapter } = await import(mod('glimmer/sim/story.js'));
const { useOf } = await import(mod('glimmer/hof.js'));
const { newWorld, hashState, applyDeltas } = await import(mod('glimmer/state.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { WORLD, CHAPTERS, blockTable, worldPlaces, worldStart } = catalog;
const { daySystem, dayOf, tickAt } = clock;
const blocks = blockTable();
const solid = new Set(blocks.list.filter((block) => block.solid).map((block) => block.id));
const config = WORLD.config;
const physics = { moveBody, BODY, raycast };
const rules = Object.values(CHAPTERS).reduce((all, chapter) => withChapter(all, chapter),
  { ...baseRules, ...farmRules, ...craftRules, ...tradeRules });
const dt = 1 / config.tickRate;
const centre = ([x, y, z]) => [x + 0.5, y + 0.5, z + 0.5];
const feet = ([x, y, z]) => [x + 0.5, y, z + 0.5];
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const direction = (from, to) => to.map((v, i) => v - from[i]);
const heading = ([x, , z]) => Math.atan2(-x, -z);
const key = (pos) => pos.join(',');
const neighbours = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const codecOptions = { blocks, validatePlace };

export function startWorld(mock) {
  // newWorld führt die normale Anlage aus. Nur die drei technischen Kennungen sind fest.
  let index = 0;
  const entropy = mock.method(crypto, 'getRandomValues', (bytes) => bytes.fill(++index));
  try {
    return newWorld({ seed: 230, generator: WORLD.generator, bounds: WORLD.bounds,
      places: worldPlaces(), ...worldStart(), name: 'Hofjahr', looks: DEFAULT_LOOKS });
  } finally {
    entropy.mock.restore();
  }
}

function device(state, host, lift = false) {
  const { seed, generator, bounds, places, blockEdits: edits } = state;
  const world = createWorld({ meta: { seed, generator, bounds }, places, blocks, edits });
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places, edits }) });
  assert.equal(water.settle(), true);
  const content = {
    id: 'content',
    run(ctx) {
      if (migration.contentOf(ctx.state) >= migration.CONTENT) return null;
      const out = migration.upgradeContent(ctx.state, { patches: HOF_PATCHES, kit: WORLD.kit, getBlock: world.getBlock, blocks });
      return { blocks: out.blocks, records: out.records };
    },
  };
  const systems = host ? [...(lift ? [content] : []), daySystem, farmSystem, tradeSystem] : [];
  return { world, water, sim: createSimulation({ world, state, water, blocks, config, physics, rules, systems }) };
}

export class Hofpaar {
  constructor(state, { lift = false } = {}) {
    this.host = device(state, true, lift);
    this.guest = device(state, false);
    this.journal = state;
    this.pending = [];
    this.bytes = 0;
    this.largest = 0;
    this.revisions = 0;
    this.actions = 0;
    this.rejections = {};
    this.actors = state.actors;
    [this.a, this.b] = Object.values(state.actors).sort((a, b) => a.slot - b.slot).map((actor) => actor.id);
    this.tick = state.clock.tick;
  }

  get world() { return this.host.world; }
  get water() { return this.host.water; }
  get state() { return this.host.sim.readState(); }
  get records() { return this.state.records; }

  send(delta) {
    if (!delta) return;
    const json = JSON.stringify(delta);
    const bytes = Buffer.byteLength(json);
    this.revisions++;
    this.bytes += bytes;
    this.largest = Math.max(bytes, this.largest);
    const copy = JSON.parse(json);
    const applied = this.guest.sim.applyDelta(copy);
    assert.deepEqual([applied.applied, applied.gap], [true, false], `Revision ${delta.rev}`);
    this.pending.push(copy);
    if (delta.blocks.length) {
      for (const { water } of [this.host, this.guest]) {
        water.changed(delta.blocks);
        assert.equal(water.settle(), true);
      }
    }
  }

  step(inputs = {}) {
    const out = this.host.sim.step(dt, inputs);
    this.tick = out.tick;
    this.actors = out.actors;
    for (const { delta } of out.deltas) this.send(delta);
    return out;
  }

  jumpClock(tick) {
    this.host.sim.setClock(tick);
    this.step();
  }

  act(actorId, kind, payload, reason = null) {
    const actionId = (this.state.lastActions[actorId]?.actionId ?? 0) + 1;
    const out = this.host.sim.submitAction({ actorId, actionId, kind, payload });
    this.actions++;
    this.send(out.delta);
    assert.deepEqual([out.result.accepted, out.result.reason], [reason === null, reason],
      `Tag ${clock.timeOf(this.tick).day}: ${kind} ${JSON.stringify(payload)} bei ${this.actors[actorId].pos}`);
    if (reason) this.rejections[reason] = (this.rejections[reason] ?? 0) + 1;
    return out.delta;
  }

  async compare() {
    this.send(this.host.sim.flush());
    this.journal = applyDeltas(this.journal, this.pending);
    this.pending = [];
    const hash = await hashState(this.state);
    assert.equal(await hashState(this.guest.sim.readState()), hash);
    assert.equal(await hashState(this.journal), hash);
    const water = this.water.hash();
    assert.equal(this.guest.water.hash(), water);
    return { hash, water };
  }

  async resume(mode) {
    const before = await this.compare();
    const guest = this.guest.sim.readState();
    if (mode === 'Datei') {
      const current = this.state;
      const verified = codec.validateWorld(current, codecOptions);
      assert.equal(await hashState(verified), before.hash);
      const dir = mkdtempSync(join(tmpdir(), 'glimmertal-hofjahr-'));
      let restored;
      try {
        const file = join(dir, 'hofjahr.glimmertal.world');
        writeFileSync(file, codec.encodeWorld(current));
        restored = codec.decodeWorld(readFileSync(file, 'utf8'), codecOptions);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
      assert.equal(await hashState(restored), before.hash);
      this.host = device(restored, true);
    } else {
      this.guest = device(this.state, false);
      this.host = device(guest, true);
    }
    assert.deepEqual(await this.compare(), before);
  }

  anchor(id) {
    return this.world.anchors().find((anchor) => anchor.placeId === 'weidenhang' && anchor.id === id)?.pos;
  }

  placeBlocks(id) {
    const { places } = this.state;
    const home = places.find(({ place }) => place.id === 'weidenhang');
    return home.place.cells.filter((cell) => home.place.palette[cell[3]] === id)
      .map((cell) => home.origin.map((origin, i) => origin + cell[i]))
      .filter((pos) => this.block(pos) === id);
  }

  block(pos) { return this.world.getBlock(...pos); }
  count(actor, item) { return countOf(inventoryOf(this.state, actor), item); }

  // Auf benachbarten begehbaren Zellen suchen. Die tatsächliche Strecke legt die Figur über Eingaben zurück.
  route(actor, goal, verify = true) {
    if (goal(this.actors[actor].pos)) return;
    const start = this.actors[actor].pos.map((v, i) => Math.floor(i === 1 ? v + 0.001 : v));
    const queue = [{ pos: start, parent: null }];
    const seen = new Set([key(start)]);
    let finish;
    for (const entry of queue) {
      if (goal(feet(entry.pos))) { finish = entry; break; }
      const [x, y, z] = entry.pos;
      for (const [dx, dz] of neighbours) for (const dy of [0, 1, -1]) {
        const pos = [x + dx, y + dy, z + dz];
        const id = key(pos);
        if (seen.has(id) || !this.world.inBounds(...pos)) continue;
        const [px, py, pz] = pos;
        if (!solid.has(this.block([px, py - 1, pz]))) continue;
        if ([py, py + 1].some((h) => solid.has(this.block([px, h, pz])))) continue;
        if (dy === 1 && solid.has(this.block([x, y + 2, z]))) continue;
        seen.add(id);
        queue.push({ pos, parent: entry });
      }
      if (queue.length > 10000) break;
    }
    assert.ok(finish, `Kein Laufweg ab ${start}`);
    const path = [];
    for (let entry = finish; entry; entry = entry.parent) path.push(entry.pos);
    path.reverse().forEach((pos, i) => this.walk(actor, feet(pos), i > 0 && pos[1] > path[i - 1][1]));
    if (verify) assert.ok(goal(this.actors[actor].pos), `Ziel nach Laufweg ${start} → ${finish.pos}`);
  }

  walk(actor, target, jump) {
    for (let i = 0; i < 50; i++) {
      const offset = direction(this.actors[actor].pos, target);
      const distance = Math.hypot(offset[0], offset[2]);
      if (distance < 0.002 && Math.abs(offset[1]) < 0.06) return;
      this.step({ [actor]: { yaw: heading(offset), forward: Math.min(1, distance / (dt * WALK_SPEED)), jump: jump && offset[1] > 0.2 } });
    }
    assert.fail(`Laufweg klemmt: ${this.actors[actor].pos} → ${target}`);
  }

  approach(actor, pos, sight = false) {
    const target = centre(pos);
    const hit = (at) => {
      const eye = eyeOf(at, BODY);
      return raycast(this.world, eye, direction(eye, target), config.reach);
    };
    this.route(actor, (at) => dist(eyeOf(at, BODY), target) < config.reach - 0.05 && (!sight || key(hit(at)?.hit ?? []) === key(pos)));
    const aim = direction(eyeOf(this.actors[actor].pos, BODY), target);
    this.step({ [actor]: { yaw: heading(aim), pitch: Math.atan2(aim[1], Math.hypot(aim[0], aim[2])) } });
    return sight ? hit(this.actors[actor].pos) : null;
  }

  use(actor, kind, { pos, held, seed, animal, waterCell, reason } = {}) {
    const target = pos ? this.approach(actor, pos, true) : null;
    if (waterCell) this.approach(actor, waterCell);
    if (animal) {
      const inRange = (at) => {
        const [x, y, z] = crops.animalPose(animal, this.tick).pos;
        return dist(eyeOf(at, BODY), [x, y + 0.45, z]) < config.reach - 0.6;
      };
      for (let attempt = 0; attempt < 8 && !inRange(this.actors[actor].pos); attempt++) this.route(actor, inRange, false);
      assert.ok(inRange(this.actors[actor].pos), `Tier ${animal.id} in Griffweite`);
    }
    const state = this.state;
    const choice = useOf({ target, waterCell, animal, held, seed, inventory: inventoryOf(state, actor),
      records: state.records, actorId: actor, today: clock.timeOf(this.tick).day });
    assert.equal(choice?.kind, kind, `Benutzen bei ${JSON.stringify({ pos, target, at: this.actors[actor].pos }) ?? waterCell ?? held ?? animal?.id}`);
    return this.act(actor, choice.kind, choice.payload, reason);
  }

  at(actor, kind, pos, payload = {}, reason = null) {
    this.approach(actor, pos);
    return this.act(actor, kind, { pos, ...payload }, reason);
  }

  async night(day, beds, { awake = false, late = false, empty = false } = {}) {
    this.jumpClock(tickAt(day, 18));
    this.use(this.a, 'rest.start', { pos: beds[0] });
    if (late) this.jumpClock(tickAt(day, 0));
    if (awake) this.jumpClock(tickAt(day + 1, 6));
    else {
      this.use(this.b, 'rest.start', { pos: beds[1] });
      this.step();
    }
    const state = this.state;
    assert.equal(dayOf(state), day + 1);
    assert.equal(state.records.calendar.main.day, day + 1);
    assert.equal(state.records.rest, undefined);
    assert.equal(clock.energyOf(state, this.a).value, 100);
    assert.equal(clock.energyOf(state, this.b).value, empty ? 50 : awake ? 60 : late ? 90 : 100);
    return this.compare();
  }
}

export function groundAround(pair, at, radius) {
  const [x, y, z] = at;
  const cells = [];
  for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
    const pos = [x + dx, y, z + dz];
    if (!['block.grass', 'block.dirt'].includes(pair.block(pos))) continue;
    if (pair.block([pos[0], y + 1, pos[2]]) === 'block.air') cells.push(pos);
  }
  return cells.sort((a, b) => dist(a, at) - dist(b, at));
}

export function nearBlock(pair, id, around) {
  const cells = pair.placeBlocks(id);
  if (around) cells.sort((a, b) => dist(a, around) - dist(b, around));
  assert.ok(cells.length, `Hofblock ${id}`);
  return cells[0];
}
