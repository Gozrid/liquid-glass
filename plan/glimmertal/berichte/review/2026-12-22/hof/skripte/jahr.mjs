// Ein Hofjahr zu zweit über die echten Regeln (ohne Wege: Reichweite groß). Drei Spielweisen, je Tag Handgriffe, Kraft und Kasse.
import { start, F, R, I, C } from './welt.mjs';
const S = ['spring', 'summer', 'autumn', 'winter'], buy = (id) => I.itemDef(id).buy, sell = (id) => I.itemDef(id)?.sell ?? 0;
const seed = (n) => 'item.seed.' + n, crop = (n) => 'item.crop.' + n;
const WEISEN = {
  'gemütlich (30 Beete, roh verkaufen, Kanne)': { beete: 30, saat: { spring: ['carrot', 'potato', 'lettuce'], summer: ['corn', 'wheat', 'sunflower'], autumn: ['beet', 'leek', 'cabbage'], winter: ['lambs_lettuce', 'kale'] }, tiere: [], kochen: [] },
  'wie ein Hofspiel (45 Beete, 2 Hühner, Ziege, Kuh, Kochen)': { beete: 45, saat: { spring: ['carrot', 'potato', 'strawberry'], summer: ['corn', 'wheat', 'tomato'], autumn: ['pumpkin', 'leek', 'beet'], winter: ['kale', 'lambs_lettuce'] },
    tiere: ['chicken', 'chicken', 'goat', 'cow'], kochen: ['potato_pancake', 'carrot_soup', 'bread', 'beet_stew', 'leek_soup', 'tomato_soup', 'kale_potatoes'] },
  'fleißig (90 Beete, Weizen zu Brot, Tiere bis 12)': { beete: 90, saat: { spring: ['strawberry', 'potato'], summer: ['wheat'], autumn: ['pumpkin'], winter: ['kale', 'lambs_lettuce'] },
    tiere: Array(12).fill('cow'), kochen: ['bread', 'potato_pancake', 'mountain_cheese'] },
};
const MISCH = (rez) => R.recipeOf('recipe.food.' + rez);
for (const [name, w] of Object.entries(WEISEN)) {
  const felder = []; for (let i = 0; i < w.beete; i++) felder.push([2 + (i % 15), 2, 2 + Math.floor(i / 15)]);
  const st = { bank: [4, 3, 14], ofen: [5, 3, 14], herd: [6, 3, 14], kiste: [7, 3, 14] };
  const troege = [[2, 3, 18], [6, 3, 18], [10, 3, 18]]; const faesser = [[12, 3, 14], [13, 3, 14], [14, 3, 14]];
  const extra = [[...st.bank, 'block.workbench'], [...st.ofen, 'block.oven'], [...st.herd, 'block.stove'], [...st.kiste, 'block.crate'], [16, 2, 20, 'block.water'], [20, 3, 20, 'block.bed'], [20, 3, 21, 'block.bed'], ...troege.map((p) => [...p, 'block.trough']), ...faesser.map((p) => [...p, 'block.barrel'])];
  const kit = { 'item.tool.hoe.wood': 1, 'item.tool.can.wood': 1, 'item.seed.carrot': 6 };
  const g = start({ size: 24, extra, config: { reach: 60,  }, records: { villageReputation: { gerda: { value: 9 } }, inventory: { a: { items: kit }, b: { items: kit } } } });
  let taten = 0, tatenMax = 0, muede = 0, kraftMin = 100; const log = [], kasse = () => g.st().records.purse.main.coins;
  const ein = { Ernte: 0, Gericht: 0, Tier: 0 }; let ausTier = 0, ausSaat = 0;
  const tu = (id, k, p) => { const r = g.act(id, k, p); if (r === 'ok') taten++; else if (r === 'no_energy') muede++; return r; };
  const beide = (k, p, i) => { const [x, y] = i % 2 ? ['b', 'a'] : ['a', 'b']; const r = tu(x, k, p); return r === 'no_energy' ? tu(y, k, p) : r; };
  const giess = (p, i) => { for (const id of i % 2 ? ['b', 'a'] : ['a', 'b']) { let r = tu(id, 'farm.water', { pos: p }); if (r === 'no_water') { tu(id, 'can.fill', { pos: [16, 2, 20] }); r = tu(id, 'farm.water', { pos: p }); } if (r !== 'no_energy') return r; } return 'no_energy'; };
  for (let tag = 1; tag <= 56; tag++) {
    const { season, dayOfSeason: ds } = C.calendarOf(tag); taten = 0;
    if (g.st().records.delivery) tu('a', 'order.collect', { pos: st.kiste });
    // Tiere
    const r0 = g.st().records; let i = 0;
    for (const a of Object.values(r0.animal ?? {})) { const id = i++ % 2 ? 'b' : 'a'; if (a.ready) tu(id, 'animal.collect', { id: a.id }); if ((a.mood ?? 3) < 5) tu(id, 'animal.pet', { id: a.id }); }
    for (const tier of new Set(w.tiere)) while (g.inv('a')['item.animal.' + tier]) { const frei = troege.find((p) => Object.values(g.st().records.animal ?? {}).filter((a) => a.home.join() === p.join()).length < 4); if (!frei || tu('a', 'animal.place', { pos: frei, itemId: 'item.animal.' + tier }) !== 'ok') break; }
    for (const p of troege) if (g.inv('a')['item.feed']) tu('a', 'animal.feed', { pos: p });
    // Felder: ernten, hacken, säen, gießen. Saat nur, wenn sie noch reif wird.
    felder.forEach((p, n) => {
      const f = g.st().records.field?.[p.join(',')];
      if (f?.crop?.dead || f?.crop?.ripe) beide('farm.harvest', { pos: p }, n);
      let c = g.st().records.field?.[p.join(',')];
      const art = w.saat[season][n % w.saat[season].length]; const def = F.cropById('crop.' + art); const sorte = [def, F.cropById('crop.carrot')].find((d) => d.seasons.includes(season) && ds + d.days <= 14 && (g.inv('a')[d.seed] || g.inv('b')[d.seed]));
      if (!c?.crop && sorte) { if (!c && beide('farm.till', { pos: p }, n) !== 'ok') return; for (const id of ['a', 'b']) if (g.inv(id)[sorte.seed]) { tu(id, 'farm.sow', { pos: p, itemId: sorte.seed }); break; } }
      c = g.st().records.field?.[p.join(',')]; if (c?.crop && !c.crop.ripe && !c.crop.dead) giess(p, n);
    });
    // Küche: jede kocht aus ihrem Bestand
    for (const id of ['a', 'b']) {
      if (w.kochen.includes('bread')) { const n = Math.floor((g.inv(id)[crop('wheat')] ?? 0) / 2); for (let k = n; k > 0; k -= 20) tu(id, 'craft.make', { recipeId: 'recipe.flour', pos: st.bank, count: Math.min(20, k) }); }
      for (const z of w.kochen) { const r = MISCH(z); const n = Math.min(...Object.entries(r.in).map(([k, m]) => Math.floor((g.inv(id)[k] ?? 0) / m)));
        if (r.days) { for (const p of faesser) { tu(id, 'craft.collect', { pos: p }); if ((g.inv(id)['item.milk.cow'] ?? 0) >= 3) tu(id, 'craft.start', { pos: p, recipeId: r.id }); } continue; }
        for (let k = n; k > 0; k -= 20) tu(id, 'craft.make', { recipeId: r.id, pos: r.station === 'oven' ? st.ofen : st.herd, count: Math.min(20, k) }); }
      // Verkaufen: Gerichte immer (zwei zurück), Rohes, soweit es keine Zutat ist, Zutaten erst zum Ende der Jahreszeit
      const zutat = new Set(w.kochen.flatMap((z) => Object.keys(MISCH(z).in)));
      for (const [k, n] of Object.entries(g.inv(id))) if (sell(k) && !k.startsWith('item.tool')) { let m = n; if (k.startsWith('item.food')) m = Math.max(0, n - 2); else if (zutat.has(k) && ds < 14 && !(k.includes('milk') && n > 12)) m = 0; if (m > 0 && tu(id, 'ship.put', { pos: st.kiste, itemId: k, count: m }) === 'ok') ein[k.startsWith('item.food') ? 'Gericht' : k.startsWith('item.crop') ? 'Ernte' : 'Tier'] += m * sell(k); }
    }
    // Essen, wenn die Kraft knapp ist
    for (const id of ['a', 'b']) { const e = C.energyOf(g.st(), id).value; if (e < kraftMin) kraftMin = e; const essen = Object.keys(g.inv(id)).find((k) => k.startsWith('item.food')); if (e < 40 && essen) tu(id, 'food.eat', { itemId: essen }); }
    // Bestellen für morgen
    const morgen = C.calendarOf(tag + 1); const art = w.saat[morgen.season];
    const tiereDa = Object.values(g.st().records.animal ?? {}).length;
    const fress = Object.values(g.st().records.animal ?? {}).reduce((n, a) => n + F.animalById(a.kind).eats, 0); const futter = (g.inv('a')['item.feed'] ?? 0) + Object.values(g.st().records.trough ?? {}).reduce((n, t) => n + t.feed, 0);
    if (fress && futter < fress * 3) { const n = Math.min(fress * 4, Math.floor(kasse() / 5)); if (n && tu('a', 'order.place', { pos: st.kiste, itemId: F.FEED, count: n }) === 'ok') ausTier += n * 5; }
    const brauchtSaat = (p) => { const c = g.st().records.field?.[p.join(',')]?.crop; if (!c || c.dead) return true; const d = F.cropById(c.id);
      return !d.seasons.includes(morgen.season) || (!d.regrow && (c.ripe || (c.days ?? 0) + 1 >= d.days)); };
    art.forEach((n, j) => { const d = F.cropById('crop.' + n); if (morgen.dayOfSeason + d.days > 14) return;
      const frei = felder.filter((p, k) => k % art.length === j && brauchtSaat(p)).length, da = (g.inv('a')[d.seed] ?? 0) + (g.inv('b')[d.seed] ?? 0);
      const m = Math.min(frei - da, Math.floor(kasse() / buy(d.seed) / (art.length - j)));
      if (m > 0 && tu('a', 'order.place', { pos: st.kiste, itemId: d.seed, count: m }) === 'ok') ausSaat += m * buy(d.seed); });
    const nTier = tiereDa + Object.entries(g.st().records.order?.main?.items ?? {}).filter(([k]) => k.startsWith('item.animal')).reduce((n, [, m]) => n + m, 0);
    if (nTier < w.tiere.length && tag > 3) { const t = 'item.animal.' + w.tiere[nTier]; if (kasse() > buy(t) + 60 && tu('a', 'order.place', { pos: st.kiste, itemId: t, count: 1 }) === 'ok') ausTier += buy(t); }
    tatenMax = Math.max(tatenMax, taten);
    log.push({ Tag: tag, Zeit: season, Kasse: kasse(), Handgriffe: taten, 'Kraft a/b': ['a', 'b'].map((x) => C.energyOf(g.st(), x).value).join('/') });
    // Schlafen: beide früh
    const s = g.st(); g.sim.setClock(C.tickAt(tag, 18)); g.step(1); for (const [id, x] of [['a', 0], ['b', 1]]) g.act(id, 'rest.start', { pos: [20, 3, 20 + x] }); if (g.day() === tag) g.morgen(); else g.step(1);
  }
  console.log('\n## ' + name); console.table(log.filter((l) => [1, 3, 5, 7, 10, 14, 21, 28, 35, 42, 49, 56].includes(l.Tag)));
  console.log({ Kasse: kasse(), Einnahmen: ein, Saat: ausSaat, 'Tiere und Futter': ausTier, 'Handgriffe höchstens': tatenMax, 'ohne Kraft abgelehnt': muede, 'kleinste Kraft beim Abendessen': kraftMin, 'übrige Saat': Object.fromEntries(['a','b'].flatMap((x) => Object.entries(g.inv(x)).filter(([k]) => k.startsWith('item.seed')))) });
}
