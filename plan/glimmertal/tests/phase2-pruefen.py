"""Lokale Prüfreihe für Hof, Dorf und Altwald, Aufruf und Umgebung siehe README.md."""
import argparse
from contextlib import nullcontext
import datetime
import fcntl
import json
import os
from pathlib import Path
import platform
import subprocess
import time

tests = Path(__file__).resolve().parent
root = tests.parents[2]
gates = [
    'unit', '0e', '1i-abnahme', '1k', '0a', '0b-r', '0b-u', '0c-b', '0c-p',
    '0d-n', '0e-ablage', '0e-offline', '1b', '1i-start', '1i-licht', '1i-sicherung',
    '1k-r', '1k-u', '1n', '1n-idb', '1p', '1r', '1u', '2b', '2r', '2t', '2u',
    '2u-symbole', '2i-wasser', '2i-hof',
]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--phase', choices=['2', '3', '4', '5', '6', '7', '8'], default='2', help='Phase und Zielordner der Nachweise')
parser.add_argument('lauf', help='Neue Laufkennung unter berichte/<Phase>i/')
parser.add_argument('pruefungen', nargs='*', help='Standard: alle Prüftore')
args = parser.parse_args()
if args.phase in {'3', '4', '5', '6', '7', '8'}:
    gates.extend(['3i-dorf', '3i-fest', '3m', '3u', '3ui'])
if args.phase in {'4', '5', '6', '7', '8'}:
    gates.extend(['4g', '4u', '4p', '4i'])
if args.phase in {'5', '6', '7', '8'}:
    gates.extend(['5see', '5berg', '5moor', '5f-schatten', '5i'])
if args.phase in {'6', '7', '8'}:
    gates.extend(['6fin', '6d', '6u', '6p', '6i'])
if args.phase in {'7', '8'}:
    gates.extend(['7t', '7w', '7k', '7f', '7n', '7b', '7m', '7a', '7u-editor', '7q'])
if args.phase == '8':
    gates.extend(['cs-system', 'cs-werkstatt', 'cs-prolog', 'cs-spiegelsee', 'cs-finale', 'cs-abnahme', 'szene'])  # Cutscenes; szene spielt die Probeszenen
    gates.extend(['k02'])  # Korrekturen: Sichern, Pause, Abschied, Start
    gates.extend(['vollbild', 'echt-maus', 'echt-touch', 'echt-router', 'echt-kampf', 'echt-dorf', 'echt-raetsel'])  # Echte Bedienung (README.md), der Router etwa sechs Minuten. echt-stoff nur von Hand
selected = args.pruefungen or gates
if args.lauf in {'.', '..'} or Path(args.lauf).name != args.lauf or any(g not in gates for g in selected):
    parser.error('Ungültige Laufkennung oder unbekannte Prüfung')
report = tests.parent / 'berichte' / (args.phase + 'i') / args.lauf
report.mkdir(parents=True, exist_ok=False)
env = dict(os.environ, GLIMMER_ROOT=str(root))
results = {
    'start': datetime.datetime.now().astimezone().isoformat(),
    'system': platform.platform(), 'node': subprocess.check_output(['node', '-v'], text=True).strip(),
    'commit': subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=root, text=True).strip(),
    'url': env.get('GLIMMER_URL', 'http://127.0.0.1:8000'), 'pruefungen': {},
}
for gate in selected:
    script = '1n' if gate == '1n-idb' else gate
    cmd = ['node', '--test', 'plan/glimmertal/tests/unit/'] if gate == 'unit' else [
        'node', 'plan/glimmertal/tests/browser/' + script + '.mjs', *(['probe'] if gate == 'szene' else [])]
    proc_env = env | ({'GLIMMER_STORE': 'idb'} if gate == '1n-idb' else {})
    with (nullcontext() if gate == 'unit' else open('/tmp/glimmertal-browser-2i.lock', 'a')) as lock:
        if lock is not None:
            fcntl.flock(lock, fcntl.LOCK_EX)
        print(f'{gate} läuft', flush=True)
        started = time.monotonic()
        result = subprocess.run(cmd, cwd=root, env=proc_env, stdout=subprocess.PIPE,
                                stderr=subprocess.STDOUT, text=True)
    (report / (gate + '.txt')).write_text(result.stdout.replace(str(Path.home()), '~'))
    results['pruefungen'][gate] = {'aufruf': cmd, 'exit': result.returncode,
                                   'sekunden': round(time.monotonic() - started, 1)}
    (report / 'messwerte.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(f'{gate} Exit {result.returncode}', flush=True)
raise SystemExit(any(v['exit'] for v in results['pruefungen'].values()))
