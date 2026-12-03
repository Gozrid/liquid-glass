# 4U · Reine Prüfungen · 03.12.2026

Basis `d89460e` mit dem 4U-Diff, macOS arm64, Node `v26.13.1`. Die Prüfungen laufen ohne Browser. [Originalausgabe](node-test.log)

```sh
node --test plan/glimmertal/tests/unit/{1u,1k-u,2u,4u}.test.mjs
```

Die drei neuen Prüfungen behandeln Rollenwechsel in der Kartenperspektive, den versetzten Stein samt beider Rufvorschläge und die Reihenfolge der abgeschlossenen Stationen. Die vorhandenen HUD- und Eingabeprüfungen liefen gemeinsam mit ihnen durch.
