// 5F-Schatten · Schattenfiguren über freien Hofbeeten im echten Renderer (WebGL 2, ohne Fenster, stumm).
//
// Teil 1 (eine Seite, Partie direkt aus play.js): Tag ohne Schatten, Nacht mit drei Schatten (Bild und Pixelmaß),
// „Friedlich“ ohne Schatten, Lichtsaat vertreibt den Schatten über dem nahen Beet, Aufnehmen bringt ihn zurück.
// Dazu die Zeichenzeit mit drei Schatten gegen dieselbe Szene ohne Schatten.
// Teil 2 (zwei Profile über os.html?dev=glimmer und echte Verbindung): Beide Geräte zeigen nachts dieselben Schattenzellen,
// auch nach Lichtsaat der Gastgeberin und „Friedlich“ vom Gast.
//
// Aufruf vom Wurzelverzeichnis der Arbeitskopie, unter der gemeinsamen Sperre:
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/5f-schatten.mjs
// Belege: berichte/5f-schatten/<Laufkennung>/ (JPEG-Bilder, protokoll.txt, messwerte.json; die Weltdatei der Stichprobe entsteht je Lauf neu)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { BASE, WHERE, assertServer, devApp, mod, openProfile, runDir, tally } from '../lib.mjs';
import { WIN, connect, dbg, loaded, sameLive, stateIs, way } from './1i-licht-mess.mjs';
import { openSaved } from './2i-hof-hilfen.mjs';

await assertServer();
const run = runDir('5f-schatten');
const checks = tally();
const profiles = [];
const portable = (text) => String(text).replaceAll(os.homedir(), '~');
const metrics = { address: BASE, checkout: WHERE, node: process.version, platform: process.platform, arch: process.arch };

// Drei Beete im Blickfeld, je mindestens drei Blöcke auseinander. Die Lichtsaat deckt nur das mittlere ab.
const beds = [[-14, 19, 5], [-11, 19, 6], [-8, 19, 5]];
const pad = beds[1];
const seed = [-10, 20, 8];
const key = (pos) => pos.join(',');
const sorted = (list) => [...list].sort();
const FRAMES = 60;
const BATCH = 20;
const photo = (p, label) => p.page.screenshot({ path: path.join(run.dir, label + '.jpg'), type: 'jpeg', quality: 80 }).catch(() => {});
const ROUNDS = 3;

const { WORLD, storyWorld } = await import(mod('glimmer/content/catalog.js'));
const { DEFAULT_LOOKS } = await import(mod('glimmer/content/looks.js'));
const { newWorld } = await import(mod('glimmer/state.js'));
const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { tickAt } = await import(mod('glimmer/sim/clock.js'));

/** Hofwelt nach der Bruchlandung mit drei Beeten, freier Fläche davor und zwei Figuren; tick bestimmt die Uhrzeit. */
function shadowWorld(tick, name) {
  const { places, startItems, records } = storyWorld();
  records.story.prolog = { step: 'glimmerfaden', done: ['bruchlandung'] };
  records.storySettings = { main: { peaceful: false } };
  records.ability = { lichtsaat: { from: 'daemmermoor' } };
  records.field = Object.fromEntries(beds.map((pos) => [key(pos), { pos: [...pos], tilled: tickAt(1, 6) }]));
  const state = newWorld({
    generator: WORLD.generator, bounds: WORLD.bounds, places, startItems, records, seed: 20261207, name, looks: DEFAULT_LOOKS, tick,
  });
  const [host, guest] = Object.values(state.actors).sort((a, b) => a.slot - b.slot);
  host.pos = [-10.5, 20, 9.5];
  guest.pos = [-7.5, 20, 9.5];
  for (let z = 3; z <= 11; z++) for (let x = -15; x <= -6; x++) {
    for (let y = 19; y <= 22; y++) state.blockEdits.push({ pos: [x, y, z], blockId: y === 19 ? 'block.grass' : 'block.air' });
  }
  for (const pos of beds) state.blockEdits.find((block) => key(block.pos) === key(pos)).blockId = 'block.soil';
  return state;
}

// ---------- Hilfen in der Seite ----------
const SCENE_SHADOWS = (d) => (d.scene()?.props ?? []).filter((p) => p.kind === 'shadow').map((p) => p.pos.join(','));

/** Bild der WebGL-Fläche: JPEG in den Berichtsordner, Pixelmaße in der Seite am verlustfreien Bild. ref = Bildname, gegen den Abweichungen zählen. */
async function capture(page, label, ref = null) {
  const image = await page.evaluate(async ([label, ref]) => {
    const blob = await window.farmTest.play.debug.stage.capture();
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
    (window.__bilder ??= {})[label] = data;
    // violett: Augen und Schimmer der Schatten; je Bilddrittel gezählt (links, Mitte, rechts = die drei Beete)
    const violet = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r > g + 10 && b > r + 8 && b > 52) violet[Math.min(2, Math.floor(((i / 4) % width) * 3 / width))]++;
    }
    let changed = null;
    const other = ref ? window.__bilder[ref] : null;
    if (other) {
      changed = { pixels: 0, box: null };
      let x0 = width, y0 = height, x1 = -1, y1 = -1;
      for (let i = 0; i < data.length; i += 4) {
        if (Math.max(Math.abs(data[i] - other[i]), Math.abs(data[i + 1] - other[i + 1]), Math.abs(data[i + 2] - other[i + 2])) <= 24) continue;
        changed.pixels++;
        const p = i / 4, x = p % width, y = (p - x) / width;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      if (changed.pixels) changed.box = [x0, y0, x1, y1];
    }
    const bytes = new Uint8Array(await (await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 })).arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { jpeg: btoa(bin), width, height, violet, changed };
  }, [label, ref]);
  fs.writeFileSync(path.join(run.dir, label + '.jpg'), Buffer.from(image.jpeg, 'base64'));
  return { violet: image.violet, changed: image.changed, size: [image.width, image.height] };
}

/**
 * Zeichenzeit je Bild. performance.now ist ohne Isolation auf 0,1 ms gerundet: Deshalb zeichnet jedes gemessene Bild dieselbe
 * Szene BATCH-mal hintereinander. cpu = Aufzeichnen der Befehle je Bild, sync = bis readPixels die fertige Fläche liefert
 * (wartet auf die GPU). Median, 90. Perzentil und Mittel über count Bilder.
 */
async function timing(page, count) {
  return page.evaluate(async ([count, batch]) => {
    const { stage } = window.farmTest.play.debug;
    const gl = stage.canvas.getContext('webgl2');
    const draw = stage.draw;
    const px = new Uint8Array(4);
    const cpu = [], sync = [], props = [];
    stage.draw = function (...args) {
      const out = draw.apply(this, args);
      if (cpu.length < count) {
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const t0 = performance.now();
        for (let i = 0; i < batch; i++) draw.apply(this, args);
        const t1 = performance.now();
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        cpu.push((t1 - t0) / batch); sync.push((performance.now() - t0) / batch);
        props.push((args[0]?.props ?? []).filter((p) => p.kind === 'shadow').length);
      }
      return out;
    };
    try {
      await new Promise((resolve) => { const step = () => (cpu.length >= count ? resolve() : requestAnimationFrame(step)); requestAnimationFrame(step); });
    } finally { stage.draw = draw; }
    const stat = (list) => {
      const s = [...list].sort((a, b) => a - b);
      const at = (q) => s[Math.min(s.length - 1, Math.floor(q * s.length))];
      return { median: +at(0.5).toFixed(4), p90: +at(0.9).toFixed(4), mean: +(s.reduce((a, b) => a + b, 0) / s.length).toFixed(4) };
    };
    return { frames: cpu.length, batch, shadows: [...new Set(props)], cpu: stat(cpu), sync: stat(sync), triangles: stage.stats().triangles };
  }, [count, BATCH]);
}

// ---------- Teil 1 · eine Seite ----------
async function single() {
  const profile = await openProfile(`5f-schatten-${run.id}`, { fresh: true, headless: true, width: 900, height: 650, tag: 'Einzel: ' });
  profiles.push(profile);
  const { page } = profile;
  metrics.chromium = profile.ctx.browser().version();
  const url = `${BASE}/__5f-schatten`;
  await page.route(url, (route) => route.fulfill({
    contentType: 'text/html',
    body: '<!doctype html><meta charset="utf-8"><link rel="icon" href="/assets/icons/icon-192.png"><main style="position:fixed;inset:0;display:flex"></main>',
  }));
  await page.goto(url);
  await page.evaluate(async (state) => {
    const base = '/assets/js/os/store/apps/glimmer';
    const { tickAt } = await import(base + '/sim/clock.js');
    const { createPlay } = await import(base + '/play.js');
    const host = Object.values(state.actors).sort((a, b) => a.slot - b.slot)[0];
    const play = createPlay({ root: document.querySelector('main'), role: 'host', actorId: host.id, checkpoint: state, solo: true });
    play.debug.stage.camera.setMode('first');
    play.debug.look(0, -0.3);
    window.farmTest = { play, tickAt };
  }, shadowWorld(tickAt(1, 12), '5F Schatten Einzel'));
  const shadows = () => page.evaluate((src) => new Function('d', `return (${src})(d)`)(window.farmTest.play.debug), SCENE_SHADOWS.toString());
  const waitShadows = async (want, label) => {
    const ok = await page.waitForFunction(([src, want]) => {
      const list = new Function('d', `return (${src})(d)`)(window.farmTest.play.debug);
      return JSON.stringify([...list].sort()) === JSON.stringify(want);
    }, [SCENE_SHADOWS.toString(), sorted(want)], { timeout: 8000 }).then(() => true, () => false);
    return checks.check(label, ok, `Schatten über ${JSON.stringify(await shadows())}`);
  };
  const action = async (kind, payload) => {
    const result = await page.evaluate(async ([k, p]) => {
      const { debug } = window.farmTest.play;
      debug.request(k, p);
      for (let i = 0; i < 60 && debug.pending(); i++) await new Promise((r) => requestAnimationFrame(r));
      return debug.lastResult();
    }, [kind, payload]);
    assert.equal(result?.accepted, true, `${kind} ${JSON.stringify(payload)} → ${JSON.stringify(result)}`);
  };
  await page.waitForFunction(() => {
    const s = window.farmTest?.play.debug.stats();
    return s && s.queued === 0 && s.pendingJobs === 0 && s.triangles > 0;
  }, null, { timeout: 25000 });
  checks.check('WebGL 2 zeichnet die Hofszene', await page.evaluate(() => Boolean(window.farmTest.play.debug.stage.canvas.getContext('webgl2'))));

  await waitShadows([], 'Tag (12:00): kein Schatten über den drei Beeten');
  const day = await capture(page, '00-tag-1200');
  await page.evaluate(() => window.farmTest.play.debug.setClock(window.farmTest.tickAt(1, 22)));
  await waitShadows(beds.map(key), 'Nacht (22:00): je ein Schatten über allen drei freien Beeten');
  const night = await capture(page, '01-nacht-drei-schatten');
  await action('story.peaceful', { enabled: true });
  await waitShadows([], '„Friedlich“: kein Schatten');
  const peaceful = await capture(page, '02-friedlich', '01-nacht-drei-schatten');
  await action('story.peaceful', { enabled: false });
  await waitShadows(beds.map(key), '„Friedlich“ aus: die drei Schatten sind zurück');
  await action('gift.light', { pos: seed, mode: 'plant' });
  await waitShadows([beds[0], beds[2]].map(key), 'Lichtsaat bei ' + key(seed) + ': Schatten über ' + key(pad) + ' verschwindet, die fernen bleiben');
  const light = await capture(page, '03-lichtsaat', '01-nacht-drei-schatten');
  await action('gift.light', { pos: seed, mode: 'lift' });
  await waitShadows(beds.map(key), 'Lichtsaat aufgenommen: Schatten über ' + key(pad) + ' kehrt zurück');
  const lifted = await capture(page, '04-aufgenommen');
  metrics.pixels = {
    size: night.size,
    violet: { tag: day.violet, nacht: night.violet, friedlich: peaceful.violet, lichtsaat: light.violet, aufgenommen: lifted.violet },
    abweichendGegenNacht: { friedlich: peaceful.changed, lichtsaat: light.changed },
  };
  const sum = (v) => v[0] + v[1] + v[2];
  checks.check('Pixelmaß: nachts in jedem Bilddrittel violette Schattenpixel, am Tag und bei „Friedlich“ keine',
    night.violet.every((n) => n >= 20) && sum(day.violet) === 0 && sum(peaceful.violet) === 0, JSON.stringify(metrics.pixels.violet));
  checks.check('Pixelmaß: „Friedlich“ ändert gegenüber der Schattennacht eine zusammenhängende Fläche über den Beeten',
    (peaceful.changed?.pixels ?? 0) > 400, JSON.stringify(peaceful.changed));
  checks.check('Pixelmaß: Lichtsaat leert das mittlere Drittel (Beet ' + key(pad) + '), links und rechts bleiben Schatten',
    light.violet[1] < 5 && light.violet[0] >= 20 && light.violet[2] >= 20, JSON.stringify(light.violet));
  checks.check('Pixelmaß: nach dem Aufnehmen ist der mittlere Schatten wieder im Bild', lifted.violet[1] >= 20, JSON.stringify(lifted.violet));

  // Zeichenzeit: dieselbe Nachtszene abwechselnd mit drei Schatten und mit „Friedlich“
  const rounds = [];
  for (let r = 0; r < ROUNDS; r++) {
    const withShadows = await timing(page, FRAMES);
    await action('story.peaceful', { enabled: true });
    await waitShadows([], `Messrunde ${r + 1}: Schatten aus`);
    const without = await timing(page, FRAMES);
    await action('story.peaceful', { enabled: false });
    await waitShadows(beds.map(key), `Messrunde ${r + 1}: Schatten wieder an`);
    rounds.push({ mit: withShadows, ohne: without });
  }
  const med = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  metrics.zeichenzeit = {
    bilder: FRAMES, jeBild: BATCH, runden: ROUNDS, rounds,
    cpuMedianMs: { mit: med(rounds.map((r) => r.mit.cpu.median)), ohne: med(rounds.map((r) => r.ohne.cpu.median)) },
    syncMedianMs: { mit: med(rounds.map((r) => r.mit.sync.median)), ohne: med(rounds.map((r) => r.ohne.sync.median)) },
  };
  checks.check('Zeichenzeit gemessen: drei Schatten in jedem Bild der Messung mit, keiner ohne',
    rounds.every((r) => r.mit.shadows.join() === '3' && r.ohne.shadows.join() === '0' && r.mit.frames >= FRAMES && r.ohne.frames >= FRAMES),
    JSON.stringify({ cpu: metrics.zeichenzeit.cpuMedianMs, sync: metrics.zeichenzeit.syncMedianMs }));
  await profile.close();
}

// ---------- Teil 2 · zwei Profile ----------
async function pair() {
  const state = shadowWorld(tickAt(1, 22), '5F Schattennacht');
  const file = 'schattennacht.glimmertal.world';      // entsteht bei jedem Lauf neu aus shadowWorld, wird nicht abgelegt
  const text = encodeWorld(state);
  const open = async (name) => {
    const p = await openProfile(`5f-schatten-${run.id}-${name}`, { fresh: true, headless: true, width: 1100, height: 760, tag: `${name.toUpperCase()}: ` });
    profiles.push(p);
    p.page.setDefaultTimeout(10000);
    await devApp(p.page);
    return p;
  };
  const a = await open('a');
  const b = await open('b');
  await a.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: file, mimeType: 'application/json', buffer: Buffer.from(text) });
  await openSaved(a, state.worldId);
  await b.page.locator(way('join')).click();
  const joined = await connect(a, b);
  checks.check('Zwei Profile verbinden sich über die Lobby', joined.ok, `${joined.ms} ms`);
  if (!joined.ok) return;
  for (const p of [a, b]) await loaded(p);
  for (const [p, yaw] of [[a, 0], [b, 0.6]]) await dbg(p, (d, yaw) => { d.stage.camera.setMode('first'); d.look(yaw, -0.3); }, yaw);
  const both = async (want, label) => {
    const end = Date.now() + 10000;
    let lists;
    for (;;) {
      lists = await Promise.all([a, b].map((p) => dbg(p, (d) => (d.scene()?.props ?? []).filter((x) => x.kind === 'shadow').map((x) => x.pos.join(',')))));
      if (lists.every((l) => JSON.stringify(l) === JSON.stringify(sorted(want)) || JSON.stringify(sorted(l ?? [])) === JSON.stringify(sorted(want)))) break;
      if (Date.now() > end) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    const same = JSON.stringify(lists[0]) === JSON.stringify(lists[1]);
    checks.check(label, same && JSON.stringify(sorted(lists[0] ?? [])) === JSON.stringify(sorted(want)), `A ${JSON.stringify(lists[0])} · B ${JSON.stringify(lists[1])}`);
    return lists;
  };
  const request = (p, kind, payload) => dbg(p, async (d, [kind, payload]) => {
    d.request(kind, payload);
    for (let i = 0; i < 120 && d.pending(); i++) await new Promise((r) => setTimeout(r, 25));
    return d.lastResult();
  }, [kind, payload]);
  const roles = await Promise.all([a, b].map((p) => dbg(p, (d) => d.role)));
  checks.check('Rollen: A Gastgeberin, B Gast', roles.join() === 'host,guest', roles.join());
  const first = await both(beds.map(key), 'Nacht nach der Verbindung: beide Profile zeigen dieselben drei Schattenzellen in derselben Reihenfolge');
  await photo(a, '10-profil-a-nacht');
  await photo(b, '11-profil-b-nacht');
  const planted = await request(a, 'gift.light', { pos: seed, mode: 'plant' });
  checks.check('Gastgeberin setzt Lichtsaat', planted?.accepted === true, JSON.stringify(planted));
  await both([beds[0], beds[2]].map(key), 'Lichtsaat der Gastgeberin: Schatten über ' + key(pad) + ' verschwindet auf beiden Profilen');
  await photo(b, '12-profil-b-lichtsaat');
  const lifted = await request(a, 'gift.light', { pos: seed, mode: 'lift' });
  checks.check('Gastgeberin nimmt Lichtsaat auf', lifted?.accepted === true, JSON.stringify(lifted));
  await both(beds.map(key), 'Lichtsaat aufgenommen: beide Profile zeigen wieder dieselben drei Schatten');
  const calm = await request(b, 'story.peaceful', { enabled: true });
  checks.check('Gast schaltet „Friedlich“ ein', calm?.accepted === true, JSON.stringify(calm));
  await both([], '„Friedlich“ vom Gast: kein Schatten auf beiden Profilen');
  const live = await sameLive(a, b, 8000);
  checks.check('Beide Profile tragen am Ende denselben Stand', !!live, JSON.stringify(live));
  metrics.zweiProfile = { verbindungMs: joined.ms, roles, ersteListe: first, kopf: live, welt: { name: file, worldId: state.worldId, bytes: text.length } };
}

try {
  await single();
  await pair();
} catch (error) {
  metrics.error = portable(error.stack ?? error.message);
  checks.check(portable(error.message), false);
  for (const [i, p] of profiles.entries()) await photo(p, `fehler-${i}`);
} finally {
  const logs = profiles.flatMap((p) => p.logs).map(portable);
  const failures = checks.done(logs);
  const unique = [...new Set(logs)];
  metrics.konsole = { meldungen: logs.length, verschiedene: unique.length, beispiele: unique.slice(0, 8).map((l) => l.slice(0, 400)) };
  metrics.ergebnis = { bestanden: checks.ok, fehlgeschlagen: checks.failed, fehler: failures };
  fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), checks.lines.join('\n') + '\n');
  fs.writeFileSync(path.join(run.dir, 'messwerte.json'), JSON.stringify(metrics, null, 2) + '\n');
  for (const p of profiles) await p.close();
  process.exitCode = failures ? 1 : 0;
}
