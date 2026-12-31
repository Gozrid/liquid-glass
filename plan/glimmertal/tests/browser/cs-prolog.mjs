// cs-prolog.mjs — Prologtor der Szenen (Stufe B): eine wirklich neue Welt über das Startmenü, von der ersten Sekunde bis „frei“, mit allen Szenen.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-prolog.mjs
//
// Das Szenentor prüft jede Szene in einer gebauten Welt. Hier zählt der Zusammenhang: Beginn der neuen Welt (S04) · Tagebuch, Wege und Gespräch
// zwischen den Szenen · S05, S06, S07 über ihre echten Schritte · nichts spielt doppelt · Umarmung (S03): einmal am Tag, gehaltene Taste,
// Blick und Platz danach, im Haus, sofort zu Ende beim Tippen.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { WIN, connect, newWorld, sameLive, way } from './1i-licht-mess.mjs';
import { face } from './2i-hof-hilfen.mjs';
import { command, confirmed, journalAction, node, openJournal } from './6i-hilfen.mjs';
import { anchorCell, center, go, records, standNear, step } from './7q-hilfen.mjs';
import { deed, evening } from './dorf-hilfen.mjs';
import * as H from './szene-hilfen.mjs';

await assertServer();
const run = runDir('cs-prolog', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const byId = new Map(allScenes().map((s) => [s.id, s])), t = tally(), metrics = { address: BASE, checkout: WHERE, walked: [], scenes: {} };
const J = JSON.stringify, browser = await launch(), started = Date.now();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'hoch')]), pair = [A, B];
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 70 });
const spot = (p) => H.dbg(p, (d) => ({ pos: d.me().pos, yaw: d.view().yaw ?? null, eye: d.view().eye, tick: d.tick() }));
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const seen = async () => (await H.film(A)).seen;

/** Eine fällige Szene beginnt von selbst, wird gemeinsam durchgespielt und gibt das Spiel wieder frei. */
async function scene(id, timeout) {
  const t0 = Date.now(), live = await H.both(pair, (p) => H.plays(p, id, timeout));
  if (!t.check(`${id}: beginnt von selbst auf beiden Geräten`, live.every(Boolean), live.every(Boolean) ? `nach ${((Date.now() - t0) / 1000).toFixed(1)} s` : J(await H.film(A)))) throw new Error(`${id} beginnt nicht`);
  const res = await H.through(pair, byId.get(id), { check: (name, ok, extra) => t.check(`${id}: ${name}`, ok, extra) });
  t.check(`${id}: beide sehen alle Abschnitte`, J(res.beats.A) === J(res.beats.B) && res.beats.A.length === byId.get(id).beats.length, J(res.beats.A));
  t.check(`${id}: danach läuft das Spiel weiter`, (await H.both(pair, (p) => H.over(p))).every(Boolean) && await H.hudShown(A) && await H.hudShown(B));
  metrics.scenes[id] = (Date.now() - t0) / 1000;
}
const quiet = async (what) => { await sleep(1500); const f = await H.film(A); t.check(`${what}: keine weitere Szene`, !f.live && !f.main, J(f.main)); };
async function meet(placeId, anchorId, near = [1, 1.8]) {
  const at = await anchorCell(A, placeId, anchorId);
  await Promise.all(pair.map((p, i) => go(p, center(at), { near: near[i], log: metrics.walked })));
}
/** Beide stimmen im Tagebuch zu. Nach der zweiten Stimme beginnt gleich die Szene und schließt das Tagebuch selbst. */
const agree = async () => { await journalAction(A, 'agree'); await openJournal(B); await command(B, 'agree').click(); };

let failed = false;
try {
  await newWorld(A, 'Prolog mit Szenen');
  await B.page.locator(way('join')).click();
  if (!(await connect(A, B)).ok) throw new Error('Die Profile spielen nicht gemeinsam');
  await scene('prolog.absturz', 60000);
  const clock = await H.dbg(A, (d) => d.tick());
  t.check('Neue Welt: Die Uhr stand, der Prolog beginnt bei der Bruchlandung', clock < 200 && (await records(B)).story.prolog.step === 'bruchlandung', `Schritt ${clock}`);
  await shot(B, '1-nach-dem-absturz');
  await quiet('Nach dem Absturz');

  await agree();
  await scene('prolog.empfang');
  await deed(pair, 'prolog', 'saat');
  await quiet('Nach der ersten Saat');

  await meet('lindhain', 'market', [2, 2.5]);
  const village = '[data-view="village"]:not([hidden])';
  for (let i = 0; i < 6 && !await node(A, village).isVisible(); i++) {
    const cell = (await H.dbg(A, (d) => d.people().find((e) => e.id === 'hedda').pos)).map(Math.floor), spots = await standNear(A, cell, { min: 1, max: 3 });
    await go(A, spots[i % spots.length]).catch(() => {});
    const now = await H.dbg(A, (d) => d.people().find((e) => e.id === 'hedda').pos);
    await face(A, [now[0], now[1] + 1.1, now[2]]);
    if (await H.until(A, (d) => d.use()?.panel === 'village' && d.use().personId === 'hedda', null, 2500)) { await A.page.keyboard.press('KeyQ'); await node(A, village).waitFor(); }
  }
  for (const event of ['village.quest.accept', 'village.quest.complete']) await confirmed(A, () => node(A, `${village} [data-key^="${event}:"]`).click());
  await node(A, `${village} [data-act="close"]`).click();
  await meet('lindhain', 'market', [2, 2.5]);
  await agree();
  await scene('prolog.lindhain');
  await step(pair, 'prolog', 'glimmerfaden');
  await quiet('Nach der Ankunft');

  await evening(pair, t.note);
  await meet('weidenhang', 'path.start');
  await agree();
  await scene('prolog.glimmstein');
  await step(pair, 'prolog', 'frei');
  t.check('Beide tragen den Glimmerfaden', (await H.both(pair, records)).every((r) => r.ability?.thread));
  await quiet('Nach dem Glimmstein');
  t.check('Jede Prologszene genau einmal gespielt', J(Object.entries(await seen()).map(([id, s]) => `${id}:${s.how}`).sort()) === J(['prolog.absturz', 'prolog.empfang', 'prolog.glimmstein', 'prolog.lindhain'].map((id) => `${id}:gespielt`)), J(await seen()));

  // ---------- Umarmung ----------
  const hug = () => H.both(pair, (p) => H.dbg(p, (d) => d.request('gesture.show', { kind: 'hug' })));
  await go(B, (await standNear(B, (await H.dbg(A, (d) => d.me().pos)).map(Math.floor), { min: 1, max: 2 }))[0]);
  await sleep(500);
  const before = await H.both(pair, spot);
  await hug();
  const live = await H.both(pair, (p) => H.plays(p, 'umarmung', 6000)), t0 = Date.now();
  t.check('Umarmung: beginnt ohne Zustimmung und ohne Knöpfe', live.every(Boolean) && !await node(A, '.glim-scene-row').isVisible() && await node(A, '.glim-scene').getAttribute('data-bars') === 'false');
  await sleep(1500);
  await H.both(pair, (p) => shot(p, `2-umarmung-${p.tag}`));
  await B.page.keyboard.down('KeyW');                                       // wer schon wieder losläuft, bleibt bis zum Ende stehen
  t.check('Umarmung: ist kurz', (await H.both(pair, (p) => H.over(p, 12000))).every(Boolean) && Date.now() - t0 < 9000, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await B.page.keyboard.up('KeyW');
  await sleep(600);
  const after = await H.both(pair, spot);
  t.check('Umarmung: beide stehen und blicken danach wie zuvor', far(before[0].pos, after[0].pos) < 0.05 && Math.abs(before[0].yaw - after[0].yaw) < 0.01 && far(before[0].eye, after[0].eye) < 0.2 && far(before[1].pos, after[1].pos) < 0.6, J({ before, after }));
  t.check('Umarmung: Uhr und HUD laufen gleich weiter', after[0].tick > before[0].tick && after[0].tick - before[0].tick < 160 && await H.hudShown(A) && await H.hudShown(B), `${before[0].tick} → ${after[0].tick}`);
  const from = (await spot(B)).pos;
  for (const key of ['KeyW', 'KeyS', 'KeyA', 'KeyD']) { await B.page.keyboard.down(key); await sleep(400); await B.page.keyboard.up(key); if (far((await spot(B)).pos, from) > 0.2) break; }
  t.check('Umarmung: Laufen ist danach frei', far((await spot(B)).pos, from) > 0.2);
  await sleep(3500);
  await go(B, (await standNear(B, (await H.dbg(A, (d) => d.me().pos)).map(Math.floor), { min: 1, max: 2 }))[0]);
  await hug();
  const both = await H.until(A, (d) => Object.values(d.records().gesture ?? {}).filter((g) => g?.kind === 'hug' && g.with).length === 2, null, 4000);
  await quiet('Zweite Umarmung am selben Tag');
  t.check('Zweite Umarmung am selben Tag: Die Geste selbst zeigt sich weiter', !!both);
  // im Haus, eng: die Kamera bleibt im Raum. Ein Tippen beendet sie für beide.
  await meet('weidenhang', 'door', [1, 1.8]);
  const door = await anchorCell(A, 'weidenhang', 'door'), inside = [];
  for (const p of pair) { await go(p, center([door[0] + inside.length, door[1], door[2] - 3])).catch((err) => t.note(err.message.slice(0, 200))); inside.push((await spot(p)).pos); }
  await H.dbg(A, (d) => d.startScene('umarmung'));
  await H.both(pair, (p) => H.plays(p, 'umarmung', 8000));
  const buried = [];
  for (let i = 0; i < 4; i++) { await sleep(700); await shot(A, `3-haus-${i + 1}`); buried.push(await H.dbg(A, (d) => { const e = d.view().eye.map(Math.floor); return d.blocks.list[d.world.getIndex(...e)]?.solid ? e : null; })); }
  t.check('Umarmung im Haus: Kamera steckt in keinem Block', !buried.some(Boolean), J({ inside, buried }));
  const tap = Date.now();
  await B.page.locator(`${WIN} .glim-scene`).click({ position: { x: 40, y: 60 } });
  t.check('Umarmung: ein Tippen beendet sie sofort für beide', (await H.both(pair, (p) => H.over(p, 4000))).every(Boolean) && Date.now() - tap < 2500, `${Date.now() - tap} ms`);
  t.check('Am Ende tragen beide denselben Stand', !!await sameLive(A, B, 12000));
} catch (err) {
  failed = true;
  t.check('Durchlauf ohne Abbruch', false, err.stack);
  for (const p of pair) { await shot(p, `abbruch-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.film(p).catch(() => null)).slice(0, 1500)}`); }
}
const bad = t.done(pair.flatMap((p) => p.logs));
t.note(`Dauer ${((Date.now() - started) / 1000).toFixed(0)} s`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad || failed ? 1 : 0);
