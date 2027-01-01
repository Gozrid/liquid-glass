// cs-system.mjs — Systemtor der Szenen (A9): was szene.mjs nicht je Szene prüft. Zwei Store-Profile, echte Verbindung, eigene Probeszenen.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-system.mjs
//
// Versetzen hinter der Blende samt geladener Umgebung · stehende Uhr und wache Verbindung · Abbruch durch Neuladen und Rückkehr · Neustart beider ·
// Wechsel der Gastgeberin mitten in der Szene · fehlerhafte Szene · Stimmen, Regler und Dorfgespräch · weniger Bewegung · Tastatur ·
// allein genügt die eigene Zustimmung · Bildrate gegen das Spiel · alte Musterwelten spielen nichts nach.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, assertServer, closeAll, desktop, launch, runDir, sleep, storeInstall, tally } from '../lib.mjs';
import { WIN, connect, sameLive, stateIs, way } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { sceneWorld, playedWorld } from '../szenen/welt.mjs';
import { PROBE, FEHLER } from '../szenen/probe.js';
import { mod } from '../lib.mjs';

await assertServer();
const run = runDir('cs-system', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const extra = [...PROBE, FEHLER], scenes = allScenes(extra), t = tally(), logs = [], metrics = { address: BASE, checkout: WHERE };
const J = JSON.stringify, browser = await launch(), byId = (id) => scenes.find((s) => s.id === id);
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 72 });
const beatIs = (p, b, timeout = 40000) => H.until(p, (d, b) => { const l = d.film().live; return l?.phase === 'spielt' && l.beat === b ? l : null; }, b, timeout);
const fps = (p, ms) => p.page.evaluate((ms) => new Promise((done) => { const t0 = performance.now(), gaps = []; let last = t0; const f = (now) => { gaps.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else { gaps.sort((a, b) => a - b); done({ fps: Math.round((gaps.length / (now - t0)) * 1000), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)] * 10) / 10 }); } }; requestAnimationFrame(f); }), ms);
async function section(name, fn) { const t0 = Date.now(); try { await fn(); } catch (err) { t.check(`${name}: ohne Abbruch`, false, err.stack); for (const p of [A, B]) { await shot(p, `abbruch-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.film(p).catch(() => null))}`); } } t.note(`${name}: ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
/** App nach dem Neuladen wieder öffnen. */
async function reopen(p) { await desktop(p.page); await storeInstall(p.page); if (!await stateIs(p, 'menu')) throw new Error('Startmenü fehlt nach dem Neuladen'); }

const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer', extra), H.profile(browser, 'B', 'computer', extra)]), pair = [A, B];
const world = sceneWorld(byId('probe.alles'), { scenes });
world.records.sceneSeen = { ...world.records.sceneSeen, 'probe.alles': { day: 3, how: 'alt' }, 'probe.kurz': { day: 3, how: 'alt' } };

await section('Weit weg', async () => {
  await H.play(A, B, world);
  await sleep(1500);
  const before = await H.dbg(A, (d) => ({ me: d.me().pos, tick: d.tick() }));
  metrics.spiel = await fps(A, 2500);
  // je Bild mitschreiben: Schwarz, wenn versetzt wird; Umgebung da, wenn die Blende aufgeht
  await H.dbg(A, (d) => { window.__spur = []; const f = () => { const l = d.film().live; if (l) window.__spur.push([l.phase, Number(l.black.toFixed(2)), d.stats().queued, d.me().pos.map(Math.round).join()]); if (window.__spur.length < 4000) requestAnimationFrame(f); }; f(); });
  await H.dbg(A, (d) => d.startScene('probe.fern'));
  const live = await H.both(pair, (p) => H.plays(p, 'probe.fern'));
  t.check('beide spielen die entfernte Szene', live.every(Boolean));
  const spur = await A.page.evaluate(() => window.__spur), first = spur.findIndex((s) => s[0] === 'spielt'), jump = spur.findIndex((s) => s[3] !== spur[0][3]);
  t.check('versetzt wird hinter der geschlossenen Blende', jump > 0 && spur[jump][1] === 1, J({ jump, ...spur[jump] }));
  t.check('die Blende geht erst auf, wenn die Umgebung geladen ist', spur[first][1] > 0.9, J(spur[first]));
  metrics.blendeBilder = first;
  await H.until(A, (d) => d.film().live?.t > 0.8, null, 4000);
  await shot(A, '1-lindhain');
  const market = await H.dbg(A, (d) => ({ a: d.me().pos, b: d.other().pos, tick: d.tick() })), other = await H.dbg(B, (d) => ({ me: d.me().pos, tick: d.tick() }));
  t.check('beide Figuren stehen wirklich in Lindhain, auf beiden Geräten gleich', Math.hypot(market.a[0] - before.me[0], market.a[2] - before.me[2]) > 20 && Math.hypot(...market.b.map((v, i) => v - other.me[i])) < 0.6, J({ before: before.me, market, other }));
  // Uhr steht, Verbindung bleibt länger wach als jede Frist ohne Lebenszeichen
  await H.both(pair, (p) => beatIs(p, 1));
  await sleep(17000);
  const later = await H.both(pair, (p) => H.dbg(p, (d) => d.tick()));
  t.check('17 Sekunden an einem Text: die Uhr steht, die Verbindung bleibt wach', later.every((v) => Math.abs(v - market.tick) <= 1) && await stateIs(A, 'playing', 100) && await stateIs(B, 'playing', 100), `${market.tick} → ${later}`);
});

await section('Abbruch und Rückkehr', async () => {
  await H.agree(A, 1);
  await H.until(B, (d) => d.film().main?.next.length === 1, null, 4000);
  const run1 = (await H.film(A)).main.run;
  await B.page.reload();
  t.check('B lädt neu: A hält an', await stateIs(A, 'paused', 20000));
  await A.page.locator(`${WIN} .glim-panel [data-act="again"]`).click();
  await reopen(B);
  await B.page.locator(way('join')).click();
  t.check('B kommt zurück', (await connect(A, B)).ok);
  const back = await H.both(pair, (p) => beatIs(p, 1));
  const f = await H.film(A);
  t.check('es geht am Anfang des laufenden Abschnitts weiter, ohne alte Zustimmung', back.every(Boolean) && f.main.run > run1 && !f.main.next.length, J(f.main));
});

await section('Neustart beider und Wechsel der Gastgeberin', async () => {
  await H.both(pair, (p) => H.agree(p, 1));
  await H.both(pair, (p) => beatIs(p, 2));
  await H.both(pair, H.leave);
  await H.enter(B, A, world.worldId);
  t.check('B führt jetzt', await H.dbg(B, (d) => d.role) === 'host');
  const back = await H.both(pair, (p) => beatIs(p, 2));
  t.check('nach dem Wechsel geht es im selben Abschnitt weiter', back.every(Boolean), J((await H.film(B)).main));
  await Promise.all([H.agree(A, 2, 'Space'), H.agree(B, 2, 'Enter')]);
  t.check('Leertaste und Eingabetaste führen weiter', (await H.both(pair, (p) => beatIs(p, 3))).every(Boolean));
  metrics.szene = await fps(B, 2200);
  t.check('die Szene endet, beide spielen am Marktplatz weiter', (await H.both(pair, (p) => H.over(p))).every(Boolean) && (await H.film(A)).seen['probe.fern']?.how === 'gespielt');
  await sleep(700);
  t.check('gleicher Stand auf beiden Geräten', !!await sameLive(A, B, 12000));
  t.check('Bildrate der Szene nicht schlechter als im Spiel', metrics.szene.fps >= metrics.spiel.fps * 0.9, J({ spiel: metrics.spiel, szene: metrics.szene }));
});

await section('Fehlerhafte Szene', async () => {
  await H.dbg(B, (d) => d.startScene('probe.fehler'));
  const how = await H.until(A, (d) => (d.film().seen['probe.fehler'] && !d.film().main ? d.film().seen['probe.fehler'].how : null), null, 15000);
  t.check('beendet sich auf beiden Geräten von selbst', how === 'fehler' && (await H.both(pair, (p) => H.over(p))).every(Boolean), how);
  const [x, y] = [await H.dbg(B, (d) => d.tick()), (await sleep(600), await H.dbg(B, (d) => d.tick()))];
  t.check('das Spiel läuft weiter', y > x + 5 && await H.hudShown(A) && await H.hudShown(B));
  t.check('der Fehler steht im Protokoll', [...A.logs, ...B.logs].some((l) => /Szene probe\.fehler abgebrochen/.test(l)));
});

await section('Stimmen', async () => {
  const said = await H.dbg(A, (d) => d.audio().voice);
  t.check('Hedda hat gesprochen', said.said > 0 && said.volume > 0, J(said));
  await A.page.keyboard.press('Escape');
  const knob = A.page.locator(`${WIN} .glim-panel [data-act="voice"]`);
  t.check('Regler „Stimmen“ im Spielmenü', /^Stimmen: /.test(await knob.textContent()));
  await shot(A, '2-spielmenue');
  for (let i = 0; i < 5 && !/aus$/i.test(await knob.textContent()); i++) await knob.click();
  t.check('er lässt sich abschalten und bleibt gemerkt', await H.dbg(A, (d) => d.audio().voice.volume) === 0 && await A.page.evaluate(() => JSON.parse(localStorage.getItem('glimmer.audio')).voice) === 0, await knob.textContent());
  for (let i = 0; i < 5 && await H.dbg(A, (d) => d.audio().voice.volume) === 0; i++) await knob.click();
  await A.page.locator(`${WIN} .glim-panel [data-act="resume"]`).click();
});

await section('Weniger Bewegung', async () => {
  await B.page.emulateMedia({ reducedMotion: 'reduce' });
  await H.dbg(B, (d) => d.startScene('probe.alles'));
  const ok = await H.both(pair, (p) => H.plays(p, 'probe.alles'));
  await sleep(900);
  const a = await H.dbg(B, (d) => d.view().eye); await sleep(500); const b = await H.dbg(B, (d) => d.view().eye);
  t.check('die Fahrt steht still, die Szene läuft', ok.every(Boolean) && Math.hypot(...a.map((v, i) => v - b[i])) < 0.01, J([a, b]));
  await H.both(pair, H.skip);
  t.check('Überspringen beendet sie', (await H.both(pair, (p) => H.over(p))).every(Boolean));
  await B.page.emulateMedia({ reducedMotion: 'no-preference' });
  await H.both(pair, H.leave);
});

await section('Dorfgespräch und offene Eingaben', async () => {
  // Beide stehen bei Hedda. Wer spricht, hört ihre Stimme, die andere aus der Richtung das kurze „hm-hm“.
  const near = sceneWorld({ id: 'probe.hedda', name: 'Bei Hedda', place: 'lindhain', after: { side: 'hedda' }, cast: {}, beats: [] }, { scenes });
  near.worldId = 'w-eingaben';
  // Sonst erledigt das Gespräch mit Hedda den Schritt „jahr“ des Folgejahrs (G22), und dessen Klang geht dem „hm-hm“ vor
  near.records.story.folgejahr = { step: 'geschichten', done: ['jahr'] };
  await H.play(A, B, near);
  await H.until(A, (d) => d.film().known, null, 15000);
  const heard = (p) => H.dbg(p, (d) => ({ hm: d.audio().sounds.played['village.talk'] ?? 0, said: d.audio().voice.said }));
  const x = await H.both(pair, heard);
  await H.dbg(A, (d) => d.request('village.talk', { personId: 'hedda' }));
  await H.until(B, (d, n) => (d.audio().sounds.played['village.talk'] ?? 0) > n, x[1].hm, 6000);
  const y = await H.both(pair, heard);
  t.check('Gespräch: die andere hört „hm-hm“, die Sprechende nicht', y[1].hm === x[1].hm + 1 && y[0].hm === x[0].hm && y[1].said === x[1].said, J([x, y]));

  // Szene beginnt bei gehaltenem Faden, offenem Inventar (A) und gedrückter Lauftaste (B)
  await H.dbg(A, (d) => { const { pos } = d.me(); return d.request('thread.hold', { target: [pos[0] + 1.5, pos[1] + 1.5, pos[2] + 1.5] }); });
  const held = !!await H.until(A, (d) => d.thread(), null, 4000);
  const bag = (p) => p.page.evaluate((w) => document.querySelector(`${w} [data-view="inventory"]`)?.dataset.open === 'true', WIN);
  await A.page.keyboard.press('KeyE');
  const open = await bag(A), start = await H.dbg(B, (d) => d.me().pos);
  await B.page.keyboard.down('KeyW');
  const walks = !!await H.until(B, (d, p) => Math.hypot(d.me().pos[0] - p[0], d.me().pos[2] - p[2]) > 0.2, start, 3000);
  await H.dbg(A, (d) => d.startScene('probe.kurz'));
  await H.both(pair, (p) => H.plays(p, 'probe.kurz'));
  const p0 = await H.dbg(B, (d) => d.me().pos);
  await sleep(500);
  const p1 = await H.dbg(B, (d) => d.me().pos), closed = !(await bag(A));
  t.check('Inventar zu, Laufen angehalten', open && walks && closed && Math.hypot(...p0.map((v, i) => v - p1[i])) < 0.05, J({ open, walks, closed, p0, p1 }));
  await H.both(pair, (p) => H.over(p));
  t.check('der gehaltene Faden ist gelöst', held && !(await H.dbg(A, (d) => d.thread())), J({ held }));
  await B.page.keyboard.up('KeyW');
  const from = await H.dbg(B, (d) => d.me().pos);
  for (const key of ['KeyW', 'KeyS']) { await B.page.keyboard.down(key); await sleep(500); await B.page.keyboard.up(key); if (Math.hypot(...(await H.dbg(B, (d) => d.me().pos)).map((v, i) => v - from[i])) > 0.2) break; }
  t.check('danach sind Laufen und Inventar wieder frei', Math.hypot(...(await H.dbg(B, (d) => d.me().pos)).map((v, i) => v - from[i])) > 0.2 && (await A.page.keyboard.press('KeyE'), await bag(A)));
  await A.page.keyboard.press('KeyE');
  await H.both(pair, H.leave);
});

await section('Allein', async () => {
  // Die Sitzung verlangt immer zwei. Prüfseiten starten die Partie mit solo: true, dort genügt die eigene Zustimmung.
  const out = await A.page.evaluate(async (state) => {
    const { createPlay } = await import(new URL('assets/js/os/store/apps/glimmer/play.js', document.baseURI).href);
    const root = document.createElement('div');
    root.className = 'glim';
    root.style.cssText = 'position:fixed;inset:0;display:flex;z-index:99999';
    document.body.append(root);
    const play = createPlay({ root, role: 'host', actorId: Object.keys(state.actors)[0], checkpoint: state, solo: true }), d = play.debug;
    const wait = async (fn, ms = 40000) => { const end = Date.now() + ms; while (!fn()) { if (Date.now() > end) return false; await new Promise((r) => setTimeout(r, 40)); } return true; };
    const began = await wait(() => d.film().live?.phase === 'spielt'), who = d.film().main?.who.length;
    root.querySelector('.glim-scene [data-act="skip"]').click();
    const done = await wait(() => d.film().seen['probe.alles'], 8000), how = d.film().seen['probe.alles']?.how;
    play.dispose();
    root.remove();
    return { began, who, done, how };
  }, sceneWorld(byId('probe.alles'), { scenes }));
  t.check('allein genügt die eigene Zustimmung', out.began && out.who === 1 && out.done && out.how === 'uebersprungen', J(out));
});

await section('Alte Welten', async () => {
  const saves = path.join(PLAN, 'tests/fixtures/saves');
  for (const file of fs.readdirSync(saves).filter((f) => /\.glimmertal\.world$/.test(f) && !f.startsWith('world-v'))) {
    const old = JSON.parse(fs.readFileSync(path.join(saves, file), 'utf8')).world;
    old.worldId = `w-${file.replace(/[^a-z0-9]/g, '').slice(0, 24)}`;            // mehrere Musterwelten tragen dieselbe Kennung
    const text = H.encodeWorld(old);
    await H.node(A, '[data-field="world-file"]').setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
    await A.page.locator(`${WIN} .glim-world[data-world="${old.worldId}"]`).waitFor();
    await H.enter(A, B, old.worldId);
    const f = await H.until(A, (d) => (d.film().known ? d.film() : null), null, 15000);
    await sleep(1500);
    const now = await H.film(A), tick = await H.dbg(B, (d) => d.tick());
    const before = old.records.sceneSeen ?? {};                                  // Welten ab 1.1 bringen ihre gesehenen Szenen schon mit
    t.check(`${file}: lädt, spielt weiter und beginnt nichts nachträglich`, !!f && !now.live && !now.main && Object.entries(now.seen).every(([id, s]) => s.how === 'alt' || J(s) === J(before[id])) && tick > (old.clock?.tick ?? 0), J(now.seen));
    t.check(`${file}: gleicher Stand auf beiden Geräten`, !!await sameLive(A, B, 14000));
    await H.both(pair, H.leave);
  }
});

for (const p of pair) logs.push(...p.logs);
const bad = t.done(logs, /WebGL warning|pointer lock|GPU stall due to ReadPixels|Automatic fallback to software WebGL|Szene probe\.fehler abgebrochen/);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad ? 1 : 0);
