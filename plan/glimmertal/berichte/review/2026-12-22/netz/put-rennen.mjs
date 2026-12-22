// NETZ: store.put(Stand N), während Delta N+1 schon eintrifft (Gastgeberin sichert, Gast handelt). Was bleibt im Speicher?
import { mod } from '../../../../tests/lib.mjs';
import { fakeData, fakeDb } from '../../../../tests/fixtures/fake-db.mjs';
const G = (f) => import(mod(`glimmer/${f}`));
const [{ createWorldLibrary }, { newWorld, applyDeltas, hashState }, { WORLD, storyWorld }] = await Promise.all(['save/world-store.js', 'state.js', 'content/catalog.js'].map(G));
const lib = createWorldLibrary({ db: fakeDb(fakeData()), applyDeltas, hashState, validate: (x) => x, flushEvery: 5 });
const start = newWorld({ generator: 2, bounds: WORLD.bounds, ...storyWorld(), name: 'P' });
const s = await lib.create(start, { actorId: Object.keys(start.actors)[0] });
const d = (n) => ({ worldId: start.worldId, prevRev: n - 1, rev: n, cause: 'sim.flush', blocks: [], records: [{ collection: 'clock', id: 'world', value: { tick: n } }] });
let st = start; for (let n = 1; n <= 10; n++) { s.append(d(n)); st = applyDeltas(st, [d(n)]); if (n % 3 === 0) await s.put(st); }
const c = await s.put(st); await s.confirm(c);
const show = async (t) => console.log(t, 'Revision', s.status().rev, '· Belege', (await s.ancestors(99)).map((x) => x.rev).join(','), '· gemeinsam gesichert', s.confirmed()?.rev ?? 'nichts', '· Fingerabdruck zu Rev 5', (await s.hashAt(5))?.slice(0, 8) ?? 'unbekannt');
await show('vorher:             ');
s.append(d(11)); st = applyDeltas(st, [d(11)]);
const p = s.put(st); s.append(d(12)); await p;             // Delta 12 trifft ein, solange put noch den Fingerabdruck rechnet
await show('nach put(11) mit 12:');
try { s.append(d(13)); console.log('append(13) angenommen'); } catch (e) { console.log('append(13):', e.code, '·', e.message); }
await lib.close(); process.exit(0);
