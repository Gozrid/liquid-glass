// Manipulierte Weltdateien: Was lässt decodeWorld/validateWorld durch, und was macht die Partie danach daraus?
// Die Partie wird ohne Browser nachgebildet: Orte, Welt, Wasser, Dorf, Simulation wie in play.js, dazu 60 Takte.
import fs from 'node:fs';
import { mod } from '../../../../tests/lib.mjs';
const { decodeWorld } = await import(mod('glimmer/save/codec.js'));
const { validatePlace } = await import(mod('glimmer/place-format.js'));
const cat = await import(mod('glimmer/content/catalog.js'));
const mig = await import(mod('glimmer/save/migrations.js'));
const { createWorld } = await import(mod('glimmer/world/chunks.js'));
const { createVillage } = await import(mod('glimmer/sim/village.js'));
const { createSimulation, baseRules } = await import(mod('glimmer/sim/actions.js'));
const { farmSystem } = await import(mod('glimmer/sim/farm.js'));
const { tradeSystem } = await import(mod('glimmer/sim/trade.js'));
const { daySystem, timeOf } = await import(mod('glimmer/sim/clock.js'));
const { moveBody, BODY, raycast } = await import(mod('glimmer/world/collision.js'));
const { createWater, sourcesOf } = await import(mod('glimmer/sim/water.js'));
const blocks = cat.blockTable();
const file = process.argv[2] || new URL('../../../../tests/fixtures/saves/glimmertal-vollversion-1.0.glimmertal.world', import.meta.url);
const text = fs.readFileSync(file, 'utf8');
function play(cp) {
  const placement = mig.storyPlacement(cp); const base = cat.playablePlaces(cp); const regions = mig.regionPlacements(cp, placement);
  const places = [...base, ...regions.filter((r) => !base.some((b) => b.place.id === r.place.id))];
  const world = createWorld({ meta: cp, places, blocks, edits: cp.blockEdits });
  const village = places.some((p) => p.place.id === 'lindhain') ? createVillage({ world, places, records: () => cp.records }) : null;
  const water = createWater({ world, blocks, sources: sourcesOf({ world, places, edits: cp.blockEdits }) }); water.settle();
  const sim = createSimulation({ world, state: cp, rules: baseRules, config: { ...cat.WORLD.config, village, hives: [] }, physics: { moveBody, BODY, raycast }, blocks, systems: [daySystem, farmSystem, tradeSystem], water });
  for (let i = 0; i < 60; i++) sim.step ? sim.step(1 / 20) : sim.tick?.(1 / 20);
  timeOf(cp.clock.tick); return Object.keys(sim);
}
const cases = {
  'unverändert': () => {},
  'purse kein Objekt': (w) => { w.records.purse = { main: 'viel' }; },
  'purse fehlt': (w) => { delete w.records.purse; },
  'story Schritt unbekannt': (w) => { w.records.story.finale = { step: 'gibtsnicht', done: [] }; },
  'story ohne done': (w) => { w.records.story.prolog = { step: 'x' }; },
  'field Unsinn': (w) => { w.records.field = { 'a': 5 }; },
  'calendar negativ': (w) => { w.records.calendar = { main: { day: -5 } }; },
  'calendar Text': (w) => { w.records.calendar = { main: { day: 'x' } }; },
  'Uhr riesig': (w) => { w.clock.tick = Number.MAX_SAFE_INTEGER; },
  'Figur außerhalb': (w) => { Object.values(w.actors)[0].pos = [1e9, -1e9, 0]; },
  'Grenzen riesig': (w) => { w.bounds = { min: [-1e6, 0, -1e6], max: [1e6, 64, 1e6] }; },
  'inventory fehlt': (w) => { delete w.records.inventory; },
  'look Unsinn': (w) => { w.records.look = { x: 1 }; },
  'energy Text': (w) => { for (const k of Object.keys(w.records.energy)) w.records.energy[k] = 'müde'; },
  'keine Orte': (w) => { w.places = []; },
  'Name mit HTML': (w) => { w.records.world.info.name = '<img src=x onerror=alert(1)>'; },
  'Name Leerzeichen': (w) => { w.records.world.info.name = '   '; },
  'dayLength 0': (w) => { w.records.world.info.dayLength = 0; },
  'dayLength Text': (w) => { w.records.world.info.dayLength = 'x'; },
};
for (const [name, change] of Object.entries(cases)) {
  const doc = JSON.parse(text); change(doc.world); let cp;
  try { cp = decodeWorld(JSON.stringify(doc), { blocks, validatePlace }); } catch (e) { console.log(name.padEnd(26), 'abgelehnt:', e.field, e.reason); continue; }
  const t = performance.now();
  try { play(cp); console.log(name.padEnd(26), 'angenommen, Partie läuft', Math.round(performance.now() - t), 'ms'); } catch (e) { console.log(name.padEnd(26), 'ANGENOMMEN, PARTIE BRICHT AB:', e.message, '|', (e.stack || '').split('\n')[1]?.trim().replace(/file:.*glimmer\//, '')); }
}
// Prototype Pollution
const raw = text.replace('"records":{', '"records":{"__proto__":{"gift":{"a":1}},');
try { const cp = decodeWorld(raw, { blocks, validatePlace }); console.log('__proto__ in records: angenommen, eigener Schlüssel:', Object.hasOwn(cp.records, '__proto__'), 'Object.prototype verändert:', ({}).gift !== undefined); } catch (e) { console.log('__proto__ in records abgelehnt', e.field, e.reason); }
const { applyDeltas } = await import(mod('glimmer/state.js'));
const cp = decodeWorld(text, { blocks, validatePlace });
applyDeltas(cp, [JSON.parse(`{"worldId":"${cp.worldId}","prevRev":${cp.rev},"rev":${cp.rev + 1},"records":[{"collection":"__proto__","id":"verseucht","value":true}]}`)]);
console.log('Delta mit collection "__proto__": ({}).verseucht =', ({}).verseucht); delete Object.prototype.verseucht;
