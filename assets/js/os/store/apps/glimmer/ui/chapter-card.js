// chapter-card.js — Glimmertal: was auf der Karte am Ende eines Kapitels steht (Korrekturen G7). Rein, zeichnet nichts. Eigentümer: Bedienung (U).
// Vertrag: technik.md 9.10. Die Karte zeichnet ui/hud.js (showChapter), play.js entscheidet, wann.
//
// chapterEnds(before, after, chapters) → [chapterId…]   Kapitel, die zwischen zwei Ständen von records.story ihren letzten Schritt erreichen.
//                                        Was before nicht kennt, zählt nicht.
// chapterCard(chapterId, { chapters, touch, anchor }) → { chapterId, title, text, gift: { id, text } | null, halves, pieces: [{ id, name }…], way }
//   title    „Das flüsternde Holz · geschafft“ · text der letzte Schritttext · halves der Satz zu den Steinhälften (nur Prolog), sonst ''
//   pieces   Andenken des Kapitels aus WARDROBE · way Wegweiser vom Hof zum Anfang des nächsten Kapitels, nach dem letzten ''

import { WARDROBE } from '../content/looks.js';
import { personDef } from '../content/people/index.js';
import { windOf } from './compass.js';
import { giftText } from './controls.js';

const lastOf = (chapter) => chapter.steps.at(-1);

export function chapterEnds(before, after, chapters) {
  return Object.values(chapters).filter((c) => before?.[c.id] && before[c.id].step !== lastOf(c).id && after?.[c.id]?.step === lastOf(c).id).map((c) => c.id);
}

/** Orte, an denen ein Kapitel beginnt, mit Artikel. */
const PLACES = { altwald: 'Der Altwald', spiegelsee: 'Der Spiegelsee', kammgebirge: 'Das Kammgebirge', daemmermoor: 'Das Dämmermoor', himmelsinseln: 'Die Ballonwiese', lindhain: 'Lindhain' };

/** Die Richtung wird gerechnet: In älteren Welten können Orte ausgewichen sein. */
function wayFrom(chapter, chapters, anchor) {
  const first = Object.values(chapters).find((c) => c.requires === chapter.id)?.steps[0];
  if (!first?.mark) return '';
  const wind = windOf(anchor('weidenhang', 'door'), anchor(first.mark.placeId, first.mark.anchorId));
  const where = `${PLACES[first.mark.placeId] ?? 'Das Ziel'} liegt ${wind ? `vom Hof aus im ${wind}` : 'gleich am Hof'}.`;
  if (first.when?.op === 'did' && first.when.personId) return `Weiter geht es bei ${personDef(first.when.personId).name} in Lindhain. ${where}`;
  return `Weiter geht es ${first.agree === 'start' ? 'am Story-Stein' : 'auf dem Marktplatz'}. ${where}`;
}

export function chapterCard(chapterId, { chapters, touch = false, anchor = () => null }) {
  const chapter = chapters[chapterId];
  const gift = chapter.steps.flatMap((s) => s.then ?? []).find((e) => e.op === 'grant')?.abilityId;
  return {
    chapterId,
    title: `${chapter.name} · geschafft`,
    text: lastOf(chapter).text.both,
    gift: gift ? { id: gift, text: giftText(gift, touch) } : null,
    halves: gift === 'thread' ? 'Kommt euch nahe, dann leuchten eure Hälften.' : '',
    pieces: WARDROBE.filter((p) => p.source.kind === 'chapter' && p.source.chapter === chapterId).map(({ id, name }) => ({ id, name })),
    way: wayFrom(chapter, chapters, anchor),
  };
}
