// input.js — Glimmertal: Maus, Tastatur und Touch in Absichten übersetzen. Eigentümer: Bedienung (U). Vertrag: technik.md 8.6.
//
// attachInput(surface, { onMove, onLook, onAction }, optionen?) → dispose
//   onMove({ right, forward, jump })   bei jeder Änderung; Achsen −1…1 relativ zum Blick (Diagonale auf Länge 1 begrenzt).
//                                      Fokusverlust setzt zurück und meldet einmal { right: 0, forward: 0, jump: false }.
//   onLook({ dyaw, dpitch })           Radiant; nach rechts schauen = negatives dyaw (8.1), nach oben = positives dpitch.
//   onAction(name, detail)             'break' · 'place' · 'slot' (detail = Platz 0…8) · 'camera' · 'menu' – je Betätigung genau einmal.
//   optionen = { touch: 'auto' | true | false   Touch-Flächen (auto: grobes Zeigegerät oder erste Berührung; true erzwingt, z. B. für Prüfungen)
//                lock: true                     Klick fängt den Mauszeiger ein; ohne Einfangen dreht Ziehen mit gedrückter Taste
//                menuOnUnlock: true             Verlust des eingefangenen Zeigers (Esc im Browser) meldet 'menu'
//                mouseSpeed, touchSpeed, slots: 9,
//                editor: false }                Baumeister (technik.md 8.8): zusätzlich onAction('undo' | 'redo' | 'mode') und
//                                               eine senkrechte Achse: onMove({ right, forward, jump, up }) mit up −1…1.
//                                               Ohne die Option bleibt alles wie oben (onMove ohne up).
//   dispose()            entfernt alle Lauscher und Elemente, gibt den Zeiger frei; mehrfach aufrufbar.
//   dispose.setSlot(n)   gleicht den aktiven Platz ab (Ausgang für das Mausrad), dispose.release() gibt den Zeiger ohne 'menu' frei,
//   dispose.touch        true, solange die Touch-Flächen angezeigt werden.
//
// Belegung: KEYS (unten). Elemente mit [data-glim-ui] (etwa die Schnellleiste des HUD) gehören nicht zur Spielfläche:
// Klicks und Berührungen dort lösen nichts aus. Maus läuft über Maus-Ereignisse, Touch über Pointer-Ereignisse der Touch-Ebene;
// aus Berührungen nachgereichte Maus-Ereignisse werden verworfen, damit nichts doppelt auslöst.
// Editorbelegung: EDITOR_KEYS (unten). Zurücknehmen/Wiederholen richten sich nach dem Zeichen der Taste (e.key), damit Strg/Cmd+Z
// auf QWERTZ und QWERTY dieselbe beschriftete Taste ist. Touch: eigene Flächen für Zurücknehmen, Wiederholen, Art, Hoch, Runter.

import { h, coarse } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';

/** Tastenbelegung nach physischer Taste (KeyboardEvent.code), gilt für QWERTZ und QWERTY gleich. */
export const KEYS = {
  move: { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] },
  jump: 'Space',
  slot: 'Digit1…Digit9, Numpad1…Numpad9, Mausrad',
  camera: 'KeyV',
  menu: 'Escape',
};

/** Zusätzliche Belegung mit der Option editor: true. */
export const EDITOR_KEYS = {
  undo: 'Strg/Cmd+Z',
  redo: 'Umschalt+Strg/Cmd+Z, Strg/Cmd+Y',
  mode: 'KeyB, bei eingefangenem Zeiger auch Tab',
  up: 'Space',
  down: 'ShiftLeft',
};

const MOUSE = 0.0025;        // rad je Pixel
const TOUCH = 0.0065;        // rad je CSS-Pixel Wischweg
const DRAG = 5;              // ab hier ist ein Druck ein Ziehen und keine Aktion
const STICK = 58;            // Radius des Steuerknüppels in Pixeln
const DEAD = 0.14;           // Totzone des Knüppels
const WHEEL_STEP = 120;      // Raddrehung je weiterem Platz innerhalb einer Bewegung
const TOUCH_GHOST = 900;     // ms: so lange nach einer Berührung gelten Maus-Ereignisse als nachgereicht

style('glimmer-input', `
.glim-input { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
.glim-touch { position: absolute; inset: 0; z-index: 4; touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent; container-type: size; --tb: clamp(62px, 13cqmin, 92px); }
.glim-touch-stick { position: absolute; width: ${STICK * 2}px; height: ${STICK * 2}px; margin: -${STICK}px 0 0 -${STICK}px; border-radius: 50%; pointer-events: none;
  border: 2px solid rgba(255, 255, 255, .55); background: rgba(12, 18, 28, .22); box-shadow: 0 0 0 1px rgba(0, 0, 0, .35), inset 0 0 0 1px rgba(0, 0, 0, .25);
  opacity: .38; transition: opacity .15s; left: clamp(90px, 17%, 220px); top: calc(100% - clamp(120px, 28%, 230px)); }
.glim-touch-stick.is-on { opacity: 1; transition: none; }
.glim-touch-knob { position: absolute; left: 50%; top: 50%; width: 52px; height: 52px; margin: -26px 0 0 -26px; border-radius: 50%;
  background: rgba(255, 255, 255, .78); box-shadow: 0 2px 8px rgba(0, 0, 0, .45), inset 0 0 0 1px rgba(0, 0, 0, .25); }
.glim-touch-btn { position: absolute; display: grid; place-items: center; align-content: center; gap: 2px; padding: 0; border-radius: 50%;
  width: var(--tb); height: var(--tb); border: 2px solid rgba(255, 255, 255, .7); color: #fff; font: 600 11px/1.1 system-ui, sans-serif; letter-spacing: .01em;
  background: rgba(14, 22, 34, .5); box-shadow: 0 2px 10px rgba(0, 0, 0, .4); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); touch-action: none;
  -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); transition: transform .08s, background .08s; }
.glim-touch-btn svg { width: calc(var(--tb) * .36); height: calc(var(--tb) * .36); fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round;
  filter: drop-shadow(0 1px 1.5px rgba(0, 0, 0, .7)); }
.glim-touch-btn.is-down { transform: scale(.92); background: rgba(255, 255, 255, .34); }
.glim-touch-btn[data-act="break"] { right: calc(var(--tb) * 1.32 + 18px); bottom: 22px; border-color: #ffb48a; }
.glim-touch-btn[data-act="place"] { right: 18px; bottom: calc(var(--tb) * 1.18 + 22px); border-color: #a6ec9a; }
.glim-touch-btn[data-act="jump"] { right: 18px; bottom: 22px; width: calc(var(--tb) * .9); height: calc(var(--tb) * .9); }
.glim-touch-btn.small { width: 46px; height: 46px; top: 12px; font-size: 0; }
.glim-touch-btn.small svg { width: 24px; height: 24px; }
.glim-touch-btn[data-act="menu"] { right: 12px; }
.glim-touch-btn[data-act="camera"] { right: 66px; }
.glim-touch-btn[data-act="up"] { right: 18px; bottom: 22px; width: calc(var(--tb) * .9); height: calc(var(--tb) * .9); }
.glim-touch-btn[data-act="down"] { right: calc(var(--tb) * 1.32 + 18px); bottom: calc(var(--tb) * 1.18 + 22px); width: calc(var(--tb) * .9); height: calc(var(--tb) * .9); }
.glim-touch-btn[data-act="mode"] { right: 120px; }
.glim-touch-btn[data-act="redo"] { right: 174px; }
.glim-touch-btn[data-act="undo"] { right: 228px; }
`);

const ICONS = {
  break: '<path d="M5 19 14 10"/><path d="M9.5 5.5c3-2 7-2 9.5.5-1.5-.4-3.6 0-5 1.2L17 10.3c1.2-1.4 1.6-3.5 1.2-5"/><path d="M12 8l4 4"/>',
  place: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  jump: '<path d="M6 14l6-6 6 6"/><path d="M6 19l6-6 6 6" opacity=".55"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
  menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  up: '<path d="M12 19V5"/><path d="M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14"/><path d="M6 13l6 6 6-6"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  mode: '<path d="M4 8h13l-3-3"/><path d="M20 16H7l3 3"/>',
};
const LABELS = { break: 'Abbauen', place: 'Setzen', jump: 'Springen', camera: 'Kamera wechseln', menu: 'Menü',
  up: 'Hoch', down: 'Runter', undo: 'Zurücknehmen', redo: 'Wiederholen', mode: 'Art wechseln' };
const HOLD = { jump: true, up: true, down: true };      // Touch-Flächen, die gehalten werden (Achse statt Aktion)

const editable = (t) => !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''));
const foreign = (t) => !!t?.closest?.('[data-glim-ui]');

export function attachInput(surface, { onMove = () => {}, onLook = () => {}, onAction = () => {} } = {}, optionen = {}) {
  const opt = { touch: 'auto', lock: true, menuOnUnlock: true, mouseSpeed: MOUSE, touchSpeed: TOUCH, slots: 9, editor: false, ...optionen };
  const editor = opt.editor === true;
  const win = surface.closest('.win');
  const offs = [];
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); offs.push(() => target.removeEventListener(type, fn, o)); };
  let gone = false;

  // ---------- Bewegung ----------
  const held = new Set();
  const stick = { id: null, x: 0, y: 0, right: 0, forward: 0 };
  const holds = { jump: 0, up: 0, down: 0 };       // gehaltene Touch-Flächen
  let last = editor ? { right: 0, forward: 0, jump: false, up: 0 } : { right: 0, forward: 0, jump: false };
  function axes() {
    let right = 0;
    let forward = 0;
    for (const code of held) { const a = KEYS.move[code]; if (a) { right += a[0]; forward += a[1]; } }
    right = Math.sign(right); forward = Math.sign(forward);
    const len = Math.hypot(right, forward);
    if (len > 1) { right /= len; forward /= len; }
    right = Math.max(-1, Math.min(1, right + stick.right));
    forward = Math.max(-1, Math.min(1, forward + stick.forward));
    if (!editor) return { right: right || 0, forward: forward || 0, jump: held.has(KEYS.jump) || holds.jump > 0 };
    // Editor: Leertaste bzw. „Hoch“ heben (und springen im Rundgang), Umschalt links bzw. „Runter“ senken
    const rise = held.has(KEYS.jump) || holds.up > 0;
    const sink = held.has('ShiftLeft') || holds.down > 0;
    return { right: right || 0, forward: forward || 0, jump: rise || holds.jump > 0, up: (rise ? 1 : 0) - (sink ? 1 : 0) };
  }
  function emitMove() {
    if (gone) return;
    const m = axes();
    if (m.right === last.right && m.forward === last.forward && m.jump === last.jump && m.up === last.up) return;
    last = m;
    onMove({ ...m });
  }
  const look = (dx, dy, s) => {
    if (gone || (!dx && !dy)) return;
    onLook({ dyaw: -dx * s || 0, dpitch: -dy * s || 0 });
  };

  // ---------- Aktionen ----------
  let slot = 0;
  let menuAt = -1e9;
  function fire(name, detail) {
    if (gone) return;
    if (name === 'menu') {
      const now = performance.now();
      if (now - menuAt < 400) return;          // Esc und Zeigerfreigabe gehören zu derselben Betätigung
      menuAt = now;
    }
    if (name === 'slot') slot = detail;
    onAction(name, detail);
  }
  const stepSlot = (dir) => fire('slot', (slot + dir + opt.slots) % opt.slots);

  /** Fokusverlust: alles Gehaltene loslassen und einmal Stillstand melden. */
  function reset() {
    held.clear();
    endStick();
    holds.jump = holds.up = holds.down = 0;
    looks.clear();
    for (const b of layer?.querySelectorAll('.is-down') || []) b.classList.remove('is-down');
    press = null;
    emitMove();
  }

  // ---------- Tastatur ----------
  const active = () => {
    if (gone) return false;
    if (win) return win.classList.contains('is-focused');
    const a = document.activeElement;
    return !a || a === document.body || a === document.documentElement || surface.contains(a);
  };
  on(window, 'keydown', (e) => {
    if (editor && (e.metaKey || e.ctrlKey) && !e.altKey && active() && !editable(e.target)) {
      // nach dem Zeichen der Taste: auf QWERTZ liegt Z dort, wo QWERTY Y hat
      const k = typeof e.key === 'string' && e.key.length === 1 ? e.key.toLowerCase() : e.code === 'KeyZ' ? 'z' : e.code === 'KeyY' ? 'y' : '';
      const act = k === 'z' ? (e.shiftKey ? 'redo' : 'undo') : k === 'y' && !e.shiftKey ? 'redo' : null;
      if (act) { e.preventDefault(); if (!e.repeat) fire(act); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || !active() || editable(e.target)) return;
    const code = e.code;
    // Editor: Leertaste, Eingabe und Tab auf einem Bedienelement (etwa der Werkzeugleiste) gehören dem Element
    if (editor && foreign(e.target) && (code === 'Space' || code === 'Enter' || code === 'NumpadEnter' || code === 'Tab')) return;
    if (KEYS.move[code] || code === KEYS.jump || (editor && code === 'ShiftLeft')) {
      e.preventDefault();
      if (!held.has(code)) { held.add(code); emitMove(); }
      return;
    }
    let act = null;
    if (/^(Digit|Numpad)[1-9]$/.test(code)) act = ['slot', Math.min(opt.slots, Number(code.slice(-1))) - 1];
    else if (code === KEYS.camera) act = ['camera'];
    else if (code === KEYS.menu) act = ['menu'];
    else if (editor && (code === 'KeyB' || (code === 'Tab' && locked()))) act = ['mode'];   // Tab nur eingefangen: sonst Fokuswechsel
    if (!act) return;
    e.preventDefault();
    if (!e.repeat) fire(...act);
  });
  on(window, 'keyup', (e) => { if (held.delete(e.code)) emitMove(); });     // Loslassen immer annehmen, auch ohne Fokus
  on(window, 'blur', reset);
  on(document, 'visibilitychange', () => { if (document.hidden) reset(); });
  on(surface, 'focusout', (e) => { if (e.relatedTarget && !surface.contains(e.relatedTarget)) reset(); });
  let watcher = null;
  if (win) {
    watcher = new MutationObserver(() => { if (!win.classList.contains('is-focused')) reset(); });
    watcher.observe(win, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- Maus ----------
  surface.classList.add('glim-input');
  let press = null;            // { button, x, y, moved }
  let lockState = 'none';      // none · pending · locked
  let lockTimer = 0;
  let deferred = null;         // Aktion eines Klicks, über den erst das Einfangen entscheidet
  let quiet = false;           // eigene Freigabe ohne 'menu'
  let touchAt = -1e9;
  const locked = () => document.pointerLockElement === surface;
  const ghost = (e) => e.sourceCapabilities?.firesTouchEvents || performance.now() - touchAt < TOUCH_GHOST;
  const nameOf = (button) => (button === 0 ? 'break' : 'place');

  let unlockAt = -1e9;
  function lockFailed() {
    clearTimeout(lockTimer);
    if (lockState !== 'pending') return;
    lockState = 'none';
    const d = deferred;
    deferred = null;
    // Ohne Einfangen zählt der Klick als Aktion – außer kurz nach einer Freigabe: Chrome verweigert das erneute Einfangen
    // etwa eine Sekunde lang, und dieser Klick sollte nur ins Spiel zurückführen, nicht abbauen.
    if (d && !resuming()) fire(d);
  }
  const resuming = () => opt.lock && performance.now() - unlockAt < 1500;
  function requestLock() {
    if (typeof surface.requestPointerLock !== 'function') return;
    lockState = 'pending';
    clearTimeout(lockTimer);
    lockTimer = setTimeout(lockFailed, 700);
    try {
      const r = surface.requestPointerLock();
      if (r && typeof r.catch === 'function') r.catch(lockFailed);
    } catch { lockFailed(); }
  }
  on(document, 'pointerlockchange', () => {
    if (gone) return;
    if (locked()) { lockState = 'locked'; deferred = null; clearTimeout(lockTimer); return; }
    if (lockState !== 'locked') return;
    lockState = 'none';
    unlockAt = performance.now();
    reset();
    if (opt.menuOnUnlock && !quiet) fire('menu');
    quiet = false;
  });
  on(document, 'pointerlockerror', lockFailed);

  on(surface, 'mousedown', (e) => {
    if (ghost(e) || foreign(e.target) || e.target.closest?.('.glim-touch-btn')) return;
    if (e.button !== 0 && e.button !== 2) return;
    if (locked()) { e.preventDefault(); fire(nameOf(e.button)); return; }
    const a = document.activeElement;
    if (editable(a) && !surface.contains(a)) a.blur();     // Tasten sollen wieder bei der Spielfläche landen
    press = { button: e.button, x: e.clientX, y: e.clientY, moved: false };
    if (e.button === 0 && opt.lock) requestLock();
  });
  on(window, 'mousemove', (e) => {
    if (ghost(e)) return;
    if (locked()) { look(clampMove(e.movementX), clampMove(e.movementY), opt.mouseSpeed); return; }
    if (!press) return;
    if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG) return;
    if (!press.moved) { press.moved = true; look(e.clientX - press.x, e.clientY - press.y, opt.mouseSpeed); return; }
    look(e.movementX, e.movementY, opt.mouseSpeed);
  });
  on(window, 'mouseup', (e) => {
    if (!press || e.button !== press.button) return;
    const p = press;
    press = null;
    if (p.moved || locked() || ghost(e)) return;             // gezogen oder eben eingefangen: keine Aktion
    if (p.button === 0 && lockState === 'pending') { deferred = nameOf(0); return; }
    if (p.button === 0 && resuming()) return;
    fire(nameOf(p.button));
  });
  on(surface, 'contextmenu', (e) => e.preventDefault());
  let wheelAt = -1e9;
  let wheelSum = 0;
  on(surface, 'wheel', (e) => {
    if (foreign(e.target)) return;
    e.preventDefault();
    const d = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    if (!d) return;
    const fresh = e.timeStamp - wheelAt > 200 || Math.sign(d) !== Math.sign(wheelSum || d);
    wheelAt = e.timeStamp;
    if (fresh) { wheelSum = 0; stepSlot(Math.sign(d)); return; }      // eine Raste oder der Anfang einer Wischbewegung
    wheelSum += d;
    if (Math.abs(wheelSum) >= WHEEL_STEP) { wheelSum = 0; stepSlot(Math.sign(d)); }
  }, { passive: false });

  // ---------- Touch ----------
  let layer = null;
  let stickEl = null;
  let knob = null;
  const looks = new Map();     // pointerId → [x, y]
  const rel = (e) => { const r = layer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r]; };

  function endStick() {
    stick.id = null;
    stick.right = 0;
    stick.forward = 0;
    stickEl?.classList.remove('is-on');
    stickEl?.style.removeProperty('left');
    stickEl?.style.removeProperty('top');
    if (knob) knob.style.transform = '';
  }
  function moveStick(e) {
    const [x, y] = rel(e);
    const dx = x - stick.x;
    const dy = y - stick.y;
    const len = Math.hypot(dx, dy);
    const k = len > STICK ? STICK / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    const mag = Math.min(1, len / STICK);
    const s = mag <= DEAD ? 0 : (mag - DEAD) / (1 - DEAD) / (len || 1);
    stick.right = Math.round(dx * s * 1000) / 1000;
    stick.forward = Math.round(-dy * s * 1000) / 1000;
    emitMove();
  }
  function button(act, sym) {
    return h('button.glim-touch-btn', { type: 'button', tabIndex: -1, dataset: { act }, 'aria-label': LABELS[act], class: sym ? 'small' : '' },
      h('span', { html: `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[act]}</svg>`, style: { display: 'contents' } }),
      sym ? null : h('span', LABELS[act]));
  }
  function showTouch() {
    if (layer || gone) return;
    if (getComputedStyle(surface).position === 'static') { surface.style.position = 'relative'; surface.dataset.glimPos = '1'; }
    knob = h('div.glim-touch-knob');
    stickEl = h('div.glim-touch-stick', knob);
    layer = h('div.glim-touch', { dataset: { glimTouch: '' } }, stickEl, button('break'), button('place'),
      ...(editor ? [button('up'), button('down'), button('undo', true), button('redo', true), button('mode', true)] : [button('jump')]),
      button('camera', true), button('menu', true));
    surface.append(layer);
    const lon = (type, fn, o) => on(layer, type, fn, o);
    lon('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;                 // Maus läuft über die Maus-Ereignisse der Fläche
      touchAt = performance.now();
      e.preventDefault();
      const btn = e.target.closest?.('.glim-touch-btn');
      try { (btn || layer).setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
      if (btn) {
        btn.classList.add('is-down');
        btn._pid = e.pointerId;
        const act = btn.dataset.act;
        if (HOLD[act]) { holds[act] += 1; emitMove(); } else fire(act);
        return;
      }
      const [x, y, r] = rel(e);
      if (x < r.width / 2) {
        if (stick.id != null) return;
        stick.id = e.pointerId;
        stick.x = x;
        stick.y = y;
        stickEl.style.left = `${x}px`;
        stickEl.style.top = `${y}px`;
        stickEl.classList.add('is-on');
        knob.style.transform = '';
      } else looks.set(e.pointerId, [e.clientX, e.clientY]);
    });
    lon('pointermove', (e) => {
      if (e.pointerType === 'mouse') return;
      touchAt = performance.now();
      if (e.pointerId === stick.id) { moveStick(e); return; }
      const p = looks.get(e.pointerId);
      if (!p) return;
      look(e.clientX - p[0], e.clientY - p[1], opt.touchSpeed);
      p[0] = e.clientX;
      p[1] = e.clientY;
    });
    const up = (e) => {
      if (e.pointerType === 'mouse') return;
      touchAt = performance.now();
      if (e.type === 'pointercancel') { reset(); return; }  // abgebrochene Berührung: wie Fokusverlust
      for (const b of layer.querySelectorAll('.glim-touch-btn.is-down')) {
        if (b._pid !== e.pointerId) continue;
        b.classList.remove('is-down');
        const act = b.dataset.act;
        if (HOLD[act]) { holds[act] = Math.max(0, holds[act] - 1); emitMove(); }
      }
      if (e.pointerId === stick.id) { endStick(); emitMove(); }
      looks.delete(e.pointerId);
    };
    lon('pointerup', up);
    lon('pointercancel', up);
    lon('lostpointercapture', (e) => { if (e.pointerId === stick.id || looks.has(e.pointerId)) up({ ...e, type: 'pointerup', pointerType: e.pointerType, pointerId: e.pointerId }); });
    lon('touchstart', (e) => e.preventDefault(), { passive: false });   // keine Lupe, kein Doppeltipp-Zoom, keine Maus-Nachzügler
    lon('contextmenu', (e) => e.preventDefault());
  }
  if (opt.touch === true || (opt.touch === 'auto' && coarse.matches)) showTouch();
  if (opt.touch === 'auto') on(surface, 'pointerdown', (e) => { if (e.pointerType === 'touch' && !foreign(e.target)) showTouch(); });

  function dispose() {
    if (gone) return;
    reset();
    gone = true;
    clearTimeout(lockTimer);
    watcher?.disconnect();
    for (const off of offs.splice(0)) off();
    if (locked()) { quiet = true; document.exitPointerLock(); }
    layer?.remove();
    layer = stickEl = knob = null;
    surface.classList.remove('glim-input');
    if (surface.dataset.glimPos) { surface.style.removeProperty('position'); delete surface.dataset.glimPos; }
  }
  dispose.setSlot = (n) => { if (Number.isInteger(n) && n >= 0 && n < opt.slots) slot = n; };
  dispose.release = () => { if (!gone && locked()) { quiet = true; document.exitPointerLock(); } };
  Object.defineProperty(dispose, 'touch', { get: () => !!layer });
  return dispose;
}

const clampMove = (v) => Math.max(-300, Math.min(300, v || 0));
