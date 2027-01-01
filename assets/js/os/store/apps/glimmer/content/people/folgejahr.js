// folgejahr.js — Glimmertal: Lindhain nach dem Finale. Nebengeschichten der zwölf, Feste des Folgejahrs und geänderte
// Tagesziele (technik.md 15.4). Reine Daten, in Node ladbar. Eigentümer: Dorf (D). Kennungen stehen in Spielständen.
//
// Texte dürfen Anredestellen {mit Namen|ohne Namen} tragen (7N, addressText in index.js).
//
// SIDE_STORIES             [SideStory × 12] in der Reihenfolge von PEOPLE
// SideStory                { id: 'side.<personId>', personId, title, reputation, opens, steps: [Step × 2…3], reward, done, doneBy? }
//   opens                  wann sie beginnen kann (G22): { chapter } sobald dieses Kapitel auf frei steht, { after: n } n Tage nach dem Abspann
//   reputation             gemeinsamer Ruf bei dieser Person, ab dem sie dann beginnt
//   reward                 { itemId, count }: Gegenstand, Werkzeug, Block oder Saat aus dem vorhandenen Bestand
//   done                   Schlusssatz, sobald die Belohnung vergeben ist · doneBy { [Wahl]: Satz } ersetzt ihn nach einer Wahl
// Step                     { id, kind: 'talk' | 'bring' | 'together' | 'choose', text, reply, label?, request?, choices?, until? }
//   talk                   Gespräch: die handelnde Figur hört zu
//   bring                  Bitte: request = { itemId, count } aus dem Inventar der handelnden Figur
//   together               gemeinsamer Gang: beide Figuren stehen in Reichweite der Person
//   choose                 Wahl zu zweit: choices [{ id, label }]. Jede wählt für sich, erst dieselbe Antwort zählt (sideStory[personId].choice)
//   until                  { chapter, step, text }: Satz, der dazukommt, solange dieser Kapitelschritt noch nicht getan ist
//   text                   Was die Person zu diesem Schritt sagt · reply: ihre Antwort, wenn er erledigt ist
//   label                  Beschriftung der Schaltfläche (wahlfrei)
// sideStoryOf(personId)    → SideStory oder null
// SIDE_END                 Schrittkennung einer abgeschlossenen Geschichte in sideStory[personId].step
//
// FESTIVALS_AFTER          { [season]: { season, marker: 'fest.<season>', name, description, gift: { itemId, count }, lines } }
//   lines                  { [personId]: Satz } Festgespräche. Wer fehlt, sagt die Beschreibung.
//   gift                   gemeinsame Gabe: jede Figur erhält sie einmal je Fest
//   again                  { description, lines? } ab dem Jahr nach dem ersten Fest (G19). Fehlt ein Satz, gilt der aus lines.
//
// ROUTINES_AFTER           { [personId]: { near: Anker in Lindhain, note } } Tagesziel nach dem Finale: eine freie, begehbare
//                          Zelle neben diesem Anker. Ohne Platz bleibt der alte Arbeitsplatz.

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}

export const SIDE_END = 'frei';

const talk = (id, text, reply, label) => ({ id, kind: 'talk', text, reply, ...(label ? { label } : {}) });
const bring = (id, itemId, count, text, reply) => ({ id, kind: 'bring', text, reply, request: { itemId, count } });
const together = (id, text, reply, label) => ({ id, kind: 'together', text, reply, ...(label ? { label } : {}) });
const choose = (id, text, reply, choices) => ({ id, kind: 'choose', text, reply, choices });
const story = (personId, title, reputation, opens, steps, [itemId, count], done, more = {}) => ({
  id: `side.${personId}`, personId, title, reputation, opens, steps, reward: { itemId, count }, done, ...more,
});
const nach = (chapter) => ({ chapter }), tage = (after) => ({ after });

export const SIDE_STORIES = freeze([
  story('hedda', 'Eine Tafel am Rathaus', 3, tage(0), [
    talk('chronik',
      'Seit der Baum wieder leuchtet, fragen Leute aus dem Nachbartal nach euch. Lindhain soll davon erzählen, ohne zu prahlen.',
      'Eine schlichte Tafel am Rathaus, {@ und & ganz klein unten|eure Namen ganz klein unten}. Dafür brauche ich gutes, gerades Holz.'),
    bring('holz', 'block.plank', 6,
      'Bringt mir sechs Planken für die Tafel. Jorin sagt, die Bretter von eurem Hof sind besonders gerade gewachsen.',
      'Die Tafel hängt schief, aber sie hängt. Zum Einweihen schlage ich die Glocke, und dabei brauche ich euch beide.'),
    together('glocke',
      'Stellt euch beide neben mich, wenn ich läute. Wer allein neben einer Glocke steht, sieht aus wie ein Versehen.',
      'Zweimal geläutet, kein drittes Mal, keine Leiter. Nehmt drei Laternen für euren Hofweg.', 'Zur Glocke'),
  ], ['block.lantern', 3], 'Die Tafel hängt gerade, seit Brannik sie nachgemessen hat. {„@ und &“|Eure Namen} kann man trotzdem kaum lesen. Gut so.'),

  story('brannik', 'Eine Klinge, die leuchtet', 4, nach('kammgebirge'), [
    talk('klang',
      'Seit der Steinwächter ruht, singt das Glimmererz anders. Ich höre es schon, wenn ihr es in der Tasche tragt.',
      'Ich will ein Werkzeug schmieden, das den Glimmer nicht einsperrt. Dafür brauche ich Erz aus dem Kammgebirge.'),
    bring('erz', 'block.ore_glimmer', 1,
      'Euer erstes Stück hält die Esse am Brennen. Für die Klinge brauche ich noch eins aus der Tiefmine.',
      'Sauber gebrochen. Für den Kern fehlen mir noch zwei Eisenbarren, sonst wird die Schneide zu weich.'),
    bring('kern', 'item.ingot.iron', 2,
      'Zwei Eisenbarren für den Kern, dann lege ich den Glimmer darum. Schlagt ruhig mal mit dem Knöchel dagegen.',
      'Hört ihr das? So klingt eine Klinge, die gehärtet ist und trotzdem leuchtet. Die Glimmerhacke gehört euch.'),
  ], ['item.tool.hoe.glimmer', 1], 'Bringt mir die Hacke nur, wenn sie stumpf klingt. Bis dahin will ich sie nicht wiedersehen.'),

  story('lotte', 'Ein Brot für alle', 3, tage(5), [
    talk('teig',
      'Am Morgen nach dem Leuchten ging mein Teig doppelt so hoch. Ich glaube nicht an Zufall, ich glaube an warme Wurzeln.',
      'Zum Dank backe ich ein Brot, das für das ganze Dorf reicht. Dafür fehlt mir Mehl von eurem Hof.'),
    bring('mehl', 'item.flour', 3,
      'Bringt mir drei Portionen Mehl. Gemahlen aus eurem Weizen, das schmecke ich heraus.',
      'Der Laib ist so groß, dass ich ihn nicht allein tragen kann. Fasst ihr beide mit an?'),
    together('tragen',
      'Packt beide an einer Seite an, wir tragen ihn zum Brunnen. Wer unterwegs nascht, knetet morgen mit{, @|}.',
      'Das ganze Dorf hat ein Stück. Eures ist das mit der rissigsten Kruste, und dazu gibt es Kuchen.', 'Mit anpacken'),
  ], ['item.food.strawberry_cake', 2], 'Vom großen Brot ist nur der Rand übrig. Den teile ich am liebsten, das wisst ihr ja.'),

  story('ole', 'Ein Licht am Steg', 4, nach('spiegelsee'), [
    talk('nebel',
      'Seit ihr am See wart, läutet die Glocke nur noch bei Nebel. Als wollte sie mir den Heimweg zeigen.',
      'Ich will am Stegende ein Licht setzen, damit niemand bei Nebel meiner Leine folgt. Habt ihr Glas?'),
    bring('glas', 'block.glass', 2,
      'Zwei Blöcke Glas für eine Laterne am Steg. Lieber leuchte ich einmal umsonst als einmal zu wenig.',
      'Das Licht brennt. Kommt beide zu mir und hört mit hin, ob die Glocke antwortet.'),
    together('lauschen',
      'Kommt beide her und seid ganz still. Wenn die Schnur zweimal zuckt, war es nicht das Wasser.',
      'Habt ihr das gehört? Ganz leise, unter dem Nebel. Nehmt Grünkohlsaat aus meinem Ufergarten.', 'Mitlauschen'),
  ], ['item.seed.kale', 4], 'Das Licht am Steg brennt jede Nacht. Die Glocke läutet seitdem nur noch, wenn ihr am Ufer seid.'),

  story('mira', 'Schrift im Licht', 4, nach('daemmermoor'), [
    talk('zeichen',
      'Seit die Wächterin heimgefunden hat, glimmen die Kratzer auf den Former-Steinen. Es sind keine Kratzer. Es ist Schrift.',
      'Ich brauche Abreibungen davon, auf Stoff statt Papier. Die Zeichen sind zu zart für meine Kohle.'),
    { ...bring('stoff', 'item.cloth', 1,
      'Ein Stück Stoff für die Abreibungen. Mein letztes hat sich Selma geliehen, und Selma gibt nichts zurück.',
      'Eine Abreibung allein ergibt keinen Sinn. Lest ihr mir die zweite Hälfte vor, während ich schreibe?'),
    until: { chapter: 'finale', step: 'ballon', text: 'Erst euer Ballon, dann meine Zettel. Die warten schon länger als ihr alt seid.' } },
    together('lesen',
      'Stellt euch beide zu mir. Die Former schrieben für zwei Leser: eine Zeile hell, die nächste dunkel.',
      '„Wer teilt, was leuchtet, verliert nichts davon.“ Für euer eigenes Tagebuch bekommt ihr meinen alten Tisch.', 'Vorlesen'),
  ], ['block.table', 1], 'Der Satz steht jetzt in sauberer Tinte im Archiv. Ich habe beim Abschreiben fast nicht gekleckst.'),

  story('pim', 'Glimmer Zwei', 3, nach('prolog'), [
    talk('ballon',
      'Ich habe euren Ballon fallen sehen, von ganz oben! Nehmt ihr mich mal mit, wenn er wieder fliegt? Nicht heute. Aber irgendwann?',
      'Bis dahin baue ich einen Drachen. Der fliegt fast so hoch. Für die Schnur brauche ich ganz viel Wolle.'),
    bring('wolle', 'item.wool', 2,
      'Zwei Knäuel Wolle, bitte. Eins für die Schnur und eins, falls der Drache in einem Baum hängen bleibt.',
      'Er ist fertig! Er heißt Glimmer Zwei. Kommt ihr beide mit? Eine hält die Schnur und eine rennt.'),
    together('steigen',
      'Kommt beide zu mir! {@ hält, & rennt los|Eine hält, die andere rennt los}. Ich zähle die Anläufe, das ist Übung.',
      'Er fliegt! Fast bis zu den Wolken! Hier ist Maissaat. Der wächst auch fast bis zu den Wolken.', 'Drachen steigen lassen'),
  ], ['item.seed.corn', 4], 'Nachts hängt Glimmer Zwei über meinem Bett. Am Tag fliegt er.'),

  story('rosweth', 'Mutige Ringelblumen', 4, nach('daemmermoor'), [
    talk('keim',
      'In meinen Beeten keimt etwas, das ich nicht gesät habe. Es leuchtet ein bisschen am Stängel.',
      'Vielleicht hat eure Lichtsaat sich ausgesät. Mit Grassoden von eurem Hof wachsen sie bestimmt besser.'),
    bring('erde', 'block.grass', 3,
      'Bringt mir drei Grassoden von eurem Hof, mit der Erde daran. Wo eure Lichtsaat stand, sind sie besonders gut.',
      'Die Keimlinge strecken sich schon. Kommt beide und schaut sie euch an. Vier Augen sehen mehr als meine zwei.'),
    together('beete',
      'Kommt beide zu mir an die Beete. Wenn ihr nah beieinander steht, leuchten sie heller. Das habe ich bemerkt.',
      'Es sind Ringelblumen, nur mutiger. Nehmt diese Kanne. Sie gießt wie ein langer Sommerregen.', 'Beete ansehen'),
  ], ['item.tool.can.glimmer', 1], 'Die mutigen Ringelblumen tausche ich mit allen, die fragen. Ihr bekommt die ersten Samen.'),

  story('anselm', 'Ein neuer Schwarm', 3, tage(10), [
    talk('honig',
      'Meine Bienen fliegen jetzt bis zu Rosweths Beeten. Dort blüht etwas, das sie verrückt macht. Der Honig schmeckt nach Licht.',
      'Am Apfelast hängt ein neuer Schwarm. Ich bräuchte einen zweiten Stock, aber mein Stroh ist nass geworden.'),
    bring('stroh', 'block.thatch', 2,
      'Bringt mir zwei Bündel Stroh für den neuen Stock. Trockenes, von eurem Weizen.',
      'Der Stock steht. Jetzt muss der Schwarm noch einziehen, und das tut er nur, wenn es ganz ruhig ist.'),
    together('ruhe',
      'Kommt beide her und bewegt euch langsam. Zwei ruhige Leute sind besser als einer, der zappelt.',
      'Sie ziehen ein! Ich habe gleich noch einen Stock gezimmert, für euren Hof.', 'Ganz ruhig bleiben'),
  ], ['block.hive', 1], 'Der Schwarm hat sich eingelebt. Im Frühjahr summt es bei euch hoffentlich genauso früh wie bei mir.'),

  story('gerda', 'Die Geschichte am Herd', 3, tage(0), [
    talk('abend',
      'Seit dem Leuchten erzählen alle am Abend dieselbe Geschichte. Eure. Die Leute bleiben länger, als die Suppe reicht.',
      'Ich brauche einen Eintopf, den man rühren kann, ohne zuzuhören. Bringt ihr mir Rüben?'),
    bring('rueben', 'item.crop.beet', 2,
      'Zwei Rüben für den großen Topf. Rot muss er sein, damit er nach Feier aussieht.',
      'Er köchelt. Setzt euch heute beide an meinen Herd und erzählt die Geschichte einmal selbst.'),
    together('erzaehlen',
      'Kommt beide an den Herd. Ihr erzählt, ich rühre. Fragen stelle ich erst, wenn die Schalen leer sind.',
      'Jetzt weiß ich, wer von euch beim Wächter gezögert hat. Ich verrate es keinem. Nehmt das Fass für euren Vorrat.', 'Erzählen'),
  ], ['block.barrel', 1], 'Wenn jemand die Geschichte falsch erzählt, schicke ich ihn zu euch. Die Suppe geht dann aufs Haus.'),

  story('jorin', 'Linden am Hofweg', 3, nach('altwald'), [
    talk('linden',
      'Im Altwald singen die Vögel wieder, und unter jeder alten Linde stehen zehn junge. So viele kann ich nicht allein pflegen.',
      'Ein paar davon will ich an einen Weg setzen. An welchen, sagt ihr mir nachher. Gegen hungrige Ziegen brauchen sie einen Zaun.'),
    bring('zaun', 'block.fence', 4,
      'Bringt mir vier Zaunstücke, damit niemand die jungen Linden anknabbert.',
      'Feste Stücke. Zaun und Linden habe ich beisammen, der Spaten steht bereit. Fehlt nur noch der Platz.'),
    choose('wahl',
      'Wohin mit den Linden? An euren Hofweg oder an den Weg im Dorf? Einigt euch, ich grabe nur einmal.',
      'Die Linden stehen. In zwanzig Jahren geht ihr im Schatten ins Dorf. Hier ist Holz vom Sturmbruch, schön trocken.',
      [{ id: 'hof', label: 'An unseren Hofweg' }, { id: 'dorf', label: 'An den Weg im Dorf' }]),
  ], ['block.log', 10], 'Pim misst die Linden jeden Morgen. Er sagt, sie wachsen. Ich sage, er wächst.',
  { doneBy: { hof: 'Ich gehe den Hofweg jetzt jede Woche ab. Bisher hat keine Linde ein Blatt verloren.' } }),

  story('selma', 'Das Tal hat ein Oben', 4, tage(15), [
    talk('karte',
      'Auf meiner Karte fehlt etwas. Ganz oben. Ihr wart dort. Wie viele Schritte hat eine Himmelsinsel?',
      'Ich zeichne die Inseln nach eurer Beschreibung. Zeigt mir dann beide, wo der Ballon landet.'),
    together('zeigen',
      'Kommt beide her und zeigt auf die Karte{, @ und &|}. Wenn zwei Finger auf dieselbe Stelle zeigen, glaube ich es.',
      'Jetzt hat das Tal auch ein Oben. Nehmt mein Pausglas. Daraus werden Fenster, die nach Norden schauen.', 'Auf die Karte zeigen'),
  ], ['block.glass', 4], 'Die Himmelsinseln sind auf der großen Karte. Pim hat sie natürlich gleich ausgemessen, bergauf.'),

  story('fabius', 'Ein Licht für den Wagen', 3, tage(20), [
    talk('pass',
      'Jenseits der Berge hat man das Leuchten gesehen. Jetzt fragen alle nach {@ und &|euch} statt nach Honig. Schlecht fürs Geschäft.',
      'Ich brauche etwas, das ich zeigen kann, statt alles zu erzählen. Ein Stück vom Tal, das leuchtet.'),
    bring('laterne', 'block.lantern', 1,
      'Bringt mir eine Laterne aus Lindhain. Die hänge ich vorn an den Wagen, dann muss ich weniger reden.',
      'Mit der Laterne finde ich den Pass auch bei Regen. Dafür bekommt ihr Abendrot, eine Farbe, die es nur jenseits der Berge gibt.'),
  ], ['item.wear.abendrot', 1], 'Die Laterne am Wagen sieht man schon vom Pass aus. Jetzt fragen alle, wo man so eine bekommt.'),
]);

const STORY_BY_PERSON = new Map(SIDE_STORIES.map((entry) => [entry.personId, entry]));
export const sideStoryOf = (personId) => STORY_BY_PERSON.get(personId) ?? null;

const fest = (season, name, description, [itemId, count], lines, again) => ({
  season, marker: `fest.${season}`, name, description, gift: { itemId, count }, lines, again,
});

export const FESTIVALS_AFTER = freeze({
  spring: fest('spring', 'Blütenfest im Glimmerlicht',
    'Die Blüten am Brunnen leuchten von selbst. Lindhain feiert den ersten Frühling nach dem Leuchten.',
    ['item.seed.strawberry', 3], {
      hedda: 'Ich habe die Glocke nur zweimal geschlagen, und trotzdem kamen alle. Die Blüten am Brunnen haben mitgerufen.',
      rosweth: 'Die Blüten am Brunnen habe ich nicht gesteckt. Sie sind über Nacht aufgegangen und leuchten an den Rändern.',
      anselm: 'Die Bienen tanzen heute um den Brunnen statt um den Stock. Wer feiert, darf auch mal vergessen, wo er wohnt.',
      pim: 'Ich habe allen erzählt, dass ihr{, @ und &,|} über den Wolken wart. Jetzt wollen alle wissen: Schaukeln die Inseln?',
      mira: 'Am Brunnenrand ist ein Former-Zeichen aufgetaucht, das ich nie gesehen habe. Erst seit heute Morgen. Für ein Fest.',
      fabius: 'Ich bin extra früh über den Pass gefahren. Er leuchtet jetzt nachts, da verfährt man sich nicht mehr.',
    }, {
      description: 'Die Blüten am Brunnen leuchten von selbst. Lindhain feiert den Frühling, wie es sich gehört: zu laut.',
      lines: {
        mira: 'Das Zeichen am Brunnenrand ist noch da. Inzwischen kann ich es lesen: Es heißt ‚wieder‘.',
        pim: 'Ich habe die Inseln dieses Jahr schon dreimal erklärt. Sie schaukeln nicht. Leider.',
      },
    }),
  summer: fest('summer', 'Lange Sommertafel',
    'Die Tafel reicht über den ganzen Platz. Alle wollen hören, wie es über den Wolken war.',
    ['item.food.honey_milk', 2], {
      lotte: 'Die Tafel ist so lang wie nie{, @|}. Ich habe für jede Bank ein Brot gebacken und für euch das mit der rissigen Kruste.',
      ole: 'Heute Morgen habe ich die Glocke unter dem See gehört, ganz ohne Nebel. Ich glaube, sie wollte mitfeiern.',
      gerda: 'Setzt euch, setzt euch{, @ und &|}. Heute frage ich gar nichts. Ihr erzählt ja sowieso, sobald die Suppe kommt.',
      selma: 'Ich habe die Tafel vermessen. Sie ist drei Schritte länger als im letzten Jahr. Pim behauptet, es seien zehn.',
      jorin: 'Unter den Linden ist es heute kühler als sonst. Sie tragen Blätter, die sie seit Jahren nicht mehr hatten.',
      brannik: 'Ich habe die Esse heute kalt gelassen. Zum ersten Mal im Sommer. Hört ihr, wie still der Platz ohne Hammer ist?',
    }, {
      description: 'Die Tafel reicht über den ganzen Platz. Wer keinen Stuhl findet, bringt einen mit.',
      lines: {
        selma: 'Ich habe die Tafel wieder vermessen. Zwölf Schritte. Pim behauptet, es seien zwanzig.',
        jorin: 'Unter den Linden ist es kühl. Ich habe den Platz im Schatten schon am Morgen reserviert.',
        brannik: 'Die Esse bleibt heute wieder kalt. Das ist jetzt Brauch.',
      },
    }),
  autumn: fest('autumn', 'Großes Erntefest',
    'Die Körbe sind so voll wie seit Jahren nicht. Wir teilen die Ernte und trocknen Saat für das nächste Jahr.',
    ['item.seed.pumpkin', 3], {
      hedda: 'Die Ernte war so gut, dass wir die Waage zweimal geprüft haben. Beide Male lag es nicht an der Waage.',
      lotte: 'Mehl aus dem ganzen Tal. Der Ofen hat die ganze Nacht gebrannt, und ich habe kein bisschen gefroren.',
      anselm: 'Der Herbsthonig glänzt, wenn man ihn gegen das Licht hält. Den Bienen habe ich trotzdem genug gelassen.',
      jorin: 'Der Sturm letzte Woche hat keinen einzigen Ast gebrochen. Der Wald ist zäh geworden, seit der Baum leuchtet.',
      gerda: 'Der große Topf reicht heute nicht. Ich habe den zweiten aufgesetzt und suche schon den dritten.',
      fabius: 'Heute tausche ich nichts{, @|}, ich esse nur. Morgen bin ich wieder Händler, versprochen.',
    }, {
      description: 'Die Körbe sind voll. Wir teilen die Ernte und trocknen Saat für das nächste Jahr.',
    }),
  winter: fest('winter', 'Lichterabend im Glimmer',
    'Der Leuchtbaum glimmt über dem Tal. Wir tragen die Laternen zum Platz und lassen eine für ihn brennen.',
    ['block.lantern', 2], {
      rosweth: 'Unter dem Schnee leuchten die Beete leise weiter. Ich decke sie trotzdem ab. Gewohnheit.',
      pim: 'Meine Laterne ist die größte! Gut, {@, deine|eure} leuchtet heller. Aber meine ist größer.',
      mira: 'Im Laternenlicht kann man die Former-Schrift am Rathaus lesen. Ich schreibe sie ab, bevor jemand die Lichter löscht.',
      ole: 'Der See ist heute ganz glatt. Man sieht die Laternen zweimal: einmal hier und einmal unten beim alten Dorf.',
      selma: 'Ich zeichne den Platz mit allen Laternen. Auf der Karte sieht es aus, als hätte das Tal ein neues Sternbild.',
      brannik: 'Ich habe jedem im Dorf einen neuen Haken für die Laterne geschmiedet. Euer Haken hält zwei.',
    }, {
      lines: {
        pim: 'Meine Laterne ist noch größer als letztes Mal! {@, deine|Eure} leuchtet immer noch heller.',
      },
    }),
});

export const ROUTINES_AFTER = freeze({
  hedda: { near: 'market', note: 'Hedda hält ihre Sprechstunde jetzt mitten auf dem Platz.' },
  mira: { near: 'work.selma', note: 'Mira zeichnet mit Selma die Former-Orte auf die große Karte.' },
  pim: { near: 'spawn.1', note: 'Pim wartet am Südtor und hält Ausschau nach dem Ballon.' },
});
