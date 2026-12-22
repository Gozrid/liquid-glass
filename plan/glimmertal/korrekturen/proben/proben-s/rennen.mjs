import { mod } from './lib.mjs';
import { fakeData, fakeDb } from './fixtures/fake-db.mjs';
const G = (f) => import(mod(`glimmer/${f}`));
const [{ createWorldLibrary }, { newWorld, applyDeltas, hashState }, { WORLD, storyWorld }] = await Promise.all(['save/world-store.js', 'state.js', 'content/catalog.js'].map(G));
const start0 = newWorld({ generator: 2, bounds: WORLD.bounds, ...storyWorld(), name: 'P' });
const d = (n) => ({ worldId: start0.worldId, prevRev: n - 1, rev: n, cause: 'sim.flush', blocks: [], records: [{ collection: 'clock', id: 'world', value: { tick: n } }] });
for (const compactAfter of [400, 3]) for (const mode of ['nach put', 'flush vor put']) {
  const data = fakeData();
  const mk = () => createWorldLibrary({ db: fakeDb(data), applyDeltas, hashState, validate: (x) => x, flushEvery: 5, compactAfter });
  const lib = mk(); const s = await lib.create(start0, { actorId: Object.keys(start0.actors)[0] });
  let st = start0; for (let n = 1; n <= 10; n++) { s.append(d(n)); st = applyDeltas(st, [d(n)]); if (n % 3 === 0) await s.put(st); }
  await s.confirm(await s.put(st));
  s.append(d(11)); st = applyDeltas(st, [d(11)]);
  let f; if (mode === 'flush vor put') f = s.flush();
  const p = s.put(st); s.append(d(12)); s.append(d(13)); s.append(d(14)); const h = await p; await f;
  await s.confirm(h); s.append(d(15)); await s.flush();
  const want = await hashState(applyDeltas(st, [12, 13, 14, 15].map(d)));
  const again = await mk().open(start0.worldId);
  console.log(compactAfter, mode, '· put', h.rev, '· Status', JSON.stringify(s.status()), '· gemeinsam', s.confirmed()?.rev, '· Belege', (await s.ancestors(99)).map((x) => x.rev).join(), '· neu geöffnet', again.head().rev, again.head().hash === want ? 'Stand stimmt' : 'STAND FALSCH', '· deltas 10–15', (await again.deltas(10, 15))?.length ?? null);
}
process.exit(0);
