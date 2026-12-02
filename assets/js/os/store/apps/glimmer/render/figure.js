// figure.js — Glimmertal: Figurenvorschau für den Figuren-Editor. Eigentümer: Darstellung (R). Vertrag: technik.md 9.4.
//
// mountFigure(canvas, { look, slot = 1 }) → { setLook(look), setGesture(kind oder null), dispose() }
//   Zeichnet auf einer eigenen kleinen Zeichenfläche (eigener WebGL-2-Kontext, durchsichtiger Hintergrund) eine Figur, die sich
//   langsam dreht. Teilelisten und Zeichenschicht kommen aus actors.js, das Bild gleicht also der Figur in der Welt.
//   look      Look aus content/looks.js; null oder fehlend: DEFAULT_LOOKS[slot]
//   setGesture(kind)   zeigt eine Geste aus GESTURES in Dauerschleife (kurze Gesten beginnen nach ihrer Dauer von vorn),
//                      „Schau hier!“ zeigt schräg nach vorn oben, Umarmen öffnet die Arme. null beendet sie.
//   Die Größe folgt der CSS-Größe der Zeichenfläche (höchstens doppelte Pixeldichte). Nach einem Kontextverlust legt die
//   Vorschau ihre Objekte neu an. dispose() hält die Schleife an und löscht alle GPU-Objekte; wiederholter Aufruf ist harmlos.

import { createBoxLayer } from './actors.js';
import { perspective, viewMatrix, mul, forward } from './camera.js';
import { gestureDef } from '../content/gestures.js';

const EYE = [0, 1.2, 5.2];
const PITCH = -0.03;
const FOV = 0.62;

export function mountFigure(canvas, { look = null, slot = 1 } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, depth: true, stencil: false, preserveDrawingBuffer: false });
  if (!gl) throw new Error('figure: WebGL 2 nicht verfügbar');
  let layer = createBoxLayer(gl);
  let lost = false;
  let disposed = false;
  let raf = 0;
  const start = performance.now();
  const state = { look: look || null, slot: slot === 2 ? 2 : 1, gesture: null };
  const frame = {
    viewProj: null, eye: EYE, fog: [0, 0, 0], fogNear: 1000, fogFar: 2000, fogMax: 0, amb: [1, 1, 1],
    lights: new Float32Array(16), strengths: new Float32Array(4), lightCount: 0, later: [], blocks: null,
  };
  const shadow = new Float32Array([0.95, 0, 0, 0, 0, 0.01, 0, 0, 0, 0, 0.7, 0, 0, 0.005, 0, 1]);

  function size() {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const w = Math.round((canvas.clientWidth || canvas.width) * dpr), h = Math.round((canvas.clientHeight || canvas.height) * dpr);
    if (w > 0 && h > 0 && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; }
  }

  function render(now) {
    raf = 0;
    if (disposed) return;
    raf = requestAnimationFrame(render);
    if (lost) return;
    size();
    const t = (now - start) / 1000;
    const w = canvas.width || 1, h = canvas.height || 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    gl.disable(gl.BLEND);
    frame.viewProj = mul(perspective(FOV, w / h, 0.1, 50), viewMatrix(EYE, 0, PITCH));
    frame.later.length = 0;

    const yaw = Math.PI + t * 0.5;
    const actor = { id: 'vorschau', slot: state.slot, pos: [0, 0, 0], yaw, pitch: 0, look: state.look };
    if (state.gesture) {
      const def = gestureDef(state.gesture.kind);
      const span = def?.ticks ? def.ticks / 20 + 0.8 : Infinity;
      const age = ((now - state.gesture.since) / 1000) % span;
      const f = forward(yaw, 0);
      actor.gesture = { kind: state.gesture.kind, age, target: def?.target ? [f[0] * 3, 2.6, f[2] * 3] : undefined };
    }
    layer.drawActors([actor], frame, t);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    layer.drawBoxes([{ m: shadow, color: [0.1, 0.08, 0.12], glow: 1, alpha: 0.22 }, ...frame.later.filter((p) => !p.xray)], frame);
    const xray = frame.later.filter((p) => p.xray);
    if (xray.length) { gl.disable(gl.DEPTH_TEST); layer.drawBoxes(xray, frame); gl.enable(gl.DEPTH_TEST); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }

  function onLost(e) { e.preventDefault(); lost = true; layer.lose(); }
  function onRestored() {
    if (disposed) return;
    try { layer.restore(gl); lost = false; } catch (err) { console.error('[glimmer] Figurenvorschau ließ sich nicht wiederherstellen', err); }
  }
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  raf = requestAnimationFrame(render);

  return {
    setLook(next) { state.look = next || null; },
    setGesture(kind) { state.gesture = kind && gestureDef(kind) ? { kind, since: performance.now() } : null; },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      layer.dispose();
      layer = null;
    },
  };
}
