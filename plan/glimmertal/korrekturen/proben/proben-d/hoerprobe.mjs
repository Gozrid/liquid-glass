// hoerprobe.mjs — D2 und D11 zum Anhören: jede Flächenfarbe mit 48 und mit 24 kHz im Wechsel, dazu der Donner. Spielt nichts ab, legt nur
// WAV-Dateien ab:  node plan/glimmertal/korrekturen/proben/proben-d/hoerprobe.mjs [Ordner]     Vorgabe: plan/glimmertal/.lokal/hoerprobe
// Je Datei vier Akkorde: 48, 24, 48, 24 kHz. Hört man keinen Unterschied, ist die halbe Rate gut. Das Umrechnen nach 48 kHz ist linear wie
// im Browser, der Pegel so wie im Spiel zueinander.
import fs from 'node:fs';
import path from 'node:path';
import { PAD_RATE, renderNote } from '../../../../../assets/js/os/store/apps/glimmer/audio/music.js';
import { renderSound } from '../../../../../assets/js/os/store/apps/glimmer/audio/sounds.js';

const SR = 48000, dir = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../../../.lokal/hoerprobe'));
fs.mkdirSync(dir, { recursive: true });
function wav(name, a) {
  const b = Buffer.alloc(44 + a.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + a.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(a.length * 2, 40);
  a.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  fs.writeFileSync(path.join(dir, name), b);
  console.log(path.join(dir, name), `${(a.length / SR).toFixed(1)} s`);
}
const up = (a) => Float32Array.from({ length: a.length * 2 }, (_, i) => (i % 2 ? (a[i >> 1] + (a[(i >> 1) + 1] ?? 0)) / 2 : a[i >> 1]));
const DUR = 4, LEN = Math.round((DUR + 1.2) * SR);
for (const timbre of ['pad', 'drone', 'choir', 'strings']) {
  const out = new Float32Array(LEN * 4);
  [SR, PAD_RATE, SR, PAD_RATE].forEach((rate, k) => {
    for (const midi of [57, 60, 64]) { const n = renderNote(timbre, midi, rate, DUR), a = rate === SR ? n : up(n); for (let i = 0; i < LEN; i++) out[k * LEN + i] += (a[i] ?? 0) * 0.3; }
  });
  wav(`flaeche-${timbre}-48-24-48-24.wav`, out);
}
wav('donner.wav', renderSound('thunder', SR));
