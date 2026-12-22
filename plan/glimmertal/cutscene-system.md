# Konzept: Cutscene-System für Glimmertal

Stand: 22.12.2026 · Vorschlag, noch nicht entschieden und nicht gebaut · Szenenauswahl: [Mögliche Cutscenes](cutscenes.md) · Stimmen: [Hörprobe](hoerprobe-stimmen/LIESMICH.md)

## Ziel

Eine neue Cutscene ist eine Datei mit Daten. Wer eine schreibt, beschreibt Kamera, Figuren, Text und Klang und fasst dafür weder Kamera noch Netz oder Spielschleife an.

## Vier Grundregeln

1. **Szenen sind Daten.** Eine Datei je Szene unter `content/scenes/`, geprüft wie Kapitel (`validateChapter` in `sim/story.js`).
2. **Das Bild hängt nur von der Zeit ab.** `sceneAt(szene, t)` liefert Kamera, Figuren, Text und Blende für jeden Zeitpunkt. Dadurch kann man vor- und zurückspulen und Szenen ohne Browser prüfen.
3. **Szenen zeigen nur.** Sie verändern weder Blöcke noch Inventar oder Kapitelstand. Das machen weiterhin die Kapitelregeln. Eine abgebrochene Szene kann keinen Spielstand beschädigen. Einzige Ausnahme ist der entschiedene Teleport, er läuft über das vorhandene Ergebnisfeld `move`.
4. **Orte sind relativ.** Kamera und Figuren beziehen sich auf Anker („Haustür am Hof“) oder auf andere Figuren, nie auf feste Weltkoordinaten. Versetzt der Baumeister ein Haus samt Anker, zieht die Szene mit.

## So sähe eine Szene aus

Entwurf des Formats, die Namen können sich beim Bauen noch ändern:

```js
export default {
  id: 'prolog.empfang', name: 'Heddas Empfang', place: 'weidenhang',
  cast: { hedda: { at: 'path.start' }, ich: { at: 'spawn.1' }, du: { at: 'spawn.2' } },
  sky: { hour: 17.5 }, music: 'hof',
  beats: [
    { camera: { shot: 'fahrt', from: ['door', [6, 5, 8]], to: ['door', [3, 2, 5]], look: 'hedda', time: 4 },
      move: { hedda: 'door' } },
    { say: 'hedda', text: 'Ihr lebt! Das war vielleicht ein Aufschlag.', camera: { shot: 'nah', on: 'hedda' }, gesture: { hedda: 'wave' } },
    { say: 'hedda', text: 'Der alte Hof steht leer. Wollt ihr ihn haben?', camera: { shot: 'schulter', from: 'ich', on: 'hedda' } },
    { camera: { shot: 'umkreisen', around: ['ich', 'du'], angle: 120, time: 5 }, gesture: { ich: 'hug', du: 'hug' }, sound: 'story.step' },
  ],
};
```

Ein Abschnitt (`beat`) endet, wenn alles darin fertig ist. Bei Text geht es weiter, sobald beide getippt haben.

## Bausteine

| Bereich | Möglichkeiten | Grundlage im Spiel |
|---|---|---|
| Kamera | fest, Fahrt, folgen, umkreisen, nah, über die Schulter, alle im Bild, Zoom, Wackeln, harter Schnitt oder weicher Übergang | Der Renderer nimmt jede Kamera aus Auge, Blickrichtung und Bildwinkel. Neu: `stage.js` akzeptiert sie direkt. |
| Freie Sicht | Verdeckt ein Block die Figur, rückt die Kamera heran oder wechselt die Seite. | `raycast`, wie bei der Schulterkamera |
| Figuren | auftreten, gehen, sich zuwenden, Gesten, Gegenstand halten | `actors.js`, neun Gesten. Für Bewohner sind Gesten schon möglich, werden aber noch nicht genutzt. |
| Sprache | Gebrabbel mit eigener Stimme, Text läuft mit | `stimme.js` aus der Hörprobe |
| Klang und Musik | vorhandene Klänge zum Zeitpunkt oder am Ort, eigenes Musikstück | `sounds.js`, `music.js` |
| Bühne | HUD aus, Balken oben und unten, Auf- und Abblende, Ortsname, Tageszeit, Wetter | Himmel und Wetter sind schon Eingaben von `stage.draw` |
| Effekte | Glimmerfaden, Funken, Leuchtpunkte, Wächter | Faden, Marken und `guardianProps` |

Noch nicht vorhanden und nur für einzelne Szenen nötig: fliegender Ballon, Kopfnicken und weitere Körperhaltungen.

## Aufbau im Code

| Datei | Aufgabe |
|---|---|
| `scene/format.js` | Szene prüfen, verständliche Fehlermeldungen |
| `scene/timeline.js` | `sceneAt(szene, t)`, rein |
| `scene/shots.js` | Kameraeinstellungen und freie Sicht, rein |
| `scene/player.js` | spielt ab: Bild, Stimme, Klang, Musik, Weiter und Überspringen |
| `sim/scenes.js` | Regeln für Start, Bereit, Überspringen und Gesehen |
| `audio/voice.js`, `content/voices.js` | Stimmen aus der Hörprobe, Werte aller zwölf Bewohner |
| `ui/scene.js` | Balken, Textfeld, Anzeige „wartet auf die andere“ |
| `content/scenes/*.js` | die Szenen selbst |

## Zu zweit

- Start, Weiter und Überspringen laufen als bestätigte Aktionen über die Gastgeberin, wie die Zustimmung im Kapitel. Die laufende Szene und ihr Abschnitt stehen als Datensatz im Spielstand. Nach einem Verbindungsabbruch setzt sie am Anfang dieses Abschnitts wieder ein.
- Innerhalb eines Abschnitts spielt jedes Gerät selbst. Kleine Zeitunterschiede fallen nicht auf, am nächsten Abschnitt treffen sich beide wieder.
- Die Spieluhr steht während der Szene. Es gibt keine Angriffe und keine verlorene Tageszeit.
- Wer weit weg ist, wird zu Beginn hinter einer Schwarzblende an den Ort versetzt. Die Szene beginnt, wenn beide Geräte die Umgebung geladen haben.
- Überspringen geht nur mit Zustimmung beider. Das Tagebuch spielt gesehene Szenen erneut ab, nur auf dem eigenen Gerät.
- Die neuen Nachrichten und Datensätze brauchen eine neue Protokollfassung. Beide Geräte müssen dann dieselbe Version haben, das prüft das Spiel bereits.

## Szenenwerkstatt

Eine Ansicht zum Erstellen, zunächst als lokale Entwicklungsseite:

- Szene wählen, abspielen, pausieren, auf der Zeitleiste spulen, ab einem Abschnitt starten.
- Frei durch die Welt fliegen und mit **„Kamera hier übernehmen“** die Stelle als fertige Zeile relativ zum nächsten Anker kopieren.
- Anker und Laufwege einblenden, Fehler der Szene anzeigen, Bildausschnitt für Tablet und Handy prüfen.

Der freie Flug kommt aus dem Baumeister. Geschrieben wird die Szene weiter als Datei.

## Reihenfolge

1. **Kern und Stimmen:** Format, Zeitleiste, Kamera, Abspieler, Stimmen für alle zwölf Bewohner, auch im Dorf-Dialog. Dazu eine kurze Probeszene.
2. **Erste echte Szene zu zweit:** Heddas Empfang mit Start, Weiter, Überspringen, Teleport, Verbindungsabbruch und Wiedersehen im Tagebuch.
3. **Szenenwerkstatt**, sobald das Format sich an einer echten Szene bewährt hat.
4. **Weitere Szenen** nach der Liste: Glimmstein, Vorlage für die Gaben, Wächter, zuletzt Ballonfahrt und Finale.

## Offen

- Klangart der Stimmen: Vorschlag „Fließend“ mit `klatt-syn`. Das wäre die erste fremde Bibliothek im Spiel.
- Freigabe für Stufe 1.
