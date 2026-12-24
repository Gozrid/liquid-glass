@AGENTS.md

## Glimmertal: Geschichte wird in Cutscenes erzählt

Gilt für jede Änderung an der Geschichte: neuer oder geänderter Kapitelschritt, Wächter, Gabe, Gebiet, Fest, Nebengeschichte.

- **Jeder Wendepunkt der Geschichte bekommt eine Cutscene** im vorhandenen System, als Datendatei unter `assets/js/os/store/apps/glimmer/content/scenes/`. Wendepunkte sind: Ankunft, Begegnung, Öffnung eines Wegs, Entscheidung, Versöhnung, Gabe, Abschluss. Aufträge, Hinweise und Alltagsgespräche bleiben im Tagebuch und im Dorffenster.
- **Ändert sich die Geschichte, ändern sich ihre Szenen in derselben Lieferung mit.** Betroffene Szenen findest du mit `grep -rn "<kapitel>\|<schritt>\|<anker>" assets/js/os/store/apps/glimmer/content/scenes/`. Was bei welcher Änderung zu tun ist, steht im Stil-Dokument unter „Wenn sich die Geschichte ändert“.
- **Szenen zeigen nur.** Blöcke, Inventar und Kapitelstand ändern allein die Kapitelregeln, und zwar vor der Szene. Eine Szene muss sich überspringen lassen, ohne dass im Spiel etwas fehlt.
- **Die `id` einer ausgelieferten Szene bleibt für immer.** Sie steht in Spielständen.

Vor der ersten Zeile lesen:

1. [Szenen-Stil](plan/glimmertal/szenen-stil.md): Bildsprache, Aufbau, Tempo, Klang und der Tonfall jeder Person. Verbindlich, damit neue Szenen zu den bestehenden passen.
2. [Eine Szene schreiben](plan/glimmertal/szene-schreiben.md): Vorlage, Anmelden, Rezepte, Werkstatt, Prüfbefehle.
3. Nur bei Bedarf: alle Felder im [Vertrag, Abschnitt 17](plan/glimmertal/technik.md), alle bisherigen Szenen im [Cutscene-Plan](plan/glimmertal/cutscenes.md).

Fertig ist eine Szene, wenn `pruefen.mjs` und das Szenentor `szene.mjs` grün sind, du die Bilderbögen in allen vier Formaten selbst angesehen hast und sie im Cutscene-Plan abgehakt ist. Neue Szenen bekommen dort die nächste freie Nummer.
