// Prüfseite K16: Musterwelt im echten Renderer, jedes Bild auf Aufruf. window.T, sobald window.ready gilt.
//   T.view(auge, ziel, fovY?) → Kamera · T.shot(bild) → PNG als data:-Adresse · T.pixels(bild) → { w, h, data } · T.fill() lädt die Umgebung
//   T.pool(tiefe) · T.workerProbe('stumm' | 'langsam') · T.calls(bild) → Zeichenaufrufe eines Bilds · T.lists.<name>(ort) Figurenlisten · T.compare(liste, …) vergleicht sie mit dem Zeichnen Quader für Quader
const params = new URLSearchParams(location.search);
const HERE = new URL('../../../../../', import.meta.url).href;
const APP = new URL(`${params.get('app') || HERE}assets/js/os/store/apps/glimmer/`, location.href).href;
const own = (file) => import(`${HERE}assets/js/os/store/apps/glimmer/${file}`);
const [{ createStage }, { createRenderer }, { createBoxLayer, actorParts }] = await Promise.all(['stage.js', 'render/renderer.js', 'render/actors.js'].map((f) => import(APP + f)));
const [{ decodeWorld }, { createWater, sourcesOf }, { generatedWater }, { chunksIn }, { skyAt }, { LOOKS, DEFAULT_LOOKS }, { GESTURES, SCENE_POSES }, { ITEMS }, { tickAt }] = await Promise.all(
  ['save/codec.js', 'sim/water.js', 'world/terrain.js', 'world/coords.js', 'render/sky.js', 'content/looks.js', 'content/gestures.js', 'content/items.js', 'sim/clock.js'].map(own));
const { perspective, viewMatrix, mul } = await own('render/camera.js');
const { padIndex } = await own('render/mesh.js');
const { open } = await import('../../szenen/welt.mjs');

// ---------- Zeichenaufrufe zählen, je Programm ----------
const count = { draws: 0, instances: 0 };
const P = WebGL2RenderingContext.prototype;
for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const o = P[f]; P[f] = function (...a) { count.draws += 1; if (f === 'drawElementsInstanced') count.instances += a[4]; return o.apply(this, a); }; }

const text = await (await fetch('../../fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world')).text();
const checkpoint = decodeWorld(text, { validate: (v) => v });
const w = open(checkpoint), { world, blocks } = w;
const water = createWater({ world, blocks, sources: [...sourcesOf({ world, places: w.setting.places, edits: checkpoint.blockEdits }), ...generatedWater(checkpoint).filter((p) => world.getBlock(...p) === 'block.water')] });
water.settle();

const root = document.querySelector('#stage');
let stage = null;
function create(options = {}) {
  stage?.dispose();
  stage = createStage({ root, blocks, world, mode: 'first', label: 'K16', ...options });
  for (const c of chunksIn(checkpoint.bounds)) { const cells = water.cells(c); if (cells.length) stage.setWater(c, cells); }
  return stage;
}
create({ view: Number(params.get('view') || 6) });

const view = (eye, at, fovY = 1.2) => { const d = at.map((v, i) => v - eye[i]); return { eye, yaw: Math.atan2(-d[0], -d[2]), pitch: Math.atan2(d[1], Math.hypot(d[0], d[2])), fovY }; };
const draw = (image) => {
  const cam = { fovY: 1.2, ...image.cam };
  stage.look({ pos: cam.eye, yaw: 0, pitch: 0 }, 0, () => cam);
  stage.draw({ time: 100, season: 'summer', ...image, sky: skyAt(image.minute ?? 720) });
};
const wait = () => new Promise((r) => setTimeout(r, 0));
/** Umgebung der Kamera laden, bis alles gezeichnet ist. */
async function fill(cam) {
  for (let i = 0; i < 4000; i++) {
    stage.look({ pos: cam.eye, yaw: 0, pitch: 0 }, 0, () => cam);
    const s = stage.stats();
    if (!s.queued && !s.pendingJobs) return s;
    await wait();
  }
  throw new Error('Umgebung lädt nicht');
}
const flat = document.createElement('canvas');
function pixels(image, run = () => draw(image)) {
  run();
  const c = stage.canvas;
  flat.width = c.width; flat.height = c.height;
  const g = flat.getContext('2d', { willReadFrequently: true });
  g.drawImage(c, 0, 0);
  return g.getImageData(0, 0, c.width, c.height);
}
const png = () => flat.toDataURL('image/png');
const shot = async (image) => { await fill(image.cam); pixels(image); return png(); };
const calls = (image) => { count.draws = count.instances = 0; draw(image); return { ...count }; };

// ---------- Figuren ----------
const HELD = [null, 'block.lantern', 'block.plank', ...ITEMS.filter((i) => i.kind === 'tool').map((i) => i.id), ITEMS.find((i) => i.kind === 'crop').id];
const grid = (list, at, cols = 8, gap = 1.7) => list.map((a, i) => ({ id: `f${i}`, slot: 1 + (i % 2), yaw: 0.35 * ((i % 5) - 2) + Math.PI, pitch: 0, ...a, pos: [at[0] + (i % cols) * gap, at[1], at[2] - Math.floor(i / cols) * 2.2] }));
const lists = {
  aussehen: (at) => grid(Array.from({ length: 24 }, (_, i) => ({ look: { ...DEFAULT_LOOKS[1 + (i % 2)], body: LOOKS.body[i % 3].id, hair: LOOKS.hair[i % LOOKS.hair.length].id, top: LOOKS.top[i % LOOKS.top.length].id,
    extra: LOOKS.extra[i % LOOKS.extra.length].id, skin: i % 8, topColor: i % 16, bottomColor: (i * 5) % 16, hairColor: i % 10, eyes: i % 6 } })), at),
  gesten: (at) => grid([...GESTURES, ...SCENE_POSES].map((g, i) => ({ gesture: { kind: g.id, age: 0.9, ...(g.target ? { target: [at[0] + 8, at[1] + 2, at[2] + 1] } : {}), ...(g.pair ? { with: 'f0' } : {}) }, stone: (i % 4) / 3 })), at),
  gehalten: (at) => grid([...HELD.map((held) => ({ held })), { thread: { target: [at[0] + 6, at[1] + 1.5, at[2] + 2] } }, { rest: { bed: [at[0] + 9, at[1], at[2] - 6] } }], at),
  dorf: (at, tick = tickAt(3, 11)) => [
    { id: 'a', slot: 1, pos: [at[0], at[1], at[2]], yaw: 0, pitch: 0, stone: 0.5 }, { id: 'b', slot: 2, pos: [at[0] + 1.4, at[1], at[2]], yaw: 0.4, pitch: 0, stone: 0.5, held: 'block.lantern' },
    ...w.village.peopleAt(tick).map((p) => ({ id: `npc.${p.id}`, pos: p.pos, yaw: p.yaw ?? 0, look: p.look })),
  ],
};
// ---------- Worker, der schweigt oder trödelt (D12) ----------
/**
 * Reicht n × n Teilstücke ein und zeichnet je Bild. kind 'stumm': antwortet dreimal, dann nie wieder. kind 'langsam': 1 s je Auftrag.
 * → { ms, modes: [Zustand je Wechsel], stats, all }   all: Jedes eingereichte Teilstück ist gezeichnet
 */
async function workerProbe(kind, { side = 5, limit = 20000 } = {}) {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 200;
  let answered = 0, chain = Promise.resolve();
  const make = () => {
    const real = new Worker(new URL('render/mesh-worker.js', APP), { type: 'module' });
    const fake = { onmessage: null, onerror: null, postMessage: (m) => real.postMessage(m), terminate: () => real.terminate() };
    real.onmessage = (e) => {
      if (e.data?.type !== 'mesh') return fake.onmessage?.(e);
      if (kind === 'stumm') { if (++answered <= 3) fake.onmessage?.(e); return; }
      chain = chain.then(() => new Promise((r) => setTimeout(r, 1000))).then(() => { answered += 1; fake.onmessage?.(e); });
    };
    return fake;
  };
  const r = createRenderer(c, { blocks, createWorker: make }), sent = [], t0 = performance.now(), modes = [];
  for (let x = 0; x < side; x++) for (let z = 0; z < side; z++) { const pos = [x - 2, 1, z - 2]; sent.push(pos); r.submitChunk(world.meshInput(pos, sent.length)); }
  await new Promise((done) => {
    const step = () => {
      r.draw({ camera: view([0, 40, 0], [10, 20, 10]), sky: skyAt(720), time: 0 });
      const mode = r.mode();
      if (modes.at(-1)?.mode !== mode) modes.push({ mode, ms: Math.round(performance.now() - t0), answered });
      if (!r.stats().pendingJobs || performance.now() - t0 > limit) return done();
      requestAnimationFrame(step);
    };
    step();
  });
  const out = { ms: Math.round(performance.now() - t0), modes, answered, why: r.stats().why, all: sent.every((p) => r.settled(p)) };
  r.dispose();
  return out;
}

// ---------- Becken mit Schachbrettboden (D4) ----------
/** Blick von knapp unter der Oberfläche senkrecht auf einen Boden in dieser Tiefe. → { contrast, mean: [r,g,b], underwater } im Bildausschnitt der Mitte */
function pool(depth, minute = 720, above = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 300;
  const r = createRenderer(c, { blocks, createWorker: () => { throw new Error('Hauptfaden'); }, mainBudgetMs: 1000 });
  const floor = 32 - depth, cells = new Map(), stone = blocks.index['block.stone'], plank = blocks.index['block.plank'];
  for (const cx of [-1, 0]) for (const cz of [-1, 0]) for (const cy of [0, 1]) {
    const field = new Uint16Array(18 ** 3), wet = [];
    for (let y = -1; y < 17; y++) for (let z = -1; z < 17; z++) for (let x = -1; x < 17; x++) {
      const wx = cx * 16 + x, wy = cy * 16 + y, wz = cz * 16 + z;
      if (wy === floor - 1) field[padIndex(x, y, z)] = (Math.floor(wx / 2) + Math.floor(wz / 2)) & 1 ? stone : plank;
      else if (wy >= floor && wy < 32 && x >= 0 && y >= 0 && z >= 0 && x < 16 && y < 16 && z < 16) wet.push({ pos: [wx, wy, wz], level: 8 });
    }
    r.submitChunk({ chunkPos: [cx, cy, cz], jobId: 1, blocks: field, light: new Uint8Array(18 ** 3).fill(0xf0) });
    cells.set([cx, cy, cz], wet);
  }
  for (const [pos, wet] of cells) r.setWater(pos, wet);
  return new Promise((done) => setTimeout(() => {
    r.draw({ camera: { eye: [0, 31.9 + (above ? 0.3 : -0.3), 0], yaw: 0, pitch: -Math.PI / 2 + 1e-4, fovY: Math.max(0.35, 2 * Math.atan(4 / depth)) }, sky: skyAt(minute), time: 0 });
    flat.width = flat.height = 300;
    const g = flat.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const d = g.getImageData(0, 0, 300, 300).data, lum = [], mean = [0, 0, 0];
    for (let i = 0; i < d.length; i += 4) { lum.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]); for (let k = 0; k < 3; k++) mean[k] += d[i + k] / (d.length / 4); }
    lum.sort((a, b) => a - b);
    const out = { contrast: +(lum[Math.floor(lum.length * 0.95)] - lum[Math.floor(lum.length * 0.05)]).toFixed(1), mean: mean.map((v) => Math.round(v)), underwater: r.stats().underwater, chunks: r.stats().chunks };
    r.dispose();
    done(out);
  }, 200));
}

// ---------- Neuer Weg gegen alten Weg ----------
/**
 * Zeichnet eine Figurenliste zweimal auf eine eigene Fläche: mit drawActors und Quader für Quader mit drawBoxes (der Weg vor D10, Umgebungslicht
 * je Figur). → { draws, parts, worst, differing } worst = größter Unterschied eines Farbkanals, differing = Bildpunkte über 2
 */
function compare(actors, { eye, at, minute = 720, dim = 1, lights = [] }) {
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 750;
  const gl = c.getContext('webgl2', { antialias: true, alpha: false, depth: true, preserveDrawingBuffer: true });
  const layer = createBoxLayer(gl), cam = view(eye, at), sky = skyAt(minute), WARM = [1, 0.84, 0.6], minLight = 0.16;
  const skyC = sky.tint.map((v) => v * sky.light);
  // Licht je Zelle verschieden, wie unter Bäumen und an Laternen
  const rawAt = (x, y, z) => (Math.round((8 + ((x * 7 + y * 3 + z * 5) & 7)) * dim) << 4) | ((x * 3 + y + z * 11) & 7);
  const ambAt = (p) => {
    const x = Math.floor(p[0]), z = Math.floor(p[2]), a = rawAt(x, Math.floor(p[1] + 0.5), z), b = rawAt(x, Math.floor(p[1] + 1.5), z);
    const s = Math.max(a >> 4, b >> 4) / 15, l = Math.max(a & 15, b & 15) / 15;
    return [0, 1, 2].map((i) => Math.max(skyC[i] * s, WARM[i] * l * (2 - l), minLight));
  };
  const L = new Float32Array(16), S = new Float32Array(4);
  lights.forEach((l, i) => { L.set([...l.pos, l.radius], i * 4); S[i] = l.strength; });
  const frame = { viewProj: mul(perspective(cam.fovY, c.width / c.height, 0.05, 168), viewMatrix(eye, cam.yaw, cam.pitch)), eye, fog: sky.color, fogNear: 6, fogFar: 40, fogMax: 0.92,
    amb: skyC, ambAt, rawAt, skyC, minLight, lights: L, strengths: S, lightCount: lights.length, blocks, later: [], view: null };
  const read = (run) => {
    gl.viewport(0, 0, c.width, c.height); gl.clearColor(...sky.color, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.depthFunc(gl.LEQUAL);
    count.draws = 0;
    run();
    const out = new Uint8Array(c.width * c.height * 4), draws = count.draws;
    gl.readPixels(0, 0, c.width, c.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return { out, draws, url: c.toDataURL('image/png') };
  };
  let parts = 0, soft = 0;
  const one = read(() => layer.drawActors(actors, frame, 7.3));
  soft = frame.later.length;
  const old = read(() => {
    for (const a of actors) {
      const partner = a.gesture?.with ? actors.find((b) => b.id === a.gesture.with)?.pos ?? null : null;
      const solid = actorParts(a, { swing: 0, time: 7.3, partner, blocks, eye }).filter((p) => !((p.alpha ?? 1) < 1 || p.xray || p.add));
      parts += solid.length;
      layer.drawBoxes(solid, { ...frame, amb: ambAt(a.rest?.bed ? [a.rest.bed[0] + 0.5, a.rest.bed[1] + 0.6, a.rest.bed[2] + 0.5] : a.pos) });
    }
  });
  const empty = read(() => {});
  let worst = 0, differing = 0, seen = 0;
  for (let i = 0; i < one.out.length; i += 4) {
    const d = Math.max(Math.abs(one.out[i] - old.out[i]), Math.abs(one.out[i + 1] - old.out[i + 1]), Math.abs(one.out[i + 2] - old.out[i + 2]));
    worst = Math.max(worst, d); if (d > 2) differing += 1;
    if (old.out[i] !== empty.out[i] || old.out[i + 1] !== empty.out[i + 1]) seen += 1;
  }
  layer.dispose();
  return { draws: one.draws, before: old.draws, parts, soft, worst, differing, seen, url: one.url, old: old.url };
}
window.T = {
  get stage() { return stage; }, world, blocks, water, w, checkpoint, create, view, draw, fill, pixels, png, shot, calls, lists, count, tickAt, skyAt,
  createRenderer, createBoxLayer, actorParts, compare, workerProbe, pool, app: APP,
};
window.ready = true;
