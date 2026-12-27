// k15.test.mjs — Glimmertal, Korrekturen H19, H16, H18 und H20: Ankündigungen, Glimmerwesen, Trog, Vorrang des Beets.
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
