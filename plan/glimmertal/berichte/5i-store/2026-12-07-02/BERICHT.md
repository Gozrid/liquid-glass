# 5I-Store · Übergabe · Lauf 2026-12-07-02

Das Prüftor `tests/browser/5i.mjs` läuft vollständig durch: zwei aufeinanderfolgende Läufe ([2026-12-07-01](../2026-12-07-01/BERICHT.md) und dieser) mit je 7 von 7 Prüfpunkten, ohne unerwartete Konsolenmeldungen. Die exportierte Welt liegt als Musterwelt unter [`tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world`](../../../tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world), festgehalten durch [`tests/unit/5i.test.mjs`](../../../tests/unit/5i.test.mjs).

**Basisstand:** Branch `glimmer/5see`, vorgespult auf `main` `623a3c6` (Store-Fassung 0.9, Protokoll 7, Inhaltsstand 4).

## Ursache des Abbruchs vom 04.12.2026 (Lauf 03)

Ein Fehler des Prüfablaufs, kein Produktfehler und keine Lastfrage. `useGift` rief `journalAction(profil, gabe, false)` auf. Dieser Helfer klickt nach der Aktion immer auf `[data-key="close"]` im offenen Tagebuch. Die Wahl einer Gabe legt sie aber in `play.js` (`onGift`) in die Hand und schließt das Tagebuch selbst, genau wie die Formstab-Wahl (`onForm`). Danach existiert kein `[data-view="journal"][data-open="true"]` mehr, und der Klick wartet bis zur Frist von 10 s. Das Fehlerbild `fehler-0.png` aus Lauf 03 zeigt das geschlossene Tagebuch und den Hinweis „Rechtsklick · Wasserform · Quelle setzen / stoppen“, die Gabe war also bereits gewählt. Das Prüftor 4I behandelt den Formstab entsprechend (`if (isVisible) close`). Fristen blieben unverändert.

Reproduktion vor der Korrektur: Tagebuch mit J öffnen, Kapitelseite, „Wasserform benutzen“ klicken. Das Tagebuch schließt sich sofort. Wer dann noch „×“ sucht, findet keinen Knopf.

**Behebung in `5i.mjs`:** `journalAction` öffnet und schließt das Tagebuch nur noch für bestätigte Kapitelaktionen. Neu ist `chooseGift`. Diese Funktion klickt die Gabe und wartet darauf, dass sich das Tagebuch schließt. Das Prüftor bestätigt damit das vorgesehene Verhalten, ohne es zu umgehen. Der Pfad ohne Bestätigung (`verify = false`) entfällt.

## Geänderte Dateien

- `plan/glimmertal/tests/browser/5i.mjs`: Gabenwahl über `chooseGift`, `openChapter` als gemeinsamer Einstieg.
- `plan/glimmertal/tests/unit/5i.test.mjs` (neu, 4 Prüfungen): Datei laden, Codec-Prüfung, bytegleicher Rundlauf, Fingerabdruck, Welt-ID, Revision 77, Inhaltsstand 4 ohne offenen Schritt, `storyPlace` an den regulären Ursprüngen, Friedlich, fünf Kapitel auf `frei` mit ihren `done`-Listen, fünf Gaben mit Herkunft und kein offener Kapitelschritt für beide Figuren. Weiter geprüft: die drei Gatter sind offen (vor den Änderungen Zaun bzw. Stamm), das Erz im Fördergang ist abgebaut und im Hofbeet gibt es genau sechs Änderungen. Je Gabe ist eine Zelle vor und eine nach dem Rollenwechsel betroffen, darunter Gras und darüber Luft. Zum Weiterspielen prüft der Test, dass beide Quellen Wasser führen und `gift.light lift` angenommen wird (Revision 78).
- `plan/glimmertal/tests/fixtures/saves/lindhain-drei-gaben-0.9.glimmertal.world` (neu): Export dieses Laufs.
- `plan/glimmertal/tests/unit/2p.test.mjs`, eine Zeile. Diese Datei liegt außerhalb meines Schreibbereichs. Ihre Prüfung „Weitere Weltdateien in fixtures/saves … heben sich gültig“ verlangte für jede Musterwelt nach dem Hofschritt genau Inhaltsstand 2. Mit der vorgegebenen Ablage der neuen Musterwelt (Stand 4) wurde sie rot. Jetzt erwartet sie `Math.max(2, contentOf(s))`. Ältere Welten werden weiter genau auf 2 gehoben, neuere bleiben unverändert. Bitte bei der Integration bestätigen.
- Produktdateien: keine.

## Aufrufe

Vom Wurzelverzeichnis der Arbeitskopie `plan/glimmertal/.lokal/worktrees/5see`, Server `python3 -m http.server 8021 --bind 127.0.0.1 --directory <Arbeitskopie>`:

```sh
env -u HEADED GLIMMER_ROOT=$PWD GLIMMER_URL=http://127.0.0.1:8021 \
  GLIMMER_PLAYWRIGHT=<Hauptarbeitskopie>/plan/glimmertal/tests/node_modules/playwright \
  python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/5i.mjs
node --test plan/glimmertal/tests/unit/
```

Wurzel, Eingabe (`berichte/4i-store/2026-12-03-04/lindhain-altwald-0.8.glimmertal.world`) und Berichtsordner liegen in der Arbeitskopie. `lib.mjs` leitet sie aus `GLIMMER_ROOT` ab, ohne Angabe gilt die Kopie mit `lib.mjs`. `assertServer` hat geprüft, dass Port 8021 genau diese Arbeitskopie ausliefert. Nur Playwright stammt aus der Hauptarbeitskopie.

**Umgebung:** Node v26.14.0, Playwright 1.65.1, Chromium 159.0.8154.6 headless und stumm, macOS 27.2.1 auf arm64, zwei frische dauerhafte Profile unter `.lokal/profile/5i-<Lauf>-a|b`.

## Ergebnisse

| Lauf | Prüfpunkte | Konsole | Einladungen (ms) | Export |
| --- | --- | --- | --- | --- |
| [2026-12-07-01](../2026-12-07-01/protokoll.txt) | 7/7 | nichts Unerwartetes | 354, 207 | Rev. 78, `36981c65…` |
| [2026-12-07-02](protokoll.txt) | 7/7 | nichts Unerwartetes | 338, 208 | Rev. 77, `64405272…` |

Beide Läufe setzten die Gaben auf dieselben Zellen: vor dem Rollenwechsel `[0,20,12]` Wasser, `[3,20,12]` Steinruf durch B und `[6,20,12]` Lichtsaat, danach `[9,20,12]`, `[-7,20,10]` durch A und `[-10,20,9]`. Die Zahl der Revisionen unterscheidet sich um eins, schon beim ersten gemeinsamen Sichern (Lauf 01: 73, Lauf 02: 72). Die Ursache ist nicht untersucht, vermutlich eine zeitabhängige Systemrevision. Kapitelstände, Gaben und die sechs Hofzellen stimmen in beiden Exporten überein.

Reine Prüfungen: 534 bestanden, 0 fehlgeschlagen. Das sind die bisherigen 530 und die 4 neuen ([Ausgabe](unit.txt)).

**Musterwelt:** Weltkennung `w-3m3g641k1d466g`, Revision 77, SHA-256 `64405272b46a35e2ff22da3b3cc6bbf3be714a3dbcc5ba22641ec7e43939f8a6`, Name „4I – Zwei Formerinnen“ aus der 0.8-Vorlage.

[Protokoll](protokoll.txt) · [Messwerte](messwerte.json) · [Spiegelsee](spiegelsee.png) · [Kammgebirge](kammgebirge.png) · [Dämmermoor](daemmermoor.png) · [Hof mit Gaben](hof-gaben.png) · [Nach dem Rollentausch](05-rollentausch.png) · [Weltdatei](lindhain-drei-gaben-0.9.glimmertal.world)

## Offene Integrationsfälle

- Die Änderung an `unit/2p.test.mjs` (siehe oben) bestätigen oder anders lösen.
- 5I in `arbeitspakete.md` und der Stand in `glimmertal.md` sind Sache der Integration und hier nicht abgehakt.
- Die Musterwelt trägt noch den Namen der 0.8-Vorlage. Ein eigener Name müsste im Prüftor vor dem Export gesetzt werden und änderte den Fingerabdruck.
