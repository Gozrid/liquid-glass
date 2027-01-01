// controls.js — Glimmertal: alle Texte zur Bedienung aus einer Quelle, je für Tastatur und Touch. Eigentümer: Bedienung (U).
// Vertrag: technik.md 9.10 (Steuerung und Hinweise, Korrekturen B4).
//
// Rein (keine Elemente, kein Speicher):
//   TEACH       die sechs Hinweise beim ersten Spielen [{ id, key, touch }], TEACH_END der Schluss. **fett** hebt Taste oder Fläche hervor.
//   NEWS        Hinweise, wenn etwas Neues kommt { ghost, tauchen }, {Name} steht für die andere
//   GIFTS       Satz je Gabe mit ihrer Bedienung (G7) · giftText(id, touch) setzt Taste oder Fläche ein · giftUse(id, touch) nur die Bedienung
//               spillText(touch) wie man eine überlaufende Quelle fortnimmt (G5)
//   HAND        Was „Setzen“ und „Abbauen“ mit einer Gabe in der Hand tun (B24) · handText(id, touch) setzt Tasten oder Flächen ein
//   giftView({ gift, form, corner, freeform, touch }) → Ansicht für hud.setGift | null   form: Formstab an, corner: seine erste Ecke steht,
//               freeform: Ansicht aus freeformView()
//   ROWS        Zeilen der Seite „Steuerung“ [{ acts: [Auslöser aus KEYS…], name, key, touch, needs? }], needs: Gabe, ohne die „später“ dabeisteht
//   createTeacher({ saved, save(stand), show(hinweis | null), without? }) → Ablauf der Hinweise:
//     did(id)                 die Handlung eines Hinweises ist getan: laufen · springen · bauen · benutzen · inventar · tagebuch
//     me(pos, yaw)            je Bild Ort und Blick der eigenen Figur, daraus wird „laufen“
//     news(id, name?)         etwas Neues, jedes höchstens einmal je Gerät. Verdeckt wartet es, bis der Kasten wieder zu sehen ist.
//     frame(dt, { visible, touch })   Zeit läuft nur, solange der Kasten zu sehen ist
//     stop()                  „Hinweise aus“: nie wieder auf diesem Gerät
//     knows(id) · learn(id)   was nur dasteht, bis es einmal geklappt hat (KNOWN: 'tisch', gemeinsames Essen), gemerkt in seen
//     state()                 Kopie des Stands { v: 1, step, seen, off }
//     without: Kennungen, die es in dieser Welt nicht gibt. Was schon getan ist, bevor sein Hinweis dran war, wird übersprungen.
//   HELP_KEY    Ablage je Gerät: 'glimmer.hilfe' = { v: 1, step, seen: [], off }
// deviceOf(surface | null) → { touch, both }   welche Fassung gilt und ob das Gerät beides kann
// mountControls(root, { touch, both, has?(gabe), onClose }) → close()   die Seite „Steuerung“ als Tafel über root. Esc, „×“, „Fertig“ und ein
//   Tipp daneben schließen und melden onClose(), close() schließt ohne Meldung.
//   [data-glim-ui][data-view="controls"] data-device = 'key' | 'touch', Zeilen [data-row], Knöpfe data-act device (mit data-id) · close · done

import { h, coarse } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { patch } from './patch.js';
import { arrowFocus, controlText, panelKeys, touchOn, trapTab } from './hud.js';

export const HELP_KEY = 'glimmer.hilfe';
export const TEACH = Object.freeze([
  { id: 'laufen', key: 'Klick ins Bild und schau dich mit der Maus um. Mit **W A S D** läufst du.', touch: 'Zieh links im Bild zum Laufen und rechts zum Umsehen.' },
  { id: 'springen', key: '**Leertaste** springt.', touch: '**Springen** liegt rechts unten.' },
  { id: 'bauen', key: '**Linksklick** baut ab, **Rechtsklick** setzt. Mit **1** bis **9** wählst du, was du in der Hand hast.',
    touch: '**Abbauen** und **Setzen** liegen rechts. Tipp unten auf die Leiste, um zu wählen, was du in der Hand hast.' },
  { id: 'benutzen', key: '**Q** benutzt, was du ansiehst: Leute, Felder, Truhen.', touch: '**Benutzen** wirkt auf das, was du ansiehst: Leute, Felder, Truhen.' },
  { id: 'inventar', key: '**E** öffnet dein Inventar.', touch: '**Inventar** liegt links unten.' },
  { id: 'tagebuch', key: '**J** öffnet das Tagebuch. Dort steht, wie eure Geschichte weitergeht.', touch: '**Tagebuch** liegt oben links. Dort steht, wie eure Geschichte weitergeht.' },
]);
export const TEACH_END = Object.freeze({ id: 'schluss', key: 'Alle Tasten stehen im Menü unter „Steuerung“. Das Menü öffnet **Esc**.',
  touch: 'Alles Weitere steht im Menü oben rechts unter „Steuerung“.' });
export const NEWS = Object.freeze({
  ghost: { key: '{Name} schlägt dir etwas zum Bauen vor. **R** nimmt es an.', touch: '{Name} schlägt dir etwas zum Bauen vor. **Annehmen** setzt es.' },
  tauchen: { key: 'Halte die **Leertaste** gedrückt, um aufzutauchen.', touch: 'Halte **Springen** gedrückt, um aufzutauchen.' },   // W1: zum ersten Mal unter Wasser
});
/** Was ein Hinweis nur verrät, bis es einmal geklappt hat (H22): learn(id) merkt es sich neben den Neuigkeiten in seen. */
export const KNOWN = Object.freeze(['tisch']);
/** Was eine Gabe tut und wie man sie bedient (Korrekturen G7): gleich als Meldung und auf der Karte am Ende des Kapitels. */
export const GIFTS = Object.freeze({
  thread: 'Ihr habt den Glimmerfaden. {Faden} spannt ihn auf die Stelle, die du ansiehst.',
  formstab: 'Ihr habt den Formstab. Im Tagebuch unter Gaben benutzen: Er setzt ganze Linien und Flächen.',
  wasserform: 'Ihr habt die Wasserform. Im Tagebuch unter Gaben benutzen: Setzen legt eine Quelle, Abbauen nimmt sie fort.',
  steinruf: 'Ihr habt den Steinruf. Im Tagebuch unter Gaben benutzen: Setzen hebt den Boden, Abbauen senkt ihn.',
  lichtsaat: 'Ihr habt die Lichtsaat. Im Tagebuch unter Gaben benutzen: Auf Gras oder Erde gepflanzt, hält sie Schatten fern.',
  freiform: 'Ihr könnt frei formen. Im Tagebuch unter Gaben benutzen: zwei Ecken wählen, dann kopieren, drehen, spiegeln.',
});
/** Bedienung der Gabe in der Hand, für die Zeile unter „Tagebuch“ (Korrekturen B24, B27). */
export const HAND = Object.freeze({
  formstab: '{Setzen} setzt die erste Ecke · {Abbauen} baut ab',
  'formstab.ecke': 'Zweite Ecke setzen mit {Setzen} · {Abbauen} verwirft die erste',
  wasserform: '{Setzen} setzt eine Quelle · {Abbauen} nimmt sie fort',
  steinruf: '{Setzen} hebt · {Abbauen} senkt',
  lichtsaat: '{Setzen} pflanzt auf Gras oder Erde · {Abbauen} nimmt sie auf',
  'freiform.copy': '{Setzen} wählt eine Ecke · {Abbauen} verwirft die Auswahl',
  'freiform.place': '{Setzen} setzt das Bauwerk · {Abbauen} wählt neue Ecken',
});
const GIFT_NAME = { formstab: 'Formstab', wasserform: 'Wasserform', steinruf: 'Steinruf', lichtsaat: 'Lichtsaat', freiform: 'Freies Formen' };
export const handText = (id, touch) => (HAND[id] ?? '').replace('{Setzen}', controlText('place', touch)).replace('{Abbauen}', controlText('break', touch));
export function giftView({ gift = null, form = false, corner = false, freeform = null, touch = false } = {}) {
  const id = form ? 'formstab' : gift;
  if (!Object.hasOwn(GIFT_NAME, id ?? '')) return null;
  const now = id === 'freiform' ? `freiform.${freeform?.mode ?? 'copy'}` : corner && form ? 'formstab.ecke' : id;
  return { ...(id === 'freiform' ? freeform : null), gift: id, title: GIFT_NAME[id], keys: handText(now, touch) };
}
/** Nur die Bedienung, ohne „Ihr habt …“: für die Schrittanzeige, solange der Schritt probe die neue Gabe braucht (G5). Eine Quelle auf
 *  ebenem Boden flutet Beete und Haustür, darum schickt die Wasserform zuerst zum Graben. */
const TRY = Object.freeze({
  wasserform: 'Grabt neben dem Beet ein Loch. Dann im Tagebuch unter Gaben benutzen: Setzen legt die Quelle hinein.',
});
export const giftUse = (id, touch) => TRY[id] ?? giftText(id, touch).replace(/^[^.]*\. /, '');
/** Steht in der Schrittanzeige, solange eine selbst gesetzte Quelle überläuft (hof.js · spillOf). */
export const spillText = (touch) => `Eure Quelle läuft über. Nehmt sie fort: Wasserform benutzen (Tagebuch, Gaben), auf die Quelle zielen, ${controlText('break', touch)}.`;
export const giftText = (id, touch) => (GIFTS[id] ?? '').replace('{Faden}', controlText('thread', touch));
export const ROWS = Object.freeze([
  { acts: ['move'], name: 'Laufen', key: 'W A S D oder Pfeiltasten', touch: 'links ziehen' },
  { acts: [], name: 'Umsehen', key: 'Maus, nach einem Klick ins Bild', touch: 'rechts ziehen' },
  { acts: ['jump'], name: 'Springen, im Wasser auftauchen', key: 'Leertaste', touch: 'Springen' },
  { acts: [], name: 'Abbauen und schlagen', key: 'Linksklick', touch: 'Abbauen' },
  { acts: [], name: 'Setzen', key: 'Rechtsklick', touch: 'Setzen' },
  { acts: ['slot'], name: 'Gegenstand wählen', key: '1 bis 9 oder Mausrad', touch: 'auf die Leiste tippen' },
  { acts: ['use'], name: 'Benutzen, ansprechen, öffnen', key: 'Q', touch: 'Benutzen' },
  { acts: ['inventory'], name: 'Inventar', key: 'E', touch: 'Inventar' },
  { acts: ['craft'], name: 'Von Hand herstellen', key: 'C', touch: 'im Inventar' },
  { acts: ['journal'], name: 'Tagebuch und Karte', key: 'J', touch: 'Tagebuch' },
  { acts: ['thread'], name: 'Glimmerfaden halten und lösen, der anderen aufhelfen', key: 'T', touch: 'Faden', needs: 'thread' },
  { acts: ['suggest'], name: 'Bauvorschläge zeigen statt bauen', key: 'F', touch: 'Vorschlag' },
  { acts: ['accept'], name: 'Vorschlag annehmen', key: 'R', touch: 'Annehmen' },
  { acts: ['gesture'], name: 'Geste zeigen', key: 'G', touch: 'Geste' },
  { acts: ['camera'], name: 'Ansicht wechseln', key: 'V', touch: 'Kamera' },
  { acts: ['photo'], name: 'Foto', key: 'P', touch: 'Menü, „Foto aufnehmen“' },
  { acts: ['menu'], name: 'Menü', key: 'Esc', touch: 'oben rechts' },
]);

// ---------- Ablauf der Hinweise (rein) ----------
export const TEACH_TIME = Object.freeze({ wait: 45, done: 1, end: 8, news: 12 });     // Sekunden
const WALK = 3;                        // Blöcke
const TURN = Math.PI / 6;              // 30 Grad
const STRIDE = 2;                      // Blöcke in einem Bild: mehr ist ein Ortswechsel und kein Schritt
const END = TEACH.length;              // step: 0 bis 5 die Hinweise, 6 der Schluss, 7 fertig

export function createTeacher({ saved = null, save = () => {}, show = () => {}, without = [] } = {}) {
  const step0 = Number.isInteger(saved?.step) ? Math.max(0, Math.min(END + 1, saved.step)) : 0;
  const s = { v: 1, step: step0, seen: (Array.isArray(saved?.seen) ? saved.seen : []).filter((id) => Object.hasOwn(NEWS, id) || KNOWN.includes(id)), off: saved?.off === true };
  const done = new Set();
  const queue = [];                    // Neues, das wartet oder gerade zu sehen ist [{ id, name, left }]
  let time = 0, after = 0, begun = false, walked = 0, turned = 0, last = null;
  const state = () => ({ ...s, seen: [...s.seen] });
  const keep = () => save(state());
  const text = (entry, touch, name = '') => entry[touch ? 'touch' : 'key'].replace('{Name}', name || 'Die andere');
  function advance() { s.step += 1; time = after = 0; begun = false; keep(); }
  return {
    state,
    did(id) { done.add(id); },
    knows: (id) => s.seen.includes(id),
    learn(id) { if (KNOWN.includes(id) && !s.seen.includes(id)) { s.seen.push(id); keep(); } },
    me(pos, yaw) {
      if (done.has('laufen')) return;
      if (last) {
        const d = Math.hypot(pos[0] - last.pos[0], pos[2] - last.pos[2]);
        if (d < STRIDE) walked += d;
        turned += Math.abs(Math.atan2(Math.sin(yaw - last.yaw), Math.cos(yaw - last.yaw)));
      }
      last = { pos: [...pos], yaw };
      if (walked >= WALK && turned >= TURN) done.add('laufen');
    },
    news(id, name = '') {
      if (s.off || s.seen.includes(id) || queue.some((n) => n.id === id)) return;
      queue.push({ id, name, left: TEACH_TIME.news });
    },
    frame(dt, { visible = true, touch = false } = {}) {
      if (s.off || !visible) { show(null); return; }
      if (queue.length) {
        const n = queue[0];
        if (!s.seen.includes(n.id)) { s.seen.push(n.id); keep(); }
        n.left -= dt;
        if (n.left > 0) { show({ id: n.id, text: text(NEWS[n.id], touch, n.name), done: false }); return; }
        queue.shift();
      }
      while (s.step < END && !begun && (done.has(TEACH[s.step].id) || without.includes(TEACH[s.step].id))) advance();
      if (s.step > END) { show(null); return; }
      begun = true;
      const entry = s.step === END ? TEACH_END : TEACH[s.step];
      const ok = s.step < END && done.has(entry.id);
      if (ok) after += dt; else time += dt;
      if (ok ? after >= TEACH_TIME.done : time >= (s.step === END ? TEACH_TIME.end : TEACH_TIME.wait)) { advance(); return; }
      show({ id: entry.id, text: text(entry, touch), done: ok });
    },
    stop() { if (s.off) return; s.off = true; queue.length = 0; keep(); show(null); },
  };
}

// ---------- Seite „Steuerung“ ----------
export function deviceOf(surface = null) {
  const touch = surface ? touchOn(surface) : coarse.matches;
  const any = (q) => matchMedia(`(any-pointer: ${q})`).matches;
  return { touch, both: any('fine') && (touch || any('coarse')) };
}

style('glimmer-controls', `
.glim .glim-controls { z-index: 12; }
.glim-controls dl { margin: 0; display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr); font-size: 14px; line-height: 1.35; }
.glim-controls dl > div { display: contents; }
.glim-controls :is(dt, dd) { margin: 0; padding: 6px 10px; overflow-wrap: break-word; border-bottom: 1px solid rgba(255, 232, 180, .16); }
.glim-controls dd { font-weight: 700; color: #ffe3af; }
.glim-controls dt small { margin-left: 6px; padding: 1px 6px; font-size: 12px; font-weight: 600; white-space: nowrap; color: #2e281b; background: #ddba7b; }
@container (max-width: 520px) { .glim-controls dl { font-size: 13.5px; } .glim-controls :is(dt, dd) { padding: 6px; } }
`);

export function mountControls(root, { touch = false, both = false, has = () => true, onClose = () => {} } = {}) {
  let device = touch ? 'touch' : 'key';
  let gone = false;
  const body = h('div.glim-pan-body', { dataset: { key: 'body' } });
  const tabs = both ? h('div.glim-pan-tabs', { role: 'tablist', 'aria-label': 'Gerät' }) : null;
  const box = h('div.glim-pan-box', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Steuerung' },
    h('div.glim-pan-head', h('h2', 'Steuerung'), h('button', { type: 'button', dataset: { act: 'close' }, 'aria-label': 'Schließen' }, '×')),
    tabs, body, h('div.glim-pan-foot', h('button', { type: 'button', dataset: { act: 'done' } }, 'Fertig')));
  const el = h('div.glim-pan.glim-controls', { dataset: { glimUi: '', view: 'controls', open: 'true', device } }, box);
  function draw() {
    el.dataset.device = device;
    if (tabs) patch(tabs, [['key', 'Tastatur'], ['touch', 'Touch']].map(([id, name]) => h('button', { type: 'button', role: 'tab', dataset: { act: 'device', id }, 'aria-selected': String(id === device) }, name)));
    patch(body, h('dl', ROWS.map((row) => h('div', { dataset: { row: row.acts[0] ?? '', key: row.name } },
      h('dt', row.name, row.needs && !has(row.needs) ? h('small', 'später') : null), h('dd', row[device])))));
  }
  function close() {
    if (gone) return false;
    gone = true;
    release();
    el.remove();
    return true;
  }
  const leave = () => { if (close()) onClose(); };
  el.addEventListener('click', (e) => {
    if (e.target === el) { leave(); return; }
    const b = e.target.closest('button');
    if (b?.dataset.act === 'device') { device = b.dataset.id; draw(); } else if (b) leave();
  });
  draw();
  root.append(el);
  const release = panelKeys(el, (e) => {
    if (e.key === 'Escape') { if (!e.repeat) leave(); return true; }
    if (e.key === 'Tab') return trapTab(box, e);
    const down = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const roll = body.scrollHeight > body.clientHeight ? body : box;                // bei wenig Höhe rollt die ganze Tafel
    if (down && roll.scrollHeight > roll.clientHeight) { roll.scrollTop += down * 48; return true; }
    return arrowFocus(box, e.key);
  });
  box.querySelector('[data-act="done"]').focus({ preventScroll: true });
  return close;
}
