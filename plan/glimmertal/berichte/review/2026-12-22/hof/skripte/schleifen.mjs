// Geldschleifen: billigster Einkaufsweg je Ware (Läden, Kiste, freies Graben) gegen den besten Verkaufspreis.
import { R, I, F } from './welt.mjs';
const sell = (id) => I.itemDef(id)?.sell ?? 0;
function kosten({ gegraben = {}, ruf = 99, ernte = false } = {}) {
  const cost = new Map(Object.entries(gegraben)), via = new Map(Object.keys(gegraben).map((k) => [k, 'gegraben']));
  const set = (id, c, v) => { if (c < (cost.get(id) ?? Infinity) - 1e-9) { cost.set(id, c); via.set(id, v); return true; } return false; };
  for (const id of R.CATALOG) set(id, I.itemDef(id).buy, 'Kiste');
  for (const [p, s] of Object.entries(R.SHOPS)) for (const o of s.buy) if (o.requiredReputation <= ruf) set(o.itemId, o.price ?? I.itemDef(o.itemId)?.buy, `${p}${o.requiredReputation ? ' ab Ruf ' + o.requiredReputation : ''}`);
  if (ernte) for (const c of F.CROPS) set(c.produce, sell(c.produce), 'Ernte zum Verkaufswert');
  for (let go = true; go;) { go = false; for (const r of R.RECIPES) { const c = Object.entries(r.in).reduce((s, [id, n]) => s + n * (cost.get(id) ?? Infinity), 0); for (const [id, n] of Object.entries(r.out)) if (set(id, c / n, r.id)) go = true; } }
  return { cost, via };
}
const zeige = (titel, opt) => { const { cost, via } = kosten(opt); console.log('\n' + titel);
  const rows = [...cost].filter(([id, c]) => sell(id) > c + 1e-9).map(([id, c]) => ({ Ware: I.itemDef(id).name, Einkauf: +c.toFixed(2), Verkauf: sell(id), Gewinn: +(sell(id) - c).toFixed(2), 'Faktor': +(sell(id) / c).toFixed(2), Weg: via.get(id) })).sort((a, b) => b.Gewinn - a.Gewinn);
  rows.length ? console.table(rows) : console.log('keine'); };
zeige('Nur Einkauf, ohne Ruf', { ruf: 0 });
zeige('Einkauf mit Ruf', { ruf: 99 });
zeige('Einkauf ohne Ruf, Sand/Erde/Stein gegraben', { ruf: 0, gegraben: { 'block.sand': 0, 'block.dirt': 0, 'block.stone': 0 } });
// Kreise in den Rezepten, die Menge vermehren: Potenziale über log-Verhältnisse je Einzelzutat
const E = R.RECIPES.filter((r) => Object.keys(r.in).length === 1).map((r) => { const [a, n] = Object.entries(r.in)[0], [b, m] = Object.entries(r.out)[0]; return [a, b, m / n, r.id]; });
console.log('\nRezepte, deren Ergebnis wieder Zutat eines Vorläufers ist:');
const next = (id) => R.RECIPES.filter((r) => id in r.in).flatMap((r) => Object.keys(r.out));
for (const r of R.RECIPES) for (const o of Object.keys(r.out)) { const seen = new Set([o]), q = [o]; while (q.length) for (const n of next(q.pop())) if (!seen.has(n)) { seen.add(n); q.push(n); } if (Object.keys(r.in).some((i) => seen.has(i))) console.log(' Kreis über', r.id); }
// Aufwertung: Verkaufswert Ergebnis / Verkaufswert Zutaten
console.log('\nAufwertung (nur Rezepte mit verkäuflichem Ergebnis und Zutaten):');
console.table(R.RECIPES.map((r) => ({ r, i: Object.entries(r.in).reduce((s, [id, n]) => s + n * sell(id), 0), o: Object.entries(r.out).reduce((s, [id, n]) => s + n * sell(id), 0) })).filter((x) => x.o > 0)
  .map((x) => ({ Rezept: x.r.name, Zutatenwert: x.i, Ergebnis: x.o, Faktor: +(x.o / x.i).toFixed(2), Station: x.r.station ?? 'Hand' })).sort((a, b) => b.Faktor - a.Faktor));
