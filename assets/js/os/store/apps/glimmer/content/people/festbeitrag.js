// festbeitrag.js — Glimmertal: Was jede zu einem Fest beiträgt und was ihr zusammen erlebt (Korrektur G21). Rein, in Node ladbar.
// Regeln: sim/village.js (village.festival, festSystem). Vertrag: technik.md 12.
//
// FEST_SHARE[jahreszeit] = { act, need, own, count, fits(itemId), lend: { personId, itemId, act, text }, keepsake: { itemId, count }, wait? }
//   act       Knopf am Fadenkreuz und in der Tafel · need, own   „eine Blume“, „deine Blume“ für den Satz, was noch fehlt
//   count     so viele Stück gehören zum Beitrag · fits   passt dieser Gegenstand?
//   lend      wer nichts dabeihat, bekommt es geschenkt: nur für den Beitrag, nie ins Inventar
//   keepsake  Andenken für jede aus dem gemeinsamen Moment vor dem Finale. Danach gilt die Gabe aus FESTIVALS_AFTER
//   wait      Satz, solange nach beiden Beiträgen noch etwas zu tun ist (Lichterabend: der Faden)
// momentText(jahreszeit, { sorts, dish, other }) → Satz zum gemeinsamen Moment
// sortsOf(saved) → Zahl der Sorten in beiden Körben
// festLight({ market, well }) → [x, y, z] Mitte der großen Laterne: über dem Brunnen, ohne Brunnen auf der Platzmitte
// withoutWell(satz) → derselbe Satz für einen Marktplatz ohne Brunnen (ältere Welten, in denen dort schon etwas stand)
// litByThread(target, light) → boolean     liegt der Zielpunkt eines Fadens an der großen Laterne?
// festGifts({ season, saved, order, market, well, age }) → { props, lights }   Beiträge am Brunnen und der Moment, nur im Bild
//   order = Figuren nach Platz · well: Es gibt einen Brunnen · age  Sekunden seit dem Moment oder null
// festShow({ festive, cheerful, event, saved, day, age }) → { props, lights }   Festschmuck und Schmuck nach dem Abspann (G9), wie sie gerade leuchten:
//   Am Lichterabend glimmt alles nur, bis die große Laterne brennt, dann geht es nacheinander an. festive, cheerful aus festDecor oder null,
//   event = Fest des Tages oder null, saved sein Vermerk, age wie oben. Ein Vermerk von heute ohne by (alte Welt) gilt als gefeiert

import { itemDef } from '../items.js';

const FLOWERS = new Set(['block.wild_poppy', 'block.wild_bluebell', 'block.wild_daisy', 'block.wild_thyme',
  ...['marigold', 'sunflower', 'tulip', 'chamomile', 'lavender', 'aster', 'snowdrop', 'starlily'].map((id) => `item.crop.${id}`)]);
const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

export const FEST_SHARE = freeze({
  spring: { act: 'Blume an den Brunnen stecken', need: 'eine Blume', own: 'deine Blume am Brunnen', count: 1, fits: (id) => FLOWERS.has(id),
    lend: { personId: 'rosweth', itemId: 'block.wild_daisy', act: 'Rosweths Blume an den Brunnen stecken', text: 'Nimm eine von meinen. Sie wollte sowieso hierher.' }, keepsake: { itemId: 'block.painting', count: 1 } },
  summer: { act: 'Gericht auftischen', need: 'ein Gericht', own: 'dein Gericht auf dem Tisch', count: 1, fits: (id) => itemDef(id)?.kind === 'food',
    lend: { personId: 'gerda', itemId: 'item.food.carrot_soup', act: 'Gerdas Suppe auftischen', text: 'Hier, eine Schale Suppe. Sag ruhig, sie ist von dir.' }, keepsake: { itemId: 'block.hay', count: 2 } },
  autumn: { act: 'Ernte in den Korb legen', need: 'drei Ernten', own: 'deine drei Ernten im Korb', count: 3, fits: (id) => itemDef(id)?.kind === 'crop',
    lend: { personId: 'jorin', itemId: 'item.crop.apple', act: 'Jorins Äpfel in den Korb legen', text: 'Drei Äpfel. Der Baum hat mehr, als er halten kann.' }, keepsake: { itemId: 'item.crop.pumpkin', count: 2 } },
  winter: { act: 'Laterne aufhängen', need: 'eine Laterne', own: 'deine Laterne am Brunnen', count: 1, fits: (id) => id === 'block.lantern',
    lend: { personId: 'brannik', itemId: 'block.lantern', act: 'Branniks Laterne aufhängen', text: 'Nimm die. Hält.' }, keepsake: { itemId: 'block.lantern', count: 2 },
    wait: 'Beide Laternen hängen. Jetzt hält eine von euch den Faden auf die große Laterne am Brunnen.' },
});

const NUMBER = ['', 'Eine Sorte', 'Zwei Sorten', 'Drei Sorten', 'Vier Sorten', 'Fünf Sorten', 'Sechs Sorten'];
export const sortsOf = (saved) => new Set(Object.values(saved?.sorts ?? {}).flat()).size;

export function momentText(season, { sorts = 1, dish = '', other = '' } = {}) {
  if (season === 'spring') return 'Eure Blüten leuchten auf, beide zugleich.';
  if (season === 'summer') return dish ? `Ihr tauscht die Teller. Für dich gibt es ${dish} von ${other || 'der anderen'}.` : 'Ihr tauscht die Teller.';
  if (season === 'autumn') return `Hedda: „${NUMBER[Math.max(1, Math.min(6, sorts))]} in zwei Körben! Das schreibe ich auf.“`;
  return 'Die große Laterne brennt, und alle anderen gehen mit ihr an.';
}

const WELL = 3;
export const festLight = ({ market, well }) => (well ? [market[0] + WELL + 0.5, market[1] + 4.4, market[2] + 0.5] : [market[0] + 0.5, market[1] + 0.6, market[2] + 0.5]);
export const withoutWell = (text) => text.replace('an den Brunnen stecken', 'auf den Marktplatz legen').replace('zum Brunnen auf dem Marktplatz', 'auf den Marktplatz')
  .replace(/am Brunnen\b/, 'auf dem Marktplatz').replace('Brunnenrand', 'Rand des Marktplatzes').replace(/den Brunnen\b/, 'den Marktplatz');
/** Der Brunnen selbst zählt mit: Wer auf sein Dach oder seinen Rand zielt, meint die Laterne darüber. */
export const litByThread = (target, light) => Array.isArray(target) && Math.hypot(target[0] - light[0], target[2] - light[2]) <= 2.2 && Math.abs(target[1] - light[1]) <= 5;

const BASKET = { pumpkin: 'kuerbis', wheat: 'korn', corn: 'korn', cabbage: 'kohl', kale: 'kohl', lettuce: 'kohl', sunflower: 'blumen', tulip: 'blumen', marigold: 'blumen', aster: 'blumen', lavender: 'blumen' };
const COLOR = { 'block.wild_poppy': [222, 60, 48], 'block.wild_bluebell': [112, 118, 226], 'block.wild_daisy': [246, 236, 200], 'block.wild_thyme': [176, 118, 196] };
/** Freie Plätze am Rand des Brunnens, von der Mitte des Marktplatzes aus. Ohne Brunnen neben der Platzmitte. */
const SPOTS = { well: [[WELL - 0.85, 1, -0.32], [WELL - 0.85, 1, 0.32]], ground: [[1.2, 0, -0.5], [1.2, 0, 0.5]] };
export const MOMENT_TIME = 10;                                              // Sekunden

export function festShow({ festive = null, cheerful = null, event = null, saved = null, day, age = null }) {
  const dark = event?.season === 'winter' && !(saved?.day === day && !saved.by);
  const lit = (i) => (!dark ? 1 : age === null ? 0.2 : Math.max(0.2, Math.min(1, (age - 0.8 - i * 0.35) / 0.5)));
  const both = [festive, cheerful].filter(Boolean);
  return {
    props: both.flatMap((x) => x.props.map((p, i) => (p.glow && dark ? { ...p, glow: p.glow * lit(i) } : p))),
    lights: both.flatMap((x) => x.lights.map(({ of = 0, ...l }) => (dark ? { ...l, strength: l.strength * lit(of) } : l))),
  };
}

export function festGifts({ season, saved, order = [], market, well, age = null }) {
  const props = [], lights = [], by = saved?.by ?? {}, [mx, my, mz] = market, lit = age !== null;
  const put = (kind, [x, y, z], more) => props.push({ id: `fest.gabe.${props.length}`, kind, pos: [mx + 0.5 + x, my + y, mz + 0.5 + z], yaw: 0, age: 60, ...more });
  const who = [...order.filter((id) => by[id]), ...Object.keys(by).filter((id) => !order.includes(id)).sort()].slice(0, 2);
  for (const id of who) {
    const spot = SPOTS[well ? 'well' : 'ground'][Math.max(0, order.indexOf(id)) % 2], itemId = by[id];
    if (season === 'spring') put('blume', spot, { count: 1, size: 1.25, glow: lit ? 1.6 : 0, color: COLOR[itemId] ?? itemDef(itemId)?.color ?? [255, 158, 40] });
    if (season === 'summer') put('schale', spot, lit ? { mode: 'leer' } : {});
    if (season === 'autumn') put('korb', spot, { size: 0.72, mode: BASKET[itemId.replace('item.crop.', '')] ?? 'aepfel' });
    if (season === 'winter') put('laterne', spot, { mode: 'stehend', glow: lit ? 1.2 : 0.15 });
  }
  if (season === 'winter') {
    const [x, y, z] = festLight({ market, well });
    props.push({ id: 'fest.licht', kind: 'laterne', mode: 'stehend', pos: [x, y - 0.4, z], yaw: 0, age: 60, size: 1.7, glow: lit ? 1.5 : 0.1 });
    if (lit) lights.push({ pos: [x, y, z], radius: 12, strength: Math.min(1, age / 1.5) });
  }
  if (lit && age < MOMENT_TIME) {
    const burst = (mode, radius, count, y = 0) => props.push({ id: `fest.moment.${mode}`, kind: 'teilchen', mode, pos: [mx + (season === 'autumn' ? 0.5 : 2), my + y, mz + 0.5], age, life: MOMENT_TIME, radius, count, yaw: 0 });
    if (season === 'spring') { burst('blueten', 6, 70); lights.push({ pos: [mx + 0.5 + WELL - 0.85, my + 1.6, mz + 0.5], radius: 7, strength: 0.8 }); }
    if (season === 'summer') burst('funken', 1.6, 16, 0.6);
    if (season === 'autumn') burst('blaetter', 6, 50);
    if (season === 'winter') burst('funken', 2.4, 40, 2);
  }
  return { props, lights };
}
