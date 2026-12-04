# 5I · Store-Update von 0.8 auf 0.9 · 04.12.2026

**26 von 26 Prüfungen bestanden.** Zwei frische, getrennte Chromium-Testprofile installierten Glimmertal 0.8 aus `1928075`. Beide Figuren eröffneten gemeinsam eine Welt und bestätigten eine Blockänderung. Der Snapshotserver wechselte auf `8e3805e`. Beide Profile boten das Update an und legten sämtliche 83 Dateien bytegenau im Store-Cache ab.

Nach vollständigem Stopp des HTTP-Servers und Neustart von Chromium öffneten beide Profile dieselbe Koop-Welt aus dem aktualisierten Store-Eintrag. Weltkennung, Name, Saatwert, die gesetzte Planke und die vorhandenen Ortsbaupläne blieben erhalten. Beide Renderer verwendeten den Mesh-Worker. Die Migration hob den Inhaltsstand von 3 auf 4 und wurde auf beiden Geräten in derselben Revision 3 sichtbar. Spiegelsee, Kammgebirge und Dämmermoor erschienen mit ihren Kapiteln, Ankern und gespeicherten Ursprüngen. [Messwerte](messwerte.json) · [Laufprotokoll](protokoll.txt)

```sh
env -u HEADED node plan/glimmertal/tests/browser/3i-update.mjs 8e3805e 1928075
```

Der Lauf verwendete Node v26.13.1 auf macOS (arm64), Playwright 1.65.1 und Headless-Chromium. Der Prüftreiber startet auf Port 8037 einen eigenen Snapshotserver. App-Fassung und Inhaltsstand stammen aus den jeweiligen Archiven. Der Test leitet die neuen Gebiete aus dem Zielkatalog ab.
