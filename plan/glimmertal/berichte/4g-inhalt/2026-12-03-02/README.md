# 4G · Orts- und Kapitelinhalte · Gesamtlauf · 03.12.2026

Geprüfter Basisstand `8970878` mit dem 4G-Inhaltsdiff aus `cecaf98`, macOS auf arm64, Node `v26.13.1`. Der Lauf umfasste alle vorhandenen reinen Prüfungen im Inhaltsworktree. [Originalausgabe](node-suite.log)

```sh
node --test plan/glimmertal/tests/unit/
```

482 von 483 Prüfungen bestanden in 24,84 Sekunden. Die Prüfung zur vollständigen Dateiliste des Glimmertal-Eintrags im lokalen Store schlug fehl. Sie erwartete die drei neuen Inhaltsmodule in `parts`: `glimmer/content/chapters/altwald.js`, `glimmer/content/chapters/prolog.js` und `glimmer/content/places/altwald.js`. Die Integrationslieferung nimmt die Module zusammen mit den Spielregeln und dem Startpunkt der Prüfszene in den Store auf.
