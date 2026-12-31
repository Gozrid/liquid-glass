// kampf.mjs — Glimmertal: Kampfskript zu den Korrekturen W5, W6 und G16. Rechnet mit der echten Simulation (Szene 7k-fixture, 20 Schritte/s).
//   node plan/glimmertal/tests/kampf.mjs [nacht|mittel|wand|hof]     ohne Angabe alles
// Gegenstück zu berichte/review/2026-12-22/welt/kampf.mjs (Messung vor der Korrektur). unit/k25.test.mjs prüft dieselben Läufe.
//
// night({ seed, weapon, react, hits }) → { touches, falls, kills, seen, sparks }   204 s ab 21 Uhr, beide stehen ohne Licht auf der dunklen Wiese
//   weapon  Kennung, 'hand' oder null (keine Gegenwehr) · react  Schritte vom Ankommen in Reichweite bis zum Schlag · hits  Anteil der Treffer.
//   Ein Fehlschlag kostet den Takt der Waffe. dice: andere Würfel bei gleicher Nacht.
// wall({ lamp, corners, from }) → { touched, least, gone, inside }   Figur in einer Steinkammer, Schatten davor. corners: false lässt die vier
//   Ecksäulen weg, die Wände berühren sich dann nur über Eck · from: Ort des Schattens neben der Figur [dx, dz] · yard(where) → Sekunde der Berührung oder null
import { bySlot, placed, scene, SPOTS, standOn } from './browser/pages/7k-fixture.mjs';
import { mod } from './lib.mjs';

const { creatureDef, HAND, WEAPONS } = await import(mod('glimmer/content/creatures.js'));
const { creatureCenter, friendlyOf, mix32 } = await import(mod('glimmer/sim/creatures.js'));
const TICK = 0.05;
const away = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Datensätze einer Revision in den Spiegel. Schneller als readState je Schritt. */
function mirror(records, delta) {
  for (const { collection, id, value } of delta.records) {
    if (value === null) delete records[collection]?.[id]; else (records[collection] ??= {})[id] = value;
  }
}

export const SKILLED = Object.freeze({ react: 6, hits: 1 });
export const CASUAL = Object.freeze({ react: 14, hits: 0.65 });      // 0,7 s, 65 %

export function night({ seed = 20261207, weapon = null, react = 6, hits = 1, dice = 99, seconds = 204 } = {}) {
  const state = placed({ hour: 21 }, SPOTS.wiese, 60, (s) => { s.seed = seed; });
  const { sim } = scene(state), ids = bySlot(state).map((a) => a.id);
  const w = WEAPONS.find((x) => x.id === weapon) ?? HAND;
  const out = { touches: 0, falls: 0, kills: 0, seen: 0, sparks: 0 };
  const seen = new Set(), touched = {}, fallen = {}, due = {};
  const records = structuredClone(state.records);
  let action = 0;
  for (let i = 0; i < seconds * 20; i++) {
    const { tick, actors, deltas } = sim.step(TICK, {});
    for (const { delta } of deltas) mirror(records, delta);
    for (const id of Object.keys(records.creature ?? {})) if (!seen.has(id)) { seen.add(id); out.seen += 1; }
    for (const [n, id] of ids.entries()) {
      const f = records.fight?.[id];
      if (f?.hit && f.hit !== touched[id]) { touched[id] = f.hit; out.touches += 1; }
      if (f?.down && f.down.tick !== fallen[id]) { fallen[id] = f.down.tick; out.falls += 1; }
      if (weapon === null || f?.down) continue;
      const pos = actors[id].pos, eye = [pos[0], pos[1] + 1.62, pos[2]];
      for (const [cid, c] of Object.entries(records.creature ?? {})) {
        const key = `${id} ${cid}`;
        if (friendlyOf(creatureDef(c.kind), records) || away(creatureCenter(c, tick, cid), eye) > w.reach - 0.05) continue;
        due[key] ??= tick + react;
        if (tick < due[key] || tick < (due[id] ?? 0)) continue;
        due[id] = tick + w.tempo;
        if (mix32(seed, tick, n, dice) % 1000 >= hits * 1000) break;
        const { result, delta } = sim.submitAction({ actorId: id, actionId: ++action, kind: 'combat.hit', payload: { creatureId: cid, weapon: w.id } });
        if (delta) mirror(records, delta);
        if (result.accepted) out.kills += delta.records.filter((r) => r.collection === 'creature' && r.value === null).length;
        break;
      }
    }
  }
  out.sparks = ids.reduce((n, id) => n + (records.inventory[id]?.items?.['item.glimmer.funke'] ?? 0), 0);
  return out;
}

/** Steinkammer 4 × 3 × 3 um die Figur, der Schatten kommt ohne from von Westen. hp: Leben des Schattens. */
export function wall({ lamp = false, hp = 4, seconds = 60, corners = true, from = [-6, 0] } = {}) {
  const state = placed({ hour: 22 }, SPOTS.wiese), [a, b] = bySlot(state), t = state.clock.tick;
  const x = Math.floor(a.pos[0]), y = a.pos[1], z = Math.floor(a.pos[2]);
  a.pos = [x - 0.5, y, z + 0.5];
  b.pos = [x + 1.5, y, z + 0.5];
  const edits = [];
  for (let dy = -1; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) for (let dz = -2; dz <= 2; dz++) {
    const solid = dy === -1 || dy === 3 || dx === -2 || dx === 3 || Math.abs(dz) === 2;
    if (!corners && dy >= 0 && dy < 3 && (dx === -2 || dx === 3) && Math.abs(dz) === 2) { edits.push({ pos: [x + dx, y + dy, z + dz], blockId: 'block.air' }); continue; }
    edits.push({ pos: [x + dx, y + dy, z + dz], blockId: solid ? 'block.stone' : 'block.air' });
  }
  if (lamp) edits.push({ pos: [x, y, z + 1], blockId: 'block.lantern' });
  state.blockEdits = edits.filter((e, i) => !edits.slice(i + 1).some((o) => o.pos.join() === e.pos.join()));
  state.records.creature = { 'schatten.1.0': { born: t, home: [a.pos[0] + from[0], y, a.pos[2] + from[1]], hp, kind: 'schatten', until: t + 1200 } };
  const { sim, world } = scene(state), out = { touched: null, least: Infinity, gone: null };
  const records = structuredClone(state.records);
  for (let i = 0; i < seconds * 20; i++) {
    const { tick, deltas } = sim.step(TICK, {});
    for (const { delta } of deltas) mirror(records, delta);
    const c = records.creature?.['schatten.1.0'];
    if (c) {
      const at = creatureCenter(c, tick, 'schatten.1.0');
      out.least = Math.min(out.least, away(at, [a.pos[0], y + 0.9, a.pos[2]]));
      if (world.getBlock(...at.map(Math.floor)) === 'block.stone') out.inside = true;
    } else out.gone ??= i * TICK;
    if (Object.values(records.fight ?? {}).some((f) => f.hit)) out.touched ??= i * TICK;
  }
  return out;
}

/** Eine Figur steht auf dem Hof, neun Blöcke von ihr ein Schatten. where: mitte, ost, nord. */
export function yard(where, seconds = 60) {
  const state = placed({ hour: 22 }, SPOTS.hof), { config, world } = scene(state, { host: false }), t = state.clock.tick;
  const box = config.creatures.safe[0], [a] = bySlot(state);
  const [x, z, dx, dz] = { mitte: [-2.5, -2.5, 9, 0], ost: [box.max[0] - 0.5, 0.5, 9, 0], nord: [0.5, box.min[2] + 0.5, 0, -9] }[where];
  a.pos = standOn(world, x, z, 30);
  state.records.creature = { 'schatten.1.0': { born: t, home: [a.pos[0] + dx, a.pos[1], a.pos[2] + dz], hp: 4, kind: 'schatten', until: t + 1200 } };
  const { sim } = scene(state);
  for (let i = 0; i < seconds * 20; i++) if (sim.step(TICK, {}).deltas.some(({ delta }) => delta.records.some((r) => r.collection === 'fight' && r.value?.hit))) return i * TICK;
  return null;
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const part = process.argv[2] ?? 'alles', on = (p) => part === 'alles' || part === p;
  if (on('nacht')) {
    for (const [name, how] of [['geübt', SKILLED], ['ungeübt: 0,7 s, 65 % Treffer', CASUAL]]) {
      console.log(`\n## Ganze Nacht ab 21 Uhr, ${name}`);
      for (const seed of [20261207, 5, 77]) for (const [label, weapon] of [['ohne Gegenwehr', null], ['Hand', 'hand'], ...WEAPONS.map((w) => [w.name, w.id])]) {
        console.log(String(seed).padEnd(9), label.padEnd(15), JSON.stringify(night({ seed, weapon, ...how })));
      }
    }
  }
  if (on('mittel')) {
    console.log('\n## Berührungen ungeübt, Mittel (kleinste bis größte) über 20 Würfel');
    for (const seed of [20261207, 5, 77]) for (const [label, weapon] of [['Hand', 'hand'], ...WEAPONS.map((w) => [w.name, w.id])]) {
      const all = Array.from({ length: 20 }, (_, dice) => night({ seed, weapon, dice, ...CASUAL })), n = all.map((r) => r.touches);
      console.log(String(seed).padEnd(9), label.padEnd(15), (n.reduce((x, y) => x + y) / n.length).toFixed(1), `(${Math.min(...n)} bis ${Math.max(...n)})`, `Fälle ${all.reduce((x, r) => x + r.falls, 0)}`);
    }
  }
  if (on('wand')) for (const lamp of [false, true]) console.log(`Wand, Laterne ${lamp}:`, JSON.stringify(wall({ lamp })));
  if (on('hof')) for (const where of ['mitte', 'ost', 'nord']) console.log(`Hof ${where}: Berührung`, yard(where) ?? 'keine');
}
