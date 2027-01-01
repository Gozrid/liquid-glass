// k15.test.mjs — Glimmertal, Korrekturen H19, H16, H18, H20, H17 und H22: Ankündigungen, Glimmerwesen, Trog, Vorrang des Beets, Mittagsschlaf, gemeinsames Essen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { mod } from '../lib.mjs';

const F = await import(mod('glimmer/sim/farm.js'));
const { calendarOf, tickAt, YEAR_DAYS } = await import(mod('glimmer/sim/clock.js'));
const { CROPS } = await import(mod('glimmer/content/farm.js'));

const NAME = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };

// ---------- H19 ----------
/** Ein Morgen des Hofs ohne Partie: Abrechnung von Tag d über den Datensätzen, die danach gelten. */
function morning(records, d) {
  const state = { seed: 7, clock: { tick: tickAt(d, 6) }, records: { ...records, calendar: { main: { day: d } }, farmday: { main: { day: d - 1 } } } };
  const world = { getBlock: (x, y) => (y === 0 ? 'block.soil_sown' : 'block.air'), edits: () => [] };
  const out = { ...records, field: { ...records.field } };
  for (const r of F.farmSystem.run({ state, world, config: {} }).records) if (r.collection === 'field') out.field[r.id] = r.value;
  return out;
}

test('H19 · über zwei Jahre kündigt sich jede Jahreszeit an Tag 12, 13 und 14 an, und die Zahl stimmt mit den verdorrten Pflanzen überein', () => {
  let r = { field: {} };
  const seen = [];
  for (let d = 1; d <= 2 * YEAR_DAYS; d++) {
    const { dayOfSeason: n, season } = calendarOf(d);
    // Zu Beginn jeder Jahreszeit steht von jeder Art etwas, was dort wächst, dazu alle Bäume
    if (n === 1) r.field = Object.fromEntries(CROPS.filter((c) => c.tree || c.seasons.includes(season)).map((c, i) => [`${i},0,0`, { pos: [i, 0, 0], tilled: 0, crop: { id: c.id, sown: 0, by: 'a', days: i % 3 } }]));
    const notes = F.dayNotes(d, r);
    if (n < 12) { assert.deepEqual(notes, [], `Tag ${d}`); r = morning(r, d + 1); continue; }
    assert.equal(notes.length, 1, `Tag ${d}`);
    const next = NAME[calendarOf(d + 15 - n).season], [note] = notes;
    seen.push(n);
    if (n === 12) assert.equal(note, `In drei Tagen beginnt der ${next}.`);
    const said = Number(note.match(/(\d+) (eurer )?Pflanzen/)?.[1] ?? (/Eine/.test(note) ? 1 : 0));
    const before = Object.values(r.field).filter((f) => f.crop.dead).length;
    r = morning(r, d + 1);
    if (n === 13) { assert.ok(note.startsWith(`Übermorgen beginnt der ${next}.`), note); assert.ok(said > 0); }
    if (n === 14) {
      assert.ok(note.startsWith(`Morgen beginnt der ${next}. Erntet heute, was reif ist: `), note);
      assert.equal(Object.values(r.field).filter((f) => f.crop.dead).length - before, said, `Tag ${d}: angekündigt und verdorrt`);
    }
  }
  assert.equal(seen.length, 2 * 4 * 3);
});

const field = (id, crop = {}) => ({ [id]: { pos: [0, 0, 0], crop: { id: `crop.${id}`, ...crop } } });
test('H19 · Wortlaut mit acht, einer und keiner Pflanze', () => {
  const eight = { field: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i, { pos: [i, 0, 0], crop: { id: 'crop.carrot' } }])) };
  assert.deepEqual(F.dayNotes(13, eight), ['Übermorgen beginnt der Sommer. 8 eurer Pflanzen vertragen ihn nicht.']);
  assert.deepEqual(F.dayNotes(14, eight), ['Morgen beginnt der Sommer. Erntet heute, was reif ist: 8 Pflanzen verdorren über Nacht.']);
  assert.deepEqual(F.dayNotes(13, { field: field('carrot') }), ['Übermorgen beginnt der Sommer. Eine eurer Pflanzen verträgt ihn nicht.']);
  assert.deepEqual(F.dayNotes(14, { field: field('carrot') }), ['Morgen beginnt der Sommer. Erntet heute, was reif ist: Eine Pflanze verdorrt über Nacht.']);
  for (const none of [{}, { field: field('carrot', { dead: true }) }, { field: field('marigold') }, { field: field('cherry') }]) {
    assert.deepEqual([F.dayNotes(13, none), F.dayNotes(14, none)], [['Übermorgen beginnt der Sommer.'], ['Morgen beginnt der Sommer.']]);
  }
});

test('H19 · am Abend vor dem Wechsel nur bei reifen Pflanzen, um Mitternacht und um halb zwei jede Nacht', () => {
  const ripe = { field: field('carrot', { ripe: true }) }, at = (day, h, m, r = {}) => F.eveningNote({ day, minute: h * 60 + m }, r)?.id ?? null;
  assert.deepEqual([at(14, 17, 59, ripe), at(14, 18, 0, ripe), at(14, 23, 59, ripe)], [null, 'ernte', 'ernte']);
  assert.deepEqual([at(13, 20, 0, ripe), at(14, 20, 0, { field: field('carrot') }), at(14, 20, 0, { field: field('marigold', { ripe: true }) })], [null, null, null]);
  for (const day of [3, 14]) assert.deepEqual([at(day, 23, 59), at(day, 24, 0), at(day, 25, 29), at(day, 25, 30), at(day, 25, 59)], [null, 'muede', 'muede', 'gleich', 'gleich']);
});

// ---------- H16 ----------
const H = await import(mod('glimmer/hof.js'));
const { itemInfo, infoLine } = await import(mod('glimmer/ui/item-info.js'));
// Oberfläche ohne DOM laden, nur ihre reinen Hilfen (wie k11.test.mjs)
const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} }; export const reducedMotion = coarse;"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  return result;
} });
const HUD = await import(mod('glimmer/ui/hud.js'));
const { createTeacher } = await import(mod('glimmer/ui/controls.js'));
hook.deregister();
const DONE = { finale: { done: ['abspann'] } }, FRUIT = 'item.crop.glimmerberry', SEED = 'item.seed.glimmerberry';
const POS = [3, 19, 4], PLANT = { hit: POS, blockId: 'block.soil_sown' };
const ripeField = (id = 'crop.glimmerberry') => ({ [POS.join()]: { pos: POS, crop: { id, days: 6, ripe: true } } });
const DAY = tickAt(20, 10), NIGHT = tickAt(20, 22);

test('H16 · an der reifen Glimmerpflanze: Tag und Nacht, mit und ohne Beere, mit und ohne eigenes Wesen', () => {
  const use = (tick, held, more = {}) => F.farmUseOf({ target: PLANT, held, actorId: 'a', tick, records: { story: DONE, field: ripeField(), pet: {}, ...more } });
  const NIGHT_ONLY = 'Erst in der Nacht – ab 21 Uhr zeigen sich die Glimmerwesen.', harvest = { kind: 'farm.harvest', payload: { pos: POS }, verb: 'Ernten', what: 'Glimmerbeere' };
  assert.equal(HUD.reasonText('not_now', 'pet.adopt'), NIGHT_ONLY, 'derselbe Satz wie die Ablehnung');
  assert.deepEqual(use(DAY, FRUIT), { none: true, hint: NIGHT_ONLY });
  for (const held of [null, 'item.seed.carrot', 'block.plank']) assert.deepEqual(use(DAY, held), { ...harvest, note: 'ab 21 Uhr kommt Besuch' });
  assert.equal(use(NIGHT, FRUIT).kind, 'pet.adopt');
  assert.deepEqual(use(NIGHT, null), { ...harvest, note: 'Nimm eine Glimmerbeere in die Hand.' });
  // Mit eigenem Wesen, vor dem Finale oder an anderen Pflanzen bleibt es beim schlichten Ernten aus useOf
  for (const more of [{ pet: { a: { kind: 'pet.fox' } } }, { story: {} }, { field: ripeField('crop.carrot') }]) for (const tick of [DAY, NIGHT]) for (const held of [FRUIT, null]) assert.equal(use(tick, held, more), null);
  assert.equal(use(DAY, FRUIT, { pet: { b: { kind: 'pet.fox' } } }).none, true, 'das Wesen der anderen zählt nicht');
  assert.deepEqual(F.farmUseOf({ pet: { wild: true, id: 'pet.fox', field: POS }, held: null, actorId: 'a', tick: NIGHT, records: { story: DONE } }), { none: true, hint: 'Nimm eine Glimmerbeere in die Hand.' });
});

test('H16 · handUse: Tier und Wasser vor der Pflanze gehen vor', () => {
  const view = { target: PLANT, held: null, actorId: 'a', tick: DAY, today: 20, records: { story: DONE, field: ripeField() }, inventory: { items: { 'item.tool.can.wood': 1 } } };
  assert.equal(H.handUse(view).note, 'ab 21 Uhr kommt Besuch');
  assert.equal(H.hintOf(H.handUse(view)), 'Ernten · Glimmerbeere');
  assert.equal(H.handUse({ ...view, animal: { id: 'x', kind: 'animal.cow' } }).kind, 'animal.pet');
  assert.equal(H.handUse({ ...view, held: FRUIT, waterCell: [3, 19, 3] }).kind, 'can.fill');
  assert.equal(H.handUse({ ...view, held: FRUIT }).none, true);
});

test('H16 · ein wildes Glimmerwesen im Blick sperrt nichts: Der Satz kommt nur, wenn „Benutzen“ sonst nichts zu tun hätte', () => {
  const SAY = 'Nimm eine Glimmerbeere in die Hand.', BACK = [3, 19, 3], WELL = [3, 19, 2];
  const pet = { wild: true, id: 'pet.fox', pos: [3.5, 20, 4.5], field: POS }, carrot = (more) => ({ [BACK.join()]: { pos: BACK, crop: { id: 'crop.carrot', days: 9, ...more } } });
  const use = ({ target = null, held = null, field = {}, records = {}, ...more } = {}) => H.handUse({ target: target && { hit: BACK, blockId: target }, held, pet, actorId: 'a', tick: NIGHT, today: 20,
    inventory: { items: { 'item.feed': 3 } }, records: { story: DONE, pet: {}, field: { ...ripeField(), ...field }, ...records }, ...more });
  const ripe = { target: 'block.soil_sown', field: carrot({ ripe: true }) };
  for (const held of [null, 'block.plank']) assert.equal(H.hintOf(use({ ...ripe, held })), 'Ernten · Möhre');
  assert.equal(use({ target: 'block.soil_sown', field: carrot({ dead: true }) }).verb, 'Abräumen');
  assert.equal(use({ target: 'block.crate' }).panel, 'crate');
  assert.equal(use({ target: 'block.chest' }).panel, 'chest');
  assert.equal(use({ target: 'block.bed' }).kind, 'rest.start');
  assert.equal(use({ target: 'block.trough', held: 'block.plank' }).kind, 'animal.feed');
  assert.equal(use({ target: 'block.soil' }).kind, 'farm.water');
  assert.equal(use({ held: 'item.food.leek_pie' }).kind, 'food.eat', 'Essen ohne Ziel');
  assert.equal(use({ waterCell: WELL, inventory: { items: { 'item.tool.can.wood': 1 } } }).kind, 'can.fill');
  assert.equal(use({ animal: { id: 'x', kind: 'animal.cow' } }).kind, 'animal.pet');
  // Sonst nichts zu tun: kein Ziel, nasses Beet, voller Trog, heute schon gestreichelt
  const nothing = { none: true, hint: SAY };
  assert.deepEqual(use(), nothing);
  assert.deepEqual(use({ target: 'block.stone' }), nothing);
  assert.deepEqual(use({ target: 'block.soil_sown', field: { [BACK.join()]: { pos: BACK, wet: 20, crop: { id: 'crop.carrot', days: 1 } } } }), nothing);
  assert.deepEqual(use({ target: 'block.trough', records: { trough: { [BACK.join()]: { feed: 20 } } } }), nothing);
  assert.deepEqual(use({ animal: { id: 'x', kind: 'animal.cow', petted: 20 } }), nothing);
  const plant = { target: PLANT, pet, actorId: 'a', tick: NIGHT, today: 20, records: { story: DONE, pet: {}, field: ripeField() } };
  // Mit der Beere in der Hand geht das Wesen vor, an der Pflanze selbst bleibt die zweite Zeile
  assert.equal(use({ ...ripe, held: FRUIT }).kind, 'pet.adopt');
  assert.deepEqual([H.hintOf(H.handUse(plant)), H.handUse(plant).note], ['Ernten · Glimmerbeere', SAY]);
});

test('H16 · Fabius an der Glimmerbeersaat und der Satz auf der Morgenkarte', () => {
  const says = 'Fabius sagt: „Lasst eine stehen und kommt nachts wieder. Aber leise.“', stand = { day: 20, records: { story: DONE }, actorId: 'a' };
  assert.ok(itemInfo(SEED, stand).text.endsWith(`. ${says}`));
  assert.ok(!infoLine(SEED, stand).includes('“ ·'));
  for (const s of [{ ...stand, records: {} }, { ...stand, records: { story: DONE, pet: { a: { kind: 'pet.moth' } } } }]) assert.ok(!itemInfo(SEED, s).text.includes('Fabius'));
  const note = 'Eure Glimmerbeeren sind reif. Heute Nacht könnte jemand vorbeikommen, der sie mag.', me = { actorId: 'a', berries: true };
  const records = { story: DONE, field: ripeField() };
  assert.deepEqual(F.dayNotes(5, records, me), [note]);
  assert.deepEqual(F.dayNotes(5, records, { ...me, berries: false }), []);
  assert.deepEqual(F.dayNotes(5, { ...records, pet: { a: { kind: 'pet.fox' } } }, me), []);
  assert.deepEqual(F.dayNotes(5, { field: ripeField() }, me), []);
  assert.equal(F.dayNotes(5, { story: DONE, field: ripeField('crop.starlily') }, me)[0].slice(0, 23), 'Eure Glimmerpflanzen si');
  assert.equal(F.dayNotes(14, records, me).length, 2, 'Jahreszeit zuerst, dann der Hof');
});

// ---------- H18 ----------
const { FEED } = await import(mod('glimmer/content/farm.js'));
const TROUGH = { hit: POS, blockId: 'block.trough' };
const living = (...kinds) => Object.fromEntries(kinds.map((k, i) => [`t${i}`, { id: `t${i}`, kind: `animal.${k}`, home: POS, born: 1, fed: 5, since: 0, mood: 3 }]));

test('H18 · am Trog steht, wie viel drin ist und wie lange es reicht', () => {
  const see = (feed, animal, items = { [FEED]: 9 }) => H.useOf({ target: TROUGH, inventory: { items }, actorId: 'a', records: { animal, trough: { [POS.join()]: { pos: POS, feed } } } });
  const text = (...args) => H.hintOf(see(...args));
  assert.equal(text(3, living('cow')), 'Füttern · Futter 3 von 20 · reicht bis morgen');
  assert.equal(text(10, living('cow')), 'Füttern · Futter 10 von 20 · reicht 5 Tage');
  assert.equal(text(10, living('cow', 'chicken', 'sheep', 'goat')), 'Füttern · Futter 10 von 20 · reicht 2 Tage');
  assert.equal(text(1, living('cow')), 'Füttern · Futter 1 von 20 · reicht nicht für alle');
  assert.equal(text(0, living('cow')), 'Füttern · Futter 0 von 20');
  assert.equal(text(3, {}), 'Füttern · Futter 3 von 20', 'ohne Tiere an diesem Trog');
  assert.deepEqual(see(20, living('cow')), { none: true, hint: 'Futter 20 von 20' });
  assert.deepEqual(see(3, living('cow'), {}), { none: true, hint: 'Futter 3 von 20 · du hast keins dabei' });
});

test('H18 · zwei Tröge mit zehn Futter bekommen je fünf, viermal füllt einen Trog', () => {
  const B = [5, 19, 4], state = { clock: { tick: DAY }, actors: {}, records: { inventory: { a: { items: { [FEED]: 10 } } }, trough: {} } };
  const ctx = { state, actor: { pos: [4.5, 19, 5.5] }, config: { reach: 6 }, physics: { BODY: { eye: 1.6 } }, world: { inBounds: () => true, getBlock: () => 'block.trough' } };
  const feed = (pos) => {
    const out = F.farmRules['animal.feed'](ctx, { actorId: 'a', payload: { pos } });
    for (const r of out.records ?? []) state.records[r.collection][r.id] = r.value;
    return out.reject ?? null;
  };
  const stand = () => [POS, B].map((p) => state.records.trough[p.join()]?.feed ?? 0).concat(state.records.inventory.a.items[FEED] ?? 0);
  assert.equal(feed(POS), null); assert.equal(feed(B), null);
  assert.deepEqual(stand(), [5, 5, 0]);
  assert.equal(feed(POS), 'no_material');
  state.records.inventory.a.items = { [FEED]: 40 };
  for (let i = 0; i < 3; i++) assert.equal(feed(POS), null);
  assert.deepEqual([stand(), feed(POS)], [[20, 5, 25], 'full']);
});

test('H18 · Stroh im Bild nach Füllstand, Hunger auf der Morgenkarte', async () => {
  const levels = [0, 1, 7, 8, 14, 15, 20].map((feed) => H.troughProps({ records: { trough: { [POS.join()]: { pos: POS, feed } } }, troughs: [POS] })[0]?.level ?? 0);
  assert.deepEqual(levels, [0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual(H.troughProps({ records: { trough: { [POS.join()]: { pos: POS, feed: 9 } } }, troughs: [] }), [], 'der Trog steht nicht mehr');
  const { propParts } = await import(mod('glimmer/render/actors.js'));
  const height = [1, 2, 3].map((level) => Math.max(...propParts({ kind: 'feed', pos: POS, level }).map((p) => p.m[13] - POS[1] - 1)));
  assert.ok(height[0] > 0 && height[0] < height[1] && height[1] < height[2] && height[2] < 0.25, String(height));
  assert.deepEqual(propParts({ kind: 'feed', pos: POS, level: 0 }), []);
  const at = (animal, day = 6) => F.dayNotes(6, { animal, farmday: { main: { day } } });
  const hungry = living('cow'), fed = living('cow', 'goat');
  assert.deepEqual(at(hungry), ['Die Kuh fand nichts im Trog.']);
  assert.deepEqual(at(fed), ['2 Tiere fanden nichts im Trog.']);
  fed.t0.fed = 6;
  assert.deepEqual(at(fed), ['Die Ziege fand nichts im Trog.']);
  assert.deepEqual([at(hungry, 5), at({ t0: { ...hungry.t0, born: 6 } })], [[], []], 'noch nicht abgerechnet · heute erst gekommen');
});

// ---------- H20 ----------
test('H20 · Fuchs und Schaf zwischen Auge und Beet: Saat sät, Kanne gießt, leere Hand streichelt, Mitbringsel geht vor', () => {
  const field = (more = {}) => ({ [POS.join()]: { pos: POS, tilled: 0, ...more } });
  const free = { hit: POS, blockId: 'block.soil' }, grass = { hit: POS, blockId: 'block.grass' };
  const items = { 'item.seed.carrot': 3, 'item.tool.can.wood': 1, 'item.tool.hoe.wood': 1, 'item.fertilizer': 2, [FEED]: 4 };
  const base = { actorId: 'a', tick: DAY, today: 20, inventory: { items }, target: free };
  const fox = (gift) => ({ pet: { owner: 'a', id: 'pet.fox' }, records: { field: field(), can: { a: { water: 9 } }, pet: { a: { kind: 'pet.fox', mood: 3, ...(gift ? { gift: { itemId: 'item.egg', count: 1 } } : {}) } } } });
  const sheep = (ready) => ({ animal: { id: 's', kind: 'animal.sheep', mood: 3, ...(ready ? { ready: true } : {}) }, records: { field: field(), can: { a: { water: 9 } } } });
  const kind = (front, held, more = {}) => H.handUse({ ...base, ...front, held, seed: held?.startsWith('item.seed.') ? held : null, ...more })?.kind;
  const growing = (front) => ({ target: PLANT, records: { ...front.records, field: field({ crop: { id: 'crop.carrot', days: 1 } }) } });
  for (const [front, pat] of [[fox(), 'pet.pet'], [sheep(), 'animal.pet']]) {
    assert.equal(kind(front, 'item.seed.carrot'), 'farm.sow');
    assert.equal(kind(front, 'item.tool.can.wood'), 'farm.water');
    assert.equal(kind(front, 'item.tool.hoe.wood', { target: grass }), 'farm.till');
    assert.equal(kind(front, 'item.fertilizer', growing(front)), 'farm.fertilize');
    assert.equal(kind(front, FEED, { target: TROUGH }), 'animal.feed');
    assert.equal(kind(front, null), pat, 'leere Hand');
    assert.equal(kind(front, 'block.plank'), pat, 'etwas anderes in der Hand');
    assert.equal(kind(front, 'item.seed.carrot', { target: null }), pat, 'kein Beet dahinter');
    assert.equal(kind(front, 'item.seed.carrot', { target: grass }), pat, 'Gras ist kein Beet');
    assert.equal(kind(front, 'item.tool.can.wood', { weather: 'rain' }), pat, 'das Beet ist schon nass');
  }
  for (const held of ['item.seed.carrot', 'item.tool.can.wood', null]) {
    assert.equal(kind(fox(true), held), 'pet.collect');
    assert.equal(kind(sheep(true), held), 'animal.collect');
  }
});

// ---------- H17 ----------
const { Hofpaar, startWorld, nearBlock, clock: K } = await import('../fixtures/jahr.mjs');
const V = await import(mod('glimmer/sim/village.js'));
const BED = { hit: POS, blockId: 'block.bed' };
const bedsOf = (pair) => ['bed.1', 'bed.2'].map((id) => nearBlock(pair, 'block.bed', pair.anchor(id)));

for (const n of [10, 14, 20]) {
  test(`H17 · Tageslänge ${n}: 11:59 abgelehnt, 12:00 angenommen, eine allein beendet den Tag nicht, zusammen ist es 6 Uhr mit 100`, (t) => {
    const c = K.clockFor(n), start = startWorld(t.mock);
    start.records.world.info.dayLength = n;
    const pair = new Hofpaar(start), beds = bedsOf(pair);
    pair.approach(pair.a, beds[0], true);
    pair.approach(pair.b, beds[1], true);
    pair.jumpClock(c.tickAt(1, 11, 59));
    pair.act(pair.a, 'rest.start', { pos: beds[0] }, 'too_early');
    pair.jumpClock(c.tickAt(1, 12));
    pair.act(pair.a, 'rest.start', { pos: beds[0] });
    for (let i = 0; i < 100; i++) pair.step();
    assert.deepEqual([c.timeOf(pair.tick).day, c.timeOf(pair.tick).hour, !!pair.records.rest?.[pair.a]], [1, 12, true]);
    pair.act(pair.b, 'rest.start', { pos: beds[1] });
    assert.equal(pair.tick <= c.tickAt(2, 6) && pair.state.clock.tick, c.tickAt(2, 6));
    pair.step();
    assert.deepEqual([pair.a, pair.b].map((id) => K.energyOf(pair.state, id).value), [100, 100]);
  });
}

test('H17 · die Abrechnung nach Mittagsschlaf gleicht der nach Schlaf um 22 Uhr', (t) => {
  const CELLS = [[10, 0, 10], [11, 0, 10]];
  const start = startWorld(t.mock);
  start.records.shipping = { main: { items: { 'item.crop.carrot': 4 } } };
  const probe = new Hofpaar(structuredClone(start)), beds = bedsOf(probe), trough = nearBlock(probe, 'block.crate').map((v, i) => v + (i === 1 ? 3 : 0));
  start.blockEdits.push({ pos: trough, blockId: 'block.trough' }, ...CELLS.map((_, i) => ({ pos: [trough[0] + 1 + i, trough[1], trough[2]], blockId: 'block.soil_sown' })));
  start.blockEdits.sort((a, b) => a.pos[1] - b.pos[1] || a.pos[2] - b.pos[2] || a.pos[0] - b.pos[0]);
  start.records.field = Object.fromEntries(CELLS.map((_, i) => { const pos = [trough[0] + 1 + i, trough[1], trough[2]]; return [pos.join(), { pos, tilled: 0, ...(i ? {} : { wet: 1 }), crop: { id: 'crop.carrot', sown: 0, by: probe.a, days: 1 } }]; }));
  start.records.trough = { [trough.join()]: { pos: trough, feed: 1 } };
  start.records.animal = Object.fromEntries(['h1', 'h2'].map((id) => [id, { id, kind: 'animal.chicken', home: trough, born: 1, since: 0, mood: 3 }]));
  const night = (hour) => {
    const pair = new Hofpaar(structuredClone(start));
    pair.approach(pair.a, beds[0], true);
    pair.approach(pair.b, beds[1], true);
    pair.jumpClock(K.tickAt(1, hour));
    pair.act(pair.a, 'rest.start', { pos: beds[0] });
    pair.act(pair.b, 'rest.start', { pos: beds[1] });
    for (let i = 0; i < 4; i++) pair.step();
    return pair.state;
  };
  const noon = night(12), late = night(22);
  assert.deepEqual(noon.records, late.records);
  assert.equal(noon.clock.tick, late.clock.tick);
  assert.ok(noon.records.purse.main.coins > start.records.purse.main.coins, 'verkauft');
  assert.ok(Object.values(noon.records.field).some((f) => f.crop.days > 1), 'gewachsen');
  assert.ok(Object.values(noon.records.animal).some((a) => a.fed === 2 || a.fed === 1), 'gefressen');
});

test('H17 · Hinweis am Bett: vor 18 Uhr „Bis morgen ausruhen“, dazu, was heute noch ansteht', () => {
  const hint = (more) => H.hintOf(H.handUse({ target: BED, actorId: 'a', ...more }));
  assert.equal(hint({ minute: 720 }), 'Bis morgen ausruhen');
  assert.equal(hint({ minute: 1079, ahead: 'heute ist noch Lichterabend' }), 'Bis morgen ausruhen · heute ist noch Lichterabend');
  assert.equal(hint({ minute: 1080, ahead: 'heute ist noch Lichterabend' }), 'Schlafen');
  assert.equal(hint({ minute: 1500 }), 'Schlafen');
  const winter = 3 * 14 + 12, at = (day, h, m, records = {}) => V.festivalAhead(tickAt(day, h, m), records);
  assert.deepEqual([at(winter, 6, 0), at(winter, 12, 0), at(winter, 21, 59)], ['Lichterabend', 'Lichterabend', 'Lichterabend']);
  assert.deepEqual([at(winter, 22, 0), at(winter, 1, 0), at(winter - 1, 12, 0)], [null, null, null]);
  const been = (year) => ({ villageFestival: { lanterns: { year, day: winter } } });
  assert.deepEqual([at(winter, 12, 0, been(1)), at(winter + 56, 12, 0, been(1))], [null, 'Lichterabend'], 'schon mitgefeiert · im nächsten Jahr wieder');
  const one = (by, more) => ({ villageFestival: { lanterns: { year: 1, day: winter, by, ...more } } }), two = { a: 'block.lantern', b: 'block.lantern' };
  assert.deepEqual([at(winter, 18, 0, one({ a: 'block.lantern' })), at(winter, 18, 0, one(two)), at(winter, 18, 0, one(two, { shared: 1 }))], ['Lichterabend', 'Lichterabend', null], 'G21: erst der Faden auf die große Laterne erledigt es');
  const spring = (by) => at(12, 12, 0, { villageFestival: { blossom: { year: 1, day: 12, by } } });
  assert.deepEqual([spring({ a: 'x' }), spring({ a: 'x', b: 'x' })], ['Blütenfest', null], 'sonst genügen beide Beiträge');
});

// ---------- H22 ----------
const C = await import(mod('glimmer/sim/crafting.js'));
const { energyOf } = K;
const SOUP = 'item.food.carrot_soup', TABLE = [3, 1, 3];
/** Zwei Figuren am Tisch, beide satt. eat(id) → Grund oder null, danach gilt das Ergebnis. */
function meals({ a = [4.5, 1, 3.5], b = [2.5, 1, 3.5], energy = 100 } = {}) {
  const world = { getBlock: (...p) => (p.join() === TABLE.join() ? 'block.table' : 'block.air'), inBounds: () => true };
  const actors = { a: { id: 'a', pos: a }, b: { id: 'b', pos: b } };
  const state = { clock: { tick: tickAt(5, 12) }, actors, records: { inventory: Object.fromEntries(['a', 'b'].map((id) => [id, { items: { [SOUP]: 5 } }])), energy: { a: { value: energy, max: 100 }, b: { value: energy, max: 100 } }, meal: {} } };
  let last = null;
  return { state, last: () => last, eat(id, itemId = SOUP) {
    last = C.craftRules['food.eat']({ state, actor: actors[id], world, config: { reach: 5 }, physics: { BODY: { eye: 1.62 } } }, { actorId: id, payload: { itemId, pos: TABLE } });
    for (const r of last.records ?? []) (state.records[r.collection] ??= {})[r.id] = r.value;
    return last.reject ?? null;
  } };
}

test('H22 · satt am selben Tisch: beide dürfen, allein bleibt es bei „satt“, nach 31 Sekunden auch', () => {
  const m = meals();
  assert.equal(m.eat('a'), null, 'die andere steht am Tisch');
  assert.equal(C.sharedMeal(m.last()), null, 'eine allein');
  m.state.clock.tick += 600;
  assert.equal(m.eat('b'), null);
  assert.equal(C.sharedMeal(m.last()), 5);
  assert.deepEqual(['a', 'b'].map((id) => [energyOf(m.state, id).value, m.state.records.meal[id].shared]), [[100, 5], [100, 5]]);
  assert.equal(m.eat('a'), null);
  assert.equal(C.sharedMeal(m.last()), null, 'einmal am Tag');

  const alone = meals({ b: [9.5, 1, 3.5] });
  assert.equal(alone.eat('a'), 'full', 'sechs Blöcke vom Tisch');
  assert.equal(alone.state.records.inventory.a.items[SOUP], 5, 'nichts verschwendet');
  alone.state.actors.b.pos = [7.5, 1, 3.5];
  assert.equal(alone.eat('a'), null, 'genau vier Blöcke');

  // b isst und geht: 30 Sekunden lang darf a mitessen, danach nicht mehr
  for (const [ticks, reason] of [[600, null], [620, 'full']]) {
    const left = meals();
    assert.equal(left.eat('b'), null);
    left.state.actors.b.pos = [30.5, 1, 3.5];
    left.state.clock.tick += ticks;
    assert.equal(left.eat('a'), reason, `${ticks / 20} Sekunden`);
  }
  const hungry = meals({ energy: 10 });
  hungry.eat('b'); hungry.state.clock.tick += 620; hungry.eat('a');
  assert.equal(C.sharedMeal(hungry.last()), null, '31 Sekunden: kein Bonus');
});

test('H22 · Hinweis am Tisch, bis es einmal geklappt hat, und das Herz über der Figur', async () => {
  const use = (tip) => H.hintOf(H.handUse({ target: { hit: TABLE, blockId: 'block.table' }, held: 'item.food.leek_pie', actorId: 'a', tip }));
  assert.equal(use(true), 'Essen · Lauchkuchen · zu zweit gibt es mehr');
  assert.equal(use(false), 'Essen · Lauchkuchen');
  let saved = null;
  const first = createTeacher({ save: (s) => { saved = s; } });
  assert.equal(first.knows('tisch'), false);
  first.learn('tisch');
  assert.deepEqual([saved.seen, createTeacher({ saved }).knows('tisch')], [['tisch'], true]);
  const { actorParts, HEART_TIME } = await import(mod('glimmer/render/actors.js'));
  const count = (more) => actorParts({ id: 'a', slot: 1, pos: [0, 0, 0], yaw: 0, ...more }).length;
  const heart = count({ gesture: { kind: 'heart', age: 1 } }) - count({});
  assert.ok(heart > 0);
  assert.equal(count({ heart: 1 }) - count({}), heart, 'dasselbe Herz wie bei der Geste');
  assert.equal(count({ heart: HEART_TIME }), count({}));
});
