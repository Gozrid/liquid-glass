// treiber.mjs — hält zwei Browserprofile offen (A Computer, B simuliertes iPad Air mit Touch) und führt per HTTP
// geschickte JavaScript-Schnipsel aus. Start: GLIMMER_URL=http://127.0.0.1:8062 node treiber.mjs [frisch]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
process.env.GLIMMER_URL ||= 'http://127.0.0.1:8062';
const T = '../../../../tests/';
const lib = await import(T + 'lib.mjs');
const L = await import(T + 'browser/1i-licht-mess.mjs');
const H2 = await import(T + 'browser/2i-hof-hilfen.mjs');
const H6 = await import(T + 'browser/6i-hilfen.mjs');
const HQ = await import(T + 'browser/7q-hilfen.mjs');
const DIR = import.meta.dirname;
const TMP = path.join(lib.PLAN, '.lokal/sp2'); fs.mkdirSync(TMP, { recursive: true });
const W = L.WIN;
const { sleep } = lib;
const fresh = process.argv.includes('frisch');

// ---------- Touch ----------
/** Mehrfinger-Zustand über CDP; jede Änderung schickt alle liegenden Finger. */
async function touchKit(page) {
  const cdp = await page.context().newCDPSession(page);
  const fingers = new Map(); let next = 1;
  const pts = () => [...fingers].map(([id, [x, y]]) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 }));
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts() });
  const t = {
    async down(x, y) { const id = next++; fingers.set(id, [x, y]); await send('touchStart'); return id; },
    async move(id, x, y) { if (!fingers.has(id)) return; fingers.set(id, [x, y]); await send('touchMove'); },
    async up(id) { if (!fingers.delete(id)) return; await send('touchEnd'); },
    async allUp() { fingers.clear(); await send('touchEnd').catch(() => {}); },
    async tap(x, y, ms = 60) { const id = await t.down(x, y); await sleep(ms); await t.up(id); },
    async swipe(x, y, dx, dy, n = 8) { const id = await t.down(x, y); for (let i = 1; i <= n; i++) { await t.move(id, x + dx * i / n, y + dy * i / n); await sleep(16); } await t.up(id); },
    async btn(act, ms = 60) { const r = await page.evaluate(([w, a]) => { const e = document.querySelector(`${w} .glim-touch-btn[data-act="${a}"]`); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [b.x + b.width / 2, b.y + b.height / 2] : null; }, [W, act]); if (!r) throw new Error('Touchfläche fehlt: ' + act); await t.tap(r[0], r[1], ms); return r; },
    async sel(selector) { const l = page.locator(selector).first(); await l.scrollIntoViewIfNeeded({ timeout: 5000 }); const b = await l.boundingBox(); if (!b) throw new Error('nicht sichtbar: ' + selector); await t.tap(b.x + b.width / 2, b.y + b.height / 2); },
  };
  return t;
}
/** Ersetzt page.keyboard durch Berührungen: W → Knüppel, Leertaste → Springen, Q/E/T/F/R/G → Flächen, Ziffern → Leiste. */
function touchPage(page, t) {
  let stick = null, jump = null; const dirs = new Set();
  const D = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  const ACT = { KeyQ: 'use', KeyE: 'inventory', KeyT: 'thread', KeyF: 'suggest', KeyR: 'accept', KeyG: 'gesture', KeyV: 'camera', Escape: 'menu' };
  const base = () => { const v = page.viewportSize(); return [Math.round(v.width * 0.16), Math.round(v.height * 0.62)]; };
  const stickTo = async () => {
    const [x, y] = base(); let dx = 0, dy = 0; for (const c of dirs) { dx += D[c][0]; dy += D[c][1]; }
    if (!dirs.size) { if (stick) { await t.up(stick); stick = null; } return; }
    if (!stick) stick = await t.down(x, y);
    await t.move(stick, x + dx * 28, y + dy * 28); await t.move(stick, x + dx * 60, y + dy * 60);
  };
  const keyboard = {
    async down(c) { if (D[c]) { dirs.add(c); return stickTo(); }
      if (c === 'Space') { const b = await page.locator(`${W} .glim-touch-btn[data-act="jump"]`).boundingBox(); if (!jump) jump = await t.down(b.x + b.width / 2, b.y + b.height / 2); return; }
      return keyboard.press(c); },
    async up(c) { if (D[c]) { dirs.delete(c); return stickTo(); } if (c === 'Space' && jump) { await t.up(jump); jump = null; } },
    async press(c) {
      if (/^Digit\d$/.test(c)) { const s = page.locator(`${W} .glim-hud-bar [data-slot="${Number(c.slice(5)) - 1}"]`); const b = await s.boundingBox().catch(() => null); if (!b) throw new Error('Leistenplatz nicht gefunden'); return t.tap(b.x + b.width / 2, b.y + b.height / 2); }
      if (c === 'KeyJ') { throw new Error('Tagebuch am Tablet: eigener Weg'); }
      if (c === 'Escape') { const open = await page.evaluate((w) => { const p = [...document.querySelectorAll(`${w} [data-view][data-open="true"]`)].at(-1); const b = p?.querySelector('[data-act="close"],[data-act="done"],[data-key="close"]'); if (!b) return null; const r = b.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, W); if (open) return t.tap(...open); }
      if (ACT[c]) return t.btn(ACT[c]);
      throw new Error('keine Touch-Entsprechung für ' + c);
    },
    type: (s) => page.keyboard.type(s),
  };
  const wrapLoc = (l) => new Proxy(l, { get: (o, k) => k === 'click' ? (opt) => o.tap(opt) : k === 'first' || k === 'last' || k === 'nth' || k === 'locator' || k === 'filter' ? (...a) => wrapLoc(o[k](...a)) : typeof o[k] === 'function' ? o[k].bind(o) : o[k] });
  return new Proxy(page, { get: (o, k) => k === 'keyboard' ? keyboard : k === 'click' ? (s, opt) => o.locator(s).first().tap(opt) : k === 'locator' ? (...a) => wrapLoc(o.locator(...a)) : typeof o[k] === 'function' ? o[k].bind(o) : o[k] });
}
// ---------- Profile ----------
const G = globalThis;
G.logs = [];
const logFile = path.join(DIR, 'konsole.log');
async function open(name, touch) {
  const p = await lib.openProfile('sp2-' + name, { fresh: fresh && !G['opened' + name], width: touch ? 1180 : 1280, height: touch ? 820 : 800, hasTouch: touch, tag: name.toUpperCase() + ': ' });
  G['opened' + name] = true;
  const push = p.logs.push.bind(p.logs);
  p.logs.push = (...l) => { for (const x of l) fs.appendFileSync(logFile, new Date().toISOString().slice(11, 19) + ' ' + x + '\n'); return push(...l); };
  p.raw = p.page; p.name = name;
  if (touch) { p.t = await touchKit(p.page); p.page = touchPage(p.raw, p.t); }
  return p;
}
G.reopen = async (name) => { const P = name.toUpperCase(); if (G[P]) await G[P].close(); G[P] = await open(name, name === 'b'); return 'offen'; };
Object.assign(G, { fs, path, lib, L, H2, H6, HQ, DIR, TMP, W, sleep, dbg: L.dbg, ses: L.ses, until: L.until });
await G.reopen('a'); await G.reopen('b');
let n = 200 + fs.readdirSync(TMP).length;
if (fs.existsSync(path.join(DIR, 'hilfen.js'))) (0, eval)('var G=globalThis;' + fs.readFileSync(path.join(DIR, 'hilfen.js'), 'utf8'));
/** Bild in den Zwischenordner; behalten mit keep(name). */
G.shot = async (p, name) => { const f = path.join(TMP, (name || `s${String(++n).padStart(4, '0')}-${p.name}`) + '.jpg'); await p.raw.screenshot({ path: f, type: 'jpeg', quality: 70 }); G.lastShot = f; return f; };
G.keep = (from, name) => { const f = path.join(DIR, 'bilder', name + '.jpg'); fs.copyFileSync(from, f); return f; };
const AsyncFunction = (async () => {}).constructor;
http.createServer((req, res) => {
  let body = ''; req.on('data', (c) => { body += c; }); req.on('end', async () => {
    const out = []; const say = (...a) => out.push(a.map((v) => typeof v === 'string' ? v : JSON.stringify(v)).join(' '));
    try { const r = await new AsyncFunction('say', body)(say); if (r !== undefined) say(r); } catch (e) { say('FEHLER ' + (e.stack || e).toString().slice(0, 900)); }
    res.end(out.join('\n') + '\n');
  });
}).listen(8063, '127.0.0.1', () => console.log('Treiber bereit auf 8063'));
process.on('unhandledRejection', (e) => console.log('unbehandelt', String(e).slice(0, 300)));
