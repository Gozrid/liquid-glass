// Gemeinsame Hilfen der Speicherproben (gekürzt nach tests/browser/1i-abnahme.mjs).
import { launch, openContext, devApp, closeAll, sleep } from '../../../../tests/lib.mjs';
export { launch, openContext, devApp, closeAll, sleep };
export const WIN = '.win[data-app="glimmer"]';
export const stateIs = (p, want, timeout = 30000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
export const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => { const s = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session; return s ? new Function('s', 'arg', `return (${src})(s, arg)`)(s, a) : null; }, [fn.toString(), arg]);
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
async function code(p, f) { await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 30000 }); return p.page.inputValue(area(f)); }
export async function connect(host, guest, want = 'playing') {
  const invite = await code(host, 'invite');
  await guest.page.fill(area('invite'), invite); await guest.page.click(btn('join'));
  await host.page.fill(area('answer'), await code(guest, 'answer')); await host.page.click(btn('connect'));
  return Promise.all([stateIs(host, want), stateIs(guest, want)]);
}
export async function newWorld(p, name) { await p.page.click(`${WIN} [data-way="open"]`); await p.page.fill(`${WIN} [data-field="world-name"]`, name); await p.page.click(`${WIN} [data-act="create"]`); }
export const join = (p) => p.page.click(`${WIN} [data-way="join"]`);
export const hud = (p) => p.page.evaluate((w) => { const e = document.querySelector(`${w} .glim-hud-save`); const s = document.querySelector(`${w} .glim-hud-status.is-on`); return { save: e && !e.hidden ? `${e.dataset.state}: ${e.textContent}` : 'ausgeblendet', status: s ? s.textContent : '' }; }, WIN);
export const text = (p, sel) => p.page.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') ?? null, `${WIN} ${sel}`);
export const worlds = (p) => ses(p, (s) => s.library().then((l) => l.list()).then((l) => l.map((w) => ({ id: w.worldId, name: w.name, rev: w.rev, confirmed: w.confirmed?.rev ?? null, actorId: w.actorId }))));
/** Eine Revision durch eine echte Aktion (Leiste umbelegen). */
export const act = (p) => ses(p, (s) => { const d = s.play.debug; const bar = d.records().inventory[d.actorId].bar.slice(); bar.push(bar.shift()); return d.request('inventory.bar', { bar }); });
export const rev = (p) => ses(p, (s) => s.play?.debug.rev() ?? null);
/** Sammelt n mal im Abstand ms die Anzeige und zählt gleiche. */
export async function watchHud(p, n, ms) { const seen = {}; for (let i = 0; i < n; i++) { const h = await hud(p); const k = `Anzeige ${h.save} | Meldung ${h.status || '–'}`; seen[k] = (seen[k] || 0) + 1; await sleep(ms); } return seen; }
/** Merkt sich offene Datenbanken, damit die Probe das close-Ereignis des Browsers auslösen kann. */
export const HOLD_DB = () => { const open = IDBFactory.prototype.open; window.__dbs = []; IDBFactory.prototype.open = function (...a) { const r = open.apply(this, a); r.addEventListener('success', () => window.__dbs.push(r.result)); return r; }; };
export const NO_IDB = () => { Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true }); };
