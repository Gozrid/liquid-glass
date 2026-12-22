// Ungewöhnliche Reihenfolgen und Grenzfälle, jeweils mit der Meldung, die play.js/hud.js daraus macht.
import { partie, FERTIG, HUD, CAT, blocks } from './basis.mjs';
const msg = (r, kind) => (r === 'ok' ? 'ok' : `${r} → „${HUD.reasonText?.(r, kind) ?? r}“`);
const base = (items = {}, more = {}) => partie({ records: { ...FERTIG, ...more }, items });
const log = (t, ...x) => console.log('\n# ' + t + '\n  ' + x.join('\n  '));
const friedlich = { storySettings: { main: { peaceful: true } } };
let g, a, b, m, v;

// 1 Rätsel: beide wählen gleich, aber falsch
g = base({}, friedlich); [a, b] = g.ids; g.until('altwald', 'waechter'); m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0], m[1], m[2] + 1] });
log('Rätsel, beide wählen „trennen“ (falsch)', g.vote(a, { choice: 'trennen' }), g.vote(b, { choice: 'trennen' }), 'Schritt danach: ' + g.view(a).id + ' · Wahlen ' + JSON.stringify(g.view(a).votes));
log('… danach korrigieren beide', g.vote(a, { choice: 'verbinden' }), g.vote(b, { choice: 'verbinden' }), g.view(a).id);

// 2 Korb: eine benutzt „Aufsteigen“, die andere steht noch daneben / weit weg
g = base({ 'item.cloth': 2, 'block.ore_glimmer': 1 }); [a, b] = g.ids; g.until('finale', 'aufstieg'); m = g.view(a).mark;
g.stand({ [a]: m, [b]: [m[0] + 5, m[1], m[2] + 4] });
log('Aufsteigen, Partnerin nicht im Korb (Meldung ohne offenes Tagebuch)', msg(g.vote(a), 'story.agree'));

// 3 Stoff verteilt: jede hat einen
g = base({ 'block.ore_glimmer': 1 }); [a, b] = g.ids; g.until('finale', 'ballon'); g.give(a, 'item.cloth', 1); g.give(b, 'item.cloth', 1);
m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0], m[1], m[2] + 1] });
log('Ballon: je ein Stoff bei beiden', msg(g.vote(a), 'story.agree'), 'im Tagebuch steht dann: ' + g.view(a).text);

// 4 Partnerin fehlt: erste stimmt zu und geht, zweite steht am Ziel
g = base(); [a, b] = g.ids; m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0] + 1, m[1], m[2]] }); g.vote(a); g.stand({ [a]: [m[0] + 12, m[1] + 3, m[2]] });
log('Erste hat zugestimmt und ist weg, zweite steht am Ziel', msg(g.vote(b), 'story.agree'), 'gespeicherte Stimmen: ' + JSON.stringify(g.view(a).votes));
g.stand({ [a]: m }); log('… erste kommt zurück, zweite drückt noch einmal', g.vote(b), g.view(a).id);

// 5 Stein rufen: Ziel in der Luft
g = base(); [a, b] = g.ids; g.until('altwald', 'start'); m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0] + 1, m[1], m[2]] });
g.vote(a, { purpose: 'relocate', target: [m[0], m[1] + 2, m[2] - 2] });
log('Story-Stein in die Luft rufen, zweite übernimmt den Platz', g.vote(b, { purpose: 'relocate', target: [m[0], m[1] + 2, m[2] - 2] }) + ' → Tagebuch zeigt für not_ready immer „Die andere Figur ist am Zug.“ (play.js:673)');

// 6 Wechsel friedlich/kämpfen mitten im Wächter
g = base(); [a, b] = g.ids; g.until('altwald', 'waechter'); m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0], m[1], m[2] + 1] });
const s = { chapterId: 'altwald', stepId: 'waechter' };
log('Kampf → friedlich → Kampf', g.act(a, 'story.strike', s), g.act(b, 'story.peaceful', { enabled: true }), 'Schlag friedlich: ' + g.act(b, 'story.strike', s), g.vote(b, { choice: 'verbinden' }),
  g.act(a, 'story.peaceful', { enabled: false }), g.act(b, 'story.strike', s), 'Schritt: ' + g.view(a).id);

// 7 Schlüsselblöcke: Erz verkauft/verbaut, alle drei Adern leer
g = base(); [a, b] = g.ids; g.until('kammgebirge', 'erzader'); m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0], m[1], m[2] + 1] });
log('Erzader ohne Erz', msg(g.vote(a), 'story.agree'));
let ore = 0; const { min, max } = CAT.WORLD.bounds; const w = g.world();
for (let x = min[0]; x < max[0]; x++) for (let z = min[2]; z < max[2]; z++) for (let y = 1; y < 50; y++) if (w.getBlock(x, y, z) === 'block.ore_glimmer') ore++;
log('Glimmererz in dieser Welt (Generator 2) insgesamt', ore);

// 8 Marke zugebaut und mit nicht abbaubarem Block belegt
g = base({ 'block.lantern': 5 }); [a, b] = g.ids; g.until('altwald', 'bruecke'); m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0] + 1, m[1], m[2]] });
const luecke = [m[0] - 3, m[1] - 1, m[2]];
log('Laterne in die Brückenlücke gesetzt', g.act(a, 'block.set', { pos: luecke, blockId: 'block.lantern' }), msg(g.vote(a), 'story.agree'), msg(g.vote(b), 'story.agree'), 'Schritt ' + g.view(a).id + ', Block dort ' + g.world().getBlock(...luecke));

// 9 Eine stürzt von den Inseln: Rückfahrt?
g = base({ 'item.cloth': 2, 'block.ore_glimmer': 1 }); [a, b] = g.ids; g.until('finale', 'inseln'); const top = g.anchor('himmelsinseln', 'korb-inseln'), tal = g.anchor('himmelsinseln', 'korb-tal');
g.stand({ [a]: top, [b]: tal });
log('Eine oben im Korb, eine unten im Korb', 'oben: ' + msg(g.act(a, 'story.travel', { chapterId: 'finale', to: 'tal' }), 'story.travel'), 'unten: ' + msg(g.act(b, 'story.travel', { chapterId: 'finale', to: 'himmelsinseln' }), 'story.travel'));

// 10 Finale vereint ohne Faden
g = base({ 'item.cloth': 2, 'block.ore_glimmer': 1 }); [a, b] = g.ids; g.until('finale', 'vereint'); m = g.view(a).mark; g.stand({ [a]: [m[0] - 1, m[1] - 1, m[2]], [b]: [m[0] + 1, m[1] - 1, m[2]] });
log('Krone, zustimmen ohne Faden', g.vote(a) + ' → Tagebuch: „Eine Figur muss den Glimmerfaden am Tor halten, bis beide zugestimmt haben.“ (play.js:670, gilt auch hier)');

// 11 Altes: Schritt 2 im Prolog bei Tag
g = base(); v = g.st(); log('Uhr beim Prolog, Schritt „In der ersten Nacht …“', 'Spielbeginn tick ' + v.clock.tick + ' = 6:00 Uhr am ersten Tag, Schritt sofort lösbar: ' + g.solve() + ' / ' + g.solve());
// 12 Zustimmung bleibt für Tage liegen
g = base(); [a, b] = g.ids; m = g.view(a).mark; g.stand({ [a]: m, [b]: [m[0] + 1, m[1], m[2]] }); g.vote(a); g.tick(20 * 60 * 14 * 5); log('Zustimmung fünf Tage alt', JSON.stringify(g.view(b).votes), g.vote(b), g.view(a).id);
