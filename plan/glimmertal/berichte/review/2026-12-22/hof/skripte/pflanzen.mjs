// Ertrag je Beet und Jahreszeit: jede Pflanze ab dem ersten Tag, so oft nachgesät wie möglich, Wasser in der Nähe (wie täglich gegossen), über die echten Morgen.
import { start, F, I, C } from './welt.mjs';
const buy = (id) => I.itemDef(id).buy, sell = (id) => I.itemDef(id).sell;
const SE = ['spring', 'summer', 'autumn', 'winter'];
const rows = [];
for (const crop of F.CROPS.filter((c) => !c.tree)) for (const season of crop.seasons) {
  const r = laufNass(crop, season), d = laufNass(crop, season, { dung: true });
  rows.push({ Pflanze: crop.name, Zeit: season, Tage: crop.days, Ernten: r.ernte, Saaten: r.saat, Gewinn: r.gewinn, 'je Handgriff': +(r.gewinn / r.taten).toFixed(1), 'mit Dünger': d.gewinn });
}
function laufNass(crop, season, { dung = false } = {}) {
  const t0 = C.tickAt(SE.indexOf(season) * 14 + 1, 6);
  const g = start({ tick: t0, extra: [[11, 2, 13, 'block.water']], records: { inventory: { a: { items: { [crop.seed]: 50, 'item.fertilizer': 50 } } }, story: { finale: { done: ['abspann'] } } } });
  const p = [10, 2, 12]; let saat = 0, ernte = 0, duenger = 0, taten = 1;
  g.act('a', 'farm.till', { pos: p });
  for (let d = 0; d < 14; d++) {
    const c = () => g.st().records.field['10,2,12'].crop;
    if (c()?.ripe && g.act('a', 'farm.harvest', { pos: p }) === 'ok') { ernte++; taten++; }
    if (!c() && d + Math.ceil(crop.days / (dung ? 2 : 1)) <= 13 && g.act('a', 'farm.sow', { pos: p, itemId: crop.seed }) === 'ok') { saat++; taten++; }
    const rest = 13 - d;
    if (dung && c() && !c().fertilized && !c().ripe && rest > 0 && g.act('a', 'farm.fertilize', { pos: p }) === 'ok') { duenger++; taten++; }
    if (c() && !c().ripe) taten++;
    g.morgen();
  }
  return { saat, ernte, taten, gewinn: ernte * crop.yield * sell(crop.produce) - saat * buy(crop.seed) - duenger * 12 };
}
rows.sort((a, b) => a.Zeit.localeCompare(b.Zeit) || b.Gewinn - a.Gewinn);
console.table(rows);
