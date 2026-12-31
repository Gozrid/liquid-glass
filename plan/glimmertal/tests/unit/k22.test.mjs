// k22 · Korrekturen H1, H6, H4 und H5: Preise, Erz und Werkzeug, neue Gerichte, verdiente Rezepte — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k22.test.mjs        Einkauf gegen Verkauf: unit/preise.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { mod } from '../lib.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const load = (file) => import(mod(`glimmer/${file}`));
const R = await load('content/recipes.js');
const { itemDef } = await load('content/items.js');
const { WEAPONS } = await load('content/creatures.js');
const { blockTable } = await load('content/catalog.js');
const { createSimulation, baseRules } = await load('sim/actions.js');
const { craftRules } = await load('sim/crafting.js');
const { tradeRules, tradeSystem } = await load('sim/trade.js');
const { friendRecipeLock, recipeNews, villageConversation, villageRules } = await load('sim/village.js');
const { PEOPLE, SIDE_END, SIDE_STORIES, giftOf, personDef } = await load('content/people/index.js');
const { FRIEND_UNLOCKS, RECIPE_GIFTS } = await load('content/people/unlocks.js');
const { STORY_CHAPTERS } = await load('content/catalog.js');
const { CROPS } = await load('content/farm.js');
const { tickAt } = await load('sim/clock.js');
const { createWorld } = await load('world/chunks.js');
const { moveBody, BODY, raycast } = await load('world/collision.js');
const { oreNeed } = await load('sim/building.js');
const { decodeWorld } = await load('save/codec.js');
const { validatePlace } = await load('place-format.js');
const { liftOf } = await load('save/lift.js');
const { applyDeltas } = await load('state.js');
const { oreText, recipeNewsText } = await load('ui/item-info.js');

const blocks = blockTable();
const physics = { moveBody, BODY, raycast };
const RULES = { ...baseRules, ...craftRules, ...tradeRules, ...villageRules };
const BOUNDS = { min: [-16, 0, -16], max: [48, 32, 48] };

/** Prüffeld: Steinboden 12 × 12, darauf extra = [[x, y, z, blockId]…] als gewachsene Blöcke des Orts id. */
function start({ id = 'probe-k22', extra = [], records = {}, systems = [], config = {}, tick = tickAt(1, 8) } = {}) {
  const palette = [...new Set(['block.air', 'block.stone', ...extra.map((c) => c[3])])];
  const cells = Array.from({ length: 144 }, (_, i) => [i % 12, 0, Math.floor(i / 12), 1]);
  cells.push(...extra.map(([x, y, z, b]) => [x, y, z, palette.indexOf(b)]));
  const places = [{ origin: [0, 0, 0], place: { format: 1, id, name: 'Prüffeld', size: [12, 6, 12], palette, cells, anchors: [] } }];
  const actors = Object.fromEntries([['a', [3.5, 1, 3.5]], ['b', [2.5, 1, 2.5]]].map(([who, pos], i) => [who, { id: who, slot: i + 1, pos, yaw: 0, pitch: 0 }]));
  const cp = { format: 1, generator: 0, worldId: 'w-k22', seed: 7, bounds: BOUNDS, rev: 0, places, blockEdits: [], actors, clock: { tick }, records: structuredClone(records), lastActions: {} };
  const world = createWorld({ meta: { seed: 7, generator: 0, bounds: BOUNDS }, places, blocks, edits: [] });
  const sim = createSimulation({ world, state: cp, rules: RULES, config: { reach: 5, tickRate: 20, ...config }, physics, blocks, systems });
  const n = {};
  return {
    sim, world, state: () => sim.readState(), inv: (who) => sim.readState().records.inventory?.[who]?.items ?? {},
    act: (actorId, kind, payload) => sim.submitAction({ actorId, actionId: (n[actorId] = (n[actorId] ?? 0) + 1), kind, payload }).result.reason ?? 'ok',
  };
}
const bag = (items, more = {}) => ({ inventory: { a: { items } }, ...more });

// ---------- H1 ----------
const ORES = ['block.ore_copper', 'block.ore_iron', 'block.ore_glimmer'];
const PICKS = [null, ...R.TIERS];
const NEED = { 'block.ore_copper': 0, 'block.ore_iron': 2, 'block.ore_glimmer': 3 };      // kleinste Stufe in PICKS
const ORE_AT = [5, 1, 3];

test('H1 · jedes Erz mit jeder Spitzhacke: Eisen ab Kupfer, Glimmer ab Eisen, abgelehnt ändert sich nichts', () => {
  for (const ore of ORES) for (const [stage, tier] of PICKS.entries()) {
    const items = tier ? { [`item.tool.pick.${tier}`]: 1 } : {};
    const g = start({ extra: [[...ORE_AT, ore]], records: bag(items) });
    const allowed = stage >= NEED[ore];
    assert.equal(g.act('a', 'block.remove', { pos: ORE_AT }), allowed ? 'ok' : 'no_tool', `${ore} mit ${tier ?? 'der Hand'}`);
    assert.equal(g.world.getBlock(...ORE_AT), allowed ? 'block.air' : ore);
    assert.equal(g.inv('a')[ore] ?? 0, allowed ? 1 : 0);
    if (!allowed) assert.equal(g.state().records.energy, undefined, 'keine Kraft verloren');
  }
});

test('H1 · die beste Spitzhacke im Inventar zählt, die der anderen nicht, eine Axt hilft nicht', () => {
  const extra = [[...ORE_AT, 'block.ore_glimmer']];
  const dig = (inventory) => start({ extra, records: { inventory } }).act('a', 'block.remove', { pos: ORE_AT });
  assert.equal(dig({ a: { items: { 'item.tool.pick.wood': 1, 'item.tool.pick.iron': 1 } } }), 'ok');
  assert.equal(dig({ a: { items: { 'item.tool.axe.glimmer': 1, 'item.tool.hoe.glimmer': 1 } } }), 'no_tool');
  assert.equal(dig({ a: { items: {} }, b: { items: { 'item.tool.pick.glimmer': 1 } } }), 'no_tool');
});

test('H1 · Ausnahme: selbst gesetztes Erz geht mit der bloßen Hand', () => {
  for (const ore of ORES) {
    const g = start({ records: bag({ [ore]: 1 }) });
    assert.equal(g.act('a', 'block.set', { pos: ORE_AT, blockId: ore }), 'ok');
    assert.equal(g.act('a', 'block.remove', { pos: ORE_AT }), 'ok', `${ore} selbst gesetzt`);
  }
});

const copy = (v) => JSON.parse(JSON.stringify(v));
/** Gewachsenes Erz eines Orts in der Welt, wie die Partie ihn setzt: [{ pos, blockId }…]. */
function oresIn(w, placeId) {
  const { origin, place } = w.setting.places.find((p) => p.place.id === placeId);
  const cells = place.cells.map(([x, y, z]) => [x + origin[0], y + origin[1], z + origin[2]]);
  return cells.map((pos) => ({ pos, blockId: w.world.getBlock(...pos) })).filter(({ blockId }) => ORES.includes(blockId));
}
/** Beide Figuren neben pos stellen, ohne Gepäck, Aktionsnummern von vorn. Liefert die offene Welt. */
function bare(checkpoint, pos) {
  const cp = { ...copy(checkpoint), lastActions: {} };
  for (const id of Object.keys(cp.actors)) {
    cp.actors[id].pos = [pos[0] + 0.5, pos[1] - 1, pos[2] + 2.5];
    (cp.records.inventory ??= {})[id] = { items: {} };
  }
  return open(cp);
}
let nextAction = 1000;
const remove = (w, actorId, pos) => w.sim.submitAction({ actorId, actionId: (nextAction += 1), kind: 'block.remove', payload: { pos } }).result.reason ?? 'ok';
/** Jedes Erz der Ader bricht für beide ohne Spitzhacke, auf zwei Geräten mit demselben Stand gleich. */
function veinBreaks(checkpoint, what) {
  const ores = oresIn(open(checkpoint), 'kammgebirge');
  assert.ok(ores.length >= 3 && ores.every(({ blockId }) => blockId === 'block.ore_glimmer'), `${what}: Ader`);
  for (const { pos } of ores) {
    for (const slot of [0, 1]) {
      const at = `${what}: ${pos} für Figur ${slot + 1}`;
      const [host, guest] = [bare(checkpoint, pos), bare(checkpoint, pos)], actorId = host.ids[slot];
      assert.equal(remove(host, actorId, pos), 'ok', at);
      assert.equal(host.world.getBlock(...pos), 'block.air', at);
      assert.equal(oreNeed({ world: guest.world, state: guest.sim.readState() }, actorId, pos), null, `${at}, anderes Gerät`);
    }
  }
}

test('H1 · Ausnahme: die echte Ader im Schritt „Die glitzernde Ader“ bricht ohne Spitzhacke', () => {
  const state = playedWorld('kammgebirge', 'start');
  assert.equal(state.records.story.kammgebirge.step, 'erzader');
  assert.ok(!state.places.some(({ place }) => place.id === 'kammgebirge'), 'der Ort kommt erst über records.storyPlace');
  veinBreaks(state, 'neue Welt');
});

test('H1 · die Ader bleibt auch in alten Welten und an einem versetzten Ort lösbar', () => {
  const dir = new URL('../fixtures/saves/', import.meta.url);
  let seen = 0;
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.glimmertal.world')).sort()) {
    let state = decodeWorld(readFileSync(new URL(file, dir), 'utf8'), { blocks, validatePlace });
    const lift = liftOf(state);
    if (lift) state = applyDeltas(state, [lift]);
    if (!open(state).setting.places.some(({ place }) => place.id === 'kammgebirge')) continue;   // Kapitelwelt ohne Geschichte
    // Haben die beiden dort schon abgebaut, zählt das übrige Erz. Hier geht es um den Ort, also ohne Änderungen.
    veinBreaks({ ...state, blockEdits: [] }, file);
    seen += 1;
  }
  assert.ok(seen >= 6, `${seen} Welten mit Kammgebirge`);
  const moved = playedWorld('kammgebirge', 'start');
  moved.records.storyPlace.kammgebirge.origin[1] += 1;
  veinBreaks(moved, 'versetzt');
});

test('H1 · Gegenprobe: gewachsenes Erz außerhalb des Kammgebirges bleibt bei no_tool', () => {
  const state = playedWorld('kammgebirge', 'start');
  const { origin, place } = open(state).setting.places.find((p) => p.place.id === 'kammgebirge');
  const inside = (pos) => pos.every((v, i) => v >= origin[i] && v < origin[i] + place.size[i]);
  const { world } = open(state), { min, max } = state.bounds, found = {};
  for (let y = min[1]; y < max[1]; y += 1) for (let z = min[2]; z < max[2]; z += 1) for (let x = min[0]; x < max[0]; x += 1) {
    const id = world.getBlock(x, y, z);
    if (NEED[id] && !found[id] && !inside([x, y, z])) found[id] = [x, y, z];
  }
  assert.deepEqual(Object.keys(found).sort(), ['block.ore_glimmer', 'block.ore_iron'], 'beides wächst in den Höhlen');
  for (const [id, pos] of Object.entries(found)) {
    const w = bare(state, pos);
    assert.equal(remove(w, w.ids[0], pos), 'no_tool', `${id} an ${pos}`);
    assert.equal(w.world.getBlock(...pos), id);
  }
  // Kein anderer Ort der Geschichte führt Erz, das eine Spitzhacke verlangt.
  const w = open(state);
  for (const p of w.setting.places) if (p.place.id !== 'kammgebirge') assert.deepEqual(oresIn(w, p.place.id).filter(({ blockId }) => NEED[blockId]), [], p.place.id);
});

test('H1 · der Satz im HUD nennt die Spitzhacke', () => {
  assert.equal(oreText('block.ore_iron'), 'Dafür braucht ihr eine Kupferspitzhacke.');
  assert.equal(oreText('block.ore_glimmer'), 'Dafür braucht ihr eine Eisenspitzhacke.');
  for (const id of ['block.ore_copper', 'block.stone', 'block.air', 'toString']) assert.equal(oreText(id), '');
});

test('H1 · Waffen sind unverkäuflich, Barren billiger, was schon in der Kiste liegt, bleibt und kommt zurück', () => {
  const crate = [5, 1, 2];
  const staff = 'item.weapon.staff';
  for (const { id } of WEAPONS) assert.equal(itemDef(id).sell, undefined, id);
  assert.deepEqual(['item.glimmer.funke', 'item.ingot.copper', 'item.ingot.iron', 'item.ingot.glimmer'].map((id) => itemDef(id).sell), [12, 30, 40, 100]);
  const g = start({
    extra: [[...crate, 'block.crate']], systems: [tradeSystem],
    records: bag({ [staff]: 1 }, { shipping: { main: { items: { [staff]: 2, 'item.ingot.iron': 1 } } }, purse: { main: { coins: 5 } }, calendar: { main: { day: 2 } }, tradeday: { main: { day: 1 } } }),
  });
  assert.equal(g.act('a', 'ship.put', { pos: crate, itemId: staff, count: 1 }), 'not_for_sale');
  g.sim.step(1 / 20, {});
  assert.deepEqual(g.state().records.purse.main, { coins: 45 }, 'nur der Barren ist verkauft');
  assert.deepEqual(g.state().records.shipping.main.items, { [staff]: 2 });
  assert.equal(g.act('a', 'ship.take', { pos: crate, itemId: staff, count: 2 }), 'ok');
  assert.equal(g.inv('a')[staff], 3);
});

// ---------- H4 ----------
const NEW = CROPS.slice(16).map((c) => c.produce);
/** Prüffeld, auf dem jede Person des Dorfs neben den beiden steht. */
const village = { personAt: (id) => (personDef(id) ? { id, pos: [4.5, 1, 3.5] } : null), peopleAt: () => [], marketAt: () => null };
const dorf = (records, more = {}) => start({ records, config: { village }, ...more });

test('H4 · jede der 24 neuen Ernten hat ein Gericht, einen Auftrag oder jemanden, der sie mag, und einen Laden, der sie kauft', () => {
  assert.equal(NEW.length, 24);
  const cooked = new Set(R.RECIPES.flatMap((r) => Object.keys(r.in)));
  const wished = new Set([...PEOPLE.flatMap((p) => [p.gift.itemId, p.alsoLikes.itemId, p.quest.request.itemId]), ...SIDE_STORIES.flatMap((s) => s.steps.flatMap((x) => x.request?.itemId ?? []))]);
  for (const id of NEW) {
    assert.ok(cooked.has(id) || wished.has(id), id);
    const buyers = Object.entries(R.SHOPS).filter(([, shop]) => shop.sell.some((o) => o.itemId === id && o.price === undefined));
    assert.equal(buyers.length, 1, `${id}: genau ein Laden, zum Listenpreis`);
  }
  const count = Object.fromEntries(['lotte', 'gerda', 'anselm', 'fabius'].map((id) => [id, R.SHOPS[id].sell.filter((o) => NEW.includes(o.itemId)).length]));
  assert.deepEqual(count, { lotte: 5, gerda: 10, anselm: 5, fabius: 4 });
});

test('H4 · zwei Lieblingsgeschenke je Person, jedes mit eigenem Dank, zusammen eines in der Woche (G23)', () => {
  assert.equal(new Set(PEOPLE.map((p) => p.alsoLikes.itemId)).size, 12, 'jede mag etwas anderes');
  for (const p of PEOPLE) {
    assert.ok(NEW.includes(p.alsoLikes.itemId) && p.alsoLikes.itemId !== p.gift.itemId, p.id);
    assert.equal(giftOf(p, 'block.stone'), null);
    const [first, second] = [p.gift, p.alsoLikes];
    const g = dorf(bag({ [first.itemId]: 1, [second.itemId]: 2, 'block.stone': 1 }));
    const give = (itemId) => g.act('a', 'village.gift', { personId: p.id, itemId });
    assert.equal(give('block.stone'), 'invalid');
    assert.equal(give(second.itemId), 'ok');
    assert.equal(g.state().records.villageTalk.a.text, second.text);
    assert.equal(g.state().records.villageReputation[p.id].value, 2);
    assert.deepEqual([give(first.itemId), give(second.itemId)], ['not_needed', 'not_needed'], 'diese Woche nichts mehr');
    assert.equal(g.inv('a')[first.itemId], 1);
    assert.equal(dorf({ ...g.state().records }, { tick: tickAt(7, 8) }).act('a', 'village.gift', { personId: p.id, itemId: first.itemId }), 'not_needed', 'am letzten Tag der Woche');
    const next = dorf({ ...g.state().records }, { tick: tickAt(8, 8) });
    assert.equal(next.act('a', 'village.gift', { personId: p.id, itemId: first.itemId }), 'ok', 'nächste Woche das andere');
    assert.equal(next.state().records.villageTalk.a.text, first.text);
    const view = villageConversation(next.state(), p.id, 'a');
    assert.deepEqual([view.gift.itemId, view.alsoLikes.itemId], [first.itemId, second.itemId]);
    assert.ok(!view.alsoLikes.text.includes('{'));
  }
});

test('H4 · Mira und Selma wünschen sich Blumen statt Stoff, auch wenn der Auftrag schon angenommen war', () => {
  for (const [personId, itemId, rewardId] of [['mira', 'item.crop.lavender', 'item.food.herb_tea'], ['selma', 'item.crop.aster', 'item.food.spring_salad']]) {
    const g = dorf(bag({ 'item.cloth': 2, [itemId]: 2 }, { villageQuest: { [personId]: { stage: 'accepted', day: 1 } } }));
    assert.equal(g.act('a', 'village.quest.complete', { personId }), 'ok');
    assert.deepEqual(g.inv('a'), { 'item.cloth': 2, [rewardId]: 2 }, 'der Stoff bleibt');
  }
  const { quest } = personDef('mira');
  assert.ok(2 * itemDef(quest.reward.itemId).sell > 2 * itemDef(quest.request.itemId).sell);
  assert.deepEqual(SIDE_STORIES.find((s) => s.personId === 'mira').steps.find((x) => x.id === 'stoff').request, { itemId: 'item.cloth', count: 1 });
});

// ---------- H5 ----------
const STATION_AT = [5, 1, 3];
const stationBlockOf = (id) => Object.entries(R.STATIONS).find(([, s]) => s.id === id)?.[0];
const STORY = { kammgebirge: { step: 'gipfel', done: [] } };
/** Jede verdiente Freischaltung mit den Datensätzen davor und danach. */
const EARNED = [
  ...RECIPE_GIFTS.map((g) => {
    if (g.quest) return { name: `Auftrag ${g.quest}`, recipes: g.recipes, before: { villageQuest: { [g.quest]: { stage: 'accepted', day: 1 } } }, after: { villageQuest: { [g.quest]: { stage: 'completed', day: 1 } } } };
    if (g.side) return { name: `Geschichte ${g.side}`, recipes: g.recipes, before: { story: STORY, sideStory: { [g.side]: { step: 'x', done: [] } } }, after: { story: STORY, sideStory: { [g.side]: { step: SIDE_END } } } };
    return { name: `Kapitel ${g.chapter.id}`, recipes: g.recipes, before: { story: STORY }, after: { story: { [g.chapter.id]: { step: 'frei', done: [g.chapter.step] } } } };
  }),
  { name: 'Rosweth ab Ruf 4', recipes: ['recipe.food.sage_potatoes', 'recipe.food.spinach_pie'], before: { villageReputation: { rosweth: { value: 3 } } }, after: { villageReputation: { rosweth: { value: 4 } } } },
];

test('H5 · jede Zeile: vorher recipe_locked und nichts verbraucht, danach hergestellt, dazu die Meldung', () => {
  assert.equal(EARNED.length, 11);
  assert.equal(EARNED.flatMap((e) => e.recipes).length, 15);
  for (const { name, recipes, before, after } of EARNED) {
    for (const id of recipes) {
      const r = R.recipeOf(id), station = stationBlockOf(r.station);
      const make = (records) => {
        const g = start({ extra: station ? [[...STATION_AT, station]] : [], records: bag({ ...r.in }, records) });
        const reason = g.act('a', r.days ? 'craft.start' : 'craft.make', { recipeId: id, ...(station ? { pos: STATION_AT } : {}) });
        return [reason, g.inv('a')];
      };
      assert.deepEqual(make(before), ['recipe_locked', { ...r.in }], `${name}: ${id} vorher`);
      assert.deepEqual(make(after), ['ok', r.days ? {} : { ...r.out }], `${name}: ${id} danach`);
      assert.match(friendRecipeLock(id, before), /zeigt es euch|^Rezept ab gemeinsamem Ruf 4 bei Rosweth\.$/);
    }
    assert.deepEqual(new Set(recipeNews(before, after)), new Set(recipes), `${name}: Meldung`);
    assert.deepEqual(recipeNews(after, after), [], 'nur einmal');
  }
  assert.equal(recipeNewsText(['recipe.food.pear_compote']), 'Neues Rezept: Birnenkompott');
  assert.equal(recipeNewsText(['recipe.food.apple_pie', 'recipe.food.cherry_cake']), 'Neue Rezepte: Apfelkuchen und Kirschkuchen');
  assert.equal(recipeNewsText([]), '');
});

test('H5 · jede Bedingung ist erreichbar, der Hinweis nennt sie beim Namen, kein Rezept steht zweimal', () => {
  for (const g of RECIPE_GIFTS) {
    assert.equal(['quest', 'side', 'chapter'].filter((k) => g[k]).length, 1);
    if (g.quest) assert.ok(g.hint.includes(personDef(g.quest).name) && g.hint.includes(`„${personDef(g.quest).quest.title}“`), g.hint);
    if (g.side) {
      const story = SIDE_STORIES.find((s) => s.personId === g.side);
      assert.ok(story.steps.length && g.hint.includes(personDef(g.side).name) && g.hint.includes(`„${story.title}“`), g.hint);
    }
    if (g.chapter) assert.ok(JSON.stringify(STORY_CHAPTERS[g.chapter.id]).includes(`"id":"${g.chapter.step}"`), g.chapter.step);
  }
  const all = [...FRIEND_UNLOCKS.filter((u) => u.kind === 'recipe'), ...RECIPE_GIFTS].flatMap((u) => u.recipes);
  assert.equal(new Set(all).size, all.length);
  for (const id of all) assert.ok(R.recipeOf(id), id);
});

test('H5 · nur neue Gerichte und die fünf Glimmerrezepte sind neu gesperrt, ohne Kammgebirge ist Glimmer offen', () => {
  const GLIMMER = ['ingot', 'tool.hoe', 'tool.can', 'tool.pick', 'tool.axe'].map((x) => (x === 'ingot' ? 'recipe.ingot.glimmer' : `recipe.${x}.glimmer`));
  const OLD = ['recipe.tool.hoe.iron', 'recipe.tool.can.iron', 'recipe.food.honey_milk', 'recipe.food.beet_stew'];      // schon vor H5 ab Ruf
  const fresh = new Set(R.DISHES.slice(24).map((d) => `recipe.food.${d.id}`));
  const locked = (records) => R.RECIPES.map((r) => r.id).filter((id) => friendRecipeLock(id, records));
  const story = locked({ story: STORY });
  for (const id of story) assert.ok(fresh.has(id) || GLIMMER.includes(id) || OLD.includes(id), id);
  assert.deepEqual(new Set(story.filter((id) => GLIMMER.includes(id))), new Set(GLIMMER));
  assert.deepEqual(locked({}).filter((id) => GLIMMER.includes(id)), [], 'Welt ohne Kammgebirge');
});

test('H5 · Minzsaat gibt es bei Rosweth ab Ruf 0, die Versandkiste führt sie weiter', () => {
  const mint = R.SHOPS.rosweth.buy.find((o) => o.itemId === 'item.seed.mint');
  assert.equal(mint.requiredReputation, 0);
  assert.ok(R.CATALOG.includes('item.seed.mint'));
  assert.ok(!FRIEND_UNLOCKS.some((u) => u.offers?.includes('item.seed.mint')));
});
