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
const { journalActors, journalHistory, journalPins } = await import(mod('glimmer/ui/journal.js'));
hook.deregister();
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));

const actors = { a: { pos: [-4.3, 20.99, -3.2] }, b: { pos: [-3.1, 21, -2.8] } };

test('Figuren auf der Karte übernehmen nach Rollenwechsel die passende Perspektive', () => {
  assert.deepEqual(journalActors(actors, 'b').map(({ id, kind, pos }) => [id, kind, pos]), [
    ['b', 'self', [-4, 21, -3]], ['a', 'other', [-5, 20, -4]],
  ]);
  assert.deepEqual(journalActors({}, 'b'), []);
});

test('Karte wählt den Eingang, zeigt den versetzten Stein und beide Rufvorschläge', () => {
  const anchors = [
    { placeId: 'altwald', id: 'story-stein', pos: [-20, 20, 1] },
    { placeId: 'altwald', id: 'eingang', pos: [-17, 20, 1] },
    { placeId: 'altwald', id: 'schrein', pos: [-34, 20, 1] },
  ];
  const view = { agree: 'start', mark: [-21, 20, 2], votes: { relocate: { a: [-21, 20, 3], b: [-20, 20, 2] } } };
  const pins = journalPins({ actors, actorId: 'a', anchors, view });
  assert.deepEqual(pins.map(({ kind }) => kind), ['place', 'self', 'other', 'goal', 'proposal', 'proposal']);
  assert.deepEqual(pins[0], { id: 'altwald', name: 'Altwald', kind: 'place', pos: [-17, 20, 1] });
  assert.deepEqual(pins[3].pos, [-21, 20, 2]);
  assert.deepEqual(pins.slice(-2).map(({ pos }) => pos), [[-21, 20, 3], [-20, 20, 2]]);
  assert.ok(pins.every(({ pos }) => pos.join(',') !== '-20,20,1'));
});

test('Wiederholung folgt der Reihenfolge im Kapitel und enthält keine offenen Erlebnisse', () => {
  const records = { story: {
    prolog: { step: 'frei', done: ['ankunft', 'bruchlandung', 'glimmerfaden'] },
    altwald: { step: 'bruecke', done: ['start'] },
  } };
  const [prolog, altwald] = journalHistory(STORY_CHAPTERS, records);
  assert.deepEqual(prolog.steps.map(({ id }) => id), ['bruchlandung', 'glimmerfaden', 'ankunft', 'frei']);
  assert.equal(prolog.complete, true);
  assert.deepEqual(altwald.steps.map(({ id }) => id), ['start']);
  assert.equal(altwald.complete, false);
  assert.deepEqual(journalHistory(STORY_CHAPTERS, {}), []);
});
