// Schlafen, Tageslängen, Zeitsprünge.
import { start, C } from './welt.mjs';
const bett = [[10, 3, 8, 'block.bed'], [12, 3, 8, 'block.bed']];
for (const L of [10, 14, 20]) {
  const clk = C.clockFor(L), rec = { world: { info: { name: 'x', dayLength: L } } };
  const neu = (h, m = 0) => { const g = start({ extra: bett, records: { ...rec, energy: { a: { value: 40, max: 100 }, b: { value: 0, max: 100 } } } }); g.sim.setClock(clk.tickAt(1, h, m)); g.step(1); return g; };
  const zeile = (g) => { const t = clk.timeOf(g.st().clock.tick); return `Tag ${t.day} ${t.label}, Kraft ${g.st().records.energy.a.value}/${g.st().records.energy.b.value}, ruht: ${Object.keys(g.st().records.rest ?? {}).join('') || '–'}`; };
  let g = neu(17, 59); console.log(`--- Tageslänge ${L}`); console.log('17:59 ins Bett:', g.act('a', 'rest.start', { pos: bett[0].slice(0, 3) }));
  g = neu(18); console.log('18:00 a allein:', g.act('a', 'rest.start', { pos: bett[0].slice(0, 3) }), '→', zeile(g)); console.log('   b ins selbe Bett:', g.act('b', 'rest.start', { pos: bett[0].slice(0, 3) }));
  console.log('   b ins eigene:', g.act('b', 'rest.start', { pos: bett[1].slice(0, 3) })); g.step(1); console.log('   →', zeile(g));
  g = neu(23); g.act('a', 'rest.start', { pos: bett[0].slice(0, 3) }); g.step(clk.ticksPerMinute * 180 + 2); console.log('a ab 23:00, b wach bis 02:00:', zeile(g));
  g = neu(0, 30); g.act('a', 'rest.start', { pos: bett[0].slice(0, 3) }); g.act('b', 'rest.start', { pos: bett[1].slice(0, 3) }); g.step(1); console.log('beide 00:30:', zeile(g));
  g = neu(20); g.act('a', 'rest.start', { pos: bett[0].slice(0, 3) }); g.act('a', 'rest.stop', {}); g.act('b', 'rest.start', { pos: bett[1].slice(0, 3) }); g.step(1); console.log('a steht wieder auf, b legt sich hin:', zeile(g));
}
// Sprung über 200 Tage gegen 200 einzelne Morgen: gleicher Hof?
const hof = () => start({ records: { field: Object.fromEntries([['block.soil_sown', 3], ['block.soil_sown', 4]].map(([, x]) => [`${x},2,3`, { pos: [x, 2, 3], tilled: 0, crop: { id: x === 3 ? 'apple' : 'carrot', sown: 0, by: 'a' } }])), animal: { a1: { id: 'a1', kind: 'chicken', home: [5, 3, 3], born: 1, since: 0, mood: 3 } }, trough: { '5,3,3': { pos: [5, 3, 3], feed: 20 } } }, extra: [[3, 2, 3, 'block.soil_sown'], [4, 2, 3, 'block.soil_sown'], [5, 3, 3, 'block.trough'], [8, 3, 3, 'block.hive']] });
const a = hof(), b = hof(); a.morgen(200); let t0 = Date.now(); b.sim.setClock(C.tickAt(200, 2)); b.step(260);
const kern = (g) => { const r = g.st().records; return JSON.stringify([r.field, r.animal, r.trough, r.hive, r.farmday, r.calendar, r.tradeday]); };
console.log('200 Tage einzeln = ein Sprung:', kern(a) === kern(b), `(${Date.now() - t0} ms)`); if (kern(a) !== kern(b)) console.log(kern(a) + '\n' + kern(b));
