// glimmer.js — Glimmertal: Koop-Spiel für zwei in einer Blockwelt. Einstieg für fableOS: öffnet die App im Fenster und
// beendet die Sitzung beim Schließen. Alles Weitere liegt unter glimmer/ (im Katalog als `parts` geführt).
// Plan: plan/glimmertal.md · Verträge: plan/glimmertal/technik.md
//
// Prüfhaken: win.body.querySelector('.glim')._glimmer = { session }.

import { h } from '../../../core/util.js';
import { style } from '../../kit.js';
import { createSession } from './glimmer/session.js';
import './glimmer/ui/theme.js';

style('glimmer', `
.glim { position: relative; display: flex; flex-direction: column; flex: 1; min-width: 0; min-height: 0; overflow: hidden; }
.glim:fullscreen { width: 100vw; height: 100vh; height: 100dvh; }
`);

export default {
  singleton: true,
  width: 1100, height: 720, minW: 640, minH: 440,

  mount(win, args = {}) {
    const root = h('div.glim');
    win.body.append(root);
    const session = createSession({ win, root, args });
    root._glimmer = { session };
    const { screen } = session;
    return {
      menus: () => [{ label: 'Spiel', items: [
        { label: 'Vollbild', icon: 'layers', checked: screen.active, disabled: !screen.supported, run: () => screen.toggle() },
        { label: 'Steuerung', icon: 'info', disabled: session.state === 'builder', run: () => session.showControls() },
      ] }],
      /** Aufräumen: Eingabe, Bildschleife, Worker, Audio und Verbindung gehören der Sitzung und enden mit ihr. */
      onClose() {
        session.close();
        root._glimmer = null;
      },
    };
  },
};
