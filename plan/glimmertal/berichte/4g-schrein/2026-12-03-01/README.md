# 4G · Glimmerfaden am Schrein · 03.12.2026

Der Altwald-Schritt `schrein` braucht einen aktiven Glimmerfaden, dessen Licht die Schreinmarke erreicht, und die getrennte Zustimmung beider Figuren. `when: { op: 'threadAtMark' }` ist eine Bedingung von Kapitelformat 2. Sie benutzt die aktuelle Figurenposition und die vorhandene Lichtprüfung `lightsCell`. Das Rätsel wertet die Marke unabhängig vom Blockmaterial aus. Eine andere Figur kann den Faden übernehmen, wenn die erste ihn löst oder sich entfernt. Der Hinweis des Wurzelwächters beschreibt, wie das Licht durch verbundene Wurzeln fließt und am Riss erlischt.

Für die Prüfszene stehen die Figuren beispielsweise bei `[-33.5,20,1.5]` und `[-32.5,20,1.5]`. Eine Figur richtet `thread.hold` auf die Bodenoberfläche bei `[-34,20,1.5]`, anschließend senden beide `story.agree` mit Kapitel `altwald`, Schritt `schrein` und Zweck `step`. Der Faden muss bis zur zweiten Zustimmung aktiv bleiben. Der Host löst den Schritt danach in derselben Revision ab.

## Prüflauf

Basis `0c7de11` mit dem Schrein-Diff. macOS arm64, Node `v26.13.1`. Der Lauf benutzt echte Orts-, Welt-, Kollisions- und Spielmodule ohne Browser. [Originalausgabe](node-test.log)

```sh
node --test plan/glimmertal/tests/unit/{1k-g,4g-inhalt,4g-regeln,4g-schrein}.test.mjs
```

Alle 29 Prüfungen bestanden. Drei neue Prüfungen decken den Formatvertrag, fehlendes oder entferntes Fadenlicht sowie den gemeinsamen Abschluss am umgebauten Schrein ab. In diesem Aufbau sind die Laternen entfernt und der Boden am Tor besteht aus Planken. Bewegung außerhalb der Halteposition und Loslassen sperren die zweite Zustimmung. Nach der Fadenübernahme durch die andere Figur beginnt der Wächterabschnitt.
