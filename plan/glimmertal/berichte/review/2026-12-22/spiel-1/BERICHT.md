# Durchlauf 1 · Geschichte, mit Kämpfen (SP1)

*(Gesamturteil folgt am Ende des Durchlaufs)*

## Befunde

### SP1-01 · Das Spiel erklärt nirgends, wie man es bedient
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** erste Sekunden einer neuen Welt. `ui/input.js:45-58` (Belegung), Menü (Esc), Tagebuch, Startmenü: keine Seite nennt sie. Nur der Baumeister hat eine Hilfezeile (`builder/editor.js:224`).
- **Was passiert:** Zwei Neulinge stehen vor dem Hofhaus und erfahren nicht, wie man läuft, springt, die Kamera wechselt (V), das Inventar öffnet (E), Gesten (G), Foto (P), Vorschläge (F/R) oder den Faden (T) benutzt. Auf dem Bildschirm stehen nur „J“ und später „Q“. „Hilfe → Tastaturkürzel“ in der Menüleiste zeigt nur fableOS-Kürzel.
- **Beleg:** nachgestellt, `bilder/01-start-ohne-steuerung.jpg`
- **Vorschlag:** Beim ersten Betreten eine Steuerungskarte zeigen und sie im Esc-Menü als „Steuerung“ dauerhaft anbieten.

### SP1-02 · In der Geschichte nennt niemand die Taste für den Glimmerfaden
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** Altwald, Schritt 3 „Der Schrein der Former“. `play.js:1348` schaltet die Bedienung neben dem Schritt in Geschichtswelten ab (`control: null`), obwohl `ui/hud.js:1172-1180` genau dafür Tastenmarken (T, Q) mitbringt und die Hofprobe sie zeigt.
- **Was passiert:** „Richtet den Glimmerfaden auf den Boden am Tor.“ Wir probieren Q (öffnet „Von Hand herstellen“), Klick (baut Boden ab), Tagebuch (keine Taste). Das Kapitel geht ohne Raten oder Nachschlagen nicht weiter. Hier mussten wir in den Code sehen.
- **Beleg:** nachgestellt, am Code belegt
- **Vorschlag:** Bei Schritten mit `threadAtMark`/`threadOn` die Marke „T Faden“ auch in Geschichtswelten zeigen und im Tagebuch bei „Gaben“ die Taste nennen.

### SP1-03 · Wer beim Wächter zweimal schlägt, liest „Noch nicht so weit – schau morgen wieder.“
- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `ui/hud.js:142` (allgemeiner Satz für `not_ready`), kein Eintrag `story.strike` in `ACTION_REASONS`; `sim/story.js:729`. Der richtige Satz „Die andere Figur ist am Zug.“ steht nur bei offenem Tagebuch bereit (`play.js:672`).
- **Was passiert:** Im Wächterkampf muss abwechselnd geschlagen werden. Schlägt dieselbe Figur zweimal, schickt das Spiel die beiden mit einem Satz aus der Landwirtschaft auf den nächsten Tag. Wer das glaubt, bricht den Kampf ab.
- **Beleg:** nachgestellt, `bilder/02-schau-morgen-wieder.jpg`
- **Vorschlag:** `ACTION_REASONS['story.strike']` mit eigenen Sätzen für `not_ready` („Jetzt ist die andere dran.“) und `out_of_reach`.

### SP1-04 · „Zu weit weg.“, obwohl man genau richtig steht (gemeint ist die Mitspielerin)
- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `sim/story.js:714` und `:726` prüfen beide Figuren (`available(ctx, ids, …)`), gemeldet wird der allgemeine Satz `out_of_reach`.
- **Was passiert:** (a) A steht zwei Blöcke vor dem Wurzelwächter, der Hinweis sagt „Linksklick Schlagen“, die Antwort lautet „Zu weit weg.“ Gemeint ist B, die sechs Blöcke dahinter wartet. (b) Dämmermoor, zwei Lichter: A bestätigt ihr Licht und geht B entgegen. B steht an ihrem Licht und bestätigt, Antwort „Zu weit weg.“ Bs Tagebuch zeigt dabei für A weiter „Erste Station“, also erledigt. Nichts weist darauf hin, dass A zurückmuss. Hier standen wir wirklich ratlos.
- **Beleg:** nachgestellt, `bilder/03-zu-weit-weg-vor-der-nase.jpg`, `bilder/16-station-zu-weit-weg.jpg`
- **Vorschlag:** Eigene Meldung „Deine Mitspielerin muss auch an ihrem Platz stehen“ und die Zustimmung im Tagebuch als „bestätigt, aber nicht mehr am Platz“ zeigen (oder verfallen lassen).

### SP1-05 · Der Prolog wird weggeklickt, nicht erlebt
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** `content/chapters/prolog.js`, erste Minute jeder neuen Welt.
- **Was passiert:** Die Karte erzählt von Ballonabsturz, Heddas Angebot und der ersten Nacht, in der der Glimmstein zerspringt. Auf dem Bildschirm stehen zwei Figuren in der Morgensonne vor einem intakten Haus. Kein Ballon, keine Hedda, kein Stein, keine Nacht. Man drückt zweimal „Zustimmen“ und besitzt um 7:19 Uhr den Glimmerfaden, ohne einen Schritt gegangen zu sein. Hedda erwähnt später mit keinem Wort, dass sie uns einen Hof gibt.
- **Beleg:** nachgestellt, `bilder/05-glimmstein-am-morgen.jpg`
- **Vorschlag:** Mindestens: Beginn am Ballon, Hedda steht dort und spricht den Schritt, der Bruch des Steins verlangt Nacht und bekommt eine kleine Szene.

### SP1-06 · Bei offenem Menü läuft die Figur weiter, Q öffnet Tafeln dahinter, und Esc schließt das Menü nicht
- **Schwere:** hoch · **Art:** technisch
- **Fundstelle:** `play.js:362` (`viewOpen` kennt das Spielmenü nicht), `play.js:1000`, `session.js:678-679` (`gameMenu` kehrt sofort zurück, wenn es schon offen ist).
- **Was passiert:** Esc öffnet das Menü. Noch einmal Esc: nichts, man muss „Weiter“ anklicken. Drückt man in dem Glauben, wieder im Spiel zu sein, W, läuft die Figur hinter dem Menü los. Q spricht dabei Leute an, die Dorftafel öffnet sich unter dem Menü und ist nicht bedienbar. Auch Zifferntasten wirken. In der Wildnis kann man so in Schatten oder in eine Schlucht laufen.
- **Beleg:** nachgestellt (Folge: Esc, W 0,7 s, Position ändert sich um 2,6 Blöcke, Q öffnet „Selma“ unter dem Menü), am Code belegt, `bilder/18-menue-und-tafel-zugleich.jpg`
- **Vorschlag:** Esc bei offenem Menü schließt es, solange es offen ist nimmt `play` keine Eingaben an.

### SP1-07 · Die Mitspielerin merkt nicht, dass die andere zugestimmt hat
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** jeder Kapitelschritt mit Zustimmung (fast alle).
- **Was passiert:** A drückt „Zustimmen“. Auf Bs Bildschirm ändert sich nichts, weder Meldung noch Ton im Schriftbild noch eine Marke an der Schrittkarte. Ohne Sprachverbindung wartet eine auf die andere.
- **Beleg:** nachgestellt
- **Vorschlag:** Kurzmeldung „… wartet auf deine Zustimmung (J)“ und ein Punkt am Tagebuchknopf.

### SP1-08 · Wächterkämpfe: zwei Klicks, keine Gegenwehr, und der Text gehört zum Rätsel
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `content/chapters/altwald.js`, Schritt „waechter“ (`hits: 2`).
- **Was passiert:** Der Wurzelwächter erscheint eindrucksvoll im Tor. Dann schlägt jede einmal, mit einem Brett in der Hand, und er ist weg. Er bewegt sich nicht und kostet keinen Mut. Der Schleusenwächter am Spiegelsee ebenso: Beide klicken gleichzeitig, vorbei. Die Texte gehören zum Rätsel der friedlichen Fassung. Der Schleusenwächter fragt „Wie schützt ihr das Dorf bei Hochwasser?“, beantworten kann man das mit Kämpfen nicht, nur zuschlagen.
- **Beleg:** nachgestellt, `bilder/04-wurzelwaechter.jpg`
- **Vorschlag:** Mehr Treffer, ein angekündigter Schlag zum Ausweichen, eigener Text für den Kampf.

### SP1-09 · „Nehmt die Hebel“: In der Welt gibt es keinen Hebel, bedient wird im Tagebuch
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** Spiegelsee, Schritt 2 „Die Schleuse am Spiegelsee“, ebenso alle Schritte mit Zustimmung; `ui/journal.js` (Knöpfe `mark`, `partnerMark`).
- **Was passiert:** Wir teilen uns auf und stehen am leuchtenden Ziel. Dort steht ein Fass mit Laterne, kein Hebel. Q öffnet „Von Hand herstellen“, Klicken baut den Kies ab. Bedient wird der Hebel im Tagebuch über „Erste Station bedienen · -6 / 20 / 44“. Welche der beiden die eigene ist, muss man an den Koordinaten erraten, die falsche antwortet „Zu weit weg.“ Damit findet die Geschichte in einem Menü statt und nicht in der Welt.
- **Beleg:** nachgestellt, `bilder/07-kein-hebel.jpg`
- **Vorschlag:** Am Zielpunkt Q als „Hebel ziehen“, „Zustimmen“, „Wächter ansprechen“ anbieten (dieselbe Aktion wie der Tagebuchknopf). Im Tagebuch nur die Station anbieten, an der man steht.

### SP1-10 · Q ins Leere öffnet immer das große Herstellen-Fenster
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** überall, wo Q kein Ziel hat (Beet knapp verfehlt, Story-Ziel, Schrein).
- **Was passiert:** Q ist die Taste, die man als Neuling überall ausprobiert. Verfehlt man das Beet um eine Kante, springt ein bildfüllendes Fenster auf und unterbricht. Beim Hacken einer Reihe passiert das ständig.
- **Beleg:** nachgestellt
- **Vorschlag:** Herstellen von Hand auf eine eigene Taste oder ins Inventar legen, Q ohne Ziel still lassen.

### SP1-11 · Neue Gaben kommen ohne ein Wort (außer dem Formstab)
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `play.js:309` meldet nur den Formstab. Wasserform am Ende des Spiegelsees: keine Meldung.
- **Was passiert:** Man stimmt zu, die nächste Kapitelkarte erscheint, und dass man die Wasserform jetzt hat und wo man sie findet, erfährt man nur beim Stöbern im Tagebuch. Genauso still werden im Figuren-Editor Blattkranz, Muschelkette, Grubenlampe und Moorlicht freigeschaltet (erst an Tag 3 zufällig gesehen).
- **Beleg:** nachgestellt, am Code belegt
- **Vorschlag:** Dieselbe Meldung für alle Gaben, dazu ein kurzer Kapitelabschluss („Was der See vergisst · geschafft“).

### SP1-12 · Am Weltrand schweben Tannenspitzen ohne Stamm
- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** Randreihe z = 95, zum Beispiel 8/36/95 und -32/42/95 (Welt „Fliederhof“). Der Baum steht bei z = 96 außerhalb der Welt, nur seine Randblätter werden gesetzt.
- **Was passiert:** Vom Spiegelsee aus hängen mehrere grüne Klumpen frei am Himmel.
- **Beleg:** nachgestellt, `bilder/06-schwebende-tannen.jpg`
- **Vorschlag:** Bäume nur pflanzen, wenn Stamm und Krone ganz in der Welt liegen.

### SP1-13 · Eine Gefallene steht im Bild aufrecht
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** Kampf im Altwald, Sicht der Mitspielerin.
- **Was passiert:** B liest „Die andere ist gefallen“, sieht A aber unverändert mit Stab dastehen. Im Dunkeln zwischen mehreren Figuren ist nicht zu erkennen, wem man helfen soll.
- **Beleg:** nachgestellt, `bilder/11-gefallen-steht-aufrecht.jpg`
- **Vorschlag:** Die vorhandene Liegehaltung vom Schlafen (oder Sitzen) verwenden.

### SP1-14 · Vier Kapitel in anderthalb Spieltagen: Die Geschichte ist nach zwanzig Minuten fast vorbei
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** Altwald, Spiegelsee, Kammgebirge, Dämmermoor (`content/chapters/*.js`).
- **Was passiert:** Von der Landung bis zur Lichtsaat brauchten wir vom 1. Frühling 6:00 bis zum 2. Frühling 16:00, mit Umwegen durchs Dorf, einer durchwachten Nacht und Schlaf. Jedes Kapitel besteht aus fünf kurzen Schritten auf wenigen Metern: hingehen, zweimal „Zustimmen“, zwei Schläge, Gabe annehmen. Kein Schritt verlangt einen Gegenstand vom Hof, einen anderen Tag, eine Unterhaltung oder den Einsatz der gerade erhaltenen Gabe. Die ersten Möhren waren noch nicht reif, da stand schon der Ballon bereit.
- **Beleg:** nachgestellt (Zeiten im Spieltagebuch)
- **Vorschlag:** Je Kapitel mindestens einen Schritt, der Hof, Dorf oder die neue Gabe braucht (Brücke mit dem Formstab selbst bauen, Becken mit der Wasserform füllen), und einen, der bis zum nächsten Morgen dauert.

### SP1-15 · Die Leute, die uns losschicken, wissen nichts davon
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** Kapitelkarten „Branniks Auftrag“, „Oles Nachricht“, „Hedda bietet euch den alten Hof an“ gegenüber den Gesprächen im Dorf.
- **Was passiert:** Die Karte sagt „Brannik braucht Glimmererz für seine Schmiede“. Wir gehen zu Brannik: Er spricht über Klingen und will zwei Kupferbarren. Ole erwähnt weder Glocken noch versunkenes Dorf. Nach vier geretteten Landstrichen sagt niemand Danke. Die Geschichte findet nur auf der Karte oben links statt.
- **Beleg:** nachgestellt (Gesprächstexte im Spieltagebuch, Tag 2)
- **Vorschlag:** Je Kapitel zwei, drei Sätze für die beteiligte Person (vorher, währenddessen, danach), die beim Ansprechen Vorrang vor den Alltagssätzen haben.

### SP1-16 · „Reden“ wiederholt nur den Satz, der schon dasteht
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** Dorftafel, alle elf Personen.
- **Was passiert:** Q zeigt die Person mit einem Satz. „Reden“ zeigt denselben Satz noch einmal und erhöht still den Ruf. Es wirkt wie ein kaputter Knopf.
- **Beleg:** nachgestellt (Hedda Tag 1, Ole Tag 2)
- **Vorschlag:** Beim Ansprechen kurz grüßen, auf „Reden“ einen anderen Satz bringen, danach den Knopf als „heute schon geredet“ zeigen.

### SP1-17 · Der Steinruf antwortet mit Sätzen über Beete
- **Schwere:** niedrig · **Art:** technisch
- **Fundstelle:** `sim/building.js:224` (`not_tillable`) mit dem allgemeinen Satz aus `ui/hud.js`.
- **Was passiert:** Rechtsklick mit Steinruf auf einen ungeeigneten Block meldet „Hier geht kein Beet – such freies Gras ohne etwas darauf.“
- **Beleg:** nachgestellt
- **Vorschlag:** Eigene Sätze für die Gaben in `ACTION_REASONS`.

### SP1-18 · In engen Räumen füllt die andere Figur das ganze Bild
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** Tiefmine, Treppe; Moorwächterin im Tor. Schulterkamera.
- **Was passiert:** Stehen beide dicht beieinander, ist die Kamera im Kopf der anderen. As Bild war fast ganz einfarbig orange. Die Ichsicht (V) hilft, davon weiß aber niemand etwas (SP1-01).
- **Beleg:** nachgestellt, `bilder/13-kamera-im-kopf.jpg`, `bilder/17-moorwaechterin.jpg`
- **Vorschlag:** Die andere Figur ausblenden, wenn die Kamera näher als etwa ein Block an ihr ist.

### SP1-19 · Das Finale verlangt zwei Stoff und sagt nicht, woher
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** `content/chapters/finale.js:44-52`, Schritt 2 von 9 „Flicken für Hülle und Korb“.
- **Was passiert:** Nach vier Kapiteln, die nichts verlangt haben, steht plötzlich eine Preisschranke. Die Karte nennt keine Quelle, Zustimmen ohne Stoff wiederholt nur den Kartentext, im Dorf erwähnt ihn niemand. Tatsächlich gibt es ihn bei Fabius (nur am 3., 8. und 12. einer Jahreszeit, 210 Münzen das Stück, also 420), am Webstuhl aus Wolle (Schaf 400 Münzen) oder zufällig in einer Truhe. Ein Paar, das der Geschichte gefolgt ist, hat an Tag 3 rund 100 Münzen. Das bedeutet mehrere Spieltage Sparen ohne zu wissen, wofür.
- **Beleg:** nachgestellt (acht Leute befragt, danach in `FABIUS_DAYS` nachgesehen). Der offene Punkt im Plan sagt nur, dass dieser Weg nicht gespielt wurde.
- **Vorschlag:** Die Quelle in Kartentext und bei Hedda nennen („Fabius bringt am 8. Stoff mit, oder webt ihn aus Wolle“). Stoff schon im Kammgebirge ankündigen oder den Preis deutlich senken.

### SP1-20 · Das Tagebuch schreibt „Du“ und „Andere Figur“, obwohl beide Namen haben
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** Tagebuch, Zustimmungsliste des Kapitels.
- **Was passiert:** Über den Köpfen und in den Dorfsätzen stehen „Tilda“ und „Runa“, die Zustimmung zeigt „Andere Figur“. Das klingt technisch.
- **Beleg:** nachgestellt
- **Vorschlag:** Den gesetzten Namen verwenden.

### SP1-21 · Der Figuren-Editor wird nie angeboten
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** Esc-Menü; Start einer neuen Welt.
- **Was passiert:** Aussehen und Name sind eine der schönsten Sachen im Spiel, wir haben sie erst am dritten Tag zufällig gefunden. Vorher liefen zwei namenlose Standardfiguren durch die ganze Geschichte.
- **Beleg:** nachgestellt
- **Vorschlag:** Beim ersten Betreten einer Welt den Editor öffnen (überspringbar).
