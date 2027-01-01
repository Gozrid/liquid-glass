// k30.test.mjs — Korrekturen G2: die vier Rätsel zu zweit (sim/puzzles.js), rein geprüft in der echten Geschichtswelt.
//   node --test plan/glimmertal/tests/unit/k30.test.mjs
// Je Rätsel: eine allein löst es nicht, zwei lösen es, falsche Reihenfolge und Weggehen schaden nicht, Gastgeberwechsel behält den Stand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { APPS, mod } from '../lib.mjs';
import { atStep, partie } from '../fixtures/geschichte.mjs';
import { solvePuzzle } from '../raetsel.mjs';

const P = await import(mod('glimmer/sim/puzzles.js'));
const ST = await import(mod('glimmer/sim/story.js'));
const { REGIONS, STORY_CHAPTERS, blockTable, storyWorld } = await import(mod('glimmer/content/catalog.js'));
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { soundOfDelta } = await import(mod('glimmer/audio/sounds.js'));
const { KAMMGEBIRGE_GATE } = await import(mod('glimmer/content/places/kammgebirge.js'));
const { default: g2 } = await import(mod('glimmer/save/content-6/g2.js'));

const blocks = blockTable(), AIR = 'block.air';
const plus = (a, b) => a.map((v, i) => v + b[i]), mid = (c) => c.map((v) => v + 0.5);
const systems = (env) => [P.createPuzzleSystem(env)];
const STEPS = { dials: ['spiegelsee', 'schleuse'], hold: ['kammgebirge', 'winde'], guide: ['daemmermoor', 'moorlichter'], together: ['finale', 'inseln'] };

/** Partie am Rätsel einer Art, beide an ihren Stationen. */
function at(kind, { ids: order = (x) => x, state = null } = {}) {
  const [chapterId, stepId] = STEPS[kind], g = state ? partie({ state, systems }) : partie({ records: { story: atStep(chapterId, stepId), ability: { thread: { from: 'prolog' } } }, systems });
  const p = g.puzzle(), [a, b] = order(p.ids), rec = () => g.st().records.story[chapterId];
  const run = { g, p, a, b, kind, rec, chapterId, stepId, ...p, ids: [a, b], solved: () => rec().step !== stepId,
    at: (x, y) => g.stand({ [a]: x, [b]: y }), block: (o) => g.world().getBlock(...plus(p.mark, o)),
    // Gastgeberwechsel: Die andere lädt den gesicherten Stand und rechnet weiter
    reload: () => at(kind, { ids: order, state: decodeWorld(encodeWorld(g.st()), { blocks, validatePlace }) }) };
  assert.equal(p.step.agree, kind);
  return run;
}
const turn = (r, id, station) => r.g.vote(id, { station });
const FAR = (r) => plus(r.mark, [0, 0, -12]);

// ---------- alle vier ----------
for (const kind of P.PUZZLES) {
  test(`${kind}: zwei lösen es, auch mit vertauschten Plätzen, und der Zwischenstand verschwindet`, () => {
    for (const ids of [(x) => x, ([a, b]) => [b, a]]) {
      const r = at(kind, { ids }), out = solvePuzzle(r);
      assert.ok(out.length > 1 && out.every((x) => x === 'ok'), out.join());
      assert.ok(r.solved());
      assert.deepEqual(Object.keys(r.rec()).sort(), ['done', 'step']);
      const gate = r.step.then.find((e) => e.op === 'openPassage');
      assert.ok(gate.offsets.every((o) => r.block(o) === AIR), 'der Weg ist frei');
    }
  });

  test(`${kind}: Gastgeberwechsel mitten im Rätsel behält den Stand, danach geht es weiter`, () => {
    const r = at(kind), before = solvePuzzle(r, (rec) => rec.puzzle);
    assert.deepEqual(before.filter((x) => x !== 'ok'), []);
    const next = r.reload();
    assert.deepEqual(next.rec(), r.rec());
    assert.ok(next.rec().puzzle);
    assert.ok(solvePuzzle(next).every((x) => x === 'ok'));
    assert.ok(next.solved());
  });

  test(`${kind}: Stimmen an Stationen aus 1.1 halten nichts auf und verschwinden mit dem ersten Zug`, () => {
    const r = at(kind);
    r.g.edit((s) => { s.records.story[r.chapterId].votes = { stations: { [r.a]: 'mark' } }; });
    const view = r.g.view(r.b);
    assert.deepEqual(view.votes, {});
    assert.notEqual(ST.storyReady(view, r.b), 'other');
    solvePuzzle(r, (rec) => rec.puzzle);
    assert.equal(r.rec().votes, undefined);
    solvePuzzle(r);
    assert.ok(r.solved());
  });

  test(`${kind}: Der Gast kommt über dieselben Deltas zum selben Stand`, () => {
    const r = at(kind);
    let guest;
    const both = (id, art, payload) => { const out = r.g.send(id, art, payload); if (out.delta) assert.ok(guest.apply(structuredClone(out.delta))); return out.result.accepted ? 'ok' : out.result.reason; };
    const out = solvePuzzle({ ...r, at(x, y) { r.at(x, y); guest = partie({ state: r.g.st() }); },
      agree: (id, station) => both(id, 'story.agree', { chapterId: r.chapterId, stepId: r.stepId, purpose: kind, station }), hold: (id, target) => both(id, 'thread.hold', { target }) });
    assert.ok(r.solved() && out.every((x) => x === 'ok'));
    assert.deepEqual(guest.st(), r.g.st());
  });
}

// ---------- Zwei Pegel ----------
const gauge = (r, key) => r.step.puzzle.gauges[key].map((o) => r.block(o)).map((id) => ({ [P.LIGHT]: 1, [P.DARK]: 0 }[id] ?? id)).join('');

test('dials: Jedes Rad bewegt den Pegel am anderen Ufer, und nur dort ist er zu sehen', () => {
  const r = at('dials');
  r.at(r.mark, r.partnerMark);
  assert.deepEqual([gauge(r, 'mark'), gauge(r, 'partnerMark')], ['1000', '1000']);
  turn(r, r.a, 'mark');
  assert.deepEqual([gauge(r, 'mark'), gauge(r, 'partnerMark')], ['0100', '1000']);
  // Strahl vom Auge am Rad zur Vorderseite jeder Stufe
  const sees = (station, offset) => { const c = plus(r.mark, offset), eye = plus(station, [0.5, BODY.eye, 0.5]), to = [c[0] + 0.5, c[1] + 0.5, c[2] + 0.98], d = to.map((v, i) => v - eye[i]);
    return raycast(r.g.world(), eye, d.map((v) => v / Math.hypot(...d)), Math.hypot(...d) + 1)?.hit.join() === c.join(); };
  for (const [key, own, other] of [['mark', r.partnerMark, r.mark], ['partnerMark', r.mark, r.partnerMark]]) for (const o of r.step.puzzle.gauges[key]) {
    assert.ok(sees(own, o), `${key} ${o}: am eigenen Ufer zu sehen`);
    for (const [x, z] of [[0, 0], [0, -1], [0, 1], [0, 2], [-1, 0], [1, 0], [1, 1]]) assert.ok(!sees(plus(other, [x, 0, z]), o), `${key} ${o}: vom anderen Ufer aus verdeckt (${x}, ${z})`);
  }
  // Das Schild am Rad liest den Pegel vor, der hier steht, nicht den, den das Rad bewegt
  const notes = r.g.view(r.a).puzzle.notes;
  assert.match(notes.mark, /auf 1 von 4, die Kerbe ist bei 2/);
  assert.match(notes.partnerMark, /auf 2 von 4, die Kerbe ist bei 3/);
});

test('dials: Eine allein stellt beide Pegel richtig und kommt trotzdem nicht weiter; kommt die andere, löst es sich', () => {
  const r = at('dials');
  r.at(r.mark, FAR(r));
  for (let n = 0; n < 2; n++) assert.equal(turn(r, r.a, 'mark'), 'ok');
  assert.equal(turn(r, r.a, 'partnerMark'), 'out_of_reach');
  r.at(r.partnerMark, FAR(r));
  assert.equal(turn(r, r.a, 'partnerMark'), 'ok');
  r.g.run(40);
  assert.ok(!r.solved());
  assert.match(r.g.view(r.a).puzzle.status, /Beide Pegel stimmen/);
  r.at(r.partnerMark, r.mark);                       // vertauschte Räder zählen auch
  const deltas = r.g.run(P.PUZZLE_EVERY);
  assert.ok(r.solved());
  assert.deepEqual(deltas.filter((d) => d.cause === 'sys.puzzle').map((d) => soundOfDelta(d)), ['story.solve'], 'klingt wie gelöst');
});

test('dials: Überdrehen beginnt unten, jede Reihenfolge führt zum Ziel, Weggehen lässt die Pegel stehen', () => {
  const r = at('dials');
  r.at(r.mark, r.partnerMark);
  for (const [id, key] of [[r.b, 'partnerMark'], [r.a, 'mark'], [r.b, 'partnerMark'], [r.a, 'mark'], [r.b, 'partnerMark']]) assert.equal(turn(r, id, key), 'ok');
  assert.deepEqual(r.rec().puzzle, { dial: { mark: 2, partnerMark: 3 } });
  r.at(FAR(r), FAR(r));
  r.g.run(40);
  assert.deepEqual(r.rec().puzzle, { dial: { mark: 2, partnerMark: 3 } });
  r.at(r.mark, r.partnerMark);
  turn(r, r.b, 'partnerMark');
  assert.equal(gauge(r, 'partnerMark'), '1000');
  turn(r, r.b, 'partnerMark');
  assert.ok(r.solved());
});

test('dials: Fehlende Räder und Pegel kommen in freie Zellen zurück, Gebautes bleibt, nie auf eine Figur', () => {
  const r = at('dials'), { wheel, gauges } = r.step.puzzle;
  const wheelAt = plus(r.mark, wheel.mark), [low, next, built] = gauges.mark.map((o) => plus(r.mark, o));
  r.at(wheelAt, low);
  r.g.edit((s) => { s.blockEdits.push({ pos: wheelAt, blockId: AIR }, { pos: low, blockId: AIR }, { pos: next, blockId: AIR }, { pos: built, blockId: 'block.plank' }); });
  r.g.run(P.PUZZLE_EVERY);
  assert.deepEqual([wheelAt, low, built].map((c) => r.g.world().getBlock(...c)), [AIR, AIR, 'block.plank'], 'besetzte und bebaute Zellen');
  r.at(r.mark, r.partnerMark);
  r.g.run(P.PUZZLE_EVERY);
  assert.deepEqual([wheelAt, low, next, built].map((c) => r.g.world().getBlock(...c)), [P.WHEEL, P.LIGHT, P.DARK, 'block.plank']);
  assert.deepEqual(r.g.run(40), [], 'danach ruht es');
  assert.ok(solvePuzzle(r).every((x) => x === 'ok') && r.solved(), 'auch mit verbauter Stufe lösbar');
});

// ---------- Eine hält, eine geht ----------
const shut = (r) => KAMMGEBIRGE_GATE.every((o) => r.block(o) === 'block.log'), open = (r) => KAMMGEBIRGE_GATE.every((o) => r.block(o) === AIR);

test('hold: Eine allein kommt nicht durch. Lässt sie los, schließt sich das Gatter wieder', () => {
  const r = at('hold');
  r.at(r.mark, FAR(r));
  assert.equal(turn(r, r.a, 'partnerMark'), 'out_of_reach');
  assert.equal(turn(r, r.a, 'mark'), 'ok');
  assert.ok(open(r));
  assert.equal(turn(r, r.a, 'mark'), 'ok', 'noch einmal drücken ändert nichts');
  r.g.run(60);
  assert.ok(open(r), 'solange sie steht');
  r.at(r.partnerMark, FAR(r));                       // selbst wenn sie im selben Augenblick drüben wäre
  assert.equal(turn(r, r.a, 'partnerMark'), 'not_ready');
  const closed = r.g.run(P.PUZZLE_EVERY).find((d) => d.cause === 'sys.puzzle');
  assert.ok(shut(r));
  assert.equal(soundOfDelta(closed), 'block.set');
  assert.deepEqual(r.rec().puzzle, { open: [] });
  assert.ok(!r.solved());
  assert.deepEqual(r.g.run(40), [], 'danach ruht es');
});

test('hold: Das Gegengewicht zuerst geht nicht, das Gatter fällt nie auf eine Figur, Rollentausch geht', () => {
  const r = at('hold'), doorway = plus(r.mark, KAMMGEBIRGE_GATE.toSorted((p, q) => p[1] - q[1])[0]);
  r.at(r.mark, r.partnerMark);
  assert.equal(turn(r, r.b, 'partnerMark'), 'not_ready');
  turn(r, r.a, 'mark');
  r.at(FAR(r), doorway);
  r.g.run(P.PUZZLE_EVERY);
  assert.equal(r.g.world().getBlock(...doorway), AIR, 'sie steht darin');
  assert.ok(KAMMGEBIRGE_GATE.some((o) => r.block(o) === 'block.log'));
  r.at(FAR(r), r.partnerMark);
  r.g.run(P.PUZZLE_EVERY);
  assert.ok(shut(r));
  // Wer drinnen steht, sitzt nicht fest: Die andere greift wieder zu. Und jede darf halten
  r.at(r.partnerMark, r.mark);
  assert.equal(turn(r, r.b, 'mark'), 'ok');
  assert.equal(turn(r, r.a, 'partnerMark'), 'ok');
  assert.ok(r.solved() && open(r));
  r.g.run(60);
  assert.ok(open(r), 'nach dem Rätsel bleibt es offen');
});

test('hold: Wer fällt, hält nicht mehr; was jemand in die Lücke gebaut hat, bleibt stehen', () => {
  const r = at('hold');
  r.at(r.mark, r.partnerMark);
  turn(r, r.a, 'mark');
  const cell = plus(r.mark, KAMMGEBIRGE_GATE[0]);
  r.g.edit((s) => { s.blockEdits = [...s.blockEdits.filter((e) => e.pos.join() !== cell.join()), { pos: cell, blockId: 'block.plank' }]; (s.records.fight ??= {})[r.a] = { mut: 0, at: s.clock.tick, down: { tick: s.clock.tick } }; });
  assert.equal(turn(r, r.b, 'partnerMark'), 'not_ready');
  r.g.run(P.PUZZLE_EVERY);
  assert.equal(r.g.world().getBlock(...cell), 'block.plank');
  assert.equal(KAMMGEBIRGE_GATE.filter((o) => r.block(o) === 'block.log').length, KAMMGEBIRGE_GATE.length - 1);
});

test('hold: Text, Ziel und „Benutzen“ richten sich danach, wer hält', () => {
  const r = at('hold');
  r.at(r.mark, r.partnerMark);
  assert.deepEqual([r.a, r.b].map((id) => r.g.view(id).puzzle.goals), [['mark'], ['mark']]);
  turn(r, r.a, 'mark');
  const [self, other] = [r.a, r.b].map((id) => r.g.view(id));
  assert.match(self.text, /^Du hältst/);
  assert.match(other.text, /hält das Gatter offen\. Geh hindurch/);
  assert.deepEqual([self.puzzle.goals, other.puzzle.goals], [['mark'], ['partnerMark']]);
});

// ---------- Das Irrlicht führen ----------
test('guide: Immer nur eine sieht es, bei jeder Stelle die andere; ein Faden allein bewegt es nicht', () => {
  const r = at('guide'), { stations } = r.step.puzzle, seen = [];
  let n = 0;
  solvePuzzle({ ...r, hold(id, target) {
    const marks = r.g.ids.map((who) => r.g.view(who).mark), sees = r.g.ids.filter((_, i) => marks[i]);
    assert.equal(sees.length, 1);
    assert.deepEqual(marks.find(Boolean), plus(r.mark, stations[n]));
    const blind = r.g.view(r.g.ids.find((who) => who !== sees[0]));
    assert.deepEqual([blind.partnerMark, blind.puzzle.goals, blind.puzzle.mark], [undefined, [], null], 'die andere bekommt keinen Ort');
    assert.equal(r.g.world().getBlock(...marks.find(Boolean)), AIR);
    if (id === r.a) seen.push(sees[0]);
    const out = r.g.act(id, 'thread.hold', { target });
    if (id === r.a) { r.g.act(id, 'thread.hold', { target }); assert.equal(r.rec().puzzle?.n ?? 0, n, 'ein Faden'); } else n++;
    return out;
  } });
  assert.ok(r.solved());
  assert.equal(seen.length, stations.length);
  assert.ok(seen.every((id, i) => i === 0 || id !== seen[i - 1]), 'abwechselnd');
});

test('guide: Falsche Stelle, losgelassener Faden und Weggehen schaden nicht', () => {
  const r = at('guide'), cell = plus(r.mark, r.step.puzzle.stations[0]), next = plus(r.mark, r.step.puzzle.stations[1]), spot = plus(r.mark, [0, 0, -2]);
  r.at(spot, spot);
  const hold = (id, c) => assert.equal(r.g.act(id, 'thread.hold', { target: mid(c) }), 'ok'), n = () => r.rec().puzzle?.n ?? 0;
  hold(r.a, next); hold(r.b, next);
  assert.equal(n(), 0, 'beide am falschen Ort');
  hold(r.a, cell);
  assert.equal(r.g.act(r.a, 'thread.release', {}), 'ok');
  hold(r.b, cell);
  assert.equal(n(), 0, 'nacheinander, aber nicht zugleich');
  r.at(spot, plus(spot, [-2, 0, 0]));
  hold(r.a, cell);
  assert.equal(n(), 0, 'sie ist von ihrem Faden weggegangen');
  hold(r.b, cell);
  assert.equal(n(), 1);
  assert.deepEqual(Object.values(r.g.st().records.thread ?? {}).filter(Boolean), [], 'beide Fäden sind mit dem Aufbruch erloschen');
  r.g.run(40);
  assert.equal(n(), 1);
});

test('guide: Wer nur hinschaut, trifft: Vom Bohlenweg aus zählt der Faden auch, wenn er erst weit hinter dem Irrlicht endet', () => {
  const r = at('guide'), spot = plus(r.mark, [0, 0, -2]), eye = plus(spot, [0.5, BODY.eye, 0.5]);
  r.at(spot, spot);
  for (const [n, o] of r.step.puzzle.stations.entries()) for (const id of r.g.ids) {
    assert.equal(r.rec().puzzle?.n ?? 0, n);
    const to = mid(plus(r.mark, o)).map((v, i) => v - eye[i]), dir = to.map((v) => v / Math.hypot(...to)), hit = raycast(r.g.world(), eye, dir, 16);
    assert.ok(!hit || hit.distance > Math.hypot(...to) - 0.5, `Stelle ${n} ist frei zu sehen`);
    assert.equal(r.g.act(id, 'thread.hold', { target: eye.map((v, i) => v + dir[i] * (hit ? hit.distance - 0.01 : 15.9)) }), 'ok');
  }
  assert.ok(r.solved());
});

// ---------- Ein Akkord ----------
test('together: Nur zusammen in 1,5 Sekunden. Allein, zu spät oder auf derselben Harfe zählt nicht', () => {
  const r = at('together'), state = () => r.rec().puzzle;
  r.at(r.mark, r.partnerMark);
  for (let n = 0; n < 5; n++) turn(r, r.a, 'mark');
  assert.deepEqual([state().n, state().miss], [0, 0], 'eine allein');
  r.g.run(P.CHORD_WINDOW + 1);
  turn(r, r.b, 'partnerMark');
  assert.deepEqual([state().n, state().miss], [0, 1], 'zu spät');
  turn(r, r.a, 'mark');
  assert.equal(state().n, 1, 'der späte Ton gilt als neuer Anfang');
  turn(r, r.a, 'mark');
  r.g.run(P.CHORD_WINDOW);
  turn(r, r.b, 'partnerMark');
  assert.equal(state().n, 2, 'am Rand des Fensters');
  assert.deepEqual(state().at, undefined, 'jeder Akkord beginnt neu');
  r.at(r.mark, r.mark);
  turn(r, r.a, 'mark'); turn(r, r.b, 'mark');
  assert.equal(state().n, 2, 'dieselbe Harfe');
});

test('together: Jeder Akkord löst eine Reihe von oben, Weggehen und Warten verlieren nichts', () => {
  const r = at('together'), gate = r.step.then.find((e) => e.op === 'openPassage').offsets, rows = [...new Set(gate.map((o) => o[1]))].sort((a, b) => b - a);
  const standing = () => rows.map((y) => gate.filter((o) => o[1] === y && r.block(o) === 'block.storm').length > 0);
  r.at(r.mark, r.partnerMark);
  for (let n = 1; n <= rows.length; n++) {
    turn(r, r.b, 'partnerMark'); turn(r, r.a, 'mark');
    assert.deepEqual(standing(), rows.map((_, i) => i >= n));
    if (n < rows.length) { r.at(FAR(r), FAR(r)); r.g.run(200); r.at(r.mark, r.partnerMark); assert.equal(r.rec().puzzle.n, n); }
  }
  assert.ok(r.solved());
});

test('together: Nach acht vergeblichen Versuchen gelten drei Sekunden', () => {
  const r = at('together');
  r.at(r.mark, r.partnerMark);
  const late = (wait) => { turn(r, r.a, 'mark'); r.g.run(wait); turn(r, r.b, 'partnerMark'); r.g.run(P.CHORD_WIDE + 1); };
  for (let n = 1; n <= P.CHORD_PATIENCE; n++) { late(P.CHORD_WINDOW + 5); assert.equal(r.rec().puzzle.n, 0); }
  assert.ok(r.rec().puzzle.miss >= P.CHORD_PATIENCE);
  late(P.CHORD_WINDOW + 5);
  assert.equal(r.rec().puzzle.n, 1);
});

// ---------- System, Umstellung, Anzeige ----------
test('Das System ruht während einer Szene und vor dem Kapitel', () => {
  const r = at('hold');
  r.at(r.mark, r.partnerMark);
  turn(r, r.a, 'mark');
  r.at(FAR(r), r.partnerMark);
  r.g.edit((s) => { s.records.scene = { main: { id: 'x', start: s.clock.tick } }; });
  r.g.run(40);
  assert.ok(open(r));
  const early = partie({ records: { story: atStep('altwald', 'start') }, systems });
  assert.deepEqual(early.run(40), []);
});

test('Prüfung der Kapiteldaten nennt Fehler mit bad_puzzle', () => {
  for (const [kind, [chapterId, stepId]] of Object.entries(STEPS)) {
    const step = STORY_CHAPTERS[chapterId].steps.find((s) => s.id === stepId);
    assert.equal(P.checkPuzzle(step), '', kind);
    assert.notEqual(P.checkPuzzle({ ...step, puzzle: { ...step.puzzle, fremd: 1 } }), '', kind);
  }
  const { steps } = STORY_CHAPTERS.daemmermoor, broken = (patch) => () => ST.validateChapter({ ...STORY_CHAPTERS.daemmermoor, steps: steps.map((s) => (s.id === 'moorlichter' ? { ...s, ...patch } : s)) }, { blocks, places: [...storyWorld().places, ...REGIONS] });
  assert.throws(broken({ puzzle: {} }), { reason: 'bad_puzzle' });
  assert.throws(broken({ partnerMark: undefined }), (e) => !!e.reason);
});

test('g2: Wer beim Update dort steht, wo jetzt Räder oder Pegel stehen, bekommt Luft; sonst bleibt alles', () => {
  const { lake } = { lake: [3, 8, 10] }, origin = [-12, 12, 16], stands = (min) => ({ min, max: min.map((v, i) => v + (i === 1 ? 2 : 1)) });
  const run = (figures, edited = () => false) => g2.run({ placeOf: (id) => (id === 'spiegelsee' ? { origin } : null), figures, edited, blocks, getBlock: (x, y, z) => (x === origin[0] + 3 ? 'block.former_stone' : P.DARK) });
  assert.equal(run([stands([0, 20, 0])]), null);
  assert.deepEqual(run([stands(plus(lake, origin))]).blocks.map((b) => b.blockId), [AIR, AIR]);
  assert.equal(run([stands(plus(lake, origin))], () => true), null, 'selbst Gebautes bleibt');
});

test('g2 und w3: Inschriftsteine und Rätsel liegen nirgends aufeinander, und beide Schritte befreien im selben Heben je eine Figur', async () => {
  const load = (f) => import(mod(`glimmer/${f}`)), { liftOf } = await load('save/lift.js'), { applyDelta } = await load('state.js'), { createWorld } = await load('world/chunks.js');
  const { storyPlacement, regionPlacements } = await load('save/migrations.js'), { KAMMGEBIRGE_BOXES } = await load('content/places/kammgebirge.js'), { SPIEGELSEE_BOXES } = await load('content/places/spiegelsee.js');
  const places = Object.values(REGIONS).map((r) => r.place), cellsOf = ([from, to]) => { const out = []; for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) out.push([x, y, z].join()); return out; };
  const stones = (place) => place.cells.filter((c) => c[3] === place.palette.indexOf('block.inscription')).flatMap(([x, y, z]) => [[x, y, z], [x, y - 1, z], [x, y + 1, z]].map(String));
  const boxes = { spiegelsee: SPIEGELSEE_BOXES, kammgebirge: KAMMGEBIRGE_BOXES };
  for (const [id, list] of Object.entries(boxes)) { const own = new Set(stones(places.find((p) => p.id === id))); assert.equal(own.size, 6); assert.deepEqual(list.flatMap(cellsOf).filter((c) => own.has(c)), [], id); }
  const moor = at('guide'), bog = places.find((p) => p.id === 'daemmermoor'), stone = new Set(stones(bog)), west = bog.anchors.find((x) => x.id === moor.step.mark.anchorId).pos;
  for (const o of moor.step.puzzle.stations) assert.ok(!stone.has(plus(west, o).join()), `Irrlicht ${o}`);
  const state = decodeWorld(fs.readFileSync(new URL('../fixtures/saves/tal-mitte-1.1.glimmertal.world', import.meta.url), 'utf8'), { blocks, validatePlace }), [a, b] = Object.keys(state.actors);
  const all = (s) => [...s.places, ...regionPlacements(s, storyPlacement(s)).filter((p) => !s.places.some((q) => q.place.id === p.place.id))];
  const mine = all(state).find((p) => p.place.id === 'kammgebirge'), foot = plus(stones(mine.place)[1].split(',').map(Number), mine.origin), wheel = plus(KAMMGEBIRGE_BOXES[0][0], mine.origin);
  state.actors[a].pos = [foot[0] + 0.5, foot[1], foot[2] + 0.5]; state.actors[b].pos = [wheel[0] + 0.5, wheel[1], wheel[2] + 0.5];
  const lifted = applyDelta(state, liftOf(state)), world = createWorld({ meta: lifted, places: all(lifted), blocks, edits: lifted.blockEdits });
  for (const c of [foot, plus(foot, [0, 1, 0]), wheel]) assert.equal(world.getBlock(...c), AIR, String(c));
  assert.ok(['w3', 'g2'].every((id) => lifted.records.world.info.patched.includes(id)));
});

test('„… ist bereit und wartet“ gilt nur, solange sie am Leuchtpunkt steht, und gilt beim Zurückkommen wieder', () => {
  const g = partie({ records: { story: atStep('altwald', 'start') } }), [a, b] = g.ids, { mark } = g.view(), body = () => ({ actors: g.st().actors, eye: BODY.eye, reach: 5 });
  g.stand({ [a]: mark, [b]: mark });
  assert.equal(g.vote(a), 'ok');
  const ready = () => [ST.storyReady(g.view(a), a, body()), ST.storyReady(g.view(b), b, body())];
  assert.deepEqual(ready(), ['me', 'other']);
  g.stand({ [a]: plus(mark, [0, 0, 12]), [b]: mark });
  assert.deepEqual(ready(), ['none', 'none']);
  assert.deepEqual(Object.keys(g.st().records.story.altwald.votes.start), [a], 'die Zustimmung bleibt gespeichert');
  g.stand({ [a]: mark, [b]: mark });
  assert.deepEqual(ready(), ['me', 'other']);
  assert.match(fs.readFileSync(`${APPS}/glimmer/play.js`, 'utf8'), /storyReady\(story, actorId, \{ actors: poses, eye: BODY\.eye, reach: config\.reach \}\)/);
});
