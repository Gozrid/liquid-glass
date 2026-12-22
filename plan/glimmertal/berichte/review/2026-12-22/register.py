#!/usr/bin/env python3
"""Baut das Befundregister in BERICHT.md aus den Bereichsberichten neu auf und prüft alle Verweise.
Aufruf: python3 plan/glimmertal/berichte/review/2026-12-22/register.py"""
import pathlib, re, sys, urllib.parse
D = pathlib.Path(__file__).resolve().parent
AREAS = ['netz', 'speicher', 'hof', 'geschichte', 'welt', 'bild-ton', 'bedienung', 'gesamt', 'spiel-1', 'spiel-2', 'spass']
RANK = ['kritisch', 'hoch', 'mittel', 'niedrig']
HEAD = re.compile(r'^#{2,4} ((?:NETZ|SPEI|HOF|GESCH|WELT|BILD|BED|GES|SP1|SP2|SPASS)-\d+)[ ·:–-]*(.+)$')
slug = lambda s: re.sub(r'[^\w\- ]', '', s.strip().lower()).replace(' ', '-')
found = {}
for area in AREAS:
    f = D / area / 'BERICHT.md'
    if not f.exists(): continue
    lines = f.read_text().splitlines()
    section = ''
    for i, line in enumerate(lines):
        if line.startswith('## '): section = line.lower()
        m = HEAD.match(line)
        if not m: continue
        near = ' '.join(lines[i + 1:i + 5]).lower()
        hits = [(near.find(r), r) for r in RANK if r in near]
        found[m[1]] = dict(area=area, title=m[2].strip(), sev=min(hits)[1] if hits else next((r for r in RANK if r in section), '?'),
                           url=f'{area}/BERICHT.md#{slug(line.lstrip("# "))}')
doc = D / 'BERICHT.md'
text = doc.read_text()
def put(name, body):
    global text
    text = re.sub(rf'(<!-- {name} -->\n).*?(<!-- /{name} -->)', lambda m: m[1] + body + '\n' + m[2], text, flags=re.S)
rows = ['| Bereich | kritisch | hoch | mittel | niedrig | Bericht |', '| --- | --- | --- | --- | --- | --- |']
total = [0] * 4
for area in AREAS:
    n = [sum(1 for b in found.values() if b['area'] == area and b['sev'] == r) for r in RANK]
    total = [a + b for a, b in zip(total, n)]
    ready = (D / area / 'BERICHT.md').exists()
    rows.append(f'| {area} | ' + ' | '.join(map(str, n) if ready else ['–'] * 4) + f' | {f"[{area}]({area}/BERICHT.md)" if ready else "läuft noch"} |')
rows.append('| **Summe, mit Doppelten** | ' + ' | '.join(f'**{n}**' for n in total) + ' | |')
put('zahlen', '\n'.join(rows))
out = []
for r in RANK + ['?']:
    part = [(k, b) for k, b in found.items() if b['sev'] == r]
    if not part: continue
    out += [f'### {r} ({len(part)})', '', '| Befund | Aussage |', '| --- | --- |']
    out += [f'| [{k}]({b["url"]}) | {b["title"].replace("|", "/")} |' for k, b in part] + ['']
put('register', '\n'.join(out).rstrip())
# Kennungen im handgeschriebenen Teil verlinken, die noch keinen Verweis tragen
front, sep, rest = text.partition('<!-- register -->')
front = re.sub(r'(?<![\[\w/#-])((?:NETZ|SPEI|HOF|GESCH|WELT|BILD|BED|GES|SP1|SP2|SPASS)-\d+)(?![\w\]])',
               lambda m: f'[{m[1]}]({found[m[1]]["url"]})' if m[1] in found else m[1], front)
text = front + sep + rest
doc.write_text(text)
bad = 0; n = 0
for f in sorted(D.rglob('*.md')):
    for u in re.findall(r'\]\(([^)\s]+)\)', re.sub(r'```.*?```', '', f.read_text(), flags=re.S)):
        if re.match(r'[a-z]+:', u): continue
        n += 1
        path, _, anchor = u.partition('#')
        goal = (f.parent / urllib.parse.unquote(path)) if path else f
        ok = goal.exists()
        if ok and anchor and goal.suffix == '.md':
            ok = urllib.parse.unquote(anchor) in {slug(l.lstrip('# ')) for l in goal.read_text().splitlines() if l.startswith('#')}
        if not ok: bad += 1; print('kaputt:', f.relative_to(D), '->', u)
themed = set(re.findall(r'\[((?:[A-Z]+\d?)-\d+)\]', front))
print('ohne Thema:', ', '.join(k for k, b in found.items() if k not in themed and b['sev'] in ('kritisch', 'hoch', '?')) or 'kein schwerer Befund')
print(len(found), 'Befunde ·', n, 'Verweise ·', bad, 'kaputt')
sys.exit(bool(bad))
