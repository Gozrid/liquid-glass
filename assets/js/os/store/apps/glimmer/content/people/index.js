// people/index.js — Glimmertal: die zwölf Bewohner von Lindhain, ihre Feste und die Anrede. Reine Daten, in Node ladbar.
// Eigentümer: Dorf (D). Kennungen stehen in Spielständen.
//
// Anrede (7N, technik.md 16.6): Ein Text darf Stellen {mit Namen|ohne Namen} tragen. @ steht für den Namen der angesprochenen
// Spielerin, & für den ihrer Partnerin. Der Teil vor | gilt nur, wenn jeder darin genannte Name bekannt ist, sonst der Teil
// danach; fehlt er, entfällt die Stelle. Beide Fassungen sind ganze, richtige Sätze. Datensätze (villageTalk) halten den Text
// mit Platzhaltern, gefüllt wird beim Anzeigen.
// addressText(text, { self, other }) → Text      ohne geschweifte Klammern unverändert; Namen ohne { } | @ & (content/looks.js)
// ADDRESS                                        Muster einer Stelle, für Prüfungen

// Person.gift und Person.alsoLikes { itemId, text }: zwei Lieblingsgeschenke (Korrekturen H4), zusammen eines am Tag (sim/village.js ·
// village.gift). giftOf(person, itemId) → das passende der beiden oder null

import { LOOK_FIELDS, validateLook } from '../looks.js';

export const ADDRESS = /\{([^{}|]*)(?:\|([^{}|]*))?\}/g;

export function addressText(text, { self = '', other = '' } = {}) {
  if (typeof text !== 'string' || !text.includes('{')) return text;
  return text.replace(ADDRESS, (_, named, plain = '') => {
    if ((named.includes('@') && !self) || (named.includes('&') && !other)) return plain;
    return named.replace(/[@&]/g, (c) => (c === '@' ? self : other));
  });
}

function person(id, name, role, colors, greeting, familiar, gift, second, quest) {
  const [giftId, thanks] = gift;
  const [alsoId, alsoThanks] = second;
  const [title, itemId, count, text, done, rewardId, rewardCount] = quest;
  return Object.freeze({
    id, name, role, look: Object.freeze(validateLook(Object.fromEntries(LOOK_FIELDS.map((field, i) => [field, colors[i]])))),
    greeting, familiar,
    gift: Object.freeze({ itemId: giftId, text: thanks }),
    alsoLikes: Object.freeze({ itemId: alsoId, text: alsoThanks }),
    quest: Object.freeze({
      id: `favor.${id}`, title, text, done,
      request: Object.freeze({ itemId, count }),
      reward: Object.freeze({ itemId: rewardId, count: rewardCount }),
    }),
  });
}

export const PEOPLE = Object.freeze([
  person('hedda', 'Hedda', 'Bürgermeisterin', ['mittel', 1, 'dutt', 5, 2, 'jacke', 5, 2],
    '{@, morgens|Morgens} höre ich erst am Brunnen zu. Die besten Vorschläge kommen, bevor das Rathaus aufmacht.',
    'Wenn ich die Glocke zweimal schlage, ist etwas zu feiern. Beim dritten Mal muss ich wohl die Leiter holen.',
    ['item.crop.marigold', 'Für das Rathausfenster{, danke, @|}! Von dort sehen sie den ganzen Platz.'],
    ['item.crop.tulip', 'Tulpen! Die stelle ich auf den Ratstisch, dann reden alle gleich freundlicher.'],
    ['Ein Platz für die Ernte', 'block.plank', 4, 'Bringt mir vier Planken für eine Bank vor dem Rathaus. Dort sollen beim nächsten Fest auch die Alten sitzen können.',
      'Die Bank steht morgen vor dem Rathaus. Ich halte euch am anderen Ende zwei Plätze frei.', 'item.seed.potato', 3]),
  person('brannik', 'Brannik', 'Schmied', ['kraeftig', 4, 'kurz', 2, 0, 'latzhose', 8, 5],
    'Ein gutes Werkzeug hört man. Schlag mal mit dem Fingerknöchel gegen eine Klinge, die ordentlich gehärtet ist.',
    'Man trägt mir Scharten zu wie andere Leute Briefe{, @|}. An manchen erkennt man noch, welcher Stein sie verursacht hat.',
    ['item.ingot.iron', 'Sauber gegossen. Daraus kann ich eine Schneide ziehen.'],
    ['item.crop.radish', 'Scharf und knackig. So muss es an der Esse sein.'],
    ['Feuer für die Esse', 'item.ingot.copper', 2, '{@, zwei|Zwei} Kupferbarren bitte. Ich gieße neue Beschläge für den Blasebalg.',
      'Der Balg hält wieder dicht. Vom Rest sind euch ein paar Beschläge geblieben.', 'item.ingot.iron', 1]),
  person('lotte', 'Lotte', 'Bäckerin', ['mittel', 0, 'bob', 3, 3, 'kleid', 2, 6],
    'Wer vor dem ersten Ofenbrot klingelt, muss beim Kneten helfen{, @|}. Ich sag das so oft, dass es bald am Schild steht.',
    'Am Rand vom Teig merkt man, ob er zu kalt stand. Eine warme Hand hilft da mehr als jede Uhr.',
    ['item.honey', 'Der kommt auf den noch warmen Kuchen. Bleibt in der Nähe{, @ und &|}.'],
    ['item.crop.apple', 'Daraus wird heute noch ein Blech Kuchen. Der Rand gehört euch.'],
    ['Die erste Fuhre', 'item.flour', 2, 'Mir fehlen zwei Portionen Mehl für das Probebacken. Möchtet ihr mir welche bringen?',
      'Das Brot hat eine rissige Kruste, genau so soll es sein. Hier ist euer Laib.', 'item.food.corn_bread', 1]),
  person('ole', 'Ole', 'Fischer', ['schmal', 2, 'kappe', 0, 3, 'jacke', 3, 9],
    'Wenn die Schnur einmal zuckt, war es das Wasser. Wenn sie zweimal zuckt, kannst du langsam aufstehen.',
    'Bei Nebel rufe ich lieber einmal umsonst vom Ufer, als dass jemand meine Leine für einen Weg hält.{ Gib Acht, @.|}',
    ['item.food.herb_tea', 'Danke. Mit warmen Händen lassen sich die Knoten besser lösen.'],
    ['item.crop.chamomile', 'Kamille fürs Boot. Die beruhigt mich und die Fische.'],
    ['Ein freundlicher Steg', 'block.plank', 3, 'Am Ende vom Steg fehlen drei Bretter. Bringt ihr sie mir vor der nächsten Fahrt?',
      'Der Steg klappert kaum noch{, @|}. Zum Frühstück sind die Kartoffeln für euch.', 'item.crop.potato', 2]),
  person('mira', 'Mira', 'Archivarin', ['schmal', 6, 'zopf', 2, 1, 'pulli', 5, 8],
    'Die Former hinterließen keine Bedienungsanleitungen. Dafür finde ich manchmal denselben Kratzer auf zwei weit entfernten Steinen.',
    'Ich hatte heute die Tinte auf der Hand und den Fund sauber eingewickelt. Das ist bei mir schon ein Erfolg{, @|}.',
    ['item.cloth', 'Daraus schneide ich Hüllen für die Abreibungen{. Danke, @|}.'],
    ['item.crop.snowdrop', 'Das presse ich zwischen zwei Seiten. Dann bleibt der Winter im Archiv.'],
    ['Motten im Archiv', 'item.crop.lavender', 2, 'In den alten Hüllen sitzen Motten. Zwei Bund Lavendel dazwischen, und die Abreibungen sind sicher.',
      'Es duftet, und die Motten sind ausgezogen. Bei der nächsten Pause trinken wir darauf.', 'item.food.herb_tea', 2]),
  person('pim', 'Pim', 'Abenteurer', ['schmal', 2, 'locken', 4, 3, 'latzhose', 0, 0],
    '{@! Ich|Ich} kann bis zur anderen Seite vom Platz laufen, ohne eine Fuge zu treffen. Heute zähle ich Anläufe als Übung.',
    'Ich bin mit dem Markieren fertig. Morgen brauche ich jemanden, der meine Schatzkarte ausprobiert.',
    ['item.crop.strawberry', 'Oh, die teile ich mit meiner nächsten Expedition. Also mit mir und euch.'],
    ['item.crop.blueberry', 'Jetzt ist meine Zunge blau! Das ist die beste Tarnung für Expeditionen.'],
    ['Proviant für die Expedition', 'item.crop.carrot', 2, 'Habt ihr zwei Möhren{, @ und &|}? Eine für den Hinweg und eine, falls ich mich verirre.',
      'Wir waren fast bis zum letzten Zaun! Diese Samen habe ich neben dem ersten Felsen gefunden.', 'item.seed.sunflower', 3]),
  person('rosweth', 'Rosweth', 'Gärtnerin', ['mittel', 5, 'lang', 5, 3, 'latzhose', 4, 3],
    'Erde bleibt länger feucht, wenn man sie nach dem Gießen abdeckt. Aber lasst den jungen Stängel frei.',
    'Ich tausche gern Samen. Die wachsen in einem anderen Garten manchmal besser als bei mir.',
    ['item.crop.sunflower', 'Die lasse ich trocknen{, @|}. Die Vögel werden einen Teil davon bekommen.'],
    ['item.crop.aster', 'Astern leuchten als Letzte im Garten. Davon hebe ich Samen auf.'],
    ['Ein Beet für die kleinen Gäste', 'item.seed.marigold', 3, 'Bringt mir drei Portionen Ringelblumensaat für den Rand der Gärtnerei. Dort soll bis zum Frost etwas blühen.',
      'Die Saat kommt heute noch in die Erde. Nehmt zum Tausch ein paar Tütchen Minze.', 'item.seed.mint', 3]),
  person('anselm', 'Anselm', 'Imker', ['mittel', 3, 'kappe', 3, 0, 'hemd', 7, 1],
    'Ich lasse den Bienen im Herbst genug Honig. Man merkt es im Frühjahr daran, wie früh der ganze Garten summt.',
    'Der Schwarm vorm Schuppen ist wieder da. Ich habe ihn zuerst auf dem Apfelast gehört.',
    ['item.crop.marigold', 'Die stelle ich zum Bienenstock. Nächstes Jahr säe ich mehr vom gleichen Schlag.'],
    ['item.crop.lavender', 'Hört ihr? Die Bienen haben euch schon am Duft erkannt.'],
    ['Farbe am Bienenstand', 'item.crop.marigold', 2, 'Zwei Ringelblumen für die Lücken am Bienenstand wären fein{, @|}.',
      'Die erste Biene war schon da, bevor ich mit dem Pflanzen fertig war. Hier, vom letzten Schleudern.', 'item.honey', 2]),
  person('gerda', 'Gerda', 'Wirtin zum Kupferkessel', ['kraeftig', 4, 'dutt', 2, 1, 'kleid', 9, 4],
    'Wer abends hereinkommt, darf erst mal sitzen{, @|}. Fragen stelle ich frühestens, wenn die Suppe da ist.',
    'Mira könnte hier am Fenster sitzen, da sieht man die Glocke. Aber sie bleibt lieber bei ihren Steinen.',
    ['item.crop.leek', 'Den schneide ich zum Abendessen in dünne Ringe.'],
    ['item.crop.onion', 'Ohne Zwiebel keine Suppe. Und ohne euch wohl auch nicht mehr.'],
    ['Suppe für den langen Abend', 'item.crop.potato', 3, 'Abends kommen mehr Gäste als gedacht. Für den großen Topf brauche ich drei Kartoffeln.',
      'Die letzte Schale geht an euch{, @ und &|}. Setzt euch ruhig eine Weile.', 'item.food.carrot_soup', 1]),
  person('jorin', 'Jorin', 'Förster', ['kraeftig', 7, 'kurz', 6, 0, 'jacke', 10, 3],
    'Wenn ihr im Wald eine junge Linde seht, merkt euch ihren Platz. Manche wachsen dort, wo im Sommer kaum Sonne hinkommt.',
    'Nach dem ersten Sturm gehe ich den unteren Pfad ab. Ein Ast, der querliegt, versperrt auch den Wildwechsel.',
    ['item.food.sunflower_bread', 'Gut fürs zweite Frühstück am Waldrand. Danke{, @|}.'],
    ['item.crop.pear', 'Eine Birne passt in jede Jackentasche. Die nehme ich mit auf den Pfad.'],
    ['Marken am Waldrand', 'block.plank', 2, 'Ich will zwei Wegmarken am Waldrand erneuern. Habt ihr zwei Planken übrig?',
      'Die Marken glänzen schon von weitem. Hier ist etwas Proviant für eure nächste Runde.', 'item.food.potato_pancake', 1]),
  person('selma', 'Selma', 'Kartenmacherin', ['schmal', 3, 'bob', 6, 2, 'hemd', 1, 2],
    'Ein Schritt auf meiner Karte ist etwa ein Schritt von euch. Pim misst anders, vor allem bergab.',
    'Wenn ein Haus umzieht, zeichne ich zuerst die Tür neu. Die Leute fragen nach dem Eingang.',
    ['item.food.herb_tea', 'Das ist gut. Zu kalte Finger malen Flüsse mit Zacken.'],
    ['item.crop.pepper', 'Dieses Rot brauche ich für die Wege. Den Rest esse ich auf.'],
    ['Violett für die Berge', 'item.crop.aster', 2, '{@, für|Für} die Berge auf meiner großen Karte fehlt mir das Violett. Aus zwei Astern koche ich die Tinte.',
      'Die Berge sehen jetzt aus wie am Abend. Darauf gibt es Verpflegung für unterwegs.', 'item.food.spring_salad', 2]),
  person('fabius', 'Fabius', 'Fahrender Händler', ['mittel', 6, 'kappe', 8, 5, 'jacke', 6, 8],
    '{Ah, @! |}Ich bin am dritten, achten und zwölften Tag jeder Jahreszeit hier. Bei Regen ziehe ich die Plane tiefer.',
    'Auf der anderen Seite der Berge wollen alle Honig aus Lindhain. Hier fragen sie mich, ob ich Samen mitgebracht habe.',
    ['item.food.honey_milk', 'Die wärmt, bevor ich wieder über den Pass fahre.'],
    ['item.crop.melon', 'Eine Melone! Auf der anderen Seite der Berge glaubt mir das keiner.'],
    ['Ein Glas für den nächsten Ort', 'item.honey', 1, 'Am nächsten Halt wartet jemand auf Lindhainer Honig. Kann ich ein Glas mitnehmen?',
      'Das Glas kommt ganz oben in den Korb. Unten waren noch diese Samen für euch.', 'item.seed.pumpkin', 3]),
]);

export const giftOf = (person, itemId) => [person?.gift, person?.alsoLikes].find((like) => like?.itemId === itemId) ?? null;

const BY_ID = new Map(PEOPLE.map((entry) => [entry.id, entry]));
export const personDef = (id) => BY_ID.get(id) ?? null;

export const FESTIVALS = Object.freeze([
  ['spring', 'blossom', 'Blütenfest', 'Wir schmücken den Brunnen mit den ersten Blüten.', 11, 17],
  ['summer', 'summer_table', 'Sommertafel', 'Wir essen und erzählen auf dem Marktplatz.', 11, 17],
  ['autumn', 'harvest', 'Erntefest', 'Wir teilen die Ernte und trocknen Saat für nächstes Jahr.', 11, 17],
  ['winter', 'lanterns', 'Lichterabend', 'Wir kommen mit Laternen zum Platz.', 17, 22],
].map(([season, id, name, description, from, to]) => Object.freeze({ season, id, name, description, dayOfSeason: 12, from, to })));   // from, to: volle Stunden

export const FABIUS_DAYS = Object.freeze([3, 8, 12]);

export { SIDE_STORIES, SIDE_END, sideStoryOf, FESTIVALS_AFTER, ROUTINES_AFTER } from './folgejahr.js';
