# 5S und 5F · Gaben am Prüfhof · 04.12.2026

Fünf Node-Prüfungen bestanden auf Darwin arm64 unter Node v26.13.1. Die Rollen liefen in zwei getrennten Instanzen der echten Spielsimulation. Gast und Gastgeberin erhielten dieselben bestätigten Revisionen. Wasserlauf und Spielstand wurden auf beiden Seiten mit ihren jeweiligen Fingerabdrücken verglichen. [Protokoll](unit.txt)

- Wasserform, Steinruf und Lichtsaat blieben bis zur Freischaltung gesperrt. Ungültige Betriebsarten, Weltgrenze, Reichweite, belegte Zellen und ungeeigneter Untergrund führten zu den erwarteten Ablehnungen ohne Zelländerung.
- Wasserform setzte genau eine Quelle. Dieselbe Aktions-ID erzeugte kein zweites Delta. Eine neue Setz-Aktion an derselben Zelle wurde abgelehnt. Auf der Gegenseite der Teilstückgrenze x=15/16 floss das Wasser mit Stufe 7. Nach dem Stoppen fiel sie auf 0.
- Steinruf hob die Grasfläche über die Teilstückgrenze y=15/16. Die zweite Erhöhung aus der bereits überbauten Ausgangszelle wurde abgelehnt. Nach Export des Gaststands hob die neue Gastgeberin die Änderung auf. Beide Seiten sahen wieder Luft über dem Boden.
- Bei Sonne bewässerte der abgeleitete Auslauf zwei Möhrenfelder. Die über die Teilstückgrenze reichende Lichtsaat ließ das nähere Feld am ersten Morgen um zwei Wachstumsstufen zulegen. Das Kontrollfeld legte um eine Stufe zu. Nach der Wiederaufnahme erntete die neue Gastgeberin am dritten Tag eine Möhre. Sie säte neu und hob die Lichtsaat auf. Am nächsten Morgen wuchsen beide Felder wieder um je eine Stufe. Lichtsaat auf dem trockenen Prüfhof führte zu keinem Wachstum.

## Wiederholen

Der Test verwendet einen flachen Hof mit festem Startwert, zwei Figuren, Gras, einem Feldpaar und je nach Prüffall Gabe-Datensätzen. Der Export benutzt das Weltdateiformat, der Neustart baut die Wasserstände aus den gespeicherten Quellen neu auf. Browser- und WebRTC-Rollenwechsel sowie die Bedienung im Tagebuch prüft die Store-Abnahme.

Stand der Produktmodule war die Integrationsarbeitskopie auf `75ab4cc` mit der laufenden 0.9-Implementierung. Die Git-Blob-Kennungen lauten `e9266995b937113cb235a5cf982b421aade515f8` für `sim/actions.js`, `c15ee43b1beb8813157f913be701c25f6b2909e6` für `sim/building.js` und `7b0e95b4d9fbb5861f1aa6d65e673f7b42202721` für `sim/farm.js`. Im Gebietscheckout zeigt `GLIMMER_ROOT` auf diesen Integrationsstand.

```sh
GLIMMER_ROOT="<Hauptarbeitskopie>" node --test plan/glimmertal/tests/unit/5-gaben.test.mjs
```
