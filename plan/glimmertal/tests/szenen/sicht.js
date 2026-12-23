// sicht.js — reine Bildprüfung einer Szene: Wo steckt die Kamera, was verdeckt das Motiv, ist es im Bild? Rein, ohne DOM: Prüfungen
// (szenen/pruefen.mjs) und Szenenwerkstatt benutzen dasselbe. Vertrag: technik.md 17.10.
//
// FORMATE = { hoch, quer, tablet, computer } Seitenverhältnisse · bildHinweise(fertig, { formate?, schritte? }) → [{ beat, format, k, text }…]
//   fertig = compileScene(…) (scene/timeline.js) mit raycast in env. Hinweise sind keine Fehler: Manche Bilder verdecken mit Absicht.

import { sceneAt } from '../../../../assets/js/os/store/apps/glimmer/scene/timeline.js';
import { inFrame } from '../../../../assets/js/os/store/apps/glimmer/scene/shots.js';

export const FORMATE = Object.freeze({ computer: 1280 / 800, hoch: 390 / 844, quer: 844 / 390, tablet: 1180 / 820 });

export function bildHinweise(c, { formate = FORMATE, schritte = [0.1, 0.35, 0.65, 1] } = {}) {
  const out = [], { world, raycast } = c.env;
  for (const [i, beat] of c.beats.entries()) {
    if (beat.off) continue;
    for (const [format, aspect] of Object.entries(formate)) {
      const said = new Set(), add = (k, text) => { if (!said.has(text)) { said.add(text); out.push({ beat: i, format, k, text }); } };
      for (const k of schritte) {
        const t = beat.dur * k, s = sceneAt(c, i, t, { aspect }), { eye, target } = s.camera;
        const now = beat.shots.findLast((q) => t >= q.begin);
        if (s.fade.black > 0.9 || (now?.blend && t < now.begin + now.blend)) continue;            // Blende zu oder mitten im Übergang
        if (world.inBounds(...eye.map(Math.floor)) && world.getIndex(...eye.map(Math.floor)) !== 0) add(k, `Kamera steckt in ${world.getBlock(...eye.map(Math.floor))}`);
        const shot = now?.shot, ids = [].concat(shot?.on ?? shot?.around ?? shot?.look ?? []).filter((id) => typeof id === 'string' && s.figures.some((f) => f.id === id));
        const seen = (p) => { if (!raycast) return true; const d = p.map((v, a) => v - eye[a]), l = Math.hypot(...d); const hit = raycast(eye, d, l); return !hit || hit.distance > l - 0.5; };
        for (const id of ids) {
          const f = s.figures.find((q) => q.id === id), head = [f.pos[0], f.pos[1] + f.height * 0.86, f.pos[2]], p = inFrame(s.camera, aspect, head);
          if (!f.visible) { add(k, `Motiv „${id}“ ist nicht sichtbar`); continue; }
          if (p.depth < 0.3 || Math.abs(p.x) > 0.97 || Math.abs(p.y) > 0.97) add(k, `Kopf von „${id}“ ist nicht im Bild`);
          else if (!seen(head)) add(k, `„${id}“ ist von Blöcken verdeckt`);
        }
        if (!ids.length) {
          const d = target.map((v, a) => v - eye[a]), l = Math.hypot(...d), hit = raycast?.(eye, d, l);
          if (hit && hit.distance < Math.min(2.5, l * 0.35)) add(k, `Block dicht vor der Kamera (${hit.distance.toFixed(1)} Blöcke, Ziel ${l.toFixed(1)})`);
        }
      }
    }
  }
  return out;
}
