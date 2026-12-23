// cs-stimmen.test.mjs — Stimmen: Laute, Zeitplan, Klang und eigener Kanal (technik.md 17.7).
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { APPS, mod } from '../lib.mjs';

const { PEOPLE, addressText } = await import(mod('glimmer/content/people/index.js'));
const { GUARDIANS } = await import(mod('glimmer/content/creatures.js'));
const { VOICES, GUARDIAN_VOICES, voiceOf } = await import(mod('glimmer/content/voices.js'));
const { SOUND, planOf, shownAt, soundsOf } = await import(mod('glimmer/audio/speech.js'));
const { SR, createVoice, renderVoice } = await import(mod('glimmer/audio/voice.js'));
const TEXTS = PEOPLE.flatMap((p) => [p.greeting, p.familiar, p.quest.text, p.quest.done, p.gift.text]).map((t) => addressText(t));

test('alle zwölf Bewohner und fünf Wächter haben eine eigene Stimme, Hedda, Brannik und Pim die der Hörprobe', () => {
  assert.equal(PEOPLE.length, 12);
  for (const p of PEOPLE) assert.ok(Object.hasOwn(VOICES, p.id), p.id);
  assert.deepEqual([...GUARDIAN_VOICES].sort(), Object.keys(GUARDIANS).sort());
  assert.equal(new Set(Object.values(VOICES).map((v) => JSON.stringify(v))).size, 17);
  const pick = ({ pitch, rate, swing, tract, hiss }) => [pitch, rate, swing, tract, hiss];
  assert.deepEqual(pick(VOICES.hedda), [235, 15, 2.4, 1.04, 0.15]);
  assert.deepEqual(pick(VOICES.brannik), [118, 12, 1.8, 0.86, 0.15]);
  assert.deepEqual(pick(VOICES.pim), [345, 18, 3.8, 1.26, 0.15]);
  for (const id of GUARDIAN_VOICES) { assert.ok(VOICES[id].tract < 0.84 && VOICES[id].rate < 10, id); }
  assert.ok(voiceOf('gibt-es-nicht').pitch > 0);
});
test('jeder Laut ist bekannt, der Text erscheint lückenlos und im Takt', () => {
  for (const text of [...TEXTS, 'Äh… „Oh“ – 12 Möhren?!\nCafé 🙂', 'İ', '?!', 'hm']) {
    let at = 0;
    for (const u of soundsOf(text)) { assert.ok(u.s === null || SOUND[u.s], u.s); assert.ok(u.to >= at); at = u.to; }
    assert.equal(at, text.length, text);
    const plan = planOf(text, VOICES.hedda);
    let last = 0;
    for (let t = 0; t <= plan.dur + 0.1; t += 0.05) { const n = shownAt(plan, t); assert.ok(n >= last && n <= text.length); last = n; }
    assert.equal(shownAt(plan, plan.dur + 0.01), text.length, text);
  }
});
test('eine Frage steigt am Ende, eine Aussage fällt', () => {
  const end = (t) => { const s = planOf(t, { ...VOICES.hedda, swing: 0 }).units.filter((u) => u.s); return s.at(-1).f0 / s[0].f0; };
  assert.ok(end('Kommt ihr heute mit?') > 1.1);
  assert.ok(end('Ihr kommt heute mit.') < 0.95);
});
test('Klang: bestimmt, endlich, ohne Übersteuerung, alle Stimmen gleich laut', () => {
  for (const voice of Object.values(VOICES)) for (const text of TEXTS.slice(0, 6)) {
    const a = renderVoice(text, voice);
    let peak = 0, sum = 0, n = 0;
    for (const x of a) { assert.ok(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); if (Math.abs(x) > 1e-3) { sum += x * x; n += 1; } }
    assert.ok(peak > 0.2 && peak < 0.96, `Spitze ${peak}`);
    assert.ok(Math.abs(Math.sqrt(sum / n) - 0.13) < 0.03, `Stärke ${Math.sqrt(sum / n)}`);
    assert.ok(a.length >= Math.floor(planOf(text, voice).dur * SR));
  }
});
test('eigener Kanal: derselbe Text beginnt nicht neu, höchstens eine Stimme spricht, stumm rechnet nichts', () => {
  const log = [], node = (kind) => ({ kind, gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v; } }, pan: { value: 0, setTargetAtTime() {} }, connect() {}, disconnect() {},
    start: (_, from) => log.push(['start', from]), stop: () => log.push(['stop']) });
  let made = 0;
  const ctx = { currentTime: 0, destination: {}, createGain: () => node('gain'), createStereoPanner: () => node('pan'), createBufferSource: () => { made += 1; return node('src'); }, createBuffer: (c, n) => ({ getChannelData: () => new Float32Array(n) }) };
  const voice = createVoice({ context: () => ctx });
  assert.equal(voice.say('Guten Tag.', VOICES.hedda), true);
  assert.equal(made, 0, 'vor der ersten Eingabe bleibt es still');
  voice.stop();
  voice.resume();
  assert.equal(voice.say('Guten Tag.', VOICES.hedda), true);
  assert.equal(voice.say('Guten Tag.', VOICES.hedda), false);
  assert.equal(voice.say('Guten Tag.', VOICES.hedda, { key: 'neu' }), true);
  assert.deepEqual(log.map((x) => x[0]), ['start', 'stop', 'start']);
  voice.stop();
  voice.setVolume(0);
  voice.say('Leise.', VOICES.pim);
  assert.equal(made, 2);
  assert.equal(voice.stats().volume, 0);
  voice.dispose();
  assert.equal(voice.say('Weg.', VOICES.pim), false);
});
test('klatt-syn: der Lizenztext liegt bei', () => {
  const text = fs.readFileSync(path.join(APPS, 'glimmer/vendor/klatt-syn.js'), 'utf8').slice(0, 3000);
  assert.match(text, /MIT/);
  assert.match(text, /Permission is hereby granted, free of charge/);
  assert.match(text, /Copyright \(c\)/i);
});
