// Prüfseite 7W: Welt mit Generator 2, Orten der Standardwelt, erzeugtem Wasser und echtem Renderer (stage.js).
// window.wildTest = { world, stage, water, sites, meta, place(pos, yaw, pitch), ground(x, z), tour(points, speed), edit(edits) }
import { createStage } from '../../../../../assets/js/os/store/apps/glimmer/stage.js';
import { createWorld } from '../../../../../assets/js/os/store/apps/glimmer/world/chunks.js';
import { chunksIn } from '../../../../../assets/js/os/store/apps/glimmer/world/coords.js';
import { generatedWater, wildSites } from '../../../../../assets/js/os/store/apps/glimmer/world/terrain.js';
import { createWater, sourcesOf } from '../../../../../assets/js/os/store/apps/glimmer/sim/water.js';
import { blockTable, storyWorld } from '../../../../../assets/js/os/store/apps/glimmer/content/catalog.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261202);
const view = Number(params.get('view') || 6);
const blocks = blockTable();
const meta = { seed, generator: 2, bounds: { min: [-96, 0, -96], max: [96, 64, 96] } };
const places = storyWorld().places;
const t0 = performance.now();
const world = createWorld({ meta, places, blocks });
const sources = [...sourcesOf({ world, places }), ...generatedWater(meta).filter((p) => world.getBlock(...p) === 'block.water')];
const water = createWater({ world, blocks, sources });
water.settle();
const setupMs = performance.now() - t0;
const stage = createStage({ root: document.querySelector('#wild'), blocks, world, mode: 'first', view, label: 'Wildnis' });
for (const c of chunksIn(meta.bounds)) { const cells = water.cells(c); if (cells.length) stage.setWater(c, cells); }

let pose = { pos: [15.5, 20, 1.5], yaw: -Math.PI / 2, pitch: 0 };
const solid = (x, y, z) => blocks.list[world.getIndex(x, y, z)].solid || world.getBlock(x, y, z) === 'block.water';
/** Fußhöhe über der obersten festen Zelle oder dem Wasser. */
function ground(x, z) {
  let y = 62;
  while (y > 0 && !solid(Math.floor(x), y, Math.floor(z))) y--;
  return y + 1;
}
const place = (pos, yaw, pitch = 0) => { pose = { pos: [...pos], yaw, pitch }; };

// Bildzeiten: jedes Bild misst seinen Abstand zum vorigen; tour bewegt die Kamera mit fester Geschwindigkeit
let rec = null, last = performance.now(), tourState = null;
function tour(points, speed = 4.3) {
  return new Promise((done) => {
    rec = { frames: [], queued: [], start: performance.now() };
    tourState = { points, speed, seg: 0, t: 0, done };
  });
}
function step(dt) {
  const s = tourState;
  if (!s) return;
  let left = s.speed * dt;
  while (left > 0 && s.seg < s.points.length - 1) {
    const a = s.points[s.seg], b = s.points[s.seg + 1];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const take = Math.min(left, len - s.t);
    s.t += take; left -= take;
    if (s.t >= len - 1e-9) { s.seg++; s.t = 0; }
  }
  if (s.seg >= s.points.length - 1) {
    tourState = null;
    const out = rec; rec = null;
    out.ms = performance.now() - out.start;
    s.done(out);
    return;
  }
  const a = s.points[s.seg], b = s.points[s.seg + 1];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), f = s.t / len;
  const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
  pose = { pos: [x, ground(x, z), z], yaw: Math.atan2(-(b[0] - a[0]), -(b[1] - a[1])), pitch: -0.05 };
}
function tick(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  if (rec) { rec.frames.push(now - last); rec.queued.push(stage.stats().queued); }
  last = now;
  step(dt);
  stage.frame({ pose });
  document.querySelector('#position').value = pose.pos.map((v) => v.toFixed(1)).join(' / ');
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);

function edit(edits) {
  const chunks = world.applyChanges(edits);
  stage.dirty(chunks);
  water.changed(edits.map((e) => e.pos));
  water.settle();
  for (const c of chunksIn(meta.bounds)) stage.setWater(c, water.cells(c));
  return chunks.length;
}

window.wildTest = { world, stage, water, sites: wildSites(meta), meta, place, ground, tour, edit, setupMs, waterHash: () => water.hash() };
