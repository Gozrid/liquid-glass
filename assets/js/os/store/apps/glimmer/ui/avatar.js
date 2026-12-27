// avatar.js — Glimmertal: Figuren-Editor und Gestenrad. Eigentümer: Bedienung (U). Vertrag: technik.md 9.5, 9.6, 9.10.
//
// mountAvatar(root, { look, slot, figure, onSave(look), onCancel, records, inventory, first }) → { dispose, debug }
//   look     Ausgangsaussehen (Look, 9.5); fehlt es oder ist es ungültig, gilt defaultLook(slot)
//   records  (7N) Datensätze der Welt (state.records) für den Kleiderschrank: offen ist, was openKeys(records) nennt. Fehlt es,
//            ist nur offen, was es von Anfang an gibt oder das Ausgangsaussehen schon trägt.
//   inventory (7N) eigenes Inventar ({ items }): ein Stück, das darin liegt, ist wählbar ('carried'); look.set öffnet es dann.
//   Namensfeld [data-field="name"] (7N): höchstens NAME_MAX Zeichen, geprüft mit cleanName; ein ungültiger Name hält
//   „Speichern“ auf und zeigt den Grund unter dem Feld (.glim-av-name-note). Gesperrte Wahlknöpfe tragen data-lock="locked"
//   und aria-disabled="true" und lassen sich nicht wählen; ein Tipp darauf zeigt in .glim-av-hint, woher das Stück kommt.
//   Jede Gruppe mit gesperrten Stücken listet sie mit Herkunft ([data-locks]). Stücke im Gepäck tragen data-lock="carried".
//   piece    (G7) Kennung eines Stücks aus WARDROBE, das schon ausgewählt sein soll („Anziehen“). „Speichern“ übernimmt es.
//   first    (B10) erstes Betreten einer Welt: eigener Satz unter der Vorschau, Fokus im Namensfeld, „Später“ statt „Abbrechen“
//   slot     Platz der Figur (1 oder 2), für Vorgabe und Vorschau
//   figure   (canvas, { look, slot }) → { setLook(look), dispose }   Vorschau aus render/figure.js (mountFigure). Fehlt es oder
//            scheitert es, zeigt der Editor eine einfache Figur aus Farbfeldern.
//   onSave(look)   „Speichern“: das mit validateLook geprüfte Aussehen · onCancel()   „Abbrechen“ oder Esc, meldet kein Aussehen
//   Nach Speichern oder Abbrechen räumt sich der Editor selbst ab, dispose() bleibt gefahrlos.
//   debug    { look (Kopie des aktuellen Stands), preview: 'figure' | 'swatches', changed, locked: [Schlüssel…], nameError }
// Auswahl: Körperform, Hautton, Frisur, Haarfarbe, Augen, Oberteil, Farbe oben, Farbe unten aus LOOKS; „Zufall“ würfelt ein
// gültiges, anderes Aussehen. Jede Auswahl ruft figure.setLook mit dem neuen Aussehen.
// Fläche [data-glim-ui][data-view="avatar"], Gruppen role="radiogroup" mit data-field (Feld aus LOOK_FIELDS), Wahlknöpfe mit
// data-value; Knöpfe data-act: random · cancel · save. Tastatur: Tab von Gruppe zu Gruppe, Pfeile wählen in der Gruppe, Esc bricht ab.
// Aufbau (7U-Editor): .glim-av-side hält oben .glim-av-intro (Titel, Name, Vorschau) und unten .glim-av-dock (Hinweis und Knöpfe).
// Die Knöpfe und der ganze Hinweis bleiben in jeder Fenstergröße ohne Rollen sichtbar, die Auswahl rollt in ihrem Bereich.
// Fokusfolge: Name, Zufall, Abbrechen, Speichern, dann je Gruppe der gewählte Knopf.
//
// mountGestureWheel(root, { gestures = GESTURES, onPick(kind), onClose }) → { open(), close(), isOpen(), dispose }
//   Zeigt die Gesten im Kreis mit Namen und Zeichen. Wahl mit Maus, Touch, Pfeiltasten und Eingabe oder Ziffern 1–9. Nach der
//   Wahl schließt das Rad und meldet genau einmal onPick(kind). Esc, G, die Mitte oder ein Tipp neben das Rad schließen ohne
//   Wahl und melden onClose(); close() schließt ohne Meldung.
//   Fläche [data-glim-ui][data-view="gestures"], Knöpfe data-act="gesture" mit data-kind, Mitte data-act="close".
//
// randomLook(rand = Math.random, allowed = null) → Look   rein: gleichverteilt aus den Tabellen, geprüft; allowed(field, value)
//                  → boolean beschränkt die Wahl (Kleiderschrank). Zubehör und Name würfelt es nicht.
//
// mountNameTag(root) → { set(name, xy), dispose }   (7N) Name über der Figur der Partnerin: ein Schild in [data-view="nametag"],
//   set(name, [x, y]) setzt es an die Bildschirmstelle (CSS-Pixel relativ zu root), set(name, null) oder ein leerer Name blendet
//   es aus. Lässt Zeigereingaben durch.
// screenOf(view, point, width, height) → [x, y] oder null   rein: Weltpunkt in CSS-Pixel einer Fläche width × height für die
//   Kamera view = { eye, yaw, pitch, fovY } (renderer, play.debug.view). null hinter der Kamera oder außerhalb des Bilds.
// GESTURE_SIGNS   Pixelzeichen je Gestenkennung (SVG), unbekannte Gesten zeigen ihren Anfangsbuchstaben

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { LOOKS, LOOK_FIELDS, NAME_MAX, defaultLook, validateLook, sameLook, cleanName, lockKey, openKeys, pieceOf, wardrobeState, WARDROBE } from '../content/looks.js';
import { GESTURES } from '../content/gestures.js';
import { controlSvg } from './pixels.js';
import { panelKeys, touchOn, trapTab } from './hud.js';

/** Abschnitte des Editors in LOOK_FIELDS-Reihenfolge: Formen als Wahlknöpfe, Farben als große Farbfelder. */
const PARTS = [
  ['body', 'Körperform'], ['skin', 'Hautton'], ['hair', 'Frisur'], ['hairColor', 'Haarfarbe'],
  ['eyes', 'Augen'], ['top', 'Oberteil'], ['topColor', 'Farbe oben'], ['bottomColor', 'Farbe unten'], ['extra', 'Zubehör'],
];
const FORMS = new Set(['body', 'hair', 'top', 'extra']);
const LOCK_SVG = '<svg viewBox="0 0 8 8" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 1h4v1h1v2h1v4H0V4h1V2h1zm1 1v2h2V2z" fill="currentColor"/></svg>';
const COLOR_NAMES = { skin: 'Hautton', hairColor: 'Haarfarbe', eyes: 'Augenfarbe', topColor: 'Farbe oben', bottomColor: 'Farbe unten' };

export const GESTURE_SIGNS = Object.freeze(Object.fromEntries(GESTURES.map(({ id }) => [id, controlSvg(id)])));

export function randomLook(rand = Math.random, allowed = null) {
  const any = (n) => Math.min(n - 1, Math.floor(rand() * n));
  const out = {};
  for (const field of LOOK_FIELDS) {
    const values = LOOKS[field].map((entry, i) => (FORMS.has(field) ? entry.id : i))
      .filter((value) => typeof allowed !== 'function' || allowed(field, value));
    out[field] = values[any(values.length)];
  }
  return validateLook(out);
}

/** Weltpunkt → CSS-Pixel einer Fläche für die Kamera { eye, yaw, pitch, fovY }. */
export function screenOf(view, point, width, height) {
  if (!view || !Array.isArray(point) || !(width > 0) || !(height > 0)) return null;
  // Blickrichtung wie render/camera.js (technik.md 8.1): yaw = 0 schaut nach −Z, positives yaw dreht nach links
  const yaw = view.yaw || 0, pitch = view.pitch || 0;
  const f = [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const r = [Math.cos(yaw), 0, -Math.sin(yaw)];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const d = [0, 1, 2].map((i) => point[i] - view.eye[i]);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = dot(d, f);
  if (!(z > 0.05)) return null;
  const t = Math.tan((view.fovY || 1.2) / 2);
  const nx = dot(d, r) / (z * t * (width / height));
  const ny = dot(d, u) / (z * t);
  if (Math.abs(nx) > 1.05 || Math.abs(ny) > 1.05) return null;
  return [(nx + 1) / 2 * width, (1 - ny) / 2 * height];
}

export function mountNameTag(root) {
  const el = h('div.glim-nametag', { hidden: true, 'aria-hidden': 'true', dataset: { view: 'nametag' } });
  root.append(el);
  let gone = false;
  return {
    set(name, xy) {
      if (gone) return;
      const show = typeof name === 'string' && name && Array.isArray(xy);
      el.hidden = !show;
      if (!show) return;
      if (el.textContent !== name) el.textContent = name;
      el.style.transform = `translate(${Math.round(xy[0])}px, ${Math.round(xy[1])}px) translate(-50%, -100%)`;
    },
    dispose() { if (!gone) { gone = true; el.remove(); } },
  };
}

const css = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
const FOCUS = 'outline: 2.5px solid #ffe2a6; outline-offset: 2px;';

style('glimmer-avatar', `
.glim-av { position: absolute; inset: 0; z-index: 9; display: flex; overflow: auto; color: #f6f1e4; font: 500 14px/1.35 system-ui, -apple-system, sans-serif;
  background: radial-gradient(60% 40% at 30% 10%, rgba(255, 214, 130, .24), transparent 70%), linear-gradient(180deg, #14233a 0%, #1b3344 55%, #1d3f3a 100%);
  touch-action: manipulation; -webkit-user-select: none; user-select: none; container-type: size; }
.glim-av-in { display: grid; grid-template-columns: minmax(220px, 36%) 1fr; gap: 18px; width: 100%; max-width: 1040px; margin: 0 auto; box-sizing: border-box;
  padding: calc(18px + env(safe-area-inset-top, 0px)) calc(18px + env(safe-area-inset-right, 0px)) calc(18px + env(safe-area-inset-bottom, 0px)) calc(18px + env(safe-area-inset-left, 0px)); }
.glim-av-side, .glim-av-intro, .glim-av-dock { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.glim-av-dock { gap: 8px; }
.glim-av-side h2 { margin: 0; font-size: 24px; font-weight: 700; }
.glim-av-side p { margin: 0; font-size: 13.5px; color: rgba(246, 241, 228, .75); }
.glim-av-stage { position: relative; aspect-ratio: 3 / 4; border-radius: 20px; overflow: hidden; background: radial-gradient(70% 55% at 50% 38%, rgba(255, 236, 196, .3), transparent 72%), rgba(0, 0, 0, .22);
  box-shadow: inset 0 0 0 .5px rgba(255, 232, 180, .3); }
.glim-av-stage canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.glim-av-doll { position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%); display: flex; flex-direction: column; align-items: center; --w: 1; }
.glim-av-doll > div { box-shadow: inset 0 0 0 1.5px rgba(0, 0, 0, .25); }
.glim-av-hair { width: 92px; border-radius: 16px 16px 4px 4px; height: 26px; margin-bottom: -12px; position: relative; z-index: 1; }
.glim-av-head { width: 80px; height: 80px; border-radius: 14px; display: flex; align-items: center; justify-content: center; gap: 18px; padding-top: 10px; box-sizing: border-box; }
.glim-av-head i { width: 11px; height: 13px; border-radius: 4px; background: var(--eye); }
.glim-av-top { width: calc(96px * var(--w)); height: 84px; border-radius: 12px 12px 6px 6px; margin-top: 6px; }
.glim-av-legs { display: flex; gap: 8px; margin-top: 4px; }
.glim-av-legs span { width: calc(40px * var(--w)); height: 72px; border-radius: 6px 6px 10px 10px; background: var(--legs); box-shadow: inset 0 0 0 1.5px rgba(0, 0, 0, .25); }
.glim-av-doll[data-hair="glatze"] .glim-av-hair { visibility: hidden; }
.glim-av-doll[data-hair="lang"] .glim-av-hair, .glim-av-doll[data-hair="zopf"] .glim-av-hair { height: 34px; }
.glim-av-doll[data-hair="locken"] .glim-av-hair { border-radius: 26px 26px 10px 10px; height: 32px; width: 100px; }
.glim-av-doll[data-hair="dutt"] .glim-av-hair::before { content: ''; position: absolute; left: 50%; top: -18px; width: 30px; height: 24px; margin-left: -15px; border-radius: 50%; background: inherit; }
.glim-av-doll[data-hair="kappe"] .glim-av-hair { border-radius: 20px 20px 2px 2px; width: 100px; }
.glim-av-doll[data-top="kleid"] .glim-av-top { height: 120px; border-radius: 12px 12px 22px 22px; }
.glim-av-doll[data-top="kleid"] .glim-av-legs span { height: 38px; }
.glim-av-doll[data-top="latzhose"] .glim-av-top { background-image: linear-gradient(transparent 38%, var(--legs) 38%) !important; }
.glim-av-doll[data-top="jacke"] .glim-av-top, .glim-av-doll[data-top="strickjacke"] .glim-av-top { background-image: linear-gradient(90deg, transparent 48%, rgba(0, 0, 0, .28) 48% 52%, transparent 52%); }
.glim-av-doll[data-top="weste"] .glim-av-top { background-image: linear-gradient(90deg, transparent 42%, #f5f0e0 42% 58%, transparent 58%); }
.glim-av-doll[data-top="mantel"] .glim-av-top, .glim-av-doll[data-top="kittel"] .glim-av-top, .glim-av-doll[data-top="tracht"] .glim-av-top { height: 116px; border-radius: 12px 12px 8px 8px; }
.glim-av-doll[data-top="mantel"] .glim-av-legs span, .glim-av-doll[data-top="kittel"] .glim-av-legs span, .glim-av-doll[data-top="tracht"] .glim-av-legs span { height: 42px; }
.glim-av-doll[data-top="umhang"] .glim-av-top { box-shadow: 0 0 0 6px rgba(255, 214, 120, .55), inset 0 0 0 1.5px rgba(0, 0, 0, .25); }
.glim-av-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.glim-av-group { display: flex; flex-direction: column; gap: 7px; padding: 12px 14px; border-radius: 16px; background: rgba(255, 244, 214, .07); }
.glim-av-group > b { font-size: 14px; font-weight: 600; }
.glim-av-group > b small { font-weight: 500; color: rgba(246, 241, 228, .66); margin-left: 6px; }
.glim-av-opts { display: flex; flex-wrap: wrap; gap: 8px; }
.glim-av button { min-width: 48px; min-height: 48px; border: .5px solid rgba(255, 232, 180, .32); border-radius: 14px; background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; font-weight: 600; touch-action: manipulation; transition: background .15s, transform .12s, box-shadow .15s; }
.glim-av button:not(:disabled):hover { background: rgba(255, 244, 214, .22); }
.glim-av button:not(:disabled):active { transform: scale(.96); }
.glim-av button:focus-visible { ${FOCUS} }
.glim-av-opts button.form { padding: 0 16px; }
.glim-av-opts button.swatch { width: 52px; height: 52px; padding: 0; border-radius: 50%; background: var(--c); border: 2px solid rgba(255, 255, 255, .5);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3), 0 2px 6px rgba(0, 0, 0, .3); }
.glim-av-opts button.swatch:not(:disabled):hover { background: var(--c); filter: brightness(1.08); }
.glim-av-opts button[aria-checked="true"].form { background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-av-opts button[aria-checked="true"].swatch { border-color: #fff; box-shadow: 0 0 0 3px #f3c76b, 0 0 14px rgba(255, 214, 130, .7); transform: scale(1.06); }
.glim-av-name { display: flex; flex-direction: column; gap: 5px; }
.glim-av-name label { font-size: 13px; font-weight: 600; }
.glim-av-name input { min-height: 48px; box-sizing: border-box; padding: 0 14px; border-radius: 14px; border: .5px solid rgba(255, 232, 180, .45);
  background: rgba(0, 0, 0, .28); color: inherit; font: 600 17px/1.2 system-ui, -apple-system, sans-serif; -webkit-user-select: text; user-select: text; }
.glim-av-name input:focus-visible { ${FOCUS} }
.glim-av-name input[aria-invalid="true"] { border-color: #ffb4a2; }
.glim-av-name small { min-height: 1.3em; font-size: 12.5px; color: rgba(246, 241, 228, .7); }
.glim-av-name small[data-kind="error"] { color: #ffb4a2; }
.glim-av-opts button[data-lock] { position: relative; }
.glim-av-opts button[data-lock="locked"] { opacity: .5; border-style: dashed; }
.glim-av-opts button[data-lock="locked"].swatch { filter: saturate(.45); }
.glim-av-opts button[data-lock] .glim-av-lock { position: absolute; right: -4px; top: -4px; width: 18px; height: 18px; padding: 2px; box-sizing: border-box;
  border-radius: 6px; background: #1b2a36; color: #f3c76b; box-shadow: 0 0 0 1px rgba(255, 232, 180, .5); }
.glim-av-opts button[data-lock="carried"] .glim-av-lock { color: #8fe0a0; }
.glim-av-opts button .glim-av-lock svg { display: block; width: 100%; height: 100%; }
.glim-av-locks { font-size: 12.5px; line-height: 1.4; color: rgba(246, 241, 228, .72); }
.glim-av-locks b { color: #f3c76b; font-weight: 600; }
.glim-av-hint { min-height: 1.35em; font-size: 13px; color: #ffe2a6; }
.glim-nametag { position: absolute; left: 0; top: 0; z-index: 3; pointer-events: none; padding: 3px 8px; border-radius: 8px; white-space: nowrap;
  background: rgba(20, 30, 40, .72); color: #fff3d8; font: 700 13px/1.2 system-ui, -apple-system, sans-serif; text-shadow: 0 1px 1px #000;
  box-shadow: 0 0 0 1px rgba(255, 226, 166, .45); }
.glim-nametag[hidden] { display: none; }
.glim-av-foot { display: flex; flex-wrap: wrap; gap: 8px; }
.glim-av-foot button { flex: 1 1 0; min-width: min-content; padding: 0 10px; }
.glim-av-foot button.main { background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-av-foot button.main:not(:disabled):hover { background: #ffd98a; }
/* 7U-Editor: Hinweis und Fußzeile (.glim-av-dock) bleiben stehen, nur die Auswahl rollt. Breit: zwei Spalten, links rollt der
   obere Teil (Vorschau schrumpft zuerst), rechts die Auswahl. Schmal: alles rollt in einer Spalte, die Fußzeile haftet unten. */
@container (min-width: 701px) {
  .glim-av-in { height: 100%; grid-template-rows: minmax(0, 1fr); }
  .glim-av-side { min-height: 0; }
  .glim-av-intro, .glim-av-main { min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 3px; margin: -3px; }
  .glim-av-intro { flex: 1 1 auto; }
  .glim-av-dock { flex: none; }
  .glim-av-stage { flex: 0 1 auto; min-height: 96px; max-height: 47cqh; }
}
@container (min-width: 701px) and (max-height: 460px) {
  .glim-av-in { gap: 14px; padding-top: calc(10px + env(safe-area-inset-top, 0px)); padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px)); }
  .glim-av-side, .glim-av-intro { gap: 8px; }
}
@container (max-width: 700px) {
  .glim-av { scroll-padding-bottom: 136px; }
  .glim-av-in { display: flex; flex-direction: column; align-self: flex-start; gap: 14px; min-height: 100%; padding-bottom: 0; }
  .glim-av-side { display: contents; }
  .glim-av-intro, .glim-av-main { flex: none; }
  .glim-av-main { order: 1; }
  .glim-av-dock { order: 2; position: sticky; bottom: 0; z-index: 1; margin: auto calc(-18px - env(safe-area-inset-right, 0px)) 0 calc(-18px - env(safe-area-inset-left, 0px));
    padding: 10px calc(18px + env(safe-area-inset-right, 0px)) calc(12px + env(safe-area-inset-bottom, 0px)) calc(18px + env(safe-area-inset-left, 0px));
    background: #1b3344; box-shadow: 0 -1px rgba(255, 232, 180, .3), 0 -8px 18px rgba(0, 0, 0, .25); }
  .glim-av-stage { aspect-ratio: auto; height: clamp(160px, 40cqh, 260px); }
}

.glim-wheel { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; background: rgba(6, 10, 18, .42);
  -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); color: #f6f1e4; font: 600 12.5px/1.15 system-ui, -apple-system, sans-serif;
  touch-action: manipulation; -webkit-user-select: none; user-select: none; container-type: size; }
.glim-wheel[hidden] { display: none; }
.glim-wheel-ring { position: relative; width: min(420px, 92cqmin); aspect-ratio: 1; border-radius: 50%;
  background: radial-gradient(circle, rgba(20, 35, 58, .94) 0 33%, rgba(27, 51, 68, .9) 34% 100%); box-shadow: 0 0 0 .5px rgba(255, 232, 180, .35), 0 18px 60px rgba(0, 0, 0, .5); }
.glim-wheel-ring button { position: absolute; left: 50%; top: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px;
  width: 84px; height: 84px; margin: -42px 0 0 -42px; padding: 0; border-radius: 50%; border: .5px solid rgba(255, 232, 180, .32); background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; transform: rotate(var(--a)) translateY(calc(min(420px, 92cqmin) * -.36)) rotate(calc(-1 * var(--a))); transition: background .15s, box-shadow .15s; }
.glim-wheel-ring button span { width: 28px; height: 28px; color: #ffda86; }
.glim-wheel-ring button small { font-size: 11.5px; font-weight: 600; max-width: 80px; text-align: center; text-shadow: 0 1px 2px rgba(0, 0, 0, .6); }
.glim-wheel-ring button i { position: absolute; right: 6px; top: 4px; font-size: 10px; font-style: normal; opacity: .6; }
.glim-wheel-ring button:hover, .glim-wheel-ring button:focus-visible { background: rgba(255, 226, 166, .3); box-shadow: inset 0 0 0 2.5px #ffe2a6, 0 0 16px rgba(255, 226, 166, .5); }
.glim-wheel-ring button:focus-visible { ${FOCUS} }
.glim-wheel-ring button.mid { width: 30%; height: 30%; margin: 0; transform: translate(-50%, -50%); background: transparent; border-color: rgba(255, 232, 180, .18);
  flex-direction: column; gap: 4px; }
.glim-wheel-ring button.mid b { font-size: 15px; }
.glim-wheel-ring button.mid small { font-weight: 500; color: rgba(246, 241, 228, .72); }
@media (hover: none), (pointer: coarse) { .glim-wheel-ring button i { display: none; } }
`);

export function mountAvatar(root, { look = null, slot = 1, figure = null, onSave = () => {}, onCancel = () => {}, records = null, inventory = null, first = false, piece = null } = {}) {
  let cur;
  try { cur = validateLook(look); } catch { cur = defaultLook(slot); }
  const start = { ...cur };
  let gone = false;
  let preview = null;
  let nameError = '';
  const call = (fn, ...args) => { try { fn(...args); } catch (err) { console.error('[glimmer/figur]', err); } };

  // ---------- Kleiderschrank (7N) ----------
  // Ohne Datensätze der Welt bleibt offen, was die Figur schon trägt: ein gespeichertes Aussehen war bei der Wahl erlaubt.
  const worn = new Set(['top', 'topColor', 'bottomColor', 'extra'].map((f) => lockKey(f, start[f] ?? 'ohne')).filter(Boolean));
  const open = records ? openKeys(records) : new Set();
  const stateOf = (field, value) => {
    const key = lockKey(field, value);
    if (!key) return 'free';
    if (worn.has(key) || open.has(key)) return 'open';
    return wardrobeState(key, records ?? {}, inventory);
  };
  const usable = (field, value) => stateOf(field, value) !== 'locked';

  // ---------- Vorschau ----------
  const stage = h('div.glim-av-stage', { 'aria-hidden': 'true' });
  const doll = h('div.glim-av-doll', h('div.glim-av-hair'), h('div.glim-av-head', h('i'), h('i')), h('div.glim-av-top'), h('div.glim-av-legs', h('span'), h('span')));
  if (typeof figure === 'function') {
    const canvas = h('canvas');
    stage.append(canvas);
    try { preview = figure(canvas, { look: { ...cur }, slot }); } catch (err) { console.error('[glimmer/figur] Vorschau', err); preview = null; }
    if (!preview || typeof preview.setLook !== 'function') { canvas.remove(); preview = null; }
  }
  if (!preview) stage.append(doll);
  function paintDoll() {
    const c = (field) => css(LOOKS[field][cur[field]]);
    doll.dataset.hair = cur.hair;
    doll.dataset.top = cur.top;
    doll.style.setProperty('--w', { schmal: '.82', mittel: '1', kraeftig: '1.2' }[cur.body] || '1');
    doll.style.setProperty('--eye', c('eyes'));
    doll.style.setProperty('--legs', c('bottomColor'));
    doll.children[0].style.background = c('hairColor');
    doll.children[1].style.background = c('skin');
    doll.children[2].style.backgroundColor = c('topColor');
  }

  // ---------- Name ----------
  const nameInput = h('input', {
    type: 'text', id: 'glim-av-name', value: cur.name || '', maxLength: NAME_MAX * 2, autocomplete: 'off', spellcheck: false,
    enterKeyHint: 'done', placeholder: 'Wie heißt du?', dataset: { field: 'name' }, 'aria-describedby': 'glim-av-name-note',
  });
  const nameNote = h('small.glim-av-name-note', { id: 'glim-av-name-note', role: 'status' });
  const NAME_HINT = `Bis ${NAME_MAX} Zeichen. Die Leute in Lindhain sprechen dich damit an.`;
  function readName() {
    try {
      const name = cleanName(nameInput.value);
      nameError = '';
      const next = { ...cur };
      if (name) next.name = name; else delete next.name;
      cur = next;
    } catch (err) {
      nameError = err?.message || 'Der Name ist ungültig.';
    }
    nameInput.setAttribute('aria-invalid', String(!!nameError));
    nameNote.textContent = nameError || NAME_HINT;
    nameNote.dataset.kind = nameError ? 'error' : 'info';
    saveButton.disabled = !!nameError;
  }
  nameInput.addEventListener('input', readName);
  // Beim ersten Betreten öffnet sich der Editor von selbst: Ein noch gehaltenes W schreibt nichts in den Namen
  let held = first;
  nameInput.addEventListener('keydown', (e) => { if (!e.repeat) held = false; else if (held) e.preventDefault(); });
  nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); nameInput.blur(); } });

  // ---------- Auswahl ----------
  const hint = h('p.glim-av-hint', { role: 'status' });
  const groups = PARTS.map(([field, label]) => {
    const form = FORMS.has(field);
    const opts = LOOKS[field].map((entry, i) => {
      const value = form ? entry.id : i;
      const lock = stateOf(field, value);
      const piece = pieceOf(lockKey(field, value));
      const title = lock === 'free' || lock === 'open' ? null : lock === 'carried'
        ? `${piece.name}: liegt in deinem Gepäck` : `${piece.name}: ${piece.hint}`;
      const tag = form ? entry.name : `${COLOR_NAMES[field]} ${i + 1}`;
      return h(`button.${form ? 'form' : 'swatch'}`, {
        type: 'button', role: 'radio', dataset: { value: String(value), ...(title ? { lock } : {}) },
        'aria-disabled': lock === 'locked' ? 'true' : null, title,
        'aria-label': title ? `${tag}, ${title}` : tag, style: form ? null : { '--c': css(entry) },
      }, form ? entry.name : null, title ? h('span.glim-av-lock', { html: LOCK_SVG }) : null);
    });
    const locked = [...new Set(LOOKS[field].map((entry, i) => pieceOf(lockKey(field, form ? entry.id : i)))
      .filter((p, i) => p && stateOf(field, form ? LOOKS[field][i].id : i) === 'locked'))];
    const name = h('small');
    const list = locked.length ? h('p.glim-av-locks', { dataset: { locks: field } },
      locked.flatMap((p, i) => [i ? ' · ' : '', h('b', p.name), ` ${p.hint}`])) : null;
    const group = h('div.glim-av-group', h('b', label, name),
      h('div.glim-av-opts', { role: 'radiogroup', 'aria-label': label, dataset: { field } }, opts), list);
    return { field, form, opts, name, group };
  });
  const valueOf = (g) => (g.field === 'extra' ? cur.extra ?? 'ohne' : cur[g.field]);
  /** Auswahl und Vorschau nachziehen; die Vorschau hat das Ausgangsaussehen schon beim Einhängen erhalten. */
  function paint(push = true) {
    for (const g of groups) {
      for (const b of g.opts) {
        const on = b.dataset.value === String(valueOf(g));
        b.setAttribute('aria-checked', String(on));
        b.tabIndex = on ? 0 : -1;               // eine Tab-Station je Gruppe, Pfeile wählen darin
      }
      g.name.textContent = g.form ? '' : `${cur[g.field] + 1} von ${LOOKS[g.field].length}`;
    }
    if (!preview) paintDoll();
    else if (push) call(() => preview.setLook({ ...cur }));
  }
  function set(field, raw) {
    const value = FORMS.has(field) ? raw : Number(raw);
    const lock = stateOf(field, value);
    const piece = pieceOf(lockKey(field, value));
    if (lock === 'locked') { hint.textContent = `${piece.name} ist noch nicht freigeschaltet. ${piece.hint}.`; return false; }
    hint.textContent = lock === 'carried' ? `${piece.name} liegt in deinem Gepäck. Mit „Speichern“ ziehst du es an, dann ist es für euch beide frei.` : '';
    if (valueOf({ field }) === value) return true;
    const next = { ...cur, [field]: value };
    if (field === 'extra' && value === 'ohne') delete next.extra;
    cur = validateLook(next);
    paint();
    return true;
  }
  function shuffle() {
    const keep = { ...(cur.extra ? { extra: cur.extra } : {}), ...(cur.name ? { name: cur.name } : {}) };
    let next = validateLook({ ...randomLook(Math.random, usable), ...keep });
    for (let i = 0; i < 8 && sameLook(next, cur); i++) next = validateLook({ ...randomLook(Math.random, usable), ...keep });
    cur = next;
    hint.textContent = '';
    paint();
  }

  const btn = (act, label, cls = '') => h(`button${cls ? `.${cls}` : ''}`, { type: 'button', dataset: { act } }, label);
  const saveButton = btn('save', 'Speichern', 'main');
  const el = h('div.glim-av', { dataset: { glimUi: '', view: 'avatar' }, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Figur gestalten' },
    h('div.glim-av-in',
      h('div.glim-av-side',
        h('div.glim-av-intro',
          h('h2', 'Deine Figur'),
          h('div.glim-av-name', h('label', { for: 'glim-av-name' }, 'Name'), nameInput, nameNote),
          stage,
          h('p', first ? 'So sieht dich die andere. Du kannst das später im Menü unter „Figur gestalten“ ändern.' : 'So sieht dich deine Mitspielerin im Tal.')),
        h('div.glim-av-dock', hint, h('div.glim-av-foot', btn('random', 'Zufall'), btn('cancel', first ? 'Später' : 'Abbrechen'), saveButton))),
      h('div.glim-av-main', groups.map((g) => g.group))));
  root.append(el);
  readName();
  paint(false);
  const chosen = WARDROBE.find((p) => p.id === piece)?.unlocks[0].split('.');       // 'extra.strohhut' oder 'topColor.15'
  if (chosen) set(...chosen);

  function finish(saved) {
    if (gone) return;
    if (saved) readName();
    if (saved && nameError) { nameInput.focus(); return; }
    const out = saved ? validateLook(cur) : null;
    dispose();
    if (saved) call(onSave, out); else call(onCancel);
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || gone) return;
    const act = b.dataset.act;
    if (act === 'save') finish(true);
    else if (act === 'cancel') finish(false);
    else if (act === 'random') shuffle();
    else if (b.getAttribute('role') === 'radio') set(b.parentElement.dataset.field, b.dataset.value);
  });
  function onKey(e) {
    if (e.key === 'Escape') { finish(false); return true; }
    if (e.key === 'Tab') return trapTab(el, e);
    const b = document.activeElement;
    if (!el.contains(b) || b.getAttribute('role') !== 'radio') return false;
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step) return false;
    const opts = [...b.parentElement.children];
    const field = b.parentElement.dataset.field;
    // gesperrte Stücke überspringen
    let i = opts.indexOf(b);
    for (let n = 0; n < opts.length; n++) {
      i = (i + step + opts.length) % opts.length;
      if (opts[i].dataset.lock !== 'locked') break;
    }
    if (set(field, opts[i].dataset.value)) opts[i].focus();
    return true;
  }
  const release = panelKeys(el, onKey);
  const at = chosen && el.querySelector(`[data-field="${chosen[0]}"] [data-value="${chosen[1]}"]`);
  (first ? nameInput : at ?? el.querySelector('[role="radio"][aria-checked="true"]'))?.focus({ preventScroll: !at });

  function dispose() {
    if (gone) return;
    gone = true;
    release();
    if (preview) call(() => preview.dispose?.());
    preview = null;
    el.remove();
  }
  return {
    dispose,
    debug: {
      get look() { return { ...cur }; },
      get preview() { return stage.querySelector('canvas') ? 'figure' : 'swatches'; },
      get changed() { return !sameLook(cur, start); },
      get locked() { return groups.flatMap((g) => g.opts.filter((b) => b.dataset.lock === 'locked').map((b) => lockKey(g.field, g.form ? b.dataset.value : Number(b.dataset.value)))); },
      get nameError() { return nameError; },
    },
  };
}

export function mountGestureWheel(root, { gestures = GESTURES, onPick = () => {}, onClose = () => {} } = {}) {
  let gone = false;
  let shown = false;
  let release = null;
  const call = (fn, ...args) => { try { fn(...args); } catch (err) { console.error('[glimmer/gesten]', err); } };
  const list = gestures.slice();
  const keys = list.map((g, i) => h('button', {
    type: 'button', dataset: { act: 'gesture', kind: g.id }, 'aria-label': `${g.name}${i < 9 ? ` (${i + 1})` : ''}`,
    style: { '--a': `${(360 / list.length) * i}deg` },
  }, h('span', { 'aria-hidden': 'true', html: GESTURE_SIGNS[g.id] }, GESTURE_SIGNS[g.id] ? null : g.name.slice(0, 1)), h('small', g.name), i < 9 ? h('i', String(i + 1)) : null));
  const midText = h('small');
  const mid = h('button.mid', { type: 'button', dataset: { act: 'close' }, 'aria-label': 'Ohne Geste schließen' }, h('b', 'Gesten'), midText);
  const ring = h('div.glim-wheel-ring', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Gestenrad' }, mid, keys);
  const el = h('div.glim-wheel', { hidden: true, dataset: { glimUi: '', view: 'gestures', open: 'false' } }, ring);
  root.append(el);

  function hide(user) {
    if (!shown) return false;
    shown = false;
    release?.();
    release = null;
    el.hidden = true;
    el.dataset.open = 'false';
    if (el.contains(document.activeElement)) document.activeElement.blur();
    if (user) call(onClose);
    return true;
  }
  function pick(kind) {
    if (!shown || gone) return;
    hide(false);
    call(onPick, kind);
  }
  el.addEventListener('click', (e) => {
    if (e.target === el) { hide(true); return; }
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.act === 'gesture') pick(b.dataset.kind);
    else if (b.dataset.act === 'close') hide(true);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  function onKey(e) {
    if (e.key === 'Escape' || e.code === 'KeyG') { hide(true); return true; }
    if (e.key === 'Tab') return trapTab(ring, e);
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) { const g = list[Number(m[1]) - 1]; if (g && !e.repeat) pick(g.id); return true; }
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!step) return false;
    const i = keys.indexOf(document.activeElement);
    keys[i < 0 ? 0 : (i + step + keys.length) % keys.length]?.focus();
    return true;
  }
  return {
    open() {
      if (gone || shown) return;
      shown = true;
      midText.textContent = touchOn(root) ? 'Hier schließen' : 'Esc schließt';
      release = panelKeys(el, onKey);
      el.hidden = false;
      el.dataset.open = 'true';
      keys[0]?.focus({ preventScroll: true });
    },
    close() { hide(false); },
    isOpen: () => shown,
    dispose() {
      if (gone) return;
      hide(false);
      gone = true;
      el.remove();
    },
  };
}
