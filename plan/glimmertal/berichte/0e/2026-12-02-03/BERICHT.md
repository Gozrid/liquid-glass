# 0E · Hof begehen und zu zweit bauen · Integrationslauf · 2026-12-02-03

**Anlass:** Partie (`play.js`), Spielfläche (`stage.js`) und Sitzung (`session.js`) sind verdrahtet, Store-Fassung 0.2. Erster vollständiger Durchlauf über den lokalen Store mit zwei getrennten Chrome-Profilen. **Ergebnis:** bestanden, 59 von 59, Konsole ohne Befund.

Geprüfter Stand: Hauptstand nach `0ccaae5`, Integrationsadresse `http://127.0.0.1:8000`. Der Offline-Start mit Worker steht im Lauf [2026-12-02-04](../2026-12-02-04/BERICHT.md).

## Lauf

```sh
node --test plan/glimmertal/tests/unit/                                        # 97 von 97
GLIMMER_URL=http://127.0.0.1:8000 node plan/glimmertal/tests/browser/0e.mjs    # 59 von 59, Konsole ohne Befund
```

Protokolle: [Koop-Prüfung](protokoll.txt), [reine Prüfungen](unit-protokoll.txt), [Messwerte](messwerte.json).

`browser/0e.mjs` ist neu. Zwei dauerhafte Profile (`0e-a`, `0e-b`, jeweils frisch) gehen den Weg einer Spielerin: App Store → Spiele → Glimmertal → „Laden“ → „Öffnen“. Einladung und Antwort wandern über die Textfelder der Lobby. Bewegung, Sprung, Kamerawechsel und Platzwahl laufen über echte Tastendrücke, Bauen über das Zielen der Partie und über den Prüfhaken `play.debug`.

| Teil | Was geprüft ist | Ergebnis |
| --- | --- | --- |
| Store und Start | Laden im frischen Profil, Startmenü mit „Welt öffnen“ und „Beitreten“, Fassung 0.2 | bestanden |
| Verbinden | A öffnet, B tritt ohne eigenen Spielstand bei. Gleicher Kopf (Welt, Revision, Fingerabdruck), jede hat ihre Figur, Startplätze `spawn.1` und `spawn.2` | 258 ms vom Einfügen der Einladung bis beide spielen |
| Welt und Darstellung | 576 Teilstücke je Fenster, der Mesh-Worker rechnet (`mode: worker`), vier Stichproben am Hof stimmen in beiden Fenstern | rund 3,2 s bis alles gerechnet ist, Bildzeit der Zeichenroutine 0,2 ms |
| Zielen und Setzen | Blick auf den Boden, Ziel und freie Nachbarzelle, Planke gesetzt, B sieht sie. Bestand und Schnellleiste folgen. Die Zielanzeige bleibt auf „Setzen“ und rahmt die nächste freie Zelle | bestanden |
| Abbauen | B baut die Planke von A ab und erhält sie | bestanden |
| Gleichzeitig setzen | Beide setzen im selben Augenblick auf dieselbe freie Zelle: genau eine Aktion gilt, die andere liest „Da ist schon etwas.“, eine Planke verbraucht, gleiche Revision | bestanden |
| Ablehnungen | außer Reichweite („Zu weit weg.“), Block in die eigene Figur (`blocked_by_actor`) | bestanden |
| Teilstückgrenze | A setzt bei `[-1,20,-1]`, B bei `[0,20,-1]` (Teilstücke `[-1,1,-1]` und `[0,1,-1]`). Flächenzahlen der gezeichneten Netze in beiden Fenstern: 597/473 → 601/473 → 600/476. Die gemeinsame Fläche fehlt, das Nachbarteilstück wurde neu gerechnet | bestanden |
| Laufen | A läuft mit W bis an die Hauswand und liegt an der Fläche an (z = −4,7), steht ohne Eingabe still, springt und landet. B läuft als Gast, die Gastgeberin rechnet. Beide sehen die andere an derselben Stelle | bestanden |
| Bedienung | V wechselt in die Ich-Sicht, Taste 2 wählt den Stein, Esc öffnet das Menü | bestanden |
| Fenster geschlossen | B schließt das Fenster. A hält nach 270 ms an, die Uhr steht, A lädt neu ein. B tritt mit frischer Sitzung bei, spielt dieselbe Figur mit demselben Material am selben Ort und sieht alle Blöcke. A behält ihre laufende Partie | Wiederbeitritt in 134 ms |
| Verbindung getrennt | `peer.close()` bei B, beide Fenster bleiben offen. Beide halten an, verbinden sich neu, gleicher Kopf, alle Blöcke da | bestanden |
| Rollen tauschen | Beide zurück ins Startmenü, B öffnet eine neue Welt, A tritt bei. A setzt und läuft als Gast, B baut ab und läuft als Gastgeberin | bestanden |

Belege: [Hof bei der Gastgeberin](2-hof-gastgeberin.png), [Planke gesetzt](3-planke-gesetzt-A.png), [zwei Planken an der Teilstückgrenze, Fenster B](3-teilstueckgrenze-B.png), [Pause nach dem Trennen](5-pause-A.png), [nach dem Rollentausch](6-rollentausch-B.png).

## Befunde aus dem Aufbau der Prüfung

- **Schulterblick und Fadenkreuz.** Die Kamera steht neben der Figur, der Blickstrahl der Figur trifft deshalb eine andere Zelle als die unter dem Fadenkreuz. `play.js` sucht jetzt erst den Punkt unter dem Fadenkreuz und zielt dann vom Auge der Figur dorthin. Reichweite und Verdeckung gelten weiter von der Figur aus.
- **Zielanzeige folgt im nächsten Bild.** Direkt nach einer Aktion zeigt das HUD noch das Ziel des letzten Bildes. Die Prüfung wartet deshalb ein Bild ab.
- **Netzsperre des Testbrowsers.** `setOffline(true)` sperrt auch die Direktverbindung zwischen den Profilen (Schritt „Verbindung herstellen“ scheitert). Der Offline-Start läuft darum als eigene Prüfung mit beendetem Server.

## Offen

- Der Baumeister fehlt im Startmenü (`features.build` ist aus), bis 0C-B Stufe 2 integriert ist. Danach folgen „Hofentwurf sichern und öffnen“ und „Geänderten Hof im Koop prüfen“.
- Gemessen ist nur dieser Rechner mit zwei Profilen über die Loopback-Adresse. Zeiten für echte Geräte und zwei Internetanschlüsse liefert 0T.
- Die Welt lebt bis zum Schließen der Gastgeberin. Dauerhaftes Speichern ist Phase 1.
