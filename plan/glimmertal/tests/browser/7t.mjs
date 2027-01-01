// 7T · Klang und Musik — Prüftor im Browser:  node plan/glimmertal/tests/browser/7t.mjs  (über sperre.py starten)
// Nutzt die Testseite von 2T (browser/pages/2t.html): sie lädt audio/sounds.js und audio/music.js und rechnet alles mit
// OfflineAudioContext. Nichts gelangt an die Lautsprecher (lib.mjs startet Chromium mit --mute-audio und hängt MUTE ein, GLIMMER_TON
// bleibt ungesetzt). Ein echter AudioContext entsteht in diesem Lauf nicht. Gemessen wird nur über Pegel.
//  1  Die 20 neuen Klänge: gerechnet, nicht still, kein Übersteuern, kurz, zählen in stats().
//  2  Alle Einzelklänge zweimal zugleich: höchstens 16 Stimmen, der Begrenzer hält den Pegel unter 0 dBFS.
//  3  Jede Szene zehn Sekunden: nicht still, kein Übersteuern, höchstens 16 Stimmen, Pegel nahe am Hof.
//  4  Ortswechsel bei 6 s: neues Stück, altes blendet aus, keine Lücke, kein Sprung, Stimmen in der Grenze.
// Ergebnis, Protokoll, messwerte.json und Bilder (Wellenform und Spektrogramm) landen in berichte/7t/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

await assertServer();
const run = runDir('7t');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString(), sounds: {}, scenes: {}, changes: {} };
const browser = await launch();
const A = await openContext(browser, { width: 1016, height: 1000 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const sceneAt = (place, extra = {}) => ({ place, season: 'spring', weather: 'sun', night: false, ...extra });
const CHANGES = [['hof', 'lindhain'], ['lindhain', 'fest'], ['altwald', 'hoehle'], ['spiegelsee', 'kammgebirge'], ['daemmermoor', 'himmelsinseln'], ['himmelsinseln', 'abspann']];

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/2t.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  const names = await ev(() => T.S.SOUNDS.slice(27));
  const scenes = await ev(() => [...T.M.SCENES]);
  // 7A hängt hinter den 20 Klängen aus 7T neun weitere für 7K und 7F an (unit/7a.test.mjs), die Cutscenes sieben für Szenen, k27 drei für die Wächter. Gemessen werden alle.
  const AFTER_7T = ['combat.hit', 'combat.dispel', 'combat.touch', 'combat.fall', 'combat.revive', 'combat.wake', 'farm.fertilize', 'pet.adopt', 'pet.pet',
    'scene.crash', 'scene.shatter', 'scene.deepbell', 'scene.bell', 'scene.birds', 'scene.rock', 'scene.storm', 'thunder', 'guardian.warn', 'guardian.slam', 'guardian.open'];
  t.check('20 neue Klänge geladen (dahinter die neun aus 7A, die sieben der Szenen, der Donner und die drei der Wächter)', names.length === 20 + AFTER_7T.length && names.slice(0, 20).every((n) => !AFTER_7T.includes(n))
    && names.slice(20).join() === AFTER_7T.join(), names.join(', '));

  // ---------- 1 · neue Klänge ----------
  const shot = [];
  for (const name of names) {
    const r = await ev((n) => T.sound(n), name);
    metrics.sounds[name] = r;
    shot.push([r.kept, `${name} · ${r.peakDb} dB · ${r.audible} s`]);
    const ok = r.played === 1 && r.voices === 1 && r.peak > 0.05 && r.peak < 0.6 && r.rmsOnDb > -40 && r.onset !== null && r.onset < 0.03 && r.audible <= (name.startsWith('scene.') || name === 'thunder' ? 5.5 : 1.3);      // Donner und Szenenklänge klingen länger aus
    t.check(`Klang ${name}`, ok, `Spitze ${r.peakDb} dBFS, rms (hörbarer Teil) ${r.rmsOnDb} dBFS, Einsatz ${r.onset} s, hörbar ${r.audible} s`);
  }
  await ev((list) => T.draw(list), shot);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(run.dir, 'klaenge-7t.png'), fullPage: true });

  // ---------- 2 · Gedränge ----------
  const cr = await ev(() => T.crowd());
  metrics.crowd = cr;
  t.check('Gedränge aller Einzelklänge: höchstens 16 Stimmen, der Rest weicht', cr.voices === 16 && cr.evicted === cr.total - 16, `${cr.total} Klänge, ${cr.voices} Stimmen, ${cr.evicted} verdrängt`);
  t.check('Gedränge: kein Übersteuern (Begrenzer höchstens 0,98)', cr.peak <= 0.981, `Spitze ${cr.peakDb} dBFS`);

  // ---------- 3 · jede Szene ----------
  const mshot = [];
  for (const place of scenes) {
    const label = `${place} · Frühling · Tag`;
    const r = await ev(([sc, lb]) => T.music(sc, 10, [], lb), [sceneAt(place), label]);
    metrics.scenes[place] = { ...r, kept: undefined };
    mshot.push([r.kept, `${label} · ${r.piece.lead}, ${r.piece.bpm} bpm · ${r.rmsDb} dB`]);
    t.check(`Szene ${place}: zehn Sekunden, nicht still, kein Übersteuern, höchstens 16 Stimmen`,
      r.piece.place === place && r.peak > 0.03 && r.peak < 0.9 && r.rmsDb > -45 && r.active >= 0.7 && r.maxVoices <= 16 && r.scheduled > 5,
      `${r.piece.lead}/${r.piece.pad}, ${r.piece.bpm} bpm, Spitze ${r.peakDb} dBFS, rms ${r.rmsDb} dBFS, klingt ${Math.round(r.active * 100)} %, Stimmen bis ${r.maxVoices}, ${r.scheduled} Töne`);
  }
  const hof = metrics.scenes.hof.rmsDb;
  const spread = scenes.map((p) => metrics.scenes[p].rmsDb - hof);
  t.check('Szenen: Pegel höchstens 9 dB unter und 4 dB über dem Hof', spread.every((d) => d >= -9 && d <= 4), scenes.map((p, i) => `${p} ${spread[i].toFixed(1)}`).join(', '));
  const leads = new Set(scenes.map((p) => metrics.scenes[p].piece.lead));
  t.check('Szenen: jede mit eigener Melodiefarbe', leads.size === scenes.length, [...leads].join(', '));
  await ev((list) => T.draw(list, { wide: true }), mshot);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(run.dir, 'musik-orte.png'), fullPage: true });

  // ---------- 4 · Ortswechsel ----------
  const cshot = [];
  for (const [from, to] of CHANGES) {
    const label = `${from} → ${to} bei 6 s`;
    const r = await ev(([a, b, lb]) => T.music(a, 14, [[6, b]], lb), [sceneAt(from), sceneAt(to), label]);
    metrics.changes[label] = { ...r, kept: undefined };
    cshot.push([r.kept, `${label} · je Sekunde ${r.perSecond.map((x) => Math.round(x)).join(' ')}`]);
    const mark = r.marks[0]?.stats;
    t.check(`Wechsel ${label}: neues Stück, altes blendet aus`, mark?.piece?.place === to && mark?.fading === 1 && r.piece.place === to);
    const ps = r.perSecond;
    t.check(`Wechsel ${label}: keine Lücke, kein Sprung, höchstens 16 Stimmen`,
      ps.slice(1).every((x) => x > -48) && ps.slice(2).every((x, i) => Math.abs(x - ps[i + 1]) <= 9) && r.peak < 0.9 && r.maxVoices <= 16,
      `${ps.join(' / ')} · Stimmen bis ${r.maxVoices}`);
  }
  await ev((list) => T.draw(list, { wide: true }), cshot);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(run.dir, 'wechsel.png'), fullPage: true });
  logs.push(...A.logs);
} catch (err) {
  t.check(`Ablauf ohne Ausnahme: ${err.message}`, false);
  await A.shot(path.join(run.dir, 'fehler.png'));
  logs.push(...A.logs);
} finally {
  await A.close();
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/7t.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
