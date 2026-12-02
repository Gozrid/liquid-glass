// photo.js — Glimmertal: Aufnahmen im Dateisystem von fableOS ablegen. Eigentümer: Bedienung (U). Vertrag: technik.md 6, 9.10.
//
// savePhoto(blob, { now? }) → Promise<{ path, name }>
//   blob   Bild aus renderer.capture() (PNG; JPEG und WebP gehen auch)
//   now    Zeitpunkt für den Namen (Date oder Millisekunden), Vorgabe: jetzt
//   Legt die Aufnahme über vfs als Data-URL mit ihrem Bildtyp unter ~/Bilder/Glimmertal/ ab (Ordner bei Bedarf anlegen), Name
//   „Glimmertal JJJJ-MM-TT HH.MM.SS.png“. Gibt es den Namen schon (zwei Aufnahmen in derselben Sekunde), wird „… 2.png“ daraus.
//   Die Fotos-App zeigt den Ordner als Album; sys.openPath(path) öffnet die Aufnahme. Kein Bild oder ein Schreibfehler: Ablehnung.
// PHOTO_DIR      Ordner der Aufnahmen
// photoName(now, type = 'image/png') → Dateiname ohne Kollisionsprüfung

import { readFile, pad2 } from '../../../../kit.js';
import { vfs, ready, HOME } from '../../../../vfs.js';

export const PHOTO_DIR = `${HOME}/Bilder/Glimmertal`;
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };

export function photoName(now = Date.now(), type = 'image/png') {
  const d = new Date(now);
  const day = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  return `Glimmertal ${day} ${pad2(d.getHours())}.${pad2(d.getMinutes())}.${pad2(d.getSeconds())}.${EXT[type] || 'png'}`;
}

export async function savePhoto(blob, { now = Date.now() } = {}) {
  if (!(blob instanceof Blob) || !blob.size) throw new TypeError('Keine Aufnahme zum Sichern.');
  const type = EXT[blob.type] ? blob.type : 'image/png';
  const data = await readFile(blob.type === type ? blob : new Blob([blob], { type }), 'dataURL');
  await ready;
  // ab hier ohne Warten: Name wählen und schreiben in einem Zug, damit zwei gleichzeitige Aufnahmen sich nicht überschreiben
  for (const dir of [`${HOME}/Bilder`, PHOTO_DIR]) if (!vfs.isDir(dir)) vfs.mkdir(dir);
  const name = vfs.unique(PHOTO_DIR, photoName(now, type));
  const path = `${PHOTO_DIR}/${name}`;
  vfs.write(path, data, type);
  return { path, name };
}
