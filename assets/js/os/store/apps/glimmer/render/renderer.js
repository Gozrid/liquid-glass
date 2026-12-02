// renderer.js — Glimmertal: WebGL-2-Kontext, Puffer, Zeichenfolge, Aufräumen. Eigentümer: Darstellung (R).
//
// createRenderer(canvas, { blocks, … }) → { submitChunk, dropChunk, draw, resize, stats, dispose, mode, meshOf }   (technik.md 8.5)
//   submitChunk(input)    input = world.meshInput(chunkPos, jobId). Der Renderer kopiert die Felder; die Welt behält ihre Daten.
//                         Je Teilstück gilt nur die zuletzt eingereichte Auftragsnummer: ein wartender Auftrag wird ersetzt,
//                         eine verspätete ältere Antwort verworfen. Je Teilstück liegen höchstens zwei Aufträge beim Worker
//                         (der laufende und der neueste), weitere Änderungen fassen sich im wartenden Auftrag zusammen.
//   dropChunk([cx,cy,cz]) gibt die GPU-Puffer frei und verwirft wartende Aufträge des Teilstücks.
//   draw({ camera, actors, sky, time, marks })   camera aus camera.js, sky = { color: [r,g,b] 0–1, light: 0–1 }, time in Sekunden
//                         (nur für Bewegungen der Figuren), marks = [{ pos, kind: 'hit' | 'adjacent' }] und für den Baumeister
//                         [{ pos, kind: 'anchor', anchorKind: 'spawn' | 'door' | 'path', active? }] (Fähnchen, actors.js). Zeichenfolge: Himmel als
//                         Hintergrund, undurchsichtige Teilstücke von nah nach fern, Figuren, Zielrahmen, durchsichtige Flächen von
//                         fern nach nah. Teilstücke außerhalb des Sichtkegels entfallen. Arbeit pro Bild wächst nur mit der Zahl
//                         der Teilstücke und Figuren, nie mit der Zahl der Blöcke.
//   resize(width, height, dpr = 1)   CSS-Größe und Pixeldichte → Größe der Zeichenfläche
//   stats() → { chunks, pendingJobs, triangles, frameMs, mode, queued, inFlight, discarded, meshed, gpu: { buffers, vaos,
//               textures, programs }, gpuBytes, cpuBytes, contextLosses, disposed }
//   dispose()             beendet Worker und offene Aufträge, gibt alle GPU-Ressourcen frei; wiederholter Aufruf ist harmlos.
//   mode() → 'worker' | 'main' | 'off'   ·   meshOf([cx,cy,cz]) → { jobId, faces, quads: { opaque, transparent } } oder null
//
// Optionen: createWorker() → Worker-ähnliches Objekt (postMessage, terminate, onmessage, onerror) – Vorgabe ist der Modul-Worker
//   mesh-worker.js; wirft der Aufruf, rechnet der Hauptfaden. maxInFlight (4) Aufträge liegen gleichzeitig beim Worker.
//   workerTimeout (2000 ms) bis zur ersten Antwort, sonst Hauptfaden. fogFar (112) Sichtweite in Blöcken, minLight (0,16),
//   mainBudgetMs (6) Rechenzeit je Takt im Hauptfaden.
// Kontextverlust: die gepackten Netze bleiben im Hauptspeicher und werden nach der Wiederherstellung neu hochgeladen.
//
// GPU-Format je Ecke 8 Bytes: x, y, z (0…16), Normale (0…5), Licht (Himmel·16 + lokal), frei, Texturebene (u16). Ein gemeinsamer
// Indexpuffer beschreibt alle Vierecke (0,1,2, 0,2,3). packMesh(teilnetz, layerOf, count) ist für Prüfungen exportiert.

import { buildMesh, materialsFrom, SIZE } from './mesh.js';
import { buildAtlas, kindOf } from './atlas.js';
import { perspective, viewMatrix, mul } from './camera.js';
import { createBoxLayer, markParts } from './actors.js';

const WORKER_URL = new URL('./mesh-worker.js', import.meta.url);
const defaultWorker = () => new Worker(WORKER_URL, { type: 'module' });
const MAX_QUADS = SIZE * SIZE * SIZE * 6;               // mehr Flächen kann ein Teilstück nicht haben
const STRIDE = 8;
const PER_CHUNK = 2;                                    // gleichzeitige Aufträge je Teilstück beim Worker
const keyOf = (p) => `${p[0] | 0},${p[1] | 0},${p[2] | 0}`;

/** Teilnetz aus buildMesh → 8 Bytes je Ecke für die GPU. */
export function packMesh(sub, layerOf, count) {
  const verts = sub.quads * 4;
  const out = new Uint8Array(verts * STRIDE);
  const { positions: p, normals: n, material: m, light: l } = sub;
  for (let v = 0; v < verts; v += 1) {
    const o = v * STRIDE, i = v * 3;
    const nx = n[i], ny = n[i + 1], nz = n[i + 2];
    const mat = m[v];
    const layer = mat < count ? layerOf[mat * 3 + kindOf(ny)] : 0;
    out[o] = p[i]; out[o + 1] = p[i + 1]; out[o + 2] = p[i + 2];
    out[o + 3] = nx > 0 ? 0 : nx < 0 ? 1 : ny > 0 ? 2 : ny < 0 ? 3 : nz > 0 ? 4 : 5;
    out[o + 4] = l[v];
    out[o + 6] = layer & 255; out[o + 7] = layer >> 8;
  }
  return out;
}

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in uint aNor;
layout(location=2) in uint aLight;
layout(location=3) in uint aLayer;
uniform mat4 uViewProj;
uniform vec3 uOrigin;
uniform float uSky, uMin;
out vec2 vUV; flat out float vLayer; out float vLight; out vec3 vWorld;
const vec3 N[6] = vec3[6](vec3(1.0, 0.0, 0.0), vec3(-1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), vec3(0.0, -1.0, 0.0), vec3(0.0, 0.0, 1.0), vec3(0.0, 0.0, -1.0));
const float SHADE[6] = float[6](0.84, 0.84, 1.0, 0.58, 0.72, 0.72);
void main() {
  int k = int(aNor);
  vec3 n = N[k];
  vec3 w = uOrigin + aPos;
  // Texturkoordinaten aus Normale und Position: oben/unten (x, z), Seiten waagrecht entlang der Fläche, senkrecht −y
  vUV = n.y != 0.0 ? w.xz : vec2(n.x != 0.0 ? -w.z * n.x : w.x * n.z, -w.y);
  vLayer = float(aLayer);
  float sky = float(aLight >> 4u) / 15.0;
  float loc = float(aLight & 15u) / 15.0;
  vLight = max(max(sky * uSky, loc * 0.95), uMin) * SHADE[k];
  vWorld = w;
  gl_Position = uViewProj * vec4(w, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
precision mediump sampler2DArray;
in vec2 vUV; flat in float vLayer; in float vLight; in vec3 vWorld;
uniform sampler2DArray uTex;
uniform vec3 uFog, uEye;
uniform float uFogNear, uFogFar, uFogMax, uOpaque;
out vec4 o;
void main() {
  vec4 c = texture(uTex, vec3(vUV, vLayer));
  float a = mix(c.a, 1.0, uOpaque);
  if (a < 0.02) discard;
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uEye)) * uFogMax;
  o = vec4(mix(c.rgb * vLight, uFog, f), a);
}`;

export function createRenderer(canvas, {
  blocks, createWorker = defaultWorker, maxInFlight = 4, workerTimeout = 2000, fogFar = 112, minLight = 0.16, mainBudgetMs = 6,
} = {}) {
  if (!blocks?.list?.length) throw new Error('renderer: blocks fehlt');
  let gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error('renderer: WebGL 2 nicht verfügbar');

  const materials = materialsFrom(blocks);
  const atlas = buildAtlas(blocks);
  const count = blocks.list.length;

  // ---------- Zustand ----------
  const chunks = new Map();          // key → { pos, origin, ticket, jobId, shown, faces, cpu: { opaque, transparent }, gpu, quads }
  const queue = new Map();           // key → wartender Auftrag (höchstens einer je Teilstück, Reihenfolge der ersten Einreichung)
  const inFlight = new Map();        // ticket → Auftrag beim Worker
  let ticketSeq = 0;
  let disposed = false;
  let lost = false;
  let mode = 'main';
  let worker = null;
  let ready = false;
  let watchdog = 0;
  let mainTimer = 0;
  let why = '';
  const count$ = { discarded: 0, meshed: 0, errors: 0, contextLosses: 0, triangles: 0, frameMs: 0, lastMs: 0 };
  const gpu = { buffers: 0, vaos: 0, textures: 0, programs: 0 };
  let gpuBytes = 0;
  let cpuBytes = 0;

  // ---------- GPU-Grundausstattung ----------
  let g = null;                      // { prog, u, tex, ibo }
  let boxes = null;

  function initGL() {
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`renderer: Shader – ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`renderer: Programm – ${gl.getProgramInfoLog(prog)}`);
    gpu.programs += 1;
    const u = {};
    for (const name of ['uViewProj', 'uOrigin', 'uSky', 'uMin', 'uTex', 'uFog', 'uEye', 'uFogNear', 'uFogFar', 'uFogMax', 'uOpaque']) u[name] = gl.getUniformLocation(prog, name);

    const tex = gl.createTexture();
    gpu.textures += 1;
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, atlas.size, atlas.size, atlas.layers, 0, gl.RGBA, gl.UNSIGNED_BYTE, atlas.pixels);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.NEAREST_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);

    // ein Indexpuffer für alle Vierecke aller Teilstücke
    const idx = new Uint32Array(MAX_QUADS * 6);
    for (let q = 0, i = 0; q < MAX_QUADS; q += 1, i += 6) {
      const b = q * 4;
      idx[i] = b; idx[i + 1] = b + 1; idx[i + 2] = b + 2; idx[i + 3] = b; idx[i + 4] = b + 2; idx[i + 5] = b + 3;
    }
    const ibo = gl.createBuffer();
    gpu.buffers += 1;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gpuBytes += idx.byteLength + atlas.pixels.byteLength;
    g = { prog, u, tex, ibo };
    if (boxes) boxes.restore(gl); else boxes = createBoxLayer(gl);
  }
  initGL();

  function upload(data, quads) {
    if (!quads) return null;
    const vao = gl.createVertexArray();
    const vbo = gl.createBuffer();
    gpu.vaos += 1; gpu.buffers += 1;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.UNSIGNED_BYTE, false, STRIDE, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribIPointer(1, 1, gl.UNSIGNED_BYTE, STRIDE, 3);
    gl.enableVertexAttribArray(2); gl.vertexAttribIPointer(2, 1, gl.UNSIGNED_BYTE, STRIDE, 4);
    gl.enableVertexAttribArray(3); gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_SHORT, STRIDE, 6);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, g.ibo);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gpuBytes += data.byteLength;
    return { vao, vbo, quads, bytes: data.byteLength };
  }
  function freePart(part) {
    if (!part) return;
    if (!lost) { gl.deleteVertexArray(part.vao); gl.deleteBuffer(part.vbo); }
    gpu.vaos -= 1; gpu.buffers -= 1;
    gpuBytes -= part.bytes;
  }
  function freeChunkGpu(c) {
    if (!c.gpu) return;
    freePart(c.gpu.opaque);
    freePart(c.gpu.transparent);
    c.gpu = null;
  }
  function uploadChunk(c) {
    freeChunkGpu(c);
    if (!c.cpu || lost || disposed) return;
    c.gpu = { opaque: upload(c.cpu.opaque, c.quads.opaque), transparent: upload(c.cpu.transparent, c.quads.transparent) };
  }

  // ---------- Ergebnisse übernehmen ----------
  function deliver(job, r) {
    const c = chunks.get(job.key);
    if (disposed || !c || c.ticket !== job.ticket) { count$.discarded += 1; return; }
    const opaque = packMesh(r.opaque, atlas.layerOf, count);
    const transparent = packMesh(r.transparent, atlas.layerOf, count);
    if (c.cpu) cpuBytes -= c.cpu.opaque.byteLength + c.cpu.transparent.byteLength;
    c.cpu = { opaque, transparent };
    cpuBytes += opaque.byteLength + transparent.byteLength;
    c.quads = { opaque: r.opaque.quads, transparent: r.transparent.quads };
    c.faces = r.faces;
    c.shown = job.jobId;
    count$.meshed += 1;
    uploadChunk(c);
  }

  // ---------- Worker ----------
  function startWorker() {
    try {
      worker = createWorker();
      if (!worker || typeof worker.postMessage !== 'function') throw new Error('kein Worker');
      worker.onmessage = (e) => onAnswer(e.data);
      worker.onerror = (e) => { e?.preventDefault?.(); fallback('Worker lädt nicht'); };
      worker.onmessageerror = () => fallback('Worker-Nachricht unlesbar');
      worker.postMessage({ type: 'init', materials });
      mode = 'worker';
    } catch (err) {
      try { worker?.terminate?.(); } catch { /* egal */ }
      worker = null;
      mode = 'main';
      why = String(err?.message || err);
    }
  }
  function fallback(reason) {
    if (mode !== 'worker') return;
    clearTimeout(watchdog); watchdog = 0;
    try { worker.terminate(); } catch { /* egal */ }
    worker = null;
    mode = 'main';
    why = reason;
    // was beim Worker lag, rechnet jetzt der Hauptfaden – sofern es noch gilt und nicht schon ersetzt ist
    const again = [...inFlight.values()].sort((a, b) => a.ticket - b.ticket);
    inFlight.clear();
    for (const c of chunks.values()) c.flying = 0;
    const merged = new Map();
    for (const job of again) {
      const c = chunks.get(job.key);
      if (c && c.ticket === job.ticket && !queue.has(job.key)) merged.set(job.key, job);
    }
    for (const [k, job] of queue) merged.set(k, job);
    queue.clear();
    for (const [k, job] of merged) queue.set(k, job);
    pump();
  }
  function onAnswer(msg) {
    if (disposed || !msg) return;
    if (msg.type === 'ready') { ready = true; clearTimeout(watchdog); watchdog = 0; return; }
    const job = inFlight.get(msg.ticket);
    if (!job) return;
    inFlight.delete(msg.ticket);
    const c = chunks.get(job.key);
    if (c && c.flying > 0) c.flying -= 1;
    ready = true;
    clearTimeout(watchdog); watchdog = 0;
    if (msg.type === 'error') { count$.errors += 1; console.warn(`[glimmer] Mesh-Auftrag ${job.key} gescheitert: ${msg.error}`); }
    else deliver(job, msg);
    pump();
  }
  function shift() {
    const first = queue.entries().next().value;
    queue.delete(first[0]);
    return first[1];
  }
  /** Erster wartender Auftrag, dessen Teilstück noch Platz beim Worker hat (höchstens PER_CHUNK gleichzeitig). */
  function nextForWorker() {
    for (const [key, job] of queue) {
      const c = chunks.get(key);
      if (c && c.flying >= PER_CHUNK) continue;
      queue.delete(key);
      return job;
    }
    return null;
  }
  function pump() {
    if (disposed) return;
    if (mode === 'worker') {
      while (inFlight.size < maxInFlight && queue.size) {
        const job = nextForWorker();
        if (!job) break;
        inFlight.set(job.ticket, job);
        const c = chunks.get(job.key);
        if (c) c.flying += 1;
        worker.postMessage({ type: 'mesh', ticket: job.ticket, chunkPos: job.chunkPos, jobId: job.jobId, blocks: job.blocks, light: job.light });
        if (!ready && !watchdog) watchdog = setTimeout(() => { watchdog = 0; if (!ready) fallback('Worker antwortet nicht'); }, workerTimeout);
      }
      return;
    }
    if (mode === 'main' && !mainTimer && queue.size) mainTimer = setTimeout(runMain, 0);
  }
  function runMain() {
    mainTimer = 0;
    if (disposed || mode !== 'main') return;
    const t0 = performance.now();
    while (queue.size && performance.now() - t0 < mainBudgetMs) {
      const job = shift();
      try { deliver(job, buildMesh(job, materials)); } catch (err) { count$.errors += 1; console.warn(`[glimmer] Mesh-Auftrag ${job.key} gescheitert: ${err?.message || err}`); }
    }
    pump();
  }
  startWorker();

  // ---------- Kontextverlust ----------
  function onLost(e) {
    if (disposed) return;
    e.preventDefault();                     // nur dann gibt der Browser den Kontext zurück
    lost = true;
    count$.contextLosses += 1;
    for (const c of chunks.values()) freeChunkGpu(c);
    g = null;
    boxes?.lose();
    gpu.buffers = gpu.vaos = gpu.textures = gpu.programs = 0;
    gpuBytes = 0;
  }
  function onRestored() {
    if (disposed) return;
    lost = false;
    try {
      initGL();
      for (const c of chunks.values()) uploadChunk(c);
    } catch (err) {
      console.error('[glimmer] Grafik ließ sich nicht wiederherstellen', err);
    }
  }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ---------- Zeichnen ----------
  const planes = new Float32Array(24);
  const visible = [];
  const frame = { viewProj: null, eye: [0, 0, 0], fog: [0.6, 0.78, 0.95], fogNear: fogFar * 0.45, fogFar, fogMax: 0.92, skyLight: 1, minLight };

  function extractPlanes(m) {
    // Zeilen der Matrix (spaltenweise gespeichert): r_i = (m[i], m[4+i], m[8+i], m[12+i])
    const rows = [0, 1, 2].map((i) => [m[i], m[4 + i], m[8 + i], m[12 + i]]);
    const w = [m[3], m[7], m[11], m[15]];
    let k = 0;
    for (const r of rows) {
      for (const s of [1, -1]) {
        planes[k] = w[0] + s * r[0]; planes[k + 1] = w[1] + s * r[1]; planes[k + 2] = w[2] + s * r[2]; planes[k + 3] = w[3] + s * r[3];
        k += 4;
      }
    }
  }
  function inView(o) {
    for (let k = 0; k < 24; k += 4) {
      const a = planes[k], b = planes[k + 1], c = planes[k + 2], d = planes[k + 3];
      if (a * (a > 0 ? o[0] + SIZE : o[0]) + b * (b > 0 ? o[1] + SIZE : o[1]) + c * (c > 0 ? o[2] + SIZE : o[2]) + d < 0) return false;
    }
    return true;
  }

  function draw({ camera, actors = [], sky, time, marks = [] } = {}) {
    if (disposed || lost || !g) return;
    const t0 = performance.now();
    const cam = camera || { eye: [0, 2, 0], yaw: 0, pitch: 0, fovY: 1.2 };
    const color = sky?.color || [0.62, 0.8, 0.95];
    const skyLight = Number.isFinite(sky?.light) ? Math.max(0, Math.min(1, sky.light)) : 1;
    const w = canvas.width || 1, h = canvas.height || 1;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(color[0], color[1], color[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW);
    gl.disable(gl.BLEND);

    const proj = perspective(cam.fovY || 1.2, w / h, 0.05, fogFar * 1.5);
    const vp = mul(proj, viewMatrix(cam.eye, cam.yaw || 0, cam.pitch || 0));
    extractPlanes(vp);
    frame.viewProj = vp; frame.eye = cam.eye; frame.fog = color; frame.skyLight = skyLight;

    visible.length = 0;
    const e = cam.eye;
    for (const c of chunks.values()) {
      if (!c.gpu || !inView(c.origin)) continue;
      const dx = c.origin[0] + 8 - e[0], dy = c.origin[1] + 8 - e[1], dz = c.origin[2] + 8 - e[2];
      c.dist = dx * dx + dy * dy + dz * dz;
      visible.push(c);
    }
    visible.sort((a, b) => a.dist - b.dist);

    let tris = 0;
    const u = g.u;
    const begin = (opaque) => {
      gl.useProgram(g.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, g.tex);
      gl.uniform1i(u.uTex, 0);
      gl.uniformMatrix4fv(u.uViewProj, false, vp);
      gl.uniform1f(u.uSky, skyLight);
      gl.uniform1f(u.uMin, minLight);
      gl.uniform3fv(u.uFog, color);
      gl.uniform3fv(u.uEye, e);
      gl.uniform1f(u.uFogNear, frame.fogNear);
      gl.uniform1f(u.uFogFar, fogFar);
      gl.uniform1f(u.uFogMax, frame.fogMax);
      gl.uniform1f(u.uOpaque, opaque ? 1 : 0);
    };
    const part = (c, p) => {
      gl.uniform3f(u.uOrigin, c.origin[0], c.origin[1], c.origin[2]);
      gl.bindVertexArray(p.vao);
      gl.drawElements(gl.TRIANGLES, p.quads * 6, gl.UNSIGNED_INT, 0);
      tris += p.quads * 2;
    };

    // 1 · undurchsichtig, nah → fern
    begin(true);
    for (const c of visible) if (c.gpu.opaque) part(c, c.gpu.opaque);
    gl.bindVertexArray(null);

    // 2 · Figuren und Zielrahmen
    const now = Number.isFinite(time) ? time : performance.now() / 1000;
    if (actors?.length) tris += boxes.drawActors(actors, frame, now);
    if (marks?.length) tris += boxes.drawBoxes(marks.flatMap(markParts), frame);

    // 3 · durchsichtig, fern → nah, ohne Tiefe zu schreiben
    let any = false;
    for (let i = visible.length - 1; i >= 0; i -= 1) {
      const c = visible[i];
      if (!c.gpu.transparent) continue;
      if (!any) {
        any = true;
        begin(false);
        gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      }
      part(c, c.gpu.transparent);
    }
    if (any) { gl.depthMask(true); gl.disable(gl.BLEND); }
    gl.bindVertexArray(null);

    count$.triangles = tris;
    count$.lastMs = performance.now() - t0;
    count$.frameMs = count$.frameMs ? count$.frameMs * 0.9 + count$.lastMs * 0.1 : count$.lastMs;
  }

  // ---------- Schnittstelle ----------
  return {
    submitChunk(input) {
      if (disposed || !input?.blocks || !input?.chunkPos) return;
      const pos = [input.chunkPos[0] | 0, input.chunkPos[1] | 0, input.chunkPos[2] | 0];
      const key = keyOf(pos);
      let c = chunks.get(key);
      if (!c) {
        c = { pos, origin: [pos[0] * SIZE, pos[1] * SIZE, pos[2] * SIZE], ticket: 0, jobId: null, shown: null, faces: null, cpu: null, gpu: null, quads: null, dist: 0, flying: 0 };
        chunks.set(key, c);
      }
      c.ticket = ++ticketSeq;
      c.jobId = input.jobId;
      if (queue.has(key)) count$.discarded += 1;       // wartender Auftrag wird ersetzt
      queue.set(key, {
        key, ticket: c.ticket, chunkPos: pos, jobId: input.jobId,
        blocks: new Uint16Array(input.blocks), light: input.light ? new Uint8Array(input.light) : new Uint8Array(input.blocks.length).fill(0xf0),
      });
      pump();
    },
    dropChunk(chunkPos) {
      if (disposed || !chunkPos) return;
      const key = keyOf(chunkPos);
      queue.delete(key);
      const c = chunks.get(key);
      if (!c) return;
      freeChunkGpu(c);
      if (c.cpu) cpuBytes -= c.cpu.opaque.byteLength + c.cpu.transparent.byteLength;
      chunks.delete(key);
    },
    draw,
    resize(width, height, dpr = 1) {
      if (disposed) return;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
    },
    stats() {
      let meshes = 0;
      for (const c of chunks.values()) if (c.cpu) meshes += 1;
      return {
        chunks: meshes, pendingJobs: queue.size + inFlight.size, triangles: count$.triangles, frameMs: count$.frameMs,
        mode, why, queued: queue.size, inFlight: inFlight.size, discarded: count$.discarded, meshed: count$.meshed, errors: count$.errors,
        gpu: { ...gpu, boxes: boxes ? boxes.objects() : 0 }, gpuBytes, cpuBytes, contextLosses: count$.contextLosses, disposed,
      };
    },
    mode: () => mode,
    meshOf(chunkPos) {
      const c = chunks.get(keyOf(chunkPos || []));
      if (!c || !c.cpu) return null;
      return { jobId: c.shown, faces: { ...c.faces }, quads: { ...c.quads } };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      clearTimeout(watchdog); watchdog = 0;
      clearTimeout(mainTimer); mainTimer = 0;
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        try { worker.terminate(); } catch { /* egal */ }
        worker = null;
      }
      mode = 'off';
      queue.clear();
      inFlight.clear();
      for (const c of chunks.values()) freeChunkGpu(c);
      chunks.clear();
      cpuBytes = 0;
      if (g && !lost) {
        gl.deleteProgram(g.prog); gl.deleteTexture(g.tex); gl.deleteBuffer(g.ibo);
      }
      g = null;
      gpu.programs = gpu.textures = 0;
      gpu.buffers = Math.max(0, gpu.buffers - 1);
      gpuBytes = 0;
      boxes?.dispose();
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      gl = null;
    },
  };
}
