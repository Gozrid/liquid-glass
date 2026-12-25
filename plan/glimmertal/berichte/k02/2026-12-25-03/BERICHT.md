# K02 · Sichern, Pause, Abschied, Start (2026-12-25-03)

Geprüft: ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/k07 über http://127.0.0.1:8107. Aufruf und Teile stehen im Kopf von `tests/browser/k02.mjs`. Verdeckte Seiten sind nachgebildet, der echte Tabwechsel gehört in die Geräteprobe 0T.

```text
     --- sichern
OK   20 Sicherungen, B baut alle 60 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":51,"sure":51,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-2v625a06000r46","rev":73,"hash":"c9025f80198a9509e3802b8487a86ccf58d8961530bdb2949ceef56c83619a17"}
OK   20 Sicherungen, B baut alle 0 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":234,"sure":234,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-2v625a06000r46","rev":327,"hash":"333ba586f4db0366bf7528dd11d7d9cccc59110a22b077bf80b45ed68ed70f6e"}
OK   20 Sicherungen, A und B baut alle 40 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"A","asked":83,"sure":83,"no":[],"busy":false},{"tag":"B","asked":97,"sure":97,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-2v625a06000r46","rev":527,"hash":"ffdc733acf146ef4cde210dd8b82761ee70530b2f971df586134a413de903f08"}
OK   beide Speicher stehen auf derselben Revision — [527,527]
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
OK   wer beim Sichern läuft, läuft danach weiter — 0.70 Blöcke in einer halben Sekunde
     --- pause
OK   A verdeckt: B liest es binnen einer Sekunde — 8 ms · Kurze Pause Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   B: Titel und Knöpfe — ["Neu verbinden","Zum Startmenü"]
OK   beide Uhren stehen — [[31,31],[31,31]]
OK   kein Bauwunsch wird angenommen — {"rev":4,"sent":false,"pending":false}
OK   nach mehr als sieben Sekunden besteht die Verbindung noch
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   B verdeckt: A liest es binnen einer Sekunde — 12 ms · Kurze Pause Bo ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   A: Titel und Knöpfe — ["Neu verbinden","Zum Startmenü"]
OK   beide Uhren stehen — [[37,37],[37,37]]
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
OK   A geht ins Startmenü: B liest es binnen zwei Sekunden — 252 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B geht ins Startmenü: A liest es binnen zwei Sekunden — 239 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt das Fenster: B liest es binnen zwei Sekunden — 272 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B schließt das Fenster: A liest es binnen zwei Sekunden — 279 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A lädt neu: B liest es binnen zwei Sekunden — 87 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B lädt neu: A liest es binnen zwei Sekunden — 65 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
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
OK   Abbrechen mitten im Wiederverbinden verliert keinen Stand — {"before":{"worldId":"w-5o3l611p3s3k2k","rev":16,"hash":"c74e88c357d0133eb896f0241e41519a5bdd1fb46743fa6cad3ff9ec4a96b86b"},"kept":{"worldId":"w-5o3l611p3s3k2k","rev":17,"hash":"df22037e7ced901830517f99b425b906b536569988077cc2f05c4323cd2d3bfe"}}
     --- szene
OK   Abschnitt ohne Text: A verdeckt, B liest es
OK   Abschnitt ohne Text: das Bild der Szene steht — [{"t":0.016600000000000364,"beat":0,"tick":36991},{"t":0.016600000000000364,"beat":0,"tick":36991}]
OK   Abschnitt ohne Text: ohne Klick weiter, Tafel weg
OK   B hat zugestimmt: A verdeckt, B liest es
OK   B hat zugestimmt: das Bild der Szene steht — [{"t":0.5832999999999992,"beat":2,"tick":36991},{"t":0.5832999999999992,"beat":2,"tick":36991}]
OK   B hat zugestimmt: ohne Klick weiter, Tafel weg
OK   die Zustimmung von B gilt noch — {"beat":2,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":["p-6z470c2u4t4p3x"],"open":true,"run":1,"skip":[],"there":["p-18543a4m625p0k","p-6z470c2u4t4p3x"],"who":["p-18543a4m625p0k","p-6z470c2u4t4p3x"]}
OK   mit A geht es weiter
OK   beim Sichern gedrückt: Der Datensatz bleibt, wie er ist — {"beat":4,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-18543a4m625p0k","p-6z470c2u4t4p3x"],"who":["p-18543a4m625p0k","p-6z470c2u4t4p3x"]}
OK   Sichern mitten in der Szene gelingt
OK   danach zählen beide Zustimmungen
OK   Sichern mit Antworten gelingt
OK   danach Pause, weil A fehlt, die Antworten warten
OK   Entscheidung: ohne Klick weiter, Tafel weg
OK   beide Antworten kommen an, die Szene geht weiter — {"beat":10,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-18543a4m625p0k","p-6z470c2u4t4p3x"],"who":["p-18543a4m625p0k","p-6z470c2u4t4p3x"]}
OK   die Spieluhr stand die ganze Szene über
OK   die Zustimmung von B ist unterwegs
OK   „Überspringen“ kommt trotz offener Meldung an, die Szene endet — null
OK   direkt nach der Szene: Pause
OK   direkt nach der Szene: ohne Klick weiter, Tafel weg
OK   die Spieluhr läuft wieder, auf beiden Geräten — [{"zustand":"playing","laeuft":true,"uhr":12,"szene":null},{"zustand":"playing","laeuft":true,"uhr":12,"szene":null}]
OK   gemeinsam sichern gelingt
OK   Wünsche von B gelten wieder
OK   gleicher Fingerabdruck
     --- ausfall
OK   4 s Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 2 ms
OK   4 s Ausfall: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":3,"hash":"26c857336b93d71a856924ebc84f9b6cf99396094ed3581499d0f5f824f65aab"}
OK   4 s Ausfall: keine Tafel, die Partie lief durch
OK   Ausfall: Beide lesen nach gut sieben Sekunden, was los ist — [7028,6997]
OK   Ausfall: „Neu verbinden“ ist gleich da — [["Neu verbinden","Zum Startmenü"],["Neu verbinden","Zum Startmenü"]]
OK   Ausfall: beide Uhren stehen
OK   Ausfall: Wer zurückkommt, liest wieder von der Leitung — Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun. Neu verbinden Zum Startmenü
OK   Ausfall beim Bauen: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 934 ms
OK   Ausfall beim Bauen: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":140,"hash":"afb14f8d3289242fb6f11bcf0772ec9dd4ac7e9089194d2aadc5a212e332b96a"}
OK   Ausfall beim Bauen: Kein Wunsch ging verloren — [{"asked":126,"sure":126,"no":[],"busy":false},{"asked":10,"sure":10,"no":[],"busy":false}]
OK   abgemeldet, dann Ausfall: Beide Gründe gelten, der Text bleibt bei der Mitspielerin — [["partner","quiet"],["quiet","self"]]
OK   B kommt während des Ausfalls zurück und liest von der Leitung — Kurze Pause Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun. Neu verbinden Zum Startmenü
OK   abgemeldet, dann Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 1191 ms
OK   abgemeldet, dann Ausfall: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":141,"hash":"742c4de27dc4b37abfa6cb185b5f8330e3b11ecd295bc338e3125ccf89aa9835"}
OK   A geht während des Ausfalls: B erfährt es, sobald die Leitung wieder da ist — Kurze Pause Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   Leitung zuerst, dann A zurück: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 2 ms
OK   Leitung zuerst, dann A zurück: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":143,"hash":"ee2418804f635b366160ec3a4f1172be4383b4e79607840dcd48a4cdeda95ca3"}
OK   Sichern mit 4 s Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 143 ms
OK   Sichern mit 4 s Ausfall: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":143,"hash":"ee2418804f635b366160ec3a4f1172be4383b4e79607840dcd48a4cdeda95ca3"}
OK   Sichern mit 4 s Ausfall: Es gelingt
OK   Sichern im Ausfall: Der Grund wird gemerkt, der Zustand bleibt saving
OK   Sichern im Ausfall: Es scheitert nach der Frist, danach steht die Welt — {"ok":false,"state":"paused","hold":["quiet"]}
OK   Sichern im Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 986 ms
OK   Sichern im Ausfall: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":143,"hash":"ee2418804f635b366160ec3a4f1172be4383b4e79607840dcd48a4cdeda95ca3"}
OK   Bitte um Sichern im Ausfall: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 1910 ms
OK   Bitte um Sichern im Ausfall: gleicher Fingerabdruck — {"worldId":"w-6v2y1s051a6j23","rev":144,"hash":"fc3808fc7c6eb38e473b99614510e6e3eac9fff7c1aacb57abcb58e80d43a1b8"}
OK   Bitte um Sichern im Ausfall: Sie kommt danach an, beide sichern
OK   offenes Spielmenü beim Ausfall: Es geht zu, nur die Tafel steht da
OK   „Neu verbinden“ führt beide sofort in die Lobby
OK   mit neuen Codes geht es weiter
     --- ausfallszene
OK   Szene: Beide lesen von der Leitung
OK   Szene: Das Bild steht auf beiden Geräten — [[2,6.96640000000003,[]],[2,6.999700000000035,[]]]
OK   Szene: Leitung wieder da, beide laufen ohne Klick und ohne neue Codes weiter — 919 ms
OK   Szene: gleicher Fingerabdruck — {"worldId":"w-6g704y1u6w0p2l","rev":8,"hash":"1010f8253c9450d63d27cba2c43bf9e93fd680637a8845cf586b1bdb2574f7e9"}
OK   Szene: Die Zustimmung aus dem Ausfall kommt an
OK   Szene: Mit A geht es weiter
OK   Szene: Sie lässt sich danach überspringen
Konsole: nichts Unerwartetes
== 162 bestanden, 0 fehlgeschlagen
```
