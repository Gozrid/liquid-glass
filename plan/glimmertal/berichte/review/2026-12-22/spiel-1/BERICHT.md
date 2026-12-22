# Durchlauf 1 · Geschichte, mit Kämpfen (SP1)

**Gesamturteil.** Glimmertal lässt sich zu zweit von der Installation bis zum Abspann und ins Folgejahr durchspielen, ohne Absturz, ohne verlorenen Fortschritt und ohne echte Blockade. Die Welt ist wunderschön, und fast alles, was man zu zweit tut (Felder, Umarmung, Schlafen, Freies Formen), fühlt sich liebevoll an. Die Hauptgeschichte selbst trägt nicht: Sie steht auf einer Karte oben links, man „bedient“ sie im Tagebuch, die Gegner fallen in Sekunden, und das Dorf weiß von nichts. Neulinge bleiben dreimal hängen, weil das Spiel eine Taste oder eine Quelle verschweigt (SP1-01, 02, 19).

**Befunde:** 0 kritisch · 11 hoch · 10 mittel · 7 niedrig. Der ganze Ablauf steht im [Spieltagebuch](TAGEBUCH.md).

## Gesamteindruck als Spielerin

**Die drei schönsten Momente**
1. Wenn die Krone über euch von einem Schlag auf den anderen golden wird. (`bilder/24-krone-leuchtet.jpg`)
2. Das Gatter in der Tiefmine: Eine zieht vorne, die andere hinten, und vor dir verschwindet das Tor. Das einzige Rätsel, das sich wirklich nach zwei Personen anfühlt.
3. Alles Kleine zu zweit: die Umarmung, „Die andere liegt schon im Bett“, Sonnenuntergang am See, Heddas Tafel mit „Runa und Tilda ganz klein unten“.

**Die drei größten Ärgernisse**
1. Niemand erklärt die Tasten. Den Glimmerfaden (T) mussten wir im Code nachsehen.
2. Meldungen, die in die falsche Richtung schicken: „schau morgen wieder“ mitten im Endkampf, „Zu weit weg“ direkt vor der Nase, „noch gesperrt“, wenn nur die andere fehlt.
3. Zwei Stoff für den Ballon, ohne ein Wort, woher.

**Geschätzte echte Spielzeit** für zwei Menschen, die selbst laufen, suchen und reden. Unsere reine Spielzeit war durch Wegsuche und schnelle Klicks viel kürzer.

| Abschnitt | Menschen, geschätzt | Bei uns im Spiel |
|---|---|---|
| Prolog | 5 bis 10 Minuten, meist Tastensuche | Tag 1, 6:00 bis 7:19 |
| Altwald | 15 bis 20 Minuten | Tag 1 |
| Spiegelsee | 10 bis 15 Minuten | Tag 1 bis 19:50 |
| Kammgebirge | 10 bis 15 Minuten | Tag 2, 6:00 bis 11:20 |
| Dämmermoor | 5 bis 10 Minuten | Tag 2, 14:00 bis 16:00 |
| Stoff für den Ballon | 20 Minuten mit Glimmererz, 1 bis 2 Stunden mit Beeten | Tag 2 abends bis Tag 3 nachts |
| Himmelsinseln bis Abspann | 15 bis 20 Minuten | Tag 4, 7:00 bis 14:15 |
| **Hauptgeschichte gesamt** | **etwa 1½ bis 3½ Stunden** | gut drei Spieltage |

**Würden wir weiterspielen?** Ja, wegen Hof, Dorf, Freiem Formen und der zwölf Nebengeschichten. Nicht wegen der Hauptgeschichte. Schade ist, dass die besten Texte erst nach dem Abspann beginnen und die meisten dann Ruf 3 oder 4 verlangen, den die Geschichte nie aufbaut.

## Was gut ist

- **Verbindung und Speichern:** Neu laden mitten im Schritt, neue Einladung, gemeinsames Sichern, Wechsel der Gastgeberin. Alles beim ersten Versuch, Standort, Taschen, Uhr und eine offene Zustimmung blieben erhalten.
- **Orte:** Dämmermoor im Regen, Spiegelsee am Abend, Tiefmine und Himmelsinseln sehen stark und jeder anders aus.
- **Figuren:** Namen über dem Kopf, in den Dorfsätzen und im Abspann. Neun Gesten, die Umarmung vor allem.
- **Felder:** Q hackt, sät und gießt nacheinander, zu zweit läuft das flüssig.
- **Freies Formen:** Anleitung, Vorschau und Materialliste sind sofort klar.
- **Hinfallen und Aufhelfen:** verständlich und spannend, hier wird die Taste T auch genannt.
- **Klare Absagen, wo es sie gibt:** „Schlafen geht erst ab 18 Uhr.“, „Etwas steht im Weg, such dir freie Sicht.“

## Geprüft, nicht geprüft, Hilfen

**Gespielt:** Installation aus dem Store in zwei frischen Profilen, neue Welt, alle Kapitel mit Kämpfen, Fallen und Wiederbeleben, falsche Reihenfolge, Weglaufen im Rätsel, gleichzeitige Klicks, Tafel offen lassen, Neuladen, eine Unterbrechung, ein Wechsel der Gastgeberin, Abspann, eine Nebengeschichte ganz (Hedda), Freies Formen, Blütenfest. In `konsole.log` wäre jede Fehlermeldung der beiden Browser gelandet, die Datei ist nie entstanden: **keine Konsolenfehler**.

**Nicht gespielt:** Tiere, Kochen, Glimmerwesen, Kaufwaffen und Nahkampf mit Beute, elf der zwölf Nebengeschichten, die Feste in Sommer, Herbst und Winter, friedliche Wächterrätsel (Durchlauf 2), Ton (stumm geprüft), Tablet und Handy, echtes Internet zwischen zwei Haushalten.

**Hilfen und Abkürzungen**
- Laufen und Zielen übernahm durchgehend eine Wegsuche. Wo Menschen sich verlaufen, haben wir es deshalb nicht gemerkt.
- In Räumen half eine Blockliste statt des Umsehens, auch beim Finden der Erzhöhle.
- Zweimal in den Code gesehen, um weiterzukommen: Taste T (SP1-02) und Quelle von Stoff (SP1-19).
- Uhr einmal vorgestellt: Tag 5, 8:42 bis Tag 12, 10:00, nach dem Abspann. Menschen hätten dafür etwa zwei Stunden gebraucht.
- Kein Material gegeben, kein Schritt übersprungen, nicht teleportiert.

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
- **Vorschlag:** Mindestens: Beginn am Ballon, Hedda steht dort und spricht den Schritt, der Bruch des Steins verlangt Nacht und bekommt eine kleine Szene. Im [Cutscene-Plan](../../../../cutscenes.md) stehen dafür S04 bis S07, alle offen.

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
- **Nachtrag Finale:** Der Endgegner („Der Sturmwächter“, `finale.js`, `hits: 4`) war nach vier Treffern in 3,6 Sekunden besiegt, `bilder/23-sturmwaechter.jpg`.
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
- **Nachtrag Finale:** Nach dem Abspann steht auf der Karte „Lindhain feiert euch“. Hedda, Brannik und Pim sagen Wort für Wort dieselben Sätze wie am dritten Tag. Dass es anders geht, zeigen die Nebengeschichten im Folgejahr.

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
- **Was passiert:** Nach vier Kapiteln, die nichts verlangt haben, steht plötzlich eine Preisschranke. Die Karte nennt keine Quelle, Zustimmen ohne Stoff wiederholt nur den Kartentext, im Dorf erwähnt ihn niemand. Tatsächlich gibt es ihn bei Fabius (nur am 3., 8. und 12. einer Jahreszeit, 210 Münzen das Stück, also 420), am Webstuhl aus Wolle (Schaf 400 Münzen) oder zufällig in einer Truhe. Ein Paar, das der Geschichte gefolgt ist, hat an Tag 3 rund 100 Münzen. Wer nur Beete hat, spart damit bis Tag 8 oder 12. Uns hat ein Zufall gerettet (SP1-24), die Quelle Fabius mussten wir im Code nachsehen.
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

### SP1-22 · Ballonfahrt und Lichtstrom, die beiden Höhepunkte des Finales, sieht man nicht
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** `content/chapters/finale.js`, Schritte `aufstieg` und `abspann`. `play.js:1346` öffnet den Abspann, sobald der Schritt beginnt.
- **Was passiert:** (a) Die Fahrt zu den Himmelsinseln ist ein harter Schnitt: zustimmen, oben stehen. (b) Der Schritt „Seht gemeinsam zu, wie das Licht durch die Wurzeln ins Tal zurückfließt“ ist nie zu lesen, denn der Abspann bedeckt im selben Augenblick den Bildschirm. Danach zeigt der Blick von der Krone graue Schleier und Regen, kein leuchtendes Tal. Das Wetter bleibt, wie es an dem Tag eben ist, es regnet auch über den Wolken.
- **Beleg:** nachgestellt, am Code belegt, `bilder/21-ballonflug-ist-ein-schnitt.jpg`
- **Vorschlag:** Der Cutscene-Plan deckt beides ab (S20, S25), beides ist offen. Bis dahin hilft wenig Aufwand: kurze Blende bei der Fahrt, klares Wetter im Finale, Abspann erst nach einer Zustimmung oder nach zehn Sekunden unter der goldenen Krone.

### SP1-23 · „Dieser Kapitelschritt ist noch gesperrt“, wenn nur die Mitspielerin fehlt
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `play.js:667-673`: `needs` hat keinen Eintrag für `bothAtMark`. Die Zeile für `threadAtMark` spricht fest vom „Tor“.
- **Was passiert:** B steht im Korb und stimmt zu, A steht noch daneben. Die Antwort klingt, als fehle eine Voraussetzung. Wir haben zuerst an Material gedacht. An der Krone heißt es dann „Eine Figur muss den Glimmerfaden am Tor halten“, dort ist aber kein Tor. Dieselbe Familie wie SP1-04.
- **Beleg:** nachgestellt, am Code belegt
- **Vorschlag:** Eintrag `bothAtMark`: „Steigt erst beide in den Korb.“ Den Fadensatz ohne „Tor“ schreiben.

### SP1-24 · Glimmererz macht den Hof wirtschaftlich überflüssig
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `content/recipes.js:175` (Glimmerbarren, Verkauf 150), Rezept `ingot.glimmer` (2 Erz), Höhle im Kammgebirge um 10/14/-87.
- **Was passiert:** An Tag 3 haben wir mit der Holzspitzhacke in rund 25 Spielminuten dreizehn Erz abgebaut, an Branniks Schmiede sechs Barren gegossen und **900 Münzen** bekommen. Der Weg hin und zurück dauerte einen Abend. Zwölf bepflanzte Beete brachten im selben Zeitraum nichts, eine Möhre bringt nach vier Tagen 20 Münzen. In der Welt stecken 261 Glimmererze, also rund 19.500 Münzen.
- **Beleg:** nachgestellt, Blöcke gezählt
- **Vorschlag:** Glimmererz erst ab Kupfer- oder Eisenspitzhacke abbaubar, oder Brannik nimmt je Tag nur einen Barren, oder der Preis sinkt auf 40 bis 60.

### SP1-25 · Das Blütenfest feiert an einem Brunnen, den es auf dem Platz nicht gibt
- **Schwere:** mittel · **Art:** fachlich
- **Fundstelle:** `content/people/folgejahr.js:188-197`, `content/people/index.js:117`, Ort in `content/places/lindhain.js:138`.
- **Was passiert:** Alle zwölf stehen auf dem Marktplatz, das ist hübsch. Die Texte handeln von leuchtenden Blüten am Brunnen. Auf dem Platz steht kein Brunnen. Gemeint sein kann nur eine einzelne Wasserzelle im Pflaster am Westrand bei -18/19/-34. Blüten, Schmuck oder Lichter fehlen ganz. Beim Ansprechen sagt Hedda zuerst ihren alten Satz, der Festsatz kommt erst nach „Reden“. Mitfeiern ist ein Knopf und gibt drei Samen.
- **Beleg:** nachgestellt, `bilder/26-bluetenfest.jpg`, Dorf nach Wasser und Blüten abgesucht
- **Vorschlag:** Einen Brunnen auf den Markt setzen und an Festtagen schmücken. Das wird auch für die geplanten Szenen S26 und S32 gebraucht.

### SP1-26 · Das „Herz der Krone“ ist ein Holzklotz, den man abbauen kann, und der Wegweiser zeigt daneben
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `content/places/himmelsinseln.js:34` (`HEART`), Finale Schritte 6 bis 8.
- **Was passiert:** Der Wegweiser schwebt über dem Klotz. Zielt man mit dem Faden auf ihn, heißt es „Der Faden braucht ein Ziel in Sicht“, weil dahinter Himmel ist. Getroffen werden muss der Klotz darunter. Der heißt „Stamm“ und lässt sich mit einem Klick abbauen, bei uns zwischen Schritt 7 und 8. Der Abspann lief danach normal.
- **Beleg:** nachgestellt. Ob ein Abbau vor Schritt 6 stört, haben wir nicht probiert.
- **Vorschlag:** Eigener, leuchtender, nicht abbaubarer Block mit dem Namen „Herz der Krone“.

### SP1-27 · Stoff gegen Salat: zwei Aufträge zahlen einen Bruchteil ihres Einsatzes
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** `content/people/index.js:67` (Mira) und `:103` (Selma).
- **Was passiert:** Beide wollen ein Stück Stoff (Kauf 210, Verkauf 170). Selma gibt dafür einen Frühlingssalat (Verkauf 18), Mira zwei Kräutertee (je 15). Wer gerade mühsam Stoff für den Ballon beschafft hat, kommt sich veralbert vor.
- **Beleg:** nachgestellt (Auftragskarten), Preise am Code belegt
- **Vorschlag:** Etwas geben, das nur diese Person hat (Kartenausschnitt, Bauplan, Buch).

### SP1-28 · Wesen beißen, während man das Tagebuch liest
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** Dämmermoor (Falter), Ballonkorb (Böenspatz), jeweils bei offenem Tagebuch.
- **Was passiert:** Jeder Kapitelschritt schickt uns ins Tagebuch. Beim Lesen verliert man dort Mut, ohne den Angreifer zu sehen. Gefährlich wurde es nicht, aber es stört die Geschichte.
- **Beleg:** Mutverlust gesehen (Moor und Korb), die Ursache im Korb ist Vermutung (Böenspatz in der Nähe)
- **Vorschlag:** Bei offenem Tagebuch an einem Story-Ort keine Angriffe.
