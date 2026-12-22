// NETZ: 20-mal trennen und neu verbinden, dazu Verlassen und neu Öffnen. Zählt Worker, WebGL-Kontexte, Audio, Lauscher und Zeitgeber.
import { pair, ses, sleep, closeAll, connect, stateIs } from './hilfen.mjs';
const count = () => {
  window.__c = { worker: 0, workerEnd: 0, gl: 0, glLost: 0, audio: 0, audioEnd: 0, pc: 0, pcEnd: 0, iv: 0, listeners: {} };
  const c = window.__c;
  const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); c.worker++; } terminate() { c.workerEnd++; super.terminate(); } };
  const G = HTMLCanvasElement.prototype.getContext; const seen = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (t, ...r) { const x = G.call(this, t, ...r); if (/webgl/.test(t) && x && !seen.has(x)) { seen.add(x); c.gl++; this.addEventListener('webglcontextlost', () => c.glLost++); } return x; };
  const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(...a) { super(...a); c.audio++; } close() { c.audioEnd++; return super.close(); } };
  const P = window.RTCPeerConnection; window.RTCPeerConnection = class extends P { constructor(...a) { super(...a); c.pc++; } close() { c.pcEnd++; super.close(); } };
  for (const T of [window, document]) { const add = T.addEventListener, rem = T.removeEventListener;
    T.addEventListener = function (t, ...r) { c.listeners[t] = (c.listeners[t] || 0) + 1; return add.call(this, t, ...r); };
    T.removeEventListener = function (t, ...r) { c.listeners[t] = (c.listeners[t] || 0) - 1; return rem.call(this, t, ...r); }; }
};
const { browser, A, B, c } = await pair({ name: 'Wieder', initA: count, initB: count });
console.log('verbunden', JSON.stringify(c)); await sleep(1500);
const dump = async (t) => { for (const [n, p] of [['A', A], ['B', B]]) console.log(t, n, JSON.stringify(await p.page.evaluate(() => ({ ...window.__c, heapMB: Math.round(performance.memory.usedJSHeapSize / 1e6), knoten: document.getElementsByTagName('*').length })))); };
await dump('Start');
for (let i = 1; i <= 20; i++) {
  await A.page.mouse.click(400, 350);
  await ses(i % 2 ? A : B, (s) => s.net.peer.close());
  await Promise.all([stateIs(A, 'paused'), stateIs(B, 'paused')]);
  for (const p of [A, B]) await p.page.click('.glim-panel button[data-act="again"]');
  const r = await connect(A, B); if (!r.ok) { console.log('Runde', i, 'gescheitert', JSON.stringify(r)); break; }
  await sleep(300);
  if (i % 10 === 0) await dump(`nach ${i} Wiederaufnahmen`);
}
const id = await ses(A, (s) => s.net.store.head().worldId);
for (let i = 1; i <= 20; i++) {
  await ses(A, (s) => { document.querySelector('.glim-play canvas')?.focus(); }); await A.page.keyboard.press('Escape'); await A.page.waitForSelector('.glim-panel button[data-act="menu"]'); await A.page.click('.glim-panel button[data-act="menu"]');
  await stateIs(A, 'menu'); await stateIs(B, 'paused'); await B.page.click('.glim-panel button[data-act="menu"]'); await stateIs(B, 'menu');
  await ses(A, (s, w) => s.openWorld(w), id); await ses(B, (s) => s.joinWorld());
  const r = await connect(A, B); if (!r.ok) { console.log('Öffnen', i, 'gescheitert', JSON.stringify(r)); break; }
  await sleep(300);
  if (i % 10 === 0) await dump(`nach ${i}-mal Verlassen und Öffnen`);
}
await ses(A, (s) => s.close()); await ses(B, (s) => s.close()); await sleep(800); await dump('geschlossen');
console.log('Konsole', JSON.stringify([...new Set([...A.logs, ...B.logs])].slice(0, 6)));
await closeAll(browser); process.exit(0);
