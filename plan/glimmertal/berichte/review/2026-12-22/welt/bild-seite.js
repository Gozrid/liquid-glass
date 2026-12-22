// Prüfseite: ganze Geschichtswelt (alle Orte und Gebiete) im echten Renderer, ?seed=
import { createStage } from '/assets/js/os/store/apps/glimmer/stage.js';
import { createWorld } from '/assets/js/os/store/apps/glimmer/world/chunks.js';
import { chunksIn } from '/assets/js/os/store/apps/glimmer/world/coords.js';
import { generatedWater, wildSites } from '/assets/js/os/store/apps/glimmer/world/terrain.js';
import { createWater, sourcesOf } from '/assets/js/os/store/apps/glimmer/sim/water.js';
import { blockTable, storyWorld, REGIONS, WORLD } from '/assets/js/os/store/apps/glimmer/content/catalog.js';
import { skyAt } from '/assets/js/os/store/apps/glimmer/render/sky.js';
const seed = Number(new URLSearchParams(location.search).get('seed')), blocks = blockTable(), meta = { seed, generator: 2, bounds: WORLD.bounds };
const places = [...storyWorld().places, ...REGIONS.map(({ origin, place }) => ({ origin: [...origin], place }))];
const world = createWorld({ meta, places, blocks });
const water = createWater({ world, blocks, sources: [...sourcesOf({ world, places }), ...generatedWater(meta).filter((p) => world.getBlock(...p) === 'block.water')] }); water.settle();
const stage = createStage({ root: document.querySelector('#wild'), blocks, world, mode: 'first', view: 8, label: 'Welt' });
for (const c of chunksIn(meta.bounds)) { const cells = water.cells(c); if (cells.length) stage.setWater(c, cells); }
let pose = { pos: [0, 40, 0], yaw: 0, pitch: 0 }, minute = 720;
const tick = () => { stage.frame({ pose, sky: skyAt(minute) }); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
window.bild = { world, stage, sites: wildSites(meta), place: (pos, yaw, pitch, m = 720) => { pose = { pos, yaw, pitch }; minute = m; } };
