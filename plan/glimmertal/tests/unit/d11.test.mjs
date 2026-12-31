// D11 · Regen unter dem Dach und Donner — reine Prüfungen in Node:  node --test plan/glimmertal/tests/unit/d11.test.mjs
// korrekturen.md D11: Dachfaktor aus dem Himmelslicht am Kopf, Regen nur bei hörbarer Änderung neu gestellt, zu jedem Blitz genau ein
// Donner nach 0,6 bis 2,5 s, nichts davon in der Pause.

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createWeatherSound, rainGain, roofOf, thunderGain } = await import(mod('glimmer/audio/weather.js'));
const { flashAt, thunderDelay } = await import(mod('glimmer/render/sky.js'));
const { SOUNDS, LOOPS } = await import(mod('glimmer/audio/sounds.js'));
const STORM = { kind: 'storm', strength: 1 }, RAIN = { kind: 'rain', strength: 1 };

/** Beginn jedes Blitzes in den ersten `seconds` Sekunden, gesucht in Schritten eines Bilds. */
function flashes(seconds, dt = 1 / 60) {
  const out = [];
  let on = false;
  for (let i = 0; i * dt < seconds; i++) { const f = flashAt(i * dt) > 0; if (f && !on) out.push(i * dt); on = f; }
  return out;
}
function rig() {
  const log = [];
  const s = createWeatherSound({ play: (name, { gain }) => log.push({ name, gain, t: s.t }) });
  return Object.assign(s, { log, run(from, to, opt, dt = 1 / 60) { for (let i = Math.round(from / dt); i * dt < to; i++) { s.t = i * dt; s.step({ ...opt, time: s.t, sky: i % 20 ? null : opt.sky ?? 15 }); } } });
}

test('Dachfaktor: im Freien voll, ein Schritt unter das Dach höchstens 0,6, am Fenster leise, im Stollen 0', () => {
  assert.equal(roofOf(15), 1);
  assert.equal(roofOf(0), 0);
  assert.ok(Math.abs(roofOf(14) - (14 / 15) ** 2 * 0.6) < 1e-12);
  for (let s = 1; s <= 15; s++) assert.ok(roofOf(s) > roofOf(s - 1), `${s}`);
  assert.ok(roofOf(5) < 0.07);
  assert.deepEqual([rainGain(RAIN, 1), rainGain(STORM, 1), rainGain(STORM, 0), rainGain({ kind: 'snow', strength: 1 }, 1), rainGain(null, 1)], [0.5, 0.8, 0, 0, 0]);
  assert.equal(rainGain({ kind: 'storm', strength: 0.5 }, 1), 0.4, 'Szene mit schwächerem Wetter: so stark wie im Bild');
  assert.equal(thunderGain(1), 0.5);
  assert.ok(Math.abs(thunderGain(0) - 0.15) < 1e-12, 'im Stollen dumpf, aber hörbar');
  assert.deepEqual(SOUNDS.slice(-4), ['thunder', 'guardian.warn', 'guardian.slam', 'guardian.open']);
  assert.ok(!LOOPS.includes('thunder'));
});

test('Regen: gestellt nur bei einer Änderung über 0,02 oder bei Stille, in der Pause 0, danach wieder da', () => {
  const s = rig(), rain = () => s.log.filter((x) => x.name === 'rain').map((x) => +x.gain.toFixed(3));
  s.run(0, 5, { weather: RAIN });
  assert.deepEqual(rain(), [0.5], 'ein gleicher Pegel wird nicht wiederholt');
  s.run(5, 8, { weather: RAIN, sky: 14 });
  s.run(8, 11, { weather: RAIN, sky: 3 });
  s.run(11, 14, { weather: RAIN, sky: 2 });
  s.run(14, 17, { weather: RAIN, sky: 1 });
  assert.deepEqual(rain(), [0.5, 0.261, 0.012], 'winzige Änderungen bleiben aus');
  s.run(17, 20, { weather: RAIN, sky: 0 });
  assert.equal(rain().at(-1), 0, 'im Stollen ganz aus');
  s.run(20, 23, { weather: RAIN });
  s.run(23, 24, { weather: RAIN, quiet: true });
  s.run(24, 25, { weather: RAIN });
  assert.deepEqual(rain().slice(-3), [0.5, 0, 0.5]);
  s.run(25, 27, { weather: { kind: 'sun', strength: 0 } });
  assert.equal(rain().at(-1), 0);
});

test('Donner: zu jedem Blitz genau einer, 0,6 bis 2,5 s später, fest je Blitz und auf beiden Geräten gleich', () => {
  const list = flashes(1200);
  assert.ok(list.length > 60);
  const s = rig();
  s.run(0, 1200, { weather: STORM, sky: 0 });
  s.run(1200, 1204, { weather: { kind: 'sun', strength: 0 }, sky: 0 });
  const heard = s.log.filter((x) => x.name === 'thunder');
  assert.equal(heard.length, list.length);
  heard.forEach((x, i) => {
    const gap = x.t - list[i];
    assert.ok(gap >= 0.6 - 0.001 && gap <= 2.5 + 0.02, `${gap}`);
    assert.ok(Math.abs(gap - thunderDelay(list[i])) < 0.02);
    assert.ok(Math.abs(x.gain - 0.15) < 1e-12);
  });
  assert.ok(new Set(heard.map((x, i) => (x.t - list[i]).toFixed(1))).size > 10, 'nicht immer derselbe Abstand');
  for (let k = 0; k < 300; k++) assert.equal(thunderDelay(k * 6 + 0.1), thunderDelay(k * 6 + 5.9), 'hängt nur an der Nummer des Blitzes');
  const slow = rig();
  slow.run(0, 1200, { weather: STORM }, 1 / 20);
  slow.run(1200, 1204, { weather: { kind: 'sun', strength: 0 } }, 1 / 20);
  assert.equal(slow.log.filter((x) => x.name === 'thunder').length, list.length, 'auch mit 20 Bildern je Sekunde');
});

test('Donner nur bei Gewitter und nie in der Pause. Ein ausstehender entfällt mit ihr und nach einem langen Standbild', () => {
  for (const weather of [RAIN, null, { kind: 'storm', strength: 0 }]) {
    const s = rig();
    s.run(0, 120, { weather });
    assert.equal(s.log.filter((x) => x.name === 'thunder').length, 0);
  }
  const s = rig(), thunder = () => s.log.filter((x) => x.name === 'thunder').length;
  s.run(0, 300, { weather: STORM, quiet: true });
  assert.equal(thunder(), 0);
  const at = flashes(1200).find((t) => t > 306);
  s.run(300, at + 0.1, { weather: STORM });
  const n = thunder();
  assert.equal(s.stats().due, 1);
  s.run(at + 0.1, at + 0.3, { weather: STORM, quiet: true });
  assert.equal(s.stats().due, 0);
  s.run(at + 0.3, at + 0.6, { weather: STORM });
  s.run(at + 0.8, at + 3, { weather: { kind: 'sun', strength: 0 } });
  assert.ok(thunder() <= n + 1);
  const frozen = rig();
  frozen.run(at - 0.2, at + 0.1, { weather: STORM });
  frozen.step({ weather: { kind: 'sun', strength: 0 }, time: at + 30 });
  assert.equal(frozen.log.filter((x) => x.name === 'thunder').length, 0);
});
