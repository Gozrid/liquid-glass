# Mauszeiger beim Testen · 03.12.2026

Der Nutzer arbeitet während der Glimmertal-Tests am selben Rechner. Der [Hauptplan](../../glimmertal.md) hält deshalb für alle Pakete fest, dass der Systemmauszeiger frei bleibt.

Am Stand `72e05a7` startet die [Testhilfe](../tests/lib.mjs) Chromium bei ungesetztem `HEADED` ohne sichtbares Fenster. Die [Oberflächenprüfung](../tests/browser/3ui.mjs) bewegt den virtuellen Zeiger der Testseite. Die automatisierten Mausprüfungen können damit weiterlaufen. Eine manuelle Prüfung mit dem Systemmauszeiger braucht einen eigenen Termin.
