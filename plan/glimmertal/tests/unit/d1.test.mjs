// D1 · Ton nach Unterbrechungen — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/d1.test.mjs
// korrekturen.md D1, technik.md 11.6: Der Kontext entsteht nur durch eine Eingabe, kommt nach 'suspended' und 'interrupted' durch
// Eingabe oder Rückkehr zurück, steht im Hintergrund, und music.hush schweigt unabhängig von music.duck. Kein Ton: Ersatzkontext.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';
import { fakeAudioContext, valueAt } from '../fixtures/fake-audio.mjs';

const { RETRY, bindAudioGate, createAudioGate, isHeld, openContext } = await import(mod('glimmer/audio/context.js'));
const { createSounds } = await import(mod('glimmer/audio/sounds.js'));
const { createMusic } = await import(mod('glimmer/audio/music.js'));
const { createVoice } = await import(mod('glimmer/audio/voice.js'));
const { VOICES } = await import(mod('glimmer/content/voices.js'));

const tick = () => new Promise((r) => setImmediate(r));

/** Ersatzkontext mit statechange, zählt resume() und suspend(). refuse: resume() wird abgelehnt oder wirft sofort. */
function context() {
  const target = new EventTarget();
  const ctx = Object.assign(fakeAudioContext(), { resumes: 0, suspends: 0, refuse: null });
  ctx.addEventListener = target.addEventListener.bind(target);
  ctx.removeEventListener = target.removeEventListener.bind(target);
  ctx.turn = (state) => { ctx.state = state; target.dispatchEvent(new Event('statechange')); };
  ctx.resume = () => {
    ctx.resumes += 1;
    if (ctx.refuse === 'wirft') throw new Error('InvalidStateError');
    if (ctx.refuse) return Promise.reject(new Error('InvalidStateError'));
    if (ctx.state !== 'running') ctx.turn('running');
    return Promise.resolve();
  };
  ctx.suspend = () => { ctx.suspends += 1; if (ctx.state !== 'suspended') ctx.turn('suspended'); return Promise.resolve(); };
  return ctx;
}
/** Tor mit Uhr, Sichtbarkeit und Zeitgeber der Prüfung, angeschlossen wie in play.js. */
function rig() {
  const r = { ctx: context(), made: 0, starts: 0, time: 0, timers: new Set() };
  r.el = Object.assign(new EventTarget(), { contains: (node) => r.inside && node === r.win });
  r.doc = Object.assign(new EventTarget(), { hidden: false });
  r.win = new EventTarget();
  r.gate = createAudioGate({
    make: () => { r.made += 1; return r.ctx; },
    start: () => { r.starts += 1; },
    visible: () => !r.doc.hidden,
    now: () => r.time,
    later(fn, ms) { const t = { fn, at: r.time + ms }; r.timers.add(t); return () => r.timers.delete(t); },
  });
  r.off = bindAudioGate(r.gate, r.el, { doc: r.doc, win: r.win });
  r.inside = true;                                                       // liegt der Fokus im Spiel? Tasten kommen am Fenster an
  r.input = (type = 'pointerdown') => (type === 'keydown' ? r.win : r.el).dispatchEvent(new Event(type));
  r.see = (visible) => { r.doc.hidden = !visible; r.doc.dispatchEvent(new Event('visibilitychange')); };
  r.back = () => r.win.dispatchEvent(new Event('pageshow'));
  r.wait = (ms) => { r.time += ms; for (const t of [...r.timers]) if (t.at <= r.time) { r.timers.delete(t); t.fn(); } };
  return r;
}

test('vor der ersten Eingabe entsteht kein Kontext, danach genau einer', () => {
  const r = rig();
  r.see(false); r.see(true); r.back(); r.gate.wake();
  assert.equal(r.made, 0);
  assert.equal(r.gate.context(), null, 'context() legt nichts an');
  assert.deepEqual(r.gate.stats(), { awake: false, state: null });
  r.input('keydown');
  assert.equal(r.made, 1);
  assert.equal(r.starts, 1);
  assert.equal(r.gate.context(), r.ctx);
  assert.deepEqual(r.gate.stats(), { awake: true, state: 'running' });
  r.input(); r.input('pointerup'); r.back();
  assert.deepEqual([r.made, r.starts, r.ctx.resumes], [1, 1, 1], 'läuft er, geschieht nichts');
});

for (const state of ['suspended', 'interrupted']) {
  test(`nach '${state}' holt jede Eingabe und jede Rückkehr den Kontext zurück`, () => {
    for (const type of ['pointerdown', 'pointerup', 'keydown']) {
      const r = rig();
      r.input();
      r.ctx.state = state;                                               // ohne statechange: Der Browser meldet es nicht immer
      r.input(type);
      assert.equal(r.ctx.state, 'running', type);
    }
    for (const how of ['visibilitychange', 'pageshow', 'statechange']) {
      const r = rig();
      r.input();
      r.wait(RETRY);
      r.ctx.state = state;
      if (how === 'visibilitychange') r.see(true); else if (how === 'pageshow') r.back(); else r.ctx.turn(state);
      assert.equal(r.ctx.state, 'running', how);
    }
  });
}

test('Tasten zählen im Spiel und auf dem Dokument (nach einer geschlossenen Tafel), nicht in einem anderen Fenster', () => {
  const r = rig();
  r.inside = false;
  r.input('keydown');
  assert.equal(r.made, 0);
  r.doc.body = r.win;
  r.input('keydown');
  assert.equal(r.made, 1);
});

test('ein abgelehntes resume() wirft nicht, ohne Eingabe höchstens ein Versuch je Sekunde, bei Eingabe sofort', async () => {
  for (const refuse of ['lehnt ab', 'wirft']) {
    const r = rig();
    r.input();
    r.wait(RETRY);
    r.ctx.refuse = refuse;
    r.ctx.turn('interrupted');
    const first = r.ctx.resumes;
    r.back(); r.back(); r.gate.wake();
    assert.equal(r.ctx.resumes, first, 'innerhalb der Sekunde kein zweiter Versuch');
    r.wait(RETRY);
    assert.equal(r.ctx.resumes, first, 'von selbst wiederholt es sich nicht: ein Gespräch bleibt ungestört');
    r.back();
    assert.equal(r.ctx.resumes, first + 1);
    r.input(); r.input();
    assert.equal(r.ctx.resumes, first + 3, 'Eingaben versuchen es sofort');
    await tick();                                                        // eine unbehandelte Ablehnung ließe die Prüfung scheitern
    r.ctx.refuse = null;
    r.input();
    assert.equal(r.ctx.state, 'running');
  }
});

test('unsichtbar hält an und bleibt angehalten, auch wenn der Kontext dort von selbst anläuft', () => {
  const r = rig();
  r.input();
  r.see(false);
  assert.deepEqual([r.ctx.state, r.ctx.suspends], ['suspended', 1]);
  r.wait(5000);
  r.back(); r.gate.wake({ input: true });
  assert.equal(r.ctx.state, 'suspended');
  r.ctx.turn('running');
  assert.equal(r.ctx.state, 'suspended');
  r.see(true);
  assert.equal(r.ctx.state, 'running');
});

test('zwei schnelle Wechsel in den Hintergrund: die zweite Rückkehr fällt nicht aus, sie kommt nach Ablauf der Sekunde', () => {
  const r = rig();
  r.input();
  r.wait(5000);
  r.see(false); r.see(true);
  assert.equal(r.ctx.state, 'running');
  r.wait(300);
  r.see(false); r.see(true); r.back();
  assert.equal(r.ctx.state, 'suspended');
  assert.equal(r.timers.size, 1);
  r.wait(RETRY - 300);
  assert.equal(r.ctx.state, 'running');
});

test('dispose() meldet alles ab und schließt den Kontext', () => {
  const r = rig();
  r.input();
  r.wait(5000);
  r.see(false); r.see(true); r.see(false); r.see(true);
  r.off();
  r.gate.dispose();
  assert.equal(r.ctx.closed, true);
  assert.equal(r.timers.size, 0);
  const n = r.ctx.resumes;
  r.ctx.state = 'suspended';
  r.input(); r.see(false); r.see(true); r.back(); r.ctx.turn('interrupted'); r.gate.wake({ input: true });
  assert.deepEqual([r.ctx.resumes, r.made, r.gate.context()], [n, 1, null]);
});

test('openContext: ohne Web Audio null, sonst mischt sich der Ton zu einem Gespräch', () => {
  assert.equal(openContext(), null);
  const session = { type: 'auto' };
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { audioSession: session }, configurable: true });
  globalThis.AudioContext = function FakeAC() { return fakeAudioContext(); };
  try {
    assert.equal(openContext().state, 'suspended');
    assert.equal(session.type, 'ambient');
  } finally {
    delete globalThis.AudioContext;
    if (before) Object.defineProperty(globalThis, 'navigator', before); else delete globalThis.navigator;
  }
});

test('Klänge und Stimmen stauen sich nicht, solange der Kontext steht', () => {
  const ctx = context(), sounds = createSounds({ context: ctx }), voice = createVoice({ context: () => ctx });
  sounds.resume();
  voice.resume();
  ctx.advance(3);
  sounds.play('coins');
  voice.say('Guten Tag.', VOICES.hedda);
  const [, line] = ctx.sources;
  ctx.state = 'interrupted';
  assert.equal(isHeld(ctx), true);
  for (let i = 0; i < 20; i++) assert.equal(sounds.play('coins'), true);
  voice.stop();
  assert.equal(ctx.sources.length, 2, 'keine neue Quelle');
  assert.equal(line.stopped, 0, 'der Satz endet sofort statt nach der Rückkehr');
  assert.deepEqual([sounds.stats().played.coins, sounds.stats().silent], [21, 20]);
  ctx.state = 'running';
  sounds.play('coins');
  assert.equal(ctx.sources.length, 3);
});

test('music.hush: eine Sekunde aus und ein, unabhängig von Lautstärke und duck, auch vor resume()', () => {
  const ctx = context();
  const made = [], createGain = ctx.createGain;
  ctx.createGain = () => { const g = createGain.call(ctx); made.push(g); return g; };
  const m = createMusic({ context: ctx, timers: false });
  m.resume();
  const [master, curtain] = made, at = (s) => valueAt(curtain.gain, s);
  assert.deepEqual(master.connected, [curtain]);
  assert.deepEqual(curtain.connected, [ctx.destination]);
  ctx.advance(10);
  m.duck(0.35);
  m.hush(true); m.hush(true);
  assert.equal(m.stats().hushed, true);
  assert.ok(Math.abs(at(10) - 1) < 1e-9 && Math.abs(at(10.5) - 0.5) < 1e-9 && at(11) === 0);
  m.duck(1); m.setVolume(0.7);
  assert.equal(at(12), 0, 'das Ende eines Satzes hebt die Pause nicht auf');
  assert.ok(valueAt(master.gain, 15) > 0.69);
  ctx.advance(0.25);
  m.hush(false);                                                         // mitten in der Blende: kein Sprung
  assert.ok(Math.abs(at(10.25) - 0.75) < 1e-9 && Math.abs(at(10.375) - 0.875) < 1e-9 && at(10.5) === 1, `${at(10.25)} ${at(10.375)} ${at(10.5)}`);
  m.dispose();

  made.length = 0;
  const early = createMusic({ context: ctx, timers: false });
  early.hush(true);
  early.resume();
  assert.equal(made[1].gain.value, 0);
  early.dispose();
});
