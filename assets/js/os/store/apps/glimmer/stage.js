// stage.js — Glimmertal: Spielfläche mit Zeichenfläche, Renderer, Kamera und Nachladen der Teilstücke. Eigentümer: Integration (I).
// Partie (play.js) und Baumeister (builder/editor.js) zeichnen damit dieselbe Welt auf dieselbe Weise.
//
// createStage({ root, blocks, world, view = 6, perFrame = 3, mode = 'shoulder', converge = false, stillWater = false, label, dataset }) → stage
//   converge: true lässt die Schulterkamera auf den Punkt blicken, den der Blickstrahl der Figur trifft (render/camera.js).
//   Wer so zeichnet, zielt mit aimFrom aus camera.js.
//   stillWater: true zeigt jede Zelle block.water der Welt als volles, stehendes Wasser (Baumeister: dort rechnet keine
//   Simulation). Die Fläche liest die Zellen selbst, sobald sie ein Teilstück einreicht; setWater entfällt dann.
//   stage.el                Fläche `.glim-play`: hier hängen Eingabe (attachInput) und HUD (mountHud)
//   stage.canvas, stage.renderer, stage.camera
//   stage.look(pose, dt?) → camera   Kamera aus der Haltung der eigenen Figur (pose = { pos, yaw, pitch }; mit dt in Sekunden
//                           gleitet der Wechsel der Kameraart), Teilstücke um die
//                           Kamera nachladen und außerhalb der Sichtweite freigeben. Einmal je Bild, vor draw.
//   stage.draw({ actors, marks, sky, time, lights, props, weather, season })   zeichnet mit der Kamera aus look (sky wie
//                           render/sky.js, lights wie technik.md 9.4, props, weather und season wie 11.9). Regen und Schnee
//                           fallen nur unter freiem Himmel (world.skyTop).
//   stage.frame({ pose, actors, marks, sky, time, lights }) → camera     look und draw in einem Aufruf
//   stage.setWater([cx,cy,cz], cells oder null)   Wasserflächen eines Teilstücks (sim/water.js cells, technik.md 11.9). Die
//                           Fläche merkt sie sich, zeigt sie nur an Teilstücken in Sicht und reicht sie erneut ein, wenn das
//                           Teilstück wieder in Sicht kommt oder sich seine Blöcke ändern (das Wasser nimmt das neue Licht).
//   stage.capture({ maxWidth }) → Promise<Blob>     PNG des nächsten Bilds ohne HUD
//   stage.dirty(chunks)     geänderte Teilstücke neu einreichen (Rückgabe von world.applyChanges oder world.setPlaces)
//   stage.raycast(origin, direction, max)   Blickstrahl gegen diese Welt
//   stage.stats()           renderer.stats() und { shown, queued }
//   stage.dispose()         gibt Renderer, Beobachter und Elemente frei, mehrfach aufrufbar
//
// view = Sichtweite in Teilstücken (waagerecht), perFrame = neue Teilstücke je Bild.

import { h } from '../../../../core/util.js';
import { style } from '../../../kit.js';
import { CHUNK, chunkOf } from './world/coords.js';
import { raycast } from './world/collision.js';
import { createRenderer } from './render/renderer.js';
import { createCamera } from './render/camera.js';

style('glimmer-stage', `
.glim-play { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; background: #9fc8e8; touch-action: none; user-select: none; -webkit-user-select: none; }
.glim-play canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; outline: none; }
`);

/** Heller Tag ohne Gestirne: Vorgabe für den Baumeister und für Bilder ohne Uhr. */
export const SKY = Object.freeze({ color: Object.freeze([0.62, 0.78, 0.91]), light: 1, sun: null, moon: null, stars: 0 });
const key = (c) => `${c[0]},${c[1]},${c[2]}`;
const WATER = 'block.water';

export function createStage({ root, blocks, world, view = 6, perFrame = 3, mode = 'shoulder', converge = false, stillWater = false, label = 'Spielwelt', dataset = {} }) {
  const canvas = h('canvas', { tabIndex: 0, 'aria-label': label });
  const el = h('div.glim-play', { dataset }, canvas);
  root.append(el);
  const renderer = createRenderer(canvas, { blocks, fogFar: (view + 1) * CHUNK });
  const camera = createCamera({ mode, converge });
  const ray = (o, d, max) => raycast(world, o, d, max);
  let disposed = false;

  const size = () => {
    if (disposed) return;
    const r = el.getBoundingClientRect();
    renderer.resize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), Math.min(2, window.devicePixelRatio || 1));
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();

  // ---------- Teilstücke um die Kamera ----------
  const shown = new Map();        // Schlüssel → Teilstück, eingereicht
  let queue = [];
  let centre = null;
  let job = 0;
  const { min, max } = world.bounds;
  const cmin = chunkOf(min[0], min[1], min[2]);
  const cmax = chunkOf(max[0] - 1, max[1] - 1, max[2] - 1);
  function retarget(c) {
    centre = c;
    const want = new Map();
    for (let x = Math.max(cmin[0], c[0] - view); x <= Math.min(cmax[0], c[0] + view); x++) {
      for (let z = Math.max(cmin[2], c[2] - view); z <= Math.min(cmax[2], c[2] + view); z++) {
        for (let y = cmin[1]; y <= cmax[1]; y++) want.set(`${x},${y},${z}`, [x, y, z]);
      }
    }
    for (const [k, pos] of shown) if (!want.has(k)) { shown.delete(k); renderer.dropChunk(pos); if (wet.has(k)) renderer.setWater(pos, null); }
    const d2 = (p) => (p[0] - c[0]) ** 2 + (p[2] - c[2]) ** 2 + ((p[1] - c[1]) ** 2) * 0.25;
    queue = [...want.values()].filter((p) => !shown.has(key(p))).sort((a, b) => d2(a) - d2(b));
  }
  const wet = new Map();          // Schlüssel → Wasserzellen des Teilstücks (nur Teilstücke mit Wasser)
  /** Wasserzellen eines Teilstücks aus den Blöcken selbst, jede voll (für stillWater). */
  function still(pos) {
    const cells = [];
    const x0 = pos[0] * CHUNK, y0 = pos[1] * CHUNK, z0 = pos[2] * CHUNK;
    for (let y = y0; y < y0 + CHUNK; y++) for (let z = z0; z < z0 + CHUNK; z++) for (let x = x0; x < x0 + CHUNK; x++) {
      if (world.getBlock(x, y, z) === WATER) cells.push({ pos: [x, y, z], level: 8 });
    }
    return cells;
  }
  function submit(pos) {
    const k = key(pos);
    shown.set(k, pos);
    renderer.submitChunk(world.meshInput(pos, ++job));
    if (stillWater) {
      const cells = still(pos);
      const had = wet.has(k);
      if (cells.length) wet.set(k, cells); else wet.delete(k);
      if (had && !cells.length) renderer.setWater(pos, null);
    }
    if (wet.has(k)) renderer.setWater(pos, wet.get(k));
  }

  /** Freier Himmel über der Zelle: Dort fallen Regen und Schnee. */
  const skyOpen = (x, y, z) => { const top = world.skyTop(x, z); return top === null || y > top; };
  let cam = null;
  function look(pose, dt) {
    if (disposed) return null;
    cam = camera.update(pose, ray, dt);
    const c = chunkOf(Math.floor(cam.eye[0]), Math.floor(cam.eye[1]), Math.floor(cam.eye[2]));
    if (!centre || c[0] !== centre[0] || c[1] !== centre[1] || c[2] !== centre[2]) retarget(c);
    for (let i = 0; i < perFrame && queue.length; i++) submit(queue.shift());
    return cam;
  }
  function draw({ actors = [], marks = [], sky = SKY, time = 0, lights = [], props = [], weather = null, season = null } = {}) {
    if (disposed || !cam) return;
    renderer.draw({ camera: cam, actors, sky, time, marks, lights, props, weather, season, skyOpen });
  }

  return {
    el, canvas, renderer, camera,
    raycast: ray,
    look,
    draw,
    frame({ pose, actors, marks, sky, time, lights }) {
      const c = look(pose);
      draw({ actors, marks, sky, time, lights });
      return c;
    },
    capture: (options) => renderer.capture(options),
    setWater(pos, cells) {
      if (disposed || stillWater) return;
      const k = key(pos);
      const had = wet.has(k);
      if (cells && cells.length) wet.set(k, cells); else wet.delete(k);
      if (shown.has(k) && (had || wet.has(k))) renderer.setWater(pos, wet.get(k) || null);
    },
    dirty(chunks) {
      if (disposed) return;
      for (const pos of chunks || []) if (shown.has(key(pos))) submit(pos);
    },
    stats: () => ({ ...renderer.stats(), mode: renderer.mode(), shown: shown.size, queued: queue.length }),
    dispose() {
      if (disposed) return;
      disposed = true;
      ro.disconnect();
      try { renderer.dispose(); } catch (err) { console.error('[glimmer] Renderer', err); }
      shown.clear();
      queue = [];
      el.remove();
    },
  };
}
