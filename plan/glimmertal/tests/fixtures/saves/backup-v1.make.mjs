// backup-v1.make.mjs — erzeugt die Mustersicherung backup-v1.json samt backup-v1.expect.json (1B, technik.md 9.12).
// Einmalig am 02.12.2026 gelaufen; die eingecheckten Dateien sind eingefroren und jede spätere Fassung muss sie laden.
// Erneut erzeugte Dateien weichen ab (zufällige Figuren-IDs), deshalb schreibt der Aufruf nur in einen leeren Zielordner:
//   node plan/glimmertal/tests/fixtures/saves/backup-v1.make.mjs <Zielordner>
//
// Inhalt: Welt A = Musterwelt world-v1 (Musterhof, Revision 40) mit 12 weiteren Deltas im Journal hinter dem Kopf und
// Figurenzuordnung Platz 2. Welt B = neuer Hof „Musterwiese“, 10 Deltas, Schnappschuss, gemeinsam bestätigt, dann 5 weitere
// Deltas im Journal, Figurenzuordnung Platz 1. Ein Entwurf „muster.stollen“ (Probestollen mit einer Laterne).
// Geschrieben über world-store.js und drafts.js gegen die Ersatz-Datenbank fake-db.mjs, gelesen mit exportProfileBackup.

import fs from 'node:fs';
import path from 'node:path';
import { mod } from '../../lib.mjs';
import { FIXTURES } from '../index.mjs';
import { fakeData, fakeDb } from '../fake-db.mjs';
import { sampleDeltas } from '../store-contract.mjs';

const out = process.argv[2];
if (!out) throw new Error('Zielordner fehlt');
fs.mkdirSync(out, { recursive: true });
if (fs.readdirSync(out).length) throw new Error(`Zielordner ${out} ist nicht leer`);

const S = await import(mod('glimmer/state.js'));
const { WORLD, PLACES, worldPlaces, blockTable } = await import(mod('glimmer/content/catalog.js'));
const { DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const C = await import(mod('glimmer/save/codec.js'));
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { createDrafts } = await import(mod('glimmer/save/drafts.js'));
const B = await import(mod('glimmer/save/backup.js'));

const blocks = blockTable();
const validate = (cp) => C.validateWorld(cp, { blocks, validatePlace });
const T0 = Date.UTC(2026, 11, 2, 12, 0, 0);
let clock = T0;
const data = fakeData();
const db = fakeDb(data);
const lib = createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, now: () => (clock += 1000), flushEvery: 60000 });

// Welt A: Musterwelt mit Journal hinter dem Kopf
const sample = fs.readFileSync(path.join(FIXTURES, 'saves/world-v1.glimmertal.world'), 'utf8');
const infoA = await lib.importWorld(sample);
const a = await lib.open(infoA.worldId);
const cpA = await a.exportState();
const actorA = Object.keys(cpA.actors).find((id) => cpA.actors[id].slot === 2);
a.bind(actorA);
const deltasA = sampleDeltas(cpA, 12);
for (const d of deltasA) a.append(d);
await a.flush();
const endA = S.applyDeltas(cpA, deltasA);

// Welt B: gemeinsam bestätigter Kopf, danach Journal
const cpB = S.newWorld({ seed: 4711, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(), startItems: { ...WORLD.startItems }, name: 'Musterwiese', tick: 1200,
  bar: ['block.plank', 'block.stone', 'block.lantern', null, null, null, null, null, null], looks: DEFAULT_LOOKS });
cpB.worldId = 'w-musterwiese0b';
const actorB = Object.keys(cpB.actors).find((id) => cpB.actors[id].slot === 1);
const b = await lib.create(cpB, { actorId: actorB });
const deltasB = sampleDeltas(cpB, 15);
for (const d of deltasB.slice(0, 10)) b.append(d);
const midB = S.applyDeltas(cpB, deltasB.slice(0, 10));
await b.put(midB);
await b.confirm(b.head());
for (const d of deltasB.slice(10)) b.append(d);
await b.flush();
const endB = S.applyDeltas(cpB, deltasB);

// Entwurf
const stollen = structuredClone(PLACES.stollen);
stollen.id = 'muster.stollen';
stollen.palette.push('block.lantern');
stollen.cells.push([1, 1, 1, stollen.palette.length - 1]);
await createDrafts({ db, validatePlace, blocks }).putDraft(stollen);

await lib.close();
const section = await B.exportProfileBackup({ db });
section.date = new Date(T0 + 60000).toISOString();
section.drafts[0].savedAt = T0 + 30000;

const expect = {
  file: 'backup-v1.json',
  version: section.version,
  db: section.db,
  date: section.date,
  counts: Object.fromEntries(['worlds', 'snapshots', 'events', 'drafts'].map((s) => [s, section[s].length])),
  worlds: [
    { worldId: endA.worldId, name: 'Musterhof', rev: endA.rev, hash: await S.hashState(endA), actorId: actorA, head: { rev: 40, hash: infoA.head.hash }, confirmed: null, from: 40 },
    { worldId: endB.worldId, name: 'Musterwiese', rev: endB.rev, hash: await S.hashState(endB), actorId: actorB, head: { rev: 10, hash: await S.hashState(midB) }, confirmed: { rev: 10, hash: await S.hashState(midB) }, from: 0 },
  ],
  hashAt: { [endB.worldId]: { 0: await S.hashState(cpB), 5: await S.hashState(S.applyDeltas(cpB, deltasB.slice(0, 5))), 12: await S.hashState(S.applyDeltas(cpB, deltasB.slice(0, 12))) } },
  drafts: ['muster.stollen'],
  draftCells: stollen.cells.length,
};
fs.writeFileSync(path.join(out, 'backup-v1.json'), `${JSON.stringify(section)}\n`);
fs.writeFileSync(path.join(out, 'backup-v1.expect.json'), `${JSON.stringify(expect, null, 2)}\n`);
console.log(`geschrieben: ${out} (${JSON.stringify(section).length} Bytes)`);
