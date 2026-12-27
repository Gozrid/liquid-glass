// lobby.js — Glimmertal: Einladung, Antwort und Verbindungszustand. Eigentümer: N.
//
// mountLobby(root, { peer, role, onConnected, onBack, notice, unsaved }) → dispose
//   role 'host': Einladung erzeugen (sofort beim Öffnen), Code zeigen, kopieren oder teilen, Antwortcode einfügen, verbinden.
//   role 'guest': Einladungscode einfügen, Antwortcode zeigen, kopieren oder teilen, auf die Gastgeberin warten.
//   Unter dem eigenen Code steht die Restzeit (data-until), solange er gilt. Findet das Gerät keinen Weg ins Internet, steht dort
//   eine Warnung (data-reach). Ab dem zweiten gescheiterten Aufbau in derselben Lobby rät die Meldung, was am Anschluss hilft.
//   onConnected(peer) sobald beide Kanäle offen sind. onBack() führt zurück ins Startmenü. dispose() lässt den Peer offen.
// Zusätze (im Übergabebericht genannt):
//   notice = Grund aus sync.onPause ({ reason, update, … }) oder { message } – die Lobby öffnet dann mit dieser Meldung samt
//   „Neue Einladung“ (Gast: „Neuen Code einfügen“) und erzeugt keine Einladung von selbst. dispose.notice(info) zeigt eine solche Meldung nachträglich.
//   unsaved: true  Das Gerät hat keinen dauerhaften Speicher: ein Satz dazu steht über den Schritten (data-unsaved).
//   describePause(info, role) → verständlicher Text zu einem Grund aus sync.onPause (auch diverged und Stille).
// Zustand für Prüfungen am Wurzelelement: data-state = idle · preparing · waiting · connecting · open · error,
// data-error = Fehlercode der letzten Meldung. Textfelder data-field="invite" | "answer", Knöpfe data-act.
//
// mountChoice(root, { role, mine, theirs, mineInfo?, theirsInfo?, picked, agreed?, name?, chapters?, onPick(pick), onBack }) → { update(info), dispose }
//   Wahl bei auseinandergelaufenen Ständen (technik.md 9.9). mine/theirs sind die Köpfe aus sync.onChoice, picked =
//   { mine, theirs } mit 'host' | 'guest' | null, name der Weltname, mineInfo/theirsInfo = { savedAt, day, chapter } (S10),
//   chapters = { id: { name } } für den Namen des Kapitels. update(info) nimmt jedes weitere
//   onChoice entgegen. onPick('host' | 'guest') geht an sync.choose. Fläche mit data-view="choice", data-state="choice",
//   data-picked (eigene Wahl), data-their-pick, data-agreed="1" nach der Einigung. Knöpfe data-act="pick-host" | "pick-guest"
//   | "back". Eine Karte je Stand (data-side="host" | "guest") nennt, wessen Stand es ist, Name, Spieltag, Kapitel und
//   Speicherzeit und wer ihn gewählt hat. Die höhere Revision trägt „Hier wurde mehr gespielt“ (data-more), nicht die spätere Uhr:
//   Die Zeit kommt vom jeweiligen Gerät. Der nicht gewählte Stand bleibt auf dem Gerät, das ihn hatte, als Kopie in der Weltliste erhalten.

import { h } from '../../../../../core/util.js';
import { style } from '../../../../kit.js';
import { peekCode } from '../net/invite.js';
import { calendarOf } from '../sim/clock.js';
import { dateText, stampText } from './hud.js';

style('glimmer-lobby', `
.glim-lobby { display: flex; justify-content: center; flex: 1; min-height: 0; overflow: auto; padding: 22px 18px 28px; color: #f6f1e4;
  background: radial-gradient(70% 40% at 50% 0%, rgba(255, 214, 130, .22), transparent 70%), linear-gradient(180deg, #14233a 0%, #1b3344 55%, #1d3f3a 100%); }
.glim-lobby-box { display: flex; flex-direction: column; gap: 14px; width: min(560px, 100%); }
.glim-lobby-head { display: flex; align-items: center; gap: 10px; }
.glim-lobby-head h2 { margin: 0; flex: 1; font-size: 24px; font-weight: 700; }
.glim-lobby button { min-height: 48px; padding: 10px 18px; border: .5px solid rgba(255, 232, 180, .32); border-radius: 14px; background: rgba(255, 244, 214, .12);
  color: inherit; font: inherit; font-size: 16px; font-weight: 600; touch-action: manipulation; transition: background .2s, transform .15s; }
.glim-lobby button:not(:disabled):hover { background: rgba(255, 244, 214, .22); }
.glim-lobby button:not(:disabled):active { transform: scale(.98); }
.glim-lobby button:disabled { opacity: .45; }
.glim-lobby button:focus-visible, .glim-lobby textarea:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
.glim-lobby button.main { background: #f3c76b; color: #1b2a36; border-color: #f3c76b; }
.glim-lobby button.main:not(:disabled):hover { background: #ffd98a; }
.glim-lobby-status { display: flex; align-items: center; gap: 10px; margin: 0; padding: 12px 14px; border-radius: 14px; background: rgba(0, 0, 0, .22); font-size: 15px; line-height: 1.4; }
.glim-lobby-status i { flex: none; width: 12px; height: 12px; border-radius: 50%; background: #9fb3c0; }
.glim-lobby[data-state="waiting"] .glim-lobby-status i, .glim-lobby[data-state="preparing"] .glim-lobby-status i { background: #f3c76b; animation: glim-pulse 1.4s ease-in-out infinite; }
.glim-lobby[data-state="connecting"] .glim-lobby-status i { background: #7cc6ff; animation: glim-pulse .8s ease-in-out infinite; }
.glim-lobby[data-state="open"] .glim-lobby-status i { background: #6fdc9a; }
.glim-lobby[data-state="error"] .glim-lobby-status i { background: #ff8a7a; }
@keyframes glim-pulse { 50% { opacity: .35; } }
.glim-lobby-alert { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 14px; border: .5px solid rgba(255, 150, 130, .55); background: rgba(120, 30, 20, .38); }
.glim-lobby-alert p { margin: 0; font-size: 15px; line-height: 1.45; }
.glim-lobby-alert button { align-self: flex-start; }
.glim-lobby-step { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 16px; background: rgba(255, 244, 214, .07); }
.glim-lobby-step[hidden], .glim-lobby-alert[hidden] { display: none; }
.glim-lobby-step label { font-size: 15px; font-weight: 600; }
.glim-lobby-step small { font-size: 13px; color: rgba(246, 241, 228, .7); }
.glim-lobby textarea { width: 100%; min-height: 92px; box-sizing: border-box; padding: 10px 12px; resize: vertical; border: .5px solid rgba(255, 232, 180, .3); border-radius: 12px;
  background: rgba(0, 0, 0, .28); color: #fdf8ea; font: 16px/1.35 ui-monospace, SFMono-Regular, Menlo, monospace; word-break: break-all; }
.glim-lobby textarea[readonly] { color: #ffe2a6; }
.glim-lobby-reach { margin: 0; padding: 10px 12px; border-radius: 12px; border: .5px solid rgba(243, 199, 107, .55); background: rgba(243, 199, 107, .14); font-size: 14px; line-height: 1.45; }
.glim-lobby-row { display: flex; flex-wrap: wrap; gap: 8px; }
.glim-lobby-row button { flex: 1 1 140px; }
.glim-lobby-intro { margin: 0; font-size: 15px; line-height: 1.45; color: rgba(246, 241, 228, .88); }
.glim-choice-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.glim-choice-card { display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 16px; border: 1.5px solid rgba(255, 232, 180, .16); background: rgba(255, 244, 214, .07); }
.glim-choice-card[data-mine-pick="1"] { border-color: #f3c76b; background: rgba(243, 199, 107, .14); }
.glim-choice-card h3 { margin: 0; font-size: 16px; font-weight: 700; }
.glim-choice-card p { margin: 0; font-size: 14px; line-height: 1.4; color: rgba(246, 241, 228, .8); }
.glim-choice-detail { display: grid; gap: 3px; }
.glim-choice-detail p:first-child { text-wrap: balance; font-size: 15px; font-weight: 600; color: #f6f1e4; }
.glim-choice-card .glim-choice-more { font-weight: 600; color: #bdd9ad; }
.glim-choice-card .glim-choice-who { min-height: 20px; font-size: 13.5px; font-weight: 600; color: #ffe2a6; }
.glim-choice-card button { margin-top: auto; }
.glim-lobby[data-view="choice"] .glim-lobby-status i { background: #f3c76b; }
.glim-lobby[data-view="choice"][data-agreed="1"] .glim-lobby-status i { background: #6fdc9a; animation: glim-pulse 1.4s ease-in-out infinite; }
.glim-lobby[data-view="choice"][data-differ="1"] .glim-lobby-status i { background: #ff8a7a; }
`);

export const OPEN_ELSEWHERE = 'Diese Welt ist gerade in einem anderen Fenster offen. Spielt dort weiter oder schließt es, dann könnt ihr sie hier öffnen.';
const PAUSE_TEXT = {
  closed: { host: 'Die Verbindung ist abgebrochen. Erstelle eine neue Einladung, um weiterzuspielen.', guest: 'Die Verbindung ist abgebrochen. Bitte um eine neue Einladung, um weiterzuspielen.' },
  transfer: 'Der Spielstand kam nicht vollständig an. Versucht es mit einer neuen Einladung noch einmal.',
  mismatch: 'Eure Spielstände stimmen nach dem Abgleich nicht überein. Versucht es mit einer neuen Einladung noch einmal.',
  no_world: 'Die Gastgeberin hat keine Welt geöffnet.',
  store: 'Der Spielstand ließ sich auf diesem Gerät nicht lesen oder speichern.',
  diverged: 'Ihr habt beide in dieser Welt weitergespielt, ohne verbunden zu sein. Die beiden Stände lassen sich hier nicht zusammenführen. Öffnet die Welt mit dem Stand, mit dem ihr weiterspielen wollt, oder ladet über eine neue Einladung erneut ein.',
};
const SILENT = {
  host: 'Von deiner Mitspielerin kam einige Sekunden lang nichts mehr an. Vielleicht ist ihr Gerät eingeschlafen oder das Netz weg. Erstelle eine neue Einladung, um weiterzuspielen.',
  guest: 'Von der Gastgeberin kam einige Sekunden lang nichts mehr an. Vielleicht ist ihr Gerät eingeschlafen oder das Netz weg. Bitte um eine neue Einladung, um weiterzuspielen.',
};
/** Verständlicher Text zu einem Grund aus sync.onPause. */
export function describePause(info = {}, role = 'host') {
  if (info.message) return info.message;
  if (info.code === 'open_elsewhere') return OPEN_ELSEWHERE;
  if (info.reason === 'closed' && info.silent) return SILENT[role] || SILENT.host;
  if (info.reason === 'version') {
    return info.update === 'self'
      ? 'Eure Glimmertal-Fassungen passen nicht zusammen. Aktualisiere Glimmertal im App Store und versucht es dann noch einmal.'
      : 'Eure Glimmertal-Fassungen passen nicht zusammen. Deine Mitspielerin muss Glimmertal im App Store aktualisieren, dann versucht ihr es noch einmal.';
  }
  const t = PAUSE_TEXT[info.reason];
  if (t) return typeof t === 'string' ? t : t[role] || t.host;
  return 'Die Verbindung wurde unterbrochen. Versucht es mit einer neuen Einladung noch einmal.';
}

const STATUS = {
  host: {
    idle: 'Noch keine Einladung.',
    preparing: 'Einladung wird vorbereitet …',
    waiting: 'Wartet auf Antwort. Schick den Einladungscode an deine Mitspielerin und füge dann ihren Antwortcode ein.',
  },
  guest: {
    idle: 'Füge den Einladungscode der Gastgeberin ein.',
    preparing: 'Antwortcode wird vorbereitet …',
    waiting: 'Wartet auf die Gastgeberin. Schick ihr den Antwortcode – sie fügt ihn bei sich ein.',
  },
  connecting: 'Verbindet …',
  slow: 'Das dauert länger als sonst. Lasst Glimmertal auf beiden Geräten offen und sichtbar.',
  open: 'Verbunden.',
  error: 'Nicht verbunden.',
};

/** So lange heißt der Aufbau „Verbindet …“, danach sagt der Status, was hilft (Millisekunden). */
const SLOW = 15000;
const NO_WAY_OUT = 'Dieses Gerät hat keinen Weg ins Internet gefunden. So klappt es nur im selben WLAN. Prüfe die Verbindung oder schalte ein VPN aus.';
const ADVICE = 'Eure Anschlüsse lassen gerade keine direkte Verbindung zu. Das hilft oft: beide ins selbe WLAN, ein Gerät über den Hotspot des Handys, ein VPN ausschalten.';
const UNSAVED = 'Dieser Browser speichert nichts. Du kannst mitspielen, die Welt bleibt aber nur auf dem anderen Gerät. Im privaten Modus hilft ein normales Fenster.';
/** Restzeit eines Codes in Worten. */
function leftText(ms) {
  const min = Math.floor((ms - 1) / 60000);
  return min < 1 ? 'Gilt noch weniger als eine Minute.' : `Gilt noch ${min === 1 ? 'eine Minute' : `${min} Minuten`}.`;
}

export function mountLobby(root, { peer, role = 'host', onConnected = null, onBack = null, notice = null, unsaved = false } = {}) {
  if (role !== 'host' && role !== 'guest') throw new TypeError(`Rolle: host oder guest, nicht ${role}`);
  const host = role === 'host';
  let gone = false;
  let view = 'idle';
  let tries = 0;
  let wasOpen = false;
  let since = 0;                                 // Beginn des laufenden Verbindungsaufbaus
  let misses = 0;                                // gescheiterte Verbindungsversuche in dieser Lobby
  let lastMiss = null;
  const timers = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timers.delete(t); if (!gone) fn(); }, ms); timers.add(t); };
  const call = (fn, ...args) => { try { fn?.(...args); } catch (err) { console.error('[glimmer/lobby]', err); } };

  // ---------- Bausteine ----------
  function field(name, readOnly, label) {
    const el = h('textarea', { rows: 4, readOnly, spellcheck: false, autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', 'aria-label': label, dataset: { field: name } });
    el.addEventListener('keydown', (e) => { if (e.key !== 'Escape') e.stopPropagation(); });
    if (readOnly) el.addEventListener('focus', () => el.select());
    return el;
  }
  const button = (act, label, onclick, cls = '') => h(`button${cls ? `.${cls}` : ''}`, { type: 'button', dataset: { act }, onclick: () => { if (!gone) onclick(); } }, label);
  function flash(btn, text) {
    const old = btn.dataset.label || btn.textContent;
    btn.dataset.label = old;
    btn.textContent = text;
    later(() => { btn.textContent = old; }, 1800);
  }
  async function copy(area, btn) {
    const text = area.value;
    if (!text) return;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch { /* Zwischenablage gesperrt */ }
    if (gone) return;
    if (!ok) { area.focus(); area.select(); try { ok = document.execCommand('copy'); } catch { ok = false; } }
    flash(btn, ok ? 'Kopiert ✓' : 'Markiert – jetzt kopieren');
  }
  async function share(area) {
    try { await navigator.share({ text: area.value }); } catch { /* abgebrochen */ }
  }
  async function paste(area, then, btn) {
    let text = '';
    try { text = (await navigator.clipboard.readText()) || ''; } catch { /* nicht erlaubt: Textfeld verwenden */ }
    if (gone) return;
    if (text.trim()) { area.value = text.trim(); then(); return; }
    area.focus();
    flash(btn, 'Ins Feld tippen und „Einfügen“ wählen');
  }
  // Einfügen direkt ins Feld: sobald ein Glimmertal-Code darin steht, geht es von selbst weiter.
  function autoGo(area, then) {
    area.addEventListener('paste', () => later(() => { if (peekCode(area.value)) then(); }, 0));
  }
  const codeRow = (area) => {
    const copyBtn = button('copy', 'Code kopieren', () => copy(area, copyBtn), 'main');
    const shareBtn = typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? button('share', 'Teilen …', () => share(area)) : null;
    return h('div.glim-lobby-row', copyBtn, shareBtn);
  };

  // ---------- Ansicht ----------
  const dot = h('i');
  const statusText = h('span');
  const status = h('p.glim-lobby-status', { role: 'status', 'aria-live': 'polite' }, dot, statusText);
  const alertText = h('p');
  const alert = h('div.glim-lobby-alert', { role: 'alert', hidden: true }, alertText, button('new', host ? 'Neue Einladung' : 'Neuen Code einfügen', () => fresh(), 'main'));

  const inviteArea = field('invite', host, host ? 'Einladungscode' : 'Einladungscode einfügen');
  const answerArea = field('answer', !host, host ? 'Antwortcode einfügen' : 'Antwortcode');
  const until = h('small', { hidden: true, dataset: { until: '' } });
  const reach = h('p.glim-lobby-reach', { hidden: true, dataset: { reach: '' } }, NO_WAY_OUT);
  let step1;
  let step2;
  let goBtn;
  let inBtn = null;                              // Gast: „Einfügen“ für die Einladung
  if (host) {
    goBtn = button('connect', 'Verbinden', () => connect(), 'main');
    const pasteBtn = button('paste', 'Einfügen', () => paste(answerArea, connect, pasteBtn));
    step1 = h('section.glim-lobby-step', h('label', '1 · Einladungscode an deine Mitspielerin schicken'), inviteArea, codeRow(inviteArea), reach, until,
      h('small', 'Per Messenger, Mail oder wie ihr mögt. Der Code gilt nur für diese eine Verbindung.'));
    step2 = h('section.glim-lobby-step', h('label', '2 · Antwortcode hier einfügen'), answerArea, h('div.glim-lobby-row', pasteBtn, goBtn));
    autoGo(answerArea, connect);
  } else {
    goBtn = button('join', 'Beitreten', () => joinNow(), 'main');
    const pasteBtn = button('paste', 'Einfügen', () => paste(inviteArea, joinNow, pasteBtn));
    step1 = h('section.glim-lobby-step', h('label', '1 · Einladungscode der Gastgeberin einfügen'), inviteArea, h('div.glim-lobby-row', pasteBtn, goBtn));
    inBtn = pasteBtn;
    step2 = h('section.glim-lobby-step', { hidden: true }, h('label', '2 · Antwortcode an die Gastgeberin zurückschicken'), answerArea, codeRow(answerArea), reach, until,
      h('small', 'Hat die Gastgeberin dir inzwischen eine neue Einladung geschickt?'),
      h('div.glim-lobby-row', button('again', 'Neuen Code einfügen', () => fresh())));
    autoGo(inviteArea, joinNow);
  }
  const el = h('div.glim-lobby', { dataset: { view: 'lobby', role, state: 'idle' } },
    h('div.glim-lobby-box',
      h('div.glim-lobby-head',
        onBack ? button('back', '‹ Zurück', () => call(onBack)) : null,
        h('h2', host ? 'Welt öffnen · Einladen' : 'Beitreten')),
      status, alert, unsaved ? h('p.glim-lobby-reach', { dataset: { unsaved: '' } }, UNSAVED) : null, step1, step2));
  root.append(el);

  /** Restzeit und Warnung unter dem eigenen Code und der Hinweis bei langem Aufbau, einmal je Sekunde. */
  function tick() {
    const end = view === 'waiting' ? peer.info?.until : null;
    reach.hidden = view !== 'waiting' || peer.info?.reach !== 'local';
    until.hidden = !end;
    until.textContent = end ? leftText(end - Date.now()) : '';
    if (view === 'connecting' && Date.now() - since >= SLOW && statusText.textContent !== STATUS.slow) statusText.textContent = STATUS.slow;
  }
  const clock = setInterval(tick, 1000);
  function show(next) {
    view = next;
    since = next === 'connecting' ? since || Date.now() : 0;
    el.dataset.state = next;
    statusText.textContent = (STATUS[role][next]) || STATUS[next] || '';
    const busy = next === 'connecting' || next === 'open' || next === 'preparing';
    goBtn.disabled = host ? next !== 'waiting' && next !== 'open' : busy || next === 'waiting';
    if (!host) inviteArea.readOnly = inBtn.disabled = goBtn.disabled;      // während des Wartens führt „Neuen Code einfügen“ weiter
    // Nach einem Abbruch ist der alte Code verbraucht: nur Meldung und „Neue Einladung“ (Gast: „Neuen Code einfügen“) zeigen.
    if (next === 'error') { inviteArea.value = host ? '' : inviteArea.value; answerArea.value = ''; }
    step1.hidden = next === 'error';
    step2.hidden = next === 'error' || (!host && !answerArea.value);
    tick();
    if (!host && next === 'waiting') step2.scrollIntoView({ block: 'nearest' });      // Antwortcode samt Restzeit und Warnung ins Bild
  }
  // kind: 'code' (falscher Code, Versuch läuft weiter) · 'failure' (Versuch beendet) · 'notice' (Grund aus dem Abgleich)
  let alertKind = null;
  function warn(message, code = 'notice', kind = 'failure') {
    alertText.textContent = message;
    alert.hidden = false;
    alertKind = kind;
    el.dataset.error = code;
  }
  function unwarn() {
    alert.hidden = true;
    alertKind = null;
    alertText.textContent = '';
    delete el.dataset.error;
  }
  function failed(info) {
    // Gezählt wird nur ein gescheiterter Aufbau, kein falscher Code und keine abgelaufene Frist. Dieselbe Meldung kommt über
    // watch und über das Versprechen von acceptAnswer, sie zählt einmal.
    const miss = info?.code === 'failed' && (info.step === 'ice' || info.step === 'channels');
    if (miss && info !== lastMiss) { misses += 1; lastMiss = info; }
    show('error');
    if (miss && misses > 1) { warn(ADVICE, info.code); return; }
    warn(info?.message || `Die Verbindung kam nicht zustande. ${host ? 'Erstelle eine neue Einladung.' : 'Bitte um eine neue Einladung und füge sie hier ein.'}`, info?.code || 'failed');
  }

  // ---------- Abläufe ----------
  async function newInvite() {
    const mine = ++tries;
    unwarn();
    inviteArea.value = '';
    answerArea.value = '';
    show('preparing');
    try {
      const code = await peer.createInvite();
      if (gone || mine !== tries) return;
      inviteArea.value = code;
      show('waiting');
    } catch (err) {
      if (gone || mine !== tries || err?.code === 'aborted') return;
      failed(err);
    }
  }
  async function connect() {
    if (view !== 'waiting' && view !== 'connecting' && view !== 'open') return;
    unwarn();
    try {
      await peer.acceptAnswer(answerArea.value);
    } catch (err) {
      if (gone || err?.code === 'aborted') return;
      if (peer.state === 'failed') failed(peer.failure || err);
      else warn(err.message, err.code || 'failed', 'code');
    }
  }
  async function joinNow() {
    if (view === 'preparing' || view === 'waiting' || view === 'connecting' || view === 'open') return;
    const mine = ++tries;
    unwarn();
    const text = inviteArea.value;
    show('preparing');
    try {
      const code = await peer.join(text);
      if (gone || mine !== tries) return;
      answerArea.value = code;
      show(peer.state === 'joining' ? 'waiting' : view);
    } catch (err) {
      if (gone || mine !== tries || err?.code === 'aborted') return;
      if (peer.state === 'failed') failed(peer.failure || err);
      else { show('idle'); warn(err.message, err.code || 'failed', 'code'); }
    }
  }
  function fresh() {
    unwarn();
    if (host) { newInvite(); return; }
    tries += 1;
    if (peer.state !== 'idle' && peer.state !== 'closed') peer.close();
    inviteArea.value = '';
    answerArea.value = '';
    show('idle');
    inviteArea.focus({ preventScroll: true });
  }

  // ---------- Zustände des Peers ----------
  const unwatch = peer.watch?.((state, info) => {
    if (gone) return;
    if (state === 'inviting' || state === 'joining') wasOpen = false;
    else if (state === 'connecting') show('connecting');
    else if (state === 'open') {
      show('open');
      unwarn();
      misses = 0;
      if (!wasOpen) { wasOpen = true; call(onConnected, peer); }
    } else if (state === 'failed') failed(info || peer.failure);
    else if (state === 'closed') {
      const had = wasOpen;
      wasOpen = false;
      if (view === 'open' || view === 'connecting' || view === 'waiting') show('error');
      if (had && alertKind !== 'notice') warn(describePause({ reason: 'closed' }, role), 'closed');
    }
  }) || (() => {});

  // Anfangszustand: laufenden Versuch übernehmen, sonst (Gastgeberin) sofort einladen
  const info = peer.info || { state: peer.state };
  if (notice) { show('error'); warn(describePause(notice, role), notice.reason || 'notice', 'notice'); }
  else if (info.state === 'open') { wasOpen = true; show('open'); }
  else if (info.state === 'connecting') show('connecting');
  else if (host && info.state === 'inviting' && info.role === 'host' && info.code) { inviteArea.value = info.code; show('waiting'); }
  else if (!host && info.state === 'joining' && info.role === 'guest' && info.code) { answerArea.value = info.code; show('waiting'); }
  else if (info.state === 'failed' && info.failure) failed(info.failure);
  else if (host) newInvite();
  else { show('idle'); inviteArea.focus({ preventScroll: true }); }

  function dispose() {
    if (gone) return;
    gone = true;
    unwatch();
    clearInterval(clock);
    for (const t of timers) clearTimeout(t);
    timers.clear();
    el.remove();
  }
  dispose.notice = (why) => { if (!gone) { show('error'); warn(describePause(why, role), why?.reason || 'notice', 'notice'); } };
  return dispose;
}

// ---------- Wahl bei auseinandergelaufenen Ständen ----------
const CARD_TITLE = {
  mine: { host: 'Dein Stand (Gastgeberin)', guest: 'Dein Stand (Gast)' },
  theirs: { host: 'Stand der Gastgeberin', guest: 'Stand deiner Mitspielerin (Gast)' },
};

export function mountChoice(root, { role = 'host', mine, theirs, mineInfo = null, theirsInfo = null, picked = { mine: null, theirs: null }, agreed = false, name = '', chapters = {}, onPick = null, onBack = null } = {}) {
  if (role !== 'host' && role !== 'guest') throw new TypeError(`Rolle: host oder guest, nicht ${role}`);
  let gone = false;
  let info = { mine, theirs, mineInfo, theirsInfo, picked, agreed };
  const call = (fn, ...args) => { try { fn?.(...args); } catch (err) { console.error('[glimmer/lobby]', err); } };
  const button = (act, label, onclick, cls = '') => h(`button${cls ? `.${cls}` : ''}`, { type: 'button', dataset: { act }, onclick: () => { if (!gone) onclick(); } }, label);

  const statusText = h('span');
  const status = h('p.glim-lobby-status', { role: 'status', 'aria-live': 'polite' }, h('i'), statusText);
  const outcome = h('p.glim-lobby-intro');
  const cards = {};
  for (const side of ['host', 'guest']) {
    const title = h('h3');
    const detail = h('div.glim-choice-detail');
    const more = h('p.glim-choice-more', { hidden: true }, 'Hier wurde mehr gespielt');
    const who = h('p.glim-choice-who');
    const pick = button(`pick-${side}`, 'Diesen Stand nehmen', () => call(onPick, side), 'main');
    cards[side] = { el: h('section.glim-choice-card', { dataset: { side } }, title, detail, more, who, pick), title, detail, more, who, pick };
  }
  const el = h('div.glim-lobby', { dataset: { view: 'choice', role, state: 'choice' } },
    h('div.glim-lobby-box',
      h('div.glim-lobby-head',
        onBack ? button('back', '‹ Zurück', () => call(onBack)) : null,
        h('h2', 'Zwei verschiedene Stände')),
      h('p.glim-lobby-intro', 'Ihr habt beide in dieser Welt weitergespielt, ohne miteinander verbunden zu sein. Wählt gemeinsam, mit welchem Stand ihr weiterspielt. Der andere Stand geht nicht verloren: Er bleibt auf dem Gerät, das ihn hatte, als Kopie in der Weltliste erhalten.'),
      status,
      h('div.glim-choice-cards', cards.host.el, cards.guest.el),
      outcome));
  root.append(el);

  const UNKNOWN = 'Stand ohne nähere Angaben';
  /** Zeilen einer Karte: Welt und Spieltag, Kapitel, Speicherzeit. Ein Gerät mit einer älteren Fassung schickt nichts davon. */
  function describe(head, about) {
    if (!head) return ['Noch kein Stand.'];
    const chapter = about?.chapter && Object.hasOwn(chapters, about.chapter) ? chapters[about.chapter].name : '';
    const saved = stampText(about?.savedAt);
    const day = about?.day ? dateText(calendarOf(about.day)) : '';
    if (!day && !chapter && !saved) return [UNKNOWN];
    return [[name ? `„${name}“` : '', day].filter(Boolean).join(' · '), chapter && `Kapitel: ${chapter}`, saved && `Gesichert ${saved}`].filter(Boolean);
  }
  function render() {
    const p = info.picked || {};
    el.dataset.picked = p.mine || '';
    el.dataset.theirPick = p.theirs || '';
    if (info.agreed) el.dataset.agreed = '1'; else delete el.dataset.agreed;
    const differ = !!(p.mine && p.theirs && p.mine !== p.theirs);
    if (differ) el.dataset.differ = '1'; else delete el.dataset.differ;
    const locked = info.agreed || (p.mine && p.mine === p.theirs);
    for (const side of ['host', 'guest']) {
      const own = side === role;
      const c = cards[side];
      c.title.textContent = CARD_TITLE[own ? 'mine' : 'theirs'][side];
      const [stand, about, other] = own ? [info.mine, info.mineInfo, info.theirs] : [info.theirs, info.theirsInfo, info.mine];
      c.detail.replaceChildren(...describe(stand, about).map((line) => h('p', line)));
      c.more.hidden = !(stand && other && stand.rev > other.rev);
      c.el.dataset.more = c.more.hidden ? '0' : '1';
      const byMe = p.mine === side;
      const byThem = p.theirs === side;
      c.who.textContent = byMe && byThem ? 'Ihr habt beide diesen Stand gewählt.' : byMe ? 'Du hast diesen Stand gewählt.' : byThem ? 'Deine Mitspielerin hat diesen Stand gewählt.' : '';
      c.el.dataset.minePick = byMe ? '1' : '0';
      c.pick.disabled = !!locked || byMe;
    }
    let line;
    if (info.agreed) line = 'Ihr habt euch geeinigt. Der gewählte Stand wird übertragen …';
    else if (p.mine && p.mine === p.theirs) line = 'Ihr habt denselben Stand gewählt. Einen Moment …';
    else if (differ) line = 'Ihr habt verschiedene Stände gewählt. Einigt euch auf einen – jede kann ihre Wahl noch ändern.';
    else if (p.mine) line = 'Du hast gewählt. Warte, bis deine Mitspielerin auch gewählt hat.';
    else if (p.theirs) line = 'Deine Mitspielerin hat gewählt. Wähle du auch.';
    else line = 'Wählt beide denselben Stand.';
    statusText.textContent = line;
    const chosen = p.mine && p.mine === p.theirs ? p.mine : null;
    if (!chosen) outcome.textContent = '';
    else if (chosen === role) outcome.textContent = 'Ihr spielt mit deinem Stand weiter. Deine Mitspielerin behält ihren bisherigen Stand als Kopie in ihrer Weltliste.';
    else outcome.textContent = `Ihr spielt mit dem Stand ${role === 'host' ? 'deiner Mitspielerin' : 'der Gastgeberin'} weiter. Dein bisheriger Stand (${describe(info.mine, info.mineInfo)[0]}) bleibt als Kopie in deiner Weltliste erhalten.`;
  }
  render();

  return {
    update(next = {}) {
      if (gone) return;
      info = { ...info, ...next };
      render();
    },
    dispose() {
      if (gone) return;
      gone = true;
      el.remove();
    },
  };
}
