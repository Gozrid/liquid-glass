# Glimmertal 1.0 · Lokale Abnahme der Phase 7 (Vollversion)

Stand 07.12.2026 · Rolle Integration (7I) · [Paketstand](../../../arbeitspakete.md) · [Vertrag der Phase 7](../../../technik.md#16--feinschliff-zur-vollversion-07122026)

Geprüfter Produktstand ist `1d023e7` (Zweig `glimmer/7q` mit `glimmer/int-next` darin). Derselbe Stand liegt seit `655a49b` auf `main`: Store-Fassung 1.0, Protokoll 9, Inhaltsstand 5, neue Geschichtswelten mit Generator 2. `git diff 1d023e7 655a49b -- . ':(exclude)plan/glimmertal/berichte'` ist leer, Spiel, Store-Katalog, README und Prüfungen sind also bytegleich. Zwei getrennte Chromium-Profile installieren das Spiel über den lokalen fableOS-Store, tauschen Einladung und Antwort über die Lobby und führen je ihren eigenen Speicher. Alle Läufe auf diesem Rechner, ohne Fenster und stumm, Node 26.14, Chromium 159 (Playwright), unter `sperre.py`.

**Ergebnis.** Phase 7 ist lokal geprüft, die Geräteabnahme ist offen. Die Vollversion liegt auf dem lokalen `main`. Ein Push und eine Veröffentlichung sind nicht erfolgt, beide brauchen einen ausdrücklichen Auftrag des Nutzers.

| Lauf | Stand | Umfang | Ergebnis |
| --- | --- | --- | --- |
| [7i/2026-12-07-7a-05](../2026-12-07-7a-05/messwerte.json) | 7A, `24d784f` | ganze Prüfreihe nach dem Anschluss an die Partie, 57 Tore | 57 von 57 grün, 766 reine Prüfungen |
| [7i/2026-12-07-7u-01](../2026-12-07-7u-01/messwerte.json), [7u-02](../2026-12-07-7u-02/messwerte.json) | 7U-Editor, `0e0f0dc` und `f54a35f` | je neun Tore rund um Figuren-Editor und Tafeln | je 9 von 9 grün, `7u-editor` zuletzt 155 von 155 |
| [7i/2026-12-07-7q-01](../2026-12-07-7q-01/messwerte.json) | Endstand `1d023e7` | ganze Prüfreihe, 59 Tore, 57 Minuten | 59 von 59 grün: 769 reine Prüfungen, 2741 Prüfpunkte in den 54 Browser-Toren mit Zählung |
| [3i-update/2026-12-07-7q-01 bis -05](../../3i-update/) | 0.95, 0.9, 0.8, 0.7 und 0.6 auf `a61018f` | Store-Update von jeder Musterfassung | je 26 von 26 |
| [3i-update/2026-12-07-7q-06](../../3i-update/2026-12-07-7q-06/protokoll.txt) | 0.95 `68fb482` auf `1d023e7` | Store-Update auf den Endstand | 26 von 26 |
| dieser Lauf | `main` `655a49b`, Port 8000 | Kontrolle nach dem Zusammenführen: reine Prüfungen, Store-Eintrag `0a`, Oberfläche `3ui`, `7u-editor`, ganzer Spielverlauf `7q`, dazu das Store-Update 0.95 → `655a49b` | alles grün: 769 von 769 reinen Prüfungen ([unit.txt](unit.txt)), `0a` 17 von 17, `3ui` 29 von 29, `7u-editor` 155 von 155, `7q` 57 von 57 in 587 s ([messwerte.json](messwerte.json)), Update 26 von 26 ([Protokoll](../../3i-update/2026-12-07-main-01/protokoll.txt)) |

## Was die Abnahme belegt

- **Die ganze Geschichte in einer Welt.** Das Tor `7q` legt mit zwei frischen Store-Profilen eine neue Welt an (Generator 2, Tageslänge 20) und spielt sie von der Bruchlandung über Altwald, Spiegelsee, Kammgebirge, Dämmermoor und das Finale bis ins Folgejahr. Alle Wächter werden friedlich gelöst, jede Gabe kommt genau einmal bei beiden an, der Abspann läuft auf beiden Geräten einmal. Ein Durchlauf dauert knapp zehn Minuten. [Bericht 7Q](../../7q/2026-12-07-22/BERICHT.md) · [Protokoll](../../7q/2026-12-07-22/protokoll.txt) · [Bilder](../../7q/2026-12-07-22/) · auf `main`: [Protokoll](../../7q/2026-12-07-main-01/protokoll.txt) und [Bilder](../../7q/2026-12-07-main-01/)
- **Beide Gastgeberrollen.** Zwei Rollenwechsel in derselben Welt, einer nach dem Altwald und einer nach dem Abspann. Fingerabdruck, Kapitel, Gaben, Inventare und Bauten sind danach gleich, jede Figur bleibt an ihr Gerät gebunden.
- **Unterbrechung.** Am Spiegelsee geht der Gast nach der ersten Zustimmung, im Dämmermoor schließt die Gastgeberin ohne gemeinsames Sichern. Danach ist nichts doppelt und nichts verloren. Die Welt hält an, solange die Verbindung getrennt ist.
- **Start ohne Server.** Nach dem gemeinsamen Sichern startet Glimmertal in beiden Profilen aus dem installierten Store-Eintrag, beide öffnen die Welt zu zweit, der Mesh-Worker läuft, der Verlauf im Tagebuch zeigt alle Kapitel und das Finale als abgeschlossen.
- **Bestehende Welten.** Das Store-Update von 0.6, 0.7, 0.8, 0.9 und 0.95 hält in beiden Profilen alle 95 Paketdateien bytegenau im Offline-Cache, die alte Welt öffnet danach ohne Server zu zweit auf Inhaltsstand 5 und behält ihre Bauten. Alle neun Musterwelten aus `tests/fixtures/saves/` und die 0.8-Welt aus `4i-store` öffnen in der installierten Vollversion.
- **Inhalte der Phase 7 in der Partie.** Im Verlauf von `7q` und im Tor `7a` (101 Prüfpunkte): Musik je Ort, Schatzkiste und Inschrift der Wildnis, Möhrensaft mit der Stärke „Flinke Füße“, Glimmererz, Werkbank und Stuhl, Glimmerbeere und Glimmerwesen, Namen im Editor, als Schild und im Abspann, Fliegerbrille und Glimmerumhang, Schatten bei Nacht mit und ohne „Friedlich“, Kampf mit Treffern, Fallen und Aufhelfen, Karte mit Markierung. [Bericht 7A](../../7a/2026-12-07-13/BERICHT.md)
- **Oberfläche in jeder Fenstergröße.** Figuren-Editor, Herstelltafel, Kisten und Dorf-Dialog bleiben in fünf Größen bis hinunter zum Handy im Querformat (844 × 390) bedienbar. [7U-Editor Teil 1](../../7u-editor/2026-12-07-01/BERICHT.md) · [Teil 2](../../7u-editor/2026-12-07-03/BERICHT.md)
- **Store-Eintrag und README.** Der Katalog führt Glimmertal 1.0 mit 95 Paketdateien (der Einstieg `glimmer.js` und 94 Teile in `parts`), dem Text der Vollversion und der Datenschutzangabe zu WebRTC und `stun.l.google.com`. Die reine Prüfung `unit/0a` vergleicht `parts` mit den ausgelieferten Dateien. Die README nennt 23 Apps und beschreibt Glimmertal samt dem Hinweis, dass der Durchlauf auf zwei echten Geräten aussteht.
- **Pakete einzeln.** [Wildnis 7W](../../7w/2026-12-07-02/BERICHT.md) · [Klang und Musik 7T](../../7t/2026-12-07-01) · [Pflanzen und Glimmerwesen 7F](../../7f/2026-12-07-05/BERICHT.md) · [Küche, Werkzeug, Vorkommen 7G](../../7g/2026-12-07-01/BERICHT.md) · [Baustoffe und Möbel 7B](../../7b/2026-12-07-03/BERICHT.md) · [Gefahr und Kampf 7K](../../7k/2026-12-07-02/BERICHT.md) · [Namen, Kleidung, Tageslänge 7N](../../7n/2026-12-07-01/BERICHT.md) · [Karte und Geschichte 7M](../../7m/2026-12-07-01/BERICHT.md)

## Befunde der Phase 7

Alle sind behoben und durch eine Prüfung abgesichert.

- **Feste Tageslänge 14 (drei Stellen).** Seit 7N hat jede Welt ihre eigene Tageslänge. `sim/farm.js` und `sim/creatures.js` rechneten die Nacht weiter mit 14 Minuten (behoben in 7A), `ui/journal.js` den Tag unter Inschriften und Markierungen (behoben in 7Q, `c80a0c7`). Die Regel steht jetzt in [technik.md 16.13](../../../technik.md).
- **Aus 7A:** Uhr der Welt im Spiegel, eigenes Glimmerwesen im Blick, Hinweis „Streicheln“ außer Reichweite.
- **Aus 7U-Editor:** Im Figuren-Editor lag „Speichern“ bei 1280 × 800 außerhalb des Bilds. Herstelltafel, Kisten und Dorf-Dialog waren bei geringer Höhe nicht bedienbar.
- **Fehler der Prüfung:** Nach dem Wechsel auf Protokoll 9 nahm `0d-n` den eigenen Code `GLIM9` als fremde Fassung, die Prüfung nimmt jetzt `GLIM99`. Vier reine Prüfungen (`7b`, `7m`, `7n`, `7w`) nahmen an, jede Musterwelt sei älter als Phase 7.
- **Einmal aufgetreten, nicht wiederholt:** Im Entwicklungslauf `7q/2026-12-07-06` meldeten beide Geräte im Prolog eine Zeitüberschreitung der Verbindung. Zur selben Zeit liefen die Prüfungen eines zweiten Subagents auf dem Rechner. Die Deutung als Lastspitze ist nicht belegt.

## Nicht geprüft

- Zielgeräte (iPad Air, zweiter Rechner), echtes Netz, Touch am Gerät, Firefox, echte Spielerinnen.
- Klang: Alle Läufe waren stumm. Geprüft ist, welche Musik und welche Klänge gewählt werden, gehört hat sie niemand.
- Der Weg mit Kampf durch die Kapitel in einer Store-Partie. Im ganzen Spielverlauf sind alle Wächter friedlich gelöst, den Kampf decken `7a`, `6i` (Finale) und die reinen Prüfungen ab.
- Werkzeugstufen, Erz und Barren im Laden, Morgenhilfen und Neuigkeiten der Freundschaft, Stoff durch Weben oder Kauf im Store-Lauf.
- Lange Spielzeit ohne vorgestellte Uhr, also Jahreszeitenwechsel und mehrere Feste am Stück.

## Offene Punkte am Spiel

- `FRIEND_UNLOCKS` hat noch keine Zeilen für Inhalte aus 7G, 7F und 7B. Das ist eine inhaltliche Entscheidung.
- Die Weltliste im Startmenü nennt die Tageslänge einer Welt nicht.
- Hedda wiederholt nach dem erledigten Auftrag ihren Satz in Gruß und Auftragskasten (`ui/village.js`, `questCard`).
- Im schmalen Figuren-Editor weicht die Fokusfolge von der sichtbaren Folge ab.
- Beim Hinlegen liegt das Auswahlgitter des Betts kurz über der Karte „Gute Nacht“.

## Offen für die Geräteabnahme

- Der ganze Durchlauf auf Desktop-Chrome und iPad Air (2022, Safari) mit zwei echten Geräten über zwei Internetanschlüsse, mit beiden Gastgeberrollen, den Unterbrechungen und dem Offline-Start. Dazu gehört die Geräteprobe 0T mit Verbindungszeit und Bildzeiten.
- Ein Store-Update auf echten Geräten von einer älteren Fassung.
- Hörprobe der Klänge und der Musik.
- Rückmeldung der Spielerinnen.

## Wiederholen

```sh
python3 -m http.server 8000 --bind 127.0.0.1
# In einem zweiten Terminal, mit neuer Laufkennung. Die ganze Reihe dauert knapp eine Stunde.
env -u HEADED GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 <lauf>
# Nur einzelne Tore:
env -u HEADED GLIMMER_URL=http://127.0.0.1:8000 python3 plan/glimmertal/tests/phase2-pruefen.py --phase 7 <lauf> 0a 7q
# Store-Update von 0.95 auf einen Commit der Vollversion:
env -u HEADED GLIMMER_UPDATE_PORT=8041 python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/3i-update.mjs <1.0-Commit> 68fb482
```
