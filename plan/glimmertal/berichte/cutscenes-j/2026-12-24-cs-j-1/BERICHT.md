# Cutscenes, Stufe J · Gesamtabnahme

Lauf `2026-12-24-cs-j-1`, Zweig `glimmer/cutscenes` ab `19dafa03`, Fassung 1.1 mit Protokoll 10. Zwei Store-Profile auf einem Rechner, Chromium stumm und ohne Fenster. **Lokal geprüft. Auf echten Geräten hat noch niemand die Szenen gesehen oder gehört.**

Alle 49 Szenen (S01 bis S41, die Gabe und die Ankunft je fünfmal) spielen in einer durchgehenden Welt an ihrer Stelle, einmal mit Kampf und einmal friedlich. Alte Welten holen nichts nach, und jede Szene lässt sich im Tagebuch noch einmal ansehen.

## Übersicht

Ein Bild je Szene in der Reihenfolge der Geschichte, aufgenommen in der echten Partie:

- [Prolog und Altwald](uebersicht-1-prolog-altwald.jpg)
- [Spiegelsee, Kammgebirge und Dämmermoor](uebersicht-2-see-kamm-moor.jpg)
- [Finale und Feste](uebersicht-3-finale-feste.jpg)
- [Nebengeschichten](uebersicht-4-nebengeschichten.jpg)
- [Alle Texte in Reihenfolge](texte.txt), mit den Beispielnamen Ada und Bo

## Prüfungen

| Prüfung | Ergebnis |
| --- | --- |
| Reine Prüfungen | 833 von 833. Bei hoher Fremdlast des Rechners fallen gelegentlich zwei Zeitgrenzen (siehe „Offen“) |
| [Ganze Abnahme `cs-abnahme`](../../cs-abnahme/2026-12-24-cs-j-ganz/protokoll.txt) am Endstand | 699 von 699 in 79 Minuten: Durchlauf mit Kampf, Durchlauf friedlich mit Wiedersehen aller 49 Szenen, zwei alte Welten. Keine Szene übersprungen, Reihenfolge stimmt. |
| [Szenentor, alle 49 Szenen](szenentor.txt) | 847 von 847, vier Bildformate |
| [Szenentor, sieben Kampf-Fassungen](szenentor-kampf.txt) | 126 von 126 |
| Prüfreihe `--phase 8`, [Teil 1](../../8i/2026-12-24-cs-j-1/messwerte.json), [Teil 2](../../8i/2026-12-24-cs-j-2/messwerte.json) | alle 66 Tore grün, zwei davon erst nach einer Korrektur am Tor (siehe unten) |
| [Wiederholung nach der letzten Änderung an der Gehhilfe](../../8i/2026-12-24-cs-j-3/messwerte.json) | 27 von 28 Toren grün, darunter alle mit Szenen. `2i-hof` fiel an einem Punkt von 187, danach [dreimal grün](2i-hof-wiederholt.txt) (siehe unten) |
| [Store-Update von 1.0](../../3i-update/2026-12-24-cs-j-von-1.0/protokoll.txt) und [von 1.0.1](../../3i-update/2026-12-24-cs-j-von-1.0.1/protokoll.txt), danach Start ohne Netz | je 26 von 26 |
| Store-Katalog | `parts` nennt alle 153 ausgelieferten Dateien, Fassung 1.1 |

Bilder: Jede Szene am Computer, auf dem Tablet und auf dem Handy hoch und quer angesehen, aus der Werkstatt und aus der echten Partie. Die sieben Szenen mit eigener Kampf-Fassung zusätzlich am Computer.

### Ganzer Durchlauf

- **Gastgeberwechsel:** je zwei, nach dem Altwald und nach dem Dämmermoor.
- **Unterbrechungen mit Kampf:** B lädt mitten in S14 neu, die Gastgeberin schließt die App nach dem ersten Schlag im Kammgebirge.
- **Unterbrechungen friedlich:** B schließt die App zwischen den Zustimmungen zur Altwald-Gabe, die Gastgeberin lädt mitten in S19 neu.
- **Nebengeschichten:** Bei allen zwölf Bewohnern führt das letzte Gespräch im Dorffenster direkt in die Szene.
- **Alte Welten:** Eine Welt aus 1.0 nach dem Abspann bekommt S30 und S27, eine Welt aus 0.8 mitten in der Geschichte bekommt die Ankunft am Spiegelsee und S12. Vergangene Szenen stehen nur im Tagebuch.

**Wo abgekürzt wurde.** Die Auslöser der Szenen blieben echt. Zwischen den Kapiteln stellte die Prüfung die Uhr auf den Morgen, auf die Tage 8 und 9 und auf die vier Festtage. Stoff, Bringware und Freundschaft für die Nebengeschichten kamen vor dem Finale in die Welt. Den Blick richtet eine Prüfhilfe aus, und die Umarmung wird ohne Gestenrad angefragt.

## Gefundene und behobene Fehler im Spiel

| Fehler | Commit |
| --- | --- |
| Handy quer: Text und Antworten verdeckten Gesichter. Sie stehen jetzt neben dem Bild, die Kamera rückt das Motiv in den freien Teil. | `c03e75d6` |
| Augen auf dunkler Haut waren kaum zu sehen, ein Titel lag quer zu tief, zwei Sätze (S20, S38) waren unklar. | `2cbf5592` |
| Der Abspann öffnete sich unter der noch laufenden Szene S25. | `c3c51aec` |
| Wer springend in einem Gebiet ankam, beendete die Ankunft mit der Leertaste sofort für beide. | `3a8da583` |
| Der zweite Schlag auf einen Wächter meldete „schau morgen wieder“. Jetzt steht da, wer an der Reihe ist oder dass beide näher heran müssen. | `7c8029d3` |
| Nach der Ankunft auf den Himmelsinseln blitzte kurz das Tal auf. | `d3cea273` |
| Kam der Morgen während eines Wiedersehens, lag die Morgenkarte unsichtbar über der Szene, schluckte die erste Taste und war danach weg. Sie kommt jetzt nach der Szene. | `f7a4fa15` |

Zu jeder Korrektur gehört eine Prüfung in `cs-abnahme`, `cs-finale`, `szene` oder den reinen Prüfungen.

**In der Prüfreihe gefallen, Ursache jeweils im Tor:** `2i-wasser` blieb vor einer Stufe stehen, weil die geänderte Gehhilfe dicht vor dem Ziel nicht mehr sprang. Die erste Korrektur sprang dann in eine laufende Ankunft hinein und beendete sie, das fiel in `cs-abnahme` auf. Danach flog im Moor ein Nebelfalter zwischen eine Figur und die Wächterin, das Tor wehrt Schatten jetzt ab. Der Lauf auf dem Endstand ist grün.

**Einmal gefallen, Ursache nicht bewiesen:** `2i-hof` meldete in einem von fünf Läufen „eine Möhre wieder hineinlegen“. Am nächsten Morgen waren alle vier Möhren verkauft, das Spiel hat also richtig gebucht. Vermutlich fiel eine Änderung der Spieluhr in das kurze Messfenster der Prüfung.

Der Spielcode ist seit `f7a4fa15` unverändert.

**Tore:** `4i`, `5i` und `7q` suchen ihren Weg neu, wenn eine Szene die Figur umstellt (`84f71009`). Das neue Tor [`cs-abnahme`](../../../tests/browser/cs-abnahme.mjs) spielt beide Durchläufe und die alten Welten (`ae89708a`).

## Entscheidungen

- **S12, Abschnitt 3** zeigt die Glocke unter Wasser. Die Kamera ist dort mit Absicht im See, das Bild ist gut lesbar.
- **S35** zeigt einen Drachen, weil Pim im Spiel einen Drachen baut.
- **Der Brunnen**, den Lottes Gespräch und das Blütenfest nennen, bleibt offen. Er steht als G15 im [Korrekturplan](../../../korrekturen.md).

## Offen und ungeprüft

- Ansehen und Anhören auf den beiden echten Geräten, dazu die Hör- und Sichtprobe aus A9. Alle Läufe waren stumm.
- Safari, Firefox und echtes Netz.
- `5i` unter künstlicher Volllast (zehn Endlosschleifen auf 14 Kernen): zwei von drei Läufen grün. Einmal lief eine Figur ins Torfbecken, aus dem kein Weg herausführt. Das Becken ohne Ausstieg ist W1 im Korrekturplan und unverändert.
- Zwei reine Prüfungen haben feste Zeitgrenzen: 30 ms je Blockänderung in `1w` und 57 s für das Hofjahr in `2i-jahr`. In elf Läufen direkt vor der Übergabe rissen sie viermal, während andere Programme den Rechner auslasteten (Lastwerte zwischen 28 und 50, das Hofjahr brauchte 29 bis 57 s). Einer dieser vier Läufe wurde nicht namentlich festgehalten. Der Szenencode berührt beide Stellen nicht, die Grenzen sind unverändert.
