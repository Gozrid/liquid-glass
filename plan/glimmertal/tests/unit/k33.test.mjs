// k33 · Finale im Bild (G9) — reine Prüfung in Node:
//   node --test plan/glimmertal/tests/unit/k33.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { creditsWait, fairSky, feastDay, rideOf, CREDITS_REST } = await import(mod('glimmer/finale.js'));
const { festDecor, FEST_DECOR } = await import(mod('glimmer/content/people/festschmuck.js'));
const { festGifts, festShow } = await import(mod('glimmer/content/people/festbeitrag.js'));
const { festivalToday } = await import(mod('glimmer/sim/village.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));

const finale = (...done) => ({ story: { finale: { done } } });
const ground = { day: 9, placeId: 'weidenhang', pos: [0, 20, 0] };

test('Wetter · Über den Wolken scheint immer die Sonne, auf der Ballonwiese darunter nicht', () => {
  assert.equal(fairSky({ records: {}, day: 1, placeId: 'himmelsinseln', pos: [31, 45, -40] }), true);
  assert.equal(fairSky({ records: {}, day: 1, placeId: 'himmelsinseln', pos: [27, 20, -25] }), false);
  assert.equal(fairSky({ records: {}, day: 1, placeId: null, pos: [27, 60, -25] }), false);
  const w = open(playedWorld('finale', 'gabe'));
  for (const id of ['korb-inseln', 'harfe-nord', 'harfe-sued', 'waechter', 'kronenplatz', 'herz']) assert.ok(w.anchor('himmelsinseln', id)[1] >= 40, id);
});

test('Wetter · Ab vereint überall, bis der Tag des Abspanns zu Ende ist', () => {
  assert.equal(fairSky({ records: finale('krone'), ...ground }), false);
  assert.equal(fairSky({ records: finale('krone', 'vereint'), ...ground }), true);
  const after = { ...finale('vereint', 'gabe', 'abspann'), villagePace: { main: { day: 9 } } };
  assert.equal(fairSky({ records: after, ...ground }), true);
  assert.equal(fairSky({ records: after, ...ground, day: 10 }), false);
  assert.equal(fairSky({ records: finale('vereint', 'gabe', 'abspann'), ...ground }), false, 'alte Welt ohne Tag');
});

test('Abspann · Nach S25 sofort, sonst erst nach zwölf Sekunden Ruhe', () => {
  const how = (h) => creditsWait({ sceneSeen: { 'finale.tal': { day: 1, how: h } } });
  assert.deepEqual([how('gespielt'), how('uebersprungen'), how('aus'), how('alt'), how('fehler'), creditsWait({})], [0, 0, 12, 12, 12, 12]);
  assert.equal(CREDITS_REST, 12);
});

test('Abspann · Der Schritt sagt, was zu sehen ist, und das Herz nennt „Zusehen“', () => {
  const step = STORY_CHAPTERS.finale.steps.find((s) => s.id === 'abspann');
  assert.equal(step.text.both, 'Seht hinunter ins Tal. Das Licht läuft durch die Wurzeln nach Hause.');
  assert.deepEqual(step.use, { verb: 'Zusehen', what: 'Herz der Krone' });
});

test('Fest · Der Tag des Abspanns und zwei danach', () => {
  const r = { villagePace: { main: { day: 30 } } };
  assert.deepEqual([29, 30, 31, 32, 33].map((d) => feastDay(r, d)), [false, true, true, true, false]);
  assert.equal(feastDay({}, 1), false);
});

const plan = (w, more = {}) => festDecor({ season: 'finale', name: 'feier', market: w.anchor('lindhain', 'market'), getBlock: w.world.getBlock, isSolid: (id) => w.blocks.list[w.blocks.index[id]]?.solid === true, ...more });
test('Fest · Im Dorf hängt alles an einem Dach, hoch genug für jeden Kopf und frei in der Luft', () => {
  const w = open(playedWorld('finale', 'gabe')), out = plan(w), market = w.anchor('lindhain', 'market');
  assert.equal(out.props.length, FEST_DECOR.finale.props.length, 'nichts fällt weg');
  assert.ok(out.props.some((p) => p.mode === 'wimpel') && out.props.some((p) => p.mode === 'laternen') && out.props.some((p) => p.kind === 'laterne'));
  assert.equal(out.lights.length, 3);
  for (const p of out.props) {
    assert.match(p.id, /^feier\.\d+$/);
    const low = p.kind === 'girlande' ? 0.16 * p.radius + 0.43 : 0.62;
    assert.ok(p.pos[1] - low - market[1] > 2.1, `${p.id} hängt zu tief`);
    if (p.kind !== 'girlande') continue;
    for (let k = -p.radius; k <= p.radius; k += 0.25) for (const dy of [0, -0.4]) {
      const at = [p.pos[0] + (p.yaw ? 0 : k), p.pos[1] - 0.16 * p.radius * (1 - (k / p.radius) ** 2) + dy, p.pos[2] + (p.yaw ? k : 0)];
      if (Math.abs(k) < p.radius) assert.equal(w.world.getBlock(...at.map(Math.floor)), 'block.air', `${p.id} bei ${at}`);
    }
  }
});
test('Fest · Fehlt ein Dach, fehlt nur, was daran hinge', () => {
  const w = open(playedWorld('finale', 'gabe')), m = w.anchor('lindhain', 'market'), gone = [m[0] - 6, m[1] + 3, m[2] - 3].join();
  assert.equal(plan(w, { getBlock: (...p) => (p.join() === gone ? 'block.air' : w.world.getBlock(...p)) }).props.length, FEST_DECOR.finale.props.length - 1);
  assert.equal(plan(w, { market: null }).props.length, 0);
});

/** Was am Spieltag day im Dorf hängt und wie hell, zusammengesetzt wie in der Partie. main: Tag des Abspanns, age: Sekunden seit dem gemeinsamen Moment. */
function glow(w, { day, main, saved = null, age = null, hour = 21 }) {
  const records = { story: { finale: { done: ['abspann'] } }, villagePace: { main: { day: main } } }, event = festivalToday(tickAt(day, hour), records), market = w.anchor('lindhain', 'market');
  const festive = event && plan(w, { season: event.season, name: 'fest', after: true }), cheerful = feastDay(records, day) ? plan(w) : null;
  const show = festShow({ festive, cheerful, event, saved, day, age }), own = event ? festGifts({ season: event.season, saved, market, well: true, age }) : { props: [], lights: [] };
  const lamps = [...show.props, ...own.props].filter((p) => p.glow && p.mode !== 'wimpel');
  return { lamps, cheer: lamps.filter((p) => p.id.startsWith('feier.')), hell: lamps.filter((p) => p.glow > 1).length, lights: show.lights };
}
const EVE = 54, by = { a: 'block.lantern', b: 'block.lantern' };
test('Lichterabend · Endet der Abspann am Tag davor, brennt vor dem Faden keine Laterne hell', () => {
  const w = open(playedWorld('finale', 'gabe'));
  for (const main of [EVE - 2, EVE - 1, EVE]) for (const saved of [null, { day: EVE, by: { a: by.a } }, { day: EVE, by }]) for (const hour of [12, 17, 21, 23]) {
    const g = glow(w, { day: EVE, main, saved, hour });
    assert.equal(g.cheer.length, 11);
    assert.equal(g.hell, 0, `Abspann ${main}, ${hour} Uhr`);
    assert.ok(g.lights.every((l) => l.strength < 0.2));
  }
});
test('Lichterabend · Mit dem gemeinsamen Moment gehen sie nacheinander an, nach sieben Sekunden brennen alle', () => {
  const w = open(playedWorld('finale', 'gabe')), at = (age) => glow(w, { day: EVE, main: EVE - 1, saved: { day: EVE, by, shared: 1 }, age });
  const steps = [0, 1.5, 3, 4.5, 7].map((age) => at(age).cheer.filter((p) => p.glow > 1).length);
  assert.equal(steps[0], 0);
  for (let i = 1; i < steps.length; i += 1) assert.ok(steps[i] > steps[i - 1], steps.join());
  const end = at(7);
  assert.equal(steps.at(-1), 11);
  assert.equal(end.hell, end.lamps.length);
  assert.deepEqual(end.lights.filter((l) => l.radius === 9).map((l) => l.strength), [0.7, 0.7, 0.7]);
  const early = at(1.4);
  assert.ok(early.lights.filter((l) => l.radius === 9).every((l, i) => (l.strength > 0.5) === (i === 0)), 'jedes Punktlicht mit seiner Lichterkette');
});
test('Lichterabend · Am Tag davor und danach, an anderen Festen und mit altem Vermerk brennen sie wie immer', () => {
  const w = open(playedWorld('finale', 'gabe'));
  for (const [day, main] of [[EVE - 1, EVE - 1], [EVE + 1, EVE - 1], [EVE + 1, EVE], [40, 39], [26, 26]]) assert.equal(glow(w, { day, main }).cheer.filter((p) => p.glow > 1).length, 11, `Tag ${day}`);
  assert.equal(glow(w, { day: EVE, main: EVE - 1, saved: { day: EVE, year: 1 } }).cheer.filter((p) => p.glow > 1).length, 11, 'schon gefeiert, alter Vermerk ohne by');
  assert.equal(glow(w, { day: EVE, main: EVE - 3 }).cheer.length, 0, 'vierter Tag: abgehängt');
});

/** Eine echte Fahrt über die Regeln, Schritt aufstieg oder story.travel. */
function ride(stepId, kind, from, to) {
  const s = playedWorld('finale', stepId), w = open(s), a = w.anchor('himmelsinseln', from), b = w.anchor('himmelsinseln', to);
  s.clock = { ...s.clock, tick: Math.max(s.clock.tick, tickAt(3, 10)) };
  const at = { [w.ids[0]]: { pos: [a[0] + 0.5, a[1], a[2] + 0.5] }, [w.ids[1]]: { pos: [a[0] + 1.5, a[1], a[2] + 0.5] } };
  const delta = { records: w.ids.map((id, i) => ({ collection: 'actors', id, value: { pos: [b[0] + 0.5 + i, b[1], b[2] + 0.5] } })) };
  return { w, at, delta, of: (k = kind, poses = at, i = 0) => rideOf(STORY_CHAPTERS, delta, k, poses, { actorId: w.ids[i], anchor: w.anchor }) };
}
test('Fahrt · Beide Geräte erkennen die Ballonfahrt und nennen das Ziel', () => {
  const up = ride('ballon', 'story.agree', 'korb-tal', 'korb-inseln');
  assert.equal(up.of()?.name, 'Himmelsinseln');
  assert.equal(up.of('story.agree', up.at, 1)?.name, 'Himmelsinseln');
  const down = ride('aufstieg', 'story.travel', 'korb-inseln', 'korb-tal');
  assert.equal(down.of()?.name, 'Ballonwiese am Hof');
});
test('Fahrt · Heimweg, Aufwachen, Szenen und wer stehen bleibt: keine Blende', () => {
  const r = ride('aufstieg', 'story.travel', 'korb-inseln', 'korb-tal');
  for (const kind of ['travel.home', 'combat.wake', 'scene.ready', null]) assert.equal(r.of(kind), null, String(kind));
  const there = Object.fromEntries(r.delta.records.map((x) => [x.id, { pos: x.value.pos }]));
  assert.equal(r.of('story.travel', there), null, 'schon dort');
  assert.equal(rideOf(STORY_CHAPTERS, { records: [r.delta.records[1]] }, 'story.travel', r.at, { actorId: r.w.ids[0], anchor: r.w.anchor }), null, 'nur die andere fährt');
});
