// Alle zwölf Nebengeschichten, Folgejahr-Kapitel und Feste nach dem Finale in Node.
import { partie, P, C, V, CAT, FERTIG } from './basis.mjs';
const T = C.tickAt;
const alt = { story: { finale: { step: 'frei', done: ['abspann'] } } };
const g = partie({ records: { ...FERTIG }, items: { 'block.ore_glimmer': 4, 'item.cloth': 4, 'block.plank': 20 } }); const [a, b] = g.ids;
g.until('folgejahr', 'jahr');
console.log('Nach dem Finale:', g.view(a).chapterId + '/' + g.view(a).id);
const by = (id) => V.villageSideStory(g.st(), id);
const near = (id, both = true) => { g.tick(T(3, 13)); const p = g.village().personAt(id, g.st().clock.tick); const c = p.pos.map(Math.floor); g.stand({ [a]: [c[0], c[1], c[2] + 1], [b]: both ? [c[0] + 1, c[1], c[2] + 1] : [c[0] + 40, c[1] + 20, c[2] + 40] }); };
let n = 0;
for (const p of P.PEOPLE) {
  near(p.id); const v0 = by(p.id);
  const zu = g.act(a, 'village.side', { personId: p.id, stepId: P.sideStoryOf(p.id).steps[0].id });
  g.open((s) => { (s.records.villageReputation ??= {})[p.id] = { value: v0.requiredReputation }; });
  const log = [`gesperrt bei Ruf ${v0.requiredReputation - 1 < 0 ? 0 : '<' + v0.requiredReputation}: ${zu}`];
  for (let v; (v = by(p.id)).stage === 'active';) {
    const { id, kind, request } = v.step; const go = (who) => g.act(who, 'village.side', { personId: p.id, stepId: id });
    if (kind === 'bring') { g.open((s) => { for (const x of g.ids) delete s.records.inventory[x].items[request.itemId]; }); const leer = go(a);
      let geteilt = '–'; if (request.count > 1) { g.give(a, request.itemId, request.count - 1); g.give(b, request.itemId, 1); geteilt = go(a); g.give(a, request.itemId, 1); } else g.give(a, request.itemId, 1);
      log.push(`${id} (bring ${request.count} ${request.itemId}): leer ${leer}, auf beide verteilt ${geteilt}, dann ${go(a)}`);
    } else if (kind === 'together') { near(p.id, false); const allein = go(a); near(p.id); log.push(`${id} (gemeinsam): allein ${allein}, zu zweit ${go(a)}`); }
    else log.push(`${id} (Gespräch): ${go(n % 2 ? a : b)}`);
  }
  n++; console.log(`${p.name} · ${P.sideStoryOf(p.id).title}\n   ${log.join('\n   ')}\n   Ende: ${by(p.id).stage}, Belohnung ${JSON.stringify(g.st().records.sideStory[p.id].reward)} · Kapitel ${g.view(a)?.id ?? 'keins'} · „Reden“ sagt danach: ${(g.act(a, 'village.talk', { personId: p.id }), g.st().records.villageTalk[a].text.slice(0, 70))}`);
}
console.log('\nFeste');
for (const [i, s] of ['Frühling', 'Sommer', 'Herbst', 'Winter'].entries()) {
  const day = P.FESTIVALS[i].dayOfSeason + i * 14; const m = g.village().marketAt();
  for (const [h, w] of [[10, '10 Uhr'], [12, '12 Uhr'], [12, 'noch einmal'], [17, '17 Uhr']]) { g.tick(T(day, h)); g.stand({ [a]: m, [b]: [m[0] + 1, m[1], m[2]] }); console.log(`  ${s}, Tag ${day}, ${w}: ${g.act(a, 'village.festival', {})}`); }
}
console.log('folgejahr.done', JSON.stringify(g.st().records.story.folgejahr));
