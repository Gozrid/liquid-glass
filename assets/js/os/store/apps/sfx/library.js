// library.js — Klangschmiede: Ansicht „Bibliothek“ und Hörprobe-Protokoll
// PLATZHALTER aus Paket G: zeigt nur einen Hinweis. Paket B ersetzt die Datei ganz.

import { h } from '../../../../core/util.js';
import { emptyState } from '../../../kit.js';

/** → { show(), hide(), destroy(), focus() } */
export function mountLibrary(host, app) { // eslint-disable-line no-unused-vars
  const el = h('div.sfx-ph', emptyState('music', 'Bibliothek', 'Hier stehen bald die Klänge von fableOS, Sperrzone, den Apps und die Werksklänge zum Anhören.'));
  el.hidden = true;
  host.append(el);
  return {
    show() { el.hidden = false; },
    hide() { el.hidden = true; },
    destroy() { el.remove(); },
    focus() { el.querySelector('button, [tabindex]')?.focus({ preventScroll: true }); },
  };
}
