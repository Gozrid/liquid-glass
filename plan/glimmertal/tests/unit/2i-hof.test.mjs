// 2I · hof.js (technik.md 11.11): was „Benutzen“ am Ziel tut, der Hinweis dazu und was der Hof an die Darstellung gibt.
//   node --test plan/glimmertal/tests/unit/2i-hof.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const H = await import(mod('glimmer/hof.js'));
const F = await import(mod('glimmer/content/farm.js'));
const R = await import(mod('glimmer/content/recipes.js'));
const { baseRules } = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));
const { craftRules } = await import(mod('glimmer/sim/crafting.js'));
const { tradeRules } = await import(mod('glimmer/sim/trade.js'));
const { calendarOf } = await import(mod('glimmer/sim/clock.js'));

const RULES = { ...baseRules, ...farmRules, ...craftRules, ...tradeRules };
const POS = [3, 19, 4];
const at = (blockId) => ({ hit: POS, adjacent: [3, 20, 4], blockId });
const CAN = { items: { 'item.tool.can.wood': 1 } };
const use = (args) => H.useOf({ records: {}, actorId: 'a', today: 5, ...args });

test('Reihenfolge aus 11.11: Tier vor Wasser vor Block vor Gericht', () => {
  const hen = { id: 'a7', kind: 'animal.chicken', home: [0, 20, 0], mood: 3 };
  const everything = { animal: { ...hen, ready: true }, waterCell: [1, 19, 1], target: at('block.bed'), held: 'item.food.carrot_soup', inventory: CAN };
  assert.equal(use(everything).kind, 'animal.collect');
  assert.equal(use({ ...everything, animal: hen }).kind, 'animal.pet');
  assert.equal(use({ ...everything, animal: null }).kind, 'can.fill');
  assert.equal(use({ ...everything, animal: null, waterCell: null }).kind, 'rest.start');
  assert.equal(use({ held: 'item.food.carrot_soup' }).kind, 'food.eat');
  assert.equal(use({ held: 'item.food.carrot_soup', target: at('block.grass') }).kind, 'farm.till', 'ein Ziel geht dem Gericht vor');
  assert.equal(use({ held: 'item.food.carrot_soup', target: at('block.stone') }).kind, 'food.eat', 'ein Block ohne Bedeutung hält das Essen nicht auf');
  assert.equal(use({ target: at('block.stone') }), null);
  assert.equal(use({}), null);
});

test('Tier: einsammeln, wenn etwas bereitliegt, sonst einmal am Tag streicheln', () => {
  const goat = { id: 'a9', kind: 'animal.goat', home: [0, 20, 0], mood: 3 };
  assert.deepEqual(use({ animal: { ...goat, ready: true } }), { kind: 'animal.collect', payload: { id: 'a9' }, verb: 'Einsammeln', what: 'Ziegenmilch' });
  assert.deepEqual(use({ animal: goat }), { kind: 'animal.pet', payload: { id: 'a9' }, verb: 'Streicheln', what: 'Ziege' });
  assert.deepEqual(use({ animal: { ...goat, petted: 5 }, target: at('block.grass') }), { none: true }, 'heute schon gestreichelt: nichts, auch nicht der Boden dahinter');
  assert.equal(use({ animal: { ...goat, petted: 4 } }).kind, 'animal.pet', 'gestern zählt nicht');
  assert.equal(use({ animal: { ...goat, petted: 5, ready: true } }).kind, 'animal.collect');
  assert.equal(H.hintOf({ none: true }), '');
});

test('Wasser: füllen nur mit Kanne und solange sie etwas fasst', () => {
  const cell = [2, 19, 2];
  assert.deepEqual(use({ waterCell: cell, inventory: CAN }), { kind: 'can.fill', payload: { pos: cell }, verb: 'Kanne füllen' });
  assert.equal(use({ waterCell: cell, inventory: { items: {} } }), null, 'ohne Kanne');
  const power = R.toolOf(CAN, 'can').power;
  assert.equal(use({ waterCell: cell, inventory: CAN, records: { can: { a: { water: power } } } }), null, 'volle Kanne');
  assert.equal(use({ waterCell: cell, inventory: CAN, records: { can: { a: { water: power - 1 } } } }).kind, 'can.fill');
  assert.equal(use({ waterCell: cell, inventory: CAN, records: { can: { a: { water: power } } }, target: at('block.soil') }).kind, 'farm.water', 'mit voller Kanne gilt das Feld dahinter');
  assert.deepEqual(use({ target: at('block.water'), inventory: CAN }), { kind: 'can.fill', payload: { pos: POS }, verb: 'Kanne füllen' }, 'die Quelle selbst als Ziel');
  assert.equal(use({ target: at('block.water'), inventory: { items: {} } }), null);
});

test('Blöcke des Hofs: Bett, Kiste, Stationen, Trog, Stock, Saatgut', () => {
  assert.deepEqual(use({ target: at('block.bed') }), { kind: 'rest.start', payload: { pos: POS }, verb: 'Schlafen' });
  assert.deepEqual(use({ target: at('block.crate') }), { panel: 'crate', pos: POS, verb: 'Kiste öffnen' });
  for (const [blockId, station] of Object.entries(R.STATIONS)) {
    const u = use({ target: at(blockId) });
    assert.equal(u.panel, 'craft', blockId);
    assert.deepEqual(u.station, station);
    assert.deepEqual(u.pos, POS);
    assert.equal(H.hintOf(u), `Herstellen · ${station.name}`);
  }
  assert.deepEqual(use({ target: at('block.trough') }), { kind: 'animal.feed', payload: { pos: POS }, verb: 'Füttern', what: 'Futter 0 von 20' });
  assert.deepEqual(use({ target: at('block.trough'), held: 'item.animal.cow' }), { kind: 'animal.place', payload: { pos: POS, itemId: 'item.animal.cow' }, verb: 'Einsetzen', what: 'Kuh · noch 4 Plätze frei' });
  assert.equal(use({ target: at('block.trough'), held: 'item.feed' }).kind, 'animal.feed');
  assert.deepEqual(use({ target: at('block.hive') }), { kind: 'hive.collect', payload: { pos: POS }, verb: 'Honig ernten' });
  assert.deepEqual(use({ target: at('block.seeds') }), { kind: 'seed.take', payload: { pos: POS }, verb: 'Saat nehmen' });
});

test('Feld: hacken, säen, gießen, ernten, abräumen', () => {
  const key = POS.join(',');
  assert.deepEqual(use({ target: at('block.grass') }), { kind: 'farm.till', payload: { pos: POS }, verb: 'Hacken' });
  assert.equal(use({ target: at('block.dirt') }).kind, 'farm.till');
  assert.deepEqual(use({ target: at('block.soil'), seed: 'item.seed.lettuce' }), { kind: 'farm.sow', payload: { pos: POS, itemId: 'item.seed.lettuce' }, verb: 'Säen', what: 'Salatsaat' });
  assert.equal(use({ target: at('block.soil'), seed: 'block.plank' }).kind, 'farm.water', 'was keine Saat ist, wird nicht gesät');
  assert.deepEqual(use({ target: at('block.soil') }), { kind: 'farm.water', payload: { pos: POS }, verb: 'Gießen' });
  assert.deepEqual(use({ target: at('block.soil_sown'), weather: 'rain' }), { none: true });
  assert.deepEqual(use({ target: at('block.soil'), today: 2, records: { field: { [key]: { wet: 2 } } } }), { none: true });
  assert.equal(use({ target: at('block.soil'), weather: 'storm', seed: 'item.seed.carrot' }).kind, 'farm.sow');
  const sown = (crop) => use({ target: at('block.soil_sown'), seed: 'item.seed.carrot', records: { field: { [key]: { pos: POS, tilled: 0, crop } } } });
  assert.equal(sown({ id: 'crop.carrot', sown: 1, by: 'a' }).kind, 'farm.water');
  assert.deepEqual(sown({ id: 'crop.carrot', sown: 1, by: 'a', days: 4, ripe: true }), { kind: 'farm.harvest', payload: { pos: POS }, verb: 'Ernten', what: 'Möhre' });
  assert.deepEqual(sown({ id: 'crop.carrot', sown: 1, by: 'a', dead: true }), { kind: 'farm.harvest', payload: { pos: POS }, verb: 'Abräumen' });
  assert.equal(use({ target: at('block.soil_sown') }).kind, 'farm.water', 'ohne Datensatz bleibt es beim Gießen');
});

test('jede Aktion aus useOf und clearOf ist eine Regel der Partie, Nutzdaten in der Form der Regeln', () => {
  const key = POS.join(',');
  const hen = { id: 'a7', kind: 'animal.chicken', home: [0, 20, 0], mood: 3 };
  const cases = [
    use({ animal: { ...hen, ready: true } }), use({ animal: hen }), use({ waterCell: [1, 19, 1], inventory: CAN }),
    use({ target: at('block.bed') }), use({ target: at('block.trough') }), use({ target: at('block.trough'), held: 'item.animal.sheep' }),
    use({ target: at('block.hive') }), use({ target: at('block.seeds') }), use({ target: at('block.grass') }),
    use({ target: at('block.soil'), seed: 'item.seed.carrot' }), use({ target: at('block.soil') }),
    use({ target: at('block.soil_sown'), records: { field: { [key]: { pos: POS, crop: { id: 'crop.carrot', ripe: true } } } } }),
    use({ held: 'item.food.spring_salad' }), H.clearOf(at('block.soil'), {}),
  ];
  const seen = new Set();
  for (const u of cases) {
    assert.ok(u && typeof u.kind === 'string', JSON.stringify(u));
    assert.equal(typeof RULES[u.kind], 'function', `${u.kind} ist keine Regel`);
    assert.ok(u.verb && typeof u.verb === 'string', `${u.kind}: Verb für den Hinweis`);
    const fields = Object.keys(u.payload).sort().join();
    assert.ok(['id', 'pos', 'itemId,pos', 'itemId'].includes(fields), `${u.kind}: ${fields}`);
    seen.add(u.kind);
  }
  assert.deepEqual([...seen].sort(), ['animal.collect', 'animal.feed', 'animal.pet', 'animal.place', 'can.fill', 'farm.clear', 'farm.harvest', 'farm.sow',
    'farm.till', 'farm.water', 'food.eat', 'hive.collect', 'rest.start', 'seed.take']);
});

test('clearOf: nur leerer Ackerboden wird eingeebnet', () => {
  const key = POS.join(',');
  assert.deepEqual(H.clearOf(at('block.soil'), {}), { kind: 'farm.clear', payload: { pos: POS }, verb: 'Einebnen' });
  assert.deepEqual(H.clearOf(at('block.soil'), { field: { [key]: { pos: POS, tilled: 3 } } }).kind, 'farm.clear');
  assert.equal(H.clearOf(at('block.soil'), { field: { [key]: { pos: POS, crop: { id: 'crop.carrot' } } } }), null);
  assert.equal(H.clearOf(at('block.soil_sown'), {}), null);
  assert.equal(H.clearOf(at('block.grass'), {}), null);
  assert.equal(H.clearOf(null, {}), null);
});

test('hintOf: Verb, mit Gegenstand dahinter', () => {
  assert.equal(H.hintOf({ verb: 'Gießen' }), 'Gießen');
  assert.equal(H.hintOf({ verb: 'Säen', what: 'Möhrensaat' }), 'Säen · Möhrensaat');
  assert.equal(H.hintOf(null), '');
});

test('animalAt: das nächste Tier im Blick innerhalb der Reichweite', () => {
  const near = { id: 'a1', kind: 'animal.chicken', home: [0, 20, 0], mood: 3 };
  const far = { id: 'a2', kind: 'animal.cow', home: [40, 20, 40], mood: 3 };
  const tick = 1234;
  const pose = F.animalPose(near, tick).pos;
  const eye = [pose[0], pose[1] + H.ANIMAL_LIFT, pose[2] + 3];
  const dir = [0, 0, -1];
  assert.equal(H.animalAt({ eye, dir, limit: 5, animals: { a1: near, a2: far }, tick })?.id, 'a1');
  assert.equal(H.animalAt({ eye, dir, limit: 1.5, animals: { a1: near }, tick }), null, 'außer Reichweite');
  assert.equal(H.animalAt({ eye, dir: [0, 0, 1], limit: 5, animals: { a1: near }, tick }), null, 'im Rücken');
  assert.equal(H.animalAt({ eye: [eye[0] + 2, eye[1], eye[2]], dir, limit: 5, animals: { a1: near }, tick }), null, 'vorbeigeschaut');
  assert.equal(H.animalAt({ eye, dir, limit: 5, animals: {}, tick }), null);
  // zwei hintereinander: das vordere gewinnt, gleich in welcher Reihenfolge sie im Datensatz stehen
  const behind = { ...near, id: 'a0' };
  const front = { id: 'a5', kind: 'animal.chicken', home: [0, 20, 0], mood: 3 };
  const fp = F.animalPose(front, tick).pos, bp = F.animalPose(behind, tick).pos;
  if (Math.hypot(fp[0] - bp[0], fp[2] - bp[2]) > 0.1) {
    const from = [bp[0], bp[1] + H.ANIMAL_LIFT, bp[2]];
    const d = [fp[0] - bp[0], 0, fp[2] - bp[2]];
    const len = Math.hypot(d[0], d[2]);
    const dirTo = [d[0] / len, 0, d[2] / len];
    const start = [from[0] - dirTo[0] * 2, from[1], from[2] - dirTo[2] * 2];
    assert.equal(H.animalAt({ eye: start, dir: dirTo, limit: 20, animals: { a5: front, a0: behind }, tick })?.id, 'a0', 'das nähere Tier');
  }
});

test('waterAt: erste Wasserzelle im Blickstrahl, Quelle oder abgeleitetes Wasser', () => {
  const blocks = new Map([['5,19,0', 'block.water']]);
  const world = { getBlock: (x, y, z) => blocks.get(`${x},${y},${z}`) || 'block.air' };
  const levels = new Map([['3,19,0', 4]]);
  const water = { levelAt: (x, y, z) => levels.get(`${x},${y},${z}`) || 0 };
  const eye = [0.5, 19.5, 0.5], dir = [1, 0, 0];
  assert.deepEqual(H.waterAt({ eye, dir, limit: 6, world, water }), [3, 19, 0], 'das abgeleitete Wasser liegt näher');
  assert.deepEqual(H.waterAt({ eye, dir, limit: 6, world, water: null }), [5, 19, 0], 'ohne Wassermodell zählt nur die Quelle');
  assert.equal(H.waterAt({ eye, dir, limit: 2, world, water }), null, 'außer Reichweite');
  assert.equal(H.waterAt({ eye, dir: [0, 1, 0], limit: 6, world, water }), null);
});

test('propsOf: Felder, Pflanzen mit Stufe und laufende Aufträge, in fester Reihenfolge', () => {
  const records = {
    field: {
      '2,19,0': { pos: [2, 19, 0], tilled: 0, wet: 7, crop: { id: 'crop.carrot', sown: 1, by: 'a', days: 2 } },
      '1,19,0': { pos: [1, 19, 0], tilled: 0, wet: 6 },
      '3,19,0': { pos: [3, 19, 0], tilled: 0, crop: { id: 'crop.carrot', sown: 1, by: 'a', days: 4, ripe: true } },
      '4,19,0': { pos: [4, 19, 0], tilled: 0, crop: { id: 'crop.pumpkin', sown: 1, by: 'a', days: 3, dead: true } },
      '5,19,0': { pos: [5, 19, 0], tilled: 0, crop: { id: 'crop.carrot', sown: 1, by: 'a' } },
    },
    station: { '9,20,0': { pos: [9, 20, 0], recipeId: 'recipe.food.sauerkraut', ready: 9 }, '8,20,0': { pos: [8, 20, 0], recipeId: 'recipe.food.goat_cheese', ready: 7 } },
  };
  const props = H.propsOf({ records, today: 7 });
  assert.deepEqual(props, [
    { kind: 'field', pos: [1, 19, 0], wet: false },
    { kind: 'field', pos: [2, 19, 0], wet: true },
    { kind: 'crop', pos: [2, 19, 0], id: 'crop.carrot', stage: F.stageOf('crop.carrot', 2), dead: false },
    { kind: 'field', pos: [3, 19, 0], wet: false },
    { kind: 'crop', pos: [3, 19, 0], id: 'crop.carrot', stage: 3, dead: false },
    { kind: 'field', pos: [4, 19, 0], wet: false },
    { kind: 'crop', pos: [4, 19, 0], id: 'crop.pumpkin', stage: F.stageOf('crop.pumpkin', 3), dead: true },
    { kind: 'field', pos: [5, 19, 0], wet: false },
    { kind: 'crop', pos: [5, 19, 0], id: 'crop.carrot', stage: 0, dead: false },
    { kind: 'job', pos: [8, 20, 0], ready: true },
    { kind: 'job', pos: [9, 20, 0], ready: false },
  ]);
  assert.deepEqual(H.propsOf({ records: {}, today: 1 }), []);
  assert.deepEqual(H.propsOf(), []);
});

test('animalProps: Tiere an ihrem Ort zur Uhr, auch zwischen zwei Schritten', () => {
  const records = { animal: {
    a9: { id: 'a9', kind: 'animal.goat', home: [4, 20, 4], mood: 5, ready: true },
    a10: { id: 'a10', kind: 'animal.chicken', home: [0, 20, 0], mood: 2 },
  } };
  const props = H.animalProps({ records, tick: 500.5 });
  assert.deepEqual(props.map((p) => p.key), ['a10', 'a9'], 'Reihenfolge der Kennung als Zeichenfolge');
  const goat = props[1];
  const pose = F.animalPose(records.animal.a9, 500.5);
  assert.deepEqual(goat, { kind: 'animal', id: 'animal.goat', key: 'a9', pos: pose.pos, yaw: pose.yaw, mood: 5, ready: true });
  assert.equal(props[0].ready, false);
  assert.deepEqual(H.animalProps({ records: {}, tick: 0 }), []);
});

test('dateOf: Kalender und Wetter eines Spieltags', () => {
  for (const day of [1, 14, 15, 56, 57, 200]) {
    const d = H.dateOf({ day, seed: 4711 });
    assert.deepEqual({ season: d.season, dayOfSeason: d.dayOfSeason, year: d.year }, (({ season, dayOfSeason, year }) => ({ season, dayOfSeason, year }))(calendarOf(day)));
    assert.equal(d.weather, F.weatherOf(4711, day));
    assert.equal(d.day, day);
  }
  assert.equal(H.dateOf({ day: 1, seed: 1 }).weather, 'sun');
});
