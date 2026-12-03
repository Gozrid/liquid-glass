# 4I · Store-Abnahme der Phase 4 · Lauf 2026-12-03-04

16 Prüfungen bestanden, keine Fehler und keine unerwarteten Konsolenmeldungen. Die App 0.8 wurde in zwei frischen Chromium-Profilen im Store installiert. Getestet wurde der zusammengeführte Arbeitsstand ab `37b01df`, mit dem Prüfprogramm aus dem Worktree `4i-store`. Chromium 159.0.8154.6 lief headless auf Darwin arm64 unter Node v26.13.1. Die Einladungen der beiden Rollenwechsel und des ersten Beitritts dauerten 200, 185 und 959 ms. [Laufprotokoll](protokoll.txt) · [Messwerte](messwerte.json)

```sh
GLIMMER_ROOT="<Hauptarbeitskopie>" GLIMMER_URL=http://127.0.0.1:8000 \
  GLIMMER_PLAYWRIGHT="<Hauptarbeitskopie>/plan/glimmertal/tests/node_modules/playwright" \
  node plan/glimmertal/tests/browser/4i.mjs
```

- Beide Figuren schlossen den Prolog und Heddas Auftrag ab. Nach dem Einmauern wurde der Stein gemeinsam nach `[-22,20,2]` versetzt. Der erste Startentscheid blieb nach der gemeinsamen Sicherung und dem Rollenwechsel sichtbar. [Journal und Karte](01-versetzter-stein.png)
- Der selbst gebaute Übergang wurde vor der regulären Reparatur überquert. Die drei Steinblöcke blieben erhalten. Die Reparatur kostete beide Figuren je fünf Planken. Eine Figur hielt anschließend den Glimmerfaden am Schrein, bis beide zugestimmt hatten. [Vorzeitiger Übergang](02-eigener-uebergang.png)
- Abweichende friedliche Rätselwahlen ließen den Wächter offen. Beide stimmten anschließend der Gabe zu. Zwei Setz-Eingaben bauten eine Dreierlinie zu drei Planken. Beim zweiten Rollenwechsel blieben Gabe und Bauwerk auf beiden Geräten erhalten. [Formstab](03-formstab.png)

Das Prüfprogramm verwendet reale Bewegungs- und Eingabewege. Die Blickrichtung wird über den vorhandenen Prüfhaken gesetzt. Für die drei Steinblöcke am Rand der Schlucht ruft der Prüfhaken die normale Bauaktion über die verbundene Partie auf. Die Versetzung erhielt einen Standplatz mit Sicherheitsabstand zum Körperquader. Beim Verlassen nach dem Sichern wartet der Test auf das Menü und berücksichtigt die 400-ms-Escape-Entprellung.

## Spielbarer Musterstand

Der Export entstand aus dem Store-Snapshot in der gemeinsam bestätigten Revision 36. Weltkennung `w-3m3g641k1d466g`, SHA-256 `1d5adbf2e389a2cf9d70317c2ed900604dec449a53aba127f6f502b98f55b363`. Die Datei wurde mit dem Produktionscodec und echten Block- und Ortsprüfungen decodiert. Der neu berechnete Fingerabdruck und alle erwarteten Eigenschaften stimmen überein. [Weltdatei](lindhain-altwald-0.8.glimmertal.world) · [Erwartete Eigenschaften](lindhain-altwald-0.8.expect.json)
