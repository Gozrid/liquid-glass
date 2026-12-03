# 4U · Browserlauf 01 · 03.12.2026

Inhaltsstand `d89460e` mit dem 4U-Diff, macOS arm64, Node `v26.13.1`, Playwright `1.65.1`, Chromium `159.0.8154.6`, headless. Der lokale HTTP-Server lieferte den 4U-Worktree unter `http://127.0.0.1:8015` aus.

```sh
GLIMMER_URL=http://127.0.0.1:8015 node plan/glimmertal/tests/browser/4u.mjs
```

Drei Prüfungen bestanden. Der Desktop-Kartentest brach ab, weil der Testaufbau `worldPlaces()` für den gewöhnlichen Hof verwendete. Diese Ortsliste enthält auf dem 4G-Basisstand keinen Altwald. Der Wiederholungslauf richtet die echte Kapitelwelt mit `storyWorld().places` ein. [Originalausgabe](browser.log) · [Umgebung](messwerte.json)
