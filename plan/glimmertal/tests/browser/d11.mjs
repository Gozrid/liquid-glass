// d11.mjs — Glimmertal D11: Regen klingt unter einem Dach gedämpft, im Stollen gar nicht, und nach jedem Blitz donnert es. Zwei frische
// Profile mit echter Verbindung in der Musterwelt an einem Gewittertag, stumm.
//
//   env -u HEADED GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:8118 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/d11.mjs
//
// Ein Beobachter in der Seite zählt Blitze aus der Zeit des gezeichneten Bilds und vergleicht sie mit played.thunder. Uhr vorgestellt
// bis zum Gewittertag, Ort der Gastgeberin im Spielstand gesetzt (Prüfhilfen), danach läuft sie mit echten Tasten.
import fs from 'node:fs';
import path from 'node:path';
import { BASE, PLAN, WHERE, assertServer, closeAll, devApp, launch, mod, openContext, runDir, sleep, tally } from '../lib.mjs';
import { WIN, dbg, ses, until } from './1i-licht-mess.mjs';

await assertServer();
const Q = await import('./7q-hilfen.mjs');
const { dateOf } = await import(mod('glimmer/hof.js'));
const { roofOf } = await import(mod('glimmer/audio/weather.js'));
const run = runDir('d11', new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()));
const t = tally();
const J = JSON.stringify;
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };

const sound = (p) => dbg(p, (d) => { const a = d.audio(); return { ...a.weather, loop: a.sounds.loops.rain, thunder: a.sounds.played.thunder, volume: a.sounds.volume }; });
/** Beobachtet das Bild: jeder Blitz und jeder Donner mit der Zeit des Bilds. */
const watch = (p) => p.page.evaluate(async (w) => {
  const { flashAt } = await import('/assets/js/os/store/apps/glimmer/render/sky.js');
  const d = document.querySelector(w)._glimmer.session.play.debug, log = window.__wetter = { on: true, flash: [], thunder: [] };
  let was = false, open = false, n = 0;                     // zählt erst, wenn kein früherer Blitz mehr offen ist
  const f = () => {
    const s = d.scene(), on = s?.weather?.kind === 'storm' && flashAt(s.time) > 0, k = d.audio().sounds.played.thunder;
    if (!open) { open = !on && d.audio().weather.due === 0; n = k; }
    if (open && on && !was) log.flash.push(s.time);
    for (; n < k; n++) log.thunder.push(s.time);
    was = on;
    if (log.on) requestAnimationFrame(f);
  };
  f();
}, `${WIN} .glim`);
const seen = (p, stop = false) => p.page.evaluate((s) => { if (s) window.__wetter.on = false; return { flash: window.__wetter.flash, thunder: window.__wetter.thunder }; }, stop);
/** Wartet auf n Donner, danach bis keiner mehr aussteht. */
async function storm(p, n, timeout = 90000) {
  await watch(p);
  const end = Date.now() + timeout;
  while (Date.now() < end && (await seen(p)).thunder.length < n) await sleep(200);
  await until(p, (d) => d.audio().weather.due === 0, null, 4000);
  const r = await seen(p, true);
  return { ...r, gaps: r.thunder.map((x, i) => +(x - r.flash[i]).toFixed(2)) };
}
const matched = (r, n) => r.thunder.length >= n && r.thunder.length === r.flash.length && r.gaps.every((g) => g >= 0.55 && g <= 2.7);

const browser = await launch();
const pages = {};
try {
  const A = pages.a = await openContext(browser, { tag: 'A: ' }), B = pages.b = await openContext(browser, { width: 480, height: 320, tag: 'B: ' });
  const save = JSON.parse(fs.readFileSync(path.join(PLAN, 'tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world'), 'utf8'));
  Object.values(save.world.actors).sort((x, y) => x.slot - y.slot)[0].pos = [12.5, 20, -0.5];
  await Promise.all([devApp(A.page), devApp(B.page)]);
  await Q.importWorld(A, 'muster.glimmertal.world', J(save));
  await A.page.waitForSelector(`${WIN} .glim-world[data-world="${save.world.worldId}"]`, { timeout: 15000 });
  await Q.openSaved(A, save.world.worldId);
  await Q.pair(A, B);
  const today = await dbg(A, (d) => d.time().day);
  let day = today + 1;
  while (dateOf({ day, seed: save.world.seed }).weather !== 'storm') day += 1;
  await Q.clockTo([A, B], A, day, 9);
  await A.page.keyboard.press('Digit2');
  await B.page.keyboard.press('Digit2');
  t.check('Gewittertag', await until(A, (d) => d.scene()?.weather?.kind === 'storm' && d.audio().awake), `Tag ${day}`);

  // ---------- 1 · im Freien ----------
  metrics.freien = await until(A, (d) => { const a = d.audio(); return a.sounds.loops.rain > 0 ? { ...a.weather, loop: a.sounds.loops.rain } : null; });
  t.check('im Freien: Regen in voller Stärke des Gewitters', metrics.freien?.roof === 1 && metrics.freien.loop === 0.8, J(metrics.freien));
  metrics.donner = await storm(A, 4);
  t.check('zu jedem Blitz im Bild genau ein Donner, 0,6 bis 2,5 s später', matched(metrics.donner, 4), J(metrics.donner.gaps));

  // ---------- 2 · im Haus ----------
  const rooms = await dbg(A, (d) => {
    const me = d.me().pos.map(Math.floor), out = [], solid = (x, y, z) => !!d.blocks.list[d.world.getIndex(x, y, z)]?.solid;
    for (let x = me[0] - 30; x <= me[0] + 30; x++) for (let z = me[2] - 30; z <= me[2] + 30; z++) {
      if (!d.world.inBounds(x, 20, z) || solid(x, 20, z) || solid(x, 21, z) || !solid(x, 19, z)) continue;
      const { sky } = d.light(x, 21, z);
      if (sky >= 3 && sky <= 12) out.push({ pos: [x + 0.5, 20, z + 0.5], sky, r: Math.hypot(x - me[0], z - me[2]) });
    }
    return out.sort((a, b) => a.sky - b.sky || a.r - b.r).slice(0, 12);
  });
  for (const room of rooms) if (await Q.go(A, room.pos, { near: 0.4 }).then(() => true, () => false)) { metrics.raum = room; break; }
  await sleep(900);
  const head = await dbg(A, (d) => { const p = d.me().pos; return d.light(Math.floor(p[0]), Math.floor(p[1] + 1.62), Math.floor(p[2])).sky; });
  metrics.haus = { himmel: head, ...await sound(A) };
  t.check('im Haus: Regen leiser, passend zum Himmelslicht am Kopf', head < 15 && Math.abs(metrics.haus.loop - 0.8 * roofOf(head)) <= 0.021 && metrics.haus.loop < 0.45 && metrics.haus.loop > 0, J(metrics.haus));
  await A.shot(path.join(run.dir, 'haus.png'));

  // ---------- 3 · im Stollen ----------
  for (const to of [[17.5, 20, 1.5], [25.5, 13, 11.5], [8.5, 13, 11.5]]) await Q.go(A, to, { near: 1 });
  await sleep(900);
  metrics.stollen = await sound(A);
  t.check('im Stollen: Regen 0', metrics.stollen.loop === 0 && metrics.stollen.rain === 0 && metrics.stollen.roof < 0.03, J(metrics.stollen));
  metrics.stollenDonner = await storm(A, 2);
  t.check('dort donnert es trotzdem zu jedem Blitz', matched(metrics.stollenDonner, 2), J(metrics.stollenDonner.gaps));

  // ---------- 4 · Pause ----------
  await ses(B, (s) => s.play.setRunning(false));
  await sleep(300);
  const still = await sound(B);
  await sleep(20000);
  const after = await sound(B);
  t.check('Pause: kein Regen, zwanzig Sekunden ohne Donner', after.loop === 0 && after.thunder === still.thunder && after.due === 0, J(after));
  await ses(B, (s) => s.play.setRunning(true));
  t.check('danach regnet es wieder', !!await until(B, (d) => d.audio().sounds.loops.rain > 0));

  // ---------- 5 · Wetter einer Szene ----------
  let dry = day + 1;
  while (dateOf({ day: dry, seed: save.world.seed }).weather !== 'sun') dry += 1;
  await Q.clockTo([A, B], A, dry, 9);
  t.check('Sonnentag: kein Regen', !!await until(B, (d) => d.audio().sounds.loops.rain === 0 && d.scene().weather.kind === 'sun'));
  await dbg(B, (d) => d.viewScene('finale.versoehnung'));
  metrics.szene = await until(B, (d) => { const a = d.audio(), w = d.scene()?.weather; return d.film().live && w?.kind === 'storm' && a.sounds.loops.rain > 0 ? { bild: w, regen: a.sounds.loops.rain, dach: a.weather.roof } : null; }, null, 15000);
  t.check('Szene im Sturm: Der Klang nimmt das Wetter des Bilds', !!metrics.szene, J(metrics.szene));
  await dbg(B, (d) => d.player.stop());
  t.check('nach der Szene ist der Regen weg', !!await until(B, (d) => !d.film().live && d.audio().sounds.loops.rain === 0));
} catch (err) {
  t.check('Durchlauf ohne Abbruch', false, err.stack);
  for (const [k, p] of Object.entries(pages)) await p.shot(path.join(run.dir, `abbruch-${k}.png`)).catch(() => {});
}
const logs = Object.values(pages).flatMap((p) => p.logs);
await closeAll(browser);
const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE}`, ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${run.dir}`);
process.exit(failed ? 1 : 0);
