// k15.test.mjs — Glimmertal, Korrekturen H19, H16, H18 und H20: Ankündigungen, Glimmerwesen, Trog, Vorrang des Beets.
import test from 'node:test';
import assert from 'node:assert/strict';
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
