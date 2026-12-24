// d1.mjs — Glimmertal D1: Der Ton kommt nach Unterbrechungen zurück und schweigt in Pause und Hintergrund. Zwei frische Store-Profile
// mit echter Verbindung, stumm.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8106 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d1.mjs
//
// Geprüft: ein einziger AudioContext, erst nach der ersten Eingabe · ctx.suspend() von außen, danach holt ihn Taste, Tipp (Touch) und
// Rückkehr zurück · Hintergrund hält an, ohne dass sich Klänge stauen · Pause: Musik, Regen und Wasser verstummen und kommen wieder,
// keep lässt sie laufen · Verbindungsverlust und neuer Beitritt über die Lobby · Partie verlassen schließt den Kontext.
//
// Der Pegel stammt aus einem Messknoten vor der Stummschaltung aus lib.mjs, an die Lautsprecher gelangt nichts. Grenzen: Playwright
// verdeckt keine Seite wirklich, document.hidden und visibilitychange stellt die Prüfung selbst. 'interrupted' gibt es nur auf iOS
// (Ersatzkontext in unit/d1). Uhr vorgestellt bis zu einem Regentag (Prüfhilfe).
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, assertServer, closeAll, desktop, launch, mod, openContext, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, newWorld, ses, stateIs, until, walkTo, way } from './1i-licht-mess.mjs';

const { tickAt } = await import(mod('glimmer/sim/clock.js'));
await assertServer();
const run = runDir('d1', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };
const J = JSON.stringify;

/** Zählt die Kontexte des Spiels (die Klänge von fableOS haben einen eigenen) und misst den Pegel am Ausgang. Läuft nach MUTE: Die Stummschaltung bleibt dahinter bestehen. */
const SPY = () => {
  window.__ctx = [];
  const AC = window.AudioContext;
  window.AudioContext = class extends AC { constructor(...a) { super(...a); if (new Error().stack.includes('/glimmer/')) window.__ctx.push(this); } };
  const connect = AudioNode.prototype.connect;
  const meters = new WeakMap();
  AudioNode.prototype.connect = function (dest, ...rest) {
    const c = this.context;
    if (dest === c.destination && window.__ctx.includes(c)) {
      let m = meters.get(c);
      if (!m) { m = c.createAnalyser(); m.fftSize = 32768; meters.set(c, m); c.__meter = m; }
      connect.call(this, m);
    }
    return connect.call(this, dest, ...rest);
  };
  /** Effektivwert der letzten 0,7 s am Ausgang in dBFS. */
  window.__pegel = () => {
    const m = window.__ctx.at(-1).__meter, a = new Float32Array(m.fftSize);
    m.getFloatTimeDomainData(a);
    const db = 20 * Math.log10(Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length));
    return Number.isFinite(db) ? Math.round(db * 10) / 10 : -200;
  };
};
const ctxState = (p) => p.page.evaluate(() => window.__ctx.at(-1)?.state ?? null);
const goes = (p, want, timeout = 4000) => p.page.waitForFunction((s) => window.__ctx.at(-1)?.state === s, want, { timeout }).then(() => true, () => false);
const outside = async (p) => { await p.page.evaluate(() => window.__ctx.at(-1).suspend()); return ctxState(p); };
const level = (p) => p.page.evaluate(() => window.__pegel());
const audio = (p) => dbg(p, (d) => d.audio());
const see = (p, visible) => p.page.evaluate((v) => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => !v });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') });
  document.dispatchEvent(new Event('visibilitychange'));
}, visible);
const setRunning = (p, on, opt) => ses(p, (s, [o, q]) => s.play.setRunning(o, q), [on, opt]);
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 78 });

const browser = await launch();
const pages = {};
async function open(tag, opt = {}) {
  const p = await openContext(browser, { tag, init: SPY, ...opt });
  await desktop(p.page);
  await storeInstall(p.page);
  await stateIs(p, 'menu');
  p.page.setDefaultTimeout(8000);
  return p;
}
try {
  const [A, B] = await Promise.all([open('A: '), open('B: ', { width: 1180, height: 820, hasTouch: true })]);
  Object.assign(pages, { a: A, b: B });
  await newWorld(A, 'Tonprobe');
  await B.page.locator(way('join')).click();
  t.check('beide spielen', (await connect(A, B)).ok);
  await Promise.all([loaded(A), loaded(B)]);

  // ---------- 1 · erste Eingabe ----------
  await see(A, false); await see(A, true);
  t.check('vor der ersten Eingabe kein AudioContext, auch nicht bei Rückkehr', await A.page.evaluate(() => window.__ctx.length) === 0 && (await audio(A)).awake === false);
  await A.page.keyboard.press('Digit2');
  t.check('ein Tastendruck legt genau einen an, Klang, Musik und Stimmen laufen', await goes(A, 'running') && await A.page.evaluate(() => window.__ctx.length) === 1);
  const first = await audio(A);
  t.check('alle drei hängen am selben Kontext', first.sounds.running && first.music.running && first.voice.running && first.state === 'running', J([first.sounds.running, first.music.running, first.voice.running]));
  const middle = async (p) => { const b = await p.page.locator(`${WIN} .glim-play canvas`).first().boundingBox(); return [b.x + b.width * 0.5, b.y + b.height * 0.4]; };
  await B.page.touchscreen.tap(...await middle(B));
  t.check('auf dem Gastgerät legt ein Tipp ihn an', await goes(B, 'running') && await B.page.evaluate(() => window.__ctx.length) === 1);

  // ---------- 2 · von außen angehalten ----------
  await sleep(1200);
  await outside(A);
  t.check('ctx.suspend() von außen: der Zustandswechsel holt ihn zurück', await goes(A, 'running'));
  await sleep(1200);
  // Wie bei einem Anruf: resume() scheitert, danach muss die nächste Eingabe den Ton holen
  const refuse = (p) => p.page.evaluate(() => { const c = window.__ctx.at(-1); c.resume = () => Promise.reject(new DOMException('abgelehnt', 'InvalidStateError')); return c.suspend(); });
  const allow = (p) => p.page.evaluate(() => { delete window.__ctx.at(-1).resume; });
  await refuse(A);
  await A.page.keyboard.press('Digit3');
  await sleep(300);
  t.check('abgelehntes resume(): das Spiel bleibt stumm und ohne Meldung', await ctxState(A) === 'suspended' && A.logs.length === 0, A.logs.join(' '));
  await allow(A);
  await sleep(1500);
  t.check('von selbst wiederholt es sich nicht', await ctxState(A) === 'suspended');
  await A.page.keyboard.press('Digit1');
  t.check('nach einem Tastendruck ist der Zustand running', await goes(A, 'running'));
  await refuse(B); await allow(B);
  await B.page.touchscreen.tap(...await middle(B));
  t.check('nach einem Tipp ebenso (Touch)', await goes(B, 'running'));

  // ---------- 3 · Hintergrund ----------
  await sleep(1200);
  await see(A, false);
  t.check('Seite unsichtbar: der Kontext steht', await goes(A, 'suspended'));
  const frozen = await A.page.evaluate(() => window.__ctx.at(-1).currentTime);
  const before = await audio(A);
  for (let i = 0; i < 6; i++) { await dbg(B, (d, id) => d.gesture(id), ['wave', 'laugh'][i % 2]); await sleep(400); }
  const held = await audio(A);
  t.check('er bleibt stehen, auch wenn Klänge anfallen, und staut keine Stimmen', await A.page.evaluate(() => window.__ctx.at(-1).currentTime) === frozen && held.sounds.voices <= before.sounds.voices,
    `Klänge ${before.sounds.total} → ${held.sounds.total}, Stimmen ${before.sounds.voices} → ${held.sounds.voices}`);
  await see(A, true);
  t.check('zurück: er läuft ohne Eingabe weiter', await goes(A, 'running'));
  await sleep(200);
  await see(A, false); await sleep(60); await see(A, true);
  t.check('ein zweiter schneller Wechsel endet ebenfalls laufend', await goes(A, 'running'));

  // ---------- 4 · Pause ----------
  const day = await dbg(A, (d) => d.time().day);
  let wet = null;
  for (let k = 1; k <= 40 && !wet; k++) {
    await dbg(A, (d, tick) => d.setClock(tick), tickAt(day + k, 11, 0));
    wet = await until(A, (d, want) => (d.time().day === want ? d.date().weather : null), day + k, 4000);
    if (!['rain', 'storm'].includes(wet)) wet = null;
  }
  await sleep(600);
  await A.page.keyboard.press('Escape');                                   // Morgenkarte oder Spielmenü
  await sleep(300);
  if (await A.page.locator(`${WIN} .glim-panel [data-act="resume"]`).count()) await A.page.click(`${WIN} .glim-panel [data-act="resume"]`);
  await walkTo(A, [-5.1, 20, 1.5], { timeout: 12000 });
  await walkTo(A, [-6.5, 20, 5.7], { timeout: 12000 });
  await walkTo(A, [-8.6, 20, 10.1], { timeout: 12000 });
  const loops = await until(A, (d) => { const l = d.audio().sounds.loops; return l.rain > 0 && l.water > 0 ? l : null; }, null, 6000);
  t.check('Regentag am Bach: beide Dauerklänge laufen', !!loops, J([wet, loops]));
  await sleep(3000);
  metrics.spielt = await level(A);
  t.check('das Spiel klingt (Pegel vor der Stummschaltung)', metrics.spielt > -60, `${metrics.spielt} dBFS`);
  await setRunning(A, false, { keep: true });
  await sleep(1800);
  metrics.sichern = await level(A);
  const kept = await audio(A);
  t.check('keep (gemeinsames Sichern): Musik und Dauerklänge laufen weiter', !kept.music.hushed && kept.sounds.loops.rain > 0 && kept.sounds.loops.water > 0 && metrics.sichern > -60, `${metrics.sichern} dBFS`);
  await setRunning(A, true);
  await sleep(500);
  await setRunning(A, false);
  await sleep(2200);
  const paused = await audio(A);
  metrics.pause = await level(A);
  t.check('Pause: Musik aus, Regen und Wasser auf 0', paused.music.hushed && paused.sounds.loops.rain === 0 && paused.sounds.loops.water === 0, J(paused.sounds.loops));
  t.check('Pause: am Ausgang ist es still', metrics.pause < -90, `${metrics.pause} dBFS`);
  t.check('Pause: das Bild läuft weiter, die Lautstärke bleibt eingestellt, der Kontext läuft für die Bedienung', await until(A, (d, n) => d.frames() > n, await dbg(A, (d) => d.frames())) && paused.music.volume === first.music.volume && paused.state === 'running');
  await setRunning(A, true);
  const back = await until(A, (d) => { const a = d.audio(); return !a.music.hushed && a.sounds.loops.rain > 0 && a.sounds.loops.water > 0 ? a.sounds.loops : null; });
  await sleep(2500);
  metrics.danach = await level(A);
  t.check('danach sind Musik, Regen und Wasser wieder da', !!back && metrics.danach > -60, `${J(back)}, ${metrics.danach} dBFS`);

  // ---------- 5 · Verbindungsverlust und neuer Beitritt ----------
  await B.page.reload();
  t.check('Gegenseite weg: die Partie hält an', await stateIs(A, 'paused', 60000));
  await sleep(2200);
  metrics.verlust = await level(A);
  t.check('die Musik verstummt', (await audio(A)).music.hushed && metrics.verlust < -90, `${metrics.verlust} dBFS`);
  await shot(A, 'pause');
  await outside(A);                                                        // Anruf während der Pause
  await A.page.click(`${WIN} .glim-panel [data-act="again"]`);
  await desktop(B.page);
  await storeInstall(B.page);
  await stateIs(B, 'menu');
  await B.page.locator(way('join')).click();
  t.check('neu verbunden', (await connect(A, B)).ok);
  t.check('Musik und Dauerklänge kommen zurück', !!(await until(A, (d) => { const a = d.audio(); return !a.music.hushed && a.sounds.loops.rain > 0 && a.sounds.loops.water > 0; })) && await goes(A, 'running'));
  await sleep(2500);
  metrics.wieder = await level(A);
  t.check('das Spiel klingt wieder', metrics.wieder > -60, `${metrics.wieder} dBFS`);

  // ---------- 6 · Fläche geschlossen: Wo landet die nächste Taste? ----------
  await A.page.keyboard.press('KeyE');
  await until(A, (d) => d.views().inventory);
  await A.page.keyboard.press('Escape');
  await sleep(400);
  const focus = await A.page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className}`; });
  await refuse(A); await allow(A);
  await A.page.keyboard.press('KeyW');
  t.check('auch nach einer geschlossenen Fläche holt schon eine Laufwegtaste den Ton', await goes(A, 'running', 1500), focus);

  // ---------- 7 · Ende ----------
  await A.page.keyboard.press('Escape');
  await A.page.click(`${WIN} .glim-panel [data-act="menu"]`);
  t.check('Partie verlassen schließt den Kontext, es gab nur einen', await goes(A, 'closed') && await A.page.evaluate(() => window.__ctx.length) === 1);
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack);
  for (const [k, p] of Object.entries(pages)) await shot(p, `abbruch-${k}`).catch(() => {});
}
for (const p of Object.values(pages)) logs.push(...p.logs);
await closeAll(browser);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE}`, ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${run.dir}`);
process.exit(failed ? 1 : 0);
