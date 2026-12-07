// 7Q · Fehler aus der Abnahme der Vollversion, je eine reine Prüfung.
// Gefunden mit browser/7q.mjs: Bei Tageslänge 20 nannte das Tagebuch für eine am 12. Frühling gelesene Inschrift „Tag 17“,
// weil ui/journal.js den Spieltag mit der festen Länge 14 aus dem Schritt rechnete (Inschriften und Kartenmarkierungen).
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { mod } from '../lib.mjs';

const source = (code) => `data:text/javascript,${encodeURIComponent(code)}`;
const stubs = {
  '/assets/js/core/util.js': source("export const h = () => { throw new Error('kein DOM'); }; export const coarse = { matches: false, addEventListener() {} };"),
  '/assets/js/os/kit.js': source('export const style = () => {};'),
};
const hook = registerHooks({ resolve(specifier, context, next) {
  const result = next(specifier, context);
  for (const [file, url] of Object.entries(stubs)) {
    if (result.url.endsWith(file)) return { url, format: 'module', shortCircuit: true };
  }
  return result;
} });
const journal = await import(mod('glimmer/ui/journal.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));
hook.deregister();

const world = (dayLength) => ({ world: { info: { dayLength } } });

test('Tagebuch: der Tag einer Inschrift oder Markierung folgt der Tageslänge der Welt', () => {
  for (const length of [10, 14, 20]) {
    for (const [day, hour] of [[1, 6], [12, 12], [30, 23]]) {
      assert.equal(journal.recordDay(tickAt(day, hour, 0, length), world(length)), day, `Tageslänge ${length}, Tag ${day} ${hour} Uhr`);
    }
  }
});

test('Tagebuch: Welten ohne Tageslänge rechnen weiter mit 14', () => {
  assert.equal(journal.recordDay(tickAt(12, 12, 0, 14), {}), 12);
  assert.equal(journal.recordDay(tickAt(12, 12, 0, 14), undefined), 12);
  assert.equal(journal.recordDay(0, world(20)), 1);
});
