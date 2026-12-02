# Planprüfung vom 02.12.2026

Geprüft wurden der [Spielplan](../../glimmertal.md), die [Modulverträge](../technik.md) und die [Arbeitspakete](../arbeitspakete.md). Bei der Systemsicherung diente der [vorhandene Export und Import in fableOS](../../../assets/js/os/apps/settings.js) als Gegenprobe.

| Befund | Entscheidung und Abnahme |
| --- | --- |
| Der erste Abend mit einer eigenen Aufgabe für jede Spielerin lag hinter einem vollen Hofjahr und zwölf Dorfbewohnern. | 1K folgt direkt auf das Fundament. Fadenlicht halten, Saatgut holen und zusammen pflanzen machen den Weg von der Erkundung zurück zum Hof spielbar. Die Beobachtungen beider Spielerinnen fließen in Phase 2 ein. |
| Zwei Profile auf einem Rechner lassen Einladung über das Internet, Messenger-Wechsel und Tabletbedienung offen. | 0T nutzt schon den kleinen Hof aus 0E. Am ersten freigegebenen Gerätetermin werden beide Gastgeberrollen an zwei Internetanschlüssen geprüft. Die Vollabnahme in Phase 7 braucht einen eigenen Durchlauf auf den Zielgeräten. |
| Die fableOS-Sicherung exportiert Dateibaum und `fableos.*` aus dem lokalen Schlüsselspeicher. Glimmertal plant eine zusätzliche IndexedDB. | 1B ergänzt die Systemsicherung um alle Welten, Entwürfe und die Figurenzuordnung des Profils. Prüffälle sind Wiederherstellung im frischen Profil, Gastgeberwechsel, älteres Format und beschädigter Abschnitt. |
| Freies Bauen kann einen Story-Stein einschließen oder einen Weg ins nächste Gebiet öffnen. | 4I prüft das gemeinsame Herbeirufen des Startsteins und eine selbst gebaute Brücke. Kapitelbedingungen, Zustimmungen und einmalige Belohnung gelten auf beiden Wegen. |
| Prüfdaten und Ergebnisse sollten bisher ausschließlich in einem ignorierten lokalen Ordner liegen. | Ab 0A gehören Tests, Werkzeugversionen, Musterstände, Berichte, Messwerte und Sichtbelege in den versionierten Vorhabensordner. Die [Ablageregel](../../README.md) gilt für jedes Vorhaben. |

**Stand der Ausführung.** Diese Änderung betrifft die Planung. Der erste Implementierungsauftrag ist 0A. Hofprobe, Systemwiederherstellung, Kapiteltests und Geräteversuche sind offen. Die jeweiligen Laufberichte werden beim tatsächlichen Versuch ergänzt.

**Nachprüfung im Repository.** Dieser Aufruf prüft vom Projektstamm aus die Dateiverweise der bearbeiteten Dokumente.

```sh
python3 - <<'PY'
import re
from pathlib import Path

files = [Path(p) for p in ("AGENTS.md", "plan/README.md", "plan/glimmertal.md")]
files.extend(Path("plan/glimmertal").glob("*.md"))
files.append(Path("plan/glimmertal/berichte/2026-12-02-planpruefung.md"))
links = 0
for document in files:
    for target in re.findall(r"\[[^\]\n]+\]\(([^)\s]+)\)", document.read_text()):
        if "://" in target or target.startswith("#"):
            continue
        assert (document.parent / target.split("#")[0]).is_file(), (document, target)
        links += 1
print(f"{len(files)} Dokumente, {links} vorhandene Dateiverweise")
PY
```

Ergebnis am 02.12.2026: 6 Dokumente und 33 vorhandene Dateiverweise. `git diff --check` war ohne Befund. Mit `git check-ignore -v -n` wurden Beispielpfade für Testskript, Musterstand, Bericht und lokales Browserprofil geprüft. Git kann Skript, Musterstand und Bericht aufnehmen. Die Regel in `plan/.gitignore` greift für das lokale Browserprofil.
