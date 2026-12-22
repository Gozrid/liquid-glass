// fullscreen.js — Glimmertal: Vollbild der App. Eigentümer: Bedienung (U).
//
// createFullscreen({ win, root, onChange, onError }) → { supported, active, label, toggle(), exit(), dispose() }
//   Vollbild wird die ganze App-Fläche `.glim` (Partie, Tafeln, Startmenü, Lobby, Baumeister). Titelleiste, Menüleiste und Dock
//   von fableOS sind dann nicht zu sehen.
//   onChange(active)   nach jedem Wechsel, auch wenn der Browser das Vollbild selbst beendet
//   onError()          der Browser hat das Vollbild abgelehnt
//   toggle() muss aus einer Betätigung heraus aufgerufen werden, sonst lehnt der Browser ab.
//
// Esc gehört in Glimmertal dem Spielmenü und den Tafeln. Wo der Browser die Tastatursperre kennt (Chrome, Edge; nur unter
// https oder localhost), bekommt das Spiel die Taste, und erst langes Drücken beendet das Vollbild. Ohne die Sperre beendet
// schon ein Druck auf Esc das Vollbild.
//
// Was außerhalb der App-Fläche liegt, ist im Vollbild unsichtbar. Kommt ein anderes Fenster nach vorn oder greift ein Kürzel von
// fableOS (Suche, Assistent, Fenster anordnen …), endet das Vollbild deshalb, statt dass sich hinter dem Spiel etwas öffnet.

import { bus } from '../../../../bus.js';

export const FULLSCREEN_LABEL = Object.freeze({ on: 'Vollbild beenden', off: 'Vollbild' });

export function createFullscreen({ win, root, onChange = () => {}, onError = () => {} }) {
  const supported = typeof root.requestFullscreen === 'function' && document.fullscreenEnabled !== false;
  const active = () => document.fullscreenElement === root;
  let was = false;
  let gone = false;

  function exit() {
    if (active()) document.exitFullscreen().catch(() => {});      // schon beendet
  }
  function toggle() {
    if (gone || !supported) return;
    if (active()) { exit(); return; }
    root.requestFullscreen({ navigationUI: 'hide' }).catch((err) => {
      console.warn('[glimmer] Vollbild', err);
      if (!gone) onError();
    });
  }
  function changed() {
    const now = active();
    if (now === was) return;
    was = now;
    if (now) navigator.keyboard?.lock?.(['Escape']).catch(() => {});      // ohne Sperre bleibt Esc beim Browser
    else navigator.keyboard?.unlock?.();
    if (!gone) onChange(now);
  }
  // main.js lauscht zuerst an window und nimmt seine Kürzel mit preventDefault. Mehr ist in der Capture-Phase hier noch nicht geschehen.
  const systemKey = (e) => { if (e.defaultPrevented) exit(); };
  document.addEventListener('fullscreenchange', changed);
  addEventListener('keydown', systemKey, true);
  const offFocus = bus.on('focus', (w) => { if (w !== win) exit(); });

  return {
    supported,
    get active() { return active(); },
    get label() { return active() ? FULLSCREEN_LABEL.on : FULLSCREEN_LABEL.off; },
    toggle,
    exit,
    dispose() {
      if (gone) return;
      gone = true;
      exit();
      if (was) navigator.keyboard?.unlock?.();
      document.removeEventListener('fullscreenchange', changed);
      removeEventListener('keydown', systemKey, true);
      offFocus();
    },
  };
}
