// session.js — Glimmertal: Sitzungszustände und Verdrahtung der Module. Eigentümer: Integration (I).
//
// Zustände: menu → lobby → syncing → playing → paused (→ syncing), saving, builder (vom Menü allein), closed (beendet jeden Zweig).
// Jede Ansicht hängt sich in `root` ein und liefert ihr Aufräumen; ein Zustandswechsel räumt die vorherige Ansicht ab.
// Asynchrone Rückmeldungen prüfen `alive(token)`: Zusagen eines früheren Zweigs oder eines geschlossenen Fensters verfallen.
//
// createSession({ win, root, args }) → { state, features, on(fn) → abmelden, close() }
// Prüfhaken: root._glimmer = { session } (setzt glimmer.js).

import { STAGE, VERSIONS } from './versions.js';
import { mountStart } from './ui/start.js';

const NEXT = {
  menu: ['lobby', 'builder', 'closed'],
  lobby: ['menu', 'syncing', 'closed'],
  syncing: ['playing', 'lobby', 'menu', 'closed'],
  playing: ['paused', 'saving', 'menu', 'closed'],
  paused: ['syncing', 'menu', 'closed'],
  saving: ['playing', 'menu', 'closed'],
  builder: ['menu', 'lobby', 'closed'],
  closed: [],
};

export function createSession({ win, root, args = {} }) {
  let state = null;
  let token = 0;                 // wächst mit jedem Zustandswechsel
  let leave = null;              // Aufräumen der sichtbaren Ansicht
  const listeners = new Set();

  // Welche Wege das Startmenü anbietet – die Integration schaltet sie mit jeder Lieferung frei.
  const features = { open: false, join: false, build: false };

  const alive = (t) => state !== 'closed' && t === token;

  function enter(next, mount = null) {
    if (state === 'closed') return false;
    if (state !== null && !NEXT[state].includes(next)) {
      console.warn(`[glimmer] Wechsel ${state} → ${next} ist nicht vorgesehen`);
      return false;
    }
    const prev = leave;
    leave = null;
    try { prev?.(); } catch (err) { console.error('[glimmer] Aufräumen', err); }
    state = next;
    token += 1;
    root.dataset.state = next;
    if (mount) {
      try { leave = mount(token) || null; } catch (err) { console.error(`[glimmer] ${next}`, err); }
    }
    for (const fn of [...listeners]) { try { fn(next); } catch (err) { console.error(err); } }
    return true;
  }

  function showMenu() {
    enter('menu', () => mountStart(root, {
      onOpen: features.open ? () => {} : null,
      onJoin: features.join ? () => {} : null,
      onBuild: features.build ? () => {} : null,
      stage: STAGE,
    }));
  }

  showMenu();

  return {
    get state() { return state; },
    features,
    versions: VERSIONS,
    alive,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Beendet jeden Zweig: erst keine neue Arbeit mehr annehmen, dann die Ansicht samt ihren Ressourcen freigeben. */
    close() {
      if (state === 'closed') return;
      enter('closed');
      listeners.clear();
    },
  };
}
