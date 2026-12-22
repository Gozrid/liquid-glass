// NETZ: Auf dem Gastgerät scheitert der Aufbau der Partie (WebGL gesperrt, erschöpft oder Kontext verweigert). Was sehen beide?
import { pair, ses, sleep, closeAll } from './hilfen.mjs';
const no = () => { const G = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/.test(t) ? null : G.call(this, t, ...r); }; };
const { browser, A, B, c } = await pair({ name: 'OhneBild', initB: no });
console.log('verbunden', JSON.stringify(c));
for (const t of [1, 10]) { await sleep(t * 1000); for (const [n, p] of [['Gastgeberin', A], ['Gast', B]]) console.log(n, JSON.stringify(await ses(p, (s) => ({ zustand: s.state, text: document.querySelector('.win[data-app="glimmer"] .glim-over')?.innerText?.slice(0, 200), knoepfe: [...document.querySelectorAll('.win[data-app="glimmer"] .glim-over button')].map((b) => b.textContent), uhr: s.play?.debug.tick() })))); }
await B.page.screenshot({ path: new URL('ohne-webgl-gast.jpg', import.meta.url).pathname, type: 'jpeg', quality: 70 });
console.log('Konsole', JSON.stringify([...new Set(B.logs)].slice(0, 4)));
await closeAll(browser); process.exit(0);
