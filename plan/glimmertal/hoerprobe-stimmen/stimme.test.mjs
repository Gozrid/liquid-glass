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
  for (const engine of ENGINES) for (const pitch of [80, 480]) for (const tract of [0.7, 1.5]) for (const rate of [7, 26]) {
    const { samples } = render('Zwei Füchse jagen durch das Moor! Wohin?', { ...VOICES.pim, pitch, tract, rate, swing: 7 }, engine);
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.96), `${engine} ${pitch} ${tract} ${rate}`);
  }
});
