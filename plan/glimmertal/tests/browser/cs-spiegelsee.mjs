// cs-spiegelsee.mjs — Spiegelseetor der Szenen (Stufe D): das ganze Kapitel in der echten Partie, einmal friedlich und einmal mit Gefahren.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/cs-spiegelsee.mjs
//
// Das Szenentor prüft jede Szene für sich. Hier zählt der Zusammenhang: Ankunft (S02) · Oles Nachricht (S12) · beide Hebel · Schleuse (S13) und
// gleich danach der Wächter (S14). Friedlich: erst verschiedene Antworten, dann gemeinsam die falsche, dann die richtige, danach Gabe (S01).
// Mit Gefahren: keine Frage, danach der Kampf im Wechsel, dann die Gabe. Das Wasser im Spiel ist nach der Szene dasselbe wie im Bild.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, WHERE, PLAN, assertServer, closeAll, launch, mod, runDir, sleep, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { command, journalAction, openJournal } from './6i-hilfen.mjs';
import { anchorCell, center, go, records, step } from './7q-hilfen.mjs';
import { sceneWorld } from '../szenen/welt.mjs';
import * as H from './szene-hilfen.mjs';
import { calmDown, fight } from './waechter-hilfen.mjs';

await assertServer();
const run = runDir('cs-spiegelsee', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const scenes = allScenes(), byId = new Map(scenes.map((s) => [s.id, s])), t = tally(), metrics = { address: BASE, checkout: WHERE, walked: [], scenes: {} };
const J = JSON.stringify, LAKE = 'spiegelsee', browser = await launch(), started = Date.now();
const [A, B] = await Promise.all([H.profile(browser, 'A', 'computer'), H.profile(browser, 'B', 'hoch')]), pair = [A, B];
const shot = (p, name) => p.page.screenshot({ path: path.join(run.dir, `${name}.jpg`), type: 'jpeg', quality: 70 });
const story = async (p) => (await records(p)).story[LAKE];
let way = '';
const check = (name, ok, more) => t.check(`${way} · ${name}`, ok, more);

/** Verschiedene Antworten: nichts geschieht, beide sehen, dass sie uneins sind. */
async function disagree(beat) {
  await H.choose(A, 'wasser-ableiten');
  await H.choose(B, 'wasser-stauen');
  const notes = await H.both(pair, (p) => H.until(p, () => document.querySelector('.glim-scene-choice p')?.textContent || null, null, 6000));
  await sleep(600);
  check('verschiedene Antworten: Die Szene bleibt stehen, beide erfahren es', notes.every((n) => /nicht einig/.test(n ?? '')) && (await H.film(A)).live?.beat === beat && (await story(B)).step === 'waechter', J(notes));
  await H.both(pair, (p) => shot(p, `uneins-${p.tag}`));
}
async function scene(id, first = null) {
  const s = byId.get(id), t0 = Date.now(), live = await H.both(pair, (p) => H.plays(p, id));
  if (!check(`${id}: beginnt von selbst auf beiden Geräten`, live.every(Boolean), live.every(Boolean) ? `nach ${((Date.now() - t0) / 1000).toFixed(1)} s` : J(await H.film(A)))) throw new Error(`${id} beginnt nicht`);
  let seen = null;
  if (s.agree === false) await H.both(pair, (p) => H.until(p, (d, id) => d.film().live?.id !== id, id, 30000));
  else {
    const res = await H.through(pair, s, { check: (name, ok, more) => check(`${id}: ${name}`, ok, more), first });
    seen = res.beats.A;
    check(`${id}: beide sehen dieselben Abschnitte, Gesichter frei`, J(res.beats.A) === J(res.beats.B) && !res.hidden.length, J(res.hidden.length ? res.hidden : seen));
    metrics[`${way} ${id}`] = seen;
  }
  metrics.scenes[`${way} ${id}`] = (Date.now() - t0) / 1000;
  return seen;
}
const free = async (what) => check(`${what}: beide sind zurück im Spiel`, (await H.both(pair, (p) => H.over(p))).every(Boolean) && await H.hudShown(A) && await H.hudShown(B));
const quiet = async (what) => { await sleep(1500); const f = await H.film(A); check(`${what}: keine weitere Szene`, !f.live && !f.main, J(f.main)); };
const meet = async (anchor, near = [0.4, 1.2]) => { const at = center(await anchorCell(A, LAKE, anchor)); await Promise.all(pair.map((p, i) => go(p, at, { near: near[i], log: metrics.walked }))); };
/** Die zweite Stimme löst die Szene aus, sie schließt das Tagebuch selbst. */
const last = async (p, key) => { await openJournal(p); await command(p, key).click(); };
/** Wasser unter der Mauer: gerechnete Stufe im Auslauf, vor und nach dem Schritt. */
const outflow = (p) => H.dbg(p, (d) => { const a = d.world.anchors().find((x) => x.placeId === 'spiegelsee' && x.id === 'schleuse-west').pos; return [d.waterAt(a[0] + 9, a[1] - 2, a[2] + 3), d.waterAt(a[0] + 9, a[1] - 2, a[2] + 5)]; });

async function chapter(peaceful) {
  way = peaceful ? 'friedlich' : 'mit Gefahren';
  await H.play(A, B, sceneWorld(byId.get('spiegelsee.ankunft'), { scenes, peaceful, seed: peaceful ? 20261223 : 20261224 }));
  await scene('spiegelsee.ankunft');
  await free('Ankunft');
  await meet('story-stein');
  await journalAction(A, 'agree');
  await last(B, 'agree');
  await scene('spiegelsee.nachricht');
  await free('Oles Nachricht');
  await step(pair, LAKE, 'schleuse');
  const dry = await outflow(A);
  await Promise.all([['schleuse-west', A], ['schleuse-ost', B]].map(async ([id, p]) => go(p, center(await anchorCell(p, LAKE, id)), { log: metrics.walked })));
  await quiet('Vor den Hebeln');
  await journalAction(A, 'mark');
  await last(B, 'partnerMark');
  await scene('spiegelsee.schleuse');
  const asked = byId.get('spiegelsee.waechter').beats.findIndex((b) => b.choice);
  const seen = await scene('spiegelsee.waechter', peaceful ? disagree : null);
  await free('Der Wächter');
  const wet = await H.both(pair, outflow);
  check('Das Wasser fließt im Spiel dort, wo die Szene es zeigt', dry.every((n) => n === 0) && wet.every(([a, b]) => a > b && b > 0), J({ dry, wet }));
  await H.both(pair, (p) => shot(p, `${peaceful ? 'friedlich' : 'gefahren'}-nach-s14-${p.tag}`));
  if (peaceful) {
    check('Die Frage kam in der Szene, danach steht die Handlung aus', seen.includes(asked) && (await story(B)).step === 'waechter' && !!(await story(B)).encounter.calm, J([seen, await story(B)]));
    await calmDown(pair, LAKE);
    check('Die Wasserform fehlt noch', !(await records(A)).ability?.wasserform);
  } else {
    check('Keine Frage, der Kampf steht noch aus', !seen.includes(asked) && (await story(B)).step === 'waechter' && !(await story(B)).encounter, J({ seen, story: await story(B) }));
    await quiet('Vor dem Kampf');
    await meet('waechter', [1.4, 1.9]);
    await H.both(pair, (p) => shot(p, `kampf-${p.tag}`));
    await fight(pair, LAKE);
    check('Drei Runden beenden den Kampf', true);
  }
  await scene('spiegelsee.glocke');
  await free('Die Glocke');
  await step(pair, LAKE, 'gabe');
  await quiet('Vor der Gabe');
  await meet('waechter', [1, 1.8]);
  await journalAction(A, 'agree');
  await last(B, 'agree');
  await scene('spiegelsee.gabe');
  await free('Die Gabe');
  await step(pair, LAKE, 'heimkehr');
  check('Beide tragen die Wasserform', (await H.both(pair, records)).every((r) => r.ability?.wasserform));
  const how = Object.entries((await H.film(A)).seen).filter(([id]) => id.startsWith(LAKE)).map(([id, s]) => `${id}:${s.how}`).sort();
  check('Jede Szene des Kapitels genau einmal gespielt', J(how) === J(['ankunft', 'gabe', 'glocke', 'nachricht', 'schleuse', 'waechter'].map((id) => `${LAKE}.${id}:gespielt`)), J(how));
  check('Am Ende tragen beide denselben Stand', !!await sameLive(A, B, 12000));
  await H.both(pair, (p) => H.leave(p));
}

let failed = false;
try { await chapter(true); await chapter(false); } catch (err) {
  failed = true;
  check('Durchlauf ohne Abbruch', false, err.stack);
  for (const p of pair) { await shot(p, `abbruch-${p.tag}`).catch(() => {}); t.note(`${p.tag}: ${J(await H.film(p).catch(() => null)).slice(0, 1500)}`); }
}
const bad = t.done(pair.flatMap((p) => p.logs));
t.note(`Dauer ${((Date.now() - started) / 1000).toFixed(0)} s`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n');
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), J(metrics, null, 2) + '\n');
console.log(`Bericht: ${path.relative(PLAN, run.dir)}`);
await closeAll(browser);
process.exit(bad || failed ? 1 : 0);
