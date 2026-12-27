# K17 · Weiche Bewegung, Kamera, Gefallene (2026-12-27-11)

Geprüft: ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/k20 über http://127.0.0.1:8120. Aufruf und Teile stehen im Kopf von `tests/browser/k17.mjs`. Laufzeit und Verlust sind in der Seite nachgebildet, zwei echte Anschlüsse gehören in die Geräteprobe 0T.

```text
     --- bildrate
OK   0,3 s je Bild: fünf Schritte je Bild, die Figur geht — {"step":300,"n":10,"ticks":50,"weg":10.75}
OK   0,9 s je Bild: ebenso — {"step":900,"n":5,"ticks":25,"weg":5.37}
OK   5 s Pause: nichts wird nachgeholt — {"step":5000,"n":3,"ticks":0,"weg":0}
OK   60 Bilder je Sekunde: wie bisher 20 Schritte — {"step":16,"n":60,"ticks":19,"weg":4.08}
OK   gleicher Fingerabdruck
     --- verzug
OK   Gast: Losgehen nach höchstens 60 ms (Median aus 15) — {"gastgeberin":{"los":25,"losMax":49,"nach":0,"nachMax":0,"rest":0,"restMax":0},"gast":{"los":28,"losMax":50,"nach":28,"nachMax":50,"rest":0,"restMax":0},"gastMit100msLaufzeit":{"los":34,"losMax":50,"nach":25,"nachMax":1426,"rest":0,"restMax":0.189,"jeLage":[0,0,0,0,0.054]}}
OK   Gast: Nach dem Loslassen endet nur der angefangene Schritt, danach steht sie — Median 28 ms (Ziel unter 30), {"los":28,"losMax":50,"nach":28,"nachMax":50,"rest":0,"restMax":0}
OK   mit 80 bis 120 ms Umlaufzeit geht sie genauso schnell los — {"los":34,"losMax":50,"nach":25,"nachMax":1426,"rest":0,"restMax":0.189,"jeLage":[0,0,0,0,0.054]}
OK   und gleitet nach dem Anhalten im Median höchstens 0,1 Blöcke nach — {"los":34,"losMax":50,"nach":25,"nachMax":1426,"rest":0,"restMax":0.189,"jeLage":[0,0,0,0,0.054]}
     --- leitung
OK   0 bis 0 ms je Richtung, 0 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"0+0 ms","verlust":0,"bilder":552,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":9.18930896081068e-7,"mine":[11.76,20,-3.99],"theirs":[11.76,20,-3.99]}
OK   gleicher Fingerabdruck
OK   30 bis 50 ms je Richtung, 1 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"30+20 ms","verlust":0.01,"bilder":552,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":0.000021503272341392084,"mine":[9.03,20,-4.49],"theirs":[9.03,20,-4.48]}
OK   gleicher Fingerabdruck
OK   70 bis 110 ms je Richtung, 3 % Verlust: Gehen und Springen ohne sichtbaren Sprung — {"laufzeit":"70+40 ms","verlust":0.03,"bilder":552,"spruenge":[],"neustarts":0,"abweichung":0}
OK   nach dem Anhalten dieselbe Stelle auf beiden Geräten — {"ab":0.00023698429979197524,"mine":[6.14,20,-4.12],"theirs":[6.14,20,-4.12]}
OK   gleicher Fingerabdruck
OK   gemeinsam sichern im Lauf 1: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":177,"jumps":[]},"g":{"ab":0.00013068234148110107,"mine":[6.14,20,1.04],"theirs":[6.14,20,1.04]}}
OK   gemeinsam sichern im Lauf 2: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":176,"jumps":[]},"g":{"ab":0.0002381259615518161,"mine":[6.14,20,-4.12],"theirs":[6.14,20,-4.12]}}
OK   gemeinsam sichern im Lauf 3: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":174,"jumps":[]},"g":{"ab":0.0007516818233336275,"mine":[6.14,20,0.83],"theirs":[6.14,20,0.83]}}
OK   gemeinsam sichern im Lauf 4: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":178,"jumps":[]},"g":{"ab":0.0004937854675839404,"mine":[6.14,20,-4.33],"theirs":[6.14,20,-4.33]}}
OK   gemeinsam sichern im Lauf 5: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":175,"jumps":[]},"g":{"ab":0.0014428874657917978,"mine":[6.14,20,0.61],"theirs":[6.14,20,0.61]}}
OK   gemeinsam sichern im Lauf 6: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":177,"jumps":[]},"g":{"ab":0.001494479796942727,"mine":[6.14,20,-4.76],"theirs":[6.14,20,-4.76]}}
OK   gemeinsam sichern im Lauf 7: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":175,"jumps":[]},"g":{"ab":0.0007068633282880654,"mine":[6.14,20,0.4],"theirs":[6.14,20,0.4]}}
OK   gemeinsam sichern im Lauf 8: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":175,"jumps":[]},"g":{"ab":0.0003497993760497309,"mine":[6.14,20,-4.76],"theirs":[6.14,20,-4.76]}}
OK   gemeinsam sichern im Lauf 9: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":174,"jumps":[]},"g":{"ab":0.00042614908243088223,"mine":[6.14,20,0.18],"theirs":[6.14,20,0.18]}}
OK   gemeinsam sichern im Lauf 10: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":174,"jumps":[]},"g":{"ab":0.000883151268896043,"mine":[6.14,20,-4.98],"theirs":[6.14,20,-4.98]}}
OK   gemeinsam sichern im Lauf 11: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":176,"jumps":[]},"g":{"ab":0.00043353766139130057,"mine":[6.14,20,-0.03],"theirs":[6.14,20,-0.03]}}
OK   gemeinsam sichern im Lauf 12: gelingt, ohne Sprung, danach dieselbe Stelle — {"saved":true,"w":{"frames":174,"jumps":[]},"g":{"ab":0.00020474292075522982,"mine":[6.14,20,-5.19],"theirs":[6.14,20,-5.19]}}
OK   Pause: B hält an
OK   in der Pause rechnet nichts voraus, die Figur steht — {"p0":{"pos":[6.138462312469082,20,-5.7],"f":{"running":false,"off":0.00003019057212227949,"snaps":0,"waiting":4}},"p1":[6.138462312469082,20,-5.7]}
OK   danach spielen beide weiter
OK   und B rechnet wieder voraus
OK   nach der Pause dieselbe Stelle, gleicher Fingerabdruck — {"ab":0.0020811018171689177,"mine":[6.14,20,-2.48],"theirs":[6.14,20,-2.48]}
     --- treppe
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0.001345136765984023,"mine":[21.5,20,39.37],"theirs":[21.5,20,39.36]}
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[21.5,13,49.7],"theirs":[21.5,13,49.7]}
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0.0002538271984562357,"mine":[21.5,20,39.37],"theirs":[21.5,20,39.36]}
OK   Treppe: dieselbe Stelle auf beiden Geräten — {"ab":0,"mine":[21.5,13,49.7],"theirs":[21.5,13,49.7]}
OK   Treppe: oben und unten gewesen, kein sichtbarer Sprung — {"hoehen":[20,13,20,13],"spruenge":[]}
     --- bett
OK   im Bett rechnet nichts voraus — {"f":{"running":false,"off":0,"snaps":0,"waiting":1},"last":{"actionId":1,"accepted":true,"reason":null,"rev":6}}
OK   Aufstehen: Das Vorausrechnen beginnt wieder
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[-2.5,20,-6.3],"theirs":[-2.5,20,-6.3]}
     --- szene
OK   beide sehen die Szene
OK   in der Szene rechnet nichts voraus, die eigene Figur bleibt stehen — [{"f":{"running":false,"off":0.09797120000000015,"snaps":0,"waiting":15},"pos":[-34.5,20,2.0050000000000003],"cam":{"mode":"shoulder","auto":false}},{"f":{"running":false,"off":0.09797120000000015,"snaps":0,"waiting":39},"pos":[-34.5,20,2.0050000000000003],"cam":{"mode":"shoulder","auto":false}}]
OK   die Ansicht schaltet in der Szene nicht um — [{"mode":"shoulder","auto":false},{"mode":"shoulder","auto":false}]
OK   die Szene endet
OK   danach rechnet B wieder voraus
OK   danach dieselbe Stelle, gleicher Fingerabdruck — {"ab":0,"mine":[-34.5,20,0.3],"theirs":[-34.5,20,0.3]}
     --- bewohner
OK   A: gehende Bewohner stehen in fast jedem Bild an einer neuen Stelle — {"frames":241,"moved":240,"same":0,"ticks":81} · 100 %, mit ganzen Schritten höchstens 33.6 %
OK   B: gehende Bewohner stehen in fast jedem Bild an einer neuen Stelle — {"frames":241,"moved":240,"same":0,"ticks":80} · 100 %, mit ganzen Schritten höchstens 33.2 %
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
== 67 bestanden, 0 fehlgeschlagen
```
