#!/usr/bin/env python3
"""Führt einen Aufruf unter der gemeinsamen Browsersperre aus.

Browserprüfungen mehrerer Arbeitskopien laufen damit nacheinander, wie beim Treiber phase2-pruefen.py.
Aufruf vom Wurzelverzeichnis der Arbeitskopie:

    python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/5i.mjs
"""
import fcntl
import subprocess
import sys

if len(sys.argv) < 2:
    sys.exit('Aufruf: python3 plan/glimmertal/tests/sperre.py <Befehl> [Argumente …]')
with open('/tmp/glimmertal-browser-2i.lock', 'a') as lock:
    fcntl.flock(lock, fcntl.LOCK_EX)
    sys.exit(subprocess.run(sys.argv[1:]).returncode)
