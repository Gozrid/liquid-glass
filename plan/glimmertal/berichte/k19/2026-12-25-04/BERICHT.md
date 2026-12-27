# k19 · Handy quer, Abspann, Hilfe im Baumeister, Kleinigkeiten

Lauf 2026-12-25-04 · ~/Projekte/Privat/Fable5_2Test/plan/glimmertal/.lokal/worktrees/k19 · http://127.0.0.1:8119 · 159.0.8154.6 · Teile: alle

```text
OK   B15 · 844 × 390 mit Touch: Tafel steht ganz im Bild — {"text":"Halte das Handy bitte hochkant. Quer ist zu wenig Platz für die Tasten.","passt":true,"flaeche":[832,220],"fokus":true}
OK   B15 · 667 × 375 mit Touch: Tafel steht ganz im Bild — {"text":"Halte das Handy bitte hochkant. Quer ist zu wenig Platz für die Tasten.","passt":true,"flaeche":[655,213],"fokus":true}
OK   B15 · 390 × 844 mit Touch: keine Tafel — null
OK   B15 · 1024 × 768 mit Touch: keine Tafel — null
OK   B15 · 1024 × 768: auch im kleinsten Fenster keine Tafel — [640,398]
OK   B15 · 1180 × 820 mit Touch: keine Tafel — null
OK   B15 · 844 × 390 mit Maus: keine Tafel — null
OK   B15 · 1280 × 800 mit Maus: keine Tafel — null
OK   B15 · 1280 × 800: auch im kleinsten Fenster keine Tafel — [640,398]
OK   B15 · Startmenü: Beim Drehen steht die Tafel, zurückgedreht sind Name, Markierung und Fokus wie zuvor — [{"text":"Unser halber Na","von":3,"bis":7,"fokus":true,"offen":true},{"text":"Unser halber Na","von":3,"bis":7,"fokus":true,"offen":true}]
OK   B15 · Unter der Tafel ist nichts bedienbar, Tab bleibt auf ihr
OK   B15 · „Trotzdem weiter“ gilt auch nach dem nächsten Drehen, nach dem Neuöffnen steht die Tafel wieder — [true,true]
OK   B15 · Lobby: Tafel quer, hochkant wieder weg
OK   B23 · Kleine Touch-Flächen: Schrift 11 Pixel, mindestens 60 breit, jeder Name passt hinein — [{"name":"Kamera","schrift":"11px","text":42,"breit":62,"h":66,"links":12},{"name":"Annehmen","schrift":"11px","text":59.1,"breit":62,"h":66,"links":3.5},{"name":"Vorschlag","schrift":"11px","text":55.2,"breit":62,"h":66,"links":5.4},{"name":"Benutzen","schrift":"11px","text":52.1,"breit":62,"h":66,"links":6.9},{"name":"Faden","schrift":"11px","text":33.5,"breit":62,"h":66,"links":16.3},{"name":"Inventar","schrift":"11px","text":45.6,"breit":62,"h":66,"links":10.2},{"name":"Geste","schrift":"11px","text":32.3,"breit":62,"h":66,"links":16.8}]
OK   B15 · Partie: Mitten im Lauf gekippt bleibt die Figur stehen, zurückgedreht steht sie noch dort — {"from":{"pos":[-0.5,20,-2.5],"yaw":0},"walked":{"pos":[-0.5,20,-4.5040524849823385],"yaw":0},"still":{"pos":[-0.5,20,-4.7],"yaw":0},"later":{"pos":[-0.5,20,-4.7],"yaw":0},"back":{"pos":[-0.5,20,-4.7],"yaw":0}}
OK   B15 · Partie: Die Welt läuft auf beiden Geräten weiter — [[true,true],[117,117],[129,129]]
OK   B15 · Partie: danach läuft sie wieder
OK   B15 · Partie: Ein offenes Inventar ist nach dem Drehen noch offen
OK   B23 · Ziffern der Schnellleiste: 11 Pixel — ["11px","11px","11px","11px","11px","11px","11px","11px","11px"]
OK   B23 · Tasten in der Partie, Thema dark: Kontrast mindestens 4,5 — [{"text":"J","kontrast":11.02}]
OK   B23 · Tasten in der Partie, Thema light: Kontrast mindestens 4,5 — [{"text":"J","kontrast":11.02}]
OK   B15 · Tafel und „Das Bild ist weg“ zugleich: Darunter bleibt alles gesperrt, am Ende ist alles wieder bedienbar — ["10110","11110","01101","10110","00000"]
OK   B23 · Handy quer: Kleine Flächen zeigen nur das Zeichen, der Name steht im aria-label — [{"name":"Kamera wechseln","text":0,"zeichen":26,"breit":54},{"name":"Annehmen","text":0,"zeichen":26,"breit":54},{"name":"Vorschlag","text":0,"zeichen":26,"breit":54},{"name":"Benutzen","text":0,"zeichen":26,"breit":54},{"name":"Faden","text":0,"zeichen":26,"breit":54},{"name":"Inventar","text":0,"zeichen":26,"breit":54},{"name":"Geste","text":0,"zeichen":26,"breit":54}]
OK   B21 · Ohne Eingabe blättert der Abspann nach 7 Sekunden — 0 → 1
OK   B21 · „Zurück“ gedrückt: Nach 15 Sekunden steht dieselbe Seite — 0
OK   B21 · „Weiter“: danach blättert er nicht mehr von selbst — 1
OK   B21 · Pfeil: danach blättert er nicht mehr von selbst — 1
OK   B21 · Mit reduzierter Bewegung steht schon die erste Seite — 0
OK   B22 · iPad quer: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":"Export"}
OK   B22 · iPad quer: „?“ öffnet die Hilfe mit dem passenden Text — {"first":false,"shown":{"text":"Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.","innen":true,"unterLeiste":true,"schrift":"14px"},"flag":"true"}
OK   B22 · iPad quer: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B22 · iPad quer klein: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":"Export"}
OK   B22 · iPad quer klein: „?“ öffnet die Hilfe mit dem passenden Text — {"first":false,"shown":{"text":"Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.","innen":true,"unterLeiste":true,"schrift":"14px"},"flag":"true"}
OK   B22 · iPad quer klein: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B22 · iPad hochkant: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":""}
OK   B22 · iPad hochkant: „?“ öffnet die Hilfe mit dem passenden Text — {"first":false,"shown":{"text":"Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.","innen":true,"unterLeiste":true,"schrift":"14px"},"flag":"true"}
OK   B22 · iPad hochkant: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B22 · iPad mini hochkant: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":""}
OK   B22 · iPad mini hochkant: „?“ öffnet die Hilfe mit dem passenden Text — {"first":false,"shown":{"text":"Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.","innen":true,"unterLeiste":true,"schrift":"14px"},"flag":"true"}
OK   B22 · iPad mini hochkant: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B22 · Computer: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":"Export"}
OK   B22 · Computer: „?“ öffnet die Hilfe mit dem passenden Text, dort steht sie von Anfang an — {"first":true,"shown":{"text":"Klick links abbauen, rechts setzen · WASD bewegen · Leertaste/Umschalt hoch/runter · B Bauen/Rundgang · 1–9 Block · N Blockseite · F Auswahl: Q/E Ecken, H bis oben, I J K L U O schieben, Eingabe versetzen · Esc Zeiger frei","innen":true,"unterLeiste":true,"schrift":"11.5px"},"flag":"true"}
OK   B22 · Computer: Die Hilfe verdeckt keinen Platz der Schnellleiste
OK   B22 · Computer: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B23 · Tasten in der Hilfe des Baumeisters, Thema dark: Kontrast mindestens 4,5 — [11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02]
OK   B23 · Tasten in der Hilfe des Baumeisters, Thema light: Kontrast mindestens 4,5 — [11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02,11.02]
OK   B22 · Computer schmal: „Testwelt“ und „Zurück“ sind lesbar — {"test":"Testwelt","back":"Zurück","export":""}
OK   B22 · Computer schmal: „?“ öffnet die Hilfe mit dem passenden Text — {"first":false,"shown":{"text":"Klick links abbauen, rechts setzen · WASD bewegen · Leertaste/Umschalt hoch/runter · B Bauen/Rundgang · 1–9 Block · N Blockseite · F Auswahl: Q/E Ecken, H bis oben, I J K L U O schieben, Eingabe versetzen · Esc Zeiger frei","innen":true,"unterLeiste":true,"schrift":"14px"},"flag":"true"}
OK   B22 · Computer schmal: Die Hilfe verdeckt keinen Platz der Schnellleiste
OK   B22 · Computer schmal: Meldung und Auswahlleiste liegen neben der Hilfe — {"meldung":true,"deckt":[false,false]}
OK   B22 · Handy hochkant: „?“ öffnet und schließt die Hilfe, sie liegt ganz im Bild — {"text":"Links ziehen: bewegen. Rechts ziehen: umsehen. Abbauen und Setzen liegen rechts, Hoch und Runter daneben. Den Block wählst du unten in der Leiste. Auswahl: „Auswahl“ antippen, dann zwei Ecken setzen.","innen":true,"unterLeiste":false,"schrift":"14px"}
OK   B22 · Startmenü bei 390 Pixeln: Hinweis am Baumeister, der Knopf bleibt drückbar — {"text":"Braucht ein Tablet oder einen Computer.","an":true}
OK   B22 · Startmenü bei 820 Pixeln: kein Hinweis — {"text":"","an":true}
OK   B22 · Startmenü bei 1280 Pixeln: kein Hinweis — {"text":"","an":true}
OK   B23 · Abbruch auf einer Fläche: Sie ist nicht mehr gedrückt, löst nichts aus, der Daumen läuft weiter — {"down":true,"danach":false,"acts":[],"move":{"right":0,"forward":1,"jump":false}}
OK   B23 · Abbruch des Blickfingers: Er dreht nicht mehr, Laufen und Springen bleiben — {"move":{"right":0,"forward":1,"jump":true},"blick":0}
OK   B23 · Abbruch auf „Springen“ und zuletzt des Daumens: jeweils nur das endet — [{"right":0,"forward":1,"jump":false},{"right":0,"forward":0,"jump":false}]
OK   B23 · W losgelassen, während Cmd gedrückt ist: Mit dem Loslassen von Cmd steht die Figur, eine gehaltene Taste läuft weiter — {"geht":1,"mitCmd":1,"danach":0,"wiederholung":1}
Konsole: nichts Unerwartetes
== 58 bestanden, 0 fehlgeschlagen
```

## Cmd-Taste am Mac

macOS 27.3, WebKit, `tests/k19-cmd.swift` mit Tastenereignissen durch `NSApplication.sendEvent` (nicht die echte Tastatur):

```text
keydown KeyW
  forward 1
keydown MetaLeft mit Cmd
W losgelassen: forward 1
keyup MetaLeft
  forward 0
Cmd losgelassen: forward 0
keydown KeyW
  forward 1
keyup KeyW
  forward 0
```

Die Vermutung stimmt: Das Loslassen von W kommt nicht an, solange Cmd gedrückt ist. Mit dem Loslassen von Cmd steht die Figur jetzt. Offen ist die Probe mit echter Tastatur in Safari und Chrome, dafür reicht die Seite `tests/browser/pages/k19-cmd.html`.
