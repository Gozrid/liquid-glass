# K02 · Sichern, Pause, Abschied, Start (2026-12-25-03)

Geprüft: ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/k07 über http://127.0.0.1:8107. Aufruf und Teile stehen im Kopf von `tests/browser/k02.mjs`. Verdeckte Seiten sind nachgebildet, der echte Tabwechsel gehört in die Geräteprobe 0T.

```text
     --- sichern
OK   20 Sicherungen, B baut alle 60 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":61,"sure":61,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-612s2j682s0a0v","rev":83,"hash":"b47997faf4f7f34aa2e970e66643f409d3508a56154ab69496398ccb0ebc28b6"}
OK   20 Sicherungen, B baut alle 0 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":256,"sure":256,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-612s2j682s0a0v","rev":359,"hash":"a8929a3f870d72df94d6df9d1db8937037556ab3c53caafb7b78f51255c7fc86"}
OK   20 Sicherungen, A und B baut alle 40 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"A","asked":85,"sure":85,"no":[],"busy":false},{"tag":"B","asked":102,"sure":102,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-612s2j682s0a0v","rev":566,"hash":"64f2538dcc95984143d5bf3bc661db785dfbd7ca018f9a96b18d651f1d1433d5"}
OK   beide Speicher stehen auf derselben Revision — [566,566]
     --- gestalten
OK   die andere sichert über ihr Spielmenü
OK   der Figuren-Editor bleibt offen, die Frisur bleibt gewählt — bob · bob
OK   Sichern läuft
OK   „Speichern“ während des Sicherns wartet — {"state":"saving","rev":4,"hair":"kurz"}
OK   dieses Sichern gelingt
OK   danach kommt die Frisur an
OK   beide Stände sind gleich
     Tafel: {"kind":"craft","station":null,"pos":null}
OK   höchstens acht Wünsche warten, die Tafel bleibt offen — {"out":[true,true,true,true,true,true,true,true,false,false],"want":["block.stone","block.grass","block.lantern","item.tool.hoe.wood","item.tool.can.wood","item.seed.carrot",null,null,"block.plank"],"panel":{"kind":"craft","station":null,"pos":null}}
OK   auch dieses Sichern gelingt
OK   alle wartenden Wünsche sind ausgeführt, beide Stände gleich
OK   wer beim Sichern läuft, läuft danach weiter — 0.91 Blöcke in einer halben Sekunde
     --- pause
OK   A verdeckt: B liest es binnen einer Sekunde — 9 ms · Kurze Pause Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   B: Titel und Knöpfe — ["Neu verbinden","Zum Startmenü"]
OK   beide Uhren stehen — [[31,31],[31,31]]
OK   kein Bauwunsch wird angenommen — {"rev":4,"sent":false,"pending":false}
OK   nach mehr als sieben Sekunden besteht die Verbindung noch
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   B verdeckt: A liest es binnen einer Sekunde — 7 ms · Kurze Pause Bo ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   A: Titel und Knöpfe — ["Neu verbinden","Zum Startmenü"]
OK   beide Uhren stehen — [[38,38],[38,38]]
OK   B zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   beide weg, A zuerst zurück: Die Pause bleibt
OK   B zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   beide weg, B zuerst zurück: Die Pause bleibt
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   die Tasten wirken nach der Pause sofort
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   kein Wunsch rund um die Pause geht verloren — {"actionId":4,"accepted":true,"reason":null,"rev":11}
OK   A verdeckt beim Sichern: Der Zustand bleibt saving
OK   die Musik spielt beim Sichern weiter
OK   das Sichern gelingt trotzdem
OK   danach steht die Welt für beide
OK   und die Musik schweigt auf beiden
OK   aus der Pause heraus lässt sich nicht sichern, sie bleibt still
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   danach spielt sie wieder
OK   B verdeckt beim Sichern: Der Zustand bleibt saving
OK   die Musik spielt beim Sichern weiter
OK   das Sichern gelingt trotzdem
OK   danach steht die Welt für beide
OK   und die Musik schweigt auf beiden
OK   aus der Pause heraus lässt sich nicht sichern, sie bleibt still
OK   B zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   danach spielt sie wieder
OK   Verbindung weg während der Pause: B liest es — Die Welt hält an Die Verbindung ist getrennt. Die Welt hält an, bis ihr wieder verbunden seid. Erneut beitreten Zum Startmenü
OK   A kommt zurück und sieht dasselbe — Die Welt hält an Die Verbindung ist getrennt. Die Welt hält an, bis ihr wieder verbunden seid. Neue Einladung Zum Startmenü
OK   mit neuen Codes geht es weiter
OK   „Neu verbinden“ führt in die Lobby
OK   A erfährt vom Ende
OK   Beitritt mit verdeckter Seite
OK   A liest gleich, dass B fehlt — Kurze Pause Bo ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   B zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
     --- abschied
OK   A geht ins Startmenü: B liest es binnen zwei Sekunden — 215 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B geht ins Startmenü: A liest es binnen zwei Sekunden — 217 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt das Fenster: B liest es binnen zwei Sekunden — 261 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B schließt das Fenster: A liest es binnen zwei Sekunden — 270 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A lädt neu: B liest es binnen zwei Sekunden — 67 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B lädt neu: A liest es binnen zwei Sekunden — 66 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt den Tab: B liest es binnen zwei Sekunden — Deine Mitspielerin hat das Spiel verlassen Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   ohne gelungenes Sichern entfällt der Satz — Deine Mitspielerin hat das Spiel verlassen Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   Seite von B stürzt ab: A hält an
OK   und liest von einer Störung, nicht von einem Abschied — Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun. Neu verbinden Zum Startmenü
     --- start
OK   WebGL fehlt auf B: Tafel mit Grund — Die Welt startet auf diesem Gerät nicht Der Browser stellt keine 3D-Grafik bereit. Schließe andere Tabs, lade die Seite neu oder nimm einen anderen Browser. Zum Startmenü
OK   nur „Zum Startmenü“ — ["Zum Startmenü*"]
OK   A hält an und nennt den Grund — Die Welt hält an Auf dem anderen Gerät ließ sich die Welt nicht starten. Dein Stand ist gesichert. Neue Einladung Zum Startmenü
OK   keine Reste auf der Spielfläche
OK   ohne Neuladen öffnet sich danach eine andere Welt
OK   WebGL fehlt auf A: Tafel mit Grund — Die Welt startet auf diesem Gerät nicht Der Browser stellt keine 3D-Grafik bereit. Schließe andere Tabs, lade die Seite neu oder nimm einen anderen Browser. Zum Startmenü
OK   nur „Zum Startmenü“ — ["Zum Startmenü*"]
OK   B hält an und nennt den Grund — Die Welt hält an Auf dem anderen Gerät ließ sich die Welt nicht starten. Dein Stand ist gesichert. Erneut beitreten Zum Startmenü
OK   keine Reste auf der Spielfläche
OK   ohne Neuladen öffnet sich danach eine andere Welt
OK   der Abgleich bietet „Abbrechen“ — ["Abbrechen"]
OK   „Abbrechen“ führt ins Startmenü
OK   A bleibt nicht im Abgleich hängen — Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   neuer Versuch gelingt
OK   Abbrechen mitten im Wiederverbinden verliert keinen Stand — {"before":{"worldId":"w-4v5i5h0v4j272e","rev":16,"hash":"9b4a1459638d60232d2885cf09057b17c507a999d9206fd5f52e52b2ad489928"},"kept":{"worldId":"w-4v5i5h0v4j272e","rev":17,"hash":"0712ce284ac2d12304df1d1f7aecccf350a36aefc7d0ffce412c6e8da109a62c"}}
     --- szene
OK   Abschnitt ohne Text: A verdeckt, B liest es
OK   Abschnitt ohne Text: das Bild der Szene steht — [{"t":0.05,"beat":0,"tick":36991},{"t":0.05,"beat":0,"tick":36991}]
OK   Abschnitt ohne Text: ohne Klick weiter, Tafel weg
OK   B hat zugestimmt: A verdeckt, B liest es
OK   B hat zugestimmt: das Bild der Szene steht — [{"t":0.5832000000000006,"beat":2,"tick":36991},{"t":0.5832000000000006,"beat":2,"tick":36991}]
OK   B hat zugestimmt: ohne Klick weiter, Tafel weg
OK   die Zustimmung von B gilt noch — {"beat":2,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":["p-656m2x615q1p1j"],"open":true,"run":1,"skip":[],"there":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"],"who":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"]}
OK   mit A geht es weiter
OK   beim Sichern gedrückt: Der Datensatz bleibt, wie er ist — {"beat":4,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"],"who":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"]}
OK   Sichern mitten in der Szene gelingt
OK   danach zählen beide Zustimmungen
OK   Sichern mit Antworten gelingt
OK   danach Pause, weil A fehlt, die Antworten warten
OK   Entscheidung: ohne Klick weiter, Tafel weg
OK   beide Antworten kommen an, die Szene geht weiter — {"beat":10,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"],"who":["p-4r2f4q0l3d6454","p-656m2x615q1p1j"]}
OK   die Spieluhr stand die ganze Szene über
OK   die Zustimmung von B ist unterwegs
OK   „Überspringen“ kommt trotz offener Meldung an, die Szene endet — null
OK   direkt nach der Szene: Pause
OK   direkt nach der Szene: ohne Klick weiter, Tafel weg
OK   die Spieluhr läuft wieder, auf beiden Geräten — [{"zustand":"playing","laeuft":true,"uhr":11,"szene":null},{"zustand":"playing","laeuft":true,"uhr":11,"szene":null}]
OK   gemeinsam sichern gelingt
OK   Wünsche von B gelten wieder
OK   gleicher Fingerabdruck
     --- ausfall
OK   4 s Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 1 ms
OK   4 s Ausfall: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":3,"hash":"32086a2e7c4c54992cad1b4f0130d89a69a358a4e40b10d74352430bfba2617a"}
OK   4 s Ausfall: keine Tafel, die Partie lief durch
OK   Ausfall: Beide lesen nach gut sieben Sekunden, was los ist — [7013,6983]
OK   Ausfall: „Neu verbinden“ ist gleich da — [["Neu verbinden","Zum Startmenü"],["Neu verbinden","Zum Startmenü"]]
OK   Ausfall: beide Uhren stehen
OK   Ausfall: Wer zurückkommt, liest wieder von der Leitung — Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun. Neu verbinden Zum Startmenü
OK   Ausfall beim Bauen: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 958 ms
OK   Ausfall beim Bauen: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":140,"hash":"b95d5933f2553f3de85f2e4bc4d78dc32770de06dc9ac7816e9ccbad3caf38cd"}
OK   Ausfall beim Bauen: Kein Wunsch ging verloren — [{"asked":126,"sure":126,"no":[],"busy":false},{"asked":10,"sure":10,"no":[],"busy":false}]
OK   abgemeldet, dann Ausfall: Beide Gründe gelten, der Text bleibt bei der Mitspielerin — [["partner","quiet"],["quiet","self"]]
OK   B kommt während des Ausfalls zurück und liest von der Leitung — Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun. Neu verbinden Zum Startmenü
OK   abgemeldet, dann Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 1168 ms
OK   abgemeldet, dann Ausfall: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":141,"hash":"b45c614df2ceae8b65daa4cbc9b4507a212ec33dab6436c1d0fc9b249ee1f266"}
OK   A geht während des Ausfalls: B erfährt es, sobald die Leitung wieder da ist — Kurze Pause Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   Leitung zuerst, dann A zurück: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 2 ms
OK   Leitung zuerst, dann A zurück: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":143,"hash":"a75617fe51cb5b1d124e91233c716c1b94569834768a2b0a7a1859b0734a9df2"}
OK   Sichern mit 4 s Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 141 ms
OK   Sichern mit 4 s Ausfall: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":143,"hash":"a75617fe51cb5b1d124e91233c716c1b94569834768a2b0a7a1859b0734a9df2"}
OK   Sichern mit 4 s Ausfall: Es gelingt
OK   Sichern im Ausfall: Der Grund wird gemerkt, der Zustand bleibt saving
OK   Sichern im Ausfall: Es scheitert nach der Frist, danach steht die Welt — {"ok":false,"state":"paused","hold":["quiet"]}
OK   Sichern im Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 969 ms
OK   Sichern im Ausfall: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":143,"hash":"a75617fe51cb5b1d124e91233c716c1b94569834768a2b0a7a1859b0734a9df2"}
OK   Bitte um Sichern im Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 1898 ms
OK   Bitte um Sichern im Ausfall: gleicher Fingerabdruck — {"worldId":"w-504o4h3q1d1j49","rev":144,"hash":"3003f4ae78f11982ee3b984debe25b6dfb122d29d0e4dc06b4ddaa104f406b3f"}
OK   Bitte um Sichern im Ausfall: Sie kommt danach an, beide sichern
OK   „Neu verbinden“ führt beide sofort in die Lobby
OK   mit neuen Codes geht es weiter
     --- ausfallszene
OK   Szene: Beide lesen von der Leitung
OK   Szene: Das Bild steht auf beiden Geräten — [[2,6.999700000000032,[]],[2,6.999700000000035,[]]]
OK   Szene: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 935 ms
OK   Szene: gleicher Fingerabdruck — {"worldId":"w-2q702n033w684p","rev":9,"hash":"b8953aafd726e2169e2fe2b88245dc4e19f60cc09ec163c84e120a825975d6ef"}
OK   Szene: Die Zustimmung aus dem Ausfall kommt an
OK   Szene: Mit A geht es weiter
OK   Szene: Sie lässt sich danach überspringen
Konsole: nichts Unerwartetes
== 161 bestanden, 0 fehlgeschlagen
```
