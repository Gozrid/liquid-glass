// Ganze Geschichte in Node: je Schritt Zustimmungen/Treffer, dazu was das HUD danach zeigt (Abschlusstexte „frei“?).
import { partie, FERTIG, CAT } from './basis.mjs';
for (const peaceful of [false, true]) {
  const g = partie({ records: { ...FERTIG, storySettings: { main: { peaceful } } }, items: { 'item.cloth': 2, 'block.ore_glimmer': 1 } });
  const seen = new Set(); let n = 0;
  for (let i = 0; i < 60; i++) {
    const v = g.view(g.ids[0]); if (!v || v.chapterId === 'folgejahr') { if (v) seen.add(v.chapterId + '/' + v.id); break; }
    seen.add(v.chapterId + '/' + v.id);
    const r = g.solve(); n += r.length;
    console.log(`${peaceful ? 'friedlich' : 'kampf'} ${v.chapterId}/${v.id} [${v.agree}] → ${r.join(', ')}`);
    if (r.some((x) => x !== 'ok')) break;
  }
  const all = Object.values(CAT.STORY_CHAPTERS).flatMap((c) => c.steps.map((s) => c.id + '/' + s.id));
  console.log('Handlungen gesamt:', n, '· Schritte, die storyView (HUD) nie zeigte:', all.filter((x) => !seen.has(x) ).join(', '));
}
const texts = Object.values(CAT.STORY_CHAPTERS).flatMap((c) => c.steps.map((s) => s.text.both));
console.log('Schritttexte:', texts.length, 'Zeichen:', texts.join('').length, 'Wörter:', texts.join(' ').split(/\s+/).length);
