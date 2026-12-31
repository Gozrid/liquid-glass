// stage.js — Glimmertal: Spielfläche mit Zeichenfläche, Renderer, Kamera und Nachladen der Teilstücke. Eigentümer: Integration (I).
// Partie (play.js) und Baumeister (builder/editor.js) zeichnen damit dieselbe Welt auf dieselbe Weise.
//
// createStage({ root, blocks, world, view = 6, perFrame = 3, mode = 'shoulder', converge = false, stillWater = false, label, dataset, onContext }) → stage
//   converge: true lässt die Schulterkamera auf den Punkt blicken, den der Blickstrahl der Figur trifft (render/camera.js).
//   Wer so zeichnet, zielt mit aimFrom aus camera.js.
//   stillWater: true zeigt jede Zelle block.water der Welt als volles, stehendes Wasser (Baumeister: dort rechnet keine
//   Simulation). Die Fläche liest die Zellen selbst, sobald sie ein Teilstück einreicht; setWater entfällt dann.
//   onContext(zustand)      'lost' | 'restored' | 'failed', wenn der Browser die Grafik wegnimmt oder zurückgibt (render/renderer.js)
//   stage.el                Fläche `.glim-play`: hier hängen Eingabe (attachInput) und HUD (mountHud)
//   stage.canvas, stage.renderer, stage.camera
//   stage.look(pose, dt?) → camera   Kamera aus der Haltung der eigenen Figur (pose = { pos, yaw, pitch }; mit dt in Sekunden
//                           gleitet der Wechsel der Kameraart), Teilstücke um die
//                           Kamera nachladen und außerhalb der Sichtweite freigeben. Einmal je Bild, vor draw.
//   stage.look(pose, dt, (spielkamera) → camera)   Szene (technik.md 17.4): Die Funktion erhält die Kamera des Spiels und liefert
//                           die fertige { eye, yaw, pitch, fovY }. Die Spielkamera rechnet weiter, damit die Übergabe ruckfrei bleibt.
//   stage.own() → Spielkamera des letzten Bilds, auch während einer Szene
//   stage.setView(n, haze = n)   andere Sichtweite ab dem nächsten Bild: Teilstücke fallen weg oder kommen dazu, der Dunst rückt mit.
//                           haze stellt den Dunst für sich, auch mit Kommazahl (gleitender Wechsel am Rand einer Szene)
//   stage.preload([[x,y,z]…] oder null)   Umgebung dieser Punkte zusätzlich laden und behalten (Schnitt an einen anderen Ort)
//   stage.ready([x,y,z], radius = 3) → boolean   sind alle Teilstücke im Umkreis (waagerecht, in Teilstücken) gezeichnet?
//   stage.overlay([[pos, blockId oder null]…] oder null)   Zellen nur im Bild anders zeigen, null am Eintrag: der echte Block.
//                           Welt, Kollision und Spielstand bleiben unberührt. Nur geänderte Teilstücke werden neu eingereicht.
//                           Zweites Argument: die Ebene, Vorgabe 'szene'. Jede Ebene ersetzt nur sich selbst (Festschmuck: 'fest'), an
//                           derselben Zelle gilt die Szene.
//   stage.boost(n)          Teilstücke je Bild, solange die Blende zu ist (0: Vorgabe)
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
//   stage.stats()           renderer.stats() und { shown, queued, view, haze }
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

export function createStage({ root, blocks, world, view = 6, perFrame = 3, mode = 'shoulder', converge = false, stillWater = false, label = 'Spielwelt', dataset = {}, onContext }) {
  const { index: blockIndex } = blocks;
  const canvas = h('canvas', { tabIndex: 0, 'aria-label': label });
  const el = h('div.glim-play', { dataset }, canvas);
  root.append(el);
  const renderer = createRenderer(canvas, { blocks, fogFar: (view + 1) * CHUNK, onContext });
  const camera = createCamera({ mode, converge });
  const ray = (o, d, max) => raycast(world, o, d, max);
  let disposed = false;
  let haze = view;                // Dunst in Teilstücken

  // Eine neue Größe leert die Zeichenfläche. Der Beobachter merkt sie deshalb nur, gesetzt wird sie unmittelbar vor dem nächsten Zeichnen.
  let room = [1, 1];
  let fitted = [0, 0, 0];
  const size = () => {
    // clientWidth statt getBoundingClientRect: Eine laufende Verkleinerung (Fensteranimation, Vorschau der Werkstatt) meldet sich hinterher nicht
    if (!disposed) room = [Math.max(1, el.clientWidth), Math.max(1, el.clientHeight)];
  };
  /** Zeichenfläche an Größe und Pixeldichte anpassen. Die Dichte wird je Bild gelesen: Ein Bildschirmwechsel meldet sich nicht. */
  const fit = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (room[0] === fitted[0] && room[1] === fitted[1] && dpr === fitted[2]) return;
    fitted = [room[0], room[1], dpr];
    renderer.resize(room[0], room[1], dpr);
  };
  const ro = new ResizeObserver(size);
  ro.observe(el);
  size();
  fit();

  // ---------- Teilstücke um die Kamera ----------
  const shown = new Map();        // Schlüssel → Teilstück, eingereicht
  let queue = [];
  let centre = null;
  let job = 0;
  const { min, max } = world.bounds;
  const cmin = chunkOf(min[0], min[1], min[2]);
  const cmax = chunkOf(max[0] - 1, max[1] - 1, max[2] - 1);
  let extra = [];                 // vorab geladene Mitten (Teilstücke)
  let extraKey = '';
  let more = 0;                   // Teilstücke je Bild hinter der Blende
  function retarget(c) {
    centre = c;
    const want = new Map();
    // Vorab geladene Orte zuerst einreihen, wenn die Blende zu ist, sonst nach der Umgebung der Kamera
    const near = (m) => (p) => (p[0] - m[0]) ** 2 + (p[2] - m[2]) ** 2 + ((p[1] - m[1]) ** 2) * 0.25;
    for (const [i, m] of [c, ...extra].entries()) {
      const d2 = near(m);
      for (let x = Math.max(cmin[0], m[0] - view); x <= Math.min(cmax[0], m[0] + view); x++) {
        for (let z = Math.max(cmin[2], m[2] - view); z <= Math.min(cmax[2], m[2] + view); z++) {
          for (let y = cmin[1]; y <= cmax[1]; y++) {
            const k = `${x},${y},${z}`, d = d2([x, y, z]) + (i ? 12 : 0), old = want.get(k);
            if (!old || d < old.d) want.set(k, { pos: [x, y, z], d });
          }
        }
      }
    }
    for (const [k, pos] of shown) if (!want.has(k)) { shown.delete(k); renderer.dropChunk(pos); if (wet.has(k)) renderer.setWater(pos, null); }
    queue = [...want.values()].filter((w) => !shown.has(key(w.pos))).sort((p, q) => p.d - q.d).map((w) => w.pos);
  }

  // ---------- Zellen nur im Bild (Szenen) ----------
  let over = new Map();           // 'x,y,z' → { pos, id }
  const inChunk = new Map();      // Teilstück → [{ pos, id }…], Zellen samt Rand
  const layers = { fest: [], szene: [] };
  function overlay(list, layer = 'szene') {
    layers[layer] = list || [];
    const next = new Map();
    for (const [pos, id] of [...layers.fest, ...layers.szene]) if (id !== null && blockIndex[id] !== undefined && world.inBounds(...pos)) next.set(key(pos), { pos, id });
    const touched = new Set(), touch = (pos) => {
      // jedes Teilstück, dessen Feld mit Rand die Zelle enthält
      for (const x of new Set([(pos[0] - 1) >> 4, (pos[0] + 1) >> 4])) for (const y of new Set([(pos[1] - 1) >> 4, (pos[1] + 1) >> 4])) for (const z of new Set([(pos[2] - 1) >> 4, (pos[2] + 1) >> 4])) touched.add(`${x},${y},${z}`);
    };
    for (const [k, o] of next) if (over.get(k)?.id !== o.id) touch(o.pos);
    for (const [k, o] of over) if (!next.has(k)) touch(o.pos);
    if (!touched.size) return 0;
    over = next;
    inChunk.clear();
    for (const o of over.values()) {
      for (const x of new Set([(o.pos[0] - 1) >> 4, (o.pos[0] + 1) >> 4])) for (const y of new Set([(o.pos[1] - 1) >> 4, (o.pos[1] + 1) >> 4])) for (const z of new Set([(o.pos[2] - 1) >> 4, (o.pos[2] + 1) >> 4])) {
        const k = `${x},${y},${z}`;
        if (!inChunk.has(k)) inChunk.set(k, []);
        inChunk.get(k).push(o);
      }
    }
    let n = 0;
    for (const k of touched) if (shown.has(k)) { submit(shown.get(k)); n += 1; }
    return n;
  }
  /** Feld eines Teilstücks mit den Zellen des Bilds. Geöffnete Zellen übernehmen das Licht ihrer Nachbarn. */
  function input(pos) {
    const field = world.meshInput(pos, ++job), list = inChunk.get(key(pos));
    if (!list) return field;
    const x0 = pos[0] * CHUNK - 1, y0 = pos[1] * CHUNK - 1, z0 = pos[2] * CHUNK - 1, M = CHUNK + 2;
    const at = (x, y, z) => x + M * (z + M * y), open = [];
    for (const { pos: c, id } of list) {
      const x = c[0] - x0, y = c[1] - y0, z = c[2] - z0, i = at(x, y, z), was = field.blocks[i], now = blockIndex[id];
      field.blocks[i] = now;
      if (blocks.list[now].solid === false || blocks.list[now].lightThrough) { if (blocks.list[was].solid && !blocks.list[was].lightThrough) open.push([x, y, z, i]); }
    }
    for (let round = 0; round < 6 && open.length; round++) {
      let grew = false;
      for (const [x, y, z, i] of open) {
        let sky = field.light[i] >> 4, loc = field.light[i] & 15;
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const a = x + dx, b = y + dy, c = z + dz;
          if (a < 0 || b < 0 || c < 0 || a >= M || b >= M || c >= M) continue;
          const v = field.light[at(a, b, c)], down = dy === 1 && (v >> 4) === 15 ? 0 : 1;
          sky = Math.max(sky, (v >> 4) - down); loc = Math.max(loc, (v & 15) - 1);
        }
        const v = (sky << 4) | loc;
        if (v !== field.light[i]) { field.light[i] = v; grew = true; }
      }
      if (!grew) break;
    }
    return field;
  }
  /** Wasser eines Teilstücks: gerechnete Zellen, dazu und davon weg, was das Bild anders zeigt. */
  function wetCells(pos) {
    const k = key(pos), own = wet.get(k) || null, list = inChunk.get(k);
    if (!list) return own;
    const hidden = new Set(), added = [];
    for (const { pos: c, id } of list) {
      if (c[0] >> 4 !== pos[0] || c[1] >> 4 !== pos[1] || c[2] >> 4 !== pos[2]) continue;
      hidden.add(key(c));
      if (id === WATER) added.push({ pos: c, level: 8 });
    }
    const cells = [...(own || []).filter((w) => !hidden.has(key(w.pos))), ...added];
    return cells.length ? cells : null;
  }
  const patched = new Set();      // Teilstücke, deren Wasser zuletzt aus dem Bild einer Szene kam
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
    renderer.submitChunk(input(pos));
    if (stillWater) {
      const cells = still(pos);
      const had = wet.has(k);
      if (cells.length) wet.set(k, cells); else wet.delete(k);
      if (had && !cells.length) renderer.setWater(pos, null);
    }
    if (wet.has(k) || inChunk.has(k) || patched.has(k)) {
      renderer.setWater(pos, wetCells(pos));
      if (inChunk.has(k)) patched.add(k); else patched.delete(k);
    }
  }

  /** Freier Himmel über der Zelle: Dort fallen Regen und Schnee. */
  const skyOpen = (x, y, z) => { const top = world.skyTop(x, z); return top === null || y > top; };
  let cam = null, mine = null;
  function look(pose, dt, direct = null) {
    if (disposed) return null;
    const own = camera.update(pose, ray, dt);
    mine = own;
    cam = direct?.(own) ?? own;
    const c = chunkOf(Math.floor(cam.eye[0]), Math.floor(cam.eye[1]), Math.floor(cam.eye[2]));
    if (!centre || c[0] !== centre[0] || c[1] !== centre[1] || c[2] !== centre[2]) retarget(c);
    if (more) {                    // hinter der Blende: so viel, wie in ein Bild passt
      const t0 = performance.now();
      for (let i = 0; i < more && queue.length && performance.now() - t0 < 14; i++) submit(queue.shift());
    } else for (let i = 0; i < perFrame && queue.length; i++) submit(queue.shift());
    return cam;
  }
  function draw({ actors = [], marks = [], sky = SKY, time = 0, lights = [], props = [], weather = null, season = null } = {}) {
    if (disposed || !cam) return;
    fit();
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
    own: () => mine,
    setView(n, far = n) {
      if (disposed || !(n >= 1) || !(far >= 1)) return;
      if (far !== haze) { haze = far; renderer.setFog((haze + 1) * CHUNK); }
      if (n === view) return;
      view = Math.floor(n);
      if (centre) retarget(centre);
    },
    preload(points) {
      if (disposed) return;
      const next = new Map();
      for (const p of points || []) { const c = chunkOf(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])); next.set(key(c), c); }
      const k = [...next.keys()].sort().join('|');
      if (k === extraKey) return;
      extraKey = k;
      extra = [...next.values()];
      if (centre) retarget(centre);
    },
    ready(point, radius = 3) {
      const c = chunkOf(Math.floor(point[0]), Math.floor(point[1]), Math.floor(point[2]));
      for (let x = Math.max(cmin[0], c[0] - radius); x <= Math.min(cmax[0], c[0] + radius); x++) {
        for (let z = Math.max(cmin[2], c[2] - radius); z <= Math.min(cmax[2], c[2] + radius); z++) {
          for (let y = cmin[1]; y <= cmax[1]; y++) if (!renderer.settled([x, y, z])) return false;
        }
      }
      return true;
    },
    overlay,
    boost(n) { more = n; },
    capture: (options) => renderer.capture(options),
    setWater(pos, cells) {
      if (disposed || stillWater) return;
      const k = key(pos);
      const had = wet.has(k);
      if (cells && cells.length) wet.set(k, cells); else wet.delete(k);
      if (shown.has(k) && (had || wet.has(k))) renderer.setWater(pos, wetCells(pos));
    },
    dirty(chunks) {
      if (disposed) return;
      for (const pos of chunks || []) if (shown.has(key(pos))) submit(pos);
    },
    stats: () => ({ ...renderer.stats(), mode: renderer.mode(), shown: shown.size, queued: queue.length, view, haze }),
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
