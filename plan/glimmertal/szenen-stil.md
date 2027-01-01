# Szenen-Stil

So sehen, klingen und sprechen die Cutscenes von Glimmertal. Abgeleitet aus den 49 Szenen der Fassung 1.1 (mit den Korrekturen sind es 57), verbindlich für neue und geänderte Szenen. Wie man eine Szene baut und prüft, steht in [Eine Szene schreiben](szene-schreiben.md), die Felder im [Vertrag](technik.md#17--cutscenes-23122026).

**Zum Vergleichen, bevor du anfängst:** ein Bild jeder Szene ([Prolog und Altwald](berichte/cutscenes-j/2026-12-24-cs-j-1/uebersicht-1-prolog-altwald.jpg), [See, Kamm und Moor](berichte/cutscenes-j/2026-12-24-cs-j-1/uebersicht-2-see-kamm-moor.jpg), [Finale und Feste](berichte/cutscenes-j/2026-12-24-cs-j-1/uebersicht-3-finale-feste.jpg), [Nebengeschichten](berichte/cutscenes-j/2026-12-24-cs-j-1/uebersicht-4-nebengeschichten.jpg)) und [alle Texte in Reihenfolge](berichte/cutscenes-j/2026-12-24-cs-j-1/texte.txt).

## Haltung

- **Zwei gehören zusammen.** Jede Szene zeigt, dass es beide braucht: zwei Hälften, zwei Stationen, zwei Blicke. Beide stehen gleichwertig im Bild, keine führt.
- **Warm, ruhig, ein wenig trocken.** Staunen statt Pathos, Schmunzeln statt Witz. Gefahr ist ein verirrtes oder müdes Wesen, kein Feind.
- **Licht ist das Leitmotiv.** Was heilt, leuchtet auf. Was fehlt, ist dunkel oder still. Der Weg führt meist vom Dunklen ins Helle.
- **Zeigen vor sagen.** Trägt ein Bild den Satz schon, entfällt der Satz. Jede Szene erklärt höchstens eine neue Sache.

## Vorbilder

Nimm die Szene, die deiner am nächsten kommt, als Ausgangspunkt:

| Du brauchst | Vorbild |
| --- | --- |
| Großer Auftakt, Weite, Flug | `absturz.js`, `finale-ballonfahrt.js` |
| Jemand kommt an und spricht mit euch | `empfang.js` |
| Ruhiger, magischer Moment zu zweit | `glimmstein.js`, `finale-stein.js` |
| Neues Gebiet, neue Gabe | ein Eintrag in `gebiet.js` oder `gabe.js`, keine eigene Datei |
| Ort erzählt ohne Person | `altwald-stille.js`, `daemmermoor-rufe.js` |
| Etwas baut sich auf oder öffnet sich | `altwald-bruecke.js`, `spiegelsee-schleuse.js`, `kammgebirge-gatter.js` |
| Wächter erscheint und stellt seine Frage | `altwald-erwachen.js`, mit Entscheidung `spiegelsee-waechter.js` |
| Wächter wird ruhig | `altwald-vogelrufe.js`, `daemmermoor-heimweg.js` |
| Das ganze Dorf | `fest-winter.js`, `fest-sommer.js`, `dorf-bild.js` |
| Kleiner Schluss mit einem Bewohner | `neben-ole.js` (Stille), `neben-pim.js` (Bewegung), `neben-mira.js` (Licht) |

## Aufbau

Fünf Abschnitte sind üblich, 20 bis 40 Sekunden:

1. **Ankommen.** Eine Fahrt ohne Text zeigt, wo wir sind.
2. **Etwas geschieht.** Der eine Moment, für den es die Szene gibt.
3. **Ein bis drei Sätze** dazu.
4. **Ausklang** bei den beiden: ein Blick zueinander, ein Nicken, ein Winken.

- Höchstens fünf Texte. Der erste kommt meist im zweiten Abschnitt.
- Nur die großen Momente (Absturz, Ballonfahrt, Tal leuchtet) sind länger. Der Alltag bekommt kurze Szenen.
- `start: 'blende'` und `end: 'blende'`, sobald Uhrzeit, Ort oder Figuren vom Spiel abweichen, also fast immer.

## Kamera

- **Die langsame Fahrt trägt den Stil** (zwei Drittel aller Einstellungen): vier bis fünf Sekunden, kurze Strecke, meist ein halber bis drei Blöcke. Auch unter Text bewegt sich das Bild leicht.
- `fest` für Ruhe oder einen Schlag, `nah` und `schulter` für Gespräche, `umkreisen` sparsam für den Höhepunkt zu zweit.
- Augenhöhe oder leicht darüber. Nach oben zieht die Kamera nur, wenn der Blick sich weiten soll, vor allem am Schluss.
- Wackeln 0,35 bis 0,7, nur wenn etwas Schweres aufschlägt oder erwacht.
- Wichtiges liegt im oberen und mittleren Bild, unten steht der Text. Auf dem Handy quer steht er daneben.

## Licht, Klang und Titel

- **Uhrzeit nach Stimmung:** früher Morgen (6 bis 8) für Neubeginn, Abend (19 bis 21) für Wächter, Nacht (21 bis 23) für Magie, Tag für Dorf und Arbeit. Ohne Grund bleibt die Uhr des Spiels.
- **Stille ist der Normalfall für Besonderes.** `music: 'still'`, die Musik des Orts setzt mit der Lösung wieder ein. Ein Klang gehört an einen Moment, nicht an jeden Abschnitt.
- Teilchen meist `funken` in der Farbe des Orts, `staub` und `splitter` bei Stein. Altwald grün `[150, 226, 96]`, Glimmer golden.
- **Titel:** Ortsname oder Name der Gabe, dazu eine kurze Zeile (`Lindhain` · `Zwölf Türen, zwölf Nachbarn`). Je Szene höchstens einer.

## Texte

- Ein bis zwei kurze Hauptsätze, meist um 60 Zeichen, höchstens 140. Laut lesen: Stolpert man, umschreiben.
- **Erzählung** in der Gegenwart, spricht beide mit „ihr“ an, nüchtern und bildhaft: „Fünf Planken von dir, fünf von Bo. Die Brücke trägt.“
- **Die Spielerinnen sprechen nicht.** Sie antworten mit Gesten. In S38 erzählen sie in Anführungszeichen, als Erzählung.
- Ausrufezeichen sind selten. Sie gehören Pim, ab und zu Hedda oder Lotte. Keine Spielbegriffe („Quest“, „Level“, „Taste“), keine Ironie auf Kosten von jemandem.
- Keine Insider des Paares, keine angenommenen Vorlieben.
- Namen gleich halten: Leuchtbaum, Krone, Former, Glimmstein, Glimmerfaden, Schatten, Lindhain, Hof Weidenhang.

### So sprechen die Bewohner

| Person | Tonfall | Beispiel |
| --- | --- | --- |
| Hedda | herzlich, bestimmt, untertreibt | „Lindhain prahlt nicht. Aber ich lese sie jeden Morgen.“ |
| Brannik | wortkarg, sachlich, Lob in drei Wörtern | „Gehärtet. Und leuchtet trotzdem. Ist gut geworden.“ |
| Lotte | flink, kommandiert liebevoll | „Links! Nein, mein Links!“ |
| Ole | leise, wartet, lässt viel weg | „Das war nicht das Wasser.“ |
| Mira | gelehrt, genau, plötzlich persönlich | „Ich saß jahrelang allein davor und dachte, die Hälfte fehlt.“ |
| Pim | Kind, begeistert, springt durch die Gedanken | „Die sind für euch aufgegangen! Oder für mich. Na gut, für alle.“ |
| Rosweth | sanft, redet über Pflanzen wie über Menschen | „Aber wenn zwei nah beieinander stehen, trauen sie sich was.“ |
| Anselm | sehr langsam, freundlich trocken | „Eingezogen. Ihr dürft jetzt wieder atmen.“ |
| Gerda | mütterlich, neugierig, behält Geheimnisse | „Aha. Ich verrate es keinem.“ |
| Jorin | knapp, denkt in Jahrzehnten | „In zwanzig Jahren geht ihr hier im Schatten.“ |
| Selma | präzise, gibt Anweisungen | „Zwei Finger, eine Stelle. Dann stimmt es.“ |
| Fabius | Erzähler, schmückt aus | „Also, das war so: Da kam ein Ballon über die Berge …“ |

### So sprechen die Wächter

Alt, langsam, in kurzen Hauptsätzen. Sie prüfen, drohen aber nicht, und jeder hat etwas festgehalten, das er am Ende loslassen darf.

| Wächter | Bild, in dem er denkt | Beispiel |
| --- | --- | --- |
| Wurzelwächter | Riss und Verbindung | „Kein Licht. Kein Weg. Wer seid ihr?“ |
| Schleusenwächter | Wasser und Vergessen | „Ohne Licht vergisst der See. Zuerst die Lieder, dann die Häuser.“ |
| Steinwächter | Last und Winter | „So leicht war mir seit hundert Wintern nicht.“ |
| Moorwächterin | Suchen und Heimweg | „Sie sind nur verirrt, so wie ich.“ |
| Sturmwächter | allein und zu zweit | „Zwei. Ihr seid wirklich zwei.“ |

Eine neue Person bekommt eine Zeile in dieser Tabelle und eine Stimme in `content/voices.js`, bevor ihre erste Szene entsteht. Beides muss sich hörbar von den anderen unterscheiden.

## Kampf und friedlich

Bei Wächtern sieht das Paar dieselbe Szene. Nur einzelne Sätze unterscheiden sich über `when: { peaceful: true }` und `when: { peaceful: false }`, und beide Fassungen führen zum selben Schluss. Eine Entscheidung gibt es nur friedlich. Auf eine falsche Antwort folgt ein Satz in der Bildwelt des Wächters, aus dem sich die richtige erschließt. Auf die richtige folgt seine Bitte, es ihm zu zeigen: Die Handlung geschieht im Spiel, nicht in der Szene.

## Wenn sich die Geschichte ändert

| Änderung | Was zu tun ist |
| --- | --- |
| **Neuer Schritt** | Ist er ein Wendepunkt, eine neue Szene mit `after: { chapter, step }`. Sonst keine. |
| **Schritt umbenannt oder entfernt** | `after`, `when` und `choice` der Szenen anpassen. `pruefen.mjs alle` meldet jeden unbekannten Schritt. Die `id` der Szene bleibt. |
| **Reihenfolge geändert** | Nachbarszenen in `texte.txt` am Stück lesen: Setzt eine etwas voraus, das jetzt später kommt? Bei gleichzeitigem Auslöser ordnet `order`. |
| **Texte, Namen oder Hintergrund geändert** | Alle Szenen nach dem Begriff durchsuchen, dazu Kapitel, `content/lore.js` und Gespräche der Bewohner. Alle erzählen dasselbe. |
| **Antworten eines Wächters geändert** | In `GUARDIANS` (`content/creatures.js`) und `choices` des Kapitels ändern, die Szenen S14 und S22 lesen sie von dort. Die Sätze davor und danach prüfen, dazu die Tabelle in [Eine Szene schreiben](szene-schreiben.md). |
| **Neuer Bau im Dorf** | `pruefen.mjs alle` nennt jede Szene, in der er stört. Den Bau versetzen geht vor Kamera ändern. |
| **Ort umgebaut oder Anker verschoben** | Szenen des Orts mit `bilder.mjs` neu ansehen. Sie ziehen mit dem Anker mit, die freie Sicht nicht. |
| **Szene ganz neu gedacht** | Datei ändern, `id` behalten. Wer sie schon gesehen hat, sieht die neue Fassung im Tagebuch. Soll sie auch in alten Welten noch einmal spielen, ist das eine eigene Entscheidung des Nutzers. |
| **Szene entfällt** | Datei, Zeile in `index.js` und `parts` entfernen, danach verschwindet sie auch aus dem Tagebuch. Die `id` nie für etwas anderes benutzen. |

Bestehende Welten holen Szenen zu längst erledigten Schritten nicht nach, sie stehen nur im Tagebuch.

Ändert sich der Stil selbst mit Absicht, ändere dieses Dokument in derselben Lieferung.
