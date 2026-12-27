// lib.mjs — gemeinsamer Unterbau der Glimmertal-Prüfungen: Serveradresse, stumme Browserkontexte, getrennte Profile,
// Fehlerprotokoll, Berichtsordner. Aufrufe und Voraussetzungen: README.md in diesem Ordner.
//
// Umgebung:
//   GLIMMER_ROOT   Wurzel der Arbeitskopie, deren Code geprüft wird (Vorgabe: die Kopie, in der diese Datei liegt)
//   GLIMMER_URL    Adresse des lokalen Servers, der genau diese Arbeitskopie ausliefert (Vorgabe http://127.0.0.1:8000)
//   GLIMMER_PLAYWRIGHT  Ordner eines installierten playwright-Pakets, falls tests/node_modules fehlt
//   GLIMMER_SZENEN Szenen in Prüfungen des übrigen Spiels: leer = aus (Vorgabe) · 1 = an, der Lotse überspringt sie für beide ·
//                  ganz = an, der Lotse spielt sie durch. Beides für jedes Tor, ohne es zu ändern (technik.md 17.10)
//   HEADED=1       Browser sichtbar starten · GLIMMER_TON=1 Ton einschalten (nur auf ausdrücklichen Wunsch)
//
// Playwright wird erst in launch()/openProfile() geladen – reine Node-Prüfungen können die übrigen Helfer ohne Installation nutzen.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const DIR = import.meta.dirname;
export const ROOT = path.resolve(process.env.GLIMMER_ROOT || path.join(DIR, '../../..'));
export const BASE = (process.env.GLIMMER_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const APPS = path.join(ROOT, 'assets/js/os/store/apps');
export const PLAN = path.join(ROOT, 'plan/glimmertal');
/** Arbeitskopie für Protokolle: ohne den Heimatordner, damit eingecheckte Berichte keinen Kontonamen tragen. */
export const WHERE = ROOT.startsWith(os.homedir()) ? `~${ROOT.slice(os.homedir().length)}` : ROOT;
/** Meldung für Protokolle: Pfade ab dem Projektordner, auch in Fehlerspuren (file://…), sonst ab ~. */
export const short = (text) => [ROOT, path.resolve(DIR, '../../..')].sort((a, b) => b.length - a.length)
  .reduce((s, root) => s.replaceAll(`file://${root}/`, '').replaceAll(`${root}/`, ''), text).replaceAll(os.homedir(), '~');
export const TON = process.env.GLIMMER_TON === '1';
export const GPU = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Adresse eines Moduls der App für import() in Node: mod('glimmer/versions.js') */
export const mod = (rel) => pathToFileURL(path.join(APPS, rel)).href;

// ---------- Paketbestand ----------
/** Alle ausgelieferten Dateien unter store/apps/glimmer/ (relativ zu store/apps/, sortiert) – so müssen sie in `parts` stehen. */
export function shippedParts() {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.')) continue;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full); else out.push(path.relative(APPS, full).split(path.sep).join('/'));
    }
  };
  const top = path.join(APPS, 'glimmer');
  if (fs.existsSync(top)) walk(top);
  return out.sort();
}
/** Der Katalogeintrag der App aus catalog/spiele.js dieser Arbeitskopie. */
export async function catalogEntry(id = 'glimmer') {
  const list = (await import(pathToFileURL(path.join(ROOT, 'assets/js/os/store/catalog/spiele.js')).href)).default;
  return list.find((e) => e.id === id) || null;
}

// ---------- Berichte ----------
/** Legt den Ordner eines Laufs an: berichte/<paket>/<JJJJ-MM-TT-NN>/ (NN zählt je Tag hoch) → { dir, id } */
export function runDir(paket, day = new Date().toISOString().slice(0, 10)) {
  const base = path.join(PLAN, 'berichte', paket.toLowerCase());
  fs.mkdirSync(base, { recursive: true });
  const taken = fs.readdirSync(base).filter((n) => n.startsWith(`${day}-`)).map((n) => Number(n.slice(day.length + 1))).filter(Number.isFinite);
  const id = `${day}-${String((taken.length ? Math.max(...taken) : 0) + 1).padStart(2, '0')}`;
  const dir = path.join(base, id);
  fs.mkdirSync(dir, { recursive: true });
  return { dir, id };
}

/** Zähler für Prüfungen: const t = tally(); t.check('Name', bedingung, 'Zusatz'); … process.exit(t.done(logs) ? 1 : 0) */
export function tally(prefix = '') {
  let ok = 0;
  let fail = 0;
  const lines = [];
  const say = (text) => { const line = short(text); lines.push(line); console.log(line); };
  return {
    lines,
    check(name, cond, extra = '') { if (cond) ok += 1; else fail += 1; say(`${cond ? 'OK  ' : 'FAIL'} ${prefix}${name}${extra ? ` — ${extra}` : ''}`); return !!cond; },
    note(text) { say(`     ${prefix}${text}`); },
    get ok() { return ok; },
    get failed() { return fail; },
    /** Schließt ab: zählt unerwartete Konsolenmeldungen als Fehler. → Anzahl der Fehler */
    done(logs = [], expected = /WebGL warning|pointer lock|GPU stall due to ReadPixels|Automatic fallback to software WebGL/) {
      const bad = [...new Set(logs)].filter((l) => !expected.test(l));
      say(bad.length ? `--- unerwartete Konsolenmeldungen (${bad.length}) ---\n${bad.slice(0, 15).join('\n')}` : 'Konsole: nichts Unerwartetes');
      say(`== ${prefix}${ok} bestanden, ${fail} fehlgeschlagen${bad.length ? `, ${bad.length} unerwartete Konsolenmeldungen` : ''}`);
      return fail + bad.length;
    },
  };
}

// ---------- Server ----------
/** Prüft, dass unter BASE wirklich diese Arbeitskopie von fableOS ausgeliefert wird. Wirft mit Startanleitung, wenn nicht. */
export async function assertServer() {
  const hint = `\nServer starten (im Hintergrund, genau in dieser Form):\n  python3 -m http.server ${new URL(BASE).port || 80} --bind 127.0.0.1 --directory ${ROOT}\n`;
  let res;
  try { res = await fetch(`${BASE}/assets/js/os/store/apps/glimmer/versions.js`, { cache: 'no-store' }); } catch { throw new Error(`Unter ${BASE} antwortet kein Server.${hint}`); }
  if (!res.ok) throw new Error(`Unter ${BASE} läuft ein Server, aber er liefert nicht diese Arbeitskopie aus (versions.js: ${res.status}).${hint}`);
  const local = fs.readFileSync(path.join(APPS, 'glimmer/versions.js'), 'utf8');
  if ((await res.text()) !== local) throw new Error(`Der Server unter ${BASE} liefert eine andere Arbeitskopie aus als GLIMMER_ROOT (${ROOT}).${hint}`);
}

// ---------- Browser ----------
export async function playwright() {
  const tries = ['playwright'];
  if (process.env.GLIMMER_PLAYWRIGHT) tries.push(pathToFileURL(path.join(process.env.GLIMMER_PLAYWRIGHT, 'index.mjs')).href);
  for (const spec of tries) {
    try { return await import(spec); } catch { /* nächster Versuch */ }
  }
  throw new Error('Playwright fehlt. Einmalig: cd plan/glimmertal/tests && npm ci   (siehe README.md)');
}

/** Stummschalten in der Seite: alles, was an den Ausgang eines AudioContext geht, läuft über einen Pegel 0. */
export const MUTE = () => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || window.__glimMute) return;
  window.__glimMute = true;
  const conn = AudioNode.prototype.connect;
  const sinks = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...rest) {
    const c = this.context;
    if (dest && c && dest === c.destination && !(typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext)) {
      let g = sinks.get(c);
      if (!g) { g = c.createGain(); g.gain.value = 0; conn.call(g, c.destination); sinks.set(c, g); }
      return conn.call(this, g, ...rest);
    }
    return conn.call(this, dest, ...rest);
  };
};
/** Überspringt Einrichtung und Startbild von fableOS (nur beim ersten Start eines Profils). */
const INIT = ({ scenes, hints }) => {
  try {
    if (!localStorage.getItem('fableos.settings')) localStorage.setItem('fableos.settings', JSON.stringify({ firstRun: false, saverAfter: 0 }));
    sessionStorage.setItem('fableos.booted', '1');
    // Die Tore des übrigen Spiels laufen ohne Szenen (technik.md 17.10). Das Szenentor öffnet seine Kontexte mit scenes: true,
    // GLIMMER_SZENEN schaltet sie für jedes Tor ein, dann bedient der Lotse sie.
    if (scenes) localStorage.removeItem('glimmer.scenes'); else localStorage.setItem('glimmer.scenes', JSON.stringify('aus'));
    // Hinweise zur Bedienung und der Figuren-Editor beim ersten Betreten gehören dem Neuling: Nur Kontexte mit hints: true zeigen sie
    if (!hints) localStorage.setItem('glimmer.hilfe', JSON.stringify({ v: 1, off: true }));
    // Die Karte am Kapitelende bleibt stehen, bis jemand sie schließt (Korrekturen G7). Prüfungen ohne Hinweise schließen sie wie eine Spielerin über „Weiter“
    if (!hints) setInterval(() => document.querySelector('.win[data-app="glimmer"] [data-view="chapter"] [data-act="close"]')?.click(), 100);
  } catch { /* egal */ }
};

// ---------- Szenenlotse ----------
const LOTSE = process.env.GLIMMER_SZENEN || '';
if (!['', '1', 'ganz'].includes(LOTSE)) throw new Error('GLIMMER_SZENEN: 1 (überspringen) oder ganz (durchspielen)');
/** Richtige Antwort je Entscheidung: { '<szene>|<abschnitt>': antwort } */
async function rightAnswers() {
  const [{ allScenes }, { STORY_CHAPTERS }] = await Promise.all([import(mod('glimmer/scene/list.js')), import(mod('glimmer/content/catalog.js'))]);
  return Object.fromEntries(allScenes().flatMap((s) => s.beats.flatMap((b, i) => (b.choice ? [[`${s.id}|${i}`, STORY_CHAPTERS[b.choice.chapter].steps.find((x) => x.id === b.choice.step).encounter.answer]] : []))));
}
/**
 * Bedient Szenen in der Seite wie eine Spielerin, über ihre Knöpfe: überspringt sie oder spielt sie ganz. Eine übersprungene Entscheidung
 * bleibt offen, die Prüfung trifft sie wie bisher im Tagebuch. Er läuft in jeder Seite für sich, zusammen stimmen also beide zu.
 * Danach stellt er her, was die Szene beendet hat: gedrückte Tasten (Laufwege der Prüfungen) und das offene Tagebuch. Braucht die
 * Prüfung es nicht mehr, schließt patient() es vor ihrer nächsten Taste. window.__lotse zählt mit:
 * { scenes: [kennung…], calm: Zeitpunkt, seit dem weder Szene noch Kapitelschritt etwas ändert }
 */
const PILOT = ({ whole, answers }) => {
  const log = window.__lotse = { scenes: [], calm: 0 }, down = new Map();
  let run = null, story = '', book = false;
  const send = (code, key) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code, key, bubbles: true, cancelable: true }));
  addEventListener('keydown', (e) => { if (e.isTrusted) down.set(e.code, e.key); }, true);
  addEventListener('keyup', (e) => { down.delete(e.code); }, true);
  setInterval(() => {
    const d = document.querySelector('.win[data-app="glimmer"] .glim')?._glimmer?.session?.play?.debug;
    if (!d?.film) return;
    const { live, main } = d.film(), now = performance.now(), el = document.querySelector('.win[data-app="glimmer"] .glim-scene');
    const key = JSON.stringify(Object.values(d.records().story ?? {}).map((c) => c.step));
    if (key !== story) { story = key; log.calm = now; }
    if (!live && !main) {
      if (run !== null) { run = null; if (book) { send('KeyJ', 'j'); log.book = true; } for (const [code, k] of down) send(code, k); }
      book = !!document.querySelector('.win[data-app="glimmer"] [data-view="journal"][data-open="true"]');
      return;
    }
    log.calm = now;
    if (!live || !el || live.view) return;                 // ein Wiedersehen hat die Prüfung selbst geöffnet
    if (run !== live.run) { run = live.run; log.scenes.push(live.id); console.info(`[lotse] ${live.id}`); }
    if (live.phase !== 'spielt' || live.t < 0.2 || !main) return;
    const press = (sel) => el.querySelector(sel)?.click();
    if (!whole) {
      if (el.dataset.quiet === 'true') el.click(); else if (!main.skip.includes(d.actorId)) press('[data-act="skip"]');
    } else if (live.beats[live.beat]?.choice && live.full) press(`[data-answer="${answers[`${live.id}|${live.beat}`]}"]`);
    else if (live.stop && !live.mine) press('[data-act="next"]');
  }, 50);
};
/** Wartet vor jeder Taste und nach jedem Warten auf die Seite (etwa auf den Beginn der Partie), bis keine Szene läuft und nach einem Kapitelschritt
 *  auch keine mehr beginnt. Eine angehaltene Partie wartet nicht: Dort ginge auch die Szene nicht weiter. Klicks warten über ihre Frist. */
function patient(page) {
  const limit = page.setDefaultTimeout.bind(page);
  page.setDefaultTimeout = (ms) => limit(Math.max(ms, 60000));
  const watch = page.waitForFunction.bind(page);
  const calm = () => watch(() => (window.__lotse?.calm && performance.now() - window.__lotse.calm > 700) || document.querySelector('.win[data-app="glimmer"] .glim')?.dataset.state !== 'playing', null, { timeout: 120000, polling: 60 }).catch(() => {});
  const tidy = () => page.evaluate(() => {
    if (!window.__lotse?.book) return;
    window.__lotse.book = false;
    document.querySelector('.win[data-app="glimmer"] [data-view="journal"][data-open="true"] [data-key="close"]')?.click();
  }).catch(() => {});
  for (const [device, names] of [[page.keyboard, ['press', 'down', 'type']], [page.mouse, ['click', 'down']]]) {
    for (const name of names) { const plain = device[name].bind(device); device[name] = async (...args) => { await calm(); if (device === page.keyboard) await tidy(); return plain(...args); }; }
  }
  page.waitForFunction = async (...args) => { const out = await watch(...args); await calm(); return out; };
}

/**
 * WebRTC auf einem Rechner: Chromium verbirgt lokale Adressen hinter mDNS-Namen (….local). Löst der Rechner sie nicht auf
 * (kein Multicast, etwa in einer Sandbox oder hinter manchem VPN), finden zwei Profile nicht zueinander, obwohl das Spiel
 * stimmt: Schon zwei Verbindungen in einer Seite bleiben dann im Zustand „new“. Die Prüfungen arbeiten deshalb mit den
 * echten lokalen Adressen. GLIMMER_MDNS=1 lässt Chromiums Vorgabe stehen.
 */
const RTC = process.env.GLIMMER_MDNS ? [] : ['--disable-features=WebRtcHideLocalIpsWithMdns'];
const launchArgs = (extra = []) => [...GPU, ...RTC, ...(TON ? [] : ['--mute-audio']), ...extra];

/** Startet Chromium (stumm, mit WebGL 2 auch ohne Fenster). Jeder newContext() hat einen eigenen, leeren Speicher. */
export async function launch({ headless = !process.env.HEADED, args = [] } = {}) {
  const { chromium } = await playwright();
  return chromium.launch({ executablePath: chromium.executablePath(), headless, args: launchArgs(args) });
}

function watch(page, logs, tag) {
  page.on('console', (m) => { if (m.text().startsWith('[lotse]')) console.log(`     ${tag}Szene ${m.text().slice(8)}`); if (m.type() === 'error' || m.type() === 'warning') logs.push(`${tag}${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`${tag}pageerror: ${e.message}\n${(e.stack || '').split('\n').slice(0, 4).join('\n')}`));
}
async function prepare(ctx, { init = null, scenes = false, hints = false } = {}) {
  const pilot = !scenes && !!LOTSE;
  await ctx.addInitScript(INIT, { scenes: !!scenes || pilot, hints: !!hints });
  if (pilot) await ctx.addInitScript(PILOT, { whole: LOTSE === 'ganz', answers: await rightAnswers() });
  if (!TON) await ctx.addInitScript(MUTE);
  if (init) await ctx.addInitScript(init);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
}

/**
 * Ein frischer Kontext (leerer Speicher) im gestarteten Browser. → { ctx, page, logs, shot(file), close() }
 * tag kennzeichnet die Konsolenmeldungen dieses Kontexts, z. B. 'A: '.
 */
export async function openContext(browser, { width = 1280, height = 800, hasTouch = false, tag = '', init = null, scenes = false, hints = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch });
  await prepare(ctx, { init, scenes, hints });
  const page = await ctx.newPage();
  if (LOTSE && !scenes) patient(page);
  const logs = [];
  watch(page, logs, tag);
  return { ctx, page, logs, shot: (file) => page.screenshot({ path: file }).catch(() => {}), close: () => ctx.close().catch(() => {}) };
}

/**
 * Ein dauerhaftes Testprofil unter plan/glimmertal/.lokal/profile/<name>/ – für Prüfungen, die den Browser wirklich schließen
 * und wieder öffnen. fresh: true leert das Profil vorher. → { ctx, page, logs, shot(file), close() }
 */
export async function openProfile(name, { fresh = false, width = 1280, height = 800, hasTouch = false, tag = `${name}: `, init = null, scenes = false, hints = false, headless = !process.env.HEADED, args = [] } = {}) {
  const { chromium } = await playwright();
  const dir = path.join(PLAN, '.lokal/profile', name);
  if (fresh) fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await chromium.launchPersistentContext(dir, {
    executablePath: chromium.executablePath(), headless, args: launchArgs(args), viewport: { width, height }, deviceScaleFactor: 1, hasTouch,
  });
  await prepare(ctx, { init, scenes, hints });
  const page = ctx.pages()[0] || await ctx.newPage();
  if (LOTSE && !scenes) patient(page);
  const logs = [];
  watch(page, logs, tag);
  return { ctx, page, logs, shot: (file) => page.screenshot({ path: file }).catch(() => {}), close: () => Promise.race([ctx.close(), sleep(6000)]).catch(() => {}) };
}

/** Schließt den Browser, ohne an einem hängenden Schließen zu scheitern. */
export const closeAll = (browser) => Promise.race([browser.close(), sleep(6000)]).catch(() => {});

// ---------- fableOS bedienen ----------
/** Öffnet den Schreibtisch von fableOS (regulärer Einstieg os.html). */
export async function desktop(page) {
  await page.goto(`${BASE}/os.html?auto=1`);
  await page.waitForSelector('#dock .dock-item', { timeout: 20000 });
  await page.waitForTimeout(400);
}
/** Öffnet eine Store-App direkt, ohne Store (os.html?dev=<id>) – für Paketprüfungen. Der Store-Weg ist storeInstall(). */
export async function devApp(page, id = 'glimmer') {
  await page.goto(`${BASE}/os.html?dev=${id}`);
  await page.waitForSelector(`.win[data-app="${id}"]`, { timeout: 20000 });
  await page.waitForTimeout(300);
}
/**
 * Der Weg einer Spielerin: App Store → Spiele → App → „Laden“ → „Öffnen“. Ist die App schon installiert, wird nur geöffnet.
 * → true, wenn in diesem Aufruf geladen wurde.
 */
export async function storeInstall(page, id = 'glimmer', category = 'Spiele') {
  // Erstes Mal über das Dock; ist der Store schon offen (und vielleicht verdeckt), holt ihn das System nach vorn.
  if (!(await page.$('.win[data-app="store"]'))) await page.click('#dock .dock-item[data-app="store"]');
  else await sysOpen(page, 'store');
  await page.waitForSelector('.win[data-app="store"].is-focused .store-main', { timeout: 10000 });
  await page.click(`.win[data-app="store"] nav button:has(span:text-is("${category}"))`);
  const card = `.win[data-app="store"] .store-card[data-id="${id}"]`;
  await page.waitForSelector(card, { timeout: 10000 });
  const btn = `${card} .store-get`;
  const before = (await page.textContent(btn)).trim();
  const loaded = before !== 'Öffnen';
  if (loaded) {
    await page.click(btn);
    await page.waitForFunction((sel) => document.querySelector(sel)?.textContent.trim() === 'Öffnen', btn, { timeout: 30000 });
  }
  await page.click(btn);
  await page.waitForSelector(`.win[data-app="${id}"]`, { timeout: 15000 });
  await page.waitForTimeout(300);
  return loaded;
}
/** Öffnet eine App wie ein Klick auf ihr Symbol (holt ein offenes Fenster nach vorn). */
export const sysOpen = (page, id) => page.evaluate(async (app) => {
  const { sys } = await import(new URL('assets/js/os/sys.js', document.baseURI).href);
  sys.open(app);
}, id);
/**
 * Nach „Öffnen“ in der Weltliste: Fragt Glimmertal, welche Figur hier spielt (Welt aus einer Datei, Korrektur S6), wählt die Prüfung
 * die Figur auf diesem Platz. Eine Welt mit bekannter Figur geht gleich in die Lobby. → true, wenn gefragt wurde
 */
export async function answerFigure(page, slot = 1, timeout = 15000) {
  const win = '.win[data-app="glimmer"]';
  const ask = `${win} .glim-panel [data-act="figure-${slot}"]`;
  await page.waitForSelector(`${win} .glim-lobby, ${ask}`, { timeout }).catch(() => {});
  if (!await page.$(ask)) return false;
  await page.click(ask);
  return true;
}
/** Schließt alle Fenster einer App über ihren Schließen-Knopf. */
export async function closeApp(page, id = 'glimmer') {
  for (const b of await page.$$(`.win[data-app="${id}"] .wc.close`)) await b.click();
  await page.waitForFunction((app) => !document.querySelector(`.win[data-app="${app}"]`), id, { timeout: 5000 });
}
/** Führt fn(haken, arg) in der Seite aus; haken = _glimmer des offenen Glimmertal-Fensters ({ session, … }). */
export const inApp = (page, fn, arg) => page.evaluate(([src, a]) => {
  const el = document.querySelector('.win[data-app="glimmer"] .glim');
  return new Function('x', 'arg', `return (${src})(x, arg)`)(el?._glimmer || null, a);
}, [fn.toString(), arg]);
/** Zugriff auf die Registry der Seite (dasselbe Modul wie im System): fn(registry, arg) */
export const inRegistry = (page, fn, arg) => page.evaluate(async ([src, a]) => {
  const { registry } = await import(new URL('assets/js/os/registry.js', document.baseURI).href);
  return new Function('registry', 'arg', `return (${src})(registry, arg)`)(registry, a);
}, [fn.toString(), arg]);
