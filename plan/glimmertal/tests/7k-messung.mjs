// 7k-messung.mjs — Glimmertal 7K: Maß der Gefahr in Node. Zwei Figuren laufen nachts auf festen Wegen, ohne sich zu wehren
// („ungeübt“), mit und ohne gehaltene Laterne. Gezählt werden Begegnungen, Berührungen, Mut- und Kraftverlust, Fälle sowie
// Revisionen und Bytes der Simulation je Minute.
//   node plan/glimmertal/tests/7k-messung.mjs [ausgabe.json]
import { writeFileSync } from 'node:fs';
import { sceneState, scene, bySlot, standOn } from './browser/pages/7k-fixture.mjs';
import { mutOf } from '../../../assets/js/os/store/apps/glimmer/sim/creatures.js';
import { tickAt } from '../../../assets/js/os/store/apps/glimmer/sim/clock.js';

const TICK = 0.05;
const ROUTES = {
  // Marktplatz Lindhain → Startplatz Hof Weidenhang (Standardwelt): Dorfstraße, Kiesweg durch das Zauntor bei x 5–7,
  // westlich am Hofhaus vorbei zum Startplatz
  'dorf-hof': [[-1.5, -33.5], [6.5, -32.5], [6.5, -19.5], [-8.5, -17.5], [-8.5, -4.5], [-3.5, -3.5]],
  // dunkle Wiese östlich des Hofs, außerhalb jeder Ortsbox, zum Osttor des Hofs
  'wiese-hof': [[70.5, -6.5], [52.5, -4.5], [40.5, 0.5], [33.5, 0.5]],
};

function walk({ route, carry = null, hour = 21, min = 0, trips = 12, peaceful = false }) {
  const state = sceneState({ hour, min, peaceful });
  const probe = scene(state);
  const [a, b] = bySlot(state);
  const path = ROUTES[route].map(([x, z]) => standOn(probe.world, x, z));
  a.pos = [...path[0]];
  b.pos = [path[0][0] + 1, path[0][1], path[0][2]];
  const { sim } = scene(state);
  const ids = [a.id, b.id];
  let actionId = 0;
  const totals = { revisions: 0, bytes: 0, ticks: 0, actions: 0 };
  const account = (delta) => { totals.revisions += 1; totals.bytes += JSON.stringify(delta).length; };
  if (carry) {
    const out = sim.submitAction({ actorId: ids[0], actionId: ++actionId, kind: 'combat.carry', payload: { itemId: carry } });
    if (!out.result.accepted) throw new Error('carry ' + out.result.reason);
    account(out.delta);
    totals.actions += 1;
  }
  const results = [];
  const seen = new Map(), seenDown = new Map();
  for (let trip = 0; trip < trips; trip++) {
    const legs = trip % 2 === 0 ? path : [...path].reverse();
    const start = sim.readState();
    const before = Object.fromEntries(ids.map((id) => [id, { mut: mutOf(start.records.fight?.[id], start.clock.tick), kraft: start.records.energy?.[id]?.value ?? 100 }]));
    const met = new Set();
    let touches = 0, falls = 0, steps = 0, k = 1, stuck = 0, last = null;
    const fights = structuredClone(start.records.fight ?? {});
    let tickNow = start.clock.tick;
    while (k < legs.length && steps < 20 * 120) {
      const live = last ?? { actors: start.actors };
      const lead = live.actors[ids[0]];
      const goal = legs[k];
      const dx = goal[0] - lead.pos[0], dz = goal[2] - lead.pos[2];
      if (Math.hypot(dx, dz) < 0.8) { k += 1; continue; }
      const yaw = Math.atan2(-dx, -dz);
      const partner = live.actors[ids[1]];
      const px = lead.pos[0] - partner.pos[0], pz = lead.pos[2] - partner.pos[2];
      const inputs = {
        [ids[0]]: { right: 0, forward: 1, jump: stuck > 6, yaw, pitch: 0 },
        [ids[1]]: { right: 0, forward: Math.hypot(px, pz) > 1.5 ? 1 : 0, jump: stuck > 6, yaw: Math.atan2(-px, -pz), pitch: 0 },
      };
      for (const id of ids) if (fights[id]?.down) inputs[id] = { right: 0, forward: 0, jump: false, yaw: 0, pitch: 0 };
      const out = sim.step(TICK, inputs);
      const moved = last ? Math.hypot(out.actors[ids[0]].pos[0] - last.actors[ids[0]].pos[0], out.actors[ids[0]].pos[2] - last.actors[ids[0]].pos[2]) : 1;
      stuck = moved < 0.05 ? stuck + 1 : 0;
      last = out;
      steps += 1;
      tickNow = out.tick;
      for (const { delta } of out.deltas) {
        account(delta);
        for (const r of delta.records) {
          if (r.collection === 'fight') { if (r.value === null) delete fights[r.id]; else fights[r.id] = r.value; }
          if (r.collection === 'creature' && r.value?.target) met.add(r.id);
          if (r.collection === 'fight' && Number.isFinite(r.value?.hit) && r.value.hit !== seen.get(r.id)) { touches += 1; seen.set(r.id, r.value.hit); }
          if (r.collection === 'fight' && r.value?.down && r.value.down.tick !== seenDown.get(r.id)) { falls += 1; seenDown.set(r.id, r.value.down.tick); }
        }
      }
      // Gefallene stehen in der Messung nach der Frist zu Hause auf (combat.wake)
      for (const id of ids) {
        const f = fights[id];
        if (f?.down && tickNow >= f.down.tick + 600) {
          const r = sim.submitAction({ actorId: id, actionId: ++actionId, kind: 'combat.wake', payload: {} });
          if (r.delta) {
            account(r.delta);
            totals.actions += 1;
            for (const x of r.delta.records) if (x.collection === 'fight') fights[x.id] = x.value;
            last = null;
            Object.assign(start, { actors: sim.readState().actors });
          }
        }
      }
    }
    totals.ticks += steps;
    const end = sim.readState();
    results.push({
      trip, seconds: steps * TICK, encounters: met.size, touches, falls,
      mut: ids.reduce((n, id) => n + before[id].mut - mutOf(end.records.fight?.[id], end.clock.tick), 0),
      kraft: ids.reduce((n, id) => n + before[id].kraft - (end.records.energy?.[id]?.value ?? 100), 0),
    });
  }
  const minutes = totals.ticks * TICK / 60;
  const sum = (key) => results.reduce((n, r) => n + r[key], 0);
  return {
    route, carry, peaceful, trips, start: `${hour}:${String(min).padStart(2, '0')}`,
    perTrip: { seconds: +(sum('seconds') / trips).toFixed(1), encounters: +(sum('encounters') / trips).toFixed(2), touches: +(sum('touches') / trips).toFixed(2), kraft: +(sum('kraft') / trips).toFixed(2), mut: +(sum('mut') / trips).toFixed(2) },
    totals: { encounters: sum('encounters'), touches: sum('touches'), falls: sum('falls'), kraft: sum('kraft') },
    traffic: { minutes: +minutes.toFixed(2), revisions: totals.revisions, bytes: totals.bytes, perMinute: { revisions: +(totals.revisions / minutes).toFixed(1), bytes: Math.round(totals.bytes / minutes) }, perGameHour: { revisions: +(totals.revisions / (totals.ticks / (14 * 60))).toFixed(1) } },
    trips: results,
  };
}

/** Stillstand im Dunkeln: beide Figuren stehen eine Spielstunde lang auf der Wiese, ohne Licht und ohne Gegenwehr. */
function idle({ carry = null, peaceful = false, seconds = 60 } = {}) {
  const state = sceneState({ hour: 22, peaceful });
  const probe = scene(state);
  const [a, b] = bySlot(state);
  a.pos = standOn(probe.world, 60.5, 0.5);
  b.pos = standOn(probe.world, 61.5, 0.5);
  const { sim } = scene(state);
  let revisions = 0, bytes = 0;
  if (carry) {
    const out = sim.submitAction({ actorId: a.id, actionId: 1, kind: 'combat.carry', payload: { itemId: carry } });
    revisions += 1; bytes += JSON.stringify(out.delta).length;
  }
  let systemMs = 0;
  for (let i = 0; i < seconds / TICK; i++) {
    const t0 = performance.now();
    const out = sim.step(TICK, {});
    systemMs = Math.max(systemMs, performance.now() - t0);
    for (const { delta } of out.deltas) { revisions += 1; bytes += JSON.stringify(delta).length; }
  }
  const end = sim.readState();
  return {
    carry, peaceful, seconds, revisions, bytes, perMinute: { revisions: +(revisions / (seconds / 60)).toFixed(1), bytes: Math.round(bytes / (seconds / 60)) },
    maxStepMs: +systemMs.toFixed(2),
    mut: [a.id, b.id].map((id) => mutOf(end.records.fight?.[id], end.clock.tick)), kraft: [a.id, b.id].map((id) => end.records.energy?.[id]?.value ?? 100),
    down: [a.id, b.id].map((id) => !!end.records.fight?.[id]?.down),
    creatures: Object.keys(end.records.creature ?? {}).length,
  };
}

const report = {
  note: 'Node ' + process.version + ' · Standardwelt Generator 1, Startwert 20261207 · 20 Schritte je Sekunde · Spielminute = 14 Schritte',
  walks: [
    walk({ route: 'dorf-hof', carry: 'block.lantern' }),
    walk({ route: 'dorf-hof' }),
    walk({ route: 'wiese-hof', carry: 'block.lantern' }),
    walk({ route: 'wiese-hof' }),
    walk({ route: 'wiese-hof', peaceful: true, trips: 4 }),
  ],
  idle: [idle(), idle({ carry: 'block.lantern' }), idle({ peaceful: true })],
};
const text = JSON.stringify(report, null, 2) + '\n';
if (process.argv[2]) writeFileSync(process.argv[2], text);
for (const w of report.walks) console.log(w.route, w.carry ?? 'ohne Licht', w.peaceful ? 'friedlich' : '', JSON.stringify(w.perTrip), JSON.stringify(w.totals), JSON.stringify(w.traffic.perMinute));
for (const i of report.idle) console.log('Stillstand', i.carry ?? 'ohne Licht', i.peaceful ? 'friedlich' : '', JSON.stringify(i));
