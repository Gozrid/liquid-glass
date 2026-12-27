# k08 · Dauerhafter Speicher (S2), Lauf 2026-12-25-02

`tests/browser/1i-dauerhaft.mjs` über `http://127.0.0.1:8108`: **20 bestanden, 0 fehlgeschlagen**, Konsole ohne Unerwartetes. Browserkennung und `navigator.storage` sind nachgestellt, der Browser ist Chromium.

- „Anlegen“, „Beitreten“ und das Laden aus einer Datei bitten je Sitzung einmal. Fehlt die Schnittstelle oder wirft sie, zählt das als Nein und die Welt entsteht trotzdem.
- Der Hinweis steht bei Nein auf dem iPad und in Safari auf dem Mac. Er fehlt bei Ja, ohne Welten, in der installierten App und in Chrome.
- „Später“ wirkt sieben Tage: kurz davor bleibt der Hinweis aus, danach steht er wieder da.
- Bilder: `2-so-gehts-ipad.jpg`, `3-so-gehts-mac.jpg`.

**Offen, nur am Gerät prüfbar:** der Durchgang auf einem echten iPad (Tab, Datei, Home-Bildschirm, Welt laden, spielen) und ob der Dateidownload in der installierten App klappt. Wenn nicht, braucht „Datei“ dort `navigator.share`.
