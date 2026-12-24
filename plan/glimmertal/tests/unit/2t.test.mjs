// 2T · Hofklang — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/2t.test.mjs
// technik.md 11.6 und Prüftor 11.12 (T): Tabelle und Klangrezepte, soundOf für jede Aktionsart aus 8 bis 11, Zählung ohne Kontext,
// kein Kontext vor resume(), Stimmenbegrenzung, Ort und Entfernung, Dauerklänge, Musik: Stil je Jahreszeit, Stimmung, Partitur ohne
// Schleife, Szenenwechsel mit Überblendung im Ersatzkontext (fixtures/fake-audio.mjs). Kein Ton: Node hat keinen Audioausgang.

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, mod } from '../lib.mjs';
import { fakeAudioContext, valueAt } from '../fixtures/fake-audio.mjs';

const S = await import(mod('glimmer/audio/sounds.js'));
const M = await import(mod('glimmer/audio/music.js'));
const { fft } = await import(pathToFileURL(path.join(ROOT, 'assets/js/core/forge.js')).href);
const { baseRules } = await import(mod('glimmer/sim/actions.js'));
const { farmRules } = await import(mod('glimmer/sim/farm.js'));

const MINIMUM = ['block.set', 'block.remove', 'farm.till', 'farm.sow', 'farm.water', 'farm.harvest', 'can.fill', 'animal.chicken', 'animal.goat',
  'animal.cow', 'animal.sheep', 'animal.feed', 'hive.collect', 'craft.make', 'food.eat', 'ship.put', 'coins', 'rest', 'morning', 'thread.hold',
  'thread.release', 'gesture', 'reject', 'ui.tap', 'step', 'rain', 'water'];
/** Jede Aktionsart aus technik.md 8 bis 11 und der Klang, den sie ergibt (null: still). */
const KINDS = {
  'block.set': 'block.set', 'block.remove': 'block.remove',
  'inventory.bar': 'ui.tap', 'look.set': 'ui.tap', 'gesture.show': 'gesture', 'gesture.stop': null,
  'ghost.set': 'ui.tap', 'ghost.remove': 'ui.tap', 'ghost.accept': 'block.set', 'ghost.clear': 'ui.tap',
  'thread.hold': 'thread.hold', 'thread.release': 'thread.release', 'seed.take': 'farm.harvest', 'farm.till': 'farm.till', 'farm.sow': 'farm.sow',
  'rest.start': 'rest', 'rest.stop': 'ui.tap', 'farm.water': 'farm.water', 'can.fill': 'can.fill', 'farm.harvest': 'farm.harvest',
  'farm.clear': 'block.remove', 'animal.place': 'animal.feed', 'animal.feed': 'animal.feed', 'animal.pet': 'gesture',
  'animal.collect': 'farm.harvest', 'hive.collect': 'hive.collect', 'craft.make': 'craft.make', 'craft.start': 'craft.make',
  'craft.collect': 'craft.make', 'food.eat': 'food.eat', 'ship.put': 'ship.put', 'ship.take': 'ship.put', 'order.place': 'coins',
  'order.collect': 'ship.put',
};
const SR = 48000;
const peak = (a) => a.reduce((p, v) => Math.max(p, Math.abs(v)), 0);
const rms = (a) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function centroid(a) {
  const N = 4096;
  let num = 0, den = 0;
  for (let off = 0; off < a.length; off += N) {
    const re = new Float64Array(N), im = new Float64Array(N);
    for (let i = 0; i < N; i++) re[i] = (a[off + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
    fft(re, im);
    for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); num += (m * k * SR) / N; den += m; }
  }
  return den ? num / den : 0;
}

// ---------- Tabelle und Rezepte ----------
test('SOUNDS: Mindestumfang in fester Reihenfolge, ohne Doppelte, Dauerklänge rain und water', () => {
  assert.deepEqual(S.SOUNDS.slice(0, MINIMUM.length), MINIMUM);
  assert.equal(new Set(S.SOUNDS).size, S.SOUNDS.length);
  assert.deepEqual([...S.LOOPS], ['rain', 'water']);
  assert.ok(Object.isFrozen(S.SOUNDS) && Object.isFrozen(S.KIND_SOUND));
  assert.equal(S.MAX_VOICES, 16);
  assert.equal(S.FAR, 24);
});

test('Rezepte: jeder Klang rechnet sich bestimmt, ist hörbar, kurz, weich und ohne Knacken an den Rändern', () => {
  const feats = [];
  for (const name of S.SOUNDS) {
    const a = S.renderSound(name, SR), b = S.renderSound(name, SR);
    assert.deepEqual(a, b, `${name}: nicht bestimmt`);
    assert.ok(a.every(Number.isFinite), `${name}: ungültige Werte`);
    const p = peak(a), r = rms(a), dur = a.length / SR, c = centroid(a);
    assert.ok(p > 0.25 && p <= 0.55, `${name}: Spitze ${p.toFixed(3)}`);
    assert.ok(r > 0.01, `${name}: zu leise (rms ${r.toFixed(4)})`);
    assert.ok(c < 3500, `${name}: zu hell (Schwerpunkt ${c.toFixed(0)} Hz)`);
    if (S.LOOPS.includes(name)) {
      assert.ok(dur >= 3 && dur <= 5, `${name}: Schleifenlänge ${dur}`);
      const steps = []; for (let i = 1; i < a.length; i++) steps.push(Math.abs(a[i] - a[i - 1]));
      steps.sort((x, y) => x - y);
      assert.ok(Math.abs(a[0] - a[a.length - 1]) <= steps[Math.floor(steps.length * 0.999)], `${name}: Naht der Schleife springt`);
    } else {
      assert.ok(dur >= 0.05 && dur <= (name.startsWith('scene.') ? 5.5 : name === 'thunder' ? 3 : 1.3), `${name}: Dauer ${dur.toFixed(2)} s`);
      assert.ok(Math.abs(a[0]) < 1e-3 && Math.abs(a[a.length - 1]) < 1e-3, `${name}: Rand nicht still`);
    }
    feats.push({ name, dur, c, r });
  }
  // erkennbar: kein Paar gleicht sich zugleich in Dauer, Klangschwerpunkt und Pegel (je innerhalb 8 %)
  const near = (x, y) => Math.abs(x - y) <= 0.08 * Math.max(x, y);
  for (let i = 0; i < feats.length; i++) for (let j = i + 1; j < feats.length; j++) {
    const A = feats[i], B = feats[j];
    assert.ok(!(near(A.dur, B.dur) && near(A.c, B.c) && near(A.r, B.r)), `${A.name} und ${B.name} sind kaum zu unterscheiden`);
  }
  assert.throws(() => S.renderSound('gibt.es.nicht'), /unbekannter Klang/);
});

// ---------- soundOf ----------
test('soundOf: jede Aktionsart aus 8 bis 11 mit Art als zweitem Parameter, Klang liegt in SOUNDS', () => {
  // 7T hängt die Arten aus 12 bis 16 an (geprüft in 7t.test.mjs): hier nur, dass jede Art aus 8 bis 11 ihren Eintrag behält.
  assert.deepEqual(Object.keys(KINDS).filter((k) => !Object.hasOwn(S.KIND_SOUND, k)), [], 'Tabelle deckt jede Aktionsart aus 8 bis 11');
  for (const [kind, expect] of Object.entries(KINDS)) {
    assert.equal(S.soundOf({ actorId: 'a', actionId: 7 }, kind), expect, kind);
    assert.equal(S.soundOf(kind), expect, `${kind} als String`);
    if (expect) assert.ok(S.SOUNDS.includes(expect));
  }
  for (const kind of [...Object.keys(baseRules), ...Object.keys(farmRules)]) assert.ok(Object.hasOwn(S.KIND_SOUND, kind), `Regel ${kind} ohne Eintrag`);
});

test('soundOf: Systemrevisionen, Tierstimmen, Unbekanntes', () => {
  assert.equal(S.soundOf('sys.day'), 'morning');
  assert.equal(S.soundOf('sys.trade'), 'coins');
  assert.equal(S.soundOf('sys.farm'), null);
  assert.equal(S.soundOf('sim.flush'), null);
  assert.equal(S.soundOf('content.2'), null);
  assert.equal(S.soundOf('sys.irgendwas'), null);
  assert.equal(S.soundOf({ actorId: 'a', actionId: 1 }), null, 'Aktion ohne Art');
  assert.equal(S.soundOf({ actorId: 'a', actionId: 1 }, 'gibt.es.nicht'), null);
  assert.equal(S.soundOf({ actorId: 'a', actionId: 1, kind: 'farm.sow' }), 'farm.sow', 'Art im Objekt');
  assert.equal(S.soundOf(null), null);
  assert.equal(S.soundOf(42), null);
  const c = { actorId: 'a', actionId: 3 };
  assert.equal(S.soundOf(c, 'animal.pet', 'animal.cow'), 'animal.cow');
  assert.equal(S.soundOf(c, 'animal.collect', { id: 'a5', kind: 'animal.goat' }), 'animal.goat');
  assert.equal(S.soundOf(c, 'animal.place', 'item.animal.sheep'), 'animal.sheep');
  assert.equal(S.soundOf(c, 'animal.pet', 'chicken'), 'animal.chicken');
  assert.equal(S.soundOf(c, 'animal.pet', 'animal.drache'), 'gesture', 'unbekanntes Tier: Ersatz');
  assert.equal(S.soundOf(c, 'farm.till', 'animal.cow'), 'farm.till', 'detail nur bei Tieraktionen');
  assert.equal(S.soundOf('animal.pet', 'animal.cow'), 'animal.cow', 'Art als String, Tier als zweiter Parameter');
});

test('kindOfDelta und soundOfDelta: fremde Aktionen aus dem Inhalt der Revision (Formen aus technik.md 9 bis 11)', () => {
  const c = { actorId: 'b', actionId: 9 };
  const d = (records = [], blocks = []) => ({ worldId: 'w', prevRev: 1, rev: 2, cause: c, blocks, records });
  const r = (collection, value, id = 'b') => ({ collection, id, value });
  const inv = r('inventory', { items: {} });
  const cases = [
    [d([], [{ pos: [1, 2, 3], blockId: 'block.plank' }]), 'block.set'],
    [d([inv], [{ pos: [1, 2, 3], blockId: 'block.air' }]), 'block.remove'],
    [d([r('look', {})]), 'look.set'],
    [d([r('gesture', { kind: 'wave' })]), 'gesture.show'],
    [d([r('gesture', null)]), 'gesture.stop'],
    [d([r('ghost', { pos: [0, 0, 0], blockId: 'block.stone', by: 'b' }, '0,0,0')]), 'ghost.set'],
    [d([r('ghost', null, '0,0,0')], [{ pos: [0, 0, 0], blockId: 'block.stone' }]), 'ghost.accept'],
    [d([r('thread', { target: [0, 0, 0], pos: [0, 0, 0], tick: 1 })]), 'thread.hold'],
    [d([r('thread', null)]), 'thread.release'],
    [d([r('field', { pos: [0, 0, 0], tilled: 5 }, '0,0,0'), r('energy', { value: 95, max: 100 })], [{ pos: [0, 0, 0], blockId: 'block.soil' }]), 'farm.till'],
    [d([r('field', { pos: [0, 0, 0], tilled: 5, crop: { id: 'crop.carrot', sown: 6, by: 'b', days: 0 } }, '0,0,0'), inv], [{ pos: [0, 0, 0], blockId: 'block.soil_sown' }]), 'farm.sow'],
    [d([r('field', { pos: [0, 0, 0], tilled: 5, wet: 3 }, '0,0,0'), r('can', { water: 9 })]), 'farm.water'],
    [d([r('can', { water: 10 })]), 'can.fill'],
    [d([r('field', { pos: [0, 0, 0], tilled: 5 }, '0,0,0'), inv], [{ pos: [0, 0, 0], blockId: 'block.soil' }]), 'farm.harvest'],
    [d([r('field', null, '0,0,0')], [{ pos: [0, 0, 0], blockId: 'block.grass' }]), 'farm.clear'],
    [d([r('rest', { bed: [0, 0, 0], tick: 9 })]), 'rest.start'],
    [d([r('rest', null)]), 'rest.stop'],
    [d([r('trough', { pos: [0, 0, 0], feed: 4 }, '0,0,0'), inv]), 'animal.feed'],
    [d([r('hive', { pos: [0, 0, 0], since: 0 }, '0,0,0'), inv]), 'hive.collect'],
    [d([r('station', { pos: [0, 0, 0], recipeId: 'r', ready: 3 }, '0,0,0'), inv]), 'craft.start'],
    [d([r('station', null, '0,0,0'), inv]), 'craft.collect'],
    [d([r('meal', { tick: 1, day: 1 }), r('energy', { value: 100, max: 100 }), inv]), 'food.eat'],
    [d([r('shipping', { items: {} }, 'main'), inv]), 'ship.put'],
    [d([r('order', { items: {} }, 'main'), r('purse', { coins: 1 }, 'main')]), 'order.place'],
    [d([r('delivery', null, 'main'), inv]), 'order.collect'],
    [d([inv]), null],
    [d([r('lastActions', { actionId: 9, accepted: false, reason: 'no_energy', rev: 2 })]), null],
  ];
  for (const [delta, kind] of cases) {
    assert.equal(S.kindOfDelta(delta), kind, JSON.stringify(delta.records.map((x) => x.collection)));
    assert.equal(S.soundOfDelta(delta), kind ? S.KIND_SOUND[kind] : null);
  }
  const pet = d([r('animal', { id: 'a4', kind: 'animal.sheep', mood: 4, petted: 3 }, 'a4')]);
  assert.equal(S.kindOfDelta(pet), 'animal.pet');
  assert.equal(S.soundOfDelta(pet), 'animal.sheep', 'das Tier antwortet');
  assert.equal(S.soundOfDelta({ ...pet, cause: c }, 'animal.collect'), 'animal.sheep');
  assert.equal(S.soundOfDelta(d([inv]), 'craft.make'), 'craft.make', 'bekannte Art geht vor');
  assert.equal(S.soundOfDelta({ ...d(), cause: 'sys.day' }), 'morning');
  assert.equal(S.soundOfDelta({ ...d(), cause: 'sys.farm' }), null);
  assert.equal(S.soundOfDelta(null), null);
});

// ---------- Zählung und Kontext ----------
test('ohne Kontext (Node): alles zählt, es entsteht keine Stimme, resume() liefert false', () => {
  const s = S.createSounds();
  for (const n of S.SOUNDS) assert.equal(s.play(n), true, n);
  assert.equal(s.play('gibt.es.nicht'), false);
  let st = s.stats();
  assert.equal(st.running, false);
  assert.equal(st.voices, 0);
  assert.equal(st.total, S.SOUNDS.length);
  for (const n of S.SOUNDS) assert.equal(st.played[n], 1, n);
  assert.equal(st.silent, S.SOUNDS.length - S.LOOPS.length);
  assert.deepEqual(st.loops, { rain: 1, water: 1 });
  assert.equal(typeof globalThis.AudioContext, 'undefined');
  assert.equal(s.resume(), false);
  assert.equal(s.stats().running, false);
  s.play('rain', { gain: 0 });
  st = s.stats();
  assert.equal(st.played.rain, 1, 'Ausschalten eines Dauerklangs zählt nicht');
  assert.equal(st.loops.rain, 0);
  s.dispose();
  assert.equal(s.play('coins'), false, 'nach dispose spielt nichts');
});

test('kein Kontext vor resume(): übergebener Kontext und Lieferfunktion bleiben unberührt, bis resume() kommt', () => {
  const ctx = fakeAudioContext();
  const s = S.createSounds({ context: ctx });
  s.play('coins'); s.play('rain', { gain: 0.6 });
  assert.deepEqual(Object.values(ctx.created), [0, 0, 0, 0, 0, 0], 'vor resume() kein Knoten');
  assert.equal(s.stats().running, false);
  assert.equal(s.stats().silent, 1);
  assert.equal(s.resume(), true);
  assert.equal(ctx.state, 'running', 'ein ruhender Kontext wird fortgesetzt');
  assert.equal(ctx.created.waveShaper, 1, 'Begrenzer am Ausgang');
  assert.equal(ctx.sources.length, 1, 'der vorgemerkte Regen beginnt mit resume()');
  assert.equal(ctx.sources[0].loop, true);
  s.play('coins');
  assert.equal(ctx.sources.length, 2);
  assert.equal(s.stats().voices, 2);
  s.dispose();
  assert.equal(ctx.closed, false, 'übergebener Kontext bleibt offen');
  assert.ok(ctx.sources.every((x) => x.stopped !== null), 'dispose beendet alle Stimmen');

  let calls = 0;
  const lazy = fakeAudioContext();
  const s2 = S.createSounds({ context: () => { calls += 1; return lazy; } });
  s2.play('step');
  assert.equal(calls, 0);
  s2.resume(); s2.resume();
  assert.equal(calls, 1, 'Lieferfunktion genau einmal, erst in resume()');
  s2.dispose();
});

test('eigener Kontext: resume() legt ihn an, dispose() schließt ihn', () => {
  const made = [];
  globalThis.AudioContext = function FakeAC() { const c = fakeAudioContext(); made.push(c); return c; };
  try {
    const s = S.createSounds();
    s.play('ui.tap');
    assert.equal(made.length, 0);
    assert.equal(s.resume(), true);
    assert.equal(made.length, 1);
    s.play('ui.tap');
    s.dispose();
    assert.equal(made[0].closed, true);
    const m = M.createMusic({ timers: false });
    m.setScene({ place: 'weidenhang', season: 'spring' });
    assert.equal(made.length, 1);
    m.resume();
    assert.equal(made.length, 2);
    m.dispose();
    assert.equal(made[1].closed, true);
  } finally { delete globalThis.AudioContext; }
});

test('Lautstärke 0: zählt weiter, es entsteht keine Stimme', () => {
  const ctx = fakeAudioContext();
  const s = S.createSounds({ context: ctx });
  s.resume();
  s.setVolume(0);
  for (let i = 0; i < 5; i++) s.play('farm.till');
  assert.equal(ctx.sources.length, 0);
  assert.equal(s.stats().played['farm.till'], 5);
  assert.equal(s.stats().volume, 0);
  s.setVolume(0.7);
  s.play('farm.till');
  assert.equal(ctx.sources.length, 1);
  s.setVolume(5);
  assert.equal(s.stats().volume, 1);
  s.dispose();
});

// ---------- Stimmen ----------
test('Stimmenbegrenzung: höchstens 16, die älteste leise Stimme weicht und blendet aus', () => {
  const ctx = fakeAudioContext();
  const s = S.createSounds({ context: ctx });
  s.resume();
  for (let i = 0; i < 40; i++) s.play(S.SOUNDS[i % 25]);
  let st = s.stats();
  assert.equal(st.voices, 16);
  assert.equal(st.evicted, 24);
  assert.equal(st.played['block.set'], 2);
  const stoppedEarly = ctx.sources.filter((x) => x.stopped !== null);
  assert.equal(stoppedEarly.length, 24);
  assert.ok(stoppedEarly.every((x) => x.stopped > 0 && x.stopped <= 0.04), 'verdrängte Stimmen enden nach dem Ausblenden');
  ctx.advance(2);
  assert.equal(s.stats().voices, 0, 'nach zwei Sekunden ist alles verklungen');
  s.dispose();

  // leise vor laut: die leise Stimme weicht, nicht die älteste laute
  const c2 = fakeAudioContext();
  const s2 = S.createSounds({ context: c2 });
  s2.resume();
  s2.play('rest');                                           // 0: laut, älteste
  s2.play('morning', { gain: 0.2 });                         // 1: leise
  for (let i = 0; i < 14; i++) s2.play('gesture');
  s2.play('coins');
  assert.equal(s2.stats().voices, 16);
  assert.notEqual(c2.sources[1].stopped, null, 'die leise Stimme weicht');
  assert.equal(c2.sources[0].stopped, null, 'die laute ältere bleibt');
  const g = c2.sources[1].connected[0].gain;
  assert.ok(valueAt(g, 0.03) < 1e-6 && valueAt(g, 0) > 0.19, 'blendet in 30 ms aus');
  // gleicher Restpegel: die älteste weicht
  c2.advance(0.01);
  s2.play('coins');
  assert.notEqual(c2.sources[2].stopped, null, 'erste gesture weicht');
  s2.dispose();
});

test('Dauerklänge weichen nie, gain stellt die Stärke, 0 beendet', () => {
  const ctx = fakeAudioContext();
  const s = S.createSounds({ context: ctx });
  s.resume();
  s.play('rain', { gain: 0.5 });
  s.play('water', { gain: 1, pos: [3, 0, 0] });
  for (let i = 0; i < 30; i++) s.play('step');
  const rain = ctx.sources[0], water = ctx.sources[1];
  assert.ok(rain.loop && water.loop);
  assert.equal(rain.stopped, null);
  assert.equal(water.stopped, null);
  assert.equal(s.stats().voices, 16);
  assert.ok(Math.abs(valueAt(rain.connected[0].gain, 0.5) - 0.5) < 1e-9, 'Regen auf 0,5 eingeblendet');
  s.play('rain', { gain: 0.8 });
  assert.equal(ctx.sources.filter((x) => x.loop).length, 2, 'kein zweiter Regen');
  ctx.advance(1);
  assert.ok(Math.abs(valueAt(rain.connected[0].gain, 3) - 0.8) < 1e-3);
  s.play('rain', { gain: 0 });
  assert.ok(rain.stopped !== null && rain.stopped <= 1.6);
  assert.equal(s.stats().loops.rain, 0);
  assert.equal(s.stats().voices, 1, 'nur der Bach klingt noch');
  s.dispose();
});

// ---------- Ort ----------
test('Ort und Entfernung: Stärke fällt mit dem Abstand, ab 24 Blöcken still, Seite folgt dem Blick', () => {
  const L = [0, 0, 0];
  assert.deepEqual(S.spatial([0, 0, 0], L, 0), { gain: 1, pan: 0, dist: 0 });
  assert.deepEqual(S.spatial([5, 0, 0], null, 0), { gain: 1, pan: 0, dist: 0 }, 'ohne Hörposition nah');
  let last = 2;
  for (const d of [1, 2, 4, 8, 12, 16, 20, 23.9]) {
    const g = S.spatial([0, 0, -d], L, 0).gain;
    assert.ok(g <= last && g > 0, `Abstand ${d}: ${g}`);
    last = g;
  }
  assert.equal(S.spatial([0, 0, -24], L, 0).gain, 0);
  assert.equal(S.spatial([0, 30, 0], L, 0).gain, 0);
  // yaw 0: Blick nach −Z, rechts ist +X
  assert.ok(S.spatial([6, 0, 0], L, 0).pan > 0.8);
  assert.ok(S.spatial([-6, 0, 0], L, 0).pan < -0.8);
  assert.ok(Math.abs(S.spatial([0, 0, -6], L, 0).pan) < 1e-9, 'vorn mittig');
  // yaw π/2: Blick nach −X, rechts ist −Z
  assert.ok(S.spatial([0, 0, -6], L, Math.PI / 2).pan > 0.8);
  assert.ok(S.spatial([0, 0, 6], L, Math.PI / 2).pan < -0.8);

  const ctx = fakeAudioContext();
  const s = S.createSounds({ context: ctx });
  s.resume();
  s.setListener([10, 20, 10], 0);
  s.play('animal.cow', { pos: [16, 20, 10] });
  const src = ctx.sources[0], g = src.connected[0], p = g.connected[0];
  const exp = S.spatial([16, 20, 10], [10, 20, 10], 0);
  assert.ok(Math.abs(g.gain.value - exp.gain) < 1e-12 && Math.abs(p.pan.value - exp.pan) < 1e-12);
  s.play('animal.cow', { pos: [10, 20, 40] });
  assert.equal(ctx.sources.length, 1, 'zu weit: keine Stimme');
  assert.equal(s.stats().played['animal.cow'], 2);
  assert.equal(s.stats().silent, 1);
  s.play('ui.tap');
  assert.equal(ctx.sources[1].connected[0].gain.value, 1, 'ohne pos am Ohr');
  s.play('water', { pos: [10, 20, 0], gain: 1 });
  const wp = ctx.sources[2].connected[0].connected[0].pan;
  s.setListener([10, 20, 10], Math.PI / 2);                   // Blick nach −X: der Bach bei −Z liegt jetzt rechts
  assert.ok(wp.events.some((e) => e.type === 'target' && e.v > 0.8), 'Bach wandert mit dem Blick');
  s.dispose();
});

// ---------- Musik ----------
const SCENE = { place: 'weidenhang', season: 'spring', weather: 'sun', night: false };
test('Musik: eigener Stil je Jahreszeit, Stimmung nachts leiser und spärlicher, bei Regen zurückhaltend', () => {
  const styles = ['spring', 'summer', 'autumn', 'winter'];
  const keys = new Set(styles.map((season) => { const st = M.styleOf({ season }); return `${st.root}|${st.mode}|${st.bpm}|${st.lead}`; }));
  assert.equal(keys.size, 4, 'jede Jahreszeit hat Tonvorrat, Tempo und Klangfarbe für sich');
  assert.equal(new Set(styles.map((season) => M.styleOf({ season }).lead)).size, 4);
  assert.deepEqual(M.normScene({ season: 'monsun', weather: 'hagel', night: 1 }), { place: null, season: 'spring', weather: 'sun', night: false });
  assert.equal(M.normScene(null), null);
  const day = M.moodOf(SCENE), night = M.moodOf({ ...SCENE, night: true }), rain = M.moodOf({ ...SCENE, weather: 'rain' });
  const storm = M.moodOf({ ...SCENE, weather: 'storm' }), rainNight = M.moodOf({ ...SCENE, weather: 'rain', night: true });
  assert.ok(night.gain < day.gain && night.density < day.density && night.filter < day.filter && !night.bass);
  assert.ok(rain.gain < day.gain && rain.density < day.density);
  assert.ok(storm.gain < rain.gain);
  assert.ok(rainNight.gain < night.gain && rainNight.gain < rain.gain);
  assert.notEqual(M.sceneSeed(SCENE), M.sceneSeed({ ...SCENE, season: 'summer' }));
  assert.notEqual(M.sceneSeed(SCENE), M.sceneSeed({ ...SCENE, place: 'lindhain' }));
  assert.equal(M.sceneSeed(SCENE), M.sceneSeed({ ...SCENE, night: true, weather: 'rain' }), 'Stimmung ändert das Stück nicht');
});

/** Melodietöne der ersten `seconds` Sekunden: [{ t, midi }] */
function leadLine(scene, seconds) {
  const st = M.styleOf(scene), spb = 60 / st.bpm, sc = M.createScore(M.sceneSeed(scene), st), out = [], chords = [];
  for (let t0 = 0; t0 < seconds; t0 += M.PHRASE_BEATS * spb) {
    const ph = sc.next();
    chords.push(ph.chord);
    for (const n of ph.notes) if (n.part === 'lead') out.push({ t: +(t0 + n.beat * spb).toFixed(4), beat: ph.index * 8 + n.beat, midi: n.midi });
  }
  return { out, chords, spb };
}

test('Partitur: bestimmt aus dem Startwert, Tonvorrat der Jahreszeit, keine Schleife, sie wandert', () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    const scene = { ...SCENE, season }, st = M.styleOf(scene);
    const a = leadLine(scene, 240), b = leadLine(scene, 240);
    assert.deepEqual(a, b, `${season}: nicht bestimmt`);
    const pcs = new Set(st.mode.map((x) => (st.root + x) % 12));
    assert.ok(a.out.every((n) => pcs.has(n.midi % 12)), `${season}: Ton außerhalb des Tonvorrats`);
    // keine exakte Wiederholung mit einer Periode bis 60 s (in halben Schlägen gesucht)
    const line = new Map(a.out.map((n) => [n.beat, n.midi]));
    const total = Math.floor(240 / a.spb);
    for (let P = 1; P * a.spb <= 60; P += 0.5) {
      let same = true;
      for (const [beat, midi] of line) { if (beat + P >= total) continue; if (line.get(beat + P) !== midi) { same = false; break; } }
      assert.equal(same, false, `${season}: wiederholt sich nach ${(P * a.spb).toFixed(1)} s`);
    }
    // je zehn Sekunden: die ersten drei Minuten bestehen nicht aus wenigen gleichen Fenstern
    const win = (t) => a.out.filter((n) => n.t >= t && n.t < t + 10).map((n) => `${(n.t - t).toFixed(2)}:${n.midi}`).join(' ');
    const windows = new Set();
    for (let t = 0; t < 180; t += 10) windows.add(win(t));
    assert.ok(windows.size >= 16, `${season}: nur ${windows.size} verschiedene Zehn-Sekunden-Fenster`);
    // Tonraum und Harmonie wandern: Lage des Melodiemittels je Minute und mehr als eine Akkordfolge
    const centers = [0, 60, 120, 180].map((t) => { const xs = a.out.filter((n) => n.t >= t && n.t < t + 60).map((n) => n.midi); return xs.reduce((s, x) => s + x, 0) / xs.length; });
    assert.ok(Math.max(...centers) - Math.min(...centers) > 0.5, `${season}: Tonraum steht still (${centers.map((c) => c.toFixed(1))})`);
    assert.ok(new Set(a.chords).size >= 3, `${season}: zu wenig Harmonien`);
  }
  assert.notDeepEqual(leadLine(SCENE, 30).out, leadLine({ ...SCENE, place: 'stollen' }, 30).out, 'andere Szene, andere Tonfolge');
});

test('Musik ohne Kontext: setScene rechnet Stück und Stimmung, kein Ton, stats zählt', () => {
  const m = M.createMusic();
  assert.deepEqual(m.stats().scene, null);
  m.setScene({ ...SCENE, night: true });
  const st = m.stats();
  assert.equal(st.running, false);
  assert.deepEqual(st.scene, { ...SCENE, night: true });
  assert.equal(st.piece.seed, M.sceneSeed(SCENE));
  assert.equal(st.mood.bass, false);
  assert.equal(st.voices, 0);
  assert.equal(m.pump(), 0);
  assert.equal(m.resume(), false);
  m.setScene({ ...SCENE, night: true });
  assert.equal(m.stats().changes, 1, 'gleiche Szene ist kein Wechsel');
  m.dispose();
});

/** Alle Quellen, deren Ton über bus läuft. */
const viaBus = (ctx, bus) => ctx.sources.filter((x) => x.connected[0]?.connected?.[0] === bus);
const endOf = (x) => (x.stopped ?? Infinity) < x.started + x.buffer.duration ? x.stopped : x.started + x.buffer.duration;

test('Musik im Ersatzkontext: plant voraus, höchstens 16 Stimmen, Szenenwechsel blendet über zwei Sekunden', () => {
  const ctx = fakeAudioContext();
  const m = M.createMusic({ context: ctx, timers: false });
  m.setScene(SCENE);
  assert.equal(ctx.created.gain, 0, 'vor resume() kein Knoten');
  assert.equal(m.resume(), true);
  const bus1 = ctx.sources.length ? ctx.sources[0].connected[0].connected[0] : null;
  assert.ok(bus1, 'resume() plant die ersten Töne');
  assert.ok(Math.abs(valueAt(bus1.gain, 0) - 0) < 1e-9 && Math.abs(valueAt(bus1.gain, M.FADE) - M.LEVEL) < 1e-9, 'blendet in FADE ein');
  let maxVoices = 0;
  for (let t = 0; t < 40; t += 0.1) {
    ctx.currentTime = t;
    m.pump();
    maxVoices = Math.max(maxVoices, m.stats().voices);
    const live = ctx.sources.filter((x) => x.started <= t && endOf(x) > t).length;
    assert.ok(live <= M.MAX_VOICES, `${t.toFixed(1)} s: ${live} Stimmen`);
  }
  assert.ok(maxVoices >= 4 && maxVoices <= 16, `Stimmen höchstens ${maxVoices}`);
  const st1 = m.stats();
  assert.ok(st1.scheduled > 40 && st1.phrases >= 4, `${st1.scheduled} Töne, ${st1.phrases} Phrasen`);
  assert.ok(ctx.sources.every((x) => x.started >= 0 && x.started <= 40 + 1.5 + 1e-9), 'nie weiter als ahead voraus');

  // Jahreszeit wechselt: neues Stück, altes blendet aus, neues ein
  const t0 = ctx.currentTime;
  m.setScene({ ...SCENE, season: 'winter' });
  const st2 = m.stats();
  assert.equal(st2.piece.season, 'winter');
  assert.equal(st2.piece.seed, M.sceneSeed({ ...SCENE, season: 'winter' }));
  assert.equal(st2.fading, 1);
  assert.ok(Math.abs(valueAt(bus1.gain, t0 + 1) - M.LEVEL / 2) < 1e-6, 'altes Stück nach 1 s halb');
  assert.ok(valueAt(bus1.gain, t0 + M.FADE) < 1e-9, 'altes Stück nach 2 s still');
  assert.ok(viaBus(ctx, bus1).every((x) => endOf(x) <= t0 + M.FADE + 1e-9), 'kein Ton des alten Stücks nach der Blende');
  const fresh = ctx.sources.filter((x) => x.connected[0].connected[0] !== bus1);
  assert.ok(fresh.length > 0, 'neues Stück beginnt sofort');
  const bus2 = fresh[0].connected[0].connected[0];
  assert.ok(valueAt(bus2.gain, t0) < 1e-9 && Math.abs(valueAt(bus2.gain, t0 + M.FADE) - M.LEVEL) < 1e-9, 'neues Stück blendet ein');
  for (let t = t0; t < t0 + 6; t += 0.1) { ctx.currentTime = t; m.pump(); }
  assert.equal(m.stats().fading, 0, 'altes Stück abgeräumt');
  assert.ok(bus1.disconnected > 0);

  // nur Nacht: dasselbe Stück, Pegel gleitet, Bass schweigt
  const t1 = ctx.currentTime, seed = m.stats().piece.seed, skipped = m.stats().skipped, n0 = ctx.sources.length;
  m.setScene({ ...SCENE, season: 'winter', night: true });
  assert.equal(m.stats().piece.seed, seed);
  assert.equal(m.stats().fading, 0, 'keine Überblendung bei gleicher Jahreszeit');
  const nightLevel = M.LEVEL * M.moodOf({ season: 'winter', night: true }).gain;
  assert.ok(Math.abs(valueAt(bus2.gain, t1 + M.FADE) - nightLevel) < 1e-9, 'Nachtpegel nach FADE');
  for (let t = t1; t < t1 + 30; t += 0.1) { ctx.currentTime = t; m.pump(); }
  const nightNotes = ctx.sources.slice(n0);
  assert.ok(nightNotes.every((x) => x.buffer.duration !== 2), 'kein Bass in der Nacht');
  assert.ok(m.stats().skipped > skipped, 'spärlicher: Töne entfallen');

  // Lautstärke 0: kein neuer Ton; null blendet aus
  m.setVolume(0);
  const n1 = ctx.sources.length;
  for (let t = ctx.currentTime, end = t + 10; t < end; t += 0.25) { ctx.currentTime = t; m.pump(); }
  assert.equal(ctx.sources.length, n1);
  m.setVolume(1);
  m.setScene(null);
  assert.equal(m.stats().piece, null);
  assert.equal(m.pump(), 0);
  m.setScene(SCENE);
  const tEnd = ctx.currentTime;
  const ringing = ctx.sources.filter((x) => x.started + x.buffer.duration > tEnd);
  assert.ok(ringing.length > 0);
  m.dispose();
  assert.ok(ringing.every((x) => x.stopped !== null && x.stopped <= tEnd + M.FADE), 'dispose beendet alle Töne, die noch klingen');
  assert.equal(ctx.closed, false);
});

test('Musik: Zeitgeber nur mit timers, dispose räumt ihn ab', () => {
  const ctx = fakeAudioContext();
  const orig = { set: globalThis.setInterval, clear: globalThis.clearInterval };
  const live = new Set();
  globalThis.setInterval = (fn, ms) => { const id = { fn, ms }; live.add(id); return id; };
  globalThis.clearInterval = (id) => live.delete(id);
  try {
    const m = M.createMusic({ context: ctx });
    m.setScene(SCENE);
    m.resume();
    assert.equal(live.size, 1);
    assert.equal([...live][0].ms, 250);
    m.dispose();
    assert.equal(live.size, 0);
    const off = M.createMusic({ context: { ...fakeAudioContext(), startRendering() {} } });
    off.resume();
    assert.equal(live.size, 0, 'OfflineAudioContext: kein Zeitgeber');
    off.dispose();
  } finally { globalThis.setInterval = orig.set; globalThis.clearInterval = orig.clear; }
});

test('renderNote: jede Klangfarbe hörbar, ohne Übersteuern, Fläche so lang wie verlangt', () => {
  for (const timbre of ['harp', 'marimba', 'piano', 'bell', 'bass']) {
    for (const midi of [40, 62, 76, 88]) {
      const a = M.renderNote(timbre, midi, SR);
      assert.ok(a.every(Number.isFinite) && peak(a) > 0.5 && peak(a) <= 0.9 + 1e-6, `${timbre} ${midi}`);
      assert.ok(Math.abs(a[0]) < 1e-3, `${timbre} ${midi}: harter Einsatz`);
    }
  }
  const pad = M.renderNote('pad', 62, SR, 6);
  assert.equal(pad.length, Math.round(7.2 * SR));
  assert.ok(Math.abs(pad[0]) < 1e-3 && Math.abs(pad[pad.length - 1]) < 1e-3);
});
