// hud.js — Glimmertal: Fadenkreuz, Schnellleiste, Meldungen, wartende Aktion und Zielanzeige. Eigentümer: Bedienung (U). Vertrag: technik.md 8.6.
//
// mountHud(root, { blocks, onSlot? }) → { setSlots(slots, active), setTarget(ziel | null), setStatus(text), setPending(boolean), dispose }
//   blocks  = Blocktabelle { list, index } (8.2); Farbfelder aus blocks.list[n].color
//   slots   = [{ blockId, count } | null …] höchstens 9, active = Platz 0…8; count: null = unbegrenzt (Baumeister), ohne Zahl
//   ziel    = { hit, adjacent, mode: 'break' | 'place', blockId? } – zeigt, welche Zelle die nächste Aktion trifft; null = neutral
//   setStatus(text) zeigt eine kurze Meldung (Ablehnungskennungen aus 8.4 werden übersetzt, '' blendet aus)
//   setPending(true) zeigt eine gesendete, noch nicht bestätigte Aktion
//   onSlot(n)  optional: Tippen/Klicken auf einen Platz der Leiste (gleiche Bedeutung wie onAction('slot', n) aus input.js)
//   dispose()  entfernt alle Elemente und Zeitgeber, mehrfach aufrufbar
// targetMarks(ziel, mode = ziel.mode) → [{ pos, kind: 'hit' | 'adjacent' }]   rein: marks für renderer.draw (8.5)
// reasonText(code) → deutscher Satz zu einer Ablehnungskennung, sonst code selbst
//
// Die Ebene lässt Zeigereingaben durch (pointer-events: none); nur die Plätze der Leiste sind mit onSlot bedienbar und tragen
// [data-glim-ui], damit input.js dort nichts auslöst. Lesbar über heller wie dunkler Szene: helle Zeichen mit dunkler Kontur.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

/** Aus Ziel und Modus die Rahmen für den Renderer: Abbauen markiert den Treffer, Setzen die leere Nachbarzelle. */
export function targetMarks(ziel, mode = ziel?.mode) {
  if (!ziel) return [];
  const pos = mode === 'break' ? ziel.hit : mode === 'place' ? ziel.adjacent : null;
  if (!Array.isArray(pos) || pos.length !== 3) return [];
  return [{ pos: [pos[0], pos[1], pos[2]], kind: mode === 'break' ? 'hit' : 'adjacent' }];
}

/** Ablehnungsgründe aus technik.md 8.4 als kurze Meldung. */
export const REASONS = {
  unknown_actor: 'Diese Figur gehört nicht zur Welt.',
  unknown_kind: 'Das geht hier nicht.',
  stale_action: 'Schon erledigt.',
  out_of_bounds: 'Hier endet das Tal.',
  out_of_reach: 'Zu weit weg.',
  occupied: 'Da ist schon etwas.',
  blocked_by_actor: 'Da steht jemand.',
  no_material: 'Kein Material mehr.',
  nothing_there: 'Da ist nichts zum Abbauen.',
  not_breakable: 'Das lässt sich nicht abbauen.',
};
export const reasonText = (code) => REASONS[code] || String(code ?? '');

const OUT = '0 0 0 1px rgba(0, 0, 0, .55)';
style('glimmer-hud', `
.glim-hud { position: absolute; inset: 0; z-index: 5; pointer-events: none; container-type: size; color: #fff;
  font: 500 13px/1.25 system-ui, -apple-system, sans-serif; --slot: clamp(34px, 7.2cqw, 52px); }
.glim-hud-cross { position: absolute; left: 50%; top: 50%; width: 26px; height: 26px; margin: -13px 0 0 -13px; opacity: .78; }
.glim-hud-cross::before, .glim-hud-cross::after { content: ''; position: absolute; left: 50%; top: 50%; background: #fff; box-shadow: ${OUT}, 0 0 4px rgba(0, 0, 0, .5); border-radius: 1px; }
.glim-hud-cross::before { width: 18px; height: 2px; margin: -1px 0 0 -9px; }
.glim-hud-cross::after { width: 2px; height: 18px; margin: -9px 0 0 -1px; }
.glim-hud-cross i { position: absolute; inset: -8px; border-radius: 6px; opacity: 0; transition: opacity .12s; }
.glim-hud-cross i::before { content: ''; position: absolute; inset: 0; border-radius: inherit; border: 2px solid var(--glim-aim, #fff);
  box-shadow: ${OUT}, inset ${OUT}; -webkit-mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat;
  mask: conic-gradient(#000 0 0) top left / 9px 9px no-repeat, conic-gradient(#000 0 0) top right / 9px 9px no-repeat,
    conic-gradient(#000 0 0) bottom left / 9px 9px no-repeat, conic-gradient(#000 0 0) bottom right / 9px 9px no-repeat; }
.glim-hud-cross[data-mode="break"] { opacity: 1; --glim-aim: #ffb48a; }
.glim-hud-cross[data-mode="place"] { opacity: 1; --glim-aim: #a6ec9a; }
.glim-hud-cross[data-mode="break"] i, .glim-hud-cross[data-mode="place"] i { opacity: 1; }
.glim-hud-cross b { position: absolute; inset: -15px; border-radius: 50%; border: 2.5px solid transparent; border-top-color: #ffe2a6; border-right-color: #ffe2a6;
  box-shadow: 0 0 0 .5px rgba(0, 0, 0, .35); opacity: 0; transition: opacity .15s; }
.glim-hud.is-pending .glim-hud-cross b { opacity: 1; animation: glim-hud-spin .8s linear infinite; }
@keyframes glim-hud-spin { to { transform: rotate(360deg); } }
.glim-hud-aim { position: absolute; left: 50%; top: calc(50% + 26px); transform: translateX(-50%); white-space: nowrap; padding: 2px 9px; border-radius: 9px;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-size: 12px; opacity: 0; transition: opacity .15s; }
.glim-hud-aim.is-on { opacity: 1; }
.glim-hud-aim em { font-style: normal; color: #ffe2a6; }
.glim-hud-status { position: absolute; left: 50%; top: 14px; max-width: min(92%, 440px); transform: translate(-50%, -6px); padding: 7px 14px; border-radius: 12px;
  background: rgba(10, 16, 26, .72); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .22), 0 4px 18px rgba(0, 0, 0, .35); text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, .7); opacity: 0; transition: opacity .2s, transform .2s; -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-status.is-on { opacity: 1; transform: translate(-50%, 0); }
.glim-hud-bar { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; gap: 4px; padding: 5px; border-radius: 14px;
  background: rgba(10, 16, 26, .5); box-shadow: 0 0 0 .5px rgba(255, 255, 255, .2), 0 4px 16px rgba(0, 0, 0, .3); -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); }
.glim-hud-slot { position: relative; width: var(--slot); height: var(--slot); padding: 0; border: 0; border-radius: 9px; background: rgba(255, 255, 255, .07);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .16); color: inherit; font: inherit; pointer-events: none; touch-action: manipulation; transition: transform .12s, box-shadow .12s; }
.glim-hud.can-pick .glim-hud-slot { pointer-events: auto; cursor: pointer; }
.glim-hud-slot.is-active { transform: translateY(-3px); background: rgba(255, 255, 255, .2); box-shadow: inset 0 0 0 2px #fff, 0 0 0 1.5px rgba(0, 0, 0, .6), 0 0 14px rgba(255, 226, 166, .55); }
.glim-hud-swatch { position: absolute; inset: 22%; border-radius: 4px; background: var(--c); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .35);
  background-image: linear-gradient(160deg, rgba(255, 255, 255, .32), transparent 46%, rgba(0, 0, 0, .28)); }
.glim-hud-slot.is-empty .glim-hud-swatch { opacity: .32; }
.glim-hud-count { position: absolute; right: 3px; bottom: 1px; font-size: 11px; font-weight: 700; text-shadow: 0 0 2px #000, 0 1px 2px #000; }
.glim-hud-key { position: absolute; left: 4px; top: 2px; font-size: 9px; opacity: .7; text-shadow: 0 0 2px #000; }
.glim-hud-name { position: absolute; left: 50%; bottom: calc(var(--slot) + 26px); transform: translateX(-50%); padding: 2px 10px; border-radius: 9px; white-space: nowrap;
  background: rgba(10, 16, 26, .55); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); font-weight: 600; opacity: 0; transition: opacity .3s; }
.glim-hud-name.is-on { opacity: 1; transition: opacity .1s; }
@media (hover: none), (pointer: coarse) { .glim-hud-key { display: none; } }
@media (prefers-reduced-motion: reduce) { .glim-hud.is-pending .glim-hud-cross b { animation: none; } }
`);

const rgb = (c) => (Array.isArray(c) ? `rgb(${c[0]} ${c[1]} ${c[2]})` : 'transparent');

export function mountHud(root, { blocks, onSlot = null } = {}) {
  const def = (id) => blocks?.list?.[blocks.index?.[id]] || null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); return t; };
  let gone = false;
  let slots = [];
  let active = 0;
  let target = null;
  let statusTimer = 0;
  let nameTimer = 0;

  const ring = h('b');
  const cross = h('div.glim-hud-cross', { dataset: { mode: 'none' } }, h('i'), ring);
  const aim = h('div.glim-hud-aim', { 'aria-hidden': 'true' });
  const status = h('div.glim-hud-status', { role: 'status', 'aria-live': 'polite' });
  const bar = h('div.glim-hud-bar', { dataset: { glimUi: '' }, role: 'toolbar', 'aria-label': 'Schnellleiste' });
  const name = h('div.glim-hud-name', { 'aria-hidden': 'true' });
  const el = h('div.glim-hud', { class: typeof onSlot === 'function' ? 'can-pick' : '' }, cross, aim, status, name, bar);
  root.append(el);
  const pick = (e) => {
    const b = e.target.closest('.glim-hud-slot');
    if (!b || gone || typeof onSlot !== 'function') return;
    e.preventDefault();
    onSlot(Number(b.dataset.slot));
  };
  bar.addEventListener('click', pick);

  function drawTarget() {
    const marks = targetMarks(target);
    const mode = marks.length ? target.mode : 'none';
    cross.dataset.mode = mode;
    cross.dataset.cell = marks.length ? marks[0].pos.join(',') : '';
    if (!marks.length) { aim.classList.remove('is-on'); return; }
    let what;
    if (mode === 'break') what = def(target.blockId)?.name || '';
    else { const s = slots[active]; what = s && (s.count === null || s.count > 0) ? def(s.blockId)?.name || '' : 'kein Material'; }
    aim.replaceChildren(mode === 'break' ? 'Abbauen' : 'Setzen', what ? ' · ' : '', what ? h('em', what) : '');
    aim.classList.add('is-on');
  }
  function showName() {
    const s = slots[active];
    const d = s ? def(s.blockId) : null;
    clearTimeout(nameTimer);
    timers.delete(nameTimer);
    if (!d) { name.classList.remove('is-on'); return; }
    name.textContent = d.name;
    name.classList.add('is-on');
    nameTimer = later(() => name.classList.remove('is-on'), 1600);
  }

  return {
    setSlots(list = [], act = active) {
      if (gone) return;
      const before = slots[active]?.blockId;
      const moved = act !== active;
      slots = (list || []).slice(0, 9);
      active = Math.max(0, Math.min(8, act | 0));
      bar.replaceChildren(...Array.from({ length: Math.max(slots.length, 1) }, (_, i) => {
        const s = slots[i] || null;
        const d = s ? def(s.blockId) : null;
        const free = !!s && s.count === null;          // unbegrenzt: keine Zahl, nie leer
        const count = s ? s.count | 0 : 0;
        return h('button.glim-hud-slot', {
          type: 'button', tabIndex: -1, dataset: { slot: i, block: s?.blockId || '' },
          class: [i === active ? 'is-active' : '', !s || (!free && count <= 0) ? 'is-empty' : ''].filter(Boolean).join(' '),
          'aria-label': `${i + 1}: ${d ? (free ? d.name : `${d.name}, ${count}`) : 'leer'}`, 'aria-pressed': String(i === active),
        },
        h('span.glim-hud-key', String(i + 1)),
        d ? h('span.glim-hud-swatch', { style: { '--c': rgb(d.color) } }) : null,
        d && !free ? h('span.glim-hud-count', String(count)) : null);
      }));
      if (moved || before !== slots[active]?.blockId) showName();
      drawTarget();
    },
    setTarget(ziel) {
      if (gone) return;
      target = ziel && (ziel.mode === 'break' || ziel.mode === 'place') ? { ...ziel } : null;
      drawTarget();
    },
    setStatus(text) {
      if (gone) return;
      const msg = reasonText(text);
      clearTimeout(statusTimer);
      timers.delete(statusTimer);
      if (!msg) { status.classList.remove('is-on'); return; }
      status.textContent = msg;
      status.classList.add('is-on');
      statusTimer = later(() => status.classList.remove('is-on'), 3200);
    },
    setPending(on) {
      if (gone) return;
      el.classList.toggle('is-pending', !!on);
      el.setAttribute('aria-busy', on ? 'true' : 'false');
    },
    dispose() {
      if (gone) return;
      gone = true;
      for (const t of timers) clearTimeout(t);
      timers.clear();
      bar.removeEventListener('click', pick);
      el.remove();
    },
  };
}
