// Codetausch und Aussetzer über zwei nachgebildete Router (Korrekturen N1 und N4, Teilstück aus P1):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-router.mjs
// Zwei Kontexte auf einem Rechner erreichen sich sonst direkt. Hier lässt jeder Router wie zu Hause nur herein, was von innen angefragt
// wurde (tests/router.mjs). Alle Wartezeiten laufen nebeneinander, der Lauf dauert etwa sechs Minuten.
//   Teil 1  createPeer in Chromium und, wenn Playwright ihn hat, Firefox: 5, 20, 90 und 300 s zwischen Antwortcode und Einlösen.
//   Teil 2  einmal ganz durch Store und Lobby: Codes über „Code kopieren“ und „Einfügen“, 90 s Pause, der Gast spielt am Touch-Gerät. Danach fällt die
//           Leitung 10 s aus (die Partie läuft ohne neue Codes weiter) und dann 150 s (beide stehen vor neuen Codes).
//   Teil 3  createPeer mit laufender Verbindung: Ausfall von 5, 10, 20, 30, 60 und 100 s. Danach muss jede Nachricht der Reihe nach ankommen.
//           Firefox schließt die Verbindung bei längeren Ausfällen selbst, ab 30 s hält das Tor dort nur fest, was geschah.
//
// Umgebung:
//   GLIMMER_WARTEN=5,20      andere Wartezeiten für Teil 1 · GLIMMER_AUSFALL=5,10  andere Ausfälle für Teil 3 · GLIMMER_TEIL=1, 2 oder 3  nur dieser Teil
//   GLIMMER_GEGENPROBE=ohne  Gegenprobe: derselbe Code ohne Nachschub · GLIMMER_GEGENPROBE=<Commit>  net/peer.js aus diesem Commit.
//                            Beides muss rot enden, sonst prüft das Tor das Falsche.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, playwright, runDir, tally, closeAll, desktop, storeInstall, sleep } from '../lib.mjs';
import { createRouter } from '../router.mjs';
import { dbg, sameLive, ses } from './1i-licht-mess.mjs';
import { asPlayer, hit, press, view } from './echt.mjs';

const DELAYS = (process.env.GLIMMER_WARTEN || '5,20,90,300').split(',').map(Number);
const CUTS = (process.env.GLIMMER_AUSFALL || '5,10,20,30,60,100').split(',').map(Number);
const PART = process.env.GLIMMER_TEIL || '';
const COUNTER = process.env.GLIMMER_GEGENPROBE || '';
const PAUSE = 90;                                    // Sekunden zwischen Antwortcode und Einlösen in Teil 2
const WIN = '.win[data-app="glimmer"]';
const PEER = 'assets/js/os/store/apps/glimmer/net/peer.js';

await assertServer();
const run = runDir('echt-router', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally(), J = JSON.stringify;
const logs = [];
const metrics = { gegenprobe: COUNTER || null, teil1: {}, teil2: null, teil3: {} };

// ---------- Gegenprobe ----------
let otherPeer = null;
if (COUNTER === 'ohne') {
  const src = fs.readFileSync(path.join(ROOT, PEER), 'utf8');
  otherPeer = src.replace('feed: 5000 }', 'feed: 1e9 }');           // der Zeitgeber kommt in keinem Lauf an die Reihe
  if (otherPeer === src) throw new Error('Gegenprobe: Frist „feed“ nicht gefunden');
} else if (COUNTER) otherPeer = execFileSync('git', ['show', `${COUNTER}:${PEER}`], { cwd: ROOT, encoding: 'utf8' });
const swapPeer = (ctx) => (otherPeer ? ctx.route('**/glimmer/net/peer.js', (r) => r.fulfill({ contentType: 'text/javascript', body: otherPeer })) : null);

// ---------- Teil 1 · createPeer ----------
async function twoPages(browser, kind) {
  return Promise.all(['Gastgeberin', 'Gast'].map(async (name) => {
    const ctx = await browser.newContext();
    await swapPeer(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => logs.push(`${kind} ${name}: pageerror: ${e.message}`));
    await page.goto(`${BASE}/404.html`);
    await page.evaluate(async () => {
      const Real = window.RTCPeerConnection;                         // zeigt, was der Browser selbst über die Verbindung sagt
      window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); window.lastPc = this; } };
      const { createPeer } = await import('/assets/js/os/store/apps/glimmer/net/peer.js');
      window.lab = {};
      window.mk = (key) => {
        const t0 = performance.now();
        const x = lab[key] = { log: [], got: [] };
        const at = () => ((performance.now() - t0) / 1000).toFixed(1);
        x.pcs = [];
        x.peer = createPeer({ onMessage: (ch, m) => x.got.push(m.text ?? m.n), onState: (s, i) => {
          x.log.push(`${at()}:${s}${i?.code || i?.reason ? `(${i.code || i.reason})` : ''}`);
          if (s === 'inviting' || s === 'joining') lastPc.addEventListener('connectionstatechange', (e) => x.pcs.push(`${at()}:${e.target.connectionState}`));
        } });
        return x.peer;
      };
    });
    return page;
  }));
}
async function peers(browser, kind) {
  const pages = await twoPages(browser, kind), [host, guest] = pages;
  await Promise.all(DELAYS.map(async (d) => {
    const name = `${kind}, ${d} s Wartezeit`;
    let router = null;
    try {
      router = await createRouter();
      const invite = await router.invite(await host.evaluate((k) => mk(k).createInvite(), d));
      const answer = await router.answer(await guest.evaluate(([k, c]) => mk(k).join(c), [d, invite]));
      await sleep(d * 1000);
      const t0 = Date.now();
      const result = await host.evaluate(([k, c]) => lab[k].peer.acceptAnswer(c).then(() => 'verbunden', (e) => e.code), [d, answer]);
      const ms = Date.now() - t0;
      // Offen heißt: Auf beiden Seiten kommt an, was die andere schickt.
      const talk = result === 'verbunden' && await Promise.all([[host, guest], [guest, host]].map(async ([from, to]) => {
        await to.waitForFunction((k) => lab[k].peer.state === 'open', d, { timeout: 5000 }).catch(() => {});
        await from.evaluate((k) => lab[k].peer.send('reliable', { text: 'hallo' }), d);
        return to.waitForFunction((k) => lab[k].got.includes('hallo'), d, { timeout: 5000 }).then(() => true, () => false);
      }));
      const course = await Promise.all(pages.map((p) => p.evaluate((k) => lab[k].log.join(' '), d)));
      metrics.teil1[`${kind}-${d}`] = { result, ms, pakete: router.stats, gastgeberin: course[0], gast: course[1] };
      t.check(`${name}: verbunden, Nachrichten kommen in beide Richtungen an`, talk && talk.every(Boolean), `${result} nach ${ms} ms · Gast ${course[1]}`);
      await Promise.all(pages.map((p) => p.evaluate((k) => lab[k].peer.close(), d)));
      await sleep(400);
    } catch (err) { t.check(name, false, String(err?.message || err).split('\n')[0]); } finally { router?.close(); }
  }));
}

// ---------- Teil 3 · Aussetzer der laufenden Verbindung ----------
async function outages(browser, kind) {
  const pages = await twoPages(browser, kind), [host, guest] = pages;
  await Promise.all(CUTS.map(async (d) => {
    const name = `${kind}, ${d} s Ausfall`;
    const each = (fn, arg = d) => Promise.all(pages.map((p) => p.evaluate(fn, arg)));
    let router = null;
    try {
      router = await createRouter();
      const invite = await router.invite(await host.evaluate((k) => mk(k).createInvite(), d));
      const answer = await router.answer(await guest.evaluate(([k, c]) => mk(k).join(c), [d, invite]));
      await host.evaluate(([k, c]) => lab[k].peer.acceptAnswer(c), [d, answer]);
      await guest.waitForFunction((k) => lab[k].peer.state === 'open', d, { timeout: 5000 });
      await each((k) => { const x = lab[k]; let n = 0; x.sent = () => n; x.timer = setInterval(() => { if (x.peer.send('reliable', { n })) n += 1; }, 100); });
      await sleep(1500);
      router.cut(true);
      await sleep(d * 1000);
      const before = await each((k) => ({ n: lab[k].got.length, state: lab[k].peer.state }));
      router.cut(false);
      const t0 = Date.now();
      const back = await Promise.all(pages.map((p, i) => p.waitForFunction(([k, n]) => lab[k].got.length > n, [d, before[i].n], { timeout: 25000, polling: 50 }).then(() => Date.now() - t0, () => null)));
      await each((k) => clearInterval(lab[k].timer));
      await sleep(1500);
      const sent = await each((k) => lab[k].sent());
      const after = await each((k) => ({ state: lab[k].peer.state, n: lab[k].got.length, reihe: lab[k].got.every((v, i) => v === i), log: lab[k].log.join(' '), browser: lab[k].pcs.join(' ') }));
      const whole = after.every((x, i) => x.state === 'open' && x.reihe && x.n === sent[1 - i]);
      metrics.teil3[`${kind}-${d}`] = { geheilt: whole, nachMs: back, gesendet: sent, gastgeberin: after[0], gast: after[1] };
      const extra = `${back.map((ms) => ms ?? 'nie').join(' / ')} ms · ${after.map((x) => `${x.n}`).join(' / ')} Nachrichten · Browser ${after[0].browser}`;
      if (kind === 'Firefox' && d >= 30) t.note(`${name}: ${whole ? 'geheilt' : 'nicht geheilt'} — ${extra} · ${after[0].log}`);
      else t.check(`${name}: heilt von selbst, jede Nachricht kommt der Reihe nach an`, whole && back.every((ms) => ms !== null), whole ? extra : `${extra} · ${J(after)}`);
      await each((k) => lab[k].peer.close());
      await sleep(400);
    } catch (err) { t.check(name, false, String(err?.message || err).split('\n')[0]); } finally { router?.close(); }
  }));
}
async function firefox() {
  const kind = (await playwright()).firefox;
  if (!fs.existsSync(kind.executablePath())) { t.note('Firefox fehlt auf diesem Rechner, die Teile 1 und 3 laufen nur in Chromium.'); return null; }
  return kind.launch({ headless: true, firefoxUserPrefs: { 'media.peerconnection.ice.obfuscate_host_addresses': false } });
}

// ---------- Teil 2 · Store und Lobby ----------
const area = (f) => `${WIN} .glim-lobby textarea[data-field="${f}"]`;
const inLobby = (act) => `${WIN} .glim-lobby button[data-act="${act}"]`;
const stateIs = (p, want, timeout) => p.page.waitForFunction(([w, s]) => document.querySelector(`${w} .glim`)?.dataset.state === s, [WIN, want], { timeout }).then(() => true, () => false);
const left = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim-lobby [data-until]:not([hidden])`)?.textContent ?? null, WIN);
const minutes = (text) => Number(/^Gilt noch (\d+) Minuten\.$/.exec(text || '')?.[1] ?? NaN);
async function copied(p, field) {
  await p.page.waitForFunction((sel) => /=\s*$/.test(document.querySelector(sel)?.value || ''), area(field), { timeout: 20000 });
  await p.page.locator(inLobby('copy')).click();
  await p.page.locator(inLobby('copy'), { hasText: 'Kopiert' }).waitFor({ timeout: 5000 });
  return p.page.evaluate(() => navigator.clipboard.readText());
}
async function pasted(p, code) {
  await p.page.evaluate((c) => navigator.clipboard.writeText(c), code);
  await p.page.locator(inLobby('paste')).click();
}
const head = (p) => p.page.evaluate((w) => document.querySelector(`${w} .glim`)._glimmer.session.net?.head ?? null, WIN);

/** Text und Knöpfe der Tafel, null ohne Tafel. */
const card = (p) => p.page.evaluate((w) => { const el = document.querySelector(`${w} .glim-panel`); return el && { text: el.querySelector('p')?.textContent ?? '', knoepfe: [...el.querySelectorAll('button')].map((b) => b.textContent) }; }, WIN);
async function dropouts(A, B, router) {
  const two = [A, B], both = (fn) => Promise.all(two.map(fn));
  await both((p) => ses(p, (s) => { window.__peer = s.net.peer; }));
  const clock = () => both((p) => dbg(p, (d) => d.tick()));
  // 10 s: In den ersten Sekunden handeln beide noch, das muss danach auf beiden Geräten stehen: Sie tauschen im Inventar zwei Plätze der Leiste
  const place = (n) => `${WIN} [data-view="inventory"][data-open="true"] [data-act="slot"][data-slot="${n}"]`;
  await both(async (p) => { await press(p, 'inventory'); await view(p, 'inventory', 5000); });
  const want = await both((p) => dbg(p, (d) => { const [a, b, ...rest] = d.bar(); return [b, a, ...rest]; }));
  router.cut(true);
  const t0 = Date.now();
  await both(async (p) => { await hit(p, place(0)); await hit(p, place(1)); await hit(p, `${WIN} [data-view="inventory"] [data-act="done"]`); });
  const held = await both((p) => stateIs(p, 'paused', 9500));
  const heldMs = Date.now() - t0;
  const cards = await both(card), c0 = await clock();
  await A.shot(path.join(run.dir, 'ausfall-tafel.png'));
  await sleep(Math.max(0, 10000 - (Date.now() - t0)));
  const c1 = await clock();
  t.check('10 s Ausfall: beide zeigen die Tafel, die Uhren stehen', held.every(Boolean) && cards.every((c) => c?.text === 'Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun.' && c.knoepfe[0] === 'Neu verbinden') && J(c0) === J(c1), `nach ${heldMs} ms · ${J(cards)}`);
  router.cut(false);
  const t1 = Date.now();
  const on = await both((p) => stateIs(p, 'playing', 20000));
  const healMs = Date.now() - t1;
  const live = await sameLive(A, B, 10000);
  const kept = await both((p) => ses(p, (s) => s.net.peer === window.__peer && !document.querySelector('.win[data-app="glimmer"] .glim-panel')));
  t.check('10 s Ausfall: danach läuft die Partie ohne neue Codes weiter', on.every(Boolean) && kept.every(Boolean), `nach ${healMs} ms`);
  t.check('10 s Ausfall: gleiche Fingerabdrücke', !!live, J(live));
  const bars = await both((p) => dbg(p, (d) => d.bar()));
  t.check('10 s Ausfall: Was beide währenddessen taten, gilt', J(bars) === J(want));
  const c2 = await clock();
  await sleep(1500);
  t.check('10 s Ausfall: beide Uhren laufen wieder', (await clock()).every((x, i) => x > c2[i] + 10));

  // 150 s: Die Nachfrist läuft ab, beide stehen vor neuen Codes
  router.cut(true);
  const t2 = Date.now();
  const ends = await both(async (p, i) => {
    const label = i ? 'Erneut beitreten' : 'Neue Einladung';
    await p.page.waitForFunction(([w, l]) => document.querySelector(`${w} .glim-panel button`)?.textContent === l, [WIN, label], { timeout: 150000 }).catch(() => {});
    return Date.now() - t2;
  });
  await sleep(Math.max(0, 150000 - (Date.now() - t2)));
  const last = await both(card);
  t.check('150 s Ausfall: beide stehen bei „Neue Einladung“ und „Erneut beitreten“', last[0]?.knoepfe[0] === 'Neue Einladung' && last[1]?.knoepfe[0] === 'Erneut beitreten', `nach ${ends.map((ms) => Math.round(ms / 1000)).join(' / ')} s · ${J(last)}`);
  await A.shot(path.join(run.dir, 'ausfall-zu-lang.png'));
  router.cut(false);
  metrics.teil2.ausfall = { tafelNachMs: heldMs, heiltNachMs: healMs, endeNachMs: ends };
}

async function lobby(browser) {
  const router = await createRouter();
  const A = await asPlayer(await openContext(browser, { tag: 'A: ' }), { name: 'A' });
  const B = await asPlayer(await openContext(browser, { tag: 'B: ', width: 1180, height: 820, hasTouch: true }), { name: 'B', touch: true });
  try {
    await Promise.all([swapPeer(A.ctx), swapPeer(B.ctx)]);
    await Promise.all([A, B].map(async (p) => { await desktop(p.page); await storeInstall(p.page); }));
    await A.page.locator(`${WIN} [data-way="open"]`).click();
    await A.page.locator(`${WIN} [data-field="world-name"]`).fill('Zwei Anschlüsse');
    await A.page.locator(`${WIN} [data-act="create"]`).click();
    await B.page.locator(`${WIN} [data-way="join"]`).click();
    const invite = await router.invite(await copied(A, 'invite'));
    await pasted(B, invite);
    const answer = await router.answer(await copied(B, 'answer'));
    const before = [await left(A), await left(B)];
    t.check('Lobby: beide zeigen die Restzeit unter dem eigenen Code', before.every((x) => minutes(x) === 14), before.join(' · '));
    const inView = await B.page.evaluate((w) => {
      const r = document.querySelector(`${w} .glim-lobby [data-until]`).getBoundingClientRect(), f = document.querySelector(`${w} .glim`).getBoundingClientRect();
      return r.height > 0 && r.top >= f.top && r.bottom <= f.bottom;
    }, WIN);
    t.check('Lobby: Beim Gast am Tablet steht die Restzeit ohne Scrollen im Fenster', inView);
    await sleep(PAUSE * 1000);
    const after = [await left(A), await left(B)];
    t.check(`Lobby: nach ${PAUSE} s ist die Restzeit gesunken, beide warten noch`, after.every((x) => minutes(x) === 13), after.join(' · '));
    await Promise.all([A.shot(path.join(run.dir, 'lobby-gastgeberin-wartet.png')), B.shot(path.join(run.dir, 'lobby-gast-wartet.png'))]);
    const t0 = Date.now();
    await pasted(A, answer);
    const ok = await Promise.all([stateIs(A, 'playing', 30000), stateIs(B, 'playing', 30000)]);
    const heads = await Promise.all([head(A), head(B)]);
    metrics.teil2 = { ms: Date.now() - t0, vorher: before, nachher: after, pakete: router.stats };
    t.check(`Lobby: Codes über die Zwischenablage, ${PAUSE} s Pause, danach spielen beide`, ok.every(Boolean), `${ok.join('/')} nach ${metrics.teil2.ms} ms`);
    t.check('Lobby: beide haben denselben Stand', !!heads[0]?.hash && heads[0].hash === heads[1]?.hash, heads.map((x) => x?.hash?.slice(0, 12)).join(' · '));
    if (ok.every(Boolean)) await dropouts(A, B, router);
  } catch (err) { t.check('Lobby: Ablauf ohne Ausnahme', false, String(err?.message || err).split('\n').slice(0, 2).join(' | ')); } finally {
    logs.push(...A.logs, ...B.logs);
    await Promise.all([A.close(), B.close()]);
    router.close();
  }
}

const started = Date.now();
if (COUNTER) t.note(`GEGENPROBE (${COUNTER}): Dieser Lauf muss rot sein.`);
const chromium = await launch();
const fox = PART === '2' ? null : await firefox();
const part = (nr, fn) => (!PART || PART === nr ? fn() : null);
await Promise.all([
  part('1', () => peers(chromium, 'Chromium')),
  part('1', () => fox && peers(fox, 'Firefox')),
  part('2', () => lobby(chromium)),
  part('3', () => outages(chromium, 'Chromium')),
  part('3', () => fox && outages(fox, 'Firefox')),
]);
metrics.sekunden = Math.round((Date.now() - started) / 1000);
metrics.browser = { chromium: chromium.version(), firefox: fox?.version() ?? null };
await Promise.all([closeAll(chromium), fox && closeAll(fox)]);

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `Aufruf: ${COUNTER ? `GLIMMER_GEGENPROBE=${COUNTER} ` : ''}GLIMMER_URL=${BASE} node plan/glimmertal/tests/browser/echt-router.mjs\nArbeitskopie: ${WHERE}\nNode ${process.version}\n\n${t.lines.join('\n')}\n`);
console.log(`Lauf ${run.id}: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
