// Gemeinsamer Start: zwei stumme Kontexte ohne Fenster öffnen die Musterwelt. GL-Aufrufe werden über einen Init-Haken gezählt.
import fs from 'node:fs'; import path from 'node:path';
process.env.GLIMMER_URL ||= 'http://127.0.0.1:8056';
const T = '../../../../tests/';
export const lib = await import(T + 'lib.mjs');
export const L = await import(T + 'browser/1i-licht-mess.mjs');
export const Q = await import(T + 'browser/7q-hilfen.mjs');
export const DIR = import.meta.dirname, TMP = path.join(lib.PLAN, '.lokal/bild-ton'); fs.mkdirSync(TMP, { recursive: true });
export const { dbg, ses, stateIs, until, frames } = L; export const { sleep } = lib;
const COUNT = () => {
  const G = window.__gl = { draws: 0, tris: 0, uni: 0, buf: 0, bufBytes: 0, ctx: [], refs: [], workers: [], acs: [], sets: 0 };
  const P = WebGL2RenderingContext.prototype;
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const o = P[f]; P[f] = function (...a) { G.draws++; const inst = f.endsWith('Instanced') ? a[a.length - 1] : 1; G.tris += (f.startsWith('drawElements') ? a[1] : a[2]) / 3 * inst; return o.apply(this, a); }; }
  for (const f of Object.getOwnPropertyNames(P).filter((n) => /^uniform/.test(n) && typeof Object.getOwnPropertyDescriptor(P, n).value === 'function')) { const o = P[f]; P[f] = function (...a) { G.uni++; return o.apply(this, a); }; }
  for (const f of ['bufferData', 'bufferSubData']) { const o = P[f]; P[f] = function (...a) { G.buf++; const d = f === 'bufferData' ? a[1] : a[2]; G.bufBytes += d?.byteLength ?? d ?? 0; return o.apply(this, a); }; }
  const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { const c = gc.call(this, k, o); if (k === 'webgl2' && c && !G.refs.some((r) => r.deref() === c)) G.refs.push(new WeakRef(c)); return c; };
  const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); G.workers.push(new WeakRef(this)); } };
  const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); G.acs.push(this); } };
};
export async function pairUp({ width = 1280, height = 800, dpr = null, touch = false, edit = null, count = true, args = [] } = {}) {
  await lib.assertServer();
  const browser = await lib.launch({ args });
  const A = await lib.openContext(browser, { width, height, tag: 'A: ', hasTouch: touch, init: count ? COUNT : null });
  const B = await lib.openContext(browser, { width: 480, height: 320, tag: 'B: ', init: count ? COUNT : null });
  let text = fs.readFileSync(path.join(lib.PLAN, 'tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world'), 'utf8');
  if (edit) { const j = JSON.parse(text); edit(j.world); text = JSON.stringify(j); }
  await Promise.all([lib.devApp(A.page), lib.devApp(B.page)]);
  await Q.importWorld(A, 'muster.glimmertal.world', text);
  const id = JSON.parse(text).world.worldId;
  await A.page.waitForSelector(`${L.WIN} .glim-world[data-world="${id}"]`, { timeout: 15000 });
  await Q.openSaved(A, id);
  await Q.pair(A, B);
  if (width > 1000) await A.page.evaluate((w) => { const e = document.querySelector(w); e.style.cssText += ';left:0!important;top:0!important;width:100vw!important;height:100vh!important;transform:none!important;z-index:9999'; document.querySelector('#dock').style.display = 'none'; }, L.WIN);
  await sleep(500);
  return { browser, A, B, id, done: async () => { const bad = [...A.logs, ...B.logs].filter((l) => !/GPU stall|pointer lock/.test(l)); console.log('Konsole:', [...new Set(bad)].slice(0, 12).join('\n') || 'ruhig'); await lib.closeAll(browser); } };
}
/** Freie Kamera: pos = Auge; null gibt sie frei. */
export const cam = (p, pose) => dbg(p, (d, q) => { const s = d.stage; if (!s.__look) { s.__look = s.look; s.look = (o, dt) => s.__look(window.__cam ? { pos: [window.__cam.eye[0], window.__cam.eye[1] - 1.62, window.__cam.eye[2]], yaw: window.__cam.yaw, pitch: window.__cam.pitch } : o, dt); } window.__cam = q; if (q) s.camera.setMode?.('first'); return Object.keys(s.camera); }, pose);
export const settled = (p, ms = 25000) => until(p, (d) => { const s = d.stats(); return s.queued === 0 && s.pendingJobs === 0 && s.chunks > 40; }, null, ms);
export const last = () => import('node:os').then((o) => o.loadavg().map((x) => x.toFixed(1)).join(' '));
/** Szene als PNG über capture (ohne HUD). */
export async function snap(p, name, dir = TMP) {
  const b64 = await dbg(p, async (d) => { const b = await d.stage.capture({ maxWidth: 960 }); return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }); });
  fs.writeFileSync(path.join(dir, name + '.png'), Buffer.from(b64, 'base64')); return path.join(dir, name + '.png');
}
export const clock = (P, day, h, m = 0) => Q.clockTo([P.A, P.B], P.A, day, h, m).catch((e) => console.log('Uhr', e.message));
