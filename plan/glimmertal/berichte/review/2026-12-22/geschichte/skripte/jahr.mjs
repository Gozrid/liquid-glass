// Ein Jahr Dorf: beide reden täglich mit jeder Person, erfüllen den Auftrag an Tag 8, sonst nichts. Welche Sätze kommen wie oft?
import { partie, P, C, V, CAT } from './basis.mjs';
const g = partie(); const [a, b] = g.ids; const T = C.tickAt;
const said = {}, opened = {};
for (let day = 1; day <= 56; day++) {
  g.tick(T(day, 13));
  if (day === 8) for (const p of P.PEOPLE) g.open((s) => { s.records.villageQuest = { ...(s.records.villageQuest ?? {}), [p.id]: { stage: 'completed', day } }; const r = (s.records.villageReputation ??= {}); r[p.id] = { value: (r[p.id]?.value ?? 0) + 4 }; });
  for (const person of g.village().peopleAt(g.st().clock.tick)) {
    const c = person.pos.map(Math.floor);
    g.stand({ [a]: [c[0], c[1], c[2] + 1], [b]: [c[0] + 1, c[1], c[2] + 1] });
    const before = V.villageConversation(g.st(), person.id, a).text;
    const r = g.act(a, 'village.talk', { personId: person.id });
    if (r !== 'ok') { console.log('Tag', day, person.id, r); continue; }
    const t = g.st().records.villageTalk[a].text;
    ((said[person.id] ??= new Map())).set(t, (said[person.id].get(t) ?? 0) + 1);
    ((opened[person.id] ??= new Set())).add(before);
  }
}
for (const p of P.PEOPLE) {
  const m = said[p.id]; console.log(`${p.name}: ${[...m.values()].reduce((x, y) => x + y, 0)} Gespräche, ${m.size} verschiedene Antworten auf „Reden“`);
  for (const [t, n] of [...m].sort((x, y) => y[1] - x[1])) console.log(`   ${String(n).padStart(2)} × ${t.slice(0, 95)}`);
}
const rep = g.st().records.villageReputation; console.log('Ruf nach einem Jahr:', Object.entries(rep).map(([k, v]) => k + ' ' + v.value).join(', '));
console.log('„familiar“ kam auf „Reden“ je vor:', P.PEOPLE.filter((p) => said[p.id].has(p.familiar)).map((p) => p.id).join(', ') || 'bei niemandem');
