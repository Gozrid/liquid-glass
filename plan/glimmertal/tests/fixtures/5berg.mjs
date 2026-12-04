import place, { KAMMGEBIRGE_GATE, KAMMGEBIRGE_ORIGIN } from '../../../../assets/js/os/store/apps/glimmer/content/places/kammgebirge.js';
import { blockTable } from '../../../../assets/js/os/store/apps/glimmer/content/catalog.js';
import { decodeWorld } from '../../../../assets/js/os/store/apps/glimmer/save/codec.js';
import { validatePlace } from '../../../../assets/js/os/store/apps/glimmer/place-format.js';

const sample = new URL('../../berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world', import.meta.url);

export const position = (local) => local.map((component, i) => component + KAMMGEBIRGE_ORIGIN[i]);
export const anchorPosition = (id) => position(place.anchors.find((a) => a.id === id).pos);
const crank = anchorPosition('winde');
export const gateCells = KAMMGEBIRGE_GATE.map((offset) => offset.map((n, i) => crank[i] + n));

export async function createMountainWorld(source = fetch(sample).then((response) => response.text())) {
  const blocks = blockTable();
  const checkpoint = decodeWorld(await source, { blocks, validatePlace });
  checkpoint.places.push({ origin: KAMMGEBIRGE_ORIGIN, place: validatePlace(place, blocks) });
  return { checkpoint, blocks };
}
