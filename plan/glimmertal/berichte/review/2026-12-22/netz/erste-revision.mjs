// NETZ: Größe der ersten Revision (Heben alter Welten) als eine Nachricht. Grenze des Datenkanals 262144 Bytes.
import fs from 'node:fs'; import { mod } from '../../../../tests/lib.mjs';
const G = (f) => import(mod(`glimmer/${f}`));
const [C, W, M, CO, PF, WH] = await Promise.all(['content/catalog.js', 'world/chunks.js', 'save/migrations.js', 'save/codec.js', 'place-format.js', 'content/places/weidenhang.js'].map(G));
const alt = (await G('content/places/altwald.js')).default; const blocks = C.blockTable(); const dir = new URL('../../../../tests/fixtures/saves/', import.meta.url);
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.world'))) { try {
  const r = CO.decodeWorld(fs.readFileSync(new URL(f, dir), 'utf8'), { validate: (cp) => CO.validateWorld(cp, { blocks, validatePlace: PF.validatePlace }) }); const cp = r.state ?? r;
  const placement = M.storyPlacement(cp), base = C.playablePlaces(cp), regions = M.regionPlacements(cp, placement);
  const wa = placement && !base.some(({ place }) => place.id === alt.id) ? [...base, { origin: placement.origin, place: alt }] : base; const places = [...wa, ...regions.filter((x) => !wa.some(({ place }) => place.id === x.place.id))];
  const world = W.createWorld({ meta: { seed: cp.seed, generator: cp.generator, bounds: cp.bounds }, places, blocks, edits: cp.blockEdits });
  const lift = M.contentOf(cp) < M.CONTENT ? M.upgradeContent({ ...cp }, { patches: WH.HOF_PATCHES, kit: C.WORLD.kit, getBlock: world.getBlock, blocks, placement, regions }) : null;
  console.log(f.padEnd(52), 'Inhaltsstand', M.contentOf(cp), '· erste Revision', lift ? `${JSON.stringify(lift).length} Bytes, ${lift.blocks?.length ?? 0} Blöcke` : 'entfällt', '· Welt', JSON.stringify(cp).length);
} catch (e) { console.log(f, 'Fehler', e.message.slice(0, 200)); } }
