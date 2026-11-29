// editor.js — Klangschmiede: Ansicht „Schmiede“
// PLATZHALTER aus Paket G: beweist die Kette Zustand → Rechnen → Spielen. Der Knopf „Testklang“ lädt einen kleinen Patch,
// das Gerüst rechnet ihn (Worker) und spielt ihn; angezeigt werden nur Name, Länge, Spitze und Rechenzeit. Paket E ersetzt die Datei ganz.

import { h } from '../../../../core/util.js';
import { style } from '../../../kit.js';
import { fmt, section } from './ui.js';

style('sfx-ph', `
.sfx-ph { display: grid; place-content: center; justify-items: center; gap: 14px; flex: 1; min-height: 0; padding: 24px; text-align: center; }
.sfx-ph h2 { font-size: 15px; font-weight: 700; }
.sfx-ph p { max-width: 34em; font-size: 12.5px; color: var(--fg-3); }
.sfx-ph-info { display: grid; grid-template-columns: auto auto; gap: 2px 14px; font-size: 12px; text-align: left; }
.sfx-ph-info dt { color: var(--fg-3); }
.sfx-ph-info dd { font-family: var(--mono); font-variant-numeric: tabular-nums; }
`);

/** Kleiner Patch für die Probe: Pfeifton mit Gleiten und ein kurzer Rauschstoß. */
export function testPatch() {
  return {
    format: 'klang/1', name: 'Testklang', cat: 'retro', n: 3, seed: 7, ch: 1, len: 0,
    layers: [
      { id: 'l1', name: 'Pfeifen', src: { type: 'osc', wave: 'square', f: 880, f2: 220 }, fx: [{ type: 'adsr', att: 0.002, dec: 0.12, sus: 0.2, rel: 0.05 }, { type: 'lp', f: 3000 }], at: 0, len: 0.28, gain: 0.7 },
      { id: 'l2', name: 'Rauschen', src: { type: 'noise', color: 'white' }, fx: [{ type: 'decay', tau: 0.03 }, { type: 'hp', f: 2000 }], at: 0, len: 0.08, gain: 0.5 },
    ],
    master: [],
  };
}

/** → { show(), hide(), destroy(), focus() } */
export function mountEditor(host, app) {
  const { S } = app;
  const name = h('h2');
  const info = h('dl.sfx-ph-info');
  const btn = h('button.kit-btn.primary', { type: 'button', onclick: () => app.openPatch(testPatch(), { origin: { kind: 'new', id: 'test' } }).then((ok) => { if (ok) app.run('play'); }) }, 'Testklang');
  const el = h('div.sfx-ph', section('Schmiede'), name,
    h('p', 'Die Schmiede entsteht gerade. „Testklang“ lädt einen kleinen Klang, rechnet ihn und spielt ihn ab – Leertaste spielt erneut.'),
    info, btn);
  el.hidden = true;
  host.append(el);
  const paint = () => {
    name.textContent = S.patch?.name || '–';
    const r = S.result;
    const rows = r ? [['Länge', fmt.s(r.len)], ['Spitze vor dem Normieren', fmt.num(r.peak, 3)], ['Kanäle', String(r.ch.length)], ['Rechenzeit', `${fmt.num(r.ms, 1)} ms`]] : [['Ergebnis', 'wird gerechnet …']];
    info.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', k), h('dd', v)]));
  };
  const offs = [S.on('patch', paint), S.on('result', paint)];
  paint();
  return {
    show() { el.hidden = false; paint(); },
    hide() { el.hidden = true; },
    destroy() { offs.forEach((f) => f()); el.remove(); },
    focus() { btn.focus({ preventScroll: true }); },
  };
}
