# 3K · Dorfläden · 3. Dezember 2026

Ausgangsstand `beebe47`. Neun Läden in Lindhain haben eigene An- und Verkaufssortimente sowie Ansprachen. Rosweth, Brannik, Lotte, Anselm, Gerda und Fabius schalten einzelne Waren über den gemeinsamen Ruf bei der jeweiligen Person frei. Fabius ist an seinen Besuchstagen erreichbar. Oles Tierkauf liefert die vorhandene Tiermarke direkt ins eigene Inventar, aus dem das Tier wie bisher am Hof platziert wird.

`sim/trade.js` exportiert `shopRules` zusätzlich zu den bisherigen `tradeRules`. Der Dialog liest `shopView({state, actor, world, config}, personId)` mit `config.village.personAt(personId, state.clock.tick)` und `config.reach`. `shop.buy` und `shop.sell` übernehmen je `{personId,itemId,count}`. Der Host prüft Anwesenheit, Entfernung, Angebot, Ruf und Geld oder Bestand. Kasse und Inventar gehen gemeinsam in eine Revision. Die Freischaltung liest `records.villageReputation[personId].value`. Ein fehlender Ruf zählt als null.

Die Versandkiste bleibt für Versand und bestehende Bestellungen erhalten. `orderCatalog(village)` filtert Tierbestellungen, sobald Lindhain eingebunden ist. Bestände und Bestellungen aus älteren Spielständen benötigen keinen neuen Datensatz.

- [Lauf 01](2026-12-03-01/node.log) prüfte die reine Phase-2-Arbeitskopie mit 3K. Der exakte Schlüsselvergleich der Versandregeln fand die zwei neuen Regeln.
- [Lauf 02](2026-12-03-02/node.log) prüfte nach dem getrennten Export 458 Tests ohne Fehler, darunter sechs Tests für 3K. Die Prüffigur und der Dorfladen verwenden konstruierte Positionen.

Die Phasenintegration bindet die realen Tagesrouten, den Dorf-Dialog und die Kisten-Katalogansicht ein.
