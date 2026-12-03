import { FABIUS_DAYS, FESTIVALS, PEOPLE, personDef } from '../content/people/index.js';
import { solidAt } from '../world/collision.js';
import { checkTarget, hasFields } from './building.js';
import { calendarOf, DAY_START, DAY_TICKS, timeOf, TICKS_PER_MINUTE } from './clock.js';
import { give, inventoryOf, inventoryRecord, take, toBar } from './inventory.js';

const PLACE_ID = 'lindhain';
const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const FEST_FROM = 11 * 60;
const FEST_TO = 17 * 60;
const TICKS_PER_CELL = 10;
const keyOf = ([x, , z]) => `${x},${z}`;
const center = ([x, y, z]) => [x + 0.5, y, z + 0.5];

function festivalOn(day) {
  const { seasonIndex, dayOfSeason } = calendarOf(day);
  const event = FESTIVALS[seasonIndex];
  return event.dayOfSeason === dayOfSeason ? event : null;
}

export function villageFestival(tick) {
  if (!Number.isSafeInteger(tick) || tick < 0) return null;
  const { day, minute } = timeOf(tick);
  return minute >= FEST_FROM && minute < FEST_TO ? festivalOn(day) : null;
}

function walkable(world, [x, y, z]) {
  return world.inBounds(x, y - 1, z) && world.inBounds(x, y + 1, z)
    && solidAt(world, x, y - 1, z) && !solidAt(world, x, y, z) && !solidAt(world, x, y + 1, z)
    && world.getBlock(x, y, z) !== 'block.water';
}

// Suche auf derselben Standhöhe, über vier Nachbarzellen in fester Reihenfolge.
// Die Auflage begrenzt die Suche auch dann, wenn ein Bauentwurf eine Verbindung unterbricht.
function treeFrom(cells, start) {
  const parents = new Map([[keyOf(start), null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const [x, , z] = queue[i];
    for (const [dx, dz] of DIRECTIONS) {
      const key = `${x + dx},${z + dz}`;
      if (!cells.has(key) || parents.has(key)) continue;
      parents.set(key, queue[i]);
      queue.push(cells.get(key));
    }
  }
  return parents;
}

function routeFrom(tree, cells, target) {
  if (!tree.has(keyOf(target))) return null;
  const cellsInRoute = [];
  for (let point = target; point; point = tree.get(keyOf(point))) cellsInRoute.push(point);
  return cellsInRoute.reverse().map((cell) => cells.get(keyOf(cell)));
}

const gridDistance = ([x, , z], [a, , b]) => Math.max(Math.abs(x - a), Math.abs(z - b));

function possibleVisits(cells, market, radius) {
  return [...cells.values()].filter((cell) => gridDistance(cell, market) <= radius)
    .sort((a, b) => Math.hypot(a[0] - market[0], a[2] - market[2]) - Math.hypot(b[0] - market[0], b[2] - market[2])
      || a[2] - b[2] || a[0] - b[0]);
}

function planRoutes(world, placed) {
  const anchors = new Map(world.anchors().filter((a) => a.placeId === PLACE_ID).map((a) => [a.id, a.pos]));
  const market = anchors.get('market');
  if (!market) return null;
  const [ox, , oz] = placed.origin;
  const [sx, , sz] = placed.place.size;
  const y = market[1];
  const cells = new Map();
  for (let z = oz; z < oz + sz; z++) {
    for (let x = ox; x < ox + sx; x++) {
      const cell = [x, y, z];
      if (walkable(world, cell)) cells.set(keyOf(cell), cell);
    }
  }

  const visits = possibleVisits(cells, market, 3);
  const anchorsInUse = PEOPLE.flatMap(({ id }) => [anchors.get(`work.${id}`), anchors.get(`door.${id}`)]).filter(Boolean).map(keyOf);
  const reserved = new Set(anchorsInUse);
  const festivalCandidates = possibleVisits(cells, market, 6).filter((cell) => gridDistance(cell, market) >= 2);
  const festivalStands = [];
  const festivalReserved = new Set(anchorsInUse);
  const routes = new Map();
  for (const person of PEOPLE) {
    const { id } = person;
    const valid = (cell) => cell && cell[1] === y && cells.has(keyOf(cell));
    const door = anchors.get(`door.${id}`);
    const work = anchors.get(`work.${id}`);
    const home = valid(door) ? door : valid(work) ? work : null;
    if (!home) continue;

    const fromHome = treeFrom(cells, home);
    const toWork = valid(work) ? routeFrom(fromHome, cells, work) : null;
    const station = toWork ? work : home;
    const fromWork = treeFrom(cells, station);
    const visit = visits.find((cell) => !reserved.has(keyOf(cell)) && fromWork.has(keyOf(cell))) ?? station;
    reserved.add(keyOf(visit));
    const toMarket = routeFrom(fromWork, cells, visit);
    // Die Platzmitte bleibt frei. Kleine oder verstellte Entwürfe dürfen den Abstand verkürzen.
    const available = festivalCandidates.filter((cell) => !festivalReserved.has(keyOf(cell)) && fromHome.has(keyOf(cell)));
    const festival = available.find((cell) => festivalStands.every((other) => gridDistance(other, cell) >= 2))
      ?? available[0];
    if (festival) {
      festivalStands.push(festival);
      festivalReserved.add(keyOf(festival));
    }
    const toFestival = festival ? routeFrom(fromHome, cells, festival) : null;
    routes.set(id, { home, station, visit, toWork, toMarket, toFestival });
  }
  return { market, routes };
}

const tickOfMinute = (minute) => (minute - DAY_START) * TICKS_PER_MINUTE;

// Um 11 Uhr beginnt das Fest. Die Gäste brechen früh genug auf, um vorher anzukommen.
function itinerary(route, index, festival) {
  const { home, station, visit, toWork, toMarket, toFestival } = route;
  if (festival) {
    if (!toFestival) return [{ at: 0, cell: home, activity: 'door' }];
    const arrival = tickOfMinute(FEST_FROM);
    const departure = tickOfMinute(FEST_TO) + index * 6;
    return [
      { at: 0, cell: home, activity: 'door' },
      { at: Math.max(0, arrival - (toFestival.length - 1) * TICKS_PER_CELL - index * 6), path: toFestival },
      { at: arrival - index * 6, cell: toFestival.at(-1), activity: 'festival' },
      { at: departure, path: [...toFestival].reverse() },
      { at: departure + (toFestival.length - 1) * TICKS_PER_CELL, cell: home, activity: 'door' },
    ];
  }
  const depart = tickOfMinute(7 * 60 + index * 3);
  const lunch = tickOfMinute(12 * 60 + index * 7);
  const back = lunch + 34 * TICKS_PER_MINUTE;
  const evening = tickOfMinute(18 * 60 + index * 3);
  const job = toWork ?? [home];
  const traveling = (at, path, cell, activity) => [
    { at, path }, { at: at + (path.length - 1) * TICKS_PER_CELL, cell, activity },
  ];
  return [
    { at: 0, cell: home, activity: 'door' },
    ...traveling(depart, job, station, toWork ? 'work' : 'door'),
    ...traveling(lunch, toMarket, visit, 'market'),
    ...traveling(back, [...toMarket].reverse(), station, toWork ? 'work' : 'door'),
    ...traveling(evening, [...job].reverse(), home, 'door'),
  ];
}

function sample(schedule, offset) {
  let segment = schedule[0];
  for (const candidate of schedule) {
    if (candidate.at <= offset) segment = candidate;
  }
  if (!segment.path) return { pos: center(segment.cell), activity: segment.activity };
  const progress = (offset - segment.at) / TICKS_PER_CELL;
  const n = Math.min(segment.path.length - 1, Math.floor(progress));
  const from = center(segment.path[n]), to = center(segment.path[n + 1] ?? segment.path[n]);
  return {
    pos: from.map((value, i) => value + (to[i] - value) * Math.min(1, progress - n)),
    activity: 'walking',
    yaw: Math.atan2(from[0] - to[0], from[2] - to[2]),
  };
}

/** Ein Dienst je Welt. Nach Blockdeltas changed(blocks) aufrufen, nach Ortsersatz changed(). */
export function createVillage({ world, places }) {
  const placed = places?.find(({ place }) => place.id === PLACE_ID);
  const schedules = new Map();
  let plan;
  function changed(blocks) {
    if (blocks && !blocks.some(({ pos: [x, y, z] }) => {
      if (!placed || !plan?.market) return false;
      const [ox, , oz] = placed.origin;
      const [sx, , sz] = placed.place.size;
      return x >= ox && x < ox + sx && z >= oz && z < oz + sz && Math.abs(y - plan.market[1]) <= 1;
    })) return;
    plan = undefined;
    schedules.clear();
  }

  const ensurePlan = () => {
    if (plan === undefined) plan = placed ? planRoutes(world, placed) : null;
    return plan;
  };

  function personAt(id, tick) {
    if (!Number.isSafeInteger(tick) || tick < 0) return null;
    const person = personDef(id);
    if (!person) return null;
    const { day } = timeOf(tick);
    if (id === 'fabius' && !FABIUS_DAYS.includes(calendarOf(day).dayOfSeason)) return null;
    const route = ensurePlan()?.routes.get(id);
    if (!route) return null;
    const festival = festivalOn(day);
    const key = `${id}:${Boolean(festival)}`;
    if (!schedules.has(key)) schedules.set(key, itinerary(route, PEOPLE.indexOf(person), festival));
    const { name, role, look } = person;
    return { id, name, role, look, ...sample(schedules.get(key), tick % DAY_TICKS) };
  }

  const peopleAt = (tick) => PEOPLE.map(({ id }) => personAt(id, tick)).filter(Boolean);
  return Object.freeze({ personAt, peopleAt, changed, marketAt: () => ensurePlan()?.market?.slice() ?? null, rules: villageRules });
}

export function villageReputation(state, id) {
  const value = personDef(id) && state?.records?.villageReputation?.[id]?.value;
  return Number.isSafeInteger(value) && value > 0 ? value : 0;
}

export function villageConversation(state, id, actorId) {
  const person = personDef(id);
  if (!person) return null;
  const { name, role, gift, quest, greeting, familiar } = person;
  const reputation = villageReputation(state, id);
  const stage = state?.records?.villageQuest?.[id]?.stage ?? 'available';
  const recent = state?.records?.villageTalk?.[actorId];
  const text = recent?.personId === id ? recent.text : reputation >= 3 ? familiar : greeting;
  return { id, name, role, text, gift, quest: { ...quest, stage }, reputation };
}

const record = (collection, id, value) => ({ collection, id, value });
const rep = (state, id, more) => record('villageReputation', id, { value: Math.min(Number.MAX_SAFE_INTEGER, villageReputation(state, id) + more) });
const message = (actorId, personId, text, tick) => record('villageTalk', actorId, { personId, text, tick });

function withPerson(fields, run) {
  return (ctx, { actorId, payload }) => {
    if (!hasFields(payload, ['personId', ...fields])) return { reject: 'invalid' };
    const person = personDef(payload.personId);
    if (!person) return { reject: 'invalid' };
    const tick = ctx.state.clock.tick;
    const target = ctx.config.village?.personAt(person.id, tick);
    if (!target) return { reject: 'nothing_there' };
    const problem = checkTarget(ctx, target.pos.map(Math.floor));
    if (problem) return { reject: problem };
    const { day } = timeOf(tick);
    const records = run({ state: ctx.state, actorId, payload, person, tick, day });
    return Array.isArray(records) ? { records, flush: true } : records;
  };
}

export const villageRules = Object.freeze({
  'village.talk': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id, greeting, familiar, quest } = person;
    const daily = state.records.villageDaily?.[id] ?? {};
    const event = villageFestival(tick);
    const text = event?.description ?? (state.records.villageQuest?.[id]?.stage === 'completed'
      ? quest.done : villageReputation(state, id) >= 3 ? familiar : greeting);
    const records = [message(actorId, id, text, tick)];
    if (daily.talkDay !== day) records.push(rep(state, id, 1), record('villageDaily', id, { ...daily, talkDay: day }));
    return records;
  }),
  'village.gift': withPerson(['itemId'], ({ state, actorId, person, tick, day, payload }) => {
    const { id, gift } = person;
    if (payload.itemId !== gift.itemId) return { reject: 'invalid' };
    const daily = state.records.villageDaily?.[id] ?? {};
    if (daily.giftDay === day) return { reject: 'not_needed' };
    const inventory = take(inventoryOf(state, actorId), gift.itemId);
    if (!inventory) return { reject: 'no_material' };
    return [inventoryRecord(actorId, inventory), rep(state, id, 2),
      record('villageDaily', id, { ...daily, giftDay: day }), message(actorId, id, gift.text, tick)];
  }),
  'village.quest.accept': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id, quest } = person;
    if (state.records.villageQuest?.[id]) return { reject: 'not_needed' };
    return [record('villageQuest', id, { stage: 'accepted', day }), message(actorId, id, quest.text, tick)];
  }),
  'village.quest.complete': withPerson([], ({ state, actorId, person, tick, day }) => {
    const { id, quest } = person;
    if (state.records.villageQuest?.[id]?.stage !== 'accepted') return { reject: 'not_ready' };
    const { request, reward } = quest;
    const inventory = take(inventoryOf(state, actorId), request.itemId, request.count);
    if (!inventory) return { reject: 'no_material' };
    const next = toBar(give(inventory, reward.itemId, reward.count), reward.itemId);
    return [inventoryRecord(actorId, next), rep(state, id, 4),
      record('villageQuest', id, { stage: 'completed', day }), message(actorId, id, quest.done, tick)];
  }),
  'village.festival'(ctx, { payload }) {
    if (!hasFields(payload, [])) return { reject: 'invalid' };
    const tick = ctx.state.clock.tick;
    const event = villageFestival(tick);
    if (!event) return { reject: 'not_ready' };
    const market = ctx.config.village?.marketAt();
    if (!market || !walkable(ctx.world, market)) return { reject: 'nothing_there' };
    const problem = checkTarget(ctx, market);
    if (problem) return { reject: problem };
    const { day } = timeOf(tick);
    const { year } = calendarOf(day);
    if (ctx.state.records.villageFestival?.[event.id]?.year === year) return { reject: 'not_needed' };
    const records = [record('villageFestival', event.id, { year, day })];
    for (const { id } of ctx.config.village.peopleAt(tick)) records.push(rep(ctx.state, id, 1));
    return { records, flush: true };
  },
});
