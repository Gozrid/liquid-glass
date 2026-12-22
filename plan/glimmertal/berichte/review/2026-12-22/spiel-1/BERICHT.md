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

### SP1-04 · „Zu weit weg.“, obwohl man vor dem Wächter steht
- **Schwere:** mittel · **Art:** technisch
- **Fundstelle:** `sim/story.js:724-727` prüft beide Figuren, gemeldet wird der allgemeine Satz `out_of_reach`.
- **Was passiert:** A steht zwei Blöcke vor dem Wurzelwächter, der Hinweis sagt „Linksklick Schlagen“, die Antwort lautet „Zu weit weg.“ Gemeint ist die Mitspielerin, die sechs Blöcke dahinter wartet. Derselbe Satz kommt am Marktplatz, wenn man selbst zu weit weg ist, dort ohne zu sagen, wovon.
- **Beleg:** nachgestellt, `bilder/03-zu-weit-weg-vor-der-nase.jpg`
- **Vorschlag:** Unterscheiden zwischen „Geh näher heran“ und „Deine Mitspielerin muss auch hier sein“.

### SP1-05 · Der Prolog wird weggeklickt, nicht erlebt
- **Schwere:** hoch · **Art:** fachlich
- **Fundstelle:** `content/chapters/prolog.js`, erste Minute jeder neuen Welt.
- **Was passiert:** Die Karte erzählt von Ballonabsturz, Heddas Angebot und der ersten Nacht, in der der Glimmstein zerspringt. Auf dem Bildschirm stehen zwei Figuren in der Morgensonne vor einem intakten Haus. Kein Ballon, keine Hedda, kein Stein, keine Nacht. Man drückt zweimal „Zustimmen“ und besitzt um 7:19 Uhr den Glimmerfaden, ohne einen Schritt gegangen zu sein. Hedda erwähnt später mit keinem Wort, dass sie uns einen Hof gibt.
- **Beleg:** nachgestellt, `bilder/05-glimmstein-am-morgen.jpg`
- **Vorschlag:** Mindestens: Beginn am Ballon, Hedda steht dort und spricht den Schritt, der Bruch des Steins verlangt Nacht und bekommt eine kleine Szene.

### SP1-06 · Der erste Klick ins Bild reißt eine Planke aus dem Hofhaus
- **Schwere:** niedrig · **Art:** fachlich
- **Fundstelle:** erster Klick nach dem Verbinden, Startblick auf die Hauswand.
- **Was passiert:** Man klickt, um die Maus ans Spiel zu geben. Derselbe Klick baut schon ab. Bei uns fehlten danach zwei Planken in der Wand.
- **Beleg:** nachgestellt (im kopflosen Browser ohne Zeigerfang, mit echtem Zeigerfang nicht geprüft)
- **Vorschlag:** Den Klick, der den Zeiger fängt, nicht als Aktion werten.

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
- **Was passiert:** Man stimmt zu, die nächste Kapitelkarte erscheint, und dass man die Wasserform jetzt hat und wo man sie findet, erfährt man nur beim Stöbern im Tagebuch.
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
