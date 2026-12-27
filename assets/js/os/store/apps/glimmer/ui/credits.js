// credits.js — Glimmertal: Abspann nach dem Finale. Eigentümer: Bedienung (U). Vertrag: technik.md 15.2 (Schritt abspann) und 15.5.
//
// Ein ruhiger Abspann im Pixelstil der Oberfläche: Titelbild, die Stationen der Reise (Kapitelnamen), beide Figuren, die zwölf
// Bewohner und der Dank. Jede Seite bleibt CREDITS_PACE ms stehen, die letzte wartet auf „Weiter ins Tal“. Nach dem ersten
// „Zurück“, „Weiter“ oder Pfeil und bei reduzierter Bewegung blättert er nicht mehr von selbst. Alle Bilder entstehen aus Code
// (Pixelraster, ui/pixels.js pixelPath).
//
// mountCredits(root, { onAct?, onOpen?, onClose?, covered?, pace? }) → { play(data), offer(view, actorId, makeData) → boolean, close(), isOpen(), focus(),
//                                                     page() → Seitenindex, dispose() }
//   play(data)      öffnet den Abspann. data aus creditsData(). Trägt data.agree Nutzdaten, sendet das Ende (letzte Seite
//                   „Weiter ins Tal“, „Überspringen“ oder Escape) genau einmal onAct('story.agree', data.agree). Ohne agree
//                   (Wiedersehen) sendet nichts.
//   offer(view, actorId, makeData)   je Bild rufbar: öffnet den Abspann höchstens einmal je Partie, sobald creditsDue(view, actorId)
//                   gilt, mit play(makeData()). → true, wenn er sich gerade geöffnet hat.
//   covered()       → true, solange eine Tafel alles verdeckt: Dann blättert er nicht von selbst.
//   onOpen()        läuft, bevor sich der Abspann öffnet und den Fokus nimmt.
//   focus()         holt den Fokus in den offenen Dialog. Von selbst nimmt er ihn nur, wenn Glimmertal vorn liegt (inFront).
//   close()         schließt ohne Zustimmung und ohne onClose. onClose() folgt nur auf ein Ende durch die Spielerin.
//   Kennung [data-glim-ui][data-view="credits"] mit data-open, data-page, data-key (Seite), data-agree ('true' wenn eine Zustimmung
//   aussteht). Bedienelemente data-act: prev · next · skip. Tasten: ← → blättern, Escape überspringt, Tab bleibt im Dialog.
//
// Rein:
//   CREDITS_PACE = 7000
//   creditsDue(view, actorId) → boolean               Schritt finale/abspann ist offen und die eigene Zustimmung fehlt
//   creditsAgree(view, actorId) → { chapterId, stepId, purpose } | null   Nutzdaten für story.agree, wenn creditsDue
//   creditsData({ view, chapters, records, actorId, actors?, names?, people? }) → { stations, figures, people, agree }
//     stations [{ id, name, place }]   Kapitel in Katalogfolge bis einschließlich finale, ohne folgejahr; mit records nur begonnene
//     figures  [{ id, name, look, self }]   eigene zuerst; Name aus names[id], sonst „Du“ / „Die andere“ (die Welt kennt keine Namen)
//     people   [{ id, name, role, look }]   Vorgabe PEOPLE aus content/people/index.js
//   creditsSlides(data) → [{ key, kind, … }]          Seitenfolge
//   figureArt(look) · stationArt(id) → { width, height, rows, palette }   artSvg(art, label) → SVG-Text

import { h, reducedMotion } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { inFront, panelKeys } from './hud.js';
import { pixelPath } from './pixels.js';
import { LOOKS } from '../content/looks.js';
import { PEOPLE } from '../content/people/index.js';

export const CREDITS_PACE = 7000;
const STEP = Object.freeze({ chapterId: 'finale', stepId: 'abspann' });
const STATION_PLACE = Object.freeze({ prolog: 'Hof Weidenhang', altwald: 'Altwald', spiegelsee: 'Spiegelsee', kammgebirge: 'Kammgebirge',
  daemmermoor: 'Dämmermoor', finale: 'Himmelsinseln' });

export function creditsDue(view, actorId) {
  return view?.chapterId === STEP.chapterId && view?.id === STEP.stepId && view?.votes?.[view.agree || 'step']?.[actorId] !== true;
}
export function creditsAgree(view, actorId) {
  return creditsDue(view, actorId) ? { chapterId: STEP.chapterId, stepId: STEP.stepId, purpose: view.agree || 'step' } : null;
}

export function creditsData({ view = null, chapters = {}, records = {}, actorId = null, actors = null, names = {}, people = PEOPLE } = {}) {
  const story = records?.story ?? null;
  const stations = [];
  for (const chapter of Object.values(chapters ?? {})) {
    if (!chapter?.id || chapter.id === 'folgejahr' || (story && !story[chapter.id])) continue;
    stations.push({ id: chapter.id, name: String(chapter.name ?? chapter.id), place: STATION_PLACE[chapter.id] ?? '' });
    if (chapter.id === STEP.chapterId) break;
  }
  const ids = [...new Set([...Object.keys(actors ?? {}), ...Object.keys(records?.look ?? {})])]
    .sort((a, b) => Number(b === actorId) - Number(a === actorId) || (a < b ? -1 : a > b ? 1 : 0)).slice(0, 2);
  const figures = ids.map((id, i) => ({ id, self: id === actorId,
    name: typeof names?.[id] === 'string' && names[id].trim() ? names[id].trim() : id === actorId ? 'Du' : 'Die andere',
    look: records?.look?.[id] ?? null, slot: i + 1 }));
  return { stations, figures, people: (people ?? []).map(({ id, name, role, look }) => ({ id, name, role, look })), agree: creditsAgree(view, actorId) };
}

export function creditsSlides(data = {}) {
  const stations = data.stations ?? [];
  return [
    { key: 'title', kind: 'art', art: 'title', title: 'Glimmertal', text: 'Eine Reise zu zweit. Das Tal leuchtet wieder.' },
    ...stations.map((s, i) => ({ key: `station-${s.id}`, kind: 'art', art: s.id, kicker: `Station ${i + 1} von ${stations.length}`,
      title: s.name, text: s.place })),
    { key: 'figures', kind: 'figures', title: 'Ihr beide', text: 'Zwei Hälften eines Steins, ein Faden dazwischen.', figures: data.figures ?? [] },
    { key: 'people', kind: 'people', title: 'Die Leute aus Lindhain', people: data.people ?? [] },
    { key: 'thanks', kind: 'art', art: 'tal', title: 'Danke', text: 'Danke, dass ihr das Tal zusammen gerettet habt. Der Ballon wartet, wann immer ihr wieder hinauf wollt.' },
  ];
}

// ---------- Pixelbilder ----------
function canvas(width, height) {
  const grid = Array.from({ length: height }, () => Array(width).fill('.'));
  const rect = (x, y, w, hh, c) => {
    for (let j = Math.max(0, y); j < Math.min(height, y + hh); j++) for (let i = Math.max(0, x); i < Math.min(width, x + w); i++) grid[j][i] = c;
  };
  return { rect, dot: (x, y, c) => rect(x, y, 1, 1, c), done: (palette) => ({ width, height, rows: grid.map((r) => r.join('')), palette }) };
}
const hex = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
const pick = (list, n, fallback = 0) => list[Number.isInteger(n) && n >= 0 && n < list.length ? n : fallback];
const darker = (rgb, f = 0.7) => rgb.map((v) => Math.round(v * f));

/** Figur oder Bewohner als 10 × 14 Pixel aus dem Aussehen (content/looks.js). */
export function figureArt(look = {}) {
  const c = canvas(10, 14);
  const body = { schmal: 6, mittel: 8, kraeftig: 10 }[look?.body] ?? 8;
  const x0 = (10 - body) / 2;
  const dress = look?.top === 'kleid';
  c.rect(3, 11, 1, 2, dress ? 's' : 'b'); c.rect(6, 11, 1, 2, dress ? 's' : 'b');
  c.rect(2, 13, 2, 1, 'k'); c.rect(6, 13, 2, 1, 'k');
  c.rect(3, 10, 4, 1, dress ? 't' : 'b');
  if (dress) c.rect(2, 10, 6, 1, 't');
  c.rect(x0 + 1, 6, body - 2, 1, 't');
  c.rect(x0, 7, body, 3, 't');
  c.dot(x0, 9, 's'); c.dot(x0 + body - 1, 9, 's');
  if (look?.top === 'latzhose') c.rect(4, 7, 2, 3, 'b');
  if (look?.top === 'jacke') c.rect(5, 7, 1, 3, 'j');
  c.rect(2, 2, 6, 3, 's'); c.rect(3, 5, 4, 1, 's');
  c.dot(3, 3, 'e'); c.dot(6, 3, 'e');
  const hair = look?.hair ?? 'kurz';
  const cap = () => { c.rect(2, 0, 6, 1, 'c'); c.rect(1, 1, 8, 1, 'c'); c.rect(1, 1, 3, 1, 'j'); };
  const short = () => { c.rect(3, 0, 4, 1, 'h'); c.rect(2, 1, 6, 1, 'h'); c.dot(2, 2, 'h'); c.dot(7, 2, 'h'); };
  if (hair === 'kappe') cap();
  else if (hair === 'locken') { c.rect(1, 1, 8, 1, 'h'); c.dot(2, 0, 'h'); c.dot(4, 0, 'h'); c.dot(6, 0, 'h'); c.rect(1, 2, 1, 2, 'h'); c.rect(8, 2, 1, 2, 'h'); }
  else if (hair !== 'glatze') {
    short();
    if (hair === 'bob' || hair === 'lang') { c.rect(1, 1, 1, hair === 'lang' ? 7 : 4, 'h'); c.rect(8, 1, 1, hair === 'lang' ? 7 : 4, 'h'); }
    if (hair === 'zopf') c.rect(8, 2, 1, 5, 'h');
    if (hair === 'dutt') { c.dot(3, 0, '.'); c.dot(6, 0, '.'); }
  }
  const top = pick(LOOKS.topColor, look?.topColor);
  return c.done({ h: hex(pick(LOOKS.hairColor, look?.hairColor)), s: hex(pick(LOOKS.skin, look?.skin)), e: hex(pick(LOOKS.eyes, look?.eyes)),
    t: hex(top), b: hex(pick(LOOKS.bottomColor, look?.bottomColor)), k: '#2a2420', c: hex(top), j: hex(darker(top)) });
}

const STATIONS = {
  title(c) {
    c.rect(0, 0, 16, 12, 'a'); c.rect(0, 10, 16, 2, 'g');
    c.rect(7, 6, 2, 4, 'k'); c.rect(5, 2, 6, 1, 't'); c.rect(4, 3, 8, 2, 't'); c.rect(5, 5, 6, 1, 't');
    c.rect(6, 3, 2, 1, 'u'); c.dot(9, 4, 'u'); c.dot(5, 1, 'u');
    for (const [x, y] of [[1, 1], [3, 4], [13, 1], [14, 5], [10, 0], [2, 8], [12, 8]]) c.dot(x, y, 's');
    return { a: '#141f33', g: '#23382b', k: '#6b4a2c', t: '#ffd76a', u: '#fff0b0', s: '#fff3c4' };
  },
  prolog(c) {
    c.rect(0, 0, 16, 5, 'a'); c.rect(0, 5, 16, 4, 'b'); c.rect(0, 9, 16, 3, 'g'); c.rect(0, 11, 16, 1, 'd');
    c.rect(2, 6, 6, 3, 'w'); c.rect(1, 5, 8, 1, 'r'); c.rect(2, 4, 6, 1, 'r'); c.rect(3, 3, 4, 1, 'r'); c.rect(3, 7, 2, 2, 'o'); c.dot(6, 7, 'y');
    for (const [x, y] of [[15, 0], [14, 1], [14, 2], [13, 3], [13, 4], [12, 5], [12, 6]]) c.dot(x, y, 't');
    c.rect(11, 8, 2, 1, 's'); c.dot(10, 8, 'y'); c.dot(13, 8, 'y'); c.rect(11, 7, 2, 1, 'y');
    for (const [x, y] of [[1, 1], [5, 0], [9, 2]]) c.dot(x, y, 's');
    return { a: '#2e4466', b: '#3b5a7f', g: '#5e9e4f', d: '#457a3c', w: '#d8b178', r: '#a5483a', o: '#5a3a22', s: '#ffe39a', y: '#fff6cf', t: '#f6c45a' };
  },
  altwald(c) {
    c.rect(0, 0, 16, 12, 'a'); c.rect(0, 6, 16, 4, 'b'); c.rect(0, 10, 16, 2, 'g');
    c.rect(4, 1, 8, 1, 'l'); c.rect(2, 2, 12, 3, 'l'); c.rect(3, 5, 10, 1, 'l'); c.rect(4, 2, 3, 1, 'm'); c.rect(9, 3, 3, 1, 'm');
    c.rect(7, 6, 2, 4, 'k'); c.dot(6, 9, 'k'); c.dot(9, 9, 'k');
    for (const [x, y] of [[1, 7], [13, 8], [11, 1], [3, 9], [14, 4]]) c.dot(x, y, 'y');
    return { a: '#1c3326', b: '#24412f', g: '#2f4a2a', k: '#5b3d24', l: '#3f7a3c', m: '#5c9a4c', y: '#ffe38a' };
  },
  spiegelsee(c) {
    c.rect(0, 0, 16, 7, 'a'); c.rect(0, 5, 5, 2, 'b'); c.rect(10, 4, 6, 3, 'b'); c.rect(0, 7, 16, 1, 'g'); c.rect(0, 8, 16, 4, 'w');
    c.rect(11, 1, 2, 2, 'm'); c.rect(11, 9, 2, 1, 'v'); c.rect(10, 10, 4, 1, 'v'); c.rect(2, 9, 3, 1, 'v'); c.rect(5, 11, 3, 1, 'v');
    return { a: '#2f4f74', b: '#41698f', g: '#4f7f49', w: '#2c5d8c', v: '#6f9cc6', m: '#f4f0d8' };
  },
  kammgebirge(c) {
    c.rect(0, 0, 16, 12, 'a');
    for (let y = 5; y < 12; y++) c.rect(3 - (y - 4), y, 2 * (y - 4), 1, 'd');
    for (let y = 2; y < 12; y++) c.rect(8 - (y - 1), y, 2 * (y - 1), 1, 'r');
    c.rect(7, 2, 2, 1, 's'); c.rect(6, 3, 4, 1, 's'); c.rect(7, 9, 2, 3, 'k'); c.dot(7, 10, 'c'); c.dot(8, 11, 'c');
    c.dot(2, 1, 's'); c.dot(13, 2, 's');
    return { a: '#3a4766', r: '#7d8590', d: '#596170', s: '#eef3f7', c: '#9fe6ff', k: '#1f2430' };
  },
  daemmermoor(c) {
    c.rect(0, 0, 16, 12, 'a'); c.rect(0, 9, 16, 3, 'w'); c.rect(2, 1, 2, 2, 'e');
    c.rect(0, 6, 7, 1, 'f'); c.rect(9, 7, 7, 1, 'f'); c.rect(3, 8, 9, 1, 'e');
    c.rect(2, 7, 1, 3, 'r'); c.rect(4, 8, 1, 2, 'r'); c.rect(12, 6, 1, 4, 'r'); c.rect(14, 8, 1, 2, 'r');
    c.dot(6, 3, 'y'); c.dot(10, 2, 'z'); c.dot(13, 4, 'y'); c.dot(8, 5, 'z');
    return { a: '#262b36', w: '#1d2a2c', f: '#5d6675', e: '#7b8494', r: '#4c5a3a', y: '#d8ff9a', z: '#9ff0e0' };
  },
  finale(c) {
    c.rect(0, 0, 16, 12, 'a'); c.rect(0, 9, 5, 2, 'c'); c.rect(1, 8, 3, 1, 'c'); c.rect(11, 10, 5, 2, 'c'); c.rect(12, 9, 3, 1, 'c'); c.rect(6, 11, 4, 1, 'c');
    c.rect(8, 6, 6, 1, 'i'); c.rect(9, 7, 4, 1, 'e'); c.rect(10, 8, 2, 1, 'e'); c.rect(9, 3, 4, 2, 't'); c.rect(10, 2, 2, 1, 't'); c.dot(11, 5, 'e');
    c.rect(2, 1, 4, 1, 'b'); c.rect(1, 2, 6, 2, 'b'); c.rect(2, 4, 4, 1, 'b'); c.rect(4, 1, 1, 4, 'y');
    c.dot(3, 5, 'l'); c.dot(4, 5, 'l'); c.rect(3, 6, 2, 1, 'k');
    return { a: '#7fb0e0', c: '#f4f8ff', i: '#6aa25a', e: '#7a5a3c', t: '#ffe27a', b: '#e0594a', y: '#f2c04e', k: '#8a5a2e', l: '#3d2a1a' };
  },
  tal(c) {
    c.rect(0, 0, 16, 4, 'a'); c.rect(0, 4, 16, 2, 'p'); c.rect(0, 6, 16, 1, 'o'); c.rect(7, 4, 2, 1, 'u'); c.rect(6, 5, 4, 2, 'u');
    c.rect(0, 7, 16, 5, 'h'); c.rect(10, 6, 6, 1, 'd'); c.rect(0, 9, 16, 3, 'g');
    c.rect(2, 8, 4, 2, 'w'); c.rect(1, 7, 6, 1, 'r'); c.rect(2, 6, 4, 1, 'r'); c.dot(3, 9, 'k');
    c.rect(12, 0, 2, 1, 'b'); c.rect(11, 1, 4, 2, 'b'); c.rect(12, 3, 2, 1, 'b'); c.rect(12, 1, 1, 2, 'y'); c.dot(12, 4, 'l'); c.dot(13, 4, 'l'); c.rect(12, 5, 2, 1, 'k');
    c.dot(1, 1, 'u'); c.dot(5, 2, 'u');
    return { a: '#86b3dd', p: '#e9b8a8', o: '#f4c28a', u: '#ffe08a', h: '#5e9e4f', d: '#4a8040', g: '#6aae58', w: '#d8b178', r: '#a5483a',
      b: '#e0594a', y: '#f2c04e', k: '#8a5a2e', l: '#3d2a1a' };
  },
};
/** Bild einer Station (Kapitelkennung), des Titels ('title') oder des Tals ('tal'); Unbekanntes zeigt den Leuchtbaum. */
export function stationArt(id) {
  const c = canvas(16, 12);
  const palette = (STATIONS[id] ?? STATIONS.title)(c);
  return c.done(palette);
}
export function artSvg(art, label = '') {
  const grid = art.rows.join(' ');
  const paths = Object.entries(art.palette).map(([ink, color]) => {
    const d = pixelPath(grid, ink);
    return d ? `<path fill="${color}" d="${d}"/>` : '';
  }).join('');
  const role = label ? `role="img" aria-label="${label.replace(/"/g, '&quot;')}"` : 'aria-hidden="true"';
  return `<svg viewBox="0 0 ${art.width} ${art.height}" shape-rendering="crispEdges" ${role}>${paths}</svg>`;
}

style('glimmer-credits', `
.glim-credits { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; padding: clamp(8px, 3%, 24px); box-sizing: border-box;
  container-type: size; pointer-events: auto; color: var(--cream, #fff3d8); background-color: #0c1420;
  background-image: radial-gradient(#fff3c4 1px, transparent 1.6px), radial-gradient(#cfe0ff 1px, transparent 1.6px);
  background-size: 47px 43px, 71px 59px; background-position: 7px 11px, 31px 23px; }
.glim-credits[hidden] { display: none; }
.glim-credits-box { display: flex; flex-direction: column; gap: 10px; width: min(620px, 100%); height: min(100%, 600px); min-height: 0; box-sizing: border-box;
  padding: clamp(10px, 2.5cqw, 18px); font: 500 14px/1.45 system-ui, sans-serif; }
.glim-credits-stage { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; display: grid; align-content: center; justify-items: center;
  gap: 8px; padding: 10px; text-align: center; }
.glim-credits-stage > * { margin: 0; }
.glim-credits-stage.is-fresh { animation: glim-credits-in .9s ease-out; }
@keyframes glim-credits-in { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .glim-credits-stage.is-fresh { animation: none; } }
.glim-credits-art { width: min(100%, 360px, 54cqh); aspect-ratio: 4 / 3; border: 3px solid #1e3125; box-shadow: inset 0 0 0 2px #76906f, 3px 4px #0b120ecc; }
.glim-credits-art svg { display: block; width: 100%; height: 100%; }
.glim-credits-kicker { font: 700 12px/1.2 ui-monospace, monospace; letter-spacing: .08em; color: #c6d9b4; text-transform: uppercase; }
.glim-credits h2 { font: bold clamp(22px, 4.6cqw, 30px)/1.15 Georgia, serif; color: #ffe3af; }
.glim-credits-text { max-width: 36em; color: #f3e7c9; }
.glim-credits-folk { list-style: none; padding: 0; display: grid; gap: 10px 8px; width: 100%;
  grid-template-columns: repeat(auto-fit, minmax(min(84px, 30%), 1fr)); }
.glim-credits-folk.is-pair { grid-template-columns: repeat(2, minmax(0, 150px)); justify-content: center; }
.glim-credits-folk li { display: grid; justify-items: center; align-content: start; gap: 2px; }
.glim-credits-folk svg { width: 40px; height: 56px; }
.glim-credits-folk.is-pair svg { width: 60px; height: 84px; }
.glim-credits-folk b { color: #ffe3af; overflow-wrap: anywhere; }
.glim-credits-folk small { font-size: 12px; line-height: 1.2; color: #e5d4b0; }
.glim-credits-dots { display: flex; justify-content: center; gap: 5px; flex-wrap: wrap; }
.glim-credits-dots i { width: 8px; height: 8px; background: #59684f; box-shadow: 0 0 0 1px #1a2620; }
.glim-credits-dots i[data-on="true"] { background: #ffda86; }
.glim-credits-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; }
.glim-credits-actions button { min-width: 44px; min-height: 44px; padding: 6px 14px; font: inherit; font-weight: 700; cursor: pointer; touch-action: manipulation; }
.glim-credits-actions button:disabled { opacity: .5; cursor: default; }
@container (max-height: 460px) {
  .glim-credits-box { gap: 6px; padding: 8px 12px; }
  .glim-credits-stage { gap: 4px; padding: 2px 4px; }
  .glim-credits h2 { font-size: 22px; }
  .glim-credits-folk { gap: 4px 6px; }
  .glim-credits-folk svg { width: 30px; height: 42px; }
  .glim-credits-folk.is-pair svg { width: 48px; height: 67px; }
  .glim-credits-folk li:not(:only-child) small { display: none; }
  .glim-credits-folk:not(.is-pair) small { display: none; }
}
`);

export function mountCredits(root, { onAct = () => {}, onOpen = () => {}, onClose = () => {}, covered = () => false, pace = CREDITS_PACE } = {}) {
  const stage = h('div.glim-credits-stage', { 'aria-live': 'polite' });
  const dots = h('div.glim-credits-dots', { 'aria-hidden': 'true' });
  const prev = h('button', { type: 'button', dataset: { act: 'prev' }, onclick: () => turn(index - 1) }, 'Zurück');
  const next = h('button.main', { type: 'button', dataset: { act: 'next' }, onclick: () => (index >= slides.length - 1 ? finish() : turn(index + 1)) }, 'Weiter');
  const skip = h('button', { type: 'button', dataset: { act: 'skip' }, onclick: () => finish() }, 'Überspringen');
  const box = h('div.glim-board.glim-credits-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Abspann' },
    stage, dots, h('div.glim-credits-actions', {}, prev, next, skip));
  const el = h('div.glim-credits', { hidden: true, dataset: { glimUi: '', view: 'credits', open: 'false', page: '', key: '', agree: 'false' } }, box);
  root.append(el);

  let slides = [];
  let index = 0;
  let agree = null;
  let sent = false;
  let timer = 0;
  let auto = false;                        // blättert von selbst, bis die Spielerin es selbst tut
  let release = null;
  let previousFocus = null;
  let offered = false;
  let gone = false;
  const isOpen = () => !el.hidden;

  const folk = (list, pair) => h(`ul.glim-credits-folk${pair ? '.is-pair' : ''}`, {}, list.map((p) => h('li', { dataset: { id: p.id } },
    h('span', { style: { display: 'contents' }, html: artSvg(figureArt(p.look ?? {})) }), h('b', p.name), p.role ? h('small', p.role) : null)));

  /** Fokus in den Dialog. Schreibt gerade jemand in einer anderen App, bleibt er dort. */
  const focus = () => { if (inFront(el)) next.focus({ preventScroll: true }); };

  function draw() {
    clearTimeout(timer);
    const s = slides[index];
    el.dataset.page = String(index);
    el.dataset.key = s.key;
    stage.classList.remove('is-fresh');
    void stage.offsetWidth;
    stage.classList.add('is-fresh');
    stage.replaceChildren(...[
      s.kind === 'art' ? h('div.glim-credits-art', { html: artSvg(stationArt(s.art), s.title) }) : null,
      s.kicker ? h('p.glim-credits-kicker', s.kicker) : null,
      h('h2', s.title),
      s.text ? h('p.glim-credits-text', s.text) : null,
      s.kind === 'figures' ? folk(s.figures, true) : s.kind === 'people' ? folk(s.people, false) : null].filter(Boolean));
    stage.scrollTop = 0;
    dots.replaceChildren(...slides.map((_, i) => h('i', { dataset: { on: String(i === index) } })));
    const last = index === slides.length - 1;
    prev.disabled = index === 0;
    next.textContent = last ? 'Weiter ins Tal' : 'Weiter';
    skip.hidden = last;
    const at = document.activeElement;
    if (!box.contains(at) || at.disabled || at.hidden) focus();
    if (!last && auto) timer = setTimeout(ahead, pace);
  }
  /** Von selbst weiter. Solange eine Tafel alles verdeckt (covered), bleibt die Seite stehen und bekommt danach ihre volle Zeit. */
  function ahead() {
    if (!covered()) { go(index + 1); return; }
    timer = setTimeout(function wait() { timer = covered() ? setTimeout(wait, 250) : setTimeout(ahead, pace); }, 250);
  }
  function go(i) {
    if (!isOpen()) return;
    index = Math.max(0, Math.min(slides.length - 1, i));
    draw();
  }
  /** Blättern durch die Spielerin: Ab jetzt bestimmt sie das Tempo. */
  function turn(i) { auto = false; go(i); }
  function hide() {
    clearTimeout(timer);
    el.hidden = true;
    el.dataset.open = 'false';
    release?.();
    release = null;
    // Unter der Blende einer Szene gehörte der Fokus ihr, sie ist jetzt verborgen: dann bekommt ihn die Spielfläche
    const back = previousFocus;
    previousFocus = null;
    if (!inFront(el)) return;
    for (const target of [back, root.querySelector('canvas')]) {
      if (!target || target === document.body) continue;
      target.focus({ preventScroll: true });
      if (document.activeElement === target) return;
    }
  }
  /** Ende durch die Spielerin: Zustimmung genau einmal, dann schließen. */
  function finish() {
    if (!isOpen()) return;
    const payload = agree && !sent ? agree : null;
    if (payload) sent = true;
    el.dataset.agree = 'false';
    hide();
    if (payload) onAct('story.agree', { ...payload });
    onClose();
  }
  function play(data = {}) {
    if (gone) return;
    slides = creditsSlides(data);
    agree = data.agree ? { ...data.agree } : null;
    sent = false;
    el.dataset.agree = String(Boolean(agree));
    index = 0;
    auto = pace > 0 && !reducedMotion.matches;
    if (!isOpen()) { onOpen(); previousFocus = document.activeElement; }
    el.hidden = false;
    el.dataset.open = 'true';
    release?.();
    release = panelKeys(el, (event) => {
      if (event.key === 'Escape') { finish(); return true; }
      if (event.key === 'ArrowRight') { if (index < slides.length - 1) turn(index + 1); return true; }
      if (event.key === 'ArrowLeft') { turn(index - 1); return true; }
      if (event.key !== 'Tab') return false;
      const focusable = [...box.querySelectorAll('button:not(:disabled):not([hidden])')];
      const current = document.activeElement;
      if (!box.contains(current) || (event.shiftKey ? current === focusable[0] : current === focusable.at(-1))) {
        (event.shiftKey ? focusable.at(-1) : focusable[0])?.focus();
        return true;
      }
      return false;
    });
    draw();
    focus();
  }
  return {
    play,
    offer(view, actorId, makeData) {
      if (gone || offered || isOpen() || !creditsDue(view, actorId)) return false;
      offered = true;
      play(typeof makeData === 'function' ? makeData() : makeData);
      return true;
    },
    close: () => { if (isOpen()) hide(); },
    isOpen,
    focus: () => { if (isOpen() && !box.contains(document.activeElement)) focus(); },
    page: () => index,
    dispose() { if (gone) return; if (isOpen()) hide(); gone = true; el.remove(); },
  };
}
