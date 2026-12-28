// k17.test.mjs — Korrekturen W12, N7, D6, D5, W11 und W10, soweit sie ohne Browser prüfbar sind. Die Bedienung dazu prüft browser/k17.mjs.
//   node --test plan/glimmertal/tests/unit/k17.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { mod } from '../lib.mjs';

const { createRoomView, frameTime, mix, POSE_JUMP, tooClose } = await import(mod('glimmer/poses.js'));

const TICK = 1 / 20;

// ---------- W12 · niedrige Bildrate ----------
test('W12: Bilder alle 0,3 s bewegen die Uhr mit fünf Schritten je Bild, eine Pause verfällt', () => {
  const steps = (gaps) => {
    let acc = 0, n = 0;
    for (const gap of gaps) {
      acc += frameTime(gap);
      let k = 0;
      while (acc >= TICK && k < 5) { acc -= TICK; k += 1; }
      if (k === 5) acc = 0;
      n += k;
    }
    return n;
  };
  assert.equal(steps(Array(10).fill(0.3)), 50, 'drei Sekunden bei 3,3 Bildern: 50 Schritte');
  assert.equal(steps(Array(3).fill(0.99)), 15);
  assert.equal(steps([5]), 0, 'fünf Sekunden Pause bewegen nichts');
  assert.equal(steps(Array(60).fill(1 / 60)), 20, 'gewöhnliche Bildrate wie bisher');
});

// ---------- N7 · Vorausrechnen beim Gast ----------
const C = await import(mod('glimmer/content/catalog.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { moveBody, BODY, solidAt } = await import(mod('glimmer/world/collision.js'));
const { stepActor } = await import(mod('glimmer/sim/movement.js'));
const { newWorld } = await import(mod('glimmer/state.js'));
const { createForecast } = await import(mod('glimmer/sim/forecast.js'));
const { check } = await import(mod('glimmer/net/protocol.js'));

const physics = { moveBody, BODY, solidAt };
const rng = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const quantile = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor((s.length - 1) * p)]; };
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const STAND = Object.freeze({ right: 0, forward: 0, jump: false, yaw: 0, pitch: 0 });

const blocks = C.blockTable();
const checkpoint = newWorld({ seed: 20261202, generator: C.WORLD.generator, bounds: C.WORLD.bounds, places: C.worldPlaces(), startItems: C.WORLD.startItems });
const world = createWorld({ meta: { seed: checkpoint.seed, generator: checkpoint.generator, bounds: checkpoint.bounds }, places: checkpoint.places, blocks, edits: checkpoint.blockEdits });
const START = Object.values(checkpoint.actors)[1].pos;

/** Ebene aus festem Boden bei y = 0 mit festen Zellen set ('x,y,z') darauf: für Kanten, die sich genau stellen lassen. */
function flat(cells = []) {
  const set = new Set(cells.map(String));
  return {
    set, bounds: { min: [-512, 0, -512], max: [512, 64, 512] }, blocks: { list: [{ solid: false }, { solid: true }] },
    getIndex: (x, y, z) => (y < 1 || set.has(`${x},${y},${z}`) ? 1 : 0),
  };
}

/**
 * Beide Geräte in einer Zeitachse (ms): Der Gast rechnet alle 50 ms, die Gastgeberin drift schneller, die Schritte wandern also gegeneinander
 * wie auf zwei echten Geräten. Dazwischen eine Leitung mit Laufzeit, Schwankung und Verlust. Das Bild des Gasts entsteht alle 15 ms wie in play.js.
 * due: erster Schritt der Gastgeberin, also die Lage beider Takte zueinander (ohne drift bleibt sie)
 * plan(t, api) → Eingabe des Gasts, darf über api eingreifen: hold (Gastgeberin steht), off (Gast rechnet nicht voraus), put (versetzen)
 */
function duel({ world: w = world, guestWorld = w, start = START, lat = 0, jit = 0, loss = 0, drift = 0.005, due = 35, seed = 1, ms = 60000, plan }) {
  const r = rng(seed);
  const f = createForecast({ world: guestWorld, physics, dt: TICK });
  let host = { pos: [...start], yaw: 0, pitch: 0 }, motion = { vel: [0, 0, 0], onGround: false };
  const remote = { input: STAND, seq: -1, hop: false };
  const api = { hold: false, off: false, host: () => host.pos, forecast: f, put(pos) { host = { ...host, pos: [...pos] }; motion = { vel: [0, 0, 0], onGround: false }; } };
  let up = [], down = [], seq = 0, tick = 0, got = -1, last = null, seen = null, input = STAND;
  const out = { gaps: [], jerks: [], path: [], snaps: 0, api };
  for (let t = 0; t < ms; t += 5) {
    if (t % 50 === 15) {
      input = plan(t, api) ?? STAND;
      if (api.off) f.stop();
      seq += 1;
      f.step(seq, input);
      if (r() >= loss) up.push({ at: t + lat + r() * jit, seq, input });
    }
    for (const m of up.filter((m) => m.at <= t)) if (m.seq > remote.seq) { remote.seq = m.seq; remote.input = m.input; remote.hop ||= m.input.jump; }
    up = up.filter((m) => m.at > t);
    const turn = t >= due;
    if (turn) due += 50 * (1 - drift);
    if (turn && !api.hold) {
      ({ actor: host, motion } = stepActor(w, physics, host, motion, { ...remote.input, jump: remote.input.jump || remote.hop }, TICK));
      remote.hop = false;
      tick += 1;
      if (r() >= loss) down.push({ at: t + lat + r() * jit, tick, ack: remote.seq >= 0 ? remote.seq : undefined, pos: [...host.pos] });
    }
    for (const m of down.filter((m) => m.at <= t)) {
      if (m.tick <= got) continue;
      if (api.off) f.stop();
      else {
        f.confirm({ ack: m.ack, pos: m.pos, rise: last && m.tick - last.tick <= 3 ? (m.pos[1] - last.pos[1]) / ((m.tick - last.tick) * TICK) : 0 });
        out.gaps.push(f.stats().off);
      }
      got = m.tick;
      last = m;
    }
    down = down.filter((m) => m.at > t);
    if (t % 15 === 0 && last) {
      const pos = f.show(f.running() ? f.at(((t - 15) % 50 + 50) % 50 / 50) : last.pos, 0.015);
      if (seen) out.jerks.push(apart(pos, seen));
      seen = pos;
      out.path.push({ t, pos, host: [...host.pos], on: f.running() });
    }
  }
  out.snaps = f.stats().snaps;
  return out;
}
/** Zufälliges Laufen, Drehen und Springen mit Pausen. */
function wander(seed) {
  const r = rng(seed + 100);
  let until = 0, input = STAND;
  const stops = [];
  const plan = (t) => {
    if (t >= until) {
      const go = r() < 0.7;
      input = { right: go && r() < 0.4 ? (r() < 0.5 ? 1 : -1) : 0, forward: go ? (r() < 0.8 ? 1 : -1) : 0, jump: go && r() < 0.35, yaw: r() * 6.283, pitch: 0 };
      until = t + (go ? 200 + r() * 1800 : 1600);
      if (!go) stops.push(t);
    }
    return input;
  };
  return { plan, stops };
}

const LINES = [
  { lat: 1, jit: 2, loss: 0, most: 0.15 }, { lat: 20, jit: 10, loss: 0, most: 0.25 }, { lat: 50, jit: 30, loss: 0.01, most: 0.4 }, { lat: 100, jit: 60, loss: 0.03, most: 0.6 },
];
const leaps = (d) => d.jerks.filter((v) => v > 0.5).length;       // ein Bild trägt beim Laufen 0,06, im Fall höchstens 0,6 Blöcke
const settled = (d, t) => { const p = d.path.find((x) => x.t >= t); return apart(p.pos, p.host); };

test('N7: zufälliges Laufen und Springen in der echten Welt, je Leitung fünf Minuten', () => {
  for (const { lat, jit, loss, most } of LINES) {
    for (const seed of [1, 2]) {
      const { plan, stops } = wander(seed);
      const d = duel({ lat, jit, loss, seed, ms: 300000, plan });
      const m = quantile(d.gaps, 0.5), p95 = quantile(d.gaps, 0.95);
      const after = stops.filter((t) => t + 1500 < 300000).map((t) => settled(d, t + 1450 + lat));
      const line = `${lat} ms ± ${jit}, Verlust ${loss * 100} %, Lauf ${seed}: Median ${m.toFixed(3)}, 95 % ${p95.toFixed(2)}, Neuanfänge ${d.snaps}, Sprünge im Bild ${leaps(d)}, nach dem Anhalten höchstens ${Math.max(...after).toFixed(3)}`;
      console.log(`    ${line}`);
      assert.ok(m <= 0.1 && p95 <= most && d.snaps <= 10 && leaps(d) <= 2, line);
      assert.ok(after.length > 20 && Math.max(...after) <= 0.02, line);
    }
  }
});

test('N7: Nach dem Loslassen gleitet das Bild höchstens den einen Schritt nach, den die Gastgeberin mehr oder weniger ging', () => {
  const all = [];
  for (let due = 0; due < 50; due += 5) {
    for (let seed = 1; seed <= 10; seed++) {
      const r = rng(seed * 131 + due), stops = [];
      let until = 700, input = STAND;
      const plan = (t) => {
        if (t >= until) {
          const go = !input.forward;
          input = { ...STAND, forward: go ? 1 : 0, yaw: stops.length % 2 ? Math.PI : 0 };
          until = t + (go ? 280 + r() * 50 : 900 + r() * 100);
          if (!go) stops.push(t);
        }
        return input;
      };
      const d = duel({ world: flat(), start: [0.5, 1, 0.5], lat: 40, jit: 20, drift: 0, due, seed: seed + due * 100, ms: 20000, plan });
      for (const t of stops.filter((t) => t < 19000)) all.push(apart(d.path.find((p) => p.t >= t + 70).pos, d.path.find((p) => p.t >= t + 850).pos));
    }
  }
  const line = `${all.length} Halte: Median ${quantile(all, 0.5).toFixed(3)}, 95 % ${quantile(all, 0.95).toFixed(3)}, höchstens ${Math.max(...all).toFixed(3)}`;
  console.log(`    ${line}`);
  assert.ok(all.length > 1000 && quantile(all, 0.5) <= 0.1 && Math.max(...all) <= 4.3 * TICK + 0.01, line);
});
test('N7: im Wasser wie an Land', () => {
  const w = world, pond = [];
  for (let x = -60; x < 60 && pond.length < 1; x += 1) for (let z = -60; z < 60; z += 1) for (let y = 30; y > 5; y -= 1) {
    if (w.getBlock(x, y, z) === 'block.water' && !solidAt(w, x, y + 1, z) && !solidAt(w, x + 1, y, z) && !solidAt(w, x, y, z + 1)) { pond.push([x + 0.5, y, z + 0.5]); break; }
  }
  assert.ok(pond.length, 'die Welt hat Wasser');
  const { plan } = wander(5);
  const d = duel({ start: pond[0], lat: 50, jit: 30, loss: 0.01, seed: 5, ms: 20000, plan });
  assert.ok(quantile(d.gaps, 0.95) <= 0.5 && leaps(d) <= 1);
});

test('N7: Kante. Landet nur eine der beiden Rechnungen auf der Stufe, stehen sie nach einer Sekunde wieder gleich', () => {
  const ledge = [];
  for (let x = -4; x <= 4; x++) for (let z = -9; z <= -3; z++) ledge.push([x, 1, z]);
  const w = flat(ledge);
  for (const { lat, jit, loss } of LINES) for (let seed = 1; seed <= 20; seed++) {
    // Anlauf und Sprung auf eine Stufe, jedes Mal ein wenig anders, dann loslassen
    const hop = 300 + seed * 15;
    const d = duel({ world: w, start: [0.5, 1, 1.5], lat, jit, loss, seed, ms: 4000, plan: (t) => (t < 200 || t > 1900 ? STAND : { ...STAND, forward: 1, jump: t > hop }) });
    assert.ok(settled(d, 3600) <= 0.02, `${lat} ms, Lauf ${seed}: ${settled(d, 3600)}`);
    assert.ok(leaps(d) <= 1);
  }
});

test('N7: Sturz von einer Kante, ohne durch den Boden zu fallen', () => {
  const tower = [];
  for (let x = -1; x <= 1; x++) for (let z = -2; z <= 1; z++) tower.push([x, 20, z]);
  const w = flat(tower);
  for (const { lat, jit, loss } of LINES) for (let seed = 1; seed <= 10; seed++) {
    const d = duel({ world: w, start: [0.5, 21, 0.5], lat, jit, loss, seed, ms: 5000, plan: (t) => (t < 200 || t > 2200 ? STAND : { ...STAND, forward: 1 }) });
    assert.ok(d.path.every((p) => p.pos[1] >= 0.99), 'nie im Boden');
    assert.ok(Math.abs(d.path.at(-1).host[1] - 1) < 1e-6 && settled(d, 4500) <= 0.02);
  }
});

test('N7: Hüpfend die Treppe der Tiefmine hinauf und hinunter gleitet das Bild über die Stufen, statt zu springen', async () => {
  const { open, playedWorld } = await import('../szenen/welt.mjs');
  const w = open(playedWorld('kammgebirge', 'start', {})).world;
  const plan = (t) => { const way = Math.floor(t / 4700), u = t % 4700; return u > 3500 || way > 2 ? STAND : { ...STAND, forward: 1, jump: u >= 200, yaw: way === 1 ? Math.PI : 0 }; };
  // Bei Verlust kann die Figur zwei Stufen daneben liegen. Dann springt das Bild, statt den Kopf durch die Treppe zu ziehen
  for (const { loss, most } of [{ loss: 0, most: 0 }, { loss: 0.01, most: 3 }]) {
    let jumps = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const d = duel({ world: w, start: [21.5, 13, 47.5], lat: 50, jit: 30, loss, seed, ms: 14100, plan });
      const ys = d.path.map((p) => p.pos[1]);
      assert.ok(Math.max(...ys) >= 20 && Math.min(...ys) >= 12.99, 'oben gewesen und nie im Boden');
      if (d.jerks.some((v) => v > 0.6)) jumps += 1;
      assert.ok(settled(d, 14000) <= 0.02);
    }
    assert.ok(jumps <= most, `Verlust ${loss * 100} %: ${jumps} von 60 Läufen mit Sprung`);
  }
});

test('N7: Die Treppe hinunter mit fester Taktlage und schwankender Laufzeit: Das Bild gleitet unter dem Sturz hindurch, statt zu springen', async () => {
  // Hier stößt eine der beiden Rechnungen mit dem Kopf an, die andere nicht: Sie landen zwei Stufen auseinander, auch ohne Verlust
  const { open, playedWorld } = await import('../szenen/welt.mjs');
  const w = open(playedWorld('kammgebirge', 'start', {})).world;
  for (const loss of [0, 0.01]) {
    let jumps = 0, far = 0, apartAtEnd = 0;
    for (let seed = 1; seed <= 100; seed++) {
      const len = 4700 + (seed * 37) % 100;
      const plan = (t) => { const way = Math.floor(t / len), u = t % len; return u > 3500 || way > 3 ? STAND : { ...STAND, forward: 1, jump: u >= 200, yaw: way % 2 ? Math.PI : 0 }; };
      const d = duel({ world: w, start: [21.5, 13, 47.5], lat: 50, jit: 30, loss, drift: 0, due: (seed * 7) % 50, seed, ms: len * 4, plan });
      const most = Math.max(...d.jerks);
      if (most > 0.6) jumps += 1;
      far = Math.max(far, most);
      apartAtEnd = Math.max(apartAtEnd, settled(d, len * 4 - 100));
    }
    const line = `Verlust ${loss * 100} %: ${jumps} von 100 Läufen mit Sprung, größter Schritt im Bild ${far.toFixed(2)}, am Ende höchstens ${apartAtEnd.toFixed(3)} daneben`;
    console.log(`    ${line}`);
    assert.ok(jumps <= 2 && far <= 0.8 && apartAtEnd <= 0.02, line);
  }
});
test('N7: Steht das Bild hinter einer Wand, um die es nicht herumkommt, springt es nach kurzer Zeit', () => {
  // Wand ohne Durchgang zwischen altem und neuem Ort
  const wall = [];
  for (let x = -6; x <= 6; x++) for (let y = 1; y < 12; y++) wall.push([x, y, 3]);
  const f = createForecast({ world: flat(wall), physics, dt: TICK });
  f.show([0.5, 1, 1.5], 0.015);
  f.step(1, STAND);
  f.confirm({ ack: 1, pos: [0.5, 1, 4.5], rise: 0 });
  let t = 0, pos = null;
  for (; t < 1; t += 0.015) { pos = f.show(f.at(1), 0.015); if (pos[2] > 4.3) break; assert.ok(pos[2] <= 2.71, `nie in der Wand: ${pos}`); }
  assert.ok(t <= 0.5, `steht nach ${t.toFixed(2)} s am neuen Ort`);
});
test('N7: Versetzen (Ballonfahrt, Aufwachen zu Hause) springt einmal und läuft am neuen Ort weiter', () => {
  const w = flat();
  for (const { lat, jit, loss } of LINES) {
    let done = false;
    const d = duel({ world: w, start: [0.5, 1, 0.5], lat, jit, loss, seed: 3, ms: 6000, plan: (t, api) => { if (t > 2000 && !done) { done = true; api.put([200.5, 1, 200.5]); } return t < 4000 ? { ...STAND, forward: 1 } : STAND; } });
    assert.equal(leaps(d), 1, `${lat} ms: ein Sprung im Bild`);
    const between = d.path.filter((p) => p.pos[0] > 5 && p.pos[0] < 195);
    assert.equal(between.length, 0, 'kein Gleiten zwischen den Orten');
    assert.ok(settled(d, 5500) <= 0.02);
  }
});

test('N7: Sichern hält die Gastgeberin kurz an. Der Gast läuft höchstens 0,4 s voraus und danach gleich weiter', () => {
  const w = flat();
  for (const { lat, jit, loss } of LINES) for (const pause of [100, 300, 1500]) {
    const d = duel({ world: w, start: [0.5, 1, 0.5], lat, jit, loss, seed: 4, ms: 8000, plan: (t, api) => { api.hold = t >= 2000 && t < 2000 + pause; return t < 6000 ? { ...STAND, forward: 1 } : STAND; } });
    const far = Math.max(...d.path.filter((p) => p.t > 2000 && p.t < 2000 + pause + 200).map((p) => apart(p.pos, p.host)));
    assert.ok(far < 4.3 * (0.45 + 4 * (lat + jit) / 1000) + 0.3, `${lat} ms, Pause ${pause}: ${far.toFixed(2)}`);
    if (pause === 1500) assert.ok(settled(d, 2000 + pause - 50) < 0.05, 'wer wartet, steht am bestätigten Ort');
    assert.ok(settled(d, 7500) <= 0.02);
    assert.ok(d.path.some((p) => p.t > 2000 + pause + 600 && p.on), 'danach rechnet er wieder voraus');
  }
});

test('N7: Hält die Gastgeberin bei langsamer Leitung im Lauf an, gleitet der Gast zurück, statt zu springen', () => {
  const w = flat();
  let most = 0;
  for (let seed = 1; seed <= 40; seed++) {
    // Die Meldung zum Sichern kommt erst nach der Laufzeit an: So lange läuft der Gast weiter
    const d = duel({ world: w, start: [0.5, 1, 0.5], lat: 70, jit: 40, loss: 0.03, seed, ms: 5000, plan: (t, api) => { api.hold = t >= 2000 && t < 2500; api.off = t >= 2000 + 70 + seed * 6 && t < 2600; return t < 4000 ? { ...STAND, forward: 1 } : STAND; } });
    most = Math.max(most, ...d.jerks);
    assert.ok(settled(d, 4900) <= 0.02);
  }
  assert.ok(most < 0.5, `größter Weg in einem Bild: ${most.toFixed(2)}`);
});

test('N7: Pause, Ruhe, gefallen und Szene rechnen nicht voraus, danach beginnt es am bestätigten Ort', () => {
  const w = flat();
  const d = duel({ world: w, start: [0.5, 1, 0.5], lat: 50, jit: 30, loss: 0.01, ms: 6000, plan: (t, api) => { api.off = t >= 2000 && t < 3000; api.hold = api.off; return t < 5000 && !api.off ? { ...STAND, forward: 1 } : STAND; } });
  const inside = d.path.filter((p) => p.t > 2100 && p.t < 2950);
  assert.ok(inside.every((p) => !p.on), 'steht');
  assert.ok(apart(inside.at(-1).pos, inside.at(-1).host) < 0.01, 'am bestätigten Ort');
  assert.ok(d.path.some((p) => p.t > 3200 && p.on) && settled(d, 5800) <= 0.02 && leaps(d) === 0);
});

test('N7: Ein Block entsteht dort, wo die Figur schon steht: Sie folgt der Gastgeberin, statt darin festzustecken', () => {
  const guest = flat([[0, 1, 0]]), pos = [0.5, 1, 0.5];
  const f = createForecast({ world: flat(), physics, dt: TICK });
  for (let seq = 1; seq <= 3; seq++) f.step(seq, STAND);
  f.confirm({ ack: 3, pos });
  assert.ok(f.running());
  const g = createForecast({ world: guest, physics, dt: TICK });
  g.step(1, STAND);
  g.confirm({ ack: 1, pos });                                // in der Zelle
  g.step(2, STAND);
  g.confirm({ ack: 2, pos: [0.5, 2, 0.5] });                 // die Gastgeberin steht schon darauf
  assert.deepEqual(g.at(1), [0.5, 2, 0.5]);
  assert.equal(g.stats().snaps, 1);
});

test('N7: Ohne ack (ältere Gastgeberin) oder mit vergessener Nummer rechnet der Gast nicht voraus', () => {
  const f = createForecast({ world: flat(), physics, dt: TICK });
  for (let seq = 1; seq <= 100; seq++) f.step(seq, { ...STAND, forward: 1 });
  f.confirm({ ack: undefined, pos: [0.5, 1, 0.5] });
  assert.equal(f.running(), false);
  f.confirm({ ack: 30, pos: [0.5, 1, 0.5] });
  assert.equal(f.running(), false, 'die Eingaben seit 30 sind nicht mehr vollständig da');
  f.confirm({ ack: 98, pos: [0.5, 1, 0.5] });
  assert.equal(f.running(), true);
  assert.ok(Math.abs(f.at(1)[2] - (0.5 - 2 * 4.3 * TICK)) < 1e-9, 'zwei Eingaben sind noch unterwegs');
  f.reset();
  assert.equal(f.running(), false);
});

test('N7: ack ist wahlfrei, das Protokoll bleibt gleich', () => {
  const pose = { type: 'pose', tick: 4, actors: {} };
  assert.equal(check(pose, 'fast').ok, true);
  assert.equal(check({ ...pose, ack: 7 }, 'fast').ok, true);
  assert.equal(check({ ...pose, ack: -1 }, 'fast').ok, false);
});

// ---------- D6 · weiche Bewegung in jedem Bild ----------
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} statt ${b}`);
test('D6: mix dreht über den kurzen Weg, blendet pitch über und springt nach einem Ortswechsel', () => {
  const a = { pos: [0, 0, 0], yaw: 3.1, pitch: 0 }, b = { pos: [1, 2, 3], yaw: -3.1, pitch: 0.4, held: 'block.plank' };
  const half = mix(a, b, 0.5);
  near(Math.cos(half.yaw), -1);
  near(half.yaw, Math.PI);
  assert.deepEqual([half.pos, half.pitch, half.held], [[0.5, 1, 1.5], 0.2, 'block.plank']);
  near(Math.sin(mix(a, b, 1).yaw), Math.sin(b.yaw));
  near(mix(b, a, 0.5).yaw, -Math.PI);
  const far = { pos: [POSE_JUMP + 1, 0, 0], yaw: 1, pitch: 0.3 };
  assert.deepEqual(mix(a, far, 0.1), { ...far, held: null });
});

test('D6: peopleAt mit Bruchteil: 0 gleicht dem ganzen Schritt, 0,5 liegt dazwischen, auch am Tagesende', async () => {
  const { open, playedWorld } = await import('../szenen/welt.mjs');
  const { village } = open(playedWorld('prolog', 'bruchlandung'));
  const { clockFor } = await import(mod('glimmer/sim/clock.js'));
  const day = clockFor(20).dayTicks;
  let walking = 0;
  for (let t = 0; t < day * 2; t += 487) {
    const now = village.peopleAt(t), next = village.peopleAt(t + 1);
    assert.deepEqual(village.peopleAt(t, undefined, 0), now);
    for (const p of village.peopleAt(t, undefined, 0.5)) {
      const a = now.find((q) => q.id === p.id), b = next.find((q) => q.id === p.id);
      if (!b || a.activity !== 'walking' || b.activity !== 'walking' || a.yaw !== b.yaw) continue;
      walking += 1;
      p.pos.forEach((v, i) => near(v, (a.pos[i] + b.pos[i]) / 2, 1e-6));
      assert.ok(apart(a.pos, b.pos) > 0, 'er geht');
    }
  }
  assert.ok(walking > 20, `${walking} gehende Bewohner geprüft`);
  for (const p of village.peopleAt(day - 1, undefined, 0.9999)) assert.ok(p.pos.every(Number.isFinite), p.id);
});

// ---------- D5 · Figur vor der Kamera, enge Räume ----------
const { createCamera, EYE } = await import(mod('glimmer/render/camera.js'));
const { raycast } = await import(mod('glimmer/world/collision.js'));

test('D5: tooClose an den vier Grenzen, gemessen bis zur Körperachse', () => {
  const pos = [10, 5, 10], at = (d, y = 6) => [10 + d, y, 10];
  for (const [first, hide, show] of [[false, 1.2, 1.4], [true, 0.5, 0.7]]) {
    assert.equal(tooClose(at(hide - 0.01), pos, false, first), true);
    assert.equal(tooClose(at(hide + 0.01), pos, false, first), false);
    assert.equal(tooClose(at(show - 0.01), pos, true, first), true, 'verborgen bleibt verborgen');
    assert.equal(tooClose(at(show + 0.01), pos, true, first), false);
  }
  assert.equal(tooClose([10, 5 + 1.8 + 1.19, 10], pos), true, 'über dem Kopf');
  assert.equal(tooClose([10, 5 + 1.8 + 1.21, 10], pos), false);
  assert.equal(tooClose([10, 5 + 0.2 - 1.21, 10], pos), false, 'unter den Füßen');
});

test('D5: Beim Gehen durch die Grenze wechselt die Figur genau einmal', () => {
  const r = rng(3);
  let hidden = false, changes = 0;
  for (let i = 0; i < 400; i++) {
    const d = 2 - i / 400 * 1.5 + (r() - 0.5) * 0.15;       // Kamera wippt beim Näherkommen
    const next = tooClose([d, 1, 0], [0, 0, 0], hidden);
    if (next !== hidden) changes += 1;
    hidden = next;
  }
  assert.equal(changes, 1);
});

/** Kamera und Raumregel wie in play.js: path(t) → { pos, yaw, press? }. → Liste der Wechsel */
function filmed(w, seconds, path) {
  const camera = createCamera({ converge: true }), view = createRoomView(), ray = (o, d, m) => raycast(w, o, d, m), out = [];
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60, p = path(t), pose = { pos: p.pos, yaw: p.yaw ?? 0, pitch: p.pitch ?? 0 };
    if (p.press && !out.pressed) { out.pressed = true; camera.setMode(camera.mode === 'shoulder' ? 'first' : 'shoulder'); view.choose(); }
    const v = camera.update(pose, ray, 1 / 60);
    const next = view.step({ mode: camera.mode, room: camera.room(pose, ray), dt: 1 / 60, eyeDistance: Math.hypot(v.eye[0] - pose.pos[0], v.eye[1] - pose.pos[1] - EYE, v.eye[2] - pose.pos[2]) });
    if (next) { camera.setMode(next); out.push([next, Math.round(t * 10) / 10]); }
  }
  out.mode = camera.mode;
  return out;
}
/** Hütte mit 3 × 3 Feldern innen (x, z von 0 bis 3), Wänden bis zur Decke bei y = 4 und einer Tür in der Mitte der Südwand (z = 3). */
function hut() {
  const cells = [];
  for (let x = -1; x <= 3; x++) for (let z = -1; z <= 3; z++) {
    cells.push([x, 4, z]);
    if (x === -1 || x === 3 || z === -1 || z === 3) for (let y = 1; y <= 3; y++) if (!(x === 1 && z === 3 && y <= 2)) cells.push([x, y, z]);
  }
  const w = flat(cells);
  w.blocks.list[0].id = 'block.air'; w.blocks.list[1].id = 'block.stone';
  return w;
}
const between = (a, b, k) => a.map((v, i) => v + (b[i] - v) * Math.max(0, Math.min(1, k)));

test('D5: In einer Hütte mit 3 × 3 Feldern schaltet das Bild einmal um, vor der Tür einmal zurück', () => {
  const w = hut();
  const inside = (t) => (t < 2 ? { pos: between([1.5, 1, 8], [1.5, 1, 1.5], t / 2), yaw: 0 }                // hinein, Blick nach Norden
    : t < 12 ? { pos: between([1.5, 1, 1.5], [2.6, 1, 0.4], (t - 3) / 2), yaw: (t - 2) * 0.9 }            // umsehen, in eine Ecke gehen
      : t < 14 ? { pos: between([2.6, 1, 0.4], [1.5, 1, 2], (t - 12) / 2), yaw: Math.PI }
        : { pos: between([1.5, 1, 2], [1.5, 1, 10], (t - 14) / 2), yaw: Math.PI });                       // hinaus, Blick nach Süden
  const seen = filmed(w, 20, inside);
  assert.deepEqual(seen.map(([m]) => m), ['first', 'shoulder'], JSON.stringify(seen));
  assert.ok(seen[0][1] > 2 && seen[0][1] < 12 && seen[1][1] > 14);
});

test('D5: Wer im Raum selbst umschaltet, behält die Wahl bis draußen. Draußen und beim Blick nach oben bleibt alles', () => {
  const w = hut();
  const stay = (t, press) => ({ pos: t < 10 ? [1.5, 1, 1.5] : between([1.5, 1, 1.5], [1.5, 1, 12], (t - 10) / 2), yaw: Math.PI, press });
  const seen = filmed(w, 16, (t) => stay(t, t > 3));
  assert.deepEqual(seen.map(([m]) => m), ['first'], 'nach V bleibt die Schulteransicht');
  assert.equal(seen.mode, 'shoulder');
  assert.deepEqual([...filmed(w, 6, () => ({ pos: [30, 1, 30], pitch: 1.3 }))], [], 'Blick steil nach oben drückt die Kamera an den Boden');
  assert.deepEqual([...filmed(w, 6, () => ({ pos: [30, 1, 30], press: true }))], [], 'selbst gewählte Ich-Sicht im Freien bleibt');
});

// ---------- W11 · Gefallene liegen am Boden ----------
const { actorParts } = await import(mod('glimmer/render/actors.js'));
const { createHash } = await import('node:crypto');
const sameColor = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
/** Kleinste und größte Ecke aller Teile. */
function extent(parts) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const { m } of parts) for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) for (let i = 0; i < 3; i++) {
    const v = m[i] * x + m[4 + i] * y + m[8 + i] * z + m[12 + i];
    lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v);
  }
  return { lo, hi };
}

test('W11: fallen ergibt eine liegende Figur mit zwei Beinen, ohne Decke, „Zzz“, Gegenstand und Geste', () => {
  const pos = [3.5, 7, 4.5], base = { id: 'a', slot: 1, pos, yaw: 0.4, pitch: 0 };
  const standing = actorParts(base), lying = actorParts({ ...base, fallen: true }), bed = actorParts({ ...base, rest: { bed: [3, 6, 4] } });
  const { lo, hi } = extent(lying);
  assert.ok(lo[1] > 6.95 && hi[1] < 7.8, `liegt auf dem Boden: ${lo[1]} bis ${hi[1]}`);
  assert.ok(hi[2] - lo[2] > 1.6, 'ausgestreckt');
  assert.ok(extent(standing).hi[1] > 8.6);
  const pants = standing[0].color;                               // stehend zeichnet sie zuerst die Beine
  assert.equal(lying.filter((p) => sameColor(p.color, pants)).length, 2, 'zwei Beine in der Farbe der Hose');
  assert.equal(lying.filter((p) => (p.alpha ?? 1) < 1).length, 0, 'kein „Zzz“');
  const blanket = [0.77, 0.36, 0.39];
  assert.ok(bed.some((p) => sameColor(p.color, blanket)) && !lying.some((p) => sameColor(p.color, blanket)), 'keine Decke');
  assert.equal(actorParts({ ...base, fallen: true, held: 'item.weapon.staff', gesture: { kind: 'wave', age: 1 } }).length, lying.length);
  assert.deepEqual(actorParts({ ...base, fallen: true, hidden: true }), []);
});

test('W11: Schlafen im Bett zeichnet dieselben Teile wie vor der Korrektur', () => {
  const hash = createHash('sha256');
  for (const slot of [1, 2]) for (const time of [0, 1.7, 40.2]) {
    for (const p of actorParts({ id: 'a', slot, pos: [3.5, 7, 4.5], yaw: 0.4, pitch: 0, rest: { bed: [3, 6, 4] } }, { time })) hash.update(JSON.stringify([[...p.m].map((v) => v.toFixed(4)), p.color, p.glow, p.alpha ?? 1]));
  }
  assert.equal(hash.digest('hex').slice(0, 16), '069227e3dbd9c60e');
});

// ---------- W10 · Ruhe am Ziel eines Kapitels ----------
const K = await import('../browser/pages/7k-fixture.mjs');
const { storyMarks, CALM_FIGHT, CALM_RADIUS } = await import(mod('glimmer/sim/story.js'));
const { COMBAT, CREATURES } = await import(mod('glimmer/content/creatures.js'));
const flatly = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/** Stand am Schritt stepId eines Kapitels, alle Kapitel davor erledigt. */
function chapterState(chapterId, stepId, hour) {
  const state = K.sceneState({ hour }), chapter = C.STORY_CHAPTERS[chapterId];
  const at = chapter.steps.findIndex((s) => s.id === stepId);
  state.records.story[chapterId] = { step: stepId, done: chapter.steps.slice(0, at).map((s) => s.id) };
  for (let prev = C.STORY_CHAPTERS[chapter.requires]; prev; prev = C.STORY_CHAPTERS[prev.requires]) {
    state.records.story[prev.id] = { step: prev.steps.at(-1).id, done: prev.steps.slice(0, -1).map((s) => s.id) };
  }
  return state;
}
/** Beide Figuren stehen 60 s in dist Blöcken Abstand zur Marke, ein Wesen der Gegend dicht dabei. → Berührungen, kleinster Abstand eines neuen Wesens */
function vigil(state, mark, dist, kind, calm) {
  const { world: w, anchor } = K.scene(state, { host: false });
  const circles = storyMarks(C.STORY_CHAPTERS, state.records, anchor), spots = [];
  // im Licht von Leuchtmoos und Laternen vergeht jedes Wesen: der Platz neben der Figur muss dunkel sein
  const dark = (p) => w.lightAt(Math.floor(p[0] + 1.5), Math.floor(p[1] + 0.5), Math.floor(p[2])).local < COMBAT.LIGHT_SAFE;
  for (let i = 0; i < 48 && spots.length < 2; i++) {
    const a = i * Math.PI / 24, p = K.standOn(w, mark[0] + 0.5 + Math.cos(a) * dist, mark[2] + 0.5 + Math.sin(a) * dist, mark[1] + 4);
    // daneben heißt: auch nicht im Kreis der zweiten Station
    if (p && Math.abs(p[1] - mark[1]) <= 3 && (dist <= CALM_RADIUS || circles.every((c) => flatly(p, c.pos) > c.radius + 0.5)) && (!dist || dark(p)) && !spots.some((q) => flatly(p, q) < 0.9)) spots.push(p);
    if (!dist) spots.push([mark[0] + 1.5, mark[1], mark[2] + 0.5]);
  }
  K.bySlot(state).forEach((a, i) => { a.pos = spots[i]; });
  const def = CREATURES.find((c) => c.id === kind), t = state.clock.tick;
  state.records.creature = { [`${kind}.1.0`]: { kind, home: [spots[0][0] + 1.5, spots[0][1], spots[0][2]], born: t, hp: def.hp, until: t + COMBAT.LIFE } };
  const { sim } = K.scene(state, { calm });
  let touches = 0, nearest = Infinity;
  for (let i = 0; i < 1200; i++) {
    for (const { delta } of sim.step(TICK, {}).deltas) for (const r of delta.records) {
      if (r.collection === 'fight' && r.value.hit === sim.readState().clock.tick) touches += 1;
      if (r.collection === 'creature' && r.value?.born === sim.readState().clock.tick) nearest = Math.min(nearest, flatly(r.value.home, [mark[0] + 0.5, 0, mark[2] + 0.5]));
    }
  }
  return { touches, nearest, spots };
}

test('W10: storyMarks nennt laufende Marken, beide Stationen, den Wächterplatz und nach der ersten Fahrt beide Körbe', () => {
  const marksAt = (chapterId, stepId) => {
    const state = chapterState(chapterId, stepId, 14), { anchor } = K.scene(state, { host: false });
    return { marks: storyMarks(C.STORY_CHAPTERS, state.records, anchor), at: (place, id) => { const c = anchor(place, id); return [c[0] + 0.5, c[1], c[2] + 0.5]; } };
  };
  for (const chapter of Object.values(C.STORY_CHAPTERS).filter((c) => c.format === 2)) for (const step of chapter.steps.slice(0, -1)) {
    const { marks, at } = marksAt(chapter.id, step.id);
    for (const mark of [step.mark, step.partnerMark].filter(Boolean)) {
      const m = marks.find((x) => apart(x.pos, at(mark.placeId, mark.anchorId)) < 1e-9);
      assert.equal(m?.radius, step.agree === 'encounter' ? CALM_FIGHT : CALM_RADIUS, `${chapter.id}/${step.id}`);
    }
  }
  const baskets = ['korb-tal', 'korb-inseln'];
  const has = ({ marks, at }) => baskets.filter((id) => marks.some((m) => apart(m.pos, at('himmelsinseln', id)) < 1e-9));
  assert.deepEqual(has(marksAt('finale', 'inseln')), baskets);
  const last = C.STORY_CHAPTERS.finale.steps.at(-1).id;
  assert.deepEqual(has(marksAt('finale', last)), baskets, 'auch nach dem Finale');
  assert.deepEqual(storyMarks(C.STORY_CHAPTERS, {}), []);
});

test('W10: Im Moor, im Altwald und am Korb berührt 60 s lang nichts, 8 Blöcke daneben wie bisher', () => {
  const places = [
    // Seit W6 kommen Schatten nicht mehr durch Wurzeln und Hügel: An der Marke im Moor biss auch ohne Kreis nichts, daneben schon. Im Altwald ist es umgekehrt
    ['Moor', 'daemmermoor', C.STORY_CHAPTERS.daemmermoor.steps[1].id, 21, 'schatten', (s) => s.mark, 0, 'daneben'],
    ['Altwald', 'altwald', C.STORY_CHAPTERS.altwald.steps[1].id, 14, 'dornigel', (s) => s.mark, 4, 'marke'],
    ['Korb', 'finale', 'inseln', 12, 'boeenspatz', () => ({ placeId: 'himmelsinseln', anchorId: 'korb-inseln' }), 4, 'marke daneben'],   // direkt am Korb brennt Licht, dort verging der Vogel schon immer
  ];
  for (const [name, chapterId, stepId, hour, kind, markOf, close, bites] of places) {
    const step = C.STORY_CHAPTERS[chapterId].steps.find((s) => s.id === stepId), m = markOf(step);
    const fresh = () => chapterState(chapterId, stepId, hour);
    const mark = K.scene(fresh(), { host: false }).anchor(m.placeId, m.anchorId);
    const calm = vigil(fresh(), mark, close, kind, true), before = vigil(fresh(), mark, close, kind, false), beside = vigil(fresh(), mark, 8, kind, true), usual = vigil(fresh(), mark, 8, kind, false);
    console.log(`    ${name}: an der Marke ${calm.touches} Berührungen (vorher ${before.touches}), 8 Blöcke daneben ${beside.touches} (vorher ${usual.touches})`);
    assert.equal(calm.touches, 0, name);
    if (bites.includes('marke')) assert.ok(before.touches > 0, `${name}: ohne den Kreis biss es`);
    if (bites.includes('daneben')) assert.ok(beside.touches > 0, `${name}: daneben bleibt es gefährlich`);
    assert.ok(calm.nearest > CALM_RADIUS && beside.nearest > CALM_RADIUS, `${name}: kein Wesen entsteht im Kreis`);
  }
});
