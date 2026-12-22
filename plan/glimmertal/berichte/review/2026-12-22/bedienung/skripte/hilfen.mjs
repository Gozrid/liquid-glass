// Gemeinsame Hilfen der Bedienungsprüfung: Geräteklassen, Messung von Flächen, Schriftgrößen und Kontrasten.
import fs from 'node:fs';
import path from 'node:path';
process.env.GLIMMER_URL ||= 'http://127.0.0.1:8057';
const L = await import('../../../../../tests/lib.mjs');
export const { launch, devApp, closeAll, sleep, openContext, assertServer, MUTE, BASE } = L;
export const M = await import('../../../../../tests/browser/1i-licht-mess.mjs');
export const OUT = path.resolve(import.meta.dirname, '..');
export const TMP = process.env.BED_TMP || path.join(OUT, '.tmp');
fs.mkdirSync(TMP, { recursive: true });
export const WIN = '.win[data-app="glimmer"]';
export const GERAETE = {
  gross: { width: 1440, height: 900 },
  klein: { width: 900, height: 600 },
  quer: { width: 1180, height: 820, touch: true },
  hoch: { width: 820, height: 1180, touch: true },
  handy: { width: 390, height: 844, touch: true },
  handyquer: { width: 844, height: 390, touch: true },
};
/** Wie openContext, bei Touch-Geräten zusätzlich isMobile (pointer: coarse). */
export async function geraet(browser, name, { init = null, reduced = false } = {}) {
  const g = GERAETE[name];
  const ctx = await browser.newContext({ viewport: { width: g.width, height: g.height }, deviceScaleFactor: 1, hasTouch: !!g.touch, isMobile: !!g.touch,
    reducedMotion: reduced ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('fableos.settings')) localStorage.setItem('fableos.settings', JSON.stringify({ firstRun: false, saverAfter: 0 }));
    sessionStorage.setItem('fableos.booted', '1');
  });
  await ctx.addInitScript(MUTE);
  if (init) await ctx.addInitScript(init);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  return { ctx, page, logs, name, touch: !!g.touch, shot: (f) => page.screenshot({ path: path.join(TMP, `${f}.png`) }), close: () => ctx.close().catch(() => {}) };
}
/** Misst alle sichtbaren Bedienflächen und Texte unter root. */
export const messen = (p, root = WIN) => p.page.evaluate((root) => {
  const el = document.querySelector(root);
  if (!el) return null;
  const vis = (n) => { const r = n.getBoundingClientRect(); const s = getComputedStyle(n);
    if (r.width < 1 || r.height < 1 || s.visibility === 'hidden') return false;
    for (let a = n; a && a !== document.body; a = a.parentElement) { const t = getComputedStyle(a); if (t.display === 'none' || +t.opacity < 0.05) return false; }
    return true; };
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const parse = (s) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const bgOf = (n) => { const layers = []; let image = false;
    for (let a = n; a; a = a.parentElement) { const s = getComputedStyle(a); const c = parse(s.backgroundColor); if (s.backgroundImage !== 'none' && c[3] < 1) image = true; if (c[3] > 0) layers.push(c); if (c[3] >= 0.99) break; }
    let out = [0, 0, 0]; for (const c of layers.reverse()) out = out.map((v, i) => v * (1 - c[3]) + c[i] * c[3]);
    return { bg: out.map(Math.round), image }; };
  const flaechen = [];
  for (const n of el.querySelectorAll('button,input,select,textarea,a[href],[role="button"],[role="tab"],summary')) {
    if (!vis(n)) continue;
    const r = n.getBoundingClientRect();
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2;
    const hit = document.elementFromPoint(cx, cy);
    flaechen.push({ was: (n.getAttribute('aria-label') || n.textContent || n.placeholder || n.dataset.act || '').trim().slice(0, 40), act: n.dataset.act || n.dataset.key || n.dataset.way || '', x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), frei: !!hit && (hit === n || n.contains(hit) || !!hit.closest('label')?.contains(n)), aus: r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.x < -1 || r.y < -1 });
  }
  const texte = [];
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const t = walk.currentNode.textContent.trim();
    const n = walk.currentNode.parentElement;
    if (!t || !vis(n)) continue;
    const s = getComputedStyle(n);
    const { bg, image } = bgOf(n);
    const fg = parse(s.color); const mix = fg.slice(0, 3).map((v, i) => v * fg[3] + bg[i] * (1 - fg[3]));
    const [a, b] = [lum(mix), lum(bg)].sort((x, y) => y - x);
    texte.push({ t: t.slice(0, 50), px: parseFloat(s.fontSize), k: +((a + 0.05) / (b + 0.05)).toFixed(2), image, cls: n.className?.toString().slice(0, 40), dis: !!n.closest('[disabled],[aria-disabled="true"]'), kasten: n.scrollWidth > n.clientWidth + 1 && s.overflow !== 'visible' });
  }
  return { flaechen, texte, coarse: matchMedia('(pointer: coarse)').matches, vw: innerWidth, vh: innerHeight };
}, root);
export function kurz(m, { klein = 44, px = 12, k = 4.5 } = {}) {
  if (!m) return 'keine Fläche';
  const f = m.flaechen.filter((x) => x.w < klein || x.h < klein);
  const uniq = (a, key) => [...new Map(a.map((x) => [key(x), x])).values()];
  return [`Flächen ${m.flaechen.length}, unter ${klein}: ${f.length}`, ...uniq(f, (x) => x.was).slice(0, 14).map((x) => `   ${x.w}×${x.h} ${x.was} [${x.act}]`),
    `verdeckt/außerhalb: ${m.flaechen.filter((x) => !x.frei || x.aus).slice(0, 12).map((x) => `${x.was}@${x.x},${x.y}${x.aus ? ' aus' : ''}`).join(' | ')}`,
    `Schrift < ${px}: ${uniq(m.texte.filter((x) => x.px < px), (x) => x.cls + x.px).slice(0, 14).map((x) => `${x.px}px „${x.t}“ (${x.cls})`).join(' | ')}`,
    `Kontrast < ${k}: ${uniq(m.texte.filter((x) => x.k < k && !x.dis), (x) => x.cls + x.k).slice(0, 14).map((x) => `${x.k} „${x.t}“ (${x.cls})${x.image ? '*' : ''}`).join(' | ')}`].join('\n');
}
// ---------- Partie zu zweit ----------
import { fileURLToPath } from 'node:url';
export const MUSTER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world');
/** Gastgeberin (Computer) und Gast (Touch) in einer Partie. welt: 'neu' oder Pfad einer Weltdatei. */
export async function partie(browser, { a = 'gross', b = 'quer', welt = 'neu', reduced = false, init = null } = {}) {
  const A = await geraet(browser, a, { reduced, init });
  const B = await geraet(browser, b, { reduced, init });
  await devApp(A.page); await devApp(B.page);
  await sleep(800);
  if (welt === 'neu') await M.newWorld(A, 'Unser Tal');
  else {
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'muster.glimmertal.world', mimeType: 'application/json', buffer: fs.readFileSync(welt) });
    await A.page.locator(`${WIN} .glim-world [data-act="open-world"]`).first().click({ timeout: 30000 });
  }
  await B.page.click(`${WIN} [data-way="join"]`);
  const r = await M.connect(A, B);
  if (!r.ok) throw new Error('keine gemeinsame Partie');
  await sleep(4000);
  return [A, B];
}
export const dbg = M.dbg;
export const text = (p, sel = '.glim-play') => p.page.evaluate(([w, s]) => document.querySelector(`${w} ${s}`)?.innerText ?? null, [WIN, sel]);
