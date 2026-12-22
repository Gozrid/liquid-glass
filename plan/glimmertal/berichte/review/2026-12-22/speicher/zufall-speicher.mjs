// Zufallsfolgen auf zwei Speichern (Gastgeberin, Gast) mit Ersatzdatenbank: Störungen beim Schreiben, Schließen, Öffnen, Abgleich.
// Nach jedem Schritt: Welt öffnet am erwarteten Stand, Sicherungsabschnitt besteht checkProfileBackup.
// Aufruf: node zufall-speicher.mjs [Läufe] [Schritte]
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
import { fakeData, fakeDb } from '../../../../tests/fixtures/fake-db.mjs';
const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
const { applyDeltas, applyDelta, hashState } = await import(mod('glimmer/state.js'));
const { validateWorld, decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { exportProfileBackup, checkProfileBackup } = await import(mod('glimmer/save/backup.js'));
process.on('unhandledRejection', () => {});   // die Ersatzdatenbank meldet nicht abgewartete Anfragen, db.js fängt sie
const blocks = blockTable();
const validate = (cp) => validateWorld(cp, { blocks, validatePlace });
const base = decodeWorld(fs.readFileSync(new URL('../../../../tests/fixtures/saves/world-v1.glimmertal.world', import.meta.url), 'utf8'), { blocks, validatePlace });
const RUNS = Number(process.argv[2] || 60), STEPS = Number(process.argv[3] || 120);
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; };
const int = (n) => Math.floor(rnd() * n);
const problems = new Map();
const note = (k, x) => { if (!problems.has(k)) problems.set(k, { n: 0, first: x }); problems.get(k).n += 1; };
const actor = Object.keys(base.actors);
for (let run = 0; run < RUNS; run++) {
  const mk = () => { const data = fakeData(); let bad = 0; const d = { data, arm: (n) => { bad = n; }, lib: null, store: null };
    d.open = () => { d.lib = createWorldLibrary({ db: fakeDb(data, { fail: (s, op) => op === 'put' && bad > 0 && (bad -= 1) >= 0 }), applyDeltas, hashState, validate, flushEvery: 1e9, compactAfter: 12, keepRevs: 40 }); }; d.open(); return d; };
  const A = mk(), B = mk();
  A.store = await A.lib.create(base, { actorId: actor[0] });
  B.store = B.lib.guest();
  let live = structuredClone(base);
  const delta = () => { const d = { worldId: live.worldId, prevRev: live.rev, rev: live.rev + 1, cause: 't', blocks: rnd() < .5 ? [{ pos: [int(8), 40, int(8)], blockId: 'block.stone' }] : [], records: [{ collection: 'purse', id: 'main', value: { coins: int(999) } }] }; live = applyDelta(live, d); return d; };
  let durable = base.rev; const trail = [];
  await B.store.importState(await A.store.exportState(), { ancestors: await A.store.ancestors() }); B.store.bind(actor[1]);
  for (let step = 0; step < STEPS; step++) {
    const r = rnd(); let what;
    try {
      if (r < .55) { what = 'append'; const n = 1 + int(6); for (let i = 0; i < n; i++) { const d = delta(); A.store.append(d); B.store.append(d); } }
      else if (r < .68) { what = 'flush'; await A.store.flush(); await B.store.flush(); durable = live.rev; }
      else if (r < .76) { what = 'put'; await A.store.put(live); await B.store.put(live); }
      else if (r < .82) { what = 'save'; const h = await A.store.put(live); const g = await B.store.put(live); await A.store.confirm(h); await B.store.confirm(g); }
      else if (r < .90) { what = 'stoerung'; A.arm(1 + int(2)); await A.store.flush().catch(() => {}); await A.store.put(live).catch(() => {}); A.arm(0); }
      else { what = 'neustart'; const lose = rnd() < .5; if (!lose) { await A.store.close(); await B.store.close(); }
        A.open(); B.open(); A.store = await A.lib.open(live.worldId); B.store = await B.lib.open(live.worldId);
        const [a, b] = [A.store.head(), B.store.head()];
        if (!lose && (a.rev !== live.rev || b.rev !== live.rev)) note('nach sauberem Schließen fehlt Fortschritt', { run, step, a: a.rev, b: b.rev, live: live.rev });
        const [lead, follow] = a.rev >= b.rev ? [A, B] : [B, A];
        const lh = lead.store.head(), fh = follow.store.head();
        if (lh.rev !== fh.rev) { const h = await lead.store.hashAt(fh.rev); if (h !== fh.hash) note('Vorsprung nicht belegbar, Wahl nötig', { run, step, lead: lh.rev, follow: fh.rev, h });
          const ds = await lead.store.deltas(fh.rev, lh.rev); if (ds) await follow.store.importDeltas(ds); else await follow.store.importState(await lead.store.exportState(), { ancestors: await lead.store.ancestors() }); }
        if (A.store.head().hash !== B.store.head().hash) note('Köpfe nach Abgleich verschieden', { run, step });
        live = await A.store.exportState(); }
    } catch (err) { note(`Fehler bei ${what}: ${err.code} ${err.message}`, { run, step }); }
    trail.push(what);
    for (const [n, D] of [['A', A], ['B', B]]) {
      try { await checkProfileBackup(await exportProfileBackup({ db: fakeDb(D.data) })); } catch (err) { note(`Sicherung ${n} abgelehnt: ${err.code} ${err.field?.replace(/\d+/g, 'n')} ${err.reason}`, { run, step, trail: trail.slice(-8), msg: err.message }); }
    }
  }
}
console.log(`${RUNS} Läufe je ${STEPS} Schritte`); if (!problems.size) console.log('keine Auffälligkeit');
for (const [k, v] of problems) console.log(v.n, k, JSON.stringify(v.first));
process.exit(0);
