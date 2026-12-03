# 4G · Untergrund und Kopfraum des versetzten Steins · Lauf 2026-12-03-02

Die Hostprüfung verlangt nach dem Review eine feste Bodenzelle sowie freie Fuß- und Kopfzellen. Alle drei Zellen müssen innerhalb der Welt liegen. Ein Körper in Fuß- oder Kopfzelle führt ebenfalls zur Ablehnung. Dieselbe Prüfung gilt bei der Versetzung mit beiden Zustimmungen.

`node --test plan/glimmertal/tests/unit/4g-regeln.test.mjs` auf Darwin arm64 mit Node v26.13.1. Die Testwelt entfernt nach der ersten Zustimmung den Boden und setzt nach dessen Wiederherstellung ein Dach. In beiden Fällen bleibt der ursprüngliche Stein bestehen. Erst nach erneutem Freiräumen und der Reichweitenprüfung zieht der Stein um. Ein eigener Test bestätigt, dass der Weltblickstrahl einen Zielvektor der Länge 10 normiert und die Trefferentfernung in Blockkanten misst. Sieben Fälle bestanden. [Laufprotokoll](4g.log)

Die Spielszene kann den versetzbaren Zielpunkt auf einer begehbaren Fläche wählen. Die Abnahme mit der echten Karte erfolgt in der Integration.
