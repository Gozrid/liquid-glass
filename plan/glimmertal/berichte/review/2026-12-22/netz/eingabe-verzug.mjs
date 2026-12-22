// NETZ: Zeit vom Tastendruck bis zur ersten sichtbaren Bewegung der eigenen Figur, Gastgeberin gegen Gast, auf demselben Rechner (Laufzeit im Netz ≈ 0).
import { pair, ses, sleep, closeAll } from './hilfen.mjs';
const { browser, A, B, c } = await pair({ name: 'Verzug' }); console.log('verbunden', JSON.stringify(c)); await sleep(3000);
const one = async (s) => { const d = s.play.debug; d.look(Math.random() * 6, 0); await new Promise((r) => setTimeout(r, 700)); const p0 = [...d.me().pos]; const t0 = performance.now(); d.move(0, 1);
  const t = await new Promise((r) => { const f = () => { const p = d.me().pos; if (Math.hypot(p[0] - p0[0], p[2] - p0[2]) > 0.02) r(performance.now() - t0); else if (performance.now() - t0 > 2000) r(null); else requestAnimationFrame(f); }; f(); });
  await new Promise((r) => setTimeout(r, 250)); const p1 = [...d.me().pos]; const t1 = performance.now(); d.move(0, 0); let last = t1, q = p1;
  await new Promise((r) => { const f = () => { const p = d.me().pos; if (Math.hypot(p[0] - q[0], p[2] - q[2]) > 0.001) { last = performance.now(); q = [...p]; } if (performance.now() - last > 300) r(); else requestAnimationFrame(f); }; f(); });
  return { los: t && Math.round(t), halt: Math.round(last - t1) }; };
for (const [n, p] of [['Gastgeberin', A], ['Gast', B]]) { const l = []; for (let i = 0; i < 15; i++) l.push(await ses(p, one)); const m = (k) => l.map((x) => x[k]).filter((x) => x != null).sort((a, b) => a - b); const q = (a) => `Median ${a[a.length >> 1]} ms, höchstens ${a.at(-1)} ms`; console.log(n, '· losgehen:', q(m('los')), '· stehen bleiben:', q(m('halt'))); }
await closeAll(browser); process.exit(0);
