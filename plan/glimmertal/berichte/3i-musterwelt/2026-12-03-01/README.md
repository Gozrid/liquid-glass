# Musterwelt Lindhain 0.7 · 03.12.2026

Der Export kommt aus dem bestehenden Profil `3m-b` des [3M-Koop-Laufs auf Port 8000](../../3m/2026-12-03-03/protokoll.txt). Im Store wurde die bereits installierte Fassung 0.7 geöffnet und auf der Weltliste „Datei“ gewählt. Das Profil blieb erhalten. Chromium 159.0.8154.6 über Playwright 1.65.1 auf Darwin arm64. Die separat abgelegte Weltdatei ist der unveränderte Download.

- Welt-ID `wt-5r4j6q331j4y5h`, Revision 10, Speicherformat 1, Inhaltsstand 2, 210.234 UTF-8-Bytes.
- Heddas Auftrag ist abgeschlossen und der gemeinsame Ruf beträgt 4. In der ersten Truhe liegt eine Möhrensaat. Die zweite ist leer. Die Figur auf Platz 2 hat nach der Entnahme sieben Möhrensaat im Inventar.
- Kanonischer Fingerabdruck `1f75238c2f2c6d98753214a13aef3ca3bcc89b8454234e14281578d038476b10`.
- SHA-256 der Download-Datei `7e5dc547a33b996dd7e4ab0dbd2e88f91a742e1b5c6f3f36775697003e84a153`.

[Musterwelt](../../../tests/fixtures/saves/lindhain-0.7.glimmertal.world) · [Erwartete Daten](../../../tests/fixtures/saves/lindhain-0.7.expect.json) · [Leseprüfung](../../../tests/unit/3i-musterwelt.test.mjs)

```sh
node --test plan/glimmertal/tests/unit/3i-musterwelt.test.mjs
```

Der lesende Test prüft den Weltexport mit dem bestehenden Codec, den kanonischen Fingerabdruck, den bytegleichen Rundlauf und die Truhen an ihren Weltkoordinaten. [Laufprotokoll](node.txt)

Für einen neuen Export aus derselben Arbeitskopienstruktur läuft die Hauptarbeitskopie bereits auf Port 8000. Aus der isolierten Prüf-Arbeitskopie:

```sh
GLIMMER_ROOT="$(cd ../../../../.. && pwd)" GLIMMER_URL=http://127.0.0.1:8000 \
GLIMMER_PLAYWRIGHT=../../../../../plan/glimmertal/tests/node_modules/playwright \
node plan/glimmertal/tests/fixtures/saves/lindhain-0.7.export.mjs
```
