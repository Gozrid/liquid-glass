// 2T · Hofklang — Prüftor im Browser:  node plan/glimmertal/tests/browser/2t.mjs
// Testseite browser/pages/2t.html lädt audio/sounds.js und audio/music.js. Gerechnet wird mit OfflineAudioContext: nichts gelangt an
// die Lautsprecher (dazu startet lib.mjs Chromium mit --mute-audio und hängt MUTE ein). Gemessen wird nur über Pegel.
//  1  Echter AudioContext entsteht erst in resume(), vorher zählt stats() (es wird dabei kein Klang gespielt).
//  2  Jeder Name aus SOUNDS: gerechnet, nicht still, kein Übersteuern, kurz (Dauerklänge tragen durch), zählt in stats().
//  3  Ort: Seite und Entfernung im echten Rechenweg (Stereo-Balance, Pegelabfall, still ab 24 Blöcken).
//  4  Alle Einzelklänge zweimal zugleich: höchstens 16 Stimmen, der weiche Begrenzer hält den Pegel unter 0 dBFS.
//  5  Musik: je Jahreszeit zehn Sekunden (Pegel, Dichte, Stimmen), dazu Nacht, Regen und ein Szenenwechsel mit Überblendung.
// Ergebnis, Protokoll, messwerte.json und zwei Bilder (Wellenform und Spektrogramm) landen in berichte/2t/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll } from '../lib.mjs';

await assertServer();
const run = runDir('2t');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString(), sounds: {}, music: {} };
const browser = await launch();
const A = await openContext(browser, { width: 1016, height: 1000 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const SCENE = { place: 'weidenhang', season: 'spring', weather: 'sun', night: false };
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/2t.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  const names = await ev(() => [...T.S.SOUNDS]);
  const loops = await ev(() => [...T.S.LOOPS]);

  // ---------- 1 · Kontext erst mit resume() ----------
  const rc = await ev(() => T.realContext());
  metrics.realContext = rc;
  t.check('Vor resume(): kein AudioContext, stats zählt (coins 1), running false', rc.before.made === 0 && rc.before.sounds.played.coins === 1 && !rc.before.sounds.running && !rc.before.music.running && rc.before.music.scene?.season === 'summer');
  t.check('resume() legt je Modul genau einen AudioContext an, beide laufen', rc.afterSounds === 1 && rc.afterMusic === 2 && rc.state.sounds && rc.state.music, JSON.stringify(rc.state));

  // ---------- 2 · jeder Klang ----------
  const shot = [];
  for (const name of names) {
    const r = await ev((n) => T.sound(n), name);
    metrics.sounds[name] = r;
    shot.push([r.kept, `${name} · ${r.peakDb} dB · ${r.audible} s`]);
    const loop = loops.includes(name);
    const ok = r.played === 1 && r.voices === 1 && r.peak > 0.05 && r.peak < 0.6 && r.rmsOnDb > -40 && r.onset !== null && r.onset < 0.03
      && (loop ? r.active >= 0.95 : r.audible <= (name.startsWith('scene.') || name === 'thunder' ? 5.5 : 1.3));      // Donner und Szenenklänge klingen länger aus, die genaue Dauer prüft unit/2t
    t.check(`Klang ${name}`, ok, `Spitze ${r.peakDb} dBFS, rms (hörbarer Teil) ${r.rmsOnDb} dBFS, Einsatz ${r.onset} s, hörbar ${r.audible} s${loop ? `, klingt ${Math.round(r.active * 100)} %` : ''}`);
  }
  await ev((list) => T.draw(list), shot);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(run.dir, 'klaenge.png'), fullPage: true });

  // ---------- 3 · Ort ----------
  const L = [10, 20, 10];
  const place = await ev(async (L0) => ({
    right: await T.sound('animal.cow', { pos: [16, 20, 10], listener: L0, yaw: 0 }),
    left: await T.sound('animal.cow', { pos: [4, 20, 10], listener: L0, yaw: 0 }),
    turned: await T.sound('animal.cow', { pos: [10, 20, 4], listener: L0, yaw: Math.PI / 2 }),
    near: await T.sound('animal.cow', { pos: [10, 20, 8], listener: L0, yaw: 0 }),
    mid: await T.sound('animal.cow', { pos: [10, 20, -2], listener: L0, yaw: 0 }),
    far: await T.sound('animal.cow', { pos: [10, 20, 40], listener: L0, yaw: 0 }),
  }), L);
  metrics.place = Object.fromEntries(Object.entries(place).map(([k, v]) => [k, { peakDb: v.peakDb, rmsDb: v.rmsDb, balance: v.balance, voices: v.voices }]));
  t.check('Ort: Kuh sechs Blöcke rechts klingt rechts', place.right.balance > 6, `Balance ${place.right.balance} dB`);
  t.check('Ort: Kuh sechs Blöcke links klingt links', place.left.balance < -6, `Balance ${place.left.balance} dB`);
  t.check('Ort: Blick nach −X, Kuh bei −Z klingt rechts', place.turned.balance > 6, `Balance ${place.turned.balance} dB`);
  t.check('Ort: zwölf Blöcke entfernt deutlich leiser als zwei', place.mid.rmsDb < place.near.rmsDb - 6, `${place.near.rmsDb} → ${place.mid.rmsDb} dBFS`);
  t.check('Ort: 30 Blöcke entfernt still, aber gezählt', place.far.peak === 0 && place.far.voices === 0 && place.far.played === 1);

  // ---------- 4 · Gedränge ----------
  const cr = await ev(() => T.crowd());
  metrics.crowd = cr;
  t.check('Gedränge: höchstens 16 Stimmen, der Rest weicht', cr.voices === 16 && cr.evicted === cr.total - 16, `${cr.total} Klänge, ${cr.voices} Stimmen, ${cr.evicted} verdrängt`);
  t.check('Gedränge: kein Übersteuern (Begrenzer höchstens 0,98)', cr.peak <= 0.981, `Spitze ${cr.peakDb} dBFS`);

  // ---------- 5 · Musik ----------
  const mshot = [];
  for (const season of SEASONS) {
    const label = `Musik ${season} · Tag · Sonne`;
    const r = await ev(([sc, lb]) => T.music(sc, 10, [], lb), [{ ...SCENE, season }, label]);
    metrics.music[season] = r;
    mshot.push([r.kept, `${label} · ${r.piece.lead}, ${r.piece.bpm} bpm · ${r.rmsDb} dB`]);
    t.check(`Musik ${season}: zehn Sekunden, nicht still, kein Übersteuern, höchstens 16 Stimmen`,
      r.peak > 0.05 && r.peak < 0.9 && r.rmsDb > -40 && r.active >= 0.8 && r.maxVoices <= 16 && r.scheduled > 10,
      `Spitze ${r.peakDb} dBFS, rms ${r.rmsDb} dBFS, klingt ${Math.round(r.active * 100)} %, Stimmen bis ${r.maxVoices}, ${r.scheduled} Töne`);
    t.check(`Musik ${season}: blendet ein (erste Sekunde leiser als die vierte)`, r.perSecond[0] < r.perSecond[3] - 3, `${r.perSecond[0]} → ${r.perSecond[3]} dBFS`);
  }
  const spring = metrics.music.spring;
  const night = await ev(([sc, lb]) => T.music(sc, 10, [], lb), [{ ...SCENE, night: true }, 'Musik spring · Nacht']);
  const rain = await ev(([sc, lb]) => T.music(sc, 10, [], lb), [{ ...SCENE, weather: 'rain' }, 'Musik spring · Regen']);
  metrics.music.night = night;
  metrics.music.rain = rain;
  mshot.push([night.kept, `Musik spring · Nacht · ${night.rmsDb} dB`], [rain.kept, `Musik spring · Regen · ${rain.rmsDb} dB`]);
  t.check('Musik nachts leiser und spärlicher', night.rmsDb < spring.rmsDb - 4 && night.scheduled < spring.scheduled && night.rmsDb > -55,
    `rms ${spring.rmsDb} → ${night.rmsDb} dBFS, Töne ${spring.scheduled} → ${night.scheduled}`);
  t.check('Musik bei Regen zurückhaltend', rain.rmsDb < spring.rmsDb - 2 && rain.scheduled < spring.scheduled, `rms ${spring.rmsDb} → ${rain.rmsDb} dBFS, Töne ${spring.scheduled} → ${rain.scheduled}`);
  const cross = await ev(([a, b]) => T.music(a, 14, [[6, b]], 'Wechsel Frühling → Winter bei 6 s'), [SCENE, { ...SCENE, season: 'winter' }]);
  metrics.music.wechsel = cross;
  mshot.push([cross.kept, `Wechsel Frühling → Winter bei 6 s · je Sekunde ${cross.perSecond.map((x) => Math.round(x)).join(' ')}`]);
  const mark = cross.marks[0]?.stats;
  t.check('Szenenwechsel: neues Stück, altes blendet aus', mark?.piece?.season === 'winter' && mark?.fading === 1);
  t.check('Szenenwechsel: keine Lücke und kein Sprung (je Sekunde über −45 dBFS, Nachbarn höchstens 9 dB auseinander)',
    cross.perSecond.slice(1).every((x) => x > -45) && cross.perSecond.slice(2).every((x, i) => Math.abs(x - cross.perSecond[i + 1]) <= 9) && cross.peak < 0.9,
    cross.perSecond.join(' / '));
  await ev((list) => T.draw(list, { wide: true }), mshot);
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(run.dir, 'musik.png'), fullPage: true });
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
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/2t.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
