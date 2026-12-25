// k17.test.mjs — Korrekturen W12, N7, D6, D5, W11 und W10, soweit sie ohne Browser prüfbar sind. Die Bedienung dazu prüft browser/k17.mjs.
//   node --test plan/glimmertal/tests/unit/k17.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { frameTime } = await import(mod('glimmer/poses.js'));

const TICK = 1 / 20;

// ---------- W12 · niedrige Bildrate ----------
test('W12: Bilder alle 0,3 s bewegen die Uhr mit fünf Schritten je Bild, eine Pause verfällt', () => {
  const steps = (gaps) => {
    let acc = 0, n = 0;
    for (const gap of gaps) {
      acc += frameTime(gap);
      let k = 0;
      while (acc >= TICK && k < 5) { acc -= TICK; k += 1; }
      if (k === 5) acc = 0;
      n += k;
    }
    return n;
  };
  assert.equal(steps(Array(10).fill(0.3)), 50, 'drei Sekunden bei 3,3 Bildern: 50 Schritte');
  assert.equal(steps(Array(3).fill(0.99)), 15);
  assert.equal(steps([5]), 0, 'fünf Sekunden Pause bewegen nichts');
  assert.equal(steps(Array(60).fill(1 / 60)), 20, 'gewöhnliche Bildrate wie bisher');
});
