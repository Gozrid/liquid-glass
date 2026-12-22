import { mod } from '../../../tests/lib.mjs';
const im = (p) => import(mod('glimmer/' + p));
const C = await im('content/catalog.js');
const l = C.worldPlaces().find((p) => p.place.id === 'lindhain') ?? { origin: C.LINDHAIN_ORIGIN, place: (await im('content/places/lindhain.js')).default };
const { origin, place } = l; console.log('origin', origin, 'size', place.size);
for (const a of place.anchors) console.log(a.id, a.kind, a.pos.map((n, i) => n + origin[i]).join(','), 'lokal', a.pos.join(','));
const m = new Map(place.cells.map(([x, y, z, i]) => [x + ',' + y + ',' + z, place.palette[i]]));
const feet = place.anchors.find((a) => a.id === 'market').pos[1];
const at = new Map(place.anchors.map((a) => [a.pos[0] + ',' + a.pos[2], a.id]));
for (let z = 0; z < place.size[2]; z++) { let s = String(z).padStart(2) + ' '; for (let x = 0; x < place.size[0]; x++) {
  const b = m.get(`${x},${feet},${z}`) ?? '?', g = m.get(`${x},${feet - 1},${z}`) ?? '?'; const an = at.get(x + ',' + z);
  s += an ? (an === 'market' ? 'M' : an.startsWith('door') ? 'd' : an.startsWith('work') ? 'w' : 'a') : b !== 'block.air' && b !== '?' ? '#' : g === 'block.water' ? '~' : g === 'block.soil' ? 'e' : g === 'block.gravel' || g === 'block.cobble' ? '.' : g === '?' ? ' ' : ','; } console.log(s); }
