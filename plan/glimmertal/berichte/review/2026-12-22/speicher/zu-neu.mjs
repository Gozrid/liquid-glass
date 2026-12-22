// Datei aus einer neueren Fassung: Welcher Fehler kommt bei der Oberfläche an?
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
import { fakeData, fakeDb } from '../../../../tests/fixtures/fake-db.mjs';
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js')); const { applyDeltas, hashState } = await import(mod('glimmer/state.js'));
const { validateWorld } = await import(mod('glimmer/save/codec.js')); const { validatePlace } = await import(mod('glimmer/place-format.js')); const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const blocks = blockTable(); const lib = createWorldLibrary({ db: fakeDb(fakeData()), applyDeltas, hashState, validate: (cp) => validateWorld(cp, { blocks, validatePlace }) });
const text = fs.readFileSync(new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url), 'utf8');
for (const [name, f] of [['Inhaltsstand 6', (d) => { d.world.records.world.info.content = 6; }], ['Format 2', (d) => { d.format = 2; d.world.format = 2; }], ['Generator 3', (d) => { d.world.generator = 3; }], ['kaputt', (d) => { delete d.world.rev; }]]) {
  const d = JSON.parse(text); f(d); try { await lib.importWorld(JSON.stringify(d)); console.log(name, 'angenommen'); } catch (e) { console.log(`${name}: code ${e.code}, reason ${e.reason}`); }
}
console.log('session.js importWorld zeigt storeText(err) = STORE_TEXT[err.code], für alle vier: „Die Datei ist keine Glimmertal-Welt oder beschädigt.“'); process.exit(0);
