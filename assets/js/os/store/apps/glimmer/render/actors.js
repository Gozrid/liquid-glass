// actors.js — Glimmertal: Figuren und Zielrahmen aus Quadern zeichnen. Eigentümer: Darstellung (R).
// Die Teilelisten sind rein (in Node prüfbar), die Zeichenschicht braucht einen WebGL-2-Kontext.
//
// SLOT_STYLE = { 1: { shirt, pants, hair, skin }, 2: { … } }      Farben 0–1 je Platz; jede Figur hat ihre eigene
// actorParts(actor, { swing = 0 }) → [{ m: Float32Array(16), color: [r,g,b], glow }]
//   actor = { id, slot, pos, yaw, pitch } (technik.md 8.5). Fußpunkt pos, Vorderseite bei yaw = 0 nach −Z, Höhe 1,8.
//   Körper, Kopf mit Haaren, Augen und Lächeln, Arme, Beine. swing (−1…1) schwingt Arme und Beine gegenläufig.
// markParts(mark) → Teile   mark = { pos: [x,y,z], kind: 'hit' | 'adjacent' } – zwölf Kantenleisten um die Zelle
//   mark = { pos, kind: 'anchor', anchorKind: 'spawn' | 'door' | 'path', active? } – Ankerfähnchen in der Zelle, in der eine
//   Figur mit den Füßen steht (technik.md 8.8): Bodenrahmen, Pfosten mit Ringen und Fahne in der Farbe der Ankerart
//   (ANCHOR_COLORS), jeweils mit dunklem Saum, damit die Marke über hellem und dunklem Grund lesbar bleibt. active hebt sie hervor.
// createBoxLayer(gl) → { drawActors(actors, frame, now), drawBoxes(parts, frame), restore(gl), lose(), dispose(), objects() }
//   frame = { viewProj, eye, fog: [r,g,b], fogNear, fogFar, fogMax, skyLight, minLight }
//   drawActors leitet das Schwingen aus der Bewegung je Figur ab (now in Sekunden). lose() vergisst die Handles nach einem
//   Kontextverlust, restore(gl) legt sie neu an. objects() zählt lebende GPU-Objekte (für Prüfungen).

import { mul } from './camera.js';

export const SLOT_STYLE = Object.freeze({
  1: Object.freeze({ shirt: [0.93, 0.47, 0.38], pants: [0.3, 0.35, 0.56], hair: [0.44, 0.27, 0.15], skin: [0.97, 0.8, 0.66] }),
  2: Object.freeze({ shirt: [0.29, 0.68, 0.66], pants: [0.45, 0.34, 0.27], hair: [0.88, 0.72, 0.36], skin: [0.92, 0.74, 0.6] }),
});
const OTHER = { shirt: [0.7, 0.7, 0.72], pants: [0.4, 0.4, 0.45], hair: [0.3, 0.3, 0.3], skin: [0.9, 0.78, 0.68] };
const DARK = [0.12, 0.1, 0.12];

// ---------- kleine Matrixbausteine (spaltenweise) ----------
const translate = (x, y, z) => { const m = ident(); m[12] = x; m[13] = y; m[14] = z; return m; };
const scale = (x, y, z) => { const m = ident(); m[0] = x; m[5] = y; m[10] = z; return m; };
function ident() { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; }
function rotY(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; }
function rotX(a) { const m = ident(); const c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; }
const chain = (...ms) => ms.reduce((acc, m) => mul(acc, m));

/** Quaderteile einer Figur in Weltkoordinaten. Siehe Kopfkommentar. */
export function actorParts(actor, { swing = 0 } = {}) {
  const st = SLOT_STYLE[actor?.slot] || OTHER;
  const p = actor?.pos || [0, 0, 0];
  const root = chain(translate(p[0], p[1], p[2]), rotY(Number(actor?.yaw) || 0));
  const look = Math.max(-0.6, Math.min(0.6, (Number(actor?.pitch) || 0) * 0.5));
  const swingA = Math.max(-1, Math.min(1, swing)) * 0.7;
  const parts = [];
  const box = (m, size, color, glow = 0) => parts.push({ m: chain(m, scale(size[0], size[1], size[2])), color, glow });
  // Gelenk an (x, y, z), um X gedreht, Teil hängt um `off` versetzt
  const limb = (x, y, z, angle, off, size, color) => box(chain(root, translate(x, y, z), rotX(angle), translate(0, off, 0)), size, color);

  limb(-0.13, 0.76, 0, -swingA, -0.38, [0.22, 0.76, 0.26], st.pants);       // Beine
  limb(0.13, 0.76, 0, swingA, -0.38, [0.22, 0.76, 0.26], st.pants);
  box(chain(root, translate(0, 1.06, 0)), [0.54, 0.62, 0.3], st.shirt);        // Körper
  limb(-0.36, 1.33, 0, swingA, -0.27, [0.16, 0.6, 0.18], st.shirt);           // Arme mit Händen
  limb(0.36, 1.33, 0, -swingA, -0.27, [0.16, 0.6, 0.18], st.shirt);
  limb(-0.36, 1.33, 0, swingA, -0.6, [0.15, 0.1, 0.17], st.skin);
  limb(0.36, 1.33, 0, -swingA, -0.6, [0.15, 0.1, 0.17], st.skin);
  const head = chain(root, translate(0, 1.38, 0), rotX(look));
  box(chain(head, translate(0, 0.21, 0)), [0.42, 0.42, 0.42], st.skin);         // Kopf: oben bei 1,80
  box(chain(head, translate(0, 0.4, 0.03)), [0.45, 0.1, 0.46], st.hair);         // Haare
  box(chain(head, translate(0, 0.3, 0.2)), [0.45, 0.3, 0.08], st.hair);
  box(chain(head, translate(-0.09, 0.24, -0.212)), [0.07, 0.08, 0.02], DARK);    // Augen nach vorn (−Z)
  box(chain(head, translate(0.09, 0.24, -0.212)), [0.07, 0.08, 0.02], DARK);
  box(chain(head, translate(0, 0.11, -0.212)), [0.14, 0.03, 0.02], [0.75, 0.32, 0.3]);   // Lächeln
  box(chain(head, translate(-0.08, 0.13, -0.212)), [0.03, 0.03, 0.02], [0.75, 0.32, 0.3]);
  box(chain(head, translate(0.08, 0.13, -0.212)), [0.03, 0.03, 0.02], [0.75, 0.32, 0.3]);
  return parts;
}

/** Farben der Ankermarken je Art (0–1), unbekannte Arten weiß. */
export const ANCHOR_COLORS = Object.freeze({
  spawn: Object.freeze([0.2, 0.86, 1]),       // Startplatz: Himmelblau
  door: Object.freeze([1, 0.6, 0.12]),        // Tür: Orange
  path: Object.freeze([1, 0.32, 0.86]),       // Weg: Magenta
});
const SEAM = [0.06, 0.05, 0.08];

/** Ankerfähnchen: dunkler Pfosten mit farbigen Ringen, Fahne mit dunklem Saum, Bodenrahmen farbig mit dunkler Außenkante. */
function anchorParts(mark) {
  const [x, y, z] = mark.pos;
  const color = ANCHOR_COLORS[mark.anchorKind] || [1, 1, 1];
  const big = mark.active ? 1.25 : 1;
  const parts = [];
  const box = (cx, cy, cz, sx, sy, sz, c) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color: c, glow: 1 });
  // Bodenrahmen: farbige Leisten innen, dunkle Leisten direkt außen daneben (nicht umschließend, beide sichtbar)
  for (const [w, c, t] of [[0.84, color, 0.07], [0.98, SEAM, 0.05]]) {
    const lo = 0.5 - w / 2, hi = 0.5 + w / 2;
    for (const zz of [lo, hi]) box(0.5, 0.03, zz, w + t, 0.04, t, c);
    for (const xx of [lo, hi]) box(xx, 0.03, 0.5, t, 0.04, w + t, c);
  }
  // Pfosten mit Ringen
  const top = 1.5 * big;
  box(0.5, top / 2, 0.5, 0.08, top, 0.08, SEAM);
  for (let i = 0; i < 3; i++) box(0.5, 0.25 + i * 0.45 * big, 0.5, 0.13, 0.16, 0.13, color);
  // Fahne zur +x-Seite: dunkle Platte etwas größer und dünner, die farbige ragt vorn und hinten heraus
  const fw = 0.5 * big, fh = 0.32 * big;
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw + 0.06, fh + 0.06, 0.025, SEAM);
  box(0.5 + 0.04 + fw / 2, top - fh / 2, 0.5, fw, fh, 0.06, color);
  if (mark.active) box(0.5, top + 0.08, 0.5, 0.18, 0.16, 0.18, [1, 1, 1]);
  return parts;
}

/** Zielrahmen: zwölf dünne Leisten entlang der Kanten der Zelle (leicht vergrößert, damit sie nicht flimmern). */
export function markParts(mark) {
  if (mark?.kind === 'anchor' && Array.isArray(mark.pos)) return anchorParts(mark);
  const [x, y, z] = mark?.pos || [0, 0, 0];
  const color = mark?.kind === 'adjacent' ? [1, 0.86, 0.35] : [1, 1, 1];
  const t = 0.045, lo = -0.012, hi = 1.012, mid = 0.5, len = hi - lo;
  const parts = [];
  const bar = (cx, cy, cz, sx, sy, sz) => parts.push({ m: chain(translate(x + cx, y + cy, z + cz), scale(sx, sy, sz)), color, glow: 1 });
  for (const a of [lo, hi]) {
    for (const b of [lo, hi]) {
      bar(mid, a, b, len, t, t);       // entlang x
      bar(a, mid, b, t, len, t);       // entlang y
      bar(a, b, mid, t, t, len);       // entlang z
    }
  }
  return parts;
}

// ---------- Zeichenschicht ----------
const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNor;
uniform mat4 uViewProj, uModel;
out vec3 vNor; out vec3 vWorld;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vWorld = w.xyz;
  vNor = normalize(mat3(uModel) * aNor);
  gl_Position = uViewProj * w;
}`;
const FS = `#version 300 es
precision mediump float;
in vec3 vNor; in vec3 vWorld;
uniform vec3 uColor, uFog, uEye;
uniform float uGlow, uSky, uMin, uFogNear, uFogFar, uFogMax;
out vec4 o;
void main() {
  vec3 n = normalize(vNor);
  float shade = 0.62 + 0.38 * max(dot(n, normalize(vec3(0.35, 1.0, 0.55))), 0.0) + 0.08 * n.y;
  float light = max(uSky, uMin);
  vec3 c = mix(uColor * shade * light, uColor, uGlow);
  float f = smoothstep(uFogNear, uFogFar, distance(vWorld, uEye)) * uFogMax;
  o = vec4(mix(c, uFog, f), 1.0);
}`;

// Einheitswürfel −0,5…0,5 mit Flächennormalen: 24 Ecken, 36 Indizes
function cube() {
  const pos = [], nor = [], idx = [];
  const faces = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  for (const [a, s] of faces) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    const base = pos.length / 3;
    const corners = s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]];
    for (const [cu, cv] of corners) {
      const p = [0, 0, 0];
      p[a] = 0.5 * s; p[u] = 0.5 * cu; p[v] = 0.5 * cv;
      const n = [0, 0, 0]; n[a] = s;
      pos.push(...p); nor.push(...n);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

export function createBoxLayer(gl) {
  let g = null;                         // GPU-Handles: { prog, vao, vbo, ibo, u }
  let live = 0;
  const motion = new Map();             // id → { x, z, t, phase, speed }
  const geo = cube();

  function build(ctx) {
    gl = ctx;
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Figuren-Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const prog = gl.createProgram();
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`Figuren-Programm: ${gl.getProgramInfoLog(prog)}`);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    const data = new Float32Array(geo.pos.length * 2);
    for (let i = 0; i < geo.pos.length / 3; i += 1) data.set([...geo.pos.subarray(i * 3, i * 3 + 3), ...geo.nor.subarray(i * 3, i * 3 + 3)], i * 6);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geo.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    const u = {};
    for (const name of ['uViewProj', 'uModel', 'uColor', 'uFog', 'uEye', 'uGlow', 'uSky', 'uMin', 'uFogNear', 'uFogFar', 'uFogMax']) u[name] = gl.getUniformLocation(prog, name);
    g = { prog, vao, vbo, ibo, u };
    live = 4;
  }
  build(gl);

  function begin(frame) {
    gl.useProgram(g.prog);
    gl.bindVertexArray(g.vao);
    gl.uniformMatrix4fv(g.u.uViewProj, false, frame.viewProj);
    gl.uniform3fv(g.u.uFog, frame.fog);
    gl.uniform3fv(g.u.uEye, frame.eye);
    gl.uniform1f(g.u.uSky, frame.skyLight);
    gl.uniform1f(g.u.uMin, frame.minLight);
    gl.uniform1f(g.u.uFogNear, frame.fogNear);
    gl.uniform1f(g.u.uFogFar, frame.fogFar);
    gl.uniform1f(g.u.uFogMax, frame.fogMax);
  }
  function each(parts) {
    for (const part of parts) {
      gl.uniformMatrix4fv(g.u.uModel, false, part.m);
      gl.uniform3fv(g.u.uColor, part.color);
      gl.uniform1f(g.u.uGlow, part.glow || 0);
      gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    }
    return parts.length * 12;
  }

  return {
    /** → Zahl der gezeichneten Dreiecke */
    drawActors(actors, frame, now) {
      if (!g || !actors?.length) return 0;
      begin(frame);
      let tris = 0;
      const seen = new Set();
      for (const a of actors) {
        if (!a?.pos) continue;
        const id = a.id ?? a.slot;
        seen.add(id);
        let st = motion.get(id);
        if (!st) { st = { x: a.pos[0], z: a.pos[2], t: now, phase: 0, speed: 0 }; motion.set(id, st); }
        const dt = Math.min(0.25, Math.max(0, now - st.t));
        if (dt > 0) {
          const v = Math.hypot(a.pos[0] - st.x, a.pos[2] - st.z) / dt;
          st.speed += (Math.min(v, 6) - st.speed) * Math.min(1, dt * 10);
          st.phase += dt * (4 + st.speed * 1.6);
          st.x = a.pos[0]; st.z = a.pos[2]; st.t = now;
        }
        tris += each(actorParts(a, { swing: Math.sin(st.phase) * Math.min(1, st.speed / 3) }));
      }
      for (const id of motion.keys()) if (!seen.has(id)) motion.delete(id);
      gl.bindVertexArray(null);
      return tris;
    },
    drawBoxes(parts, frame) {
      if (!g || !parts?.length) return 0;
      begin(frame);
      const tris = each(parts);
      gl.bindVertexArray(null);
      return tris;
    },
    restore(ctx) { g = null; live = 0; build(ctx); },
    lose() { g = null; live = 0; },
    dispose() {
      if (!g) return;
      try {
        gl.deleteProgram(g.prog); gl.deleteVertexArray(g.vao); gl.deleteBuffer(g.vbo); gl.deleteBuffer(g.ibo);
      } catch { /* Kontext schon fort */ }
      g = null;
      live = 0;
      motion.clear();
    },
    objects: () => live,
  };
}
