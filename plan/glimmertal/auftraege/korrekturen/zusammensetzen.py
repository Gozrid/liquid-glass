#!/usr/bin/env python3
"""Prüft die Lösungsteile gegen das Befundregister und zählt den Stand von korrekturen.md.
  python3 plan/glimmertal/auftraege/korrekturen/zusammensetzen.py teile   prüft .lokal/korrekturen/*.md
  python3 plan/glimmertal/auftraege/korrekturen/zusammensetzen.py         prüft plan/glimmertal/korrekturen.md"""
import collections, pathlib, re, sys
G = pathlib.Path(__file__).resolve().parents[2]
ID = r'(?:NETZ|SPEI|HOF|GESCH|WELT|BILD|BED|GES|SP1|SP2|SPASS)-\d+'
register = (G / 'berichte/review/2026-12-22/BERICHT.md').read_text().partition('<!-- register -->')[2]
known = dict(re.findall(rf'^\| \[({ID})\]\(([^)]+)\)', register, flags=re.M))
parts = sorted((G / '.lokal/korrekturen').glob('*.md')) if sys.argv[1:] == ['teile'] else [G / 'korrekturen.md']
uses, items, bad = collections.defaultdict(list), [], 0
for f in parts:
    text = f.read_text()
    blocks = re.split(r'^(?=- \[[ x]\] (?:<a id="\w+"></a>)?\*\*[A-Z]\d+ )', text, flags=re.M)[1:]
    for b in blocks:
        key = re.match(r'- \[[ x]\] (?:<a id="\w+"></a>)?\*\*([A-Z]\d+) ', b)[1]
        items.append(key)
        fixes = re.search(r'\*\*Behebt:\*\*(.*)', b)
        for i in set(re.findall(ID, fixes[1] if fixes else '')): uses[i].append(key)
        for field in ('Behebt', 'Lösung', 'Dateien', 'Fertig, wenn', 'Umfang'):
            if f'**{field}:**' not in b: bad += 1; print(f'{f.name} {key}: Feld {field} fehlt')
    print(f'{f.name}: {len(blocks)} Einträge, {text.count("**Entscheidung:**")} mit Entscheidung')
for k, n in collections.Counter(items).items():
    if n > 1: bad += 1; print('Kennung doppelt:', k)
for i in known:
    if i not in uses: bad += 1; print('ohne Lösung:', i)
for i, k in uses.items():
    if i not in known: bad += 1; print('unbekannter Befund:', i, k)
    if len(k) > 1: bad += 1; print('mehrfach:', i, ', '.join(k))
done = sum(len(re.findall(r'^- \[x\] (?:<a id="\w+"></a>)?\*\*[A-Z]\d+ ', f.read_text(), flags=re.M)) for f in parts)
print(f'{done} von {len(items)} Einträgen erledigt · {sum(i in uses for i in known)} von {len(known)} Befunden gelöst · {bad} Mängel')
sys.exit(bool(bad))
