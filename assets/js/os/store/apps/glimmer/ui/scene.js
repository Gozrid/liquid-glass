// scene.js — Glimmertal: Fläche einer Szene über dem Bild: Balken, Blende, Ortsname, Textfeld mit Porträt, Entscheidung, Weiter und
// Überspringen. Vertrag: technik.md 17.6. Kennt weder Sitzung noch Zeitleiste, zeigt nur, was set() bekommt.
//
// mountScene(root, { onNext, onSkip, onChoose(answer), onMenu }) → { set(bild oder null), isOpen(), el, dispose() }
//   bild = { bars, black, white, quiet?, title: { text, sub, low?  im unteren Drittel, alpha } oder null,
//            text: { who, name, text, shown, done, look?, guardian? } oder null,
//            asks?: der Abschnitt hat eine Entscheidung, auch wenn sie noch nicht dasteht, side?: siehe unten,
//            next: 'weiter' | 'wartet' | null, choice: { options: [{ id, label, mine, theirs }…], note } oder null,
//            skip: { mine, theirs } oder null, other: Name der anderen oder '' }
//   quiet  Szene ohne Zustimmung: keine Knöpfe, ein Tippen überspringt sie
//   side   { text, answers } aus scene/shots.js · roomOf: Handy quer. Text und Knöpfe stehen in Spalten dieser Breite rechts neben dem Bild,
//          bei einer Entscheidung (asks) der Text links und die Antworten rechts. null: unten
// insets() → { left, right }   Rand für Kamera und Notch in Pixeln, den roomOf abzieht
// Bedienung: Tippen, Klicken, Leertaste oder Eingabe: weiter · X: überspringen · 1 bis 4: Entscheidung · Esc: Spielmenü.
// Solange die Fläche offen ist, sieht input.js keine Taste und keinen Klick. HUD und Touch-Flächen sind ausgeblendet (.glim-in-scene).

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { arrowFocus, keysAt, panelKeys } from './hud.js';
import { portrait } from './village.js';

style('glimmer-scene', `
.glim-in-scene :is(.glim-hud, .glim-touch, .glim-nametag) { visibility: hidden !important; pointer-events: none !important; }
.glim-scene { position: absolute; inset: 0; z-index: 7; overflow: hidden; container-type: size; cursor: default; color: var(--cream, #fff3d8); outline: none;
  touch-action: manipulation; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; font: 500 16px/1.45 system-ui, -apple-system, sans-serif;
  --sb: env(safe-area-inset-bottom, 0px); --st: env(safe-area-inset-top, 0px); --sl: env(safe-area-inset-left, 0px); --sr: env(safe-area-inset-right, 0px); }
.glim-scene[hidden] { display: none; }
.glim-scene > * { position: absolute; }
.glim-scene-bar { left: 0; right: 0; height: var(--bar, 0); background: #07090c; --bar: clamp(22px, 8.5cqh, 92px); transition: transform .55s cubic-bezier(.3, .7, .3, 1); }
.glim-scene-bar.top { top: 0; transform: translateY(-102%); }
.glim-scene-bar.low { bottom: 0; transform: translateY(102%); }
.glim-scene[data-bars="true"] .glim-scene-bar { transform: none; }
.glim-scene-fade { inset: 0; pointer-events: none; opacity: 0; }
.glim-scene-fade.black { background: #05070a; }
.glim-scene-fade.white { background: #fff8e6; }
.glim-scene-title { left: 0; right: 0; top: 34cqh; text-align: center; pointer-events: none; opacity: 0; text-shadow: 0 2px 0 #1b1408, 0 0 22px rgba(0, 0, 0, .75), 0 1px 4px #000; padding: 0 16px; }
.glim-scene-title[data-low="true"] { top: auto; bottom: calc(clamp(22px, 8.5cqh, 92px) + 5cqh); }
.glim-scene-title b { display: block; font: bold clamp(30px, 7.5cqmin, 58px)/1.1 Georgia, serif; color: #ffe9bd; letter-spacing: .02em; overflow-wrap: anywhere; }
.glim-scene-title span { display: block; margin-top: 6px; font: 600 clamp(14px, 2.6cqmin, 20px)/1.3 system-ui, sans-serif; color: #fff3d8; }
.glim-scene-dock { left: 50%; transform: translateX(-50%); bottom: calc(max(clamp(22px, 8.5cqh, 92px) - 26px, 10px) + var(--sb)); width: min(700px, calc(100% - 20px - var(--sl) - var(--sr)));
  display: flex; flex-direction: column; gap: 8px; }
.glim .glim-scene-box { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 14px; padding: 12px 14px 12px 12px; border: 3px solid #735c44; background: var(--boards, #473b30); box-shadow: var(--rim); }
.glim-scene-box[hidden], .glim-scene-choice[hidden] { display: none; }
.glim-scene-face { grid-row: 1 / span 2; width: 64px; height: 64px; box-sizing: border-box; padding: 4px; display: grid; align-items: end; background: #455e51;
  box-shadow: inset 2px 2px #8a9b79, inset -2px -2px #293e33; }
.glim-scene-face svg { display: block; width: 100%; height: 100%; }
.glim-scene-box[data-face="false"] { grid-template-columns: minmax(0, 1fr); }
.glim-scene-box[data-face="false"] .glim-scene-face { display: none; }
.glim-scene-name { font: bold 17px/1.2 Georgia, serif; color: #ffd98f; }
.glim-scene-name:empty { display: none; }
.glim-scene-text { margin: 0; min-height: 2.9em; font-size: 17px; line-height: 1.45; color: #fff6e2; overflow-wrap: break-word; }
.glim-scene-text i { font-style: normal; visibility: hidden; }
.glim-scene-choice { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr)); gap: 8px; }
.glim-scene-choice p { grid-column: 1 / -1; margin: 0; padding: 6px 10px; background: #1c2620e6; color: #ffe2a6; font-size: 15px; }
.glim-scene-choice p:empty { display: none; }
.glim .glim-scene button { min-height: 44px; padding: 8px 16px; border: 2px solid #262c25; border-radius: 0; color: var(--cream, #fff3d8); background: #49564a;
  box-shadow: inset 2px 2px #74816d, inset -2px -2px #324035; font: 650 15.5px/1.2 system-ui, sans-serif; cursor: pointer; touch-action: manipulation; }
.glim .glim-scene button:hover { background-color: #566a59; }
.glim .glim-scene button.main { color: #2e281b; background: #ddba7b; box-shadow: inset 2px 2px #f6dba3, inset -2px -2px #ab8251; }
.glim .glim-scene button[data-mine="true"] { outline: 3px solid #ffda86; outline-offset: -5px; }
.glim .glim-scene button:focus-visible { outline: 3px solid #fff4bf; outline-offset: -5px; }
.glim-scene-choice small { display: block; margin-top: 2px; font-size: 13px; font-weight: 500; color: #ffe2a6; }
.glim-scene-row { display: flex; align-items: center; justify-content: flex-end; gap: 8px; min-height: 44px; }
.glim-scene-row p { margin: 0 auto 0 0; font-size: 14.5px; color: #ffe9c4; text-shadow: 0 1px 3px #000, 0 0 8px #000; }
.glim .glim-scene .glim-scene-skip { background: #20292488; border-color: #0008; box-shadow: none; font-weight: 550; font-size: 14.5px; }
.glim-scene[data-quiet="true"] .glim-scene-row { display: none; }
@container (max-width: 520px) {
  .glim-scene-face { width: 54px; height: 54px; }
  .glim-scene-text { font-size: 16.5px; min-height: 4.35em; }
}
@container (max-height: 460px) and (max-width: 559.9px) {
  .glim-scene-dock { bottom: calc(6px + var(--sb)); gap: 5px 8px; display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; width: min(810px, calc(100% - 16px - var(--sl) - var(--sr))); }
  /* Eine Entscheidung steht neben dem Text, damit das Gesicht darüber frei bleibt. Überspringen rückt dafür nach oben rechts. */
  .glim-scene-dock[data-choice="true"] { top: calc(5px + var(--st)); left: calc(8px + var(--sl)); right: calc(8px + var(--sr)); transform: none; width: auto; margin: 0 auto; max-width: 810px;
    grid-template: auto minmax(0, 1fr) auto / minmax(0, 1.35fr) minmax(0, 1fr); }
  .glim-scene-dock[data-choice="true"] > * { grid-row: 3; }
  .glim-scene-choice { grid-column: 2; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .glim-scene-choice[data-many="true"] { grid-template-columns: 1fr 1fr; }
  .glim-scene-choice p { grid-row: 1; padding: 4px 8px; font-size: 13.5px; }
  .glim .glim-scene-choice button { padding: 3px 10px; font-size: 14.5px; }
  .glim-scene-choice small { display: inline; margin: 0 0 0 6px; font-size: 12px; }
  .glim-scene-row { grid-column: 2; grid-row: 1; flex-direction: column; align-items: stretch; justify-content: flex-end; gap: 4px; }
  .glim-scene-dock[data-choice="true"] .glim-scene-row { grid-row: 1; grid-column: 1 / -1; flex-direction: row; align-items: center; }
  .glim-scene-row p { margin: 0; text-align: right; }
  .glim .glim-scene-row button { min-height: 44px; padding: 4px 12px; }
  .glim .glim-scene-box { padding: 7px 12px; min-height: 92px; box-sizing: border-box; align-content: start; }
  .glim-scene-face { width: 48px; height: 48px; }
  .glim-scene-text { font-size: 15.5px; line-height: 1.38; min-height: 2.76em; }
  .glim-scene-name { font-size: 15.5px; }
  .glim-scene-title { top: 26cqh; }
}
/* Handy quer: Unter dem Bild bliebe kein Platz. Text und Knöpfe stehen daneben, die Kamera rückt das Motiv in den freien Teil (roomOf). */
.glim-scene[data-side="true"] .glim-scene-bar { --bar: clamp(5px, 3cqh, 12px); }
.glim-scene[data-side="true"] .glim-scene-dock { left: auto; right: calc(8px + var(--sr)); bottom: calc(7px + var(--sb)); transform: none; width: var(--text); gap: 5px; }
.glim-scene[data-side="true"] .glim-scene-dock[data-choice="true"] { left: calc(8px + var(--sl)); width: auto; display: grid; grid-template-columns: var(--text) var(--answers); justify-content: space-between; align-items: end; }
.glim-scene[data-side="true"] .glim-scene-dock[data-choice="true"] > .glim-scene-box { grid-row: 1 / span 2; }
.glim-scene[data-side="true"] .glim-scene-dock[data-choice="true"] > .glim-scene-choice { grid-area: 1 / 2; }
.glim-scene[data-side="true"] .glim-scene-dock[data-choice="true"] > .glim-scene-row { grid-area: 2 / 2; }
.glim-scene[data-side="true"] .glim-scene-box { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 3px 8px; padding: 6px 9px 7px; }
.glim-scene[data-side="true"] .glim-scene-face { grid-row: 1; width: 30px; height: 30px; padding: 2px; }
.glim-scene[data-side="true"] .glim-scene-box[data-face="false"] { grid-template-columns: minmax(0, 1fr); }
.glim-scene[data-side="true"] .glim-scene-name { font-size: 15.5px; }
.glim-scene[data-side="true"] .glim-scene-text { grid-column: 1 / -1; font-size: 15px; line-height: 1.33; min-height: 0; }
.glim-scene[data-side="true"] .glim-scene-choice { grid-template-columns: minmax(0, 1fr); gap: 4px; }
.glim-scene[data-side="true"] .glim-scene-choice p { grid-row: 1; padding: 4px 8px; font-size: 13px; line-height: 1.25; }
.glim .glim-scene[data-side="true"] .glim-scene-choice button { padding: 3px 10px; font-size: 14.5px; }
.glim-scene[data-side="true"] .glim-scene-choice small { font-size: 12px; margin: 0; }
.glim-scene[data-side="true"] .glim-scene-row { gap: 6px; }
.glim-scene[data-side="true"] .glim-scene-row p { flex: 1 1 0; min-width: 0; font-size: 13px; line-height: 1.2; }
.glim .glim-scene[data-side="true"] .glim-scene-row button { padding: 4px 12px; }
.glim-scene[data-side="true"] .glim-scene-title { top: 26cqh; }
.glim-scene[data-side="true"] .glim-scene-title[data-low="true"] { top: auto; bottom: calc(clamp(5px, 3cqh, 12px) + 4cqh); }
.glim-scene[data-side="true"] .glim-scene-title b { font-size: clamp(22px, 11cqh, 38px); }
.glim-scene[data-side="true"] .glim-scene-title span { margin-top: 2px; font-size: 13px; }
.glim-scene-edge { visibility: hidden; padding: 0 var(--sr) 0 var(--sl); width: 0; height: 0; }
@media (prefers-reduced-motion: reduce) { .glim-scene-bar { transition: none; } }
`);

/** Gesicht eines Wächters aus seinen Farben (content/creatures.js · GUARDIANS). */
function guardianFace({ body, accent, glow }) {
  const c = (rgb) => `rgb(${rgb.join(' ')})`;
  return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path d="M1 13h14v3H1zM3 3h10v10H3z" fill="${c(body)}"/><path d="M3 2h2v2H3zM7 1h2v2H7zM11 2h2v2h-2zM2 12h3v2H2zM11 12h3v2h-3z" fill="${c(accent)}"/><path d="M5 7h2v1H5zM9 7h2v1H9zM6 10h4v1H6z" fill="${c(glow)}"/></svg>`;
}

export function mountScene(root, { onNext = () => {}, onSkip = () => {}, onChoose = () => {}, onMenu = () => {} } = {}) {
  const barTop = h('div.glim-scene-bar.top'), barLow = h('div.glim-scene-bar.low');
  const black = h('div.glim-scene-fade.black'), white = h('div.glim-scene-fade.white');
  const titleMain = h('b'), titleSub = h('span'), title = h('div.glim-scene-title', {}, titleMain, titleSub);
  const face = h('div.glim-scene-face', { 'aria-hidden': 'true' }), name = h('div.glim-scene-name');
  const said = h('span'), rest = h('i'), text = h('p.glim-scene-text', { 'aria-hidden': 'true' }, said, rest), spoken = h('p', { 'aria-live': 'polite', style: { position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clipPath: 'inset(50%)', margin: 0 } });
  const box = h('div.glim-scene-box', { hidden: true, dataset: { face: 'false' } }, face, name, text);
  const choice = h('div.glim-scene-choice', { hidden: true });
  const status = h('p', { role: 'status' });
  const skip = h('button.glim-scene-skip', { type: 'button', dataset: { act: 'skip' } });
  const next = h('button.main', { type: 'button', dataset: { act: 'next' } }, 'Weiter');
  const row = h('div.glim-scene-row', {}, status, skip, next);
  const dock = h('div.glim-scene-dock', { dataset: { choice: 'false' } }, box, choice, row);
  const edge = h('i.glim-scene-edge', { 'aria-hidden': 'true' });
  const el = h('div.glim-scene', { hidden: true, tabIndex: -1, role: 'dialog', 'aria-label': 'Szene', dataset: { glimUi: '', view: 'scene', open: 'false', bars: 'false', quiet: 'false', side: 'false' } },
    barTop, barLow, black, white, title, dock, spoken, edge);
  root.append(el);

  let release = null, disposed = false, before = null, now = null, choiceKey = '', rim = { key: '', left: 0, right: 0 };
  const seen = { text: null, shown: -1, face: '', title: '' };
  const put = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  // Ein Tippen irgendwo führt weiter. Knöpfe melden sich selbst.
  el.addEventListener('click', (e) => {
    if (!now) return;
    const b = e.target.closest?.('button');
    e.stopPropagation();
    if (!b) { onNext(); return; }
    if (b.dataset.act === 'skip') onSkip();
    else if (b.dataset.act === 'next') onNext();
    else if (b.dataset.answer) onChoose(b.dataset.answer);
  });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  function key(e) {
    if (e.repeat) return true;
    if (e.key === 'Escape') { onMenu(); return true; }
    if (e.code === 'KeyX') { onSkip(); return true; }
    if (/^[1-4]$/.test(e.key) && now?.choice) { const o = now.choice.options[Number(e.key) - 1]; if (o) onChoose(o.id); return true; }
    const b = document.activeElement;
    if (e.key === 'Enter' || e.code === 'Space') {
      if (el.contains(b) && b.tagName === 'BUTTON') b.click(); else onNext();
      return true;
    }
    if (now?.choice || e.key === 'Tab') return e.key === 'Tab' ? tab(e) : arrowFocus(el, e.key);
    return false;
  }
  function tab(e) {
    const all = [...el.querySelectorAll('button:not(:disabled)')].filter((b) => b.offsetParent);
    if (!all.length) return true;
    const i = all.indexOf(document.activeElement), n = e.shiftKey ? i - 1 : i + 1;
    all[(n + all.length) % all.length].focus();
    return true;
  }
  function open() {
    before = document.activeElement;
    el.hidden = false;
    el.dataset.open = 'true';
    root.classList.add('glim-in-scene');
    release = panelKeys(el, key);
    el.focus({ preventScroll: true });
  }
  function close() {
    if (!release) return;
    release();
    release = null;
    // Vor dem Verbergen fragen, danach liegt der Fokus schon auf der Seite. Dort liegt er auch, wenn der gedrückte Knopf verschwand
    const held = document.activeElement === document.body || el.contains(document.activeElement);
    el.hidden = true;
    el.dataset.open = 'false';
    root.classList.remove('glim-in-scene');
    // Was vorher den Fokus hatte, kann inzwischen weg oder verborgen sein: dann die Spielfläche
    if (held) for (const to of [before, root.querySelector('canvas')]) {
      if (!to?.isConnected || to === document.body) continue;
      to.focus({ preventScroll: true });
      if (document.activeElement === to) break;
    }
    before = null;
    choiceKey = '';
    Object.assign(seen, { text: null, shown: -1, face: null, title: '' });      // null: Beginnt die nächste Szene mit Erzählung, geht das alte Porträt weg
    put(spoken, '');
  }
  return {
    el,
    isOpen: () => !!now,
    insets() {
      const key = `${root.clientWidth}|${root.clientHeight}|${el.hidden}`;
      if (key !== rim.key) { const s = getComputedStyle(edge); rim = { key, left: parseFloat(s.paddingLeft) || 0, right: parseFloat(s.paddingRight) || 0 }; }
      return rim;
    },
    set(view) {
      if (disposed) return;
      now = view;
      if (!view) { close(); return; }
      if (!release) open();
      const flag = (k, v) => { if (el.dataset[k] !== String(v)) el.dataset[k] = String(v); };
      flag('bars', !!view.bars); flag('quiet', !!view.quiet); flag('side', !!view.side);
      if (view.side) for (const k of ['text', 'answers']) { const v = `${view.side[k]}px`; if (dock.style.getPropertyValue(`--${k}`) !== v) dock.style.setProperty(`--${k}`, v); }
      if (dock.dataset.choice !== String(!!(view.asks ?? view.choice))) dock.dataset.choice = String(!!(view.asks ?? view.choice));
      black.style.opacity = view.black > 0.001 ? view.black.toFixed(3) : '0';
      white.style.opacity = view.white > 0.001 ? view.white.toFixed(3) : '0';
      title.style.opacity = view.title ? view.title.alpha.toFixed(3) : '0';
      if (view.title && title.dataset.low !== String(!!view.title.low)) title.dataset.low = String(!!view.title.low);
      if (view.title && seen.title !== view.title.text + view.title.sub) { seen.title = view.title.text + view.title.sub; put(titleMain, view.title.text); put(titleSub, view.title.sub || ''); }
      const t = view.text;
      box.hidden = !t;
      if (t) {
        if (seen.text !== t.text) { seen.text = t.text; seen.shown = -1; put(name, t.name || ''); put(spoken, t.name ? `${t.name}: ${t.text}` : t.text); }
        if (seen.shown !== t.shown) { seen.shown = t.shown; said.textContent = t.text.slice(0, t.shown); rest.textContent = t.text.slice(t.shown); }
        const id = t.guardian ? `g:${t.who}` : t.look ? `p:${JSON.stringify(t.look)}` : '';
        if (seen.face !== id) { seen.face = id; box.dataset.face = String(!!id); face.innerHTML = t.guardian ? guardianFace(t.guardian) : t.look ? portrait(t.look) : ''; }
      } else seen.text = null;
      const c = view.choice, ck = c ? JSON.stringify(c) : '';
      if (ck !== choiceKey) {
        const focus = choice.contains(document.activeElement) ? document.activeElement.dataset.answer : c && !choiceKey ? c.options[0]?.id : null;
        choiceKey = ck;
        choice.hidden = !c;
        choice.dataset.many = String((c?.options.length ?? 0) > 2);
        choice.replaceChildren(...(c ? [...c.options.map((o) => h('button', { type: 'button', dataset: { answer: o.id, mine: String(!!o.mine) } }, o.label,
          o.mine || o.theirs ? h('small', o.mine && o.theirs ? 'Eure gemeinsame Wahl' : o.mine ? 'Deine Wahl' : `Wahl von ${view.other || 'der anderen'}`) : null)), h('p', { role: 'status' }, c.note || '')] : []));
        if (focus && keysAt(el)) choice.querySelector(`[data-answer="${focus}"]`)?.focus({ preventScroll: true });
      }
      const other = view.other || 'die andere';
      next.hidden = view.next !== 'weiter';
      skip.hidden = !view.skip;
      if (view.skip) { put(skip, view.skip.mine ? 'Doch ansehen' : 'Überspringen'); skip.setAttribute('aria-pressed', String(!!view.skip.mine)); }
      put(status, view.skip?.theirs && !view.skip.mine ? `${view.other || 'Die andere'} möchte überspringen` : view.skip?.mine ? `Überspringen · wartet auf ${other}` : view.next === 'wartet' ? `Wartet auf ${other}` : '');
    },
    dispose() { if (disposed) return; close(); disposed = true; el.remove(); },
  };
}
