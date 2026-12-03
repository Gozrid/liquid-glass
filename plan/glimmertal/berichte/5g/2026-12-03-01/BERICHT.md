# 5G · Gemeinsame Schnittstelle der Gebietspakete

Am 03.12.2026 starteten 5SEE, 5BERG und 5MOOR auf Basis von `1928075` in den Arbeitskopien `5see`, `5berg` und `5moor` auf den gleichnamigen Branches unter `glimmer/` mit den Ports 8001, 8002 und 8003. Die Integration liefert den [Stationsvertrag](../../../technik.md#14--spiegelsee-kammgebirge-und-dämmermoor-03122026), die drei Gabenkennungen und die Palette für Glimmererz und Lichtsaat.

Auf macOS mit Node v26.13.1 liefen die bisherigen Schrein-, Wächter- und Formstabprüfungen erfolgreich (8/8). Aufruf im Repository:

```sh
node --test plan/glimmertal/tests/unit/4g-schrein.test.mjs plan/glimmertal/tests/unit/4s.test.mjs
```

[Ausgabe](unit.txt). Offen sind die drei gelieferten Szenen, die Anwendung der Gaben und der Durchlauf über den Store.
