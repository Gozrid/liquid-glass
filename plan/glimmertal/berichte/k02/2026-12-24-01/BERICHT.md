# K02 · Sichern, Pause, Abschied, Start (2026-12-24-01)

Geprüft: Arbeitskopie k02 über http://127.0.0.1:8102. Aufruf und Teile stehen im Kopf von `tests/browser/k02.mjs`. Verdeckte Seiten sind nachgebildet, der echte Tabwechsel gehört in die Geräteprobe 0T.

```text
     --- sichern
OK   20 Sicherungen, B baut alle 60 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":60,"sure":60,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-696a416g0j2003","rev":82,"hash":"c6bd4abd82f42b8e3fdaad78f3c918b8bfac9584c37906d334bf4751c93a1af6"}
OK   20 Sicherungen, B baut alle 0 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"B","asked":194,"sure":194,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-696a416g0j2003","rev":296,"hash":"1b2ffb8c51ae682da8e314bd47b4b19b32a229f16f61b4a7124acbda5c4450a0"}
OK   20 Sicherungen, A und B baut alle 40 ms: alle gelingen — []
OK   jeder Wunsch wird beantwortet und angenommen — [{"tag":"A","asked":89,"sure":89,"no":[],"busy":false},{"tag":"B","asked":101,"sure":101,"no":[],"busy":false}]
OK   danach gleiche Fingerabdrücke — {"worldId":"w-696a416g0j2003","rev":506,"hash":"991618d767903eafacf7ec50e35574ab9cae6a91ffb4104a62a1e87db0253874"}
OK   beide Speicher stehen auf derselben Revision — [506,506]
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
OK   A verdeckt: B liest es binnen einer Sekunde — 1 ms · Kurze Pause Deine Mitspielerin ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
OK   B: Titel und Knöpfe — ["Neu verbinden","Zum Startmenü"]
OK   beide Uhren stehen — [[32,32],[32,32]]
OK   kein Bauwunsch wird angenommen — {"rev":4,"sent":false,"pending":false}
OK   nach mehr als sieben Sekunden besteht die Verbindung noch
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   B verdeckt: A liest es binnen einer Sekunde — 11 ms · Kurze Pause Bo ist gerade nicht am Spiel. Es geht von selbst weiter. Neu verbinden Zum Startmenü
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
OK   das Sichern gelingt trotzdem
OK   danach steht die Welt für beide
OK   A zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
OK   B verdeckt beim Sichern: Der Zustand bleibt saving
OK   das Sichern gelingt trotzdem
OK   danach steht die Welt für beide
OK   B zurück: beide laufen ohne Klick weiter, ohne Tafel
OK   gleicher Fingerabdruck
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
OK   A geht ins Startmenü: B liest es binnen zwei Sekunden — 343 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B geht ins Startmenü: A liest es binnen zwei Sekunden — 347 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A schließt das Fenster: B liest es binnen zwei Sekunden — 266 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Erneut beitreten"]
OK   B schließt das Fenster: A liest es binnen zwei Sekunden — 269 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Neue Einladung
OK   „Zum Startmenü“ ist hervorgehoben, daneben der Weg zurück — ["Zum Startmenü*","Neue Einladung"]
OK   A lädt neu: B liest es binnen zwei Sekunden — 66 ms samt Bedienung · Deine Mitspielerin hat das Spiel verlassen Euer Stand ist auf diesem Gerät gesichert. Ihr könnt jederzeit weiterspielen. Zum Startmenü Erneut beitreten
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
OK   Abbrechen mitten im Wiederverbinden verliert keinen Stand — {"before":{"worldId":"w-3h150e5q4i2w0a","rev":15,"hash":"c3608183a910fe94e378bf24f6f143ed512cb5543bd9ea4e2d0256119e3bd327"},"kept":{"worldId":"w-3h150e5q4i2w0a","rev":16,"hash":"9f3539974c64864b5f1b0cdf23c607b52ac637de0d8348875ecbf79a03e28e34"}}
     --- szene
OK   Abschnitt ohne Text: A verdeckt, B liest es
OK   Abschnitt ohne Text: das Bild der Szene steht — [{"t":0.033299999999999275,"beat":0,"tick":36992},{"t":0.033299999999999275,"beat":0,"tick":36992}]
OK   Abschnitt ohne Text: ohne Klick weiter, Tafel weg
OK   B hat zugestimmt: A verdeckt, B liest es
OK   B hat zugestimmt: das Bild der Szene steht — [{"t":0.5832000000000006,"beat":2,"tick":36992},{"t":0.5832000000000006,"beat":2,"tick":36992}]
OK   B hat zugestimmt: ohne Klick weiter, Tafel weg
OK   die Zustimmung von B gilt noch — {"beat":2,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":["p-6s4w716d1t581v"],"open":true,"run":1,"skip":[],"there":["p-0z5s1252111v5e","p-6s4w716d1t581v"],"who":["p-0z5s1252111v5e","p-6s4w716d1t581v"]}
OK   mit A geht es weiter
OK   beim Sichern gedrückt: Der Datensatz bleibt, wie er ist — {"beat":4,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-0z5s1252111v5e","p-6s4w716d1t581v"],"who":["p-0z5s1252111v5e","p-6s4w716d1t581v"]}
OK   Sichern mitten in der Szene gelingt
OK   danach zählen beide Zustimmungen
OK   Sichern mit Antworten gelingt
OK   danach Pause, weil A fehlt, die Antworten warten
OK   Entscheidung: ohne Klick weiter, Tafel weg
OK   beide Antworten kommen an, die Szene geht weiter — {"beat":10,"dark":[],"far":false,"id":"probe.alles","moved":false,"next":[],"open":true,"run":1,"skip":[],"there":["p-0z5s1252111v5e","p-6s4w716d1t581v"],"who":["p-0z5s1252111v5e","p-6s4w716d1t581v"]}
OK   die Spieluhr stand die ganze Szene über
OK   die Zustimmung von B ist unterwegs
OK   „Überspringen“ kommt trotz offener Meldung an, die Szene endet — null
OK   direkt nach der Szene: Pause
OK   direkt nach der Szene: ohne Klick weiter, Tafel weg
OK   die Spieluhr läuft wieder, auf beiden Geräten
OK   gemeinsam sichern gelingt
OK   Wünsche von B gelten wieder
OK   gleicher Fingerabdruck
Konsole: nichts Unerwartetes
== 117 bestanden, 0 fehlgeschlagen
```
