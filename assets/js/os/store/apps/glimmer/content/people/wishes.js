// wishes.js — Glimmertal: Wünsche am Rathaus und vier Vorhaben fürs Dorf (Korrektur G25). Rein, in Node ladbar. Regeln und System: sim/village.js.
// Vertrag: technik.md 12. Die Bauten der Vorhaben stehen in builds.js.
//
// WISHES = [Wish × 36]    drei je Person. Nur anhängen: id steht in Spielständen (villageWish.main.open)
//   Wish = { id: '<personId>.<1…>', personId, itemId, count, text }   text nennt Person und Menge
// wishReward(wish) → Münzen   das 1,25-Fache des Verkaufswerts, abgerundet, höchstens so viel, wie ein Laden für dieselbe Sache nimmt: Sonst
//                         kaufte man Stoff bei Fabius und verdiente daran. Holz hat keinen Verkaufswert, dort gilt der Ladenpreis
// wishCrops(wish) → [Pflanze…]   Ernten, die darin stecken, auch über Mehl und andere Zwischenstufen
// wishOpen(wish, day) → boolean  darf heute aushängen: Alles, was darin wächst, wird heute gesät noch in dieser Jahreszeit reif
// seedReputation(seed) → Ruf   so viel Ruf bei Rosweth verlangt diese Saat
// wishInSeason(wish, day) → boolean   alles darin wächst in der heutigen Jahreszeit
// WISH_QUESTS = 8 · WISH_LIMIT = 2    ab so vielen erledigten ersten Aufträgen · Wünsche zugleich (Heddas dritte Stufe: 3)
//
// WISH_THANKS = { [personId]: Dank, hall: Hedda }
//
// FUNDS = [Vorhaben × 4]  der Reihe nach. id ist zugleich die Kennung des Baus (when: { fund: id })
//   { id, name, price, wishes: insgesamt erfüllte Wünsche, text: Hedda vorher, ready: Hedda, sobald alles beisammen ist, note: Morgenkarte }

import { cropById, ripensFrom } from '../farm.js';
import { itemDef } from '../items.js';
import { RECIPES, SHOPS } from '../recipes.js';

const freeze = (v) => { if (v && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };
const C = (n) => `item.crop.${n}`, F = (n) => `item.food.${n}`;
const LOG = 'block.log', HONEY = 'item.honey', CLOTH = 'item.cloth', IRON = 'item.ingot.iron';

export const WISH_QUESTS = 8;
export const WISH_LIMIT = 2;

export const WISHES = freeze([
  ['hedda', [C('tulip'), 4, 'Hedda braucht 4 Tulpen für den Ratstisch. Dann reden alle gleich freundlicher.'],
    [LOG, 10, 'Hedda braucht 10 Stämme. Die Treppe im Rathaus knarzt lauter als die Glocke.'],
    [C('spinach'), 4, 'Hedda braucht 4 Spinat. Der Rat hat beschlossen, dass es heute Grünes gibt.']],
  ['brannik', [IRON, 2, 'Brannik braucht 2 Eisenbarren. Türangeln, zwölf Stück.'],
    [C('radish'), 5, 'Brannik braucht 5 Radieschen für die Esse. Zum Essen, nicht zum Schmieden.'],
    [F('goat_cheese'), 1, 'Brannik wünscht sich einen Ziegenkäse. Mehr sagt er nicht dazu.']],
  ['lotte', [HONEY, 2, 'Lotte braucht 2 Gläser Honig, und zwar bevor der Teig aufgeht.'],
    [C('blueberry'), 6, 'Lotte braucht 6 Heidelbeeren für das große Blech. Pim zählt nach.'],
    [C('pumpkin'), 2, 'Lotte braucht 2 Kürbisse. Einer wird Brot, einer bekommt ein Gesicht.']],
  ['ole', [F('omelette'), 2, 'Ole hätte gern 2 Omeletts fürs Boot. Eins für ihn, eins für die Geduld.'],
    [C('chamomile'), 5, 'Ole braucht 5 Kamillen. Die Fische waren zuletzt unruhig.'],
    [C('kale'), 3, 'Ole braucht 3 Grünkohl. Im Winter wärmt der länger als ein Mantel.']],
  ['mira', [CLOTH, 1, 'Mira braucht 1 Stoff. Ein Stein aus dem Archiv soll nicht mehr frieren.'],
    [C('snowdrop'), 4, 'Mira braucht 4 Schneeglöckchen zum Pressen, möglichst alle verschieden.'],
    [F('golden_tea'), 1, 'Mira wünscht sich einen Goldtee. Sie liest heute länger.']],
  ['pim', [C('carrot'), 4, 'Pim braucht 4 Möhren! Die Expedition dauert diesmal bis zum Abendessen.'],
    [F('melon_bowl'), 1, 'Pim wünscht sich eine Melonenschale. Die Kerne werden gezählt und dann verschossen!'],
    [LOG, 8, 'Pim braucht 8 Stämme für ein Floß! Oder eine Burg. Das entscheidet sich beim Bauen.']],
  ['rosweth', [C('sunflower'), 3, 'Rosweth braucht 3 Sonnenblumen. Die Meisen fragen schon danach.'],
    [C('aster'), 3, 'Rosweth braucht 3 Astern. Der Herbst soll nicht so allein am Zaun stehen.'],
    [HONEY, 2, 'Rosweth braucht 2 Gläser Honig. Damit wachsen Stecklinge leichter an.']],
  ['anselm', [C('marigold'), 4, 'Anselm braucht 4 Ringelblumen. Die Bienen mögen es, wenn es vor der Tür leuchtet.'],
    [C('lavender'), 3, 'Anselm braucht 3 Lavendel. Es eilt nicht. Aber die Bienen warten ungern.'],
    [C('thyme'), 5, 'Anselm braucht 5 Thymian gegen den Husten. Den eigenen, nicht den der Bienen.']],
  ['gerda', [C('onion'), 4, 'Gerda braucht 4 Zwiebeln für die Suppe am Sonntag.'],
    [F('mountain_cheese'), 1, 'Gerda braucht einen Bergkäse. Wer danach fragt, bekommt ein Stück und keine Antwort.'],
    [C('brussels'), 4, 'Gerda braucht 4 Rosenkohl. Alle behaupten, sie mögen ihn nicht, und dann ist der Topf leer.']],
  ['jorin', [F('sunflower_bread'), 1, 'Jorin braucht ein Sonnenblumenbrot für den weiten Weg um den Wald.'],
    [F('lambs_lettuce_egg'), 2, 'Jorin braucht 2 Feldsalat mit Ei. Im Winter isst man im Stehen.'],
    [F('goat_cheese'), 1, 'Jorin braucht einen Ziegenkäse. Der hält sich in der Jacke bis zum Kamm.']],
  ['selma', [C('pepper'), 3, 'Selma braucht 3 Paprika für das Rot auf der Karte. Genau dieses Rot.'],
    [F('parsnip_soup'), 1, 'Selma braucht eine Pastinakensuppe. Mit warmen Händen zeichnet sie gerade Flüsse.'],
    [CLOTH, 1, 'Selma braucht 1 Stoff. Die große Karte bekommt einen Rücken, der nicht reißt.']],
  ['fabius', [HONEY, 3, 'Fabius braucht 3 Gläser Honig. Hinter den Bergen hat er davon schon erzählt.'],
    [C('melon'), 1, 'Fabius braucht eine Melone. Drüben glaubt man ihm die Größe immer noch nicht.'],
    [F('sauerkraut'), 1, 'Fabius braucht ein Sauerkraut. Das übersteht jeden Pass, sagt er, und jeden Zöllner.']],
].flatMap(([personId, ...rows]) => rows.map(([itemId, count, text], i) => ({ id: `${personId}.${i + 1}`, personId, itemId, count, text }))));

/** Dank der Person, der ihr ihren Wunsch selbst bringt. Bei Hedda abgegeben, gilt WISH_THANKS.hall. */
export const WISH_THANKS = freeze({
  hedda: 'Abgehakt! Ich hake so gern ab.',
  brannik: 'Gut. Lohn liegt da.',
  lotte: 'Ihr seid die Besten! Nehmt das Geld, sonst rede ich weiter.',
  ole: 'Schön. Der See hat nichts anderes erwartet.',
  mira: 'Oh. Genau so hatte ich es mir vorgestellt.',
  pim: 'Ihr habt dran gedacht! Hier ist der Lohn, ich hab ihn zweimal gezählt!',
  rosweth: 'Danke. Das bekommt einen guten Platz.',
  anselm: 'Das war lieb. Setzt euch, wenn ihr Zeit habt.',
  gerda: 'Gut gewählt. Das merke ich mir.',
  jorin: 'Passt. Danke euch.',
  selma: 'Darauf habe ich gewartet, ohne zu drängeln. Fast ohne.',
  fabius: 'Pünktlich und ohne Feilschen. Ihr verderbt mir das Geschäft.',
  hall: 'Das bringe ich gleich hinüber. Der Lohn ist abgezählt, und der Zettel kommt ab.',
});

const BY_ID = new Map(WISHES.map((wish) => [wish.id, wish]));
export const wishDef = (id) => BY_ID.get(id) ?? null;

/** Günstigster Ladenpreis einer Sache oder Infinity. */
const shopPrice = (itemId) => Math.min(Infinity, ...Object.values(SHOPS).flatMap(({ buy }) => buy.filter((o) => o.itemId === itemId).map((o) => o.price ?? itemDef(itemId)?.buy ?? Infinity)));
export function wishReward({ itemId, count }) {
  const sell = itemDef(itemId)?.sell, price = shopPrice(itemId);
  return Math.floor(sell ? Math.min(1.25 * sell, price) * count : price * count);
}

/** Ruf bei Rosweth, ab dem es diese Saat gibt, 0: jederzeit. */
export const seedReputation = (seed) => SHOPS.rosweth.buy.find((o) => o.itemId === seed)?.requiredReputation ?? 0;

const MADE = new Map(RECIPES.flatMap((r) => Object.keys(r.out).map((id) => [id, r])));
const growsIn = (itemId) => {
  if (itemId.startsWith('item.crop.')) return [cropById(`crop.${itemId.slice(10)}`)];
  return itemId.startsWith('item.food.') || itemId === 'item.flour' ? Object.keys(MADE.get(itemId).in).flatMap(growsIn) : [];
};
const CROPS_OF = new Map(WISHES.map((wish) => [wish.id, freeze([...new Set(growsIn(wish.itemId))])]));
export const wishCrops = (wish) => CROPS_OF.get(wish.id) ?? [];
export const wishOpen = (wish, day) => wishCrops(wish).every((crop) => ripensFrom(crop, day));
const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const wishInSeason = (wish, day) => wishCrops(wish).every((crop) => crop.seasons.includes(SEASONS[Math.floor((day - 1) / 14) % 4]));

export const FUNDS = freeze([
  { id: 'heimweg', name: 'Licht für den Heimweg', price: 500, wishes: 3,
    text: 'Abends schaue ich euch nach, bis ich euch nicht mehr sehe. Mit sechs Laternen sähe ich euch bis zum Hof.',
    ready: 'Es reicht für alle sechs! Brannik hängt sie heute Nacht auf. Morgen geht ihr im Hellen heim.',
    note: 'Am Weg zwischen Hof und Dorf brennen seit heute sechs Laternen.' },
  { id: 'bluehen', name: 'Ein Platz zum Blühen', price: 1000, wishes: 7,
    text: 'Der Marktplatz ist ordentlich. Ordentlich reicht mir nicht. Rosweth hat schon Beete eingezeichnet.',
    ready: 'Rosweth ist gleich losgelaufen. Ich glaube, sie pflanzt noch heute Nacht.',
    note: 'Rund um den Marktplatz blüht es. Rosweth hat Erde bis zu den Ellbogen.' },
  { id: 'pavillon', name: 'Der Pavillon', price: 3000, wishes: 12,
    text: 'Zwölf Leute, zwei vom Hof, und bei Regen passen wir nirgends zusammen unter ein Dach. Das will ich ändern.',
    ready: 'Dreitausend. Ich habe zweimal gezählt und einmal geweint. Morgen steht er.',
    note: 'Am Ende des Marktwegs steht der Pavillon. Zwei Plätze auf der Bank sind noch frei.' },
  { id: 'bild', name: 'Ein Bild von euch', price: 0, wishes: 20,
    text: 'Das Dorf hat abgestimmt. Zwölf zu null. Pim hat zweimal die Hand gehoben.',
    ready: 'Zwanzig Wünsche! Kommt morgen Abend in den Pavillon. Und zieht an, was ihr mögt.',
    note: 'Über der Rathaustür hängt etwas Neues. Heute Abend um 18 Uhr warten alle im Pavillon.' },
]);
export const fundDef = (id) => FUNDS.find((fund) => fund.id === id) ?? null;
