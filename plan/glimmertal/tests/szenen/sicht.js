// sicht.js — reine Bildprüfung einer Szene: Wo steckt die Kamera, was verdeckt das Motiv, ist es im Bild, steckt jemand in Möbeln? Rein, ohne DOM: Prüfungen
// (szenen/pruefen.mjs) und Szenenwerkstatt benutzen dasselbe. Vertrag: technik.md 17.10. Gegenstände der Szene (props) zählen mit: Ihre Teile
// kommen aus derselben Funktion wie das Bild (render/props/scene.js), nur Durchsichtiges und Leuchtschein bleiben außen vor.
//
// FORMATE = { hoch, quer, vollquer, tablet, computer } Seitenverhältnisse · bildHinweise(fertig, { formate?, schritte? }) → [{ beat, format, k, text }…]
//   fertig = compileScene(…) (scene/timeline.js) mit raycast in env. Hinweise sind keine Fehler: Manche Bilder verdecken mit Absicht.

import { blockOverlay, sceneAt } from '../../../../assets/js/os/store/apps/glimmer/scene/timeline.js';
import { inFrame, roomOf } from '../../../../assets/js/os/store/apps/glimmer/scene/shots.js';
import { sceneParts } from '../../../../assets/js/os/store/apps/glimmer/render/props/scene.js';

// quer: im Fenster von fableOS, vollquer: im Vollbild. Dort steht der Text neben dem Bild, gerechnet wird für den freien Teil.
export const FORMATE = Object.freeze({ computer: 1280 / 800, hoch: 390 / 844, quer: roomOf({ width: 832, height: 220 }).aspect, vollquer: roomOf({ width: 844, height: 390 }).aspect, tablet: 1180 / 820 });

/** Trifft die Strecke a → b diesen Quader (Matrix m eines Einheitswürfels)? → Anteil 0…1 oder null */
function hitBox(m, a, b) {
  let lo = 0, hi = 1;
  const d = [0, 1, 2].map((i) => b[i] - a[i]), o = [0, 1, 2].map((i) => a[i] - m[12 + i]);
  for (let k = 0; k < 3; k += 1) {
    const ax = [m[4 * k], m[4 * k + 1], m[4 * k + 2]], l2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2 || 1e-9;
    const p = (o[0] * ax[0] + o[1] * ax[1] + o[2] * ax[2]) / l2, v = (d[0] * ax[0] + d[1] * ax[1] + d[2] * ax[2]) / l2;
    if (Math.abs(v) < 1e-9) { if (Math.abs(p) > 0.5) return null; continue; }
    const s = (-0.5 - p) / v, t = (0.5 - p) / v;
    lo = Math.max(lo, Math.min(s, t)); hi = Math.min(hi, Math.max(s, t));
    if (lo > hi) return null;
  }
  return lo;
}
/** Liegt die Stelle in diesem Quader? */
function insideBox(m, p) {
  const o = [0, 1, 2].map((i) => p[i] - m[12 + i]);
  return [0, 1, 2].every((k) => { const ax = [m[4 * k], m[4 * k + 1], m[4 * k + 2]], l2 = ax[0] ** 2 + ax[1] ** 2 + ax[2] ** 2 || 1e-9; return Math.abs((o[0] * ax[0] + o[1] * ax[1] + o[2] * ax[2]) / l2) < 0.5; });
}
/** Name des ersten Gegenstands zwischen Auge und Stelle, sonst null. upto: Anteil der Strecke, der zählt. */
function propBetween(props, eye, p, upto = 0.97) {
  for (const { id, parts } of props) if (parts.some((m) => { const k = hitBox(m, eye, p); return k !== null && k < upto; })) return id;
  return null;
}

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
        const over = new Map(blockOverlay(s).map(([pos, id]) => [pos.join(), id]));
        const solidAt = (pos) => { const own = over.get(pos.join()), id = own ?? (world.inBounds(...pos) ? world.getBlock(...pos) : 'block.air'); return world.blocks.list[world.blocks.index[id]]?.solid ? id : null; };
        const things = s.props.filter((p) => p.kind !== 'teilchen').map((p) => ({ id: p.id, parts: sceneParts(p, { time: t }).filter((q) => !q.add && (q.alpha ?? 1) > 0.6).map((q) => q.m) }));
        // Niemand steckt in Blöcken (auch solchen, die nur das Bild zeigt), in Gegenständen oder in einer anderen Figur
        const shown = s.figures.filter((f) => f.visible);
        for (const f of shown) {
          const sits = ['sit', 'prost'].includes(f.gesture?.kind) ? 0.62 : 0, body = [0.5, 0.86].map((part) => [f.pos[0], f.pos[1] + f.height * part - sits, f.pos[2]]);
          const block = body.map((p) => solidAt(p.map(Math.floor))).find(Boolean), rides = s.props.filter((p) => p.riders?.includes(f.id)).map((p) => p.id);
          if (block) add(k, `„${f.id}“ steckt in ${block}`);
          const thing = things.find(({ id, parts }) => !rides.includes(id) && parts.some((m) => body.some((p) => insideBox(m, p))));
          if (thing) add(k, `„${f.id}“ steckt im Gegenstand „${thing.id}“`);
          const other = shown.find((g) => g.id > f.id && !f.gesture?.with && Math.hypot(g.pos[0] - f.pos[0], g.pos[2] - f.pos[2]) < 0.5 && Math.abs(g.pos[1] - f.pos[1]) < 1.5);
          if (other) add(k, `„${f.id}“ und „${other.id}“ stehen ineinander`);
        }
        const near = propBetween(things, eye, eye.map((v, a) => v + ((target[a] - v) / Math.max(0.01, Math.hypot(...target.map((w, b) => w - eye[b])))) * 0.6), 1);
        if (near) add(k, `Kamera steckt im Gegenstand „${near}“ oder dicht davor`);
        const shot = now?.shot, ids = [].concat(shot?.on ?? shot?.around ?? shot?.look ?? []).filter((id) => typeof id === 'string' && s.figures.some((f) => f.id === id));
        const seen = (p) => { if (!raycast) return true; const d = p.map((v, a) => v - eye[a]), l = Math.hypot(...d); const hit = raycast(eye, d, l); return !hit || hit.distance > l - 0.5; };
        for (const id of ids) {
          const f = s.figures.find((q) => q.id === id), head = [f.pos[0], f.pos[1] + f.height * 0.86, f.pos[2]], p = inFrame(s.camera, aspect, head);
          if (!f.visible) { add(k, `Motiv „${id}“ ist nicht sichtbar`); continue; }
          if (p.depth < 0.3 || Math.abs(p.x) > 0.97 || Math.abs(p.y) > 0.97) add(k, `Kopf von „${id}“ ist nicht im Bild`);
          else if (!seen(head)) add(k, `„${id}“ ist von Blöcken verdeckt`);
          else { const over = propBetween(things, eye, head, 1 - 0.3 / Math.max(0.4, Math.hypot(...head.map((v, a) => v - eye[a])))); if (over) add(k, `„${id}“ ist vom Gegenstand „${over}“ verdeckt`); }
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
