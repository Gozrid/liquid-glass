// Inhaltsstand heben: jede ältere Musterwelt einmal, noch einmal und nach „Abbruch vor dem Schreiben“ erneut.
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const m = await import(mod('glimmer/save/migrations.js')); const cat = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js')); const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { HOF_PATCHES } = await import(mod('glimmer/content/places/weidenhang.js')); const { applyDelta, hashState } = await import(mod('glimmer/state.js'));
const blocks = cat.blockTable(); const o = { blocks, validatePlace }; const dir = new URL('../../../../tests/fixtures/saves/', import.meta.url);
const lift = (cp) => { const placement = m.storyPlacement(cp); const regions = m.regionPlacements(cp, placement); const base = cat.playablePlaces(cp); const world = createWorld({ meta: cp, places: base, blocks, edits: cp.blockEdits });
  return m.upgradeContent(cp, { patches: HOF_PATCHES, kit: cat.WORLD.kit, getBlock: world.getBlock, blocks, placement, regions }); };
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.world'))) {
  const cp = decodeWorld(fs.readFileSync(new URL(f, dir), 'utf8'), o); const from = m.contentOf(cp); const d1 = lift(cp); const d1b = lift(structuredClone(cp));
  if (!d1) { console.log(f, 'Stand', from, 'nichts zu heben'); continue; }
  const up = applyDelta(cp, d1); const again = lift(up); const round = decodeWorld(encodeWorld(up), o);
  console.log(f, `Stand ${from} → ${m.contentOf(up)}`, 'wiederholt gleich:', JSON.stringify(d1) === JSON.stringify(d1b), 'zweites Heben:', again === null ? 'nichts' : again.cause, 'Datei-Rundlauf:', await hashState(round) === await hashState(up));
}
