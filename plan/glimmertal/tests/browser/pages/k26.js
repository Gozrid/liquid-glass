// Prüfseite K26: eine Welt im echten Renderer, jedes Bild auf Aufruf. window.T, sobald window.ready gilt.
//   T.load(text) öffnet einen Spielstand · T.shot({ eye, at, fovY?, minute?, season?, fest?, … }) → PNG als data:-Adresse
//   eye und at in Weltkoordinaten, mit from: 'ort/anker' von dort aus · fest: true zeigt den Festschmuck der Jahreszeit, 'danach' den nach dem Finale
const app = (file) => import(new URL(`../../../../../assets/js/os/store/apps/glimmer/${file}`, import.meta.url).href);
const [{ createStage }, { decodeWorld }, { skyAt }] = await Promise.all(['stage.js', 'save/codec.js', 'render/sky.js'].map(app));
const { open } = await import('../../szenen/welt.mjs');
const { festDecor } = await app('content/people/festschmuck.js');
const { landmarks } = await app('content/people/builds.js');

const root = document.querySelector('#stage');
const flat = document.createElement('canvas');
let stage = null, w = null;

function load(text) {
  const checkpoint = decodeWorld(text, { validate: (v) => v });
  w = open(checkpoint);
  stage?.dispose();
  stage = createStage({ root, blocks: w.blocks, world: w.world, mode: 'first', label: 'K26', stillWater: true, view: 6 });
  return true;
}
const view = ({ eye, at, fovY = 1.2 }) => { const d = at.map((v, i) => v - eye[i]); return { eye, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), fovY }; };

async function shot({ minute = 720, eye, at, fovY, from = null, fest = null, season = 'summer', props = [], lights = [], ...image }) {
  if (from) { const base = w.anchor(...from.split('/')); [eye, at] = [eye, at].map((v) => v.map((n, i) => n + base[i])); }
  const decor = fest ? festDecor({ season, after: fest === 'danach', market: w.village.marketAt(), getBlock: w.world.getBlock, isSolid: (id) => w.blocks.list[w.blocks.index[id]]?.solid === true, ways: w.village.festivalWays() }) : null;
  stage.overlay(decor?.cells ?? null, 'fest');
  const cam = view({ eye, at, fovY }), pose = { pos: eye, yaw: 0, pitch: 0 };
  for (let i = 0; ; i++) {
    stage.look(pose, 0, () => cam);
    const s = stage.stats();
    if (!s.queued && !s.pendingJobs) break;
    if (i > 6000) throw new Error('Umgebung lädt nicht');
    await new Promise((r) => setTimeout(r, 0));
  }
  stage.look(pose, 0, () => cam);
  stage.draw({ time: 100, season, ...image, sky: skyAt(minute), lights: [...lights, ...(decor?.lights ?? [])],
    props: [...props, ...(decor?.props ?? []), ...landmarks({ records: w.sim.readState().records, anchor: w.anchor, getBlock: w.world.getBlock, minute, weather: 'sun' })] });
  const c = stage.canvas;
  flat.width = c.width; flat.height = c.height;
  flat.getContext('2d').drawImage(c, 0, 0);
  return flat.toDataURL('image/png');
}
window.T = { load, shot, get stage() { return stage; }, get w() { return w; } };
window.ready = true;
