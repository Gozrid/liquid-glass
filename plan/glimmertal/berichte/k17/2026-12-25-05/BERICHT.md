# K17 · Weiche Bewegung, Kamera, Gefallene (2026-12-25-05)

Geprüft: ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/k17 über http://127.0.0.1:8117. Aufruf und Teile stehen im Kopf von `tests/browser/k17.mjs`. Laufzeit und Verlust sind in der Seite nachgebildet, zwei echte Anschlüsse gehören in die Geräteprobe 0T.

```text
     --- bildrate
OK   0,3 s je Bild: fünf Schritte je Bild, die Figur geht — {"step":300,"n":10,"ticks":50,"weg":10.75}
OK   0,9 s je Bild: ebenso — {"step":900,"n":5,"ticks":25,"weg":5.37}
OK   5 s Pause: nichts wird nachgeholt — {"step":5000,"n":3,"ticks":0,"weg":0}
OK   60 Bilder je Sekunde: wie bisher 20 Schritte — {"step":16,"n":60,"ticks":19,"weg":4.08}
OK   gleicher Fingerabdruck
     --- verzug
OK   Gast: Losgehen nach höchstens 60 ms (Median aus 15) — {"gastgeberin":{"los":30,"losMax":49,"nach":0,"nachMax":0,"rest":0,"restMax":0},"gast":{"los":35,"losMax":49,"nach":21,"nachMax":47,"rest":0,"restMax":0},"gastMit100msLaufzeit":{"los":21,"losMax":50,"nach":1214,"nachMax":1420,"rest":0.041,"restMax":0.214}}
OK   Gast: Nach dem Loslassen endet nur der angefangene Schritt, danach steht sie — Median 21 ms (Ziel unter 30), {"los":35,"losMax":49,"nach":21,"nachMax":47,"rest":0,"restMax":0}
OK   mit 80 bis 120 ms Umlaufzeit geht sie genauso schnell los — {"los":21,"losMax":50,"nach":1214,"nachMax":1420,"rest":0.041,"restMax":0.214}
OK   und gleitet nach dem Anhalten im Median höchstens 0,1 Blöcke nach — {"los":21,"losMax":50,"nach":1214,"nachMax":1420,"rest":0.041,"restMax":0.214}
     --- leitung
OK   0 bis 0 ms je Richtung, 0 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"0+0 ms","verlust":0,"bilder":556,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[11.61,20,-4.48],"theirs":[11.61,20,-4.48]}
OK   gleicher Fingerabdruck
OK   30 bis 50 ms je Richtung, 1 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"30+20 ms","verlust":0.01,"bilder":554,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":0.0002741236768469719,"mine":[8.88,20,-4.7],"theirs":[8.87,20,-4.7]}
OK   gleicher Fingerabdruck
OK   70 bis 110 ms je Richtung, 3 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"70+40 ms","verlust":0.03,"bilder":554,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":0.0002581031368640796,"mine":[6.14,20,-4.7],"theirs":[6.14,20,-4.7]}
OK   gleicher Fingerabdruck
OK   gemeinsam sichern im Lauf 1: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":180,"jumps":[]},"g":{"ab":0.000843346568883641,"mine":[6.14,20,0.25],"theirs":[6.14,20,0.24]}}
OK   gemeinsam sichern im Lauf 2: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":180,"jumps":[]},"g":{"ab":0.0013023543932249027,"mine":[6.14,20,-4.91],"theirs":[6.14,20,-4.91]}}
OK   gemeinsam sichern im Lauf 3: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":181,"jumps":[]},"g":{"ab":0.001203693040552123,"mine":[6.14,20,0.46],"theirs":[6.14,20,0.46]}}
OK   gemeinsam sichern im Lauf 4: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":181,"jumps":[]},"g":{"ab":0.0009347263397980754,"mine":[6.14,20,-4.7],"theirs":[6.14,20,-4.7]}}
OK   gemeinsam sichern im Lauf 5: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":181,"jumps":[]},"g":{"ab":0.0007323562952867846,"mine":[6.14,20,0.46],"theirs":[6.14,20,0.46]}}
OK   Pause: B hält an
OK   in der Pause rechnet nichts voraus, die Figur steht — {"p0":{"pos":[6.138462312469082,20,0.02336434685690143],"f":{"running":false,"off":0.00009402040371427403,"snaps":2,"waiting":7}},"p1":[6.138462312469082,20,0.029999999999998417]}
OK   danach spielen beide weiter
OK   und B rechnet wieder voraus
OK   nach der Pause dieselbe Stelle, gleicher Fingerabdruck — {"ab":0.001095583699715963,"mine":[6.14,20,2.83],"theirs":[6.14,20,2.82]}
     --- treppe
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[21.5,20,39.36],"theirs":[21.5,20,39.36]}
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[21.5,13,49.7],"theirs":[21.5,13,49.7]}
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[21.5,20,39.36],"theirs":[21.5,20,39.36]}
OK   Treppe: oben und unten gewesen, kein sichtbarer Sprung — {"hoehen":[20,13,20],"spruenge":[]}
     --- bett
OK   im Bett rechnet nichts voraus — {"f":{"running":false,"off":0,"snaps":0,"waiting":2},"last":{"actionId":1,"accepted":true,"reason":null,"rev":6}}
OK   Aufstehen: Das Vorausrechnen beginnt wieder
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[-2.5,20,-6.3],"theirs":[-2.5,20,-6.3]}
     --- szene
OK   beide sehen die Szene
OK   in der Szene rechnet nichts voraus, die eigene Figur bleibt stehen — [{"f":{"running":false,"off":0.05201279999999997,"snaps":0,"waiting":14},"pos":[-34.5,20,2.0050000000000003],"cam":{"mode":"shoulder","auto":false}},{"f":{"running":false,"off":0.05201279999999997,"snaps":0,"waiting":38},"pos":[-34.5,20,2.0050000000000003],"cam":{"mode":"shoulder","auto":false}}]
OK   die Ansicht schaltet in der Szene nicht um — [{"mode":"shoulder","auto":false},{"mode":"shoulder","auto":false}]
OK   die Szene endet
OK   danach rechnet B wieder voraus
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[-34.5,20,0.3],"theirs":[-34.5,20,0.3]}
     --- bewohner
OK   A: gehende Bewohner stehen in fast jedem Bild an einer neuen Stelle — {"frames":240,"moved":239,"same":0,"ticks":80} · 100 %, mit ganzen Schritten höchstens 33.3 %
OK   B: gehende Bewohner stehen in fast jedem Bild an einer neuen Stelle — {"frames":241,"moved":240,"same":0,"ticks":81} · 100 %, mit ganzen Schritten höchstens 33.6 %
     --- kamera
OK   Treppe der Tiefmine: B steht im Weg der Kamera und ist ausgeblendet — {"drawn":false,"eye":[20.95,18.36717015048801,42.294040391903145],"other":[21.5,18,42.5],"cam":{"mode":"shoulder","auto":false}}
OK   B geht weg: Sie erscheint genau einmal, ohne Flackern — [false,true]
OK   in der Hütte schaltet das Bild einmal in die Ich-Sicht — ["shoulder","first"]
OK   draußen einmal zurück — ["shoulder","first","shoulder"]
     --- gefallen
OK   faden: B liegt im Bild von A, über ihr ein Leuchtpunkt — {"drawn":true,"beacons":[[12.5,21.3,-2.5]],"fallen":{"pos":[12.5,20,-2.5],"tick":36960},"other":[12.5,20,-2.5]}
OK   B rechnet im Liegen nicht voraus
OK   und kommt nicht vom Fleck
OK   nach dem Faden steht sie am selben Ort, ohne Leuchtpunkt — {"after":{"drawn":true,"beacons":[],"fallen":null,"other":[12.5,20,-2.5]},"home":0}
OK   B rechnet wieder voraus
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[12.5,20,-0.35],"theirs":[12.5,20,-0.35]}
OK   zuhause: B liegt im Bild von A, über ihr ein Leuchtpunkt — {"drawn":true,"beacons":[[12.5,21.3,-2.5]],"fallen":{"pos":[12.5,20,-2.5],"tick":36960},"other":[12.5,20,-2.5]}
OK   B rechnet im Liegen nicht voraus
OK   und kommt nicht vom Fleck
OK   nach der Frist wacht sie zu Hause auf — {"after":{"drawn":true,"beacons":[],"fallen":null,"other":[-0.5,20,-2.5]},"home":13}
OK   B rechnet wieder voraus
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[-0.5,20,-0.35],"theirs":[-0.5,20,-0.35]}
Konsole: nichts Unerwartetes
== 59 bestanden, 0 fehlgeschlagen
```
