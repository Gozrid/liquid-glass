import fs from 'node:fs';
import { mod } from '../../lib.mjs';

const { decodeWorld, encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const options = { blocks: blockTable(), validatePlace };
const read = (file) => fs.readFileSync(new URL(file, import.meta.url), 'utf8');

export const lindhain07 = read('./lindhain-0.7.glimmertal.world');
export const load = (text) => decodeWorld(text, options);

export const stall = [
  { pos: [-40, 20, -7], blockId: 'block.fence' },
  { pos: [-39, 20, -7], blockId: 'block.fence' },
  { pos: [-38, 20, -7], blockId: 'block.fence' },
  { pos: [-40, 20, -6], blockId: 'block.fence' },
  { pos: [-38, 20, -6], blockId: 'block.fence' },
  { pos: [-39, 20, -6], blockId: 'block.trough' },
  { pos: [-39, 19, -6], blockId: 'block.air' },
];

export function legacyFarm(version = 2) {
  const state = load(read('./world-v' + version + '.glimmertal.world'));
  const [a, b] = Object.keys(state.actors);
  state.worldId = 'w-4pstall0000v' + version;
  if (version === 2) state.blockEdits.push(...stall);
  state.records.figureNames = { [a]: { name: 'Fina' }, [b]: { name: 'Mara' } };
  return load(encodeWorld(state));
}
