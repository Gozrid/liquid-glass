# K02 · Sichern, Pause, Abschied, Start (2026-12-25-02)

Geprüft: Arbeitskopie k02 über http://127.0.0.1:8102. Aufruf und Teile stehen im Kopf von `tests/browser/k02.mjs`. Verdeckte Seiten sind nachgebildet, der echte Tabwechsel gehört in die Geräteprobe 0T.

```text
     --- sichern
OK   20 Sicherungen, B baut alle 60 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":53,"sure":53,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-146e2h40620h1z","rev":74,"hash":"8036ae621c60aa879bd6d0e7eda6fa7896a08d1b7f534db29844c05bd81eae27"}
OK   20 Sicherungen, B baut alle 0 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":252,"sure":252,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-146e2h40620h1z","rev":346,"hash":"db63bf1425a45d794b96de99f8d5837e188e74686e8c5c5eb3a08d13769edd74"}
OK   20 Sicherungen, A und B baut alle 40 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"A","asked":80,"sure":80,"no":[],"busy":false},{"tag":"B","asked":98,"sure":98,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-146e2h40620h1z","rev":544,"hash":"b90989804ef690ca422d9bb50775793a15a73660afd1ce5c1b718d957ef5bbe7"}
OK   beide Speicher stehen auf derselben Revision — [544,544]
     --- gestalten
OK   die andere sichert über ihr Spielmenü
OK   der Figuren-Editor bleibt offen, die Frisur bleibt gewählt — bob · bob
OK   Sichern läuft
OK   „Speichern“ während des Sicherns wartet — {"state":"saving","rev":3,"hair":"kurz"}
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
OK   B verdeckt: A liest es binnen einer Sekunde — 11 ms · Kurze Pause Bo ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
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
OK   A geht ins Startmenü: B liest es binnen zwei Sekunden — 346 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B geht ins Startmenü: A liest es binnen zwei Sekunden — 342 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt das Fenster: B liest es binnen zwei Sekunden — 260 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B schließt das Fenster: A liest es binnen zwei Sekunden — 268 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A lädt neu: B liest es binnen zwei Sekunden — 62 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B lädt neu: A liest es binnen zwei Sekunden — 63 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt den Tab: B liest es binnen zwei Sekunden — Deine Mitspielerin hat das Spiel verlassen Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   ohne gelungenes Sichern entfällt der Satz — Deine Mitspielerin hat das Spiel verlassen Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   Seite von B stürzt ab: A hält an
OK   und liest von einer Störung, nicht von einem Abschied — Die Welt hält an Von deiner Mitspielerin kam einige Sekunden lang nichts mehr an. Vielleicht ist ihr Gerät eingeschlafen oder das Netz weg. Erstelle eine neue Einladung, um weiterzuspielen. Neue Einladung Zum Startmenü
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
OK   Abbrechen mitten im Wiederverbinden verliert keinen Stand — {"before":{"worldId":"w-002y0004030w3d","rev":16,"hash":"2e353ff4e356f8a0d4ff1d283fd7ba984d37f6539b0a32c7cd36913421ef1cc1"},"kept":{"worldId":"w-002y0004030w3d","rev":17,"hash":"1c1c13b2236adfce4d36493c3aee2feb0cf937433e7d236ce39c5418e8644415"}}
     --- szene
OK   Abschnitt ohne Text: A verdeckt, B liest es
OK   Abschnitt ohne Text: das Bild der Szene steht — [{"t":0.01669999999999891,"beat":0,"tick":36991},{"t":0.01669999999999891,"beat":0,"tick":36991}]
OK   Abschnitt ohne Text: ohne Klick weiter, Tafel weg
OK   B hat zugestimmt: A verdeckt, B liest es
OK   B hat zugestimmt: das Bild der Szene steht — [{"t":0.5832999999999992,"beat":2,"tick":36991},{"t":0.5832999999999992,"beat":2,"tick":36991}]
OK   B hat zugestimmt: ohne Klick weiter, Tafel weg
OK   die Zustimmung von B gilt noch — {"beat":2,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":["p-734j1r32171w2d"],"open":true,"run":1,"skip":[],"there":["p-574w34652d1r4j","p-734j1r32171w2d"],"who":["p-574w34652d1r4j","p-734j1r32171w2d"]}
OK   mit A geht es weiter
OK   beim Sichern gedrückt: Der Datensatz bleibt, wie er ist — {"beat":4,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-574w34652d1r4j","p-734j1r32171w2d"],"who":["p-574w34652d1r4j","p-734j1r32171w2d"]}
OK   Sichern mitten in der Szene gelingt
OK   danach zählen beide Zustimmungen
OK   Sichern mit Antworten gelingt
OK   danach Pause, weil A fehlt, die Antworten warten
OK   Entscheidung: ohne Klick weiter, Tafel weg
OK   beide Antworten kommen an, die Szene geht weiter — {"beat":10,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-574w34652d1r4j","p-734j1r32171w2d"],"who":["p-574w34652d1r4j","p-734j1r32171w2d"]}
OK   die Spieluhr stand die ganze Szene über
OK   die Zustimmung von B ist unterwegs
OK   „Überspringen“ kommt trotz offener Meldung an, die Szene endet — null
OK   direkt nach der Szene: Pause
OK   direkt nach der Szene: ohne Klick weiter, Tafel weg
OK   die Spieluhr läuft wieder, auf beiden Geräten — [{"zustand":"playing","laeuft":true,"uhr":12,"szene":null},{"zustand":"playing","laeuft":true,"uhr":12,"szene":null}]
OK   gemeinsam sichern gelingt
OK   Wünsche von B gelten wieder
OK   gleicher Fingerabdruck
Konsole: nichts Unerwartetes
== 125 bestanden, 0 fehlgeschlagen
```
