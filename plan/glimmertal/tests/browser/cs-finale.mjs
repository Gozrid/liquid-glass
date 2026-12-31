// cs-finale.mjs — Finaletor der Szenen (Stufe G): die letzten Schritte der Geschichte am Stück, über ihre echten Schritte und Knöpfe.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-finale.mjs [--teil ansehen|springen]
//
// Das Szenentor prüft jede Szene in einer gebauten Welt. Hier zählt der Zusammenhang:
//   ansehen    friedlich, vom geflickten Ballon an, jede Szene ganz: S20 → Ankunft → Harfen → S21 → S22 samt Frage → S23 → S24 → Gabe → S25 →
//              Abspann ohne aufblitzendes Spielbild → Folgejahr. Danach eine zweite Ballonfahrt hin und zurück ohne Szene.
//   springen   mit Gefahren, ab den Harfen, jede Szene übersprungen: S21 → S22 ohne Frage → vier Schläge → S23 → S24 → beide verlassen die Partie →
//              Gabe → S25, darin lädt ein Gerät neu → weiter im selben Abschnitt → überspringen → Abspann genau einmal → Folgejahr.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, assertServer, closeAll, desktop, launch, mod, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, sameLive, stateIs, way } from './1i-licht-mess.mjs';
import { aimCell, confirmed, creditsSeen, journalAction, node, openJournal, command, useAt } from './6i-hilfen.mjs';
import { anchorCell, center, go, musicOf, records, step, watchCredits } from './7q-hilfen.mjs';
import * as H from './szene-hilfen.mjs';
import { playedWorld } from '../szenen/welt.mjs';

await assertServer();
const only = process.argv.includes('--teil') ? process.argv[process.argv.indexOf('--teil') + 1] : null;
const run = runDir('cs-finale', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const byId = new Map(allScenes().map((s) => [s.id, s])), t = tally(), metrics = { address: BASE, checkout: WHERE, walked: [], scenes: {} };
const J = JSON.stringify, browser = await launch(), started = Date.now();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'hoch')]), pair = [A, B];
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 70 });
const seen = async (p = A) => (await H.film(p)).seen;
const at = (id) => anchorCell(A, 'himmelsinseln', id);
const CREDITS = '[data-view="credits"][data-open="true"]';

async function begins(id, timeout) {
  const t0 = Date.now(), live = await H.both(pair, (p) => H.plays(p, id, timeout));
  if (!t.check(`${id}: beginnt von selbst auf beiden Geräten`, live.every(Boolean), live.every(Boolean) ? `nach ${((Date.now() - t0) / 1000).toFixed(1)} s` : J(await H.film(A)))) throw new Error(`${id} beginnt nicht`);
  return live;
}
/** Szene beginnt von selbst und wird ganz gespielt. */
async function watch(id, { off = [] } = {}) {
  const t0 = Date.now();
  await begins(id);
  const res = await H.through(pair, byId.get(id), { check: (name, ok, extra) => t.check(`${id}: ${name}`, ok, extra), timeout: 240000 });
  const want = byId.get(id).beats.map((_, i) => i).filter((i) => !off.includes(i));
  t.check(`${id}: beide sehen alle Abschnitte dieses Wegs`, J(res.beats.A) === J(want) && J(res.beats.B) === J(want), J(res.beats));
  t.check(`${id}: kein Gesicht verdeckt, keine Meldung`, !res.hidden.length && !res.warnings.length, J([res.hidden, res.warnings]));
  metrics.scenes[id] = (Date.now() - t0) / 1000;
}
/** Szene beginnt von selbst und wird von beiden übersprungen. */
async function jump(id) {
  await begins(id);
  await H.both(pair, H.skip);
  const how = await H.until(A, (d, id) => d.film().seen[id]?.how ?? null, id, 15000);
  t.check(`${id}: Überspringen beider beendet sie`, !!how, how);
}
const free = async (what) => t.check(`${what}: danach läuft das Spiel weiter`, (await H.both(pair, (p) => H.over(p))).every(Boolean) && await H.hudShown(A) && await H.hudShown(B));
const quiet = async (what) => { await sleep(1800); const f = await H.film(A); t.check(`${what}: keine weitere Szene`, !f.live && !f.main, J(f.main)); };
/** Beide stimmen im Tagebuch zu. Nach der zweiten Stimme kann gleich eine Szene beginnen und das Tagebuch selbst schließen. */
const agree = async () => { await journalAction(A, 'agree'); await openJournal(B); await command(B, 'agree').click(); };
async function ride(from, to) {
  const c = await at(from), g = await at(to);
  await Promise.all([go(A, [c[0] - 0.5, c[1], c[2] + 0.5], { log: metrics.walked }), go(B, [c[0] + 1.5, c[1], c[2] + 0.5], { log: metrics.walked })]);
  for (const p of pair) await useAt(p, [c[0], c[1] - 1, c[2]], 'story.travel');       // W7: beide stimmen zu
  for (const p of pair) if (!await H.until(p, (d, g) => { const q = d.me().pos; return Math.hypot(q[0] - g[0] - 0.5, q[2] - g[2] - 0.5) < 3.5 && Math.abs(q[1] - g[1]) < 1.5; }, g, 20000)) throw new Error(`Fahrt ${from} → ${to}`);
}
async function harps() {
  const [n, s] = [await at('harfe-nord'), await at('harfe-sued')];
  await Promise.all([go(A, center(n), { log: metrics.walked }), go(B, center(s), { log: metrics.walked })]);
  await journalAction(A, 'mark');
  await openJournal(B);
  await command(B, 'partnerMark').click();
}
async function crown() {
  const plaza = await at('kronenplatz'), heart = await at('herz'), trunk = [heart[0], heart[1] - 1, heart[2]];
  await Promise.all([go(A, center(plaza), { log: metrics.walked }), go(B, [plaza[0] - 0.5, plaza[1], plaza[2] + 0.5], { log: metrics.walked })]);
  await aimCell(A, trunk, [trunk[0] + 0.5, trunk[1] + 0.95, trunk[2] + 0.5]);
  await confirmed(A, () => A.page.keyboard.press('KeyT'));
  await agree();
}
/** Schreibt je Bild mit, was am Übergang zum Abspann zu sehen und zu hören ist. */
const trace = (p) => p.page.evaluate((w) => {
  window.__naht = [];
  const f = () => {
    const l = document.querySelector(`${w} .glim`)?._glimmer?.session?.play?.debug?.film().live, open = !!document.querySelector(`${w} [data-view="credits"][data-open="true"]`);
    const cover = document.querySelector(`${w} .glim-scene-fade.black`), shown = cover?.checkVisibility() ? Number(cover.style.opacity || 0) : 0;
    window.__naht.push([l?.phase ?? null, shown, open, l?.id ?? null]);
    if (window.__naht.length < 60000 && !window.__nahtAus) requestAnimationFrame(f);
  };
  window.__nahtAus = false;
  f();
}, WIN);
async function credits(how, { faded = false } = {}) {
  for (const p of pair) await node(p, CREDITS).waitFor({ timeout: 30000 });
  await H.both(pair, (p) => p.page.evaluate(() => { window.__nahtAus = true; }));
  for (const p of pair) {
    const early = await p.page.evaluate(() => window.__naht.filter((s) => s[2] && s[0] === 'spielt').length);
    t.check(`${how}: ${p.tag} sieht keinen Abspann, solange eine Szene spielt`, early === 0, `${early} Bilder`);
    const list = await p.page.evaluate(() => window.__naht), end = list.findLastIndex((s) => s[3] === 'finale.tal' && s[0] === 'spielt') + 1;
    // Übersprungen schließt sich die Blende erst, angesehen endet die Szene schon im Schwarz
    const dark = faded ? end : end + list.slice(end).findIndex((s) => s[1] >= 0.97), gap = list.slice(dark).filter((s) => !s[2] && s[1] < 0.97);
    t.check(`${how}: ${p.tag} sieht zwischen Szene und Abspann nur Schwarz`, end > 0 && dark >= end && !gap.length, J({ bilder: list.length - dark, hell: gap.slice(0, 5) }));
  }
  await sleep(900);
  t.check(`${how}: die Musik des Abspanns läuft`, (await H.both(pair, musicOf)).every((m) => m === 'abspann'), J(await H.both(pair, musicOf)));
  await shot(B, `${how}-abspann`);
  t.check(`${how}: Abspann wartet auf beide Zustimmungen`, (await H.both(pair, (p) => node(p, CREDITS).getAttribute('data-agree'))).every((v) => v === 'true'));
  for (const p of pair) await confirmed(p, () => node(p, `${CREDITS} [data-act="skip"]`).click());
  await step(pair, 'finale', 'frei');
  await step(pair, 'folgejahr', 'jahr');
  t.check(`${how}: Abspann je Gerät genau einmal`, J(await H.both(pair, creditsSeen)) === J([['true'], ['true']]), J(await H.both(pair, creditsSeen)));
  await quiet(`${how}, Folgejahr`);
  for (const p of pair) { await openJournal(p); t.check(`${how}: ${p.tag} bedient das Spiel danach mit der Tastatur`, true); await command(p, 'close').click(); }
  t.check(`${how}: am Ende tragen beide denselben Stand`, !!await sameLive(A, B, 15000));
}
async function section(name, fn) {
  if (only && only !== name) return true;
  const t0 = Date.now();
  let ok = true;
  try { await fn(); } catch (err) {
    ok = false;
    t.check(`${name}: ohne Abbruch`, false, err.stack);
    for (const p of pair) { await shot(p, `abbruch-${name}-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.film(p).catch(() => null)).slice(0, 1500)}`); }
  }
  t.note(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return ok;
}

await section('ansehen', async () => {
  const world = playedWorld('finale', 'ballon', { hour: 10 });
  world.worldId = 'w-csfinale-a';
  await H.play(A, B, world);
  await H.both(pair, watchCredits);
  await quiet('Vor dem Aufstieg');
  const c = await at('korb-tal'), floor = [c[0], c[1] - 1, c[2]];
  await Promise.all([go(A, [c[0] - 0.5, c[1], c[2] + 0.5], { log: metrics.walked }), go(B, [c[0] + 1.5, c[1], c[2] + 0.5], { log: metrics.walked })]);
  await useAt(A, floor, 'story.agree');
  await aimCell(B, floor);
  await B.page.keyboard.press('KeyQ');
  await watch('finale.ballonfahrt');
  // Je Bild: Steht eine Figur nach der Ankunft noch im Tal, blitzt es kurz auf
  await H.both(pair, (p) => H.dbg(p, (d) => {
    window.__tal = 0;
    const f = () => { const { live, main } = d.film(); if (!live && !main && d.me().pos[1] < 40) window.__tal += 1; if (window.__tal !== null) requestAnimationFrame(f); };
    f();
  }));
  await watch('himmelsinseln.ankunft');
  await free('Nach der Ballonfahrt');
  const flash = await H.both(pair, (p) => p.page.evaluate(() => { const n = window.__tal; window.__tal = null; return n; }));
  t.check('Nach der Ankunft stehen beide sofort auf den Inseln', flash.every((n) => n === 0), `${flash} Bilder im Tal`);
  await shot(A, 'ansehen-1-inseln');
  await quiet('Auf den Inseln');
  await harps();
  await watch('finale.windharfen');
  await watch('finale.sturmwaechter', { off: byId.get('finale.sturmwaechter').beats.map((b, i) => (b.when?.peaceful === false ? i : -1)).filter((i) => i >= 0) });
  await watch('finale.versoehnung');
  await step(pair, 'finale', 'vereint');
  await free('Nach der Versöhnung');
  await shot(B, 'ansehen-2-versoehnt');
  await quiet('Auf dem Weg zur Krone');
  await crown();
  await watch('finale.stein');
  await step(pair, 'finale', 'gabe');
  await free('Nach dem Stein');
  await quiet('Vor der Gabe');
  await H.both(pair, trace);
  await agree();
  await watch('finale.gabe');
  await watch('finale.tal');
  await credits('ansehen', { faded: true });
  // Spätere Fahrten bleiben kurz: hinunter und wieder hinauf ohne Szene
  await ride('korb-inseln', 'korb-tal');
  await quiet('Fahrt ins Tal');
  await ride('korb-tal', 'korb-inseln');
  await quiet('Zweite Fahrt hinauf');
  const list = Object.entries(await seen()).filter(([id]) => id.startsWith('finale.')).map(([id, s]) => `${id}:${s.how}`).sort();
  t.check('Jede Finaleszene genau einmal gespielt', list.length === 7 && list.every((s) => s.endsWith(':gespielt')), J(list));
  await H.both(pair, H.leave);
});

await section('springen', async () => {
  const world = playedWorld('finale', 'aufstieg', { hour: 10, peaceful: false });
  world.worldId = 'w-csfinale-b';
  await H.play(A, B, world);
  await H.both(pair, watchCredits);
  await ride('korb-tal', 'korb-inseln');
  await quiet('Alter Stand, Fahrt auf die Inseln');
  await harps();
  await jump('finale.windharfen');
  const beats = (await begins('finale.sturmwaechter'))[0].beats;
  t.check('Mit Gefahren stellt der Sturmwächter keine Frage', !beats.some((b) => b.choice && !b.off), J(beats));
  await H.both(pair, H.skip);
  await free('Nach dem Sturmwächter');
  const g = await at('waechter');
  await Promise.all([go(A, center(g), { near: 1.5, log: metrics.walked }), go(B, center(g), { near: 2.4, log: metrics.walked })]);
  for (const p of [A, B, A]) { await journalAction(p, 'strike'); await step(pair, 'finale', 'krone'); }
  await openJournal(B);
  await command(B, 'strike').click();
  await jump('finale.versoehnung');
  await free('Nach dem Kampf');
  await crown();
  await jump('finale.stein');
  await free('Nach dem Stein');
  await H.both(pair, H.leave);
  await H.enter(B, A, world.worldId);                       // jetzt führt die andere
  await H.both(pair, watchCredits);
  await quiet('Nach dem Wiederkommen');
  await agree();
  await jump('finale.gabe');
  await begins('finale.tal');
  const reached = await H.until(A, (d) => { const l = d.film().live; return l?.beat >= 3 ? l.beat : null; }, null, 60000);
  await A.page.reload();
  t.check('A lädt mitten in S25 neu: B hält an', await stateIs(B, 'paused', 20000), `Abschnitt ${reached}`);
  await B.page.locator(`${WIN} .glim-panel [data-act="again"]`).click();
  await desktop(A.page);
  await storeInstall(A.page);
  if (!await stateIs(A, 'menu')) throw new Error('Startmenü fehlt nach dem Neuladen');
  await A.page.locator(way('join')).click();
  t.check('A kommt zurück', (await connect(B, A)).ok);
  await watchCredits(A);
  const back = await begins('finale.tal');
  t.check('S25 geht im laufenden Abschnitt weiter, der Abspann wartet', back.every((l) => l.beat >= reached) && !await node(A, CREDITS).isVisible() && !await node(B, CREDITS).isVisible(), J(back.map((l) => l.beat)));
  await H.both(pair, trace);
  await H.both(pair, H.skip);
  await credits('springen');
  const list = Object.entries(await seen()).filter(([id]) => id.startsWith('finale.')).map(([id, s]) => `${id}:${s.how}`).sort();
  t.check('Die Ballonfahrt aus der Zeit davor gilt als alt', list.includes('finale.ballonfahrt:alt'), J(list));
});

const bad = t.done(pair.flatMap((p) => p.logs));
t.note(`Dauer ${((Date.now() - started) / 1000).toFixed(0)} s`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
