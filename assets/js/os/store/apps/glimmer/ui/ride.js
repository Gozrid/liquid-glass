// ride.js — Glimmertal: Schwarzblende einer Ballonfahrt ohne Szene (Korrektur G9): zu, versetzen, auf, mit dem Ortsnamen.
//
// createRide(root, { stage }) → {
//   start({ name, pos, scene })   die Regel hat die Figur gerade versetzt. Das letzte Bild bleibt stehen und wird schwarz. scene: Gleich beginnt eine
//                                 Szene (erste Fahrt, S20). Dann bleibt es schwarz, bis deren Blende deckt, und der Ortsname entfällt
//   frame(dt, film) → boolean     je Bild, film() = Stand der laufenden Szene (player.debug) oder null. true: Das Bild steht, die Partie zeichnet nicht
//   busy()                        das Bild ist noch verdeckt: keine Eingabe, keine Tafel
//   state() → { phase, black, name }   für Prüfungen · dispose() }
// Kennung [data-glim-ride] mit data-phase: zu · da · auf · name (nur noch der Ortsname) · '' (ruht)
// Auf schmalen Flächen (unter 600, Handy hochkant) blendet die Schrittkarte aus, solange der Ortsname zu sehen ist: Sie läge genau darunter.
// Die Fläche liegt über HUD und Touch-Flächen und unter Szene, Spielmenü und Abspann.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

export const RIDE_FADE = 0.5;     // Sekunden zu und wieder auf
const PATIENCE = 6;               // so lange wartet das Schwarz höchstens auf die Umgebung oder den Beginn der Szene
const NAME_STAYS = 1.6;           // so lange steht der Ortsname noch über dem offenen Bild
const NAME_FADE = 0.4;

style('glimmer-ride', `
.glim-ride { position: absolute; inset: 0; z-index: 6; pointer-events: none; display: grid; place-items: start center; container-type: size; }
.glim-ride[hidden] { display: none; }
.glim-ride i { position: absolute; inset: 0; background: #05070a; }
.glim-ride b { position: relative; margin-top: 34cqh; padding: 0 16px; text-align: center; font: bold clamp(28px, 7.5cqmin, 54px)/1.15 Georgia, serif; color: #ffe9bd;
  text-shadow: 0 2px 0 #1b1408, 0 0 22px rgba(0, 0, 0, .75), 0 1px 4px #000; overflow-wrap: anywhere; }
@container (max-width: 599px) { .glim-play:has(> .glim-ride:not([hidden])) .glim-hud-step { opacity: 0; } .glim-ride b { margin-top: 28cqh; } }
`);

export function createRide(root, { stage }) {
  const black = h('i'), title = h('b'), el = h('div.glim-ride', { hidden: true, role: 'status', dataset: { glimUi: '', glimRide: '', phase: '' } }, black, title);
  root.append(el);
  let now = null;
  function paint() {
    el.hidden = !now;
    el.dataset.phase = now?.phase ?? '';
    black.style.opacity = String(now?.black ?? 0);
    title.style.opacity = String(now ? Math.min(1, now.phase === 'name' ? now.left / NAME_FADE : now.black * 2) : 0);
  }
  function end() {
    if (now && now.phase !== 'name') stage.boost(0);
    now = null;
    paint();
  }
  return {
    start({ name, pos, scene = false }) {
      now = { phase: 'zu', black: now?.black ?? 0, name: scene ? '' : name, pos, scene, wait: 0, left: 0 };
      title.textContent = now.name;
      paint();
    },
    frame(dt, scene = () => null) {
      if (!now) return false;
      const film = scene();
      if (film && film.black >= 1) { now.phase = 'name'; end(); return false; }      // die Blende der Szene deckt und führt weiter
      if (now.phase === 'zu') {
        now.black = Math.min(1, now.black + dt / RIDE_FADE);
        if (now.black >= 1) now.phase = 'da';
        paint();
        return true;
      }
      if (now.phase === 'da') {
        now.wait += dt;
        if (!film) stage.boost(40);
        if (now.wait > PATIENCE || (!now.scene && now.wait > 0.05 && stage.ready(now.pos, 3))) { stage.boost(0); now.phase = 'auf'; }
      } else if (now.phase === 'auf') {
        now.black = Math.max(0, now.black - dt / RIDE_FADE);
        if (now.black <= 0) Object.assign(now, { phase: 'name', left: now.name ? NAME_STAYS : 0 });
      } else {
        now.left -= dt;
        if (now.left <= 0) { end(); return false; }
      }
      paint();
      return false;
    },
    busy: () => !!now && now.phase !== 'name',
    state: () => ({ phase: now?.phase ?? '', black: now?.black ?? 0, name: now?.name ?? '' }),
    dispose: () => el.remove(),
  };
}
