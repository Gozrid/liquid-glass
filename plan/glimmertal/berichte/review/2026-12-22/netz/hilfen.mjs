// NETZ: gemeinsame Hilfen für die eigenen Browserproben (zwei frische Kontexte, App direkt, Verbindung über die Lobby).
import { launch, openContext, closeAll, devApp, assertServer, sleep } from '../../../../tests/lib.mjs';
export { sleep, closeAll };
const WIN = '.win[data-app="glimmer"]';
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const btn = (a) => `${WIN} .glim-lobby button[data-act="${a}"]`;
export const ses = (p, fn, arg) => p.page.evaluate(([src, a]) => new Function('s', 'arg', `return (${src})(s, arg)`)(document.querySelector('.win[data-app="glimmer"] .glim')._glimmer.session, a), [fn.toString(), arg]);
export const stateIs = (p, want, timeout = 30000) => p.page.waitForFunction(([w, s]) => s.includes(document.querySelector(`${w} .glim`)?.dataset.state), [WIN, [].concat(want)], { timeout }).then(() => true, () => false);
export async function code(p, f) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(f), { timeout: 20000 });
  return p.page.inputValue(area(f));
}
export async function connect(host, guest, timeout = 30000) {
  const invite = await code(host, 'invite');
  await guest.page.fill(area('invite'), invite); await guest.page.click(btn('join'));
  const answer = await code(guest, 'answer');
  await host.page.fill(area('answer'), answer);
  const t0 = Date.now(); await host.page.click(btn('connect'));
  const ok = (await Promise.all([stateIs(host, 'playing', timeout), stateIs(guest, 'playing', timeout)]));
  return { ok: ok.every(Boolean), host: ok[0], guest: ok[1], ms: Date.now() - t0 };
}
export async function pair({ initA = null, initB = null, name = 'Probe', args = [], join = true } = {}) {
  await assertServer();
  const browser = await launch({ args });
  const A = await openContext(browser, { tag: 'A: ', init: initA, width: 900, height: 640 });
  const B = await openContext(browser, { tag: 'B: ', init: initB, width: 900, height: 640 });
  await Promise.all([devApp(A.page), devApp(B.page)]);
  await ses(A, (s, n) => s.createWorld(n), name);
  await ses(B, (s) => s.joinWorld());
  const c = join ? await connect(A, B) : null;
  return { browser, A, B, c };
}
