// NETZ: Die Gastgeberin wechselt den Tab (Bildschleife steht, Zeitgeber und Nachrichten laufen weiter, wie in Chrome im Hintergrund).
// Der Testtreiber hält jede Seite sichtbar, deshalb hält ein Schalter in der Seite A requestAnimationFrame an.
import { pair, ses, sleep, closeAll } from './hilfen.mjs';
const raf = () => { const real = window.requestAnimationFrame.bind(window); let wait = []; window.__hide = (on) => { window.__hidden = on; if (!on) { const w = wait; wait = []; w.forEach((f) => real(f)); } };
  window.requestAnimationFrame = (f) => (window.__hidden ? (wait.push(f), 0) : real(f)); };
const { browser, A, B, c } = await pair({ name: 'Verdeckt', initA: raf });
console.log('verbunden', JSON.stringify(c)); await sleep(3000);
const look = (s) => { const d = s.play?.debug; return { zustand: s.state, uhr: d?.tick(), pos: d?.me().pos?.map((v) => Math.round(v * 100) / 100), status: document.querySelector('.win[data-app="glimmer"] .glim-hud-status.is-on')?.textContent || '', pause: document.querySelector('.win[data-app="glimmer"] .glim-panel')?.textContent || '' }; };
const show = async (t) => console.log(t, '| Gast', JSON.stringify(await ses(B, look)), '| Gastgeberin', JSON.stringify(await ses(A, (s) => s.state)));
await show('vorher      ');
await A.page.evaluate(() => window.__hide(true));
await ses(B, (s) => { s.play.debug.look(0, 0); s.play.debug.move(0, 1); });
for (const t of [1, 5, 10, 20, 40]) { await sleep((t - (globalThis.last || 0)) * 1000); globalThis.last = t; await show(`verdeckt ${String(t).padStart(2)} s`); }
const r = await ses(B, async (s) => { const d = s.play.debug; const bar = d.bar(); d.request('inventory.bar', { bar: [...bar.slice(1), bar[0]] }); await new Promise((x) => setTimeout(x, 500)); return d.lastResult(); });
console.log('Wunsch des Gasts währenddessen:', JSON.stringify(r));
await A.page.evaluate(() => window.__hide(false)); await sleep(1500); await show('wieder da   ');
await closeAll(browser); process.exit(0);
