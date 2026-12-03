# Lindhain im Store-Koop · 3I · 03.12.2026

Prüfstand `0b6152d` mit Playwright 1.65.1 und dem zugehörigen Chromium 159.0.8154.6 in zwei frischen dauerhaften Browserprofilen auf Darwin 27.2.0 arm64. Der Server liefert die Prüf-Arbeitskopie über `127.0.0.1:8001` aus.

```sh
python3 -m http.server 8001 --bind 127.0.0.1 --directory .
GLIMMER_URL=http://127.0.0.1:8001 node plan/glimmertal/tests/browser/3i-dorf.mjs
```

Der lokale Prüfbranch verwendet die Playwright-Installation der Hauptarbeitskopie per `GLIMMER_PLAYWRIGHT=../../../../../plan/glimmertal/tests/node_modules/playwright`. Die Zeit wird für Abend und Ladenöffnung über den vorhandenen Prüfhaken eingestellt. Der Editor bekommt auch die Blickrichtung für die Auswahl. Auswahl, Verschieben, Rundgang, Gespräche, Kauf und Speichern verwenden die gewöhnlichen Tasten und Oberflächen.

- [Lauf 01](2026-12-03-01/protokoll.txt) bestätigte sieben Tore bis zum gemeinsamen Sichern. Beim Rollenwechsel öffnete die Menü-Taste im Gastprofil das Spielmenü nicht. Die Wiederholung prüft die gespeicherten Testprofile nach einem Neuladen.
- [Lauf 02](2026-12-03-02/protokoll.txt) bestätigte dieselben sieben Tore. Nach erfolgreicher Wiederöffnung waren beide Store-Apps bereits installiert. Die Testprüfung des Rückgabewertes wurde auf diesen Fall korrigiert.
- [Lauf 03](2026-12-03-03/protokoll.txt) bestand alle acht Tore ohne unerwartete Konsolenmeldungen. Nach dem gemeinsamen Sichern und Neuladen eröffnete Profil B seine gespeicherte Testwelt. Profil A trat als Gast bei und behielt die gekaufte Möhrensaat. Ruf, Gespräch, Kasse und versetztes Haus waren auf beiden Seiten erhalten. [Messwerte](2026-12-03-03/messwerte.json) · [Parzelle im Baumeister](2026-12-03-03/01-parzelle-vorschau.jpg) · [Gespräch mit Hedda](2026-12-03-03/04-hedda-gespraech.jpg) · [Einkauf bei Rosweth](2026-12-03-03/05-rosweth-einkauf.jpg)
