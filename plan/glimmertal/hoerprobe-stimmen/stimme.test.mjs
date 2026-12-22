// Reine Prüfungen der Hörprobe: node --test plan/glimmertal/hoerprobe-stimmen/stimme.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENGINES, SOUND, SR, VOICES, planOf, render, soundsOf } from './stimme.js';
import { PEOPLE, addressText } from '../../../assets/js/os/store/apps/glimmer/content/people/index.js';

const say = (t) => soundsOf(t).map((u) => u.s ?? '_').join(' ');
const TEXTS = PEOPLE.flatMap((p) => [p.greeting, p.familiar, p.quest.text, p.quest.done, p.gift.text]).map((t) => addressText(t));

test('Buchstabengruppen werden zu Lauten', () => {
  assert.equal(say('schön'), 'sch oe n');
  assert.equal(say('Stein'), 'sch t ei n');
  assert.equal(say('euch'), 'eu ich');
  assert.equal(say('Dach'), 'd a ach');
  assert.equal(say('Suppe'), 'z u p schwa');
  assert.equal(say('Wasser'), 'w a s er');
  assert.equal(say('ihr'), 'i r');
  assert.equal(say('2'), 't s w ei');
});
test('jeder Laut ist bekannt, der Text erscheint lückenlos und vollständig', () => {
  for (const text of [...TEXTS, 'Äh… „Oh“ – 12 Möhren?!\nCafé 🙂', 'İ', '?!', 'hm']) {
    let at = 0;
    for (const u of soundsOf(text)) { assert.ok(u.s === null || SOUND[u.s], u.s); assert.ok(u.to >= at); at = u.to; }
    assert.equal(at, text.length, text);
  }
});
test('eine Frage steigt am Ende, eine Aussage fällt', () => {
  const end = (t) => { const s = planOf(t, { ...VOICES.hedda, swing: 0 }).units.filter((u) => u.s); return s.at(-1).f0 / s[0].f0; };
  assert.ok(end('Kommt ihr heute mit?') > 1.1);
  assert.ok(end('Ihr kommt heute mit.') < 0.95);
});
test('beide Klangarten: endliche Werte, keine Übersteuerung, gleiche Stärke, nicht stumm', () => {
  for (const engine of ENGINES) for (const voice of Object.values(VOICES)) for (const text of TEXTS.slice(0, 20)) {
    const { samples, dur } = render(text, voice, engine);
    let peak = 0, sum = 0, n = 0;
    for (const x of samples) { assert.ok(Number.isFinite(x)); peak = Math.max(peak, Math.abs(x)); if (Math.abs(x) > 1e-3) { sum += x * x; n += 1; } }
    assert.ok(peak < 0.96, `${engine} Spitze ${peak}`);
    assert.ok(Math.abs(Math.sqrt(sum / n) - 0.13) < 0.03, `${engine} Stärke ${Math.sqrt(sum / n)}`);
    assert.ok(samples.length >= Math.floor(dur * SR));
  }
});
test('Grenzwerte der Regler bleiben stabil', () => {
  for (const engine of ENGINES) for (const pitch of [80, 480]) for (const tract of [0.7, 1.5]) for (const rate of [7, 26]) for (const hiss of [0, 1]) {
    const { samples } = render('Zwei Füchse jagen durch das Moor! Wohin?', { ...VOICES.pim, pitch, tract, rate, hiss, swing: 7 }, engine);
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.96), `${engine} ${pitch} ${tract} ${rate}`);
  }
});
test('ohne Rauschen ist über 6 kHz fast nichts, stimmlose Laute bleiben hörbar', () => {
  for (const engine of ENGINES) {
    const high = (hiss) => {
      const { samples, units } = render('Sechs Tassen Kaffee, das ist fast zu viel.', { ...VOICES.hedda, hiss }, engine);
      let hi = 0, all = 0;
      for (let i = 3; i < samples.length; i++) { hi += ((samples[i] - 3 * samples[i - 1] + 3 * samples[i - 2] - samples[i - 3]) / 8) ** 2; all += samples[i] ** 2; }
      const u = units.find((x) => x.s === 's'), part = samples.slice(Math.round(u.t * SR), Math.round((u.t + u.dur) * SR));
      return { share: hi / all, s: Math.sqrt(part.reduce((a, x) => a + x * x, 0) / part.length) };
    };
    assert.ok(high(0).share < high(1).share / 20, `${engine} ${high(0).share} ${high(1).share}`);
    assert.ok(high(VOICES.hedda.hiss).share < high(1).share / 8);
    assert.ok(high(0).s > 0.015, `${engine} s ${high(0).s}`);
  }
});
