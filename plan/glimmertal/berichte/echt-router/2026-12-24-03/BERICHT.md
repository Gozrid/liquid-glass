# Router-Tor: Codetausch über zwei Internetanschlüsse

24.12.2026 · Paket k01 (N1, N9, N6 und das Teilstück Codetausch aus P1) · Ergebnis: **grün, 13 von 13**, ohne Nachschub rot

```sh
python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-router.mjs
```

Zwei nachgebildete Router ([router.mjs](../../../tests/router.mjs)) lassen Pakete nur herein, wenn in den letzten 30 Sekunden von innen etwas hinausging. Chromium 159 und Firefox 159, je zwei getrennte Profile auf einem Rechner.

| Wartezeit bis zum Einlösen | Mit Nachschub, beide Browser | Stand vor N1 (`6921bbd5`) | Neuer Code, Nachschub abgeschaltet |
|---|---|---|---|
| 5 s | verbunden | verbunden | verbunden |
| 20 s | verbunden | beide gescheitert | Chromium verbunden, Firefox gescheitert |
| 90 s | verbunden | beide gescheitert | beide gescheitert |
| 300 s | verbunden | beide gescheitert | beide gescheitert |
| Lobby, 90 s Pause, Gast am Tablet | beide spielen, gleicher Stand | gescheitert | gescheitert |

Messwerte: [grüner Lauf](messwerte.json) · [Gegenprobe vor N1](../2026-12-24-01/messwerte.json), 2 bestanden, 10 rot · [Gegenprobe ohne Nachschub](../2026-12-24-02/messwerte.json), 5 bestanden, 7 rot. Die Prüfung „Restzeit ohne Scrollen im Fenster“ kam erst nach den Gegenproben dazu.

![Gastgeberin wartet](lobby-gastgeberin-wartet.png)
![Gast am Tablet wartet](lobby-gast-wartet.png)

**Beobachtung.** Ohne Nachschub endet der Versuch in Firefox trotz der neuen Regel für `failed` nach 11 s. Der Nachschub muss Firefox also erreichen, bevor er aufgibt.

**Offen für die Geräteprobe 0T.** Safari und iPad, ob das iPad seine Verbindungswege behält, während jemand im Messenger ist, und wie lange echte Router ihre Adresse behalten.
