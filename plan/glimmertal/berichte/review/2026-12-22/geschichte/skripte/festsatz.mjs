import { partie, C, V } from './basis.mjs';
const g = partie(); const [a, b] = g.ids;
g.tick(C.tickAt(12, 13)); const c = g.village().personAt('lotte', g.st().clock.tick).pos.map(Math.floor);
g.stand({ [a]: [c[0], c[1], c[2] + 1], [b]: [c[0] + 1, c[1], c[2] + 1] });
console.log('Tag 12, 13 Uhr, Reden:', g.act(a, 'village.talk', { personId: 'lotte' }));
for (const d of [13, 20, 40]) { g.tick(C.tickAt(d, 9)); console.log(`Tag ${d}, 9 Uhr, Lotte ansprechen zeigt:`, V.villageConversation(g.st(), 'lotte', a).text); }
