# 02.12.2026 · Prüftor 2I-J · Hofjahr

Paketbasis `dba652e`, geprüfter Produktstand `b764042`. Die neue [Jahresprüfung](../../../tests/unit/2i-jahr.test.mjs) und die [Zweigeräte-Hilfe](../../../tests/fixtures/jahr.mjs) verwenden den regulären Kataloghof mit festem Startwert 230, festen Spielkennungen und den Simulationsregeln der Partie. Gespielt wird über Bewegungs- und Aktionsaufrufe. Die Gastkopie übernimmt jede JSON-Revision von Aktionen, Systemen und `flush()`. An jedem Morgen und am Ende stimmen der Speicherfingerabdruck von Gastgeberin, Gast und nachgeführtem Journal sowie die Wasserwerte beider Geräte überein.

| Jahreszeit | Gespielte Fälle | Ernten / Tierprodukte / Honig | Bestellungen / Erlös |
| --- | --- | ---: | ---: |
| Frühling, 1–14 | Bachgraben geöffnet und verschlossen. Möhren mit Kanne und am Bach bis zur Reife. Saat bestellt und am Folgetag abgeholt. Salat, Kartoffel, Erdbeere, Ringelblume und Minze geerntet. Erdbeere nachgewachsen. Ofen, Webstuhl, Schmiede, Fass und Herd gebaut. Kupferhacke benötigt 2 statt 3 Energie. Huhn am Trog gefüttert, am nächsten Tag leerer Trog. Frühlingssalate gemeinsam gegessen mit je 5 gemeinsamer Zusatzenergie. Möhrensuppe verkauft. | 22 / 1 / 0 | 414 / 370 |
| Sommer, 15–28 | Vertrocknete Erdbeere beim Wechsel abgeräumt. Tomate, Mais, Weizen und Sonnenblume geerntet. Aus Weizen Stroh und damit einen Bienenstock gebaut, daneben drei Ringelblumen angebaut. Maisbrot und Honig verkauft. | 19 / 6 / 1 | 300 / 476 |
| Herbst, 29–42 | Kürbis, Rübe, Lauch und Kohl geerntet. Vorhandene Maissaat mit `wrong_season` abgewiesen. Sauerkraut am Fass angesetzt, verfrühtes Abholen mit `not_ready` abgewiesen, nach drei Tagen abgeholt und verkauft. | 15 / 32 / 0 | 880 / 1006 |
| Winter, 43–56 | Feldsalat und Grünkohl geerntet. Tiere weiter versorgt, Wolle am Webstuhl zu Stoff verarbeitet. Tag 57 eröffnet Jahr 2. | 2 / 63 / 0 | 825 / 1805 |

56 Nächte je Jahr. Am Morgen 100 Energie nach frühem Schlaf, 90 nach spätem Schlaf, 60 nach Durchwachen und 50 nach vollständiger Erschöpfung. Bei 0 Energie wurde ein weiterer Hieb mit `no_energy` abgewiesen. Wetter und Tage 15, 29, 43 und 57 abgeglichen. Der zweite Schritt nach jedem Morgen verändert den Erlös nicht.

Vier Läufe liefern denselben Endstand. Zweimal ununterbrochen, einmal mit geschriebenem, geprüftem und neu gelesenem Weltdokument am Tag 29, einmal mit Gastgeberwechsel am Tag 40. Pro Jahr 801 Revisionen mit 498.870 JSON-Bytes, größte Revision 2.907 Bytes. 630 Aktionen insgesamt, davon 3 erwartete Ablehnungen. 58 Ernten aller 16 Pflanzen ergaben 63 Stück. Dazu kamen 63 Eier, 18 Ziegenmilch, 13 Kuhmilch, 8 Wolle und 1 Honig. Die Kasse enthält 1.338 Münzen aus 100 Anfangsbestand plus 3.657 Erlös minus 2.419 Bestellungen.

Endstand `88553184ec0f651dbb39e15b95143686d153d3b8c060427a874645300842ab91`, Wasser `w62-a82a4966`. Die beiden Musterwelten mit Inhaltsstand 1, `hofprobe-0.5` und `world-v1`, erhielten jeweils 105 Patchblöcke in ihrer ersten Revision und spielten danach drei Tage mit Feld, Kiste und Schlaf weiter. Je 23 neue Revisionen und gleicher Endstand auf beiden Geräten.

## Produktbefund am Ausgangsstand

`content/places/weidenhang.js:195` stellte am Ausgangsstand sechs Kupfererze bereit. `content/recipes.js:125` und `:127–130` verlangen zusammen fünf Barren für zusätzlichen Herd, Fass und Kupferhacke (`:146`). Kleinstfall ist die Kupferhacke aus drei Barren bauen und mit dem restlichen Bestand versuchen, an der Werkbank das Fass herzustellen. Mit sechs Erzblöcken und zwei Erzen pro Barren erschien `no_material`. Die Integration ergänzte in `b764042` vier frei liegende Erze. Die Jahresprüfung baut alle drei Gegenstände am geprüften Stand. Keine offenen Produktbefunde aus diesem Prüftor.

## Aufruf und Umfang

Node 26.13.1 auf macOS arm64, Aufrufe ab der Paketarbeitskopie.

```sh
node --test plan/glimmertal/tests/unit/2i-jahr.test.mjs
node --test plan/glimmertal/tests/unit/
```

Der [Einzellauf](hofjahr.txt) bestand alle 3 Prüfungen in 8,41 s. Die [Gesamtausgabe](node-gesamt.txt) enthält den Ergebnisblock aller Node-Prüfungen. Außerhalb dieses Prüftors liegen Browserbedienung, Netzwerk und dauerhafter Browserspeicher, Grafik, Klang sowie der vollständige Rezept- und Ablehnungskatalog. Die Hilfe setzt bei Tier und Bach das ausgewählte Ziel innerhalb der Griffweite direkt für `useOf`; das Erfassen dieser Ziele durch den Spielbildschirm gehört zum Browserprüftor.
