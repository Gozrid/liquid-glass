// world-v2.make.mjs — erzeugt die Musterwelt mit Inhaltsstand 2 (2P, technik.md 11.10) samt erwarteten Fingerabdrücken:
//   world-v2.glimmertal.world   der Musterhof aus world-v1 (Revision 40), auf Inhaltsstand 2 gehoben (Revision 41), danach
//                               fünf Revisionen Hofleben in der Form der Phase 2 (Bett gesetzt, Feld gehackt, Tageswechsel
//                               mit Kalender, Energie, Hof und Handel). Die Datensätze der Revisionen 42 bis 46 sind von Hand
//                               geschrieben, nicht von den Regeln der Phase 2 erzeugt: die Welt prüft Speicher und Codec.
//   world-v2.expect.json        Fingerabdrücke und Zähler der Musterwelt, dazu `lift`: die Prüfliste `patches` und die
//                               Ausstattung `kit`, mit denen die älteren Musterwelten gehoben werden, und der erwartete
//                               Fingerabdruck jeder gehobenen Welt (world-v1, beide Welten aus backup-v1, Start der Hofprobe).
// Einmalig am 02.12.2026 gelaufen; die eingecheckten Dateien sind eingefroren und jede spätere Fassung muss sie laden.
// Alles ist ohne Zufall und ohne Uhr: ein erneuter Lauf mit dem Code von 2P ergibt dieselben Dateien. Der Aufruf schreibt nur
// in einen leeren Zielordner:
//   node plan/glimmertal/tests/fixtures/saves/world-v2.make.mjs <Zielordner>
//
// `patches` ist eine eigene kleine Liste, nicht HOF_PATCHES aus content/places/weidenhang.js (das liefert B parallel): ein Bach
// mit Kiesbett östlich des Hofwegs über die Teilstückgrenze x = 15 | 16, ein Uferstreifen aus Sand, der von einem zweiten
// Patch zu Erde wird (Patches gelten der Reihe nach), das Ende des Hofwegs als Kies (Zelle des Orts) und eine Zelle, die
// in world-v1 schon von Hand geändert ist und deshalb bleibt. `kit` ist eine Kopie von WORLD.kit vom 02.12.2026.

import fs from 'node:fs';
import path from 'node:path';
import { mod } from '../../lib.mjs';
import { FIXTURES, hofprobeCheckpoint } from '../index.mjs';
import { fakeData, fakeDb } from '../fake-db.mjs';

export const PATCHES = [
  { id: 'hof-test', cells: [
    ...[0, 1, 2].map((z) => ({ pos: [17, 18, z], from: 'block.stone', to: 'block.gravel' })),
    ...[0, 1, 2].map((z) => ({ pos: [17, 19, z], from: 'block.grass', to: 'block.water' })),
    ...[0, 1, 2].map((z) => ({ pos: [16, 19, z], from: 'block.grass', to: 'block.sand' })),
    { pos: [15, 19, 1], from: 'block.stone', to: 'block.gravel' },
    { pos: [-6, 19, 3], from: 'block.grass', to: 'block.water' },
  ] },
  { id: 'hof-test-2', cells: [{ pos: [16, 19, 1], from: 'block.sand', to: 'block.dirt' }] },
];

/** Welt eines Stands für getBlock, wie die Sitzung sie aufbaut. */
export async function worldOf(state) {
  const { createWorld } = await import(mod('glimmer/world/chunks.js'));
  const { blockTable } = await import(mod('glimmer/content/catalog.js'));
  return createWorld({ meta: { seed: state.seed, generator: state.generator, bounds: state.bounds }, places: state.places, blocks: blockTable(), edits: state.blockEdits });
}

/** Die älteren Musterwelten so, wie library.open sie liefert: { name → Stand }. */
export async function legacyWorlds() {
  const S = await import(mod('glimmer/state.js'));
  const { blockTable } = await import(mod('glimmer/content/catalog.js'));
  const { validatePlace } = await import(mod('glimmer/place-format.js'));
  const C = await import(mod('glimmer/save/codec.js'));
  const { createWorldLibrary } = await import(mod('glimmer/save/world-store.js'));
  const B = await import(mod('glimmer/save/backup.js'));
  const blocks = blockTable();
  const validate = (cp) => C.validateWorld(cp, { blocks, validatePlace });
  const out = {};
  out['world-v1'] = C.decodeWorld(fs.readFileSync(path.join(FIXTURES, 'saves/world-v1.glimmertal.world'), 'utf8'), { validate });
  const section = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'saves/backup-v1.json'), 'utf8'));
  const db = fakeDb(fakeData());
  await B.restoreProfileBackup(section, { db });
  const lib = createWorldLibrary({ db, applyDeltas: S.applyDeltas, hashState: S.hashState, validate, flushEvery: 60000 });
  for (const { worldId } of section.worlds) {
    const store = await lib.open(worldId);
    out[`backup-v1/${worldId}`] = await store.exportState();
  }
  await lib.close();
  out['hofprobe-v1/start'] = validate(hofprobeCheckpoint());
  return out;
}

async function build() {
  const S = await import(mod('glimmer/state.js'));
  const { WORLD, blockTable } = await import(mod('glimmer/content/catalog.js'));
  const { validatePlace } = await import(mod('glimmer/place-format.js'));
  const C = await import(mod('glimmer/save/codec.js'));
  const M = await import(mod('glimmer/save/migrations.js'));
  const { tickAt } = await import(mod('glimmer/sim/clock.js'));
  const { inventoryOf, take } = await import(mod('glimmer/sim/inventory.js'));
  const blocks = blockTable();
  const validate = (cp) => C.validateWorld(cp, { blocks, validatePlace });
  const kit = JSON.parse(JSON.stringify(WORLD.kit));

  const legacy = await legacyWorlds();
  const lifted = {};
  for (const [name, state] of Object.entries(legacy)) {
    const world = await worldOf(state);
    const delta = M.upgradeContent(state, { target: 2, patches: PATCHES, kit, getBlock: world.getBlock });
    lifted[name] = { rev: delta.rev, blocks: delta.blocks.length, hash: await S.hashState(validate(S.applyDelta(state, delta))) };
  }

  // Musterhof: heben, dann Hofleben in der Form der Phase 2
  const v1 = legacy['world-v1'];
  const up = M.upgradeContent(v1, { target: 2, patches: PATCHES, kit, getBlock: (await worldOf(v1)).getBlock });
  let cp = S.applyDelta(v1, up);
  const [a, b] = Object.keys(cp.actors).sort();
  const world = await worldOf(cp);
  const must = (pos, id) => { if (world.getBlock(...pos) !== id) throw new Error(`${pos}: ${world.getBlock(...pos)} statt ${id}`); };
  const last = (actorId, actionId, rev) => ({ collection: 'lastActions', id: actorId, value: { actionId, accepted: true, reason: null, rev } });
  const next = (cause, blocksOut, records) => {
    const delta = { worldId: cp.worldId, prevRev: cp.rev, rev: cp.rev + 1, cause, blocks: blocksOut, records };
    cp = S.applyDelta(cp, delta);
    return delta;
  };
  const tick = cp.clock.tick;
  // 42: a setzt ein Bett ins Hofhaus
  must([-4, 20, -10], 'block.air');
  next({ actorId: a, actionId: 21 }, [{ pos: [-4, 20, -10], blockId: 'block.bed' }],
    [{ collection: 'inventory', id: a, value: take(inventoryOf(cp, a), 'block.bed', 1) }, last(a, 21, 42)]);
  // 43: b hackt ein Feld am Beet (Holzhacke, 3 Energie)
  must([-12, 19, -1], 'block.grass');
  must([-12, 20, -1], 'block.air');
  next({ actorId: b, actionId: 20 }, [{ pos: [-12, 19, -1], blockId: 'block.soil' }], [
    { collection: 'energy', id: b, value: { value: 97, max: 100 } },
    { collection: 'field', id: '-12,19,-1', value: { pos: [-12, 19, -1], tilled: tick } },
    last(b, 20, 43),
  ]);
  // 44: Tageswechsel (daySystem): Uhr auf 06:00 des zweiten Tags, Kalender, Energie
  const morning = tickAt(2, 6);
  next('sys.day', [], [
    { collection: 'clock', id: 'world', value: { tick: morning } },
    { collection: 'calendar', id: 'main', value: { day: 2 } },
    { collection: 'energy', id: a, value: { value: 60, max: 100 } },
    { collection: 'energy', id: b, value: { value: 60, max: 100 } },
  ]);
  // 45: Hof (farmSystem) · 46: Handel (tradeSystem)
  next('sys.farm', [], [{ collection: 'farmday', id: 'main', value: { day: 2 } }]);
  next('sys.trade', [], [
    { collection: 'ledger', id: 'main', value: { day: 2, sold: {}, earned: 0 } },
    { collection: 'tradeday', id: 'main', value: { day: 2 } },
  ]);
  const final = validate(cp);
  if (M.contentOf(final) !== 2 || M.upgradeContent(final, { target: 2, patches: PATCHES, kit }) !== null) throw new Error('Musterwelt ist nicht auf Inhaltsstand 2');

  const text = C.encodeWorld(final);
  const expect = {
    file: 'world-v2.glimmertal.world',
    format: final.format,
    generator: final.generator,
    worldId: final.worldId,
    rev: final.rev,
    name: S.worldName(final),
    content: M.contentOf(final),
    blockEdits: final.blockEdits.length,
    actors: Object.keys(final.actors).sort(),
    records: Object.keys(final.records).sort(),
    hash: await S.hashState(final),
    upgrade: { from: 'world-v1', rev: up.rev, cause: up.cause, blocks: up.blocks, hash: lifted['world-v1'].hash },
    lift: { kit, patches: PATCHES, worlds: lifted },
  };
  return { text, expect };
}

if (import.meta.main) {
  const out = process.argv[2];
  if (!out) throw new Error('Zielordner fehlt');
  fs.mkdirSync(out, { recursive: true });
  if (fs.readdirSync(out).length) throw new Error(`Zielordner ${out} ist nicht leer`);
  const { text, expect } = await build();
  fs.writeFileSync(path.join(out, 'world-v2.glimmertal.world'), text);
  fs.writeFileSync(path.join(out, 'world-v2.expect.json'), `${JSON.stringify(expect, null, 2)}\n`);
  console.log(`geschrieben: ${out} (${text.length} Bytes, Fingerabdruck ${expect.hash.slice(0, 12)}…)`);
}
