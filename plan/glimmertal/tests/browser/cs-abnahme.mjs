// cs-abnahme.mjs — Gesamtabnahme der Szenen (Stufe J): zwei ganze Durchläufe zu zweit, vom Absturz bis zur letzten Nebengeschichte.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-abnahme.mjs [--weg kampf|friedlich|alt] [--ab <station>] [--bis <station>] [--stand <Weltdatei>] [--uhr <hh:mm>]
//
// Die Tore der Kapitel beginnen in gebauten Welten. Hier läuft eine einzige Welt durch, und jede Szene kommt über ihren echten Auslöser:
//   kampf      Alle Wächter werden wirklich besiegt: beide weichen aus, A klickt auf die Figur, B tippt „Abbauen“, dann erst folgt die Szene danach.
//              B lädt mitten in S14 neu. Die Gastgeberin schließt die App nach der ersten Runde gegen den Steinwächter.
//              Prolog und Altwald gehen dabei ganz ohne Tagebuch: Zugestimmt wird am Leuchtpunkt mit „Benutzen“ (Korrekturen G1).
//   friedlich  Alle Fragen werden in den Szenen oder im Tagebuch beantwortet, danach tun beide, was sie geantwortet haben. Die Gastgeberin lädt mitten in S19 neu, B schließt die App zwischen den beiden
//              Zustimmungen zur Gabe des Altwalds. Am Ende sieht jede Szene noch einmal aus dem Tagebuch.
//   alt        Zwei Welten früherer Fassungen: Nichts spielt nachträglich, der nächste neue Schritt löst seine Szene aus.
// Auf beiden Wegen führt nach dem Altwald B und nach dem Moor wieder A.
//
// Prüfhilfen (stehen im Protokoll): Die Uhr wird zwischen den Kapiteln auf den nächsten Morgen und auf die vier Festtage gestellt. Vor dem Finale
// kommen Stoff, Bringware der Nebengeschichten und Freundschaftspunkte in die Welt. Blick über debug.look wie in allen Toren.
// Stände je Station liegen unter .lokal/cs-abnahme/<Lauf>/, --ab und --stand setzen dort auf (nur für die Entwicklung).
// --uhr 11:40 lässt jede Nebengeschichte zu dieser Uhrzeit beginnen: So laufen alle zwölf über die Mittagszeit.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, assertServer, closeAll, closeApp, desktop, launch, mod, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, newWorld, sameLive, ses, stateIs, way } from './1i-licht-mess.mjs';
import { face, openSaved, panel } from './2i-hof-hilfen.mjs';
import { agreeHere, aimCell, closeJournal, command, confirmed, journalAction, node, openJournal, route, statusText, useAt } from './6i-hilfen.mjs';
import { puzzleTogether } from './raetsel-hilfen.mjs';
import { anchorCell, canvas, center, clockTo, exportShelf, go, records, replaceWorld, standNear, step } from './7q-hilfen.mjs';
import * as H from './szene-hilfen.mjs';
import { calmDown, fight, vote } from './waechter-hilfen.mjs';
import { contribute, deed, evening, lightLamp, visit } from './dorf-hilfen.mjs';

const arg = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : null);
await assertServer();
const run = runDir('cs-abnahme', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const { guardianHeight } = await import(mod('glimmer/sim/encounters.js'));
const { PEOPLE, personDef, sideStoryOf, SIDE_END } = await import(mod('glimmer/content/people/index.js'));
const { decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { blockTable } = await import(mod('glimmer/content/catalog.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const byId = new Map(allScenes().map((s) => [s.id, s])), t = tally(), J = JSON.stringify, started = Date.now();
const metrics = { address: BASE, checkout: WHERE, scenes: {}, stations: {}, walked: [], helpers: [] };
const browser = await launch();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'hoch')]), pair = [A, B];
// Reihenfolge der Nebengeschichten, wie sie sich öffnen (G22): erst die an einem Kapitel, dann nach Tagen seit dem Abspann
const opensAfter = (id) => sideStoryOf(id).opens.after ?? 0;
const NEBEN = [...PEOPLE].sort((a, b) => opensAfter(a.id) - opensAfter(b.id));
// Wohin Jorins Linden kommen, entscheidet die Szene: friedlich im Dorf (S39), im Kampf am Hofweg (S55)
const linden = () => (weg === 'kampf' ? 'hof' : 'dorf');
const sideScene = (id) => (id === 'jorin' && linden() === 'hof' ? 'neben.jorin.hof' : `neben.${id}`);
/** Die Szene der anderen Antwort bleibt in dieser Welt ungesehen, ebenso das Bild nach zwanzig Wünschen (G25): Dessen Auslöser spielt k34. */
const playable = () => allScenes().filter((s) => s.id !== 'dorf.bild' && s.id !== (linden() === 'hof' ? 'neben.jorin' : 'neben.jorin.hof'));
const other = (p) => (p === A ? B : A);
let weg = '', host = A, worldId = null, order = [];
const check = (name, ok, more = '') => t.check(`${weg} · ${name}`, ok, more);
const must = (name, ok, more = '') => { if (!check(name, ok, more)) throw new Error(name); };
const helper = (text) => { metrics.helpers.push(`${weg}: ${text}`); t.note(`Prüfhilfe (${weg}): ${text}`); };
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${weg}-${name}.jpg`), type: 'jpeg', quality: 68 });

// ---------- Szenen ----------
/** Wartet auf die Szene, spielt sie ganz und prüft, dass beide danach frei sind und wegkommen. mid: { at, run } unterbricht ab diesem Abschnitt. */
async function scene(id, { mid = null, timeout = 45000, home = null, more = false } = {}) {
  const s = byId.get(id), t0 = Date.now(), live = await H.both(pair, (p) => H.plays(p, id, timeout));
  must(`${id}: beginnt von selbst auf beiden Geräten`, live.every(Boolean), live.every(Boolean) ? `nach ${((Date.now() - t0) / 1000).toFixed(1)} s` : J(await H.film(A)));
  order.push(id);
  let reached = null;
  if (mid) {
    // bis zum gewünschten Abschnitt wie Spielerinnen weiter, dann bricht ein Gerät weg
    for (;;) {
      const f = (await H.film(A)).live;
      if (!f || f.id !== id || f.beat >= mid.at) break;
      if (f.beats[f.beat].stop) await H.both(pair, (p) => H.agree(p, f.beat));
      await sleep(80);
    }
    reached = (await H.film(A)).main?.beat;
    await sleep(500);
    await mid.run(reached);
    const back = await H.both(pair, (p) => H.plays(p, id, 60000));
    must(`${id}: geht nach der Unterbrechung im selben Abschnitt weiter`, back.every((l) => l?.beat === reached), J({ reached, back: back.map((l) => l?.beat) }));
  }
  const res = await H.through(pair, s, { check: (name, ok, extra) => check(`${id}: ${name}`, ok, extra), timeout: 240000 });
  check(`${id}: beide sehen dieselben Abschnitte bis zum Schluss, Gesichter frei, keine Meldung`, J(res.beats.A) === J(res.beats.B) && res.beats.A.length > 0 && !res.hidden.length && !res.warnings.length, J([res.beats, res.hidden, res.warnings]));
  const how = await H.until(A, (d, id) => d.film().seen[id]?.how ?? null, id, 10000);
  check(`${id}: ist als gespielt vermerkt`, how === 'gespielt', how);
  metrics.scenes[`${weg} ${id}`] = { seconds: Math.round((Date.now() - t0) / 1000), beats: res.beats.A };
  if (!more) await free(id, home);
}
/** Beide sind zurück im Spiel und finden von ihrer Stelle einen Weg. */
async function free(what, home = null) {
  check(`${what}: danach läuft das Spiel weiter`, (await H.both(pair, (p) => H.over(p))).every(Boolean) && await H.hudShown(A) && await H.hudShown(B));
  const goal = await anchorCell(A, ...(home ?? ['weidenhang', 'path.start']));
  const ways = await H.both(pair, (p) => route(p, center(goal), { near: 3, limit: 900000 }));
  check(`${what}: beide kommen von ihrer Stelle weg`, ways.every((w) => w && !w.error), J(ways.map((w) => (w?.error ? w : w?.cells))));
}
const ISLAND = ['himmelsinseln', 'korb-inseln'];
async function quiet(what) { await sleep(1500); const f = await H.film(A); check(`${what}: keine weitere Szene`, !f.live && !f.main, J(f.main)); }

// ---------- Wege ----------
/** Geht zum Ziel. arrival: Diese kurze Ankunft darf den Weg unterbrechen, jede andere Szene ist ein Fehler. */
async function walk(p, goal, { near = 0, arrival = null } = {}) {
  let last;
  for (let i = 0; i < 7; i++) {
    const now = await H.until(p, (d) => { const f = d.film(); return !f.live && !f.main ? 'frei' : null; }, null, 20000);
    if (!now) throw new Error(`Weg nach ${goal}: ${J((await H.film(p)).main)} hält die Figur fest`);
    await closeJournal(p);                               // folgt auf die zweite Stimme keine Szene, liegt das Tagebuch noch offen
    try { return await go(p, goal, { near, log: metrics.walked }); } catch (err) { last = err; }
    const id = (await H.film(p)).main?.id;
    if (id && id !== arrival) throw new Error(`Unerwartete Szene ${id} auf dem Weg nach ${goal}`);
    await sleep(400);
  }
  throw last;
}
async function meet(placeId, anchorId, near = [1, 1.8], arrival = null) {
  const at = center(await anchorCell(A, placeId, anchorId));
  await Promise.all([...pair.map((p, i) => walk(p, at, { near: near[i], arrival })), arrival && hops(arrival)]);
  if (!arrival) return;
  const how = await H.until(A, (d, id) => d.film().seen[id]?.how ?? null, arrival, 20000);
  must(`${arrival}: spielt beim ersten Betreten`, how === 'gespielt', how);
  order.push(arrival);
  await free(arrival);
}
/** Wer springend ankommt, hat die Leertaste noch in der Hand: Die Ankunft bleibt trotzdem stehen. */
async function hops(id) {
  if (!await H.plays(B, id, 90000)) return;
  for (let i = 0; i < 3; i++) { await B.page.keyboard.press('Space'); await sleep(200); }
  const l = (await H.film(B)).live;
  check(`${id}: Springen beim Ankommen wischt sie nicht weg`, l?.id === id, J(l && { id: l.id, t: l.t }));
}
/** Beide stimmen im Tagebuch zu, die zweite Stimme löst die Szene aus und schließt das Tagebuch selbst. */
const last = async (p, key) => { await openJournal(p); await command(p, key).click(); };
const agree = async () => { if (offen) { await atMark(A); await atMark(B); } else { await journalAction(A, 'agree'); await last(B, 'agree'); } };
/** Zustimmen am Leuchtpunkt: hingehen, falls er weiter weg ist, hinsehen, Q. */
async function atMark(p) {
  const cell = await H.until(p, (d) => (d.step()?.agree ? d.step().mark : null), null, 8000);
  if (cell && await H.dbg(p, (d, c) => Math.hypot(d.me().pos[0] - c[0] - 0.5, d.me().pos[2] - c[2] - 0.5) > 3, cell)) await walk(p, center(cell), { near: p === A ? 1 : 1.8 });
  await agreeHere(p);
}
/** Zählt auf dem Weg „kampf“ ab hier, wie oft das Tagebuch aufgeht. offen: Es soll zubleiben. */
let offen = false;
async function bookShut() {
  offen = weg === 'kampf';
  if (offen) await H.both(pair, (p) => p.page.evaluate(() => {
    window.__buch?.disconnect();
    window.__buecher = 0;
    window.__buch = new MutationObserver((l) => { for (const m of l) if (m.target.dataset.view === 'journal' && m.target.dataset.open === 'true') window.__buecher += 1; });
    window.__buch.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['data-open'] });
  }));
}
async function bookStayed(what) {
  if (!offen) return;
  offen = false;
  const seen = await H.both(pair, (p) => p.page.evaluate(() => window.__buecher));
  check(`${what}: ganz ohne Tagebuch, jede Zustimmung mit „Benutzen“ am Leuchtpunkt`, seen.every((n) => n === 0), J(seen));
}
/** Das Rätsel des Kapitels (G2). Der letzte Zug löst die Szene aus. */
const puzzle = () => puzzleTogether(pair, { go: walk, last: (p, tun) => tun() });

// ---------- Kampf ----------
/** Schatten, die einer Figur zu nah kommen (im Moor am hellen Tag), fliegen sonst vor den Wächter: erst wehren, wie eine Spielerin es täte. */
async function swat(p) {
  for (let i = 0; i < 24; i++) {
    const near = await H.dbg(p, async (d) => {
      const { creatureCenter } = await import(new URL('assets/js/os/store/apps/glimmer/sim/creatures.js', document.baseURI).href), me = d.me().pos;
      const all = Object.entries(d.records().creature ?? {}).map(([id, c]) => creatureCenter(c, d.tick(), id)).map((c) => ({ c, d: Math.hypot(c[0] - me[0], c[1] - me[1] - 1, c[2] - me[2]) }));
      return all.sort((a, b) => a.d - b.d)[0] ?? null;
    });
    if (!near || near.d > 4.5) return i;
    await face(p, near.c);
    if (await H.until(p, (d) => !!d.sight().creature, null, 250)) await hitKey(p);
    await sleep(120);
  }
  return 24;
}
const hitKey = (p) => (p === A ? canvas(p).click() : node(p, '.glim-touch-btn[data-act="break"]').tap());
/** Ein Schlag ins Erz. Der erste Mausklick nach einer Szene fängt nur die Maus wieder ein, dann zählt der nächste. → Ergebnis der Aktion oder null */
async function blow(p, aim) {
  const was = await H.dbg(p, (d) => d.lastResult()?.actionId ?? -1);
  for (let i = 0; i < 4; i++) {
    await aim();
    await hitKey(p);
    const got = await H.until(p, (d, was) => { const r = d.lastResult(); return r && r.actionId !== was && !d.pending() ? r : null; }, was, 1800);
    if (got) return got;
  }
  return null;
}
/** Der ganze Kampf: ausweichen, wenn er ausholt, und treffen, wen er nicht ansieht. A klickt, B tippt „Abbauen“. pause: nach der ersten Runde. */
async function battle(chapter, rounds, { pause = null } = {}) {
  const before = (await records(A)).story[chapter];
  await quiet(`${chapter}: vor dem Kampf`);
  for (const p of pair) await swat(p);
  const watch = async (p, g) => { if (g.phase === 'warn' || g.phase === 'offen') await shot(p, `kampf-${g.id}-${g.hits}-${g.phase}-${p.tag}`); };
  await fight(pair, chapter, { rounds: 1, hit: hitKey, watch });
  check(`${chapter}: die erste Runde zählt auf beiden Geräten`, (await H.until(B, (d, c) => d.records().story[c]?.encounter?.hits === 1, chapter, 8000)) === true);
  await pause?.();
  const { ms } = await fight(pair, chapter, { hit: hitKey, watch });
  const after = await H.until(A, (d, [c, s]) => (d.records().story[c].step !== s ? d.records().story[c].step : null), [chapter, before.step], 10000);
  metrics.scenes[`kampf ${chapter}`] = { seconds: Math.round(ms / 1000) };
  must(`${chapter}: ${rounds} Runden besiegen den Wächter`, !!after, `${before.step} → ${after}`);
}

// ---------- Unterbrechung, Wechsel, Stände ----------
/** Fenster wieder auf volle Größe (der Schreibtisch kann es gemerkt haben), dann das Bildformat des Geräts. */
async function wide(p) {
  const full = () => p.page.evaluate((w) => document.querySelector(w).getBoundingClientRect().width > innerWidth * 0.9, WIN);
  if (!await full()) await p.page.locator(`${WIN} button.wc.max`).click();
  await sleep(500);
  if (!await full()) throw new Error('Fenster füllt den Schreibtisch nicht');
  await H.setFormat(p, p.format);
  await sleep(400);
}
/** Holt ein verschwundenes Gerät zurück. gone: es wurde neu geladen (true) oder nur die App geschlossen. */
async function comeBack(p, reloaded) {
  await H.setFormat(p, 'computer');                      // Schreibtisch und Store werden in Computergröße bedient
  if (reloaded) await desktop(p.page);
  const fmt = p === A ? 'computer' : 'hoch';
  await storeInstall(p.page);
  if (!await stateIs(p, 'menu')) throw new Error('Startmenü fehlt');
  p.format = fmt;
  await wide(p);
  const partner = other(p);
  if (p === host) {
    await openSaved(p, worldId);
    await partner.page.locator(panel('again')).click();
  } else {
    await partner.page.locator(panel('again')).click();
    await p.page.locator(way('join')).click();
  }
  must('beide spielen nach der Unterbrechung wieder zusammen', (await connect(host, other(host))).ok);
}
async function reload(p) {
  await p.page.reload();
  check(`${p === host ? 'Gastgeberin' : 'Gast'} ${p.tag} lädt neu: die andere hält an`, await stateIs(other(p), 'paused', 20000));
  await comeBack(p, true);
}
async function close(p) {
  await p.page.evaluate(() => document.exitPointerLock?.());       // wie Esc: Die im Spiel gefangene Maus kommt frei
  await H.setFormat(p, 'computer');
  await closeApp(p.page);
  check(`${p === host ? 'Gastgeberin' : 'Gast'} ${p.tag} schließt die App: die andere hält an`, await stateIs(other(p), 'paused', 20000));
  await comeBack(p, false);
}
async function swap(change = null) {
  const next = other(host), before = await H.both(pair, records), ids = await H.both(pair, (p) => H.dbg(p, (d) => d.actorId));
  await sameLive(A, B, 15000);
  await H.leave(host);
  await H.leave(next);
  if (change) {
    const state = decodeWorld(await exportShelf(host, worldId), { blocks: blockTable(), validatePlace });
    change(state, ids);
    await H.both(pair, (p) => replaceWorld(p, H.encodeWorld(state)));
  }
  await H.enter(next, host, worldId);
  host = next;
  const after = await H.both(pair, records);
  check(`Gastgeberwechsel: ${host.tag} führt jetzt, Geschichte und gesehene Szenen sind gleich`, await H.dbg(host, (d) => d.role) === 'host' && after.every((r) => J(r.story) === J(before[0].story) && J(r.sceneSeen) === J(before[0].sceneSeen)));
  await quiet('nach dem Gastgeberwechsel');
}
const stands = path.join(PLAN, '.lokal/cs-abnahme', run.id);
async function keep(name) {
  const text = await ses(host, async (s) => { const { encodeWorld } = await import(new URL('assets/js/os/store/apps/glimmer/save/codec.js', document.baseURI).href); return encodeWorld(s.play.debug.sim.readState()); });
  fs.mkdirSync(stands, { recursive: true });
  fs.writeFileSync(path.join(stands, `${weg}-${name}.glimmertal.world`), text);
}
/** Ist es spät, beginnt das nächste Kapitel am Morgen darauf. */
async function morning(from = 8, until = 15) {
  const now = await H.dbg(host, (d) => d.time());
  if (now.hour >= from && now.hour < until) return;
  const day = now.hour >= until ? now.day + 1 : now.day;
  helper(`Uhr auf Tag ${day}, ${from} Uhr gestellt (es war Tag ${now.day}, ${now.hour} Uhr)`);
  await clockTo(pair, host, day, from);
}

// ---------- Stationen ----------
const village = '[data-view="village"]:not([hidden])';
const closeVillage = async (p) => { if (await node(p, village).isVisible()) await node(p, `${village} [data-act="close"]`).click(); await node(p, village).waitFor({ state: 'hidden' }); };
/** Geht zu einer Person im Dorf und öffnet das Gespräch mit Q (B: Knopf „Benutzen“ oder Q). */
async function talkTo(p, personId, { open = true } = {}) {
  const where = () => H.dbg(p, (d, id) => d.people().find((e) => e.id === id)?.pos ?? null, personId);
  for (let i = 0; i < 10; i++) {
    const at = await where();
    if (!at) throw new Error(`${personId} ist nicht im Dorf`);
    const spots = await standNear(p, at.map(Math.floor), { min: 1, max: 2.6 });
    if (spots.length && !await walk(p, spots[i % Math.min(spots.length, 8)]).then(() => true, () => false)) continue;
    const now = await where();
    await face(p, [now[0], now[1] + 1.1, now[2]]);
    if (!await H.until(p, (d, id) => d.use()?.panel === 'village' && d.use().personId === id, personId, 2000)) continue;
    if (!open) return;
    await p.page.keyboard.press('KeyQ');
    await node(p, village).waitFor();
    return;
  }
  throw new Error(`${p.tag}: ${personId} nicht im Blick`);
}
const peace = () => weg === 'friedlich';
// Wann jemand im Dorf losgeht (itinerary in sim/village.js): ab 12 Uhr zum Marktplatz und zurück, ab 18 Uhr nach Hause. Am Festtag stehen alle am Platz,
// Fabius kommt nur am 3. und 8. Ein Schritt beginnt deshalb nie kurz davor. Minuten seit Mitternacht, 1 Uhr nachts ist 1500
const NOON = { from: 11 * 60 + 30, to: [14, 30] }, LATE = 17 * 60, EARLY = 8 * 60;
const dayIn = (d) => ((d - 1) % 14) + 1, atWork = (id, d) => (id === 'fabius' ? [3, 8].includes(dayIn(d)) : dayIn(d) !== 12);
/** Ginge die Person gleich los oder ist sie heute nicht an ihrem Platz, kommt die nächste ruhige Zeit. from: frühestens an diesem Tag. → true, wenn die Uhr gestellt wurde */
async function quietHour(id, { from = 0, why = '' } = {}) {
  const { day, minute, label } = await H.dbg(host, (d) => d.time());
  let to = Math.max(from, minute >= LATE ? day + 1 : day);
  while (!atWork(id, to)) to += 1;
  const at = to !== day ? [to, 9, 0] : minute < EARLY ? [day, 8, 0] : minute >= NOON.from && minute < NOON.to[0] * 60 + NOON.to[1] ? [day, ...NOON.to] : null;
  if (!at) return false;
  for (const p of pair) await closeVillage(p);
  helper(`Uhr auf Tag ${at[0]}, ${at[1]}:${String(at[2]).padStart(2, '0')} Uhr gestellt (${personDef(id).name}${why}; es war Tag ${day}, ${label} Uhr)`);
  await clockTo(pair, host, ...at);
  return true;
}
/** Für einen Schritt zur Person gehen: giver hat danach ihr Fenster offen. both: Die andere steht dabei, open: auch ihr Fenster ist offen. Die Uhr läuft beim Hingehen weiter und wird danach noch einmal geprüft. */
async function visitFor(id, giver, { both = false, open = false } = {}) {
  for (let i = 0; i < 4; i++) {
    await quietHour(id);
    if (both) await talkTo(other(giver), id, { open: false });
    if (!await node(giver, village).isVisible()) await talkTo(giver, id);
    if (open && !await node(other(giver), village).isVisible()) await talkTo(other(giver), id);
    if (!await quietHour(id)) return;
  }
  throw new Error(`${id}: Das Hingehen dauert jedes Mal bis zum nächsten Gang`);
}
const S = {
  async prolog() {
    await newWorld(A, `Abnahme ${weg}`);
    await B.page.locator(way('join')).click();
    must('neue Welt über das Startmenü', (await connect(A, B)).ok);
    host = A;
    await bookShut();
    await scene('prolog.absturz', { timeout: 60000 });
    if (peace()) { await journalAction(A, 'peaceful'); must('friedliche Spielweise gewählt', await H.until(B, (d) => d.records().storySettings?.main?.peaceful === true, null, 8000)); }
    check(`Spielweise: ${peace() ? 'friedlich' : 'mit Gefahren'}`, ((await records(B)).storySettings?.main?.peaceful ?? false) === peace());
    await agree();
    await scene('prolog.empfang');
    await deed(pair, 'prolog', 'saat', { walk });
    await quiet('nach der ersten Saat');
    await meet('lindhain', 'market', [2, 2.5]);
    await visitFor('hedda', A);
    for (const event of ['village.quest.accept', 'village.quest.complete']) await confirmed(A, () => node(A, `${village} [data-key^="${event}:"]`).click());
    await closeVillage(A);
    await meet('lindhain', 'market', [2, 2.5]);
    await agree();
    await scene('prolog.lindhain');
    await quiet('nach der Ankunft in Lindhain');
    await step(pair, 'prolog', 'glimmerfaden');
    await evening(pair);
    await meet('weidenhang', 'path.start');
    await agree();
    await scene('prolog.glimmstein');
    await step(pair, 'prolog', 'frei');
    await bookStayed('Prolog');
    // Umarmung, wie mit der Geste aus der Leiste
    await go(B, (await standNear(B, (await H.dbg(A, (d) => d.me().pos)).map(Math.floor), { min: 1, max: 2 }))[0]);
    await H.both(pair, (p) => H.dbg(p, (d) => d.request('gesture.show', { kind: 'hug' })));
    must('umarmung: beginnt', (await H.both(pair, (p) => H.plays(p, 'umarmung', 8000))).every(Boolean));
    order.push('umarmung');
    await free('umarmung');
  },
  async altwald() {
    await morning();
    await bookShut();
    await visit(pair, 'altwald', 'auftakt', { walk, note: helper });
    await quiet('nach Jorins Bitte');
    await meet('altwald', 'story-stein', [1, 1.8], 'altwald.ankunft');
    await agree();
    await scene('altwald.stille');
    await meet('altwald', 'bruecke', [1.5, 2.5]);
    await agree();
    await scene('altwald.bruecke');
    const shrine = await anchorCell(A, 'altwald', 'schrein');
    await meet('altwald', 'schrein', [1, 1.8]);
    await aimCell(A, [shrine[0], shrine[1] - 1, shrine[2] + 1], [shrine[0] + 0.5, shrine[1] - 0.05, shrine[2] + 1.5]);
    await confirmed(A, () => A.page.keyboard.press('KeyT'));
    if (offen) { await atMark(B); await atMark(A); } else { await journalAction(B, 'agree'); await last(A, 'agree'); }
    await scene('altwald.erwachen');
    if (!peace()) { await step(pair, 'altwald', 'waechter'); await battle('altwald', 3); } else if ((await records(A)).story.altwald.step === 'waechter') await riddle('altwald', 'waechter', 'verbinden');
    await scene('altwald.vogelrufe');
    await step(pair, 'altwald', 'gabe');
    await meet('altwald', 'waechter');
    if (peace()) {
      await journalAction(A, 'agree');
      await close(B);
      check('die erste Zustimmung steht nach dem Neubeitritt noch', J((await records(B)).story.altwald.votes ?? {}).includes(await H.dbg(A, (d) => d.actorId)));
      await quiet('nach dem Neubeitritt');
      await last(B, 'agree');
    } else await agree();
    await scene('altwald.gabe');
    await deed(pair, 'altwald', 'probe', { walk });
    await visit(pair, 'altwald', 'heimkehr', { walk, note: helper, by: B });
    await scene('altwald.heimkehr');
    await step(pair, 'altwald', 'frei');
    await bookStayed('Altwald');
    await swap();
  },
  async spiegelsee() {
    await morning();
    await visit(pair, 'spiegelsee', 'auftakt', { walk, note: helper });
    await meet('spiegelsee', 'story-stein', [1, 1.8], 'spiegelsee.ankunft');
    await agree();
    await scene('spiegelsee.nachricht');
    await puzzle();
    await scene('spiegelsee.schleuse', { more: true });
    await scene('spiegelsee.waechter', { mid: peace() ? null : { at: 2, run: () => reload(B) } });
    if (!peace()) { await step(pair, 'spiegelsee', 'waechter'); await meet('spiegelsee', 'waechter', [1.6, 2.4]); await battle('spiegelsee', 3); } else { await meet('spiegelsee', 'waechter', [1.6, 2.4]); await calmDown(pair, 'spiegelsee'); }
    await scene('spiegelsee.glocke');
    await step(pair, 'spiegelsee', 'gabe');
    await meet('spiegelsee', 'waechter', [1, 1.8]);
    await agree();
    await scene('spiegelsee.gabe');
    await deed(pair, 'spiegelsee', 'probe', { walk });
    await visit(pair, 'spiegelsee', 'heimkehr', { walk, note: helper, by: B });
    await scene('spiegelsee.heimkehr');
    await step(pair, 'spiegelsee', 'frei');
  },
  async kammgebirge() {
    await morning();
    await visit(pair, 'kammgebirge', 'auftakt', { walk, note: helper });
    await meet('kammgebirge', 'story-stein', [1, 1.8], 'kammgebirge.ankunft');
    await agree();
    await scene('kammgebirge.tiefmine');
    const vein = await anchorCell(A, 'kammgebirge', 'erzader'), ore = [vein[0] - 2, vein[1] + 1, vein[2]];
    await Promise.all(pair.map((p, i) => walk(p, center(vein), { near: i ? 1.5 : 0.6 })));
    const aim = () => face(A, [ore[0] + 0.9, ore[1] + 0.5, ore[2] + 0.5]);
    await aim();
    must('Glimmererz im Blick', await H.until(A, (d, at) => d.target()?.hit?.join() === at.join(), ore, 8000));
    must('Glimmererz abgebaut', (await blow(A, aim))?.accepted);
    await agree();
    await step(pair, 'kammgebirge', 'winde');
    await quiet('nach der Erzader');
    await puzzle();
    await scene('kammgebirge.gatter');
    await meet('kammgebirge', 'waechter', [1.6, 2.4]);
    if (peace()) await riddle('kammgebirge', 'waechter', 'entlasten');
    else await battle('kammgebirge', 3, { pause: async () => {
      await close(host);
      const s = (await H.both(pair, records)).map((r) => r.story.kammgebirge);
      check('die erste Runde steht nach der Unterbrechung noch', s.every((x) => x.step === 'waechter' && x.encounter?.hits === 1), J(s));
      await quiet('nach der Unterbrechung im Kampf');
    } });
    await scene('kammgebirge.herz');
    await step(pair, 'kammgebirge', 'gabe');
    await meet('kammgebirge', 'waechter');
    await agree();
    await scene('kammgebirge.gabe');
    await deed(pair, 'kammgebirge', 'probe', { walk });
    await visit(pair, 'kammgebirge', 'heimkehr', { walk, note: helper });
    await scene('kammgebirge.heimkehr');
    await step(pair, 'kammgebirge', 'frei');
  },
  async moor() {
    await morning();
    await visit(pair, 'daemmermoor', 'auftakt', { walk, note: helper });
    await meet('daemmermoor', 'story-stein', [1, 1.8], 'daemmermoor.ankunft');
    await agree();
    await scene('daemmermoor.rufe');
    await puzzle();
    await scene('daemmermoor.irrlicht');
    await step(pair, 'daemmermoor', 'waechterin');
    await meet('daemmermoor', 'waechterin', [1.6, 2.4]);
    if (peace()) await riddle('daemmermoor', 'waechterin', 'heimleuchten'); else await battle('daemmermoor', 4);
    await scene('daemmermoor.heimweg', { mid: peace() ? { at: 4, run: () => reload(host) } : null });
    await step(pair, 'daemmermoor', 'gabe');
    await meet('daemmermoor', 'waechterin');
    await agree();
    await scene('daemmermoor.gabe');
    await deed(pair, 'daemmermoor', 'probe', { walk });
    await visit(pair, 'daemmermoor', 'heimkehr', { walk, note: helper, by: B });
    await scene('daemmermoor.heimkehr');
    await step(pair, 'daemmermoor', 'frei');
    await swap((state, [a]) => {
      const inv = state.records.inventory[a].items, need = { 'item.cloth': 2 };
      for (const p of PEOPLE) {
        for (const s of sideStoryOf(p.id).steps) if (s.request) need[s.request.itemId] = (need[s.request.itemId] ?? 0) + s.request.count;
        const want = sideStoryOf(p.id).reputation, rep = state.records.villageReputation ??= {};
        if ((rep[p.id]?.value ?? 0) < want) rep[p.id] = { value: want };
      }
      for (const [id, n] of Object.entries(need)) inv[id] = (inv[id] ?? 0) + n;
      helper(`A bekommt ${Object.entries(need).map(([id, n]) => `${n} × ${id}`).join(', ')}; alle Dorfbewohner bekommen die Freundschaft, ab der ihre Nebengeschichte beginnt`);
    });
  },
  async finale() {
    await morning();
    const at = (id) => anchorCell(A, 'himmelsinseln', id);
    await visit(pair, 'finale', 'auftakt', { walk, note: helper });
    await meet('himmelsinseln', 'story-stein', [1, 1.6]);
    await agree();
    await step(pair, 'finale', 'ballon');
    const c = await at('korb-tal'), floor = [c[0], c[1] - 1, c[2]];
    const basket = (g) => Promise.all([walk(A, [g[0] - 0.5, g[1], g[2] + 0.5]), walk(B, [g[0] + 1.5, g[1], g[2] + 0.5])]);
    await basket(c);
    await agree();
    await step(pair, 'finale', 'aufstieg');
    await quiet('Ballon geflickt');
    await basket(c);
    await useAt(A, floor, 'story.agree');
    await aimCell(B, floor);
    await B.page.keyboard.press('KeyQ');
    await scene('finale.ballonfahrt', { more: true });
    await scene('himmelsinseln.ankunft', { home: ISLAND });
    await puzzle();
    await scene('finale.windharfen', { more: true });
    await scene('finale.sturmwaechter', { home: ISLAND });
    if (!peace()) { await step(pair, 'finale', 'krone'); await meet('himmelsinseln', 'waechter', [1.6, 2.4]); await battle('finale', 5); } else await calmDown(pair, 'finale');
    await scene('finale.versoehnung', { home: ISLAND });
    await step(pair, 'finale', 'vereint');
    const plaza = await at('kronenplatz'), heart = await at('herz');
    await Promise.all([walk(A, center(plaza)), walk(B, [plaza[0] - 0.5, plaza[1], plaza[2] + 0.5])]);
    await aimCell(A, heart, heart.map((v) => v + 0.5));
    await confirmed(A, () => A.page.keyboard.press('KeyT'));
    await agree();
    await scene('finale.stein', { home: ISLAND });
    await step(pair, 'finale', 'gabe');
    await agree();
    await scene('finale.gabe', { more: true });
    await scene('finale.tal', { more: true });
    const credits = '[data-view="credits"][data-open="true"]';
    await H.both(pair, (p) => node(p, credits).waitFor({ timeout: 30000 }));
    for (const p of pair) await confirmed(p, () => node(p, `${credits} [data-act="skip"]`).click());
    await step(pair, 'folgejahr', 'jahr');
    await free('nach dem Abspann', ISLAND);
    await quiet('Folgejahr');
    const top = await at('korb-inseln');
    await basket(top);
    for (const p of pair) await useAt(p, [top[0], top[1] - 1, top[2]], 'story.travel');       // W7: beide stimmen zu
    must('beide fahren zurück ins Tal', (await H.both(pair, (p) => H.until(p, (d, g) => Math.abs(d.me().pos[1] - g[1]) < 1.5 && Math.hypot(d.me().pos[0] - g[0] - 0.5, d.me().pos[2] - g[2] - 0.5) < 3.5, c, 20000))).every(Boolean));
    await quiet('Rückfahrt');
  },
  async neben() {
    const main = (await records(host)).villagePace.main.day, begin = arg('--uhr')?.split(':').map(Number);
    await meet('lindhain', 'market', [2, 2.5]);
    for (const { id, name } of NEBEN) {
      const steps = sideStoryOf(id).steps, from = main + opensAfter(id);
      await quietHour(id, { from, why: `: offen ${opensAfter(id)} Tage nach dem Abspann an Tag ${main}` });       // Erst wenn die Geschichte offen ist
      if (begin) {
        let { day, minute } = await H.dbg(host, (d) => d.time());
        if (minute > begin[0] * 60 + begin[1]) do day += 1; while (!atWork(id, day));
        helper(`Uhr auf Tag ${day}, ${arg('--uhr')} Uhr gestellt (--uhr, ${name})`);
        await clockTo(pair, host, day, ...begin);
      }
      for (const [i, s] of steps.entries()) {
        const p = i === steps.length - 1 && i % 2 ? B : A, giver = s.kind === 'bring' ? A : p;     // die Bringware trägt A
        await visitFor(id, giver, { both: s.kind === 'together', open: s.kind === 'choose' });
        if (s.kind === 'choose') {
          // Jede wählt für sich, die zweite gleiche Antwort schließt ab und eröffnet die Szene
          await shot(giver, `neben-${id}`);
          await confirmed(giver, () => node(giver, `${village} [data-choice="${linden()}"]`).click());
          await node(other(giver), `${village} [data-choice="${linden()}"]`).click();
          break;
        }
        const button = node(giver, `${village} [data-key="village.side:"]`), lastStep = i === steps.length - 1;
        if (lastStep) {
          await shot(giver, `neben-${id}`);
          await button.click();
          break;
        }
        await confirmed(giver, () => button.click());
        await closeVillage(giver);
        if ((await H.film(A)).main) must(`${name}: keine Szene vor dem letzten Schritt`, false, J((await H.film(A)).main));
      }
      await scene(sideScene(id));
      check(`${name}: Nebengeschichte abgeschlossen, das Dorffenster ist zu`, (await H.both(pair, records)).every((r) => r.sideStory[id].step === SIDE_END) && !await node(A, village).isVisible() && !await node(B, village).isVisible());
    }
  },
  async feste() {
    for (const [i, id] of ['fruehling', 'sommer', 'herbst', 'winter'].entries()) {
      const now = await H.dbg(host, (d) => d.time());
      let day = 12 + 14 * i;
      while (day < now.day || (day === now.day && now.hour >= 15)) day += 56;
      await meet('weidenhang', 'path.start');
      const hour = id === 'winter' ? 18 : 12;
      helper(`Uhr auf Tag ${day}, ${hour} Uhr gestellt (Festtag)`);
      await clockTo(pair, host, day, hour);
      await quiet(`Festtag ${id}, noch am Hof`);
      await Promise.all([celebrate(id), scene(`fest.${id}`, { timeout: 150000 })]);
      const marker = `fest.${{ fruehling: 'spring', sommer: 'summer', herbst: 'autumn', winter: 'winter' }[id]}`;
      check(`${id}: Gabe und Vermerk kamen mit dem gemeinsamen Moment`, (await H.both(pair, records)).every((r) => r.story.folgejahr.done.includes(marker)));
      if (i === 0) await quiet('nach dem Mitfeiern');
    }
  },
  /** Jede Szene noch einmal aus dem Tagebuch, jedes Gerät für sich die Hälfte. */
  async wiedersehen() {
    const all = playable().map((s) => s.id), names = new Map(allScenes().map((s) => [s.id, s.name]));
    const listed = await H.both(pair, async (p) => { await openJournal(p, 'scenes'); const keys = await p.page.evaluate((w) => [...document.querySelectorAll(`${w} [data-view="scenes"] [data-key^="scene-"]`)].map((e) => [e.dataset.key.slice(6), e.textContent]), WIN); await command(p, 'close').click(); return keys; });
    check('das Tagebuch führt alle Szenen mit Namen', listed.every((l) => l.length === all.length && l.every(([id, text]) => text.includes(names.get(id)))), `${listed.map((l) => l.length)} von ${all.length}`);
    // Der Morgen kommt mitten im Wiedersehen: Die Karte nimmt jede Taste an sich und darf deshalb erst nach der Szene erscheinen.
    const long = byId.get('spiegelsee.nachricht'), card = '[data-glim-summary]', tomorrow = (await H.dbg(host, (d) => d.time().day)) + 1;
    await book(A);
    await command(A, `scene-${long.id}`).click();
    await H.plays(A, long.id);
    const [, held] = await Promise.all([
      H.dbg(host, async (d, day) => { const { clockFor, dayLengthOf } = await import(new URL('assets/js/os/store/apps/glimmer/sim/clock.js', document.baseURI).href); d.setClock(clockFor(dayLengthOf(d.records())).tickAt(day, 6, 0)); }, tomorrow),
      H.until(A, (d, day) => d.records().ledger.main?.day === day && !document.querySelector('[data-glim-summary]') && d.film().live?.id, tomorrow, 10000)]);
    await H.agree(A, (await H.film(A)).live.beat, 'Space');
    check('Morgen während des Wiedersehens: keine unsichtbare Karte, „Weiter“ gehört der Szene', held === long.id, J(held));
    await H.through([A], long, { together: false });
    await H.over(A);
    check('Morgen während des Wiedersehens: die Karte kommt nach der Szene', await node(A, card).waitFor({ timeout: 5000 }).then(() => true, () => false));
    await H.both(pair, dismiss);
    const before = J((await records(A)).story), seenBefore = J((await records(A)).sceneSeen), done = [], bad = [];
    await H.both(pair, async (p) => {
      for (const [i, id] of all.entries()) {
        if (i % 2 !== (p === A ? 0 : 1)) continue;
        await book(p);
        await command(p, `scene-${id}`).click();
        const l = await H.plays(p, id);
        if (!l?.view) { bad.push(`${id}: beginnt nicht`); continue; }
        const res = byId.get(id).agree === false ? null : await H.through([p], byId.get(id), { together: false });
        if (!await H.over(p) || !await H.hudShown(p)) bad.push(`${id}: endet nicht`);
        if (res && (res.hidden.length || res.warnings.length)) bad.push(`${id}: ${J([res.hidden, res.warnings])}`);
        done.push(id);
      }
    });
    check('jede Szene lässt sich aus dem Tagebuch noch einmal ganz ansehen', done.length === all.length && !bad.length, `${done.length} von ${all.length}${bad.length ? ` · ${bad.join(' · ')}` : ''}`);
    check('Wiedersehen ändert weder Geschichte noch Gedächtnis', J((await records(A)).story) === before && J((await records(A)).sceneSeen) === seenBefore);
  },
};
/** Morgenkarte wegklicken: Sie nimmt die erste Taste an sich, auch das J für das Tagebuch. */
async function dismiss(p) {
  const button = node(p, '[data-glim-summary] [data-act="close"]');
  if (await button.isVisible().catch(() => false)) await button.click({ timeout: 5000 }).catch(() => {});
}
/** Tagebuch bei den Szenen aufschlagen, auch wenn genau jetzt der Morgen kommt. */
async function book(p) {
  for (let i = 0; i < 3; i++) {
    await dismiss(p);
    if (await openJournal(p, 'scenes').then(() => true, () => false)) return;
  }
  await openJournal(p, 'scenes');
}
/** Friedliche Frage, die nicht in der Szene gestellt wird: im Tagebuch, beide gleich, danach die Handlung. */
async function riddle(chapter, stepId, answer) {
  if ((await records(A)).story[chapter].step !== stepId) return;
  await meet(chapter, stepId, [1.6, 2.4]);               // beide müssen nah am Wächter stehen
  await vote(pair, answer);
  await calmDown(pair, chapter);
}
/** Zum Festplatz gehen und beitragen (G21). Mit dem zweiten Beitrag beginnt die Szene, am Lichterabend mit dem Faden auf die große Laterne. */
async function celebrate(id) {
  const at = center(await anchorCell(A, 'lindhain', 'market'));
  await H.both(pair, (p) => walk(p, at, { near: p === A ? 2 : 3 }));
  for (const p of pair) await contribute(p, { walk });
  if (id === 'winter') await lightLamp(B);
}

const KAPITEL = ['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'moor', 'finale', 'neben', 'feste', 'wiedersehen'];
/** Reihenfolge, in der die Szenen auf diesem Weg kommen müssen. */
const folge = () => ['prolog.absturz', 'prolog.empfang', 'prolog.lindhain', 'prolog.glimmstein', 'umarmung',
  'altwald.ankunft', 'altwald.stille', 'altwald.bruecke', 'altwald.erwachen', 'altwald.vogelrufe', 'altwald.gabe', 'altwald.heimkehr',
  'spiegelsee.ankunft', 'spiegelsee.nachricht', 'spiegelsee.schleuse', 'spiegelsee.waechter', 'spiegelsee.glocke', 'spiegelsee.gabe', 'spiegelsee.heimkehr',
  'kammgebirge.ankunft', 'kammgebirge.tiefmine', 'kammgebirge.gatter', 'kammgebirge.herz', 'kammgebirge.gabe', 'kammgebirge.heimkehr',
  'daemmermoor.ankunft', 'daemmermoor.rufe', 'daemmermoor.irrlicht', 'daemmermoor.heimweg', 'daemmermoor.gabe', 'daemmermoor.heimkehr',
  'finale.ballonfahrt', 'himmelsinseln.ankunft', 'finale.windharfen', 'finale.sturmwaechter', 'finale.versoehnung', 'finale.stein', 'finale.gabe', 'finale.tal',
  ...NEBEN.map((p) => sideScene(p.id)), 'fest.fruehling', 'fest.sommer', 'fest.herbst', 'fest.winter'];

async function load(name, world) {
  await node(A, '[data-field="world-file"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(H.encodeWorld(world)) });
  await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
  await H.enter(A, B, world.worldId);
  host = A;
  worldId = world.worldId;
}
let failed = false;
async function guarded(what, fn) {
  const t0 = Date.now();
  try { await fn(); return true; } catch (err) {
    failed = true;
    check(`${what} ohne Abbruch`, false, err.stack);
    for (const p of pair) { await shot(p, `abbruch-${what}-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.dbg(p, (d) => ({ film: d.film(), pos: d.me().pos, time: d.time(), story: d.records().story })).catch(() => null))?.slice(0, 1800)}`); }
    return false;
  } finally { metrics.stations[`${weg} ${what}`] = Math.round((Date.now() - t0) / 1000); t.note(`${weg} · ${what}: ${metrics.stations[`${weg} ${what}`]} s`); }
}
async function playthrough(name) {
  weg = name;
  order = [];
  host = A;
  const from = arg('--ab') ?? 'prolog', to = arg('--bis') ?? (name === 'friedlich' ? 'wiedersehen' : 'feste');
  if (from !== 'prolog') await load('stand.world', decodeWorld(fs.readFileSync(arg('--stand'), 'utf8'), { blocks: blockTable(), validatePlace }));
  for (const station of KAPITEL.slice(KAPITEL.indexOf(from), KAPITEL.indexOf(to) + 1)) {
    if (!await guarded(station, S[station])) break;
    worldId ??= await H.dbg(A, (d) => d.sim.readState().worldId);
    await keep(station);
    check(`${station}: beide tragen denselben Stand`, !!await sameLive(A, B, 15000));
    await H.both(pair, (p) => shot(p, `nach-${station}-${p.tag}`));
  }
  if (from === 'prolog' && KAPITEL.indexOf(to) >= KAPITEL.indexOf('feste')) {
    const seen = (await H.film(A).catch(() => null))?.seen ?? {}, FOLGE = folge();
    check(`alle ${FOLGE.length} Szenen spielten von selbst, in der richtigen Reihenfolge`, J(order) === J(FOLGE), J(order.length === FOLGE.length ? '' : order));
    check('keine Szene wurde übersprungen', Object.keys(seen).length === playable().length && Object.values(seen).every((s) => s.how === 'gespielt'), J(Object.entries(seen).filter(([, s]) => s.how !== 'gespielt')));
  }
  await H.both(pair, (p) => H.leave(p).catch(async () => { await p.page.reload(); await desktop(p.page); await storeInstall(p.page); }));
  worldId = null;
}
async function oldWorlds() {
  weg = 'alt';
  order = [];
  const read = (file) => { const w = decodeWorld(fs.readFileSync(path.join(PLAN, file), 'utf8'), { blocks: blockTable(), validatePlace }); return w; };
  const untouched = async (what) => {
    const seen = await H.until(A, (d) => (d.film().known ? d.film().seen : null), null, 15000);
    await quiet(what);
    check(`${what}: alles Vergangene steht als „alt“ im Tagebuch, nichts wurde nachgeholt`, !!seen && Object.values((await H.film(A)).seen).every((s) => s.how === 'alt'), J((await H.film(A)).seen));
  };
  await guarded('Fassung 1.0 nach dem Abspann', async () => {
    const w = read('tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world');
    w.worldId = 'w-abnahme-alt-a';
    await load('alt.world', w);
    await untouched('Welt aus 1.0');
    await H.both(pair, async (p, i) => walk(p, center(await anchorCell(p, 'lindhain', 'market')), { near: p === A ? 2 : 2.5 }));
    // Heddas Geschichte steht seit 1.0 beim Holz: die beiden letzten Schritte im Dorffenster
    await visitFor('hedda', A);
    await confirmed(A, () => node(A, `${village} [data-key="village.side:"]`).click());
    await closeVillage(A);
    await quiet('Heddas Holz');
    await visitFor('hedda', A, { both: true });
    await node(A, `${village} [data-key="village.side:"]`).click();
    await scene('neben.hedda');
    await meet('weidenhang', 'path.start');
    helper('Uhr auf Tag 26, 12 Uhr gestellt (Sommertafel)');
    await clockTo(pair, host, 26, 12);
    await Promise.all([celebrate('sommer'), scene('fest.sommer', { timeout: 150000 })]);
    await H.both(pair, H.leave);
  });
  await guarded('Welt mitten in der Geschichte', async () => {
    const w = read('berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world');
    w.worldId = 'w-abnahme-alt-b';
    await load('mitten.world', w);
    await untouched('Welt nach dem Altwald');
    await morning();
    await visit(pair, 'spiegelsee', 'auftakt', { walk, note: helper });
    await meet('spiegelsee', 'story-stein', [1, 1.8], 'spiegelsee.ankunft');
    await agree();
    await scene('spiegelsee.nachricht');
    await H.both(pair, H.leave);
  });
}

const want = arg('--weg');
if (!want || want === 'kampf') await playthrough('kampf');
if (!want || want === 'friedlich') await playthrough('friedlich');
if (!want || want === 'alt') await oldWorlds();
const bad = t.done(pair.flatMap((p) => p.logs));
t.note(`Dauer ${((Date.now() - started) / 1000).toFixed(0)} s`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad || failed ? 1 : 0);
