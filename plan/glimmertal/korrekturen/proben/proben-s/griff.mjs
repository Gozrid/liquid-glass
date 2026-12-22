// SPEI-01: Griff, der nach Verbindungsverlust einmal neu öffnet
import { mod } from './lib.mjs';
import { fakeData, fakeDb } from './fixtures/fake-db.mjs';
const G = (f) => import(mod(`glimmer/${f}`));
const [{ createWorldLibrary }, { newWorld, applyDeltas, hashState }, { WORLD, storyWorld }] = await Promise.all(['save/world-store.js', 'state.js', 'content/catalog.js'].map(G));
const data = fakeData(); let opened = 0; let dead = new Set(); let fail = null;
const lost = () => Object.assign(new Error('getrennt'), { name: 'GlimmerDbError', code: 'connection_lost' });
const open = async () => { opened += 1; if (fail) throw fail; const me = fakeDb(data); const db = { get closed() { return dead.has(db); }, tx: (...a) => (dead.has(db) ? Promise.reject(lost()) : me.tx(...a)) }; cur = db; return db; };
let cur;
async function openLasting() {
  let conn = open(); await conn;
  const fresh = (old) => { if (conn === old) { conn = open(); conn.catch(() => {}); } return conn; };
  return { async tx(...args) {
    const used = conn; let db;
    try { db = await used; } catch { db = await fresh(used); return db.tx(...args); }
    try { return await db.tx(...args); } catch (err) {
      if (!['connection_lost', 'version_change'].includes(err?.code)) throw err;
      return (await fresh(used)).tx(...args);
    }
  } };
}
const lib = createWorldLibrary({ db: await openLasting(), applyDeltas, hashState, validate: (x) => x, flushEvery: 5 });
const w0 = newWorld({ generator: 2, bounds: WORLD.bounds, ...storyWorld(), name: 'P' });
const s = await lib.create(w0, { actorId: Object.keys(w0.actors)[0] });
const d = (n) => ({ worldId: w0.worldId, prevRev: n - 1, rev: n, cause: 'sim.flush', blocks: [], records: [{ collection: 'clock', id: 'world', value: { tick: n } }] });
let st = w0; const go = (n) => { s.append(d(n)); st = applyDeltas(st, [d(n)]); };
go(1); await s.flush(); dead.add(cur);
go(2); await Promise.all([s.flush(), lib.list(), lib.list()]);
console.log('nach Trennung: Rev', s.status().rev, 'offen', s.status().pending, 'Fehler', s.status().error, '· geöffnet', opened);
dead.add(cur); fail = new Error('geht noch nicht'); go(3); console.log('Neuöffnen scheitert:', (await s.flush().catch((e) => e)).code);
fail = null; await s.flush(); await s.put(st);
console.log('danach: Kopf', s.head().rev, 'Fehler', s.status().error, '· geöffnet', opened, '· Liste', (await lib.list()).length);
process.exit(0);
