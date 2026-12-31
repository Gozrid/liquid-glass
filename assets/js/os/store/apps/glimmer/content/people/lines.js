// lines.js — Glimmertal: was die zwölf Bewohner im Alltag sagen (Korrekturen G8, G4, technik.md 12). Reine Daten, keine Importe.
// Eigentümer: Dorf (D). Wer wann was sagt, wählt sim/village.js. Texte dürfen Anredestellen {mit Namen|ohne Namen} tragen (7N).
//
// CHAPTER_ORDER             Kapitel, über die das Dorf spricht, in der Reihenfolge der Geschichte. Ihr letzter Schritt heißt 'frei'.
// linesOf(personId)         → Lines oder null
// Lines = { hello, daily: [6], seasons: { spring, summer, autumn, winter }, rain, snow, chapters: { [chapterId]: Satz }, after: [2], story? }
//   hello     Gruß beim Ansprechen · daily  Alltag, dazu kommen greeting und familiar aus people/index.js
//   chapters  einmal nach dem jeweiligen Kapitel · after  zusätzlich im Vorrat, sobald das Finale vorbei ist
//   story     nur bei den fünf, die euch losschicken (G4): { chapter, before, during, steps?, home? }
//             before   beim Schritt auftakt · during  während des Kapitels, wahlweise nur bei den Schritten steps
//             home     beim Schritt heimkehr. Fehlt es, gilt dort der Satz aus chapters: der Dank
// FESTIVAL_EVE              Heddas Sätze an den zwei Tagen vor einem Fest, nach der Zahl der Tage (G11). Beginnt es erst am Abend, gilt
// FESTIVAL_EVE_LATE         die zweite Fassung (G21)
// BALLOON                   Sätze zum kaputten Ballon, vom Ende des Kammgebirges bis er geflickt ist (H2): je Person der Satz, bei Hedda
//                           nach dem Stoff, den beide zusammen haben ([0], [1]). Ab zwei Stück sagt sie nichts mehr dazu.

export const CHAPTER_ORDER = Object.freeze(['prolog', 'altwald', 'spiegelsee', 'kammgebirge', 'daemmermoor', 'finale']);

export const FESTIVAL_EVE = Object.freeze({
  2: 'Übermorgen um elf auf dem Platz. Wer nichts mitbringt, bringt Hunger mit.',
  1: 'Morgen ist es so weit. Ich habe die Leiter schon bereitgestellt.',
});
export const FESTIVAL_EVE_LATE = Object.freeze({ ...FESTIVAL_EVE, 2: 'Übermorgen um fünf auf dem Platz. Wer nichts mitbringt, bringt Hunger mit.' });

export const BALLOON = Object.freeze({
  hedda: Object.freeze([
    'Euer Ballon hat vier Risse. Zwei Stück Stoff braucht ihr dafür. Fabius bringt welchen mit, am dritten, achten und zwölften Tag.',
    'Euer Ballon hat vier Risse. Ein Stück Stoff habt ihr, ein zweites braucht ihr noch. Fabius bringt welchen mit, am dritten, achten und zwölften Tag.',
  ]),
  fabius: 'Stoff für einen Ballon? Hintere Lade, 210 Münzen. Wer ein Schaf hat und einen Webstuhl, macht ihn sich selbst.',
  jorin: 'Für den Korb nehmt gerade Planken. Je drei reichen.',
});

const lines = (hello, daily, [spring, summer, autumn, winter], [rain, snow], chapters, after, story = null) => Object.freeze({
  hello, daily: Object.freeze(daily), seasons: Object.freeze({ spring, summer, autumn, winter }), rain, snow,
  chapters: Object.freeze(Object.fromEntries(CHAPTER_ORDER.map((id, i) => [id, chapters[i]]))), after: Object.freeze(after), story: story && Object.freeze(story),
});

const LINES = Object.freeze({
  hedda: lines('Da seid ihr ja.', [
    'Das Rathaus hat genau einen Schlüssel, und der steckt meistens. Wer hineinwill, soll hineinkönnen.',
    'Heute kamen vier Leute mit fünf Meinungen. Ich habe Tee gekocht, danach waren es noch zwei.',
    'Jemand hat den Marktplatz gefegt und will es nicht gewesen sein. Ich schreibe ins Protokoll: Es war sauber.',
    'Lindhain ist klein{, @|}. Wenn bei euch am Hof abends Licht brennt, reden wir morgens darüber. Freundlich, meistens.',
    'Ich halte keine langen Reden. Nach dem dritten Satz schaut Brannik zu seiner Esse, und dann weiß ich Bescheid.',
    'Ein Dorf hält zusammen, wenn jeder etwas hat, das der andere braucht. Und wenn alle wissen, wo die Leiter steht.',
  ], [
    'Im Frühling will jeder etwas streichen. Ich habe Farbe für zwei Türen und Anträge für neun.',
    'Im Sommer tagt der Rat im Schatten hinter dem Rathaus. Die Beschlüsse werden dort kürzer und besser.',
    'Drei Anträge für das Erntefest, und alle drei wollen denselben Tisch. Ich nehme jetzt den runden.',
    'Im Winter zähle ich abends die Schornsteine. Wenn alle rauchen, kann ich schlafen.',
  ], [
    'Bei Regen kommen die ehrlichen Anträge. Die anderen warten auf schönes Wetter.',
    'Ich habe den Weg zum Rathaus freigeschaufelt. Dann hat es noch einmal geschneit. Der Wille zählt.',
  ], [
    'Ihr habt den alten Hof genommen, obwohl ihr das Dach gesehen habt. Das habe ich mir gemerkt.',
    'Jorin pfeift wieder. Falsch, aber laut. Ich habe es ins Protokoll geschrieben.',
    'Ole hat mich gestern gegrüßt, bevor ich ihn gegrüßt habe. Was immer ihr am See getan habt: danke.',
    'Aus der Schmiede kam ein Schein wie am Mittag. Ich habe nachgesehen, ob es brennt. Es brannte nur richtig.',
    'Heute Nacht hat niemand die Läden zugemacht. Das gab es seit Jahren nicht.',
    'Die Glocke habe ich gar nicht geläutet. Die Leute standen von selbst auf dem Platz und sahen nach oben.',
  ], [
    'Seit der Baum leuchtet, sparen wir abends eine Laterne auf dem Platz. Ich habe sie trotzdem hängen lassen.',
    'Neulich fragte ein Fremder, wer hier das Sagen hat. Ich habe auf den Baum gezeigt. Das hat ihm gereicht.',
  ], {
    chapter: 'finale', steps: Object.freeze(['start', 'ballon']),
    before: 'Euer Ballon steht auf der Wiese. Vier Risse, ein kaputter Korb. Ihr wollt trotzdem hinauf, oder?',
    during: 'Zwei Stoff, sechs Planken. Bei Rissen fragt Fabius, bei Knoten Ole. Bei Höhenangst nicht mich.',
  }),
  brannik: lines('Vorsicht, heiß.', [
    'Erst der Hammer, dann die Worte. Meistens reicht der Hammer.',
    'Selma wollte einen geraden Nagel. Alle meine Nägel sind gerade. Das Holz ist krumm.',
    'Ein guter Griff ist der, den man nach einer Stunde vergessen hat.',
    'Kohle, Eisen, Wasser, Geduld. Das Letzte geht mir zuerst aus.',
    'Pim wollte ein Schwert. Er hat jetzt eine sehr gute Suppenkelle.',
    'Wenn ein Scharnier quietscht, holt mich. Wenn zwei quietschen, unterhalten sie sich.',
  ], [
    'Im Frühling kommen die Hacken. Alle auf einmal, und alle sollen gestern fertig sein.',
    'Im Sommer schmiede ich vor Sonnenaufgang. Danach ist es drinnen so heiß wie draußen, nur lauter.',
    'Im Herbst schleife ich Sicheln. Achtzehn bis jetzt. Eine gehört keinem.',
    'Im Winter kommen alle zur Esse und behaupten, sie hätten eine Frage.',
  ], [
    'Regen ist gut für den Löschtrog. Für mein Dach weniger.',
    'Bei Schnee hört man den Hammer bis zu eurem Hof. Sagt Hedda. Ich höre nur den Hammer.',
  ], [
    'Der Korb von eurem Ballon hatte schlechte Nägel{, @|}. Ich sage es nur.',
    'Jorin pfeift wieder. Ich schlage jetzt im Takt. Er weiß es nicht.',
    'Eine Glocke unter Wasser. Guter Guss, wenn sie nach all den Jahren noch klingt.',
    'Seht euch die Flamme an. Weiß im Kern. So hat sie zuletzt bei meinem Vater gebrannt.',
    'Früher habe ich nachts den Riegel zweimal geprüft. Gestern habe ich ihn nur geölt.',
    'Das Licht kam durch den Boden der Schmiede. Ich habe die Esse ausgemacht. Aus Respekt.',
  ], [
    'Ich habe versucht, so ein Licht zu schmieden. Geht nicht. Das macht mich zufrieden.',
    'Der Baum brennt ohne Kohle. Ich schaue jeden Abend hin und lerne nichts.',
  ], {
    chapter: 'kammgebirge',
    before: 'Das Feuer frisst Kohle und gibt nichts her. Mit Glimmererz brannte die Esse früher zwei Winter lang.',
    during: 'Die Tiefmine hat ein Gatter. Eine Hand hält, eine geht. So war es immer.',
    home: 'Legt mir das Erz auf die Esse, ihr beide zusammen. Ich halte so lange den Balg.',
  }),
  lotte: lines('Kommt rein, hier ist es warm.', [
    'Nicht an der Tür stehen bleiben, da zieht es! Rein oder raus, und wenn raus, dann mit einem Brötchen.',
    'Um vier stehe ich auf, um fünf bin ich nett. Dazwischen fragt mich bitte niemand etwas.',
    'Kneten ist wie Schimpfen, nur dass am Ende alle satt sind.',
    'Mehl auf der Nase? Das gehört da hin. Das ist mein Berufszeichen.',
    'Ich habe drei Brötchen zu viel gebacken. Absichtlich. Esst{, @|}, bevor Pim kommt!',
    'Wer sagt, altes Brot taugt nichts, kennt meine Knödel nicht. Gerda tut so, als wären es ihre.',
  ], [
    'Im Frühling will jeder etwas mit Kräutern. Rosweth bringt mir welche und erzählt zu jedem Blatt die Familie.',
    'Im Sommer backe ich nachts bei offener Tür. Wenn ihr es bis zum Hof riecht: Das war Absicht.',
    'Neues Korn, neuer Teig, neue Launen. Im Herbst muss ich mit dem Mehl erst wieder warm werden.',
    'Im Winter ist die Backstube das beliebteste Haus im Dorf. Alle kommen nur kurz. Alle bleiben.',
  ], [
    'Bei Regen geht der Teig langsamer. Ich auch.',
    'Es schneit, und mein Sauerteig schmollt. Stellt euch an den Ofen, ihr seht auch so aus!',
  ], [
    'Ihr seid die mit dem Ballon! Ich hatte Mehl in den Augen und dachte, der Mond fällt runter.',
    'Auf meinem Fensterbrett sitzen wieder Spatzen und verlangen Krümel. Endlich kommandiert hier noch jemand!',
    'Ole hat ein ganzes Brot gekauft statt ein halbes. Er sagt, vielleicht kommt ja Besuch. Ole!',
    'In der Schmiede brennt es so hell, dass ich nachts ohne Kerze knete. Verratet Brannik nicht, dass ich das mag.',
    'Ich bin heute früh im Dunkeln zum Mehlschuppen gegangen. Ohne Laterne und ohne zu rennen. Stellt euch das vor!',
    'Ich habe das ganze Leuchten gesehen, und mir ist ein Blech verbrannt. Das erste seit neun Jahren. Das war es wert.',
  ], [
    'Von weit her kommen sie, um den Baum zu sehen. Und dann stehen sie bei mir, weil Staunen hungrig macht.',
    'Abends reicht das Licht vom Baum bis auf mein Schneidebrett. Ich schneide jetzt gerader, sagen alle.',
  ]),
  ole: lines('Hm. Morgen.', [
    'Setzt euch. Oder steht. Nur nicht so laut.',
    'Ich habe heute nichts gefangen. War ein guter Tag.',
    'Die großen Fische kenne ich alle. Einer kennt mich auch.',
    'Pim hat gefragt, was ich denke, wenn ich so schaue. Nichts. Das dauert eben.',
    'Ein Knoten hält, wenn man ihn nicht zweimal ansehen will.',
    'Gerda fragt immer, wann ich komme. Wenn der See glatt ist. Oder wenn es Suppe gibt.',
  ], [
    'Im Frühling steigt das Wasser eine Handbreit. Ich rücke dann den Hocker. Mehr ist nicht.',
    'Mittags beißt nichts. Da sitzen die Fische im Schatten und reden über mich.',
    'Im Herbst treiben Blätter auf dem See. Von unten sieht das aus wie Boote, denke ich mir.',
    'Im Winter ist der See leiser als ich. Das schafft sonst keiner.',
  ], [
    'Regen. Die Fische merken es nicht. Ich schon.',
    'Schnee auf dem Steg. Da sieht man, wer da war. Heute ein Reiher und ich.',
  ], [
    'Euer Ballon flog über meinen Steg. Ganz leise. Und dann nicht mehr.',
    'Gestern saß ein Eisvogel auf meiner Rute. Ich habe die Hand nicht bewegt. Zwei Stunden lang.',
    'Gestern klang die Glocke, als wäre jemand nach Hause gekommen. Danke, ihr zwei.',
    'Im Berg wart ihr? Ich gehe nirgends hin, wo man das Wasser nicht sieht.',
    'Der Nebel ist einfach gegangen. Ich konnte das andere Ufer sehen. Es ist noch da.',
    'Der See war hell in der Nacht. Von unten. Ich habe die Angel eingeholt und nur geschaut.',
  ], [
    'Seit es leuchtet, beißen sie nachts. Ich schlafe jetzt mittags. Geht auch.',
    'Man sieht jetzt bis auf den Grund. Ich schaue nicht jedes Mal hin. Aber oft.',
  ], {
    chapter: 'spiegelsee',
    before: 'Unter dem See läutet es. Ich fische hier seit vierzig Jahren, und Fische läuten nicht.',
    during: 'Mein Steg führt bis über das alte Dorf. Geht langsam. Das Wasser hört zu.',
  }),
  mira: lines('Moment, nur noch diese Zeile.', [
    'Ich habe heute ein Wort entziffert. Es heißt „gemeinsam“. Oder „Suppe“. Ich prüfe das.',
    'Zwei Quellen widersprechen sich. Das ist kein Problem, das ist ein schöner Nachmittag.',
    'Ich ordne das Archiv nach Fundort. Vorher war es nach Farbe geordnet. Das war eine schwere Zeit.',
    'Jeder Former-Stein hat eine glatte Stelle. Ich glaube, dort lag eine Hand. Ich habe meine einmal daraufgelegt.',
    'Genau genommen ist dieses Regal seit elf Jahren vorläufig.',
    'Wenn ich mich verlese, steht da manchmal etwas Besseres. Ich schreibe beides auf{, @|}.',
  ], [
    'Im Frühling trocknet die Tinte endlich wieder, bevor ich mit dem Ärmel darüberfahre. Meistens.',
    'Im Sommer lese ich auf der Treppe vor dem Archiv. Die Steine sind warm, und niemand verlangt eine Fußnote.',
    'Im Herbst presse ich Blätter zwischen den Akten. Für die Forschung. Und weil sie hübsch sind.',
    'Im Winter schreibe ich mit Handschuhen ohne Fingerspitzen. Selma hat sie zugeschnitten. Sie sind sehr genau.',
  ], [
    'Bei Regen stelle ich drei Schüsseln ins Archiv. Ich weiß inzwischen genau, wohin. Das nennt man Erfahrung.',
    'Im Schnee sieht man Spuren, die sonst niemand bemerkt. Ich folge ihnen manchmal bis zum Frühstück.',
  ], [
    'Ihr tragt zwei Hälften eines Steins. Davon habe ich gelesen. Eine Fußnote, neun Wörter. Und jetzt steht ihr hier.',
    'Der Wächter hat mit euch gesprochen? Wörtlich? Bitte sagt es langsam noch einmal.',
    'Ein ganzes Dorf unter dem See, und in meinen Akten steht: „verzogen“. Das werde ich berichtigen.',
    'Der Steinwächter hat hundert Winter gewartet? Dann stimmt meine Zeittafel nicht. Zum Glück. Sie war sehr traurig.',
    'Ich habe einen Satz ergänzt: Sie kam zurück. Es ist mein liebster in der ganzen Abschrift.',
    'Ich wollte das Leuchten beschreiben. Auf dem Blatt steht nur: „Ja.“ Ich lasse es so.',
  ], [
    'Die Nächte sind jetzt so hell, dass ich mit dem Lesen nicht nachkomme. So muss Glück aussehen, dachte ich gestern.',
    'In der Chronik fehlt noch das Ende. Ich glaube inzwischen, es gibt keins{, @|}.',
  ], {
    chapter: 'daemmermoor',
    before: 'Auf drei Steinen steht derselbe Name, und immer daneben: Sie ging in den Nebel und kam nicht zurück.',
    during: 'Wenn die Schatten von ihr kommen, dann sind sie nicht böse. Dann suchen sie auch nur.',
  }),
  pim: lines('{@! |}Schnell, ich bin eigentlich gar nicht hier!', [
    'Ich habe einen Stock gefunden, der aussieht wie ein kleinerer Stock! Wollt ihr ihn sehen?',
    'Von meinem Bett bis zum Südtor sind es zweihundertelf Schritte. Rückwärts sind es mehr!',
    'Einmal hat Ole ganz lange nichts gesagt. Ich habe gezählt! Aber dann musste ich los.',
    'Ich übe Unsichtbarsein. Eben hat Lotte mich nicht gesehen. Oder sie hatte zu tun.',
    'Hinter dem Zaun wohnt ein Käfer. Er heißt Brannik. Aber das darf Brannik nicht wissen!',
    'Wenn ich groß bin, werde ich Händler. Oder Förster. Oder Ballon!',
  ], [
    'Ich habe elf Schnecken gezählt. Zwölf, aber eine war ein Stein.',
    'Barfuß bin ich viel schneller! Hedda sagt, auf dem Platz wird nicht gerannt. Also renne ich neben dem Platz.',
    'Ich habe einen Laubhaufen gebaut, der höher ist als ich! Dann bin ich gesprungen. Jetzt baue ich ihn noch mal.',
    'Mein Atem macht Wolken! Ich übe schon mal, wie man da durchfliegt.',
  ], [
    'Die Pfütze am Tor ist knietief. Ich habe es zweimal gemessen, einmal pro Stiefel!',
    'Ich habe euch aus Schnee gebaut! Ihr steht hinter dem Rathaus. Ein Kopf ist leider schon weggerollt.',
  ], [
    'Ihr seid abgestürzt und steht einfach wieder auf! Das ist das Beste, was hier je passiert ist. Macht ihr es noch mal?',
    'Im Altwald wohnt ein Riese aus Wurzeln, und ihr habt mit ihm geredet? Hat er Zähne? Oder Blätter?',
    'Unter dem See stehen Häuser! Wohnen da jetzt Fische? Haben die Betten?',
    'Ist es da unten so dunkel, dass man die eigene Hand nicht sieht? Und habt ihr nachgeschaut?',
    'Ich habe gar keine Angst mehr vor dem Nebel. Hatte ich auch nie. Aber jetzt noch weniger!',
    'Ich durfte wach bleiben, und dann war überall Licht, und dann bin ich doch eingeschlafen. Aber erst danach!',
  ], [
    'Ich kann jetzt nachts im Bett lesen, ohne Kerze! Also, ich schaue die Bilder an.',
    'Wenn ich groß bin, klettere ich bis in die Krone. Ich habe schon angefangen, groß zu werden!',
  ]),
  rosweth: lines('Nicht auf die Keimlinge treten.', [
    'Der Thymian ist heute beleidigt. Ich habe den Rosmarin zuerst gegossen.',
    'Unkraut sagt man nur, solange man den Namen nicht kennt.',
    'Morgens gehe ich alle Reihen ab und sage Guten Morgen. Den Bohnen sage ich es zweimal, die sind schüchtern.',
    'Manche Samen warten jahrelang. Drängeln hilft nicht. Sich danebensetzen manchmal schon.',
    'Die Schnecken bekommen das Beet hinten links. Sie halten sich nicht immer daran, aber wir reden darüber.',
    'Erde unter den Nägeln geht bis zum Abendessen wieder ab. Oder bis zum nächsten.',
  ], [
    'Im Frühling stehen sie alle auf einmal auf und haben Hunger. Wie Kinder, nur grüner.',
    'In der Mittagshitze lassen die Kürbisse die Blätter hängen. Das ist kein Kummer, nur ein Schläfchen.',
    'Ich lasse ein paar Blüten stehen, bis sie Samen tragen. Verblüht sehen sie so würdig aus.',
    'Im Winter sortiere ich die Samentütchen. Wie Briefe von Leuten, die im Frühjahr zu Besuch kommen.',
  ], [
    'Hört ihr, wie es trinkt? Bei so einem Regen lasse ich die Kanne stehen und höre nur zu.',
    'Unter dem Schnee ist es wärmer, als man denkt. Meine Beete schlafen gut.',
  ], [
    'Der alte Hof hat wieder Menschen. Die Kamille am Weg hat es vor mir gemerkt und sich aufgerichtet.',
    'Im Altwald treibt Farn, wo jahrelang nur Moos war. Er hat auf etwas gewartet. Auf euch, glaube ich.',
    'Das Wasser im Graben läuft wieder ruhig. Meine Minze hat vor Freude gleich das Nachbarbeet besucht.',
    'Sogar die Erde fühlt sich leichter an, seit der Berg wieder atmet. Die Möhren wachsen gerader.',
    'Ein Licht, das man pflanzen kann. Ich habe es dreimal gelesen und bin dann in den Garten gegangen.',
    'Alles ist auf einmal aufgegangen, mitten in der Nacht. Ich stand im Nachthemd dazwischen und habe geweint. Gut geweint.',
  ], [
    'Die Pflanzen drehen sich nachts zum Baum wie tagsüber zur Sonne. Ich gönne ihnen beides.',
    'Seit dem Leuchten muss ich weniger trösten. Die Beete und die Leute.',
  ]),
  anselm: lines('Schön langsam, dann sind alle freundlich.', [
    'Die Bienen kennen inzwischen eure Schritte. Bei Pim gehen sie rein, bei euch bleiben sie sitzen.',
    'Ich wollte heute früher aufstehen. Dann habe ich es mir noch einmal überlegt. Gründlich.',
    'Eine Biene schafft im ganzen Leben nicht einmal einen Teelöffel Honig. Seitdem ich das weiß, lecke ich den Löffel ab.',
    'Neulich hat mich eine gestochen. Wir haben beide nicht hingesehen.',
    'Fabius wollte den Honig schneller haben. Ich habe es den Bienen ausgerichtet.',
    'Wer summt, kann nicht gleichzeitig schimpfen. Probiert es aus{, @ und &|}.',
  ], [
    'Im Frühling zähle ich die Bienen nicht. Ich höre hin. Heute klingt es nach genug.',
    'Im Sommer haben alle zu tun. Ich stehe daneben und bin im Weg. Das kann ich gut.',
    'Die Drohnen sind ausgezogen. Nicht ganz freiwillig. Im Herbst wird dort scharf gerechnet.',
    'Im Winter sitzen sie dicht beieinander und zittern sich warm. Kluge Tiere.',
  ], [
    'Bei Regen bleiben sie drin. Ich auch. Wir haben das nie besprochen.',
    'Schnee auf dem Stock hält warm. Ich klopfe nur das Flugloch frei. Ganz leise. Sie schlafen ja.',
  ], [
    'Als euer Ballon herunterkam, waren die Bienen kurz still. Dann haben sie weitergemacht. Ein gutes Zeichen.',
    'Die ersten Sammlerinnen fliegen wieder in den Wald. Der Honig wird dunkler, ihr werdet sehen.',
    'Am See ist wieder Ruhe im Wasser. Die Bienen trinken dort jetzt länger. Ich verstehe sie.',
    'Der Berg hat gebrummt, einen halben Ton tiefer als mein Stock. Jetzt summen beide dasselbe.',
    'Im Moor steht Heidekraut. Das wusste ich. Jetzt wissen es auch die Bienen.',
    'In der Nacht sind alle herausgekommen und haben in der Luft gestanden. Ich auch. Also, am Boden.',
  ], [
    'Manche fliegen jetzt auch abends. Ich habe ihnen gesagt, dass man Feierabend machen darf.',
    'Der Honig schimmert ein wenig im Glas. Ich verkaufe ihn nicht teurer. Nur langsamer.',
  ]),
  gerda: lines('Setzt euch, die Suppe ist gleich so weit.', [
    'Ihr seht aus, als hättet ihr heute nur etwas Kaltes gegessen. Ich frage nicht. Ich decke auf.',
    'Am Ecktisch wurde gestern etwas versprochen. Von wem, sage ich nicht. Aber ich habe zwei Kerzen hingestellt.',
    'Der Kupferkessel ist älter als das Wirtshaus. Erst war die Suppe da, dann kamen die Wände.',
    'Ich höre nie zu{, @|}. Ich stehe nur oft in der Nähe.',
    'Selma salzt nach, bevor sie probiert. Beim Essen lernt man die Leute kennen.',
    'Wer allein kommt, sitzt bei mir am Tresen. Wer zu zweit kommt, bekommt die Bank mit dem Kissen.',
  ], [
    'Die ersten Kräuter sind da. Im Topf riecht es nach Wiese, und alle kommen ganz zufällig vorbei.',
    'Im Sommer stelle ich die Bänke vor die Tür. Da erzählen die Leute mehr, weil sie denken, es hört keiner.',
    'Im Herbst wird der Topf größer. Fragt mich nicht, wie. Er weiß, wann er gebraucht wird.',
    'Im Winter bleiben alle länger sitzen. Ich lege ein Scheit nach und tue so, als hätte ich die Uhr nicht gehört.',
  ], [
    'Nasse Mäntel an den Haken, nasse Socken an den Herd. Mehr Regeln habe ich bei Regen nicht.',
    'Heute gibt es zwei Kellen für jeden. Fragt nicht, warum. Es schneit.',
  ], [
    'Zwei Fremde fallen vom Himmel, und Hedda gibt ihnen einen Hof. Das Dorf hatte tagelang kein anderes Thema.',
    'Jorin hat sich gestern zu den anderen gesetzt. Er sagt, ihm war nach Gesellschaft. Ich habe nur genickt.',
    'Ole hat gestern drei ganze Sätze am Stück gesagt. Was habt ihr mit dem See gemacht?',
    'Brannik hat meine Suppe gelobt. Mit einem Wort: „Heiß.“ So redet er nur, wenn er glücklich ist.',
    'Früher wollte im Dunkeln keiner allein nach Hause. Jetzt gehen sie einfach. Ich vermisse sie ein bisschen.',
    'Alle standen draußen, und die Suppe ist kalt geworden. Zum ersten Mal hat sich niemand beschwert. Ich auch nicht.',
  ], [
    'Das Fenster zum Baum ist jetzt der beste Platz im Haus. Ich vergebe ihn nach Kummer, nicht nach Reihenfolge.',
    'Fremde fragen mich nach {@ und &|euch}. Ich sage: Sie essen auf. Mehr müssen die nicht wissen.',
  ]),
  jorin: lines('Leise. Da oben sitzt eine.', [
    'Die Eiche am Dorfrand ist zweihundert Jahre alt. Sie hat es nicht eilig. Ich auch nicht.',
    'Ich pflanze nie einen Baum allein. Immer zwei. Einer redet sonst mit sich selbst.',
    'Ein guter Weg ist der, den auch das Reh nimmt.',
    'Mein Großvater hat den Schuppen gebaut. Das Dach flicke ich demnächst. Also in diesem Jahrzehnt.',
    'Holz merkt sich, wer es geschlagen hat. Also schlagt höflich.',
    'Wenn ihr einen Baum fällt, setzt einen. Die Rechnung geht dann in dreißig Jahren auf.',
  ], [
    'Die Buchen treiben aus. Eine Woche lang ist das Grün so hell, dass man leiser geht.',
    'Im Sommer steht der Wald still und wartet auf den Abend. Ich mache es genauso.',
    'Der Wald wirft gerade alles weg, was er nicht braucht. Ich sollte mal in meinen Schuppen gehen.',
    'Im Winter sieht man, wie ein Baum gebaut ist. Im Sommer ist er nur angezogen.',
  ], [
    'Regen. Gut. Das reicht den Wurzeln bis nächste Woche.',
    'Schnee drückt die jungen Äste. Ich gehe herum und schüttle ihnen die Hand.',
  ], [
    'Ihr habt beim Absturz eine Birke gestreift. Sie lebt. Ich war nachsehen.',
    'Heute früh hat mich eine Amsel geweckt. Ich habe nicht geschimpft. Das sagt alles.',
    'Am Ufer stehen die Erlen wieder richtig im Wasser. Die kannten das noch von früher.',
    'Unter dem Berg hat es aufgehört zu knirschen. Meine Kiefern am Hang stehen entspannter. Doch, das sieht man.',
    'Am Moorrand wächst eine Birke. Klein, schief. In vierzig Jahren sitzt da jemand drunter.',
    'Alle Linden haben heute Nacht ausgetrieben. Im Dunkeln, und ich stand daneben.',
  ], [
    'Die alte Linde treibt an einem Ast, den ich absägen wollte. Ich habe mich bei ihr entschuldigt.',
    'Früher habe ich in Jahren gerechnet. Seit der Baum leuchtet, traue ich mich an Jahrhunderte.',
  ], {
    chapter: 'altwald',
    before: 'Hört ihr das? Eben. Im Altwald singt seit drei Tagen kein Vogel mehr.',
    during: 'Der Schrein steht hinter der Schlucht. Mein Großvater ging nie allein hin. Ich gehe gar nicht.',
  }),
  selma: lines('Tretet nicht auf den Fluss, der ist noch nass.', [
    'Ich habe den Weg zu eurem Hof neu gezeichnet. Er ist breiter geworden, seit ihr ihn geht.',
    'Norden ist oben. Das ist keine Meinung.',
    'Haltet bitte mal das Ende vom Maßband. Nicht ziehen. Halten. Danke.',
    'Vom Rathaus zur Backstube sind es vierzig Schritte. Mit Brot in der Hand nur zweiunddreißig.',
    'Ich radiere selten. Meistens hat sich die Landschaft geirrt.',
    'Findet ihr etwas Neues, merkt euch drei Dinge: wo, wie weit, und wie man zurückkommt.',
  ], [
    'Im Frühling ändern die Bäche ihre Meinung. Ich gehe jeden ab und frage nach.',
    'Im Sommer messe ich Schatten. Um zwölf ist das Rathaus am ehrlichsten.',
    'Im Herbst sieht man durch die Hecken. Zwei Wege mehr als gedacht. Einer davon ist von Pim.',
    'Im Winter zeichne ich ins Reine. Dabei merke ich erst, wie weit ich im Sommer gelaufen bin.',
  ], [
    'Regen verwischt zuerst die Flüsse. Das ist wenigstens passend.',
    'Unter Schnee ist alles weiß. Das ist entweder ein Albtraum oder ein neues Blatt.',
  ], [
    'Eure Absturzstelle ist eingetragen. Ein kleines Kreuz und daneben das Wort „weich“. Stimmt das so?',
    'Auf meiner Karte stand am Altwald: „Brücke fehlt“. Ich habe das zweite Wort gestrichen. Sehr gern.',
    'Ein Dorf unter Wasser zeichne ich gestrichelt. Gestrichelt heißt: vorhanden, aber nicht zu Fuß.',
    'Eine ganze Halle unter dem Berg, und auf meiner Karte steht da: nichts. Das ist mir peinlich.',
    'Am Moor stand bei mir jahrelang: „Nicht hingehen“. Jetzt ist da ein Weg. Ich musste das Blatt wechseln.',
    'Für dieses Licht brauche ich eine eigene Farbe. Gelb ist es nicht. Ich mische noch.',
  ], [
    'Nachts sieht man jetzt alle Wege. Ich habe zwei gefunden, die ich selbst vergessen hatte.',
    'Der Leuchtbaum ist jetzt mein fester Punkt. Von dort aus stimmt alles andere.',
  ]),
  fabius: lines('Kundschaft! Oder Besuch? Beides ist mir recht.', [
    'Also, das war so: Am Pass stand eine Ziege und wollte Zoll. Ich habe mit Äpfeln bezahlt. Sie hat herausgegeben.',
    'Dieses Tuch hat eine Königin getragen. Oder ihre Nachbarin. Der Mann, der es mir gab, war da nicht ganz genau.',
    'Handeln heißt zuhören, bis der andere den Preis selbst sagt. Bei Brannik warte ich noch.',
    'Mein Wagen hat vier Räder aus vier Ländern. Deshalb fährt er nie ganz geradeaus.',
    'Die zweitbeste Suppe der Welt gibt es bei Gerda. Die beste ist der Nachschlag.',
    'In jedem Dorf erzähle ich vom nächsten. So bin ich überall willkommen.',
  ], [
    'Im Frühling ist der Pass noch halb zu. Ich erzähle immer, ich hätte ihn freigeschaufelt. Es war die Sonne.',
    'Im Sommer fahre ich nachts. Es ist kühler, und die Sterne feilschen nicht.',
    'Im Herbst kaufen alle, als käme der Winter zum ersten Mal. Ich sage nichts. Ich packe nur ein.',
    'Im Winter hänge ich Glöckchen an den Wagen. Dann freuen sich die Leute, bevor sie meine Preise hören.',
  ], [
    'Bei Regen verkaufe ich am besten. Die Leute bleiben unter meiner Plane stehen und schämen sich.',
    'Zwei Tage habe ich durch den Schnee gebraucht. In der Geschichte sind es fünf und ein Wolf.',
  ], [
    'Drei Dörfer weiter erzählt man schon von eurem Absturz. Bei mir seid ihr dreimal so hoch gewesen. Gern geschehen{, @|}.',
    'Am Altwald musste ich anhalten, so laut war es. Vogelgesang, ganz umsonst! Was für ein Angebot!',
    'Eine Glocke, die unter Wasser läutet? Drüben bekommt man dafür ein Abendessen. Ich hatte schon zwei.',
    'Ein Wächter, der einen ganzen Berg festhält! Ich erzähle es genau so, wie es war. Er wird nur jedes Mal größer.',
    'Durchs Moor spare ich einen halben Tag. Früher habe ich dort aus Angst gepfiffen. Jetzt pfeife ich, weil es schön hallt.',
    'Drüben hinter dem Pass glaubt mir keiner. Also habe ich angefangen, Eintritt zu nehmen. War ein Scherz.',
  ], [
    'Früher musste ich Lindhain auf der Karte zeigen. Heute zeigen die Leute es mir.',
    'Ein Wunder kann man nicht verkaufen. Ich habe es versucht. Die Leute kommen lieber selbst.',
  ]),
});

export const linesOf = (personId) => (Object.hasOwn(LINES, personId) ? LINES[personId] : null);
