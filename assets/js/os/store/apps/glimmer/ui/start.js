// start.js — Glimmertal: Startmenü. Welt öffnen, beitreten, Baumeister starten. Eigentümer: Integration (I).
//
// mountStart(root, { onOpen, onJoin, onBuild, stage }) → dispose
//   Ein Weg ist nur anwählbar, wenn sein Rückruf übergeben wurde – so zeigt der lokale Store-Stand genau das, was schon
//   zusammengeführt ist. stage = { label, note } beschreibt die Ausbaustufe unter den Knöpfen.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

style('glimmer-start', `
.glim-start { position: relative; display: grid; place-items: center; flex: 1; min-height: 0; overflow: auto; padding: 28px 20px;
  background:
    radial-gradient(60% 46% at 50% 30%, rgba(255, 214, 130, .34), transparent 70%),
    radial-gradient(90% 60% at 50% 110%, rgba(48, 132, 108, .55), transparent 72%),
    linear-gradient(180deg, #14233a 0%, #1b3344 46%, #1d3f3a 100%);
  color: #f6f1e4; }
.glim-start-box { display: flex; flex-direction: column; align-items: center; gap: 14px; width: min(420px, 100%); text-align: center; }
.glim-stone { width: 74px; height: 74px; filter: drop-shadow(0 0 18px rgba(255, 210, 120, .75)); }
.glim-stone path { fill: none; stroke: #ffe2a6; stroke-width: 1.4; stroke-linejoin: round; stroke-linecap: round; }
.glim-stone .fill { fill: rgba(255, 214, 130, .28); }
.glim-start h1 { margin: 0; font-size: 34px; font-weight: 700; letter-spacing: .01em; text-shadow: 0 2px 22px rgba(255, 205, 110, .5); }
.glim-start p { margin: 0; max-width: 34ch; font-size: 13.5px; line-height: 1.45; color: rgba(246, 241, 228, .78); }
.glim-start-list { display: flex; flex-direction: column; gap: 9px; width: 100%; margin-top: 8px; }
.glim-start-list button { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 48px; padding: 9px 16px;
  border: .5px solid rgba(255, 232, 180, .3); border-radius: 14px; background: rgba(255, 244, 214, .12); color: inherit; font: inherit; font-size: 15px; font-weight: 600; text-align: left;
  transition: background .2s, transform .2s; }
.glim-start-list button small { font-size: 11.5px; font-weight: 500; color: rgba(246, 241, 228, .66); }
.glim-start-list button:not(:disabled):hover { background: rgba(255, 244, 214, .22); transform: translateY(-1px); }
.glim-start-list button:not(:disabled):active { transform: scale(.985); }
.glim-start-list button:disabled { opacity: .5; }
.glim-start-list button:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
.glim-start-stage { margin-top: 6px; font-size: 11.5px; color: rgba(246, 241, 228, .6); }
.glim-start-stage b { color: rgba(255, 226, 166, .9); font-weight: 600; }
`);

const STONE = `<svg class="glim-stone" viewBox="0 0 24 24" aria-hidden="true">
<path class="fill" d="M11.300 3.200 6.500 8.800l4.800 11.600z"/><path class="fill" d="M12.700 3.200l4.800 5.600-4.800 11.600z"/>
<path d="M11.300 3.200 6.500 8.800l4.800 11.600zM12.700 3.200l4.800 5.600-4.800 11.600z"/><path d="M6.500 8.800h4.800M12.700 8.800h4.800"/>
<path d="M3.200 5.200l1.400 1M20.800 5.200l-1.400 1M2.600 12.500h1.600M19.800 12.500h1.600"/></svg>`;

const WAYS = [
  ['open', 'Welt öffnen', 'Du lädst ein, die andere tritt bei'],
  ['join', 'Beitreten', 'Mit einem Einladungscode'],
  ['build', 'Baumeister', 'Orte allein bearbeiten und ablaufen'],
];

export function mountStart(root, { onOpen = null, onJoin = null, onBuild = null, stage = null } = {}) {
  const handlers = { open: onOpen, join: onJoin, build: onBuild };
  let gone = false;
  const list = h('div.glim-start-list', WAYS.map(([id, label, hint]) => {
    const fn = handlers[id];
    return h('button', {
      type: 'button', disabled: typeof fn !== 'function', dataset: { way: id },
      onclick: () => { if (!gone && typeof fn === 'function') fn(); },
    }, h('span', label), h('small', typeof fn === 'function' ? hint : 'folgt'));
  }));
  const el = h('div.glim-start', { dataset: { view: 'start' } },
    h('div.glim-start-box',
      h('div', { html: STONE }),
      h('h1', 'Glimmertal'),
      h('p', 'Ein Tal, dessen Licht erlischt – und zwei, die es gemeinsam wieder zum Leuchten bringen.'),
      list,
      stage ? h('div.glim-start-stage', h('b', stage.label), stage.note ? ` · ${stage.note}` : '') : null));
  root.append(el);
  list.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  return function dispose() {
    if (gone) return;
    gone = true;
    el.remove();
  };
}
