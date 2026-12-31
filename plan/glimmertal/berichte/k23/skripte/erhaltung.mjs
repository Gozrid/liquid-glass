// Fassung aus dem Hof-Review für k23: Die Buchführung kennt den Inhalt abgebauter Einrichtung (H7), das Ausgraben (H8) und wide (H11).
// Ein fertiges Gericht und ein voller Stock werden beim Abbauen gutgeschrieben wie bei craft.collect und hive.collect. Alles übrige unverändert.
// Zufällige Handlungsfolgen zweier Figuren am Hof. Nach jeder Handlung und jedem Morgen: Bestände gegen eine unabhängige Buchführung.
// Aufruf: node erhaltung.mjs [Läufe] [Schritte]
import { start, F, R, I, CB, C, FA, A, blocks } from '../../review/2026-12-22/hof/skripte/welt.mjs';
const LAEUFE = +(process.argv[2] ?? 40), SCHRITTE = +(process.argv[3] ?? 1500);
function rng(s) { return () => { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; let t = Math.imul(s ^ (s >>> 12), 0x297a2d39); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; }; }
const add = (m, k, n) => { m[k] = (m[k] ?? 0) + n; };
const STATIONEN = ['workbench', 'oven', 'stove', 'forge', 'loom', 'barrel'].map((s) => 'block.' + s);
/** Alles, was es gibt: Taschen, Truhen, Versand, Bestellt, Lieferung, Tröge, Fässer (Zutaten), Tiere, Honig, Welt (Blöcke). */
function summe(g) {
  const s = g.st(), r = s.records, m = {};
  for (const inv of Object.values(r.inventory ?? {})) for (const [k, n] of Object.entries(inv.items)) { add(m, k, n); if (!(Number.isSafeInteger(n) && n > 0)) throw new Error(`Menge ${k} ${n}`); }
  for (const c of ['chest', 'shipping', 'order', 'delivery']) for (const v of Object.values(r[c] ?? {})) for (const [k, n] of Object.entries(v.items)) { add(m, k, n); if (!(Number.isSafeInteger(n) && n > 0)) throw new Error(`${c} ${k} ${n}`); }
  for (const t of Object.values(r.trough ?? {})) if (t.feed) add(m, F.FEED, t.feed);
  for (const j of Object.values(r.station ?? {})) for (const [k, n] of Object.entries(R.recipeOf(j.recipeId).in)) add(m, k, n);
  for (const a of Object.values(r.animal ?? {})) add(m, F.animalById(a.kind).item, 1);
  for (const e of s.blockEdits) { if (e.blockId !== 'block.air') add(m, e.blockId, 1); const base = g.basis(e.pos); if (base !== 'block.air') add(m, base, -1); }
  add(m, 'coins', r.purse.main.coins);
  if (r.purse.main.coins < 0) throw new Error('Geld negativ');
  for (const [id, e] of Object.entries(r.energy ?? {})) if (e.value < 0 || e.value > e.max || !Number.isInteger(e.value * 4)) throw new Error(`Energie ${id} ${e.value}`);
  return m;
}
const diff = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => (b[k] ?? 0) !== (a[k] ?? 0)).sort().map((k) => [k, (b[k] ?? 0) - (a[k] ?? 0)]));
const sell = (id) => I.itemDef(id)?.sell ?? 0;
const verstoesse = new Map(), zaehler = {};
for (let lauf = 0; lauf < LAEUFE; lauf++) {
  const rnd = rng(1000 + lauf), pick = (l) => l[Math.floor(rnd() * l.length)];
  const extra = [];
  const start0 = ['block.crate', 'block.trough', 'block.chest', 'block.hive', 'block.table', 'block.bed', ...STATIONEN];
  start0.forEach((id, i) => extra.push([8 + (i % 6), 3, 8 + 5 * Math.floor(i / 6), id]));
  extra.push([14, 2, 10, 'block.water']);
  const mal = (ids, n) => Object.fromEntries(ids.map((id) => [id, n]));
  const alles = { ...mal(I.ITEMS.map((i) => i.id), 60), ...mal(R.RECIPES.flatMap((r) => Object.keys(r.in)), 90), ...mal(start0, 2) };
  const g = start({ seed: lauf + 3, extra, records: { purse: { main: { coins: 5000 } }, inventory: { a: { items: { ...alles } }, b: { items: { ...alles } } }, villageQuest: { hedda: { stage: 'completed' } },
    villageReputation: { brannik: { value: 9 }, anselm: { value: 9 }, gerda: { value: 9 } }, story: { finale: { done: ['abspann'] } } } });
  const orts = new Map(); const w = g.world; g.basis = (p) => { const k = p.join(','); if (!orts.has(k)) throw new Error('Basis fehlt ' + k); return orts.get(k); };
  for (let y = 0; y < 8; y++) for (let z = -2; z < 26; z++) for (let x = -2; x < 26; x++) orts.set([x, y, z].join(','), w.getBlock(x, y, z));
  const zelle = () => [6 + Math.floor(rnd() * 11), 2 + Math.floor(rnd() * 3), 6 + Math.floor(rnd() * 11)];
  const mit = (id) => { for (let i = 0; i < 40; i++) { const p = zelle(); if (w.getBlock(...p) === id) return p; } return zelle(); };
  const invItem = (id) => pick(Object.keys(g.inv(id))) ?? 'block.dirt';
  const tun = {
    'block.set': (id) => ({ pos: zelle(), blockId: pick(start0.concat('block.dirt', 'block.plank', 'block.chest')) }), 'block.remove': () => ({ pos: rnd() < 0.5 ? zelle() : mit(pick(start0)) }),
    'farm.till': () => ({ pos: mit('block.grass'), ...(rnd() < 0.5 ? { wide: true } : {}) }), 'farm.sow': () => ({ pos: mit('block.soil'), itemId: pick(F.CROPS).seed }), 'farm.water': () => ({ pos: mit('block.soil_sown') }), 'can.fill': () => ({ pos: mit('block.water') }),
    'farm.harvest': () => ({ pos: mit('block.soil_sown') }), 'farm.clear': () => (rnd() < 0.3 ? { pos: mit('block.soil_sown'), uproot: true } : { pos: mit('block.soil') }), 'farm.fertilize': () => ({ pos: mit('block.soil_sown') }),
    'animal.place': () => ({ pos: mit('block.trough'), itemId: pick(F.ANIMALS).item }), 'animal.feed': () => ({ pos: mit('block.trough') }),
    'animal.pet': () => ({ id: pick(Object.keys(g.st().records.animal ?? { x: 1 })) }), 'animal.collect': () => ({ id: pick(Object.keys(g.st().records.animal ?? { x: 1 })) }), 'hive.collect': () => ({ pos: mit('block.hive') }),
    'craft.make': () => { const r = pick(R.RECIPES); return { recipeId: r.id, pos: r.station ? mit(R.stationBlock(r.station)) : zelle(), count: 1 + Math.floor(rnd() * 3) }; },
    'craft.start': () => ({ pos: mit('block.barrel'), recipeId: pick(R.recipesAt('barrel')).id }), 'craft.collect': () => ({ pos: mit('block.barrel') }), 'food.eat': (id) => ({ itemId: pick(R.GOODS.filter((x) => x.kind === 'food')).id }),
    'ship.put': (id) => ({ pos: mit('block.crate'), itemId: invItem(id), count: 1 + Math.floor(rnd() * 4) }), 'ship.take': (id) => ({ pos: mit('block.crate'), itemId: pick(Object.keys(g.st().records.shipping?.main?.items ?? { x: 1 })), count: 1 + Math.floor(rnd() * 4) }),
    'order.place': () => ({ pos: mit('block.crate'), itemId: pick(R.CATALOG), count: 1 + Math.floor(rnd() * 3) }), 'order.collect': () => ({ pos: mit('block.crate') }),
    'chest.put': (id) => ({ pos: mit('block.chest'), itemId: invItem(id), count: 1 + Math.floor(rnd() * 4) }), 'chest.take': () => { const p = mit('block.chest'); return { pos: p, itemId: pick(Object.keys(g.st().records.chest?.[p.join(',')]?.items ?? { x: 1 })), count: 1 + Math.floor(rnd() * 4) }; },
    'pet.collect': () => ({}), 'pet.adopt': () => ({ pos: mit('block.soil_sown') }),
  };
  let vor = summe(g);
  const melde = (art, d, info) => { const k = art + ' ' + Object.keys(d).map((x) => x + (d[x] > 0 ? '+' : '-')).join(' '); if (!verstoesse.has(k)) verstoesse.set(k, { n: 0, beispiel: JSON.stringify({ lauf, d, info }) }); verstoesse.get(k).n++; };
  for (let i = 0; i < SCHRITTE; i++) {
    if (rnd() < 0.02) {
      const s0 = g.st().records; g.morgen(rnd() < 0.1 ? 3 : 1); const nach = summe(g), s1 = g.st().records;
      // Erwartet: verkaufte Ware weg, Erlös da; Futter gefressen; Erntereife erzeugt nichts, bevor jemand sammelt
      const soll = {}; for (const [k, n] of Object.entries(s0.shipping?.main?.items ?? {})) if (sell(k)) { add(soll, k, -n); add(soll, 'coins', n * sell(k)); }
      const ist = diff(vor, nach); const rest = diff(soll, ist); // Futter: nur weniger durch fressende Tiere
      if (rest[F.FEED] < 0) { const gefressen = Object.values(s1.animal ?? {}).reduce((n, a) => n + (a.fed === g.day() || a.fed ? F.animalById(a.kind).eats : 0), 0); if (-rest[F.FEED] <= gefressen * 3 && Object.keys(s0.trough ?? {}).every((k) => s1.trough?.[k])) delete rest[F.FEED]; }
      if (Object.keys(rest).length) melde('Morgen', rest, { troege: s0.trough, danach: s1.trough });
      vor = nach; continue;
    }
    const id = pick(['a', 'b']), kind = pick(Object.keys(tun)), p = tun[kind](id);
    const s0 = g.st(), blockVor = p.pos && w.inBounds(...p.pos) ? w.getBlock(...p.pos) : null;
    const alt = kind === 'farm.till' ? new Map([-3, -2, -1, 0, 1, 2, 3].flatMap((x) => [-3, -2, -1, 0, 1, 2, 3].map((z) => [p.pos[0] + x, p.pos[1], p.pos[2] + z])).filter((q) => w.inBounds(...q)).map((q) => [q.join(','), w.getBlock(...q)])) : null;
    const res = g.act(id, kind, p); zaehler[kind + ' ' + res] = (zaehler[kind + ' ' + res] ?? 0) + 1;
    const nach = summe(g), ist = diff(vor, nach), soll = {};
    if (res === 'ok') {
      const f = p.pos && s0.records.field?.[p.pos.join(',')];
      if (kind === 'farm.till') for (const [q, vor] of alt) if (w.getBlock(...q.split(',').map(Number)) !== vor) { add(soll, vor, -1); add(soll, 'block.soil', 1); }
      if (kind === 'farm.clear' && p.uproot) { add(soll, 'block.soil_sown', -1); add(soll, 'block.soil', 1); const c = F.cropById(f.crop.id); if (c.tree) add(soll, c.seed, 1); }
      else if (kind === 'farm.clear') { add(soll, 'block.soil', -1); add(soll, 'block.grass', 1); }
      if (kind === 'block.remove') {
        const k = p.pos.join(','), job = s0.records.station?.[k];
        if (blockVor === 'block.hive' && s0.records.hive?.[k]?.ready) add(soll, F.HONEY, 1);
        if (STATIONEN.includes(blockVor) && job && C.dayOf(s0) >= job.ready) { const r = R.recipeOf(job.recipeId); for (const [x, n] of Object.entries(r.in)) add(soll, x, -n); for (const [x, n] of Object.entries(r.out)) add(soll, x, n); }
      }
      if (kind === 'farm.sow') { add(soll, p.itemId, -1); add(soll, 'block.soil', -1); add(soll, 'block.soil_sown', 1); }
      if (kind === 'farm.harvest') { const c = F.cropById(f.crop.id); if (!f.crop.dead) add(soll, c.produce, c.yield); if (f.crop.dead || (!c.regrow && !c.tree)) { add(soll, 'block.soil', 1); add(soll, 'block.soil_sown', -1); } }
      if (kind === 'farm.fertilize') add(soll, F.FERTILIZER, -1);
      if (kind === 'animal.collect') { const a = s0.records.animal[p.id]; add(soll, F.animalById(a.kind).product, a.mood >= 5 ? 2 : 1); }
      if (kind === 'hive.collect') add(soll, F.HONEY, 1);
      if (kind === 'craft.make') { const r = R.recipeOf(p.recipeId); for (const [k, n] of Object.entries(r.in)) add(soll, k, -n * p.count); for (const [k, n] of Object.entries(r.out)) add(soll, k, n * p.count); }
      if (kind === 'craft.collect') { const r = R.recipeOf(s0.records.station[p.pos.join(',')].recipeId); for (const [k, n] of Object.entries(r.in)) add(soll, k, -n); for (const [k, n] of Object.entries(r.out)) add(soll, k, n); }
      if (kind === 'food.eat') add(soll, p.itemId, -1);
      if (kind === 'order.place') { add(soll, p.itemId, p.count); add(soll, 'coins', -p.count * I.itemDef(p.itemId).buy); }
      if (kind === 'pet.collect') { const q = s0.records.pet[id].gift; add(soll, q.itemId, q.count); }
      if (kind === 'pet.adopt') add(soll, F.GLIMMER_FRUIT, -1);
    }
    const rest = diff(Object.fromEntries(Object.entries(soll).filter(([, n]) => n)), ist);
    if (Object.keys(rest).length) melde(kind + (res === 'ok' ? '' : ' abgelehnt'), rest, { p, blockVor });
    vor = nach;
  }
}
const okArten = new Set(Object.keys(zaehler).filter((k) => k.endsWith(' ok')).map((k) => k.slice(0, -3)));
console.log(`${LAEUFE} Läufe zu ${SCHRITTE} Schritten. Angenommen:`, Object.fromEntries([...okArten].map((k) => [k, zaehler[k + ' ok']])));
console.log(verstoesse.size ? 'Verstöße:' : 'Keine Verstöße gegen die Erhaltung.');
for (const [k, v] of verstoesse) console.log(` ${v.n}× ${k}\n    ${v.beispiel.slice(0, 600)}`);
