// session.js — Glimmertal: Sitzungszustände und Verdrahtung der Module. Eigentümer: Integration (I).
//
// Zustände: menu → lobby → syncing → playing → paused (→ lobby → syncing), saving, builder (vom Menü allein), closed.
// Die Partie (play.js) bleibt über paused/lobby/syncing hinweg bestehen und liegt unter der jeweiligen Ansicht. Startmenü,
// Lobby, Abgleich und Pause hängen sich in die Ebene darüber. Ein Zustandswechsel räumt die vorherige Ansicht ab.
// Asynchrone Rückmeldungen prüfen `alive(token)` bzw. gehören zu einem Verbindungsversuch (`net.id`): Zusagen eines früheren
// Zweigs, eines früheren Beitritts oder eines geschlossenen Fensters verfallen.
//
// createSession({ win, root, args }) → { state, features, play, net, editor, library(), on(fn) → abmelden, close() }
// Prüfhaken: root._glimmer = { session } (setzt glimmer.js). session.play ist die laufende Partie (play.debug), session.net
// der aktuelle Verbindungsversuch ({ role, peer, sync, store, head }), session.editor der offene Baumeister (editor.debug),
// session.library() die Weltbibliothek dieses Profils, session.saveTogether() das gemeinsame Sichern.
//
// Welten (technik.md 9.2 und 9.11): Das Startmenü zeigt die Welten dieses Profils. Eine geöffnete Welt schreibt jede Revision
// ins Journal. Ein Schnappschuss entsteht bei Pause, beim Verlassen und beim gemeinsamen Sichern. Die Gastgeberin überführt
// alle 30 Sekunden Uhr und Figuren in eine Revision. Ohne Speicher im Browser (privater Modus) bleibt der Weg der Phase 0:
// eine Welt, die bis zum Schließen besteht.
// Anhalten mit offener Verbindung (technik.md 9.9): net.hold sammelt Gründe (self, partner, quiet). Solange einer gilt, stehen beide Partien im
// Zustand paused, danach geht es ohne neuen Abgleich weiter.
// Hofprobe (technik.md 10.7): „Hofprobe“ im Startmenü legt bei jeder Wahl eine neue Welt aus dem Kapitel `fadenprobe` an
// (feste Landschaft, Saatgut in der Nische, Datensätze story und ability). Eine begonnene steht danach in der Weltliste.
//
// Baumeister: Die Datenbank `fableos-glimmer` öffnet sich beim ersten Zugriff einmal je Fenster und schließt mit ihm. Der
// Editor arbeitet allein in einer eigenen Welt mit festem Startwert. „Testwelt anlegen“ öffnet daraus eine neue Koop-Welt
// mit derselben Landschaft, in der der Entwurf den mitgelieferten Ort ersetzt. Je Gerät bleibt nur die jüngste Testwelt.

import { h, coarse } from '../../../../core/util.js';
import { style, download, appStore } from '../../../kit.js';
import { sys } from '../../../sys.js';
import { STAGE, VERSIONS } from './versions.js';
import { AGAIN_MS, mountStart } from './ui/start.js';
import { deviceOf, mountControls } from './ui/controls.js';
import { createFullscreen } from './ui/fullscreen.js';
import { arrowFocus, dateText, inFront, panelKeys, stampText, trapTab } from './ui/hud.js';
import { mountLobby, mountChoice, describePause, OPEN_ELSEWHERE } from './ui/lobby.js';
import { rehearseLift } from './save/lift.js';
import { newWorld, createVolatileStore, applyDeltas, hashState, worldName, isTestWorld } from './state.js';
import { WORLD, PLACES, CHAPTERS, STORY_CHAPTERS, blockTable, worldPlaces, worldStart, chapterWorld, storyWorld } from './content/catalog.js';
import { DEFAULT_LOOKS, colorOf, nameOf } from './content/looks.js';
import { validatePlace } from './place-format.js';
import { openLasting } from './save/db.js';
import { createDrafts } from './save/drafts.js';
import { createWorldLibrary } from './save/world-store.js';
import { storyPlacement, regionPlacements, storyStartRecords, contentFor } from './save/migrations.js';
import { applyDayLength, calendarOf, DEFAULT_DAY_LENGTH } from './sim/clock.js';
import { validateWorld, WORLD_FILE } from './save/codec.js';
import { journalHistory } from './ui/journal.js';
import { mountEditor } from './builder/editor.js';
import { createPeer } from './net/peer.js';
import { createSync } from './net/sync.js';
import { check } from './net/protocol.js';
import { createPlay } from './play.js';

style('glimmer-session', `
.glim-stage { position: absolute; inset: 0; display: flex; flex-direction: column; }
.glim-over { position: absolute; inset: 0; display: flex; flex-direction: column; pointer-events: none; z-index: 10; }
.glim-over > * { pointer-events: auto; }
.glim-over:empty { display: none; }
.glim-panel { display: grid; place-items: center; flex: 1; min-height: 0; padding: 24px 18px; background: rgba(12, 22, 36, .62); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); color: #f6f1e4; }
.glim-panel.graphics { position: absolute; inset: 0; z-index: 1; }
.glim-panel-box { display: flex; flex-direction: column; align-items: center; gap: 12px; width: min(380px, 100%); padding: 22px 20px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 18px; background: rgba(20, 35, 58, .88); text-align: center; }
.glim-turn { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; }
.glim .glim-turn .glim-panel { padding: 8px 14px; background: #101e19ed; }
.glim-panel-box:focus { outline: none; }
.glim-panel h2 { margin: 0; font-size: 20px; font-weight: 700; }
.glim-panel p { margin: 0; font-size: 13.5px; line-height: 1.45; color: rgba(246, 241, 228, .8); }
.glim-panel-btns { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 4px; }
.glim-panel button { min-height: 44px; padding: 8px 14px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 12px; background: rgba(255, 244, 214, .12); color: inherit; font: inherit; font-size: 14.5px; font-weight: 600; }
.glim-panel button.primary { background: #ffd27a; border-color: #ffd27a; color: #2a2210; }
.glim-panel button i { display: inline-block; width: 18px; height: 18px; margin-right: 10px; border: 2px solid rgba(255, 244, 214, .7); border-radius: 5px; vertical-align: -4px; }
/* Zusatz unter der Beschriftung (W9) */
.glim-panel button small { display: block; margin-top: 1px; font-size: 12px; font-weight: 400; line-height: 1.3; opacity: .8; }
.glim-panel button:disabled { opacity: .5; }
.glim-panel button:hover { filter: brightness(1.12); }
.glim-panel button:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
`);

/** Quer gehaltenes Handy: So niedrig (CSS-Pixel) ist die Spielfläche, und so schmal ist die kurze Seite des Bildschirms höchstens. */
const LOW = 420;
const PHONE = 500;

const NEXT = {
  menu: ['lobby', 'builder', 'closed'],
  lobby: ['menu', 'syncing', 'paused', 'closed'],
  syncing: ['playing', 'lobby', 'paused', 'menu', 'closed'],
  playing: ['paused', 'lobby', 'saving', 'menu', 'closed'],
  paused: ['playing', 'lobby', 'syncing', 'menu', 'closed'],
  saving: ['playing', 'paused', 'lobby', 'menu', 'closed'],
  builder: ['menu', 'lobby', 'closed'],
  closed: [],
};

const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
/** Lokale Prüfungen verbinden sich ohne Hilfe; über das Internet hilft wie bei Sperrzone ein öffentlicher STUN-Dienst. */
const ICE = LOCAL ? [] : [{ urls: 'stun:stun.l.google.com:19302' }];

/** Landschaft des Baumeisters und der daraus angelegten Testwelten. */
const EDITOR_SEED = 20261202;
/** So oft überführt die Gastgeberin Uhr und Figuren in eine Revision (Millisekunden). */
const KEEP_EVERY = 30000;

/** So lange wartet die Partie auf die Rückkehr der Grafik, bevor eine Tafel erscheint, und beim Neuladen auf den Speicher (Millisekunden). */
const GRAPHICS_WAIT = 3000;

const PAUSE_TEXT = {
  closed: 'Die Verbindung ist getrennt. Die Welt hält an, bis ihr wieder verbunden seid.',
  failed: 'Die Verbindung kam nicht zustande.',
  gap: 'Es fehlen Änderungen der anderen Seite. Verbindet euch neu, dann wird der Stand abgeglichen.',
  left: 'Ihr könnt jederzeit weiterspielen.',
  start_failed: 'Auf dem anderen Gerät ließ sich die Welt nicht starten.',
};
/** Derselbe Text, sobald der eigene Stand wirklich im Speicher steht. */
const KEPT_TEXT = {
  left: `Euer Stand ist auf diesem Gerät gesichert. ${PAUSE_TEXT.left}`,
  start_failed: `${PAUSE_TEXT.start_failed} Dein Stand ist gesichert.`,
};
const PARTNER = 'Deine Mitspielerin';
const STORE_TEXT = {
  exists: 'Diese Welt gibt es auf diesem Gerät schon. Lade die Datei noch einmal, dann kannst du sie ersetzen oder als Kopie laden.',
  invalid_file: 'Die Datei ist keine Glimmertal-Welt oder beschädigt.',
  no_world: 'Diese Welt gibt es auf diesem Gerät nicht mehr.',
  open_elsewhere: OPEN_ELSEWHERE,
  conflict: 'Diese Welt wurde in einem anderen Fenster weitergespielt. Hier wird nichts mehr gesichert. Geh zum Startmenü und öffne sie neu.',
  blocked: 'Ein anderes Fenster hält den Speicher von Glimmertal noch offen. Schließe es und versuche es erneut.',
  full: 'Auf diesem Gerät ist kein Platz mehr, hier wird nichts gesichert. Macht Platz auf dem Gerät oder löscht im Startmenü alte Welten.',
  too_new: 'Eure Welten wurden mit einer neueren Fassung gespeichert. Aktualisiere Glimmertal im App Store, sie sind noch da.',
};
const NEWER_FILE = 'Diese Welt stammt aus einer neueren Fassung von Glimmertal. Die Datei ist in Ordnung. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal.';
const UNKNOWN_THING = 'In dieser Welt steckt etwas, das deine Fassung nicht kennt. Aktualisiere Glimmertal im App Store und lade sie dann noch einmal. Bewahre die Datei auf.';
/** Warum eine Weltdatei abgelehnt ist: `reason` aus dem WorldError, dazu `gone` aus dem StoreError conflict. Alles andere nennt STORE_TEXT.invalid_file. */
const FILE_TEXT = {
  too_new: NEWER_FILE, unsupported_format: NEWER_FILE, unsupported_generator: NEWER_FILE,
  unknown_block: UNKNOWN_THING, unknown_item: UNKNOWN_THING,
  bad_json: 'Die Datei ist unvollständig oder beschädigt. Lass sie dir noch einmal schicken.',
  gone: 'Diese Welt wurde auf diesem Gerät gelöscht. Hier wird nichts mehr gesichert. Lass dich von deiner Mitspielerin einladen, dann kommt sie zurück.',
  not_world_file: 'Das ist keine Glimmertal-Welt. Ihr Name endet auf „.glimmertal.world“.',
};
/** Code der Datenbank (db.js) hinter einem Fehler, auch wenn ihn der Weltspeicher weiterreicht, sonst null. */
const dbCode = (err) => { for (let e = err; e; e = e.cause) if (e.name === 'GlimmerDbError') return e.code; return null; };
/** Satz zu einem Fehler des Speichers: erst der Grund aus der Datei, dann der Code, dann der Code der Datenbank dahinter. */
const storeText = (err, fallback) => FILE_TEXT[err?.reason] || STORE_TEXT[err?.code] || STORE_TEXT[dbCode(err)] || fallback;
/** In der laufenden Partie: Die Datenbank ist getrennt und ließ sich nicht neu öffnen (StoreError closed). */
const LOST_TEXT = 'Glimmertal kommt nicht an seinen Speicher. Sichert gemeinsam auf dem anderen Gerät und lade dann diese Seite neu.';
const SAVE_TEXT = {
  full: STORE_TEXT.full,
  save_timeout: 'Die andere Seite hat nicht rechtzeitig geantwortet. Der Stand ist auf diesem Gerät gesichert.',
  volatile: 'Nur auf deinem Gerät gesichert. Das andere Gerät kann hier nichts speichern.',
  save_mismatch: 'Die Stände stimmen nicht überein. Verbindet euch neu, dann wird abgeglichen.',
};

/** Warum eine ältere Welt nicht umgestellt ist (technik.md 18). Schlüssel: Code des Speicherfehlers, sonst backup. */
const LIFT_TEXT = {
  failed: 'Beim Umstellen auf die neue Fassung ging etwas schief. An eurer Welt ist nichts geändert. Sichere sie im Startmenü als Datei und versuche es nach dem nächsten Update von Glimmertal noch einmal.',
  full: 'Vor dem Umstellen legt Glimmertal eine Kopie eurer Welt an. Dafür ist auf diesem Gerät kein Platz mehr. An eurer Welt ist nichts geändert. Macht Platz auf dem Gerät oder löscht im Startmenü alte Welten.',
  backup: 'Vor dem Umstellen legt Glimmertal eine Kopie eurer Welt an. Das hat nicht geklappt. An eurer Welt ist nichts geändert. Lade die Seite neu und versuche es noch einmal.',
};

/** Ein Speicher ohne Dauer (privater Modus): Hier darf nirgends „gesichert“ stehen (S3). */
const isVolatile = (store) => store?.durable === false;
const VOLATILE_TEXT = {
  host: 'Dieses Gerät kann nichts speichern. Lass deine Mitspielerin einladen, wenn ihr die Welt behalten wollt.',
  guest: 'Dieses Gerät kann nichts speichern. Der Stand bleibt nur auf dem anderen Gerät.',
  partner: 'Das andere Gerät kann nichts speichern. Der Stand bleibt nur auf deinem Gerät.',
};

const fileName = (name) => `${String(name).replace(/[^\p{L}\p{N} _-]+/gu, '').trim().replace(/\s+/g, '-') || 'welt'}.${WORLD_FILE}`;
const actorsOf = (checkpoint) => Object.values(checkpoint.actors).sort((a, b) => a.slot - b.slot);
const firstActor = (checkpoint) => actorsOf(checkpoint)[0].id;
/** „Auf diesem Gerät: 12. Frühling, Jahr 1, gesichert 22.12.2026, 20:14“. Ältere Welten haben noch keinen Kalender. */
const standLine = (where, day, stamp) => `${where}: ${[day ? dateText(calendarOf(day)) : '', stamp].filter(Boolean).join(', ')}`;

/** Was die Wahl zwischen zwei Ständen über den eigenen zeigt (S10). → { savedAt, day, chapter } */
function describeStand(store) {
  const records = store.peek()?.records ?? {};
  return { savedAt: store.savedAt?.() ?? null, day: records.calendar?.main?.day ?? null, chapter: journalHistory(STORY_CHAPTERS, records).at(-1)?.id ?? null };
}

/** Lautstärkestufen im Spielmenü. */
const VOLUME_STEPS = Object.freeze([{ value: 0, label: 'aus' }, { value: 0.25, label: 'leise' }, { value: 0.5, label: 'mittel' }, { value: 0.8, label: 'laut' }]);

/** Sichtweiten im Spielmenü, in Teilstücken. */
const VIEW_STEPS = Object.freeze([{ value: 4, label: 'nah' }, { value: 5, label: 'mittel' }, { value: 6, label: 'weit' }]);

/**
 * text: ein Absatz oder eine Liste davon. Knöpfe: { id, label, run, primary?, danger?, swatch? (CSS-Farbe vor der Beschriftung), note? (Zusatz darunter) }.
 * onKey(e): Die Fläche nimmt alle Tasten an sich, bis sie schließt (panelKeys aus ui/hud.js).
 * still: Die Tafel erscheint ungefragt. Der Fokus liegt auf ihr statt auf dem ersten Knopf, damit eine gedrückte Taste nichts auslöst.
 * Den Fokus bekommt sie nur, wenn Glimmertal vorn ist (inFront).
 * → schließen
 */
function panel(over, { title, text, buttons = [], onKey = null, still = false }) {
  const el = h('div.glim-panel', { dataset: { view: 'panel' } }, h('div.glim-panel-box', { tabIndex: -1 },
    h('h2', title), [text].flat().filter(Boolean).map((p) => h('p', p)),
    buttons.length ? h('div.glim-panel-btns', buttons.map((b) => h('button', { type: 'button', class: b.primary ? 'primary' : b.danger ? 'danger' : '', dataset: { act: b.id }, onclick: b.run },
      b.swatch ? h('i', { 'aria-hidden': 'true', style: { background: b.swatch } }) : null, b.label, b.note ? h('small', b.note) : null))) : null));
  over.append(el);
  if (inFront(el)) el.querySelector(still ? '.glim-panel-box' : 'button')?.focus({ preventScroll: true });
  const release = onKey && panelKeys(el, onKey);
  return () => { release?.(); el.remove(); };
}

/** So lange blendet „Später“ den Hinweis auf den Home-Bildschirm aus (S2). */
const KEEP_LATER = 7 * 24 * 60 * 60 * 1000;

export function createSession({ win, root, args = {} }) {
  let state = null;
  let token = 0;                 // wächst mit jedem Zustandswechsel
  let leave = null;              // Aufräumen der sichtbaren Ansicht
  let net = null;                // { id, role, store, peer, sync, play, head, choice, saved, trouble, healing, hold }
  let attempts = 0;
  let editor = null;             // offener Baumeister
  let closeGameMenu = null;      // schließt das offene Spielmenü
  let closeHelp = null;          // schließt die Seite „Steuerung“
  let db = null;                 // Promise der Datenbank dieses Fensters
  let lib = null;                // Promise der Weltbibliothek dieses Fensters
  let settling = Promise.resolve();      // letzter Schnappschuss beim Verlassen einer Welt
  const listeners = new Set();
  const blocks = blockTable();

  const stage = h('div.glim-stage');     // die Partie
  const over = h('div.glim-over');       // Startmenü, Lobby, Abgleich, Pause
  root.append(stage, over);

  // Welche Wege das Startmenü anbietet – die Integration schaltet sie mit jeder Lieferung frei.
  const features = { open: true, join: true, build: true };

  const alive = (t) => state !== 'closed' && t === token;
  /** Beide spielen, auch während gemeinsam gesichert wird. */
  const inPlay = () => state === 'playing' || state === 'saving';

  // Vollbild der App-Fläche. Der Browser kann es jederzeit selbst beenden: offene Knöpfe ziehen ihre Beschriftung nach.
  const screen = createFullscreen({
    win, root,
    onChange: () => { for (const b of over.querySelectorAll('[data-act="fullscreen"]')) b.textContent = screen.label; },
    onError: () => {
      const text = 'Der Browser hat das Vollbild abgelehnt.';
      if (menu) menu.notice(text, 'error'); else net?.play?.notify(text);
    },
  });
  /** Angaben für den Knopf „Vollbild“, null ohne Unterstützung im Browser. */
  const screenButton = () => (screen.supported ? { label: screen.label, run: () => screen.toggle() } : null);

  function enter(next, mount = null) {
    if (state === 'closed') return false;
    if (state !== null && state !== next && !NEXT[state].includes(next)) {
      console.warn(`[glimmer] Wechsel ${state} → ${next} ist nicht vorgesehen`);
      return false;
    }
    // Spielmenü und Seite „Steuerung“ gehören zur Partie: Sie bleiben beim gemeinsamen Sichern offen und gehen bei jedem anderen Wechsel zu
    if (!(inPlay() && (next === 'playing' || next === 'saving'))) { closeGameMenu?.(); closeHelp?.(); }
    const prev = leave;
    leave = null;
    try { prev?.(); } catch (err) { console.error('[glimmer] Aufräumen', err); }
    state = next;
    token += 1;
    root.dataset.state = next;
    if (mount) {
      try { leave = mount(token) || null; } catch (err) { console.error(`[glimmer] ${next}`, err); }
      if (dark?.off) cover(true);            // die neue Ansicht liegt unter der Tafel
    }
    for (const fn of [...listeners]) { try { fn(next); } catch (err) { console.error(err); } }
    return true;
  }

  // ---------- Handy im Querformat ----------
  let upright = null;                    // nimmt die Tafel „Bitte hochkant“ weg
  let sideways = false;                  // „Trotzdem weiter“: gilt, bis Glimmertal neu geöffnet wird
  /**
   * Quer hat das Handy zu wenig Platz für die Tasten: Eine Tafel über allem bittet um Hochformat. Die Welt läuft dahinter weiter.
   * Ansichten und Eingaben darunter bleiben stehen und bekommen beim Zurückdrehen den Fokus wieder. Ein kleines Fenster am
   * Tablet ist kein Handy, deshalb zählt auch die kurze Seite des Bildschirms.
   */
  function checkTurn() {
    const low = coarse.matches && root.clientHeight > 0 && root.clientHeight <= LOW && root.clientWidth > root.clientHeight
      && Math.min(window.screen.width, window.screen.height) <= PHONE;
    if (!low || sideways) { upright?.(); return; }
    if (upright) return;
    const before = document.activeElement;
    for (const view of [net?.play, editor]) view?.calm();     // ein Daumen auf dem Knüppel liefe sonst unter der Tafel weiter
    const layer = h('div.glim-turn', { dataset: { view: 'turn' }, role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Bitte hochkant halten' });
    root.append(layer);
    const off = panel(layer, {
      title: 'Bitte hochkant',
      text: 'Halte das Handy bitte hochkant. Quer ist zu wenig Platz für die Tasten.',
      still: true,
      buttons: [{ id: 'sideways', label: 'Trotzdem weiter', run: () => { sideways = true; checkTurn(); } }],
    });
    const release = panelKeys(layer, (e) => (e.key === 'Tab' ? trapTab(layer, e) : e.key === 'Escape' || arrowFocus(layer, e.key)), { top: true });
    stage.inert = over.inert = true;
    upright = () => {
      upright = null;
      release();
      off();
      layer.remove();
      over.inert = false;
      stage.inert = false;
      if (dark?.off) cover(true);        // „Das Bild ist weg“ liegt noch darüber
      else giveBack(before);
    };
  }
  /** Eine Tafel über allem geht zu: Der Fokus kehrt zu before zurück, außer darunter kam eine Tafel wie die Pause dazu. Dann bekommt sie ihn. */
  function giveBack(before) {
    if (!inFront(root)) return;
    const under = over.querySelector('.glim-panel-box');
    if (under && !over.contains(before)) under.focus({ preventScroll: true });
    else if (root.contains(before) || !over.childElementCount) refocus(before);
  }
  /**
   * Glimmertal kommt wieder nach vorn: Erschien inzwischen eine Tafel, ließ sie den Fokus der anderen App. Jetzt bekommt ihn die
   * oberste, erst nach dem Klick, der das Fenster nach vorn holte. Trifft er einen Knopf der Tafel, bleibt der Fokus dort.
   */
  function focusTop() {
    if (state === 'closed' || !inFront(root)) return;
    const box = root.querySelector('.glim-turn .glim-panel-box') || over.querySelector('.graphics .glim-panel-box') || over.lastElementChild?.querySelector('.glim-panel-box');
    if (box) { if (!box.contains(document.activeElement)) box.focus({ preventScroll: true }); } else net?.play?.focusCredits();
  }
  let front = inFront(root);
  const frontWatch = new MutationObserver(() => {
    const was = front;
    front = inFront(root);
    if (front && !was) setTimeout(focusTop);
  });
  if (root.closest('.win')) frontWatch.observe(root.closest('.win'), { attributes: true, attributeFilter: ['class'] });
  const turnWatch = new ResizeObserver(checkTurn);
  turnWatch.observe(root);
  coarse.addEventListener('change', checkTurn);

  // ---------- Speicher ----------
  /** Eine Verbindung zur Datenbank je Fenster. Getrennt oder von einem anderen Fenster angehoben, öffnet sie sich beim nächsten
   *  Zugriff selbst neu (openLasting). Weltbibliothek und Entwürfe behalten sie. */
  function database() {
    if (!db) {
      const opening = openLasting({ onVersionChange: () => { if (state === 'builder') builderLost(); } });
      db = opening;
      opening.catch(() => { if (db === opening) db = null; });
    }
    return db;
  }
  /** Die Weltbibliothek dieses Profils. Lehnt ab, wenn der Browser keinen Speicher bietet. */
  function library() {
    if (!lib) {
      const opening = database().then((d) => createWorldLibrary({
        db: d, locks: navigator.locks ?? null, applyDeltas, hashState, validate: (cp) => validateWorld(cp, { blocks, validatePlace }),
      }));
      lib = opening;
      opening.catch(() => { if (lib === opening) lib = null; });
    }
    return lib;
  }

  // ---------- Verbindung und Partie ----------
  function dropLink() {
    if (!net) return;
    const { peer, sync } = net;
    net.peer = null;
    net.sync = null;
    try { sync?.dispose(); } catch (err) { console.error('[glimmer] Abgleich', err); }
    try { peer?.close(); } catch (err) { console.error('[glimmer] Verbindung', err); }
  }
  /**
   * Schnappschuss der laufenden Partie in den Speicher. Die Gastgeberin überführt vorher Uhr und Figuren in eine Revision.
   * → Promise<Head oder null>; ein Fehler steht in der Sicherungsanzeige.
   */
  function keep(n = net, { broadcast = true } = {}) {
    if (!n?.play) return Promise.resolve(null);
    let checkpoint;
    try { checkpoint = n.play.snapshot({ broadcast }); } catch (err) { console.error('[glimmer] Schnappschuss', err); return Promise.resolve(null); }
    return n.store.put(checkpoint).then((head) => {
      n.head = head;
      if (n === net && n.saved !== 'both') showSave('local');
      return head;
    }, (err) => { storeTrouble(n, err); return null; });
  }
  function showSave(kind) {
    if (!net) return;
    if (isVolatile(net.store)) kind = 'none';
    if (kind === 'idle' && net.trouble) kind = 'error';                  // der Speicher meldet noch einen Fehler
    net.saved = kind;
    net.play?.setSave(kind, kind === 'error' && net.trouble === 'full' ? 'Kein Platz zum Sichern' : '');
  }
  /** Der Speicher meldet einen Fehler: Die Anzeige bleibt stehen, bis watch() Entwarnung gibt. Eine Meldung nur je neuem Code. */
  function storeTrouble(n, err) {
    console.warn('[glimmer] Speicher', err);
    if (n !== net) return;
    const known = n.trouble;
    n.trouble = err?.code ?? 'write';
    showSave('error');
    if (n.trouble !== known) n.play?.notify(err?.code === 'closed' ? LOST_TEXT : storeText(err, 'Der Stand ließ sich nicht sichern.'));
  }
  /** Jede Revision dieses Geräts geht ins Journal. Schließt sie nicht an, beginnt der Verlauf mit einem Schnappschuss neu. */
  function journal(n, delta) {
    if (n !== net || n.healing || typeof n.store.append !== 'function') return;
    try {
      n.store.append(delta);
      if (n.saved !== 'idle' && n.saved !== 'error') showSave('idle');
    } catch (err) {
      console.warn('[glimmer] Journal', err);
      n.healing = true;
      Promise.resolve().then(() => keep(n, { broadcast: false })).finally(() => { n.healing = false; });
    }
  }
  /**
   * Verlässt die Welt: letzter Schnappschuss, Abschied an die Gegenseite (reason), dann Partie, Abgleich und Verbindung freigeben.
   * Mitten im Abgleich steht der Stand der Partie schon im Speicher (startSync), womöglich hat der Abgleich ihn eben erneuert.
   */
  function dropNet(reason = 'left') {
    if (!net) return;
    const n = net;
    graphics(null);
    const kept = n.play && state !== 'syncing' ? keep(n, { broadcast: state !== 'closed' }) : Promise.resolve(null);
    n.id = 0;                              // was ab hier noch vom Peer kommt, gehört zu keinem Versuch mehr
    try { n.sync?.leave(reason); } catch (err) { console.error('[glimmer] Abschied', err); }
    dropLink();
    try { n.offWatch?.(); } catch (err) { console.error('[glimmer] Speicher', err); }
    try { n.play?.dispose(); } catch (err) { console.error('[glimmer] Partie', err); }
    n.play = null;
    net = null;
    settling = kept.then(() => n.store.close?.()).catch((err) => { console.error('[glimmer] Speicher', err); });
  }

  // ---------- Dauerhafter Speicher (S2) ----------
  const prefs = appStore('glimmer');
  /** Sagt der Browser zu, die Welten nicht von selbst zu löschen? Fehler und fehlende Schnittstelle zählen als Nein. */
  const persisted = async () => { try { return (await navigator.storage.persisted()) === true; } catch { return false; } };
  let asked = null;
  /** Bittet einmal je Sitzung um dauerhaften Speicher. Nur nach einem Klick rufen: Firefox fragt dabei die Spielerin. */
  function askPersist() {
    asked ??= persisted().then(async (yes) => yes || (await navigator.storage.persist()) === true).catch(() => false);
    return asked;
  }
  /** Braucht dieses Gerät den Hinweis auf den Home-Bildschirm? → 'ios' | 'safari' | null */
  async function keepHint() {
    const platform = sys.pwa?.platform?.();
    if (platform !== 'ios' && platform !== 'safari') return null;
    const since = Date.now() - prefs.get('keepLater', 0);
    if (sys.pwa.state.standalone || (since >= 0 && since < KEEP_LATER)) return null;
    return (await asked) || (await persisted()) ? null : platform;
  }

  // ---------- Grafik verloren ----------
  let dark = null;                       // { left, off } seit dem Verlust: Rest der Wartezeit, Tafel
  /** Zustand der Zeichenfläche aus render/renderer.js. Kommt das Bild nicht zurück, erklärt eine Tafel über allem, was zu tun ist. */
  function graphics(what) {
    if (what === 'failed' || what === 'lost') {
      if (!dark) {
        let last = performance.now();
        const d = dark = { left: GRAPHICS_WAIT, off: null, timer: 0 };
        // Nur sichtbare Zeit zählt: Im Hintergrund darf der Browser die Grafik wegnehmen
        d.timer = setInterval(() => {
          const now = performance.now();
          if (document.visibilityState !== 'hidden') d.left -= Math.min(500, now - last);
          last = now;
          if (d.left <= 0) showDark(d);
        }, 200);
      }
      if (what === 'failed') showDark(dark);
      return;
    }
    if (!dark) return;
    clearInterval(dark.timer);
    dark.off?.();
    dark = null;
  }
  /** Solange die Tafel offen ist, bleibt darunter nichts bedienbar: Ein verdeckter Knopf bekäme sonst den Fokus, ohne dass es jemand sieht. */
  function cover(on) {
    for (const el of [stage, ...over.children]) if (!el.classList.contains('graphics')) el.inert = on || (el === stage && !!upright);
    if (on && inFront(root)) over.querySelector('.graphics .glim-panel-box')?.focus({ preventScroll: true });
  }
  /** Was das Neuladen für den Stand heißt. „Wird gesichert“ steht nur da, wo dieses Gerät gerade speichern kann. */
  function reloadText() {
    const lost = isVolatile(net.store);
    if (!lost && !net.trouble) return 'Euer Stand wird gesichert, bevor die Seite neu lädt.';
    if (net.partnerLasting) return `Dieses Gerät kann ${lost ? '' : 'gerade '}nichts speichern. Euer Stand bleibt auf dem anderen Gerät: Lade die Seite neu und lass dich von dort einladen.`;
    if (!lost) return 'Dieses Gerät kann gerade nichts speichern. Was zuletzt dazukam, geht beim Neuladen verloren.';
    return net.role === 'host' ? 'Keines eurer Geräte kann etwas speichern. Beim Neuladen geht eure Welt verloren.'
      : 'Keines eurer Geräte kann etwas speichern. Eure Welt bleibt nur, solange sie auf dem anderen Gerät offen ist.';
  }
  function showDark(d) {
    if (d.off) return;
    clearInterval(d.timer);
    closeGameMenu?.();
    closeHelp?.();
    const back = document.activeElement;
    const off = panel(over, {
      title: 'Das Bild ist weg',
      text: `Der Browser hat die Grafik angehalten. ${reloadText()}`,
      still: true,
      buttons: [{ id: 'reload', label: 'Seite neu laden', primary: true, run: async (e) => {
        e.currentTarget.disabled = true;
        await Promise.race([secure(), new Promise((r) => setTimeout(r, GRAPHICS_WAIT))]);
        location.reload();
      } }],
    });
    const el = over.lastElementChild;
    el.classList.add('graphics');
    // Alle Tasten gehören der Tafel, auch wenn darunter Tagebuch, Inventar oder Szene offen sind oder erst noch aufgehen
    const release = panelKeys(el, (e) => (e.key === 'Tab' ? trapTab(el, e) : e.key === 'Escape' || arrowFocus(el, e.key)), { top: true });
    d.off = () => {
      release();
      off();
      cover(false);
      giveBack(back);
    };
    cover(true);
    net?.play?.calm();                     // sonst bleibt der Mauszeiger in der Partie gefangen und erreicht den Knopf nicht
  }

  // ---------- Startmenü ----------
  // Gemeinsam gesichert ist ein Stand nur, solange nichts dazukam. Schon das Beenden überführt die Uhr in eine Revision:
  // dann war die Welt gemeinsam gesichert und wurde hier noch weitergespielt (sharedBefore).
  const rowOf = (w) => {
    const shared = !!w.confirmed && w.confirmed.hash === w.head?.hash && w.rev === w.head?.rev;
    return { worldId: w.worldId, name: w.name, savedAt: w.savedAt, shared, sharedBefore: !shared && !!w.confirmed, seen: w };
  };
  let menu = null;
  /** note = { text, kind } erscheint unter der Liste. */
  function showMenu(note = null) {
    dropNet();
    enter('menu', (t) => {
      const view = mountStart(over, {
        onJoin: features.join ? () => joinWorld() : null,
        onBuild: features.build ? chooseBuilderPlace : null,
        stage: STAGE,
        worlds: null,
        onNew: features.open ? (name, opts) => createWorld(name, opts) : null,
        onProbe: features.open ? () => openProbe() : null,
        onWorld: features.open ? (worldId) => openWorld(worldId) : null,
        onAsk: (worldId) => freshWorld(worldId, t),
        onRemove: (worldId, seen) => removeWorld(worldId, seen),
        onExport: (worldId) => exportWorld(worldId),
        onImport: (text, name, changed) => importWorld(text, changed),
        onLater: () => prefs.set('keepLater', Date.now()),
        fullscreen: screenButton(), onControls: () => showControls(),
      });
      menu = view;
      if (note) view.notice(note.text, note.kind);
      listWorlds(t);
      return () => { if (menu === view) menu = null; view(); };
    });
  }
  /** Ohne Speicher: das Startmenü der Phase 0 mit einer Welt, die bis zum Schließen besteht. */
  function showPlainMenu(err) {
    console.warn('[glimmer] Speicher für Welten', err);
    enter('menu', () => {
      const view = mountStart(over, {
        onOpen: features.open ? () => openVolatile() : null,
        onProbe: features.open ? () => openProbe({ volatile: true }) : null,
        onJoin: features.join ? () => joinWorld() : null,
        onBuild: features.build ? chooseBuilderPlace : null,
        fullscreen: screenButton(), onControls: () => showControls(),
        stage: { label: STAGE.label, note: storeText(err, 'Der Speicher dieses Browsers ist nicht erreichbar. Welten bleiben nur bis zum Schließen bestehen.') },
      });
      return view;
    });
  }
  /**
   * Es gibt einen Speicher, er antwortet nur nicht: Dort können Welten liegen. Eine Tafel sagt es, statt eine flüchtige Welt
   * oder eine leere Liste zu zeigen.
   */
  function storageSilent(err) {
    console.warn('[glimmer] Speicher für Welten', err);
    enter('menu', () => panel(over, {
      title: dbCode(err) === 'too_new' ? 'Glimmertal ist hier zu alt' : 'Der Speicher antwortet nicht',
      text: storeText(err, 'Glimmertal kommt gerade nicht an eure Welten. Sie sind nicht gelöscht. Lade die Seite neu, dann sind sie wieder da.'),
      buttons: [
        { id: 'reload', label: 'Seite neu laden', primary: true, run: () => location.reload() },
        { id: 'retry', label: 'Noch einmal versuchen', run: () => showMenu() },
      ],
    }));
  }
  /** Weltliste neu lesen und zeigen. → Liste oder null, wenn es sie nicht gibt oder das Menü weg ist */
  async function readWorlds(t) {
    let list;
    try {
      await settling;
      list = await (await library()).list();
    } catch (err) {
      if (alive(t)) { if (dbCode(err) === 'unavailable') showPlainMenu(err); else storageSilent(err); }
      return null;
    }
    if (!alive(t) || !menu) return null;
    menu.setWorlds(list.map(rowOf));
    return list;
  }
  async function listWorlds(t = token) {
    const list = await readWorlds(t);
    if (!list) return;
    const hint = list.length ? await keepHint() : null;
    if (alive(t) && menu) menu.setKeep(hint);
  }
  const say = (t, text, kind = 'info') => { if (alive(t) && menu) menu.notice(text, kind); };

  /** Gastgeberin: Speicher steht, weiter zur Lobby. */
  function host(store) {
    net = { id: 0, role: 'host', store, peer: null, sync: null, play: null, head: null, choice: null, saved: 'idle', trouble: null, healing: false, offWatch: null, hold: new Set() };
    watch(net);
    toLobby();
  }
  function watch(n) {
    if (typeof n.store.watch !== 'function') return;
    n.offWatch = n.store.watch((status) => {
      if (status?.error) { storeTrouble(n, status.error); return; }
      // Entwarnung erst, wenn wirklich alles geschrieben ist, nicht schon beim nächsten Vormerken.
      if (n !== net || status?.pending || !(n.trouble || n.saved === 'error')) return;
      const known = n.trouble;
      n.trouble = null;
      if (n.saved === 'error') showSave('local');
      if (known) n.play?.notify('Es wird wieder gesichert.');
    });
  }
  /** Startmenü → neue Welt mit Namen. */
  async function createWorld(name, { dayLength } = {}) {
    if (state !== 'menu') return;
    askPersist();
    const t = token;
    try {
      // Die Tageslänge wählt das Startmenü (7N). Kapitel-, Baumeister- und Prüfwelten bleiben beim Standard.
      const checkpoint = applyDayLength(newWorld({
        generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), name, looks: DEFAULT_LOOKS,
      }), dayLength ?? DEFAULT_DAY_LENGTH);
      const store = await (await library()).create(checkpoint, { actorId: firstActor(checkpoint) });
      if (!alive(t)) { store.close?.(); return; }
      host(store);
    } catch (err) {
      console.warn('[glimmer] Welt anlegen', err);
      say(t, storeText(err, 'Die Welt ließ sich nicht anlegen.'), 'error');
    }
  }
  /** Zwischenstand einer neuen Welt aus einem Kapitel: seine Landschaft, seine Orte nach den mitgelieferten, seine Datensätze. */
  const chapterStart = (chapter) => newWorld({
    generator: WORLD.generator, bounds: WORLD.bounds, ...chapterWorld(chapter), looks: DEFAULT_LOOKS,
  });
  /** Startmenü → Hofprobe: jede Wahl legt eine neue Welt an. volatile: ohne Speicher, sie besteht bis zum Schließen. */
  async function openProbe({ volatile = false } = {}) {
    if (state !== 'menu') return;
    const t = token;
    try {
      const checkpoint = chapterStart(CHAPTERS.fadenprobe);
      let store;
      if (volatile) {
        store = createVolatileStore({ actorId: firstActor(checkpoint) });
        await store.put(checkpoint);
      } else store = await (await library()).create(checkpoint, { actorId: firstActor(checkpoint) });
      if (!alive(t)) { store.close?.(); return; }
      host(store);
    } catch (err) {
      console.warn('[glimmer] Hofprobe anlegen', err);
      say(t, storeText(err, 'Die Hofprobe ließ sich nicht anlegen.'), 'error');
    }
  }
  /** Startmenü → gespeicherte Welt öffnen und einladen. */
  async function openWorld(worldId) {
    if (state !== 'menu') return;
    const t = token;
    try {
      const store = await (await library()).open(worldId);
      if (!alive(t)) { store?.close?.(); return; }
      if (!store) { say(t, STORE_TEXT.no_world, 'error'); listWorlds(t); return; }
      if (store.actorId()) host(store); else askFigure(store);
    } catch (err) {
      console.warn('[glimmer] Welt öffnen', err);
      say(t, storeText(err, 'Die Welt ließ sich nicht öffnen.'), 'error');
    }
  }
  /** Eine Welt aus einer Datei gehört auf diesem Gerät noch keiner Figur: Wer sie eröffnet, sagt, wer sie ist. Die andere bekommt die andere. */
  function askFigure(store) {
    const world = store.peek();
    let chosen = false;
    const button = ({ id, slot }) => {
      const look = world.records.look?.[id] ?? DEFAULT_LOOKS[slot];
      return { id: `figure-${slot}`, label: nameOf(look) || `Figur ${slot}`, swatch: `rgb(${colorOf('topColor', look.topColor).map((c) => Math.round(c * 255)).join(' ')})`,
        run: () => { chosen = true; store.bind(id); host(store); } };
    };
    enter('menu', () => {
      const off = panel(over, {
        title: `Welche Figur spielst du in „${worldName(world)}“?`,
        buttons: [...actorsOf(world).map(button), { id: 'menu', label: 'Zurück', run: () => showMenu() }],
      });
      return () => { off(); if (!chosen) settling = store.close(); };
    });
  }
  /** Vor der Löschfrage: Ein anderes Fenster kann die Welt weitergespielt oder gelöscht haben, die Frage nennt den Stand auf der Platte. */
  async function freshWorld(worldId, t) {
    const list = await readWorlds(t);
    if (list && !list.some((w) => w.worldId === worldId)) say(t, STORE_TEXT.no_world, 'error');
  }
  /** seen: Stand, den die Löschfrage gezeigt hat. Gilt er nicht mehr, kommt sie mit den neuen Angaben wieder. */
  async function removeWorld(worldId, seen) {
    const t = token;
    try {
      await (await library()).remove(worldId, { seen });
      say(t, '');
    } catch (err) {
      if (err?.code === 'changed') {
        if (!await readWorlds(t) || !menu) return;
        say(t, '');
        menu.ask(worldId);
        return;
      }
      say(t, storeText(err, 'Die Welt ließ sich nicht löschen.'), 'error');
    }
    listWorlds(t);
  }
  async function exportWorld(worldId) {
    const t = token;
    try {
      const l = await library();
      const text = await l.exportWorld(worldId);
      const name = (await l.list()).find((w) => w.worldId === worldId)?.name || 'Glimmertal';
      download(fileName(name), text, 'application/json');
      say(t, `„${name}“ liegt als Datei bei deinen Downloads.`);
    } catch (err) {
      console.warn('[glimmer] Welt als Datei', err);
      say(t, storeText(err, 'Die Welt ließ sich nicht als Datei sichern.'), 'error');
    }
  }
  /** Welt aus Datei: Gibt es sie hier schon, entscheidet die Spielerin zwischen Kopie und Ersetzen. changed = File.lastModified. */
  async function importWorld(text, changed = null) {
    askPersist();
    const t = token;
    try {
      const l = await library();
      const found = await l.inspect(text);
      if (found.here) { if (alive(t)) askImport(text, found, changed); return; }
      const info = await l.importWorld(text);
      say(t, `„${info.name}“ ist geladen.`);
    } catch (err) {
      console.warn('[glimmer] Welt aus Datei', err);
      say(t, storeText(err, STORE_TEXT.invalid_file), 'error');
    }
    listWorlds(t);
  }
  /** again: Der Stand hat sich geändert, seit die Tafel zuletzt fragte. Ihre Knöpfe gelten dann erst nach AGAIN_MS (Doppelklick). */
  function askImport(text, found, changed, again = false) {
    const { here } = found;
    const settled = again ? performance.now() + AGAIN_MS : 0;
    const load = async (how) => {
      if (performance.now() < settled) return;
      for (const b of over.querySelectorAll('.glim-panel button')) b.disabled = true;      // auch „Abbrechen“: Es wird schon geschrieben
      const t = token;
      let note;
      try {
        const l = await library();
        let info;
        try { info = await l.importWorld(text, how); } catch (err) {
          if (err?.code !== 'changed') throw err;
          const now = await l.inspect(text);
          if (now.here) { if (alive(t)) askImport(text, now, changed, true); return; }
          info = await l.importWorld(text);                  // inzwischen gelöscht: Es gibt nichts mehr zu ersetzen
        }
        note = { text: `„${info.name}“ ist geladen.`, kind: 'info' };
      } catch (err) {
        console.warn('[glimmer] Welt aus Datei', err);
        note = { text: storeText(err, STORE_TEXT.invalid_file), kind: 'error' };
      }
      if (alive(t)) showMenu(note);
    };
    enter('menu', () => panel(over, {
      title: `„${here.name}“ gibt es hier schon`,
      text: [
        again ? 'Diese Welt hat sich inzwischen in einem anderen Fenster geändert. Das sind die neuen Angaben:' : null,
        standLine('Auf diesem Gerät', here.day, `gesichert ${stampText(here.savedAt)}`),
        standLine('In der Datei', found.day, Number.isFinite(changed) ? `Datei vom ${stampText(changed)}` : ''),
        found.rev < here.rev ? 'Die Datei ist älter. Beim Ersetzen verliert dieses Gerät, was danach kam.' : null,
        'Wollt ihr gemeinsam zu einem alten Stand zurück, ladet ihn als Kopie. Beim Ersetzen holt euch der nächste Abgleich wieder auf den neueren Stand.',
      ],
      buttons: [
        { id: 'copy', label: 'Als Kopie laden', primary: true, run: () => load({ copy: true }) },
        { id: 'replace', label: 'Ersetzen', danger: true, run: () => load({ replace: true, seen: here }) },
        { id: 'menu', label: 'Abbrechen', run: () => showMenu() },
      ],
    }));
  }
  /** Ein Entwurf kann Anker und Bauten versetzt haben. Finde den Kapitelplatz am fertigen Entwurf. */
  function builderWorld(overrides, { seed, name, spawnPlace }) {
    const world = newWorld({
      generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(overrides), ...worldStart(),
      seed, name, spawnPlace, test: true, looks: DEFAULT_LOOKS,
    });
    const placement = storyPlacement(world, { initialize: true });
    if (placement) {
      const regions = regionPlacements(world, placement);
      Object.assign(world.records, storyStartRecords(world, placement, regions));
      world.records.world.info.content = contentFor(placement, regions);
    }
    return world;
  }
  /** Ohne Speicher: neue Welt, die bis zum Schließen besteht. */
  async function openVolatile(overrides = {}, { seed, name = null, spawnPlace } = {}) {
    const t = token;
    const checkpoint = Object.keys(overrides).length ? builderWorld(overrides, { seed, name, spawnPlace }) : newWorld({
      seed, generator: WORLD.storyGenerator, bounds: WORLD.bounds, ...storyWorld(), spawnPlace, name, looks: DEFAULT_LOOKS,
    });
    const store = createVolatileStore({ actorId: firstActor(checkpoint) });
    await store.put(checkpoint);
    if (!alive(t)) return;
    host(store);
  }
  /** Baumeister → Testwelt: wie eine neue Welt, aber je Gerät bleibt nur die jüngste. */
  async function openTestWorld(overrides, { seed, name, spawnPlace }) {
    const t = token;
    let l;
    try { l = await library(); } catch { return openVolatile(overrides, { seed, name, spawnPlace }); }
    try {
      await pruneTests(l, null);
      const checkpoint = builderWorld(overrides, { seed, name, spawnPlace });
      const store = await l.create(checkpoint, { actorId: firstActor(checkpoint) });
      if (!alive(t)) { store.close?.(); return; }
      host(store);
    } catch (err) {
      console.warn('[glimmer] Testwelt', err);
      if (alive(t)) await openVolatile(overrides, { seed, name, spawnPlace });
    }
  }
  /** Entfernt ältere Testwelten dieses Geräts, `keepId` bleibt. */
  async function pruneTests(l, keepId) {
    for (const w of await l.list()) {
      if (!isTestWorld(w.worldId) || w.worldId === keepId) continue;
      try { await l.remove(w.worldId); } catch (err) { if (err?.code !== 'open_elsewhere') throw err; }      // ein anderes Fenster spielt sie noch
    }
  }
  async function joinWorld() {
    if (state !== 'menu') return;
    askPersist();
    const t = token;
    let store;
    try { store = (await library()).guest(); } catch (err) {
      if (dbCode(err) !== 'unavailable') { if (alive(t)) storageSilent(err); return; }
      console.warn('[glimmer] Speicher für Welten', err);
      store = createVolatileStore();
    }
    if (!alive(t)) { store.close?.(); return; }
    net = { id: 0, role: 'guest', store, peer: null, sync: null, play: null, head: null, choice: null, saved: 'idle', trouble: null, healing: false, offWatch: null, hold: new Set() };
    watch(net);
    toLobby();
  }

  // ---------- Baumeister ----------
  function builderLost() {
    enter('menu', () => panel(over, {
      title: 'Glimmertal wurde aktualisiert',
      text: 'Ein anderes Fenster hat den Speicher auf eine neuere Fassung gehoben. Schließe dieses Fenster und öffne Glimmertal neu.',
      buttons: [{ id: 'menu', label: 'Zum Startmenü', primary: true, run: () => showMenu() }],
    }));
  }
  /** Startmenü → Baumeister: allein, ohne Verbindung. Ohne Speicher im Browser gibt es eine Meldung statt des Editors. */
  function chooseBuilderPlace() {
    enter('menu', () => panel(over, {
      title: 'Welchen Ort möchtest du bearbeiten?',
      buttons: [
        { id: 'weidenhang', label: 'Hof Weidenhang', run: () => openBuilder('weidenhang') },
        { id: 'lindhain', label: 'Dorf Lindhain', run: () => openBuilder('lindhain') },
        { id: 'menu', label: 'Zurück', run: () => showMenu() },
      ],
    }));
  }
  async function openBuilder(placeId) {
    if (state !== 'menu') return;
    const t = token;
    let drafts;
    try {
      drafts = createDrafts({ db: await database(), validatePlace, blocks });
    } catch (err) {
      console.warn('[glimmer] Speicher für den Baumeister', err);
      if (!alive(t)) return;
      enter('menu', () => panel(over, {
        title: 'Der Baumeister braucht Speicher',
        text: storeText(err, 'Der Speicher dieses Browsers ist nicht erreichbar. Im privaten Modus lassen sich Entwürfe nicht sichern.'),
        buttons: [{ id: 'menu', label: 'Zum Startmenü', primary: true, run: () => showMenu() }],
      }));
      return;
    }
    if (!alive(t)) return;
    const shipped = PLACES[placeId];
    const origin = WORLD.places.find((p) => p.placeId === placeId).origin;
    enter('builder', () => {
      let keep = true;                   // ungesicherte Änderungen beim Verlassen still sichern
      const ed = mountEditor(stage, {
        blocks, shipped, origin, drafts,
        meta: { seed: EDITOR_SEED, generator: WORLD.generator, bounds: WORLD.bounds },
        onBack: (how) => { if (editor === ed) { keep = how.keep; showMenu(); } },
        async onTestWorld(place, how) {
          if (editor !== ed) return;
          keep = how.keep;
          try { await openTestWorld({ [place.id]: place }, { seed: EDITOR_SEED, name: 'Testwelt aus dem Baumeister', spawnPlace: place.id }); }
          finally { keep = true; }       // kam die Testwelt nicht zustande, steht der Baumeister noch offen
        },
      });
      editor = ed;
      return () => {
        if (editor === ed) editor = null;
        const kept = ed.dispose({ keep });
        settling = settling.then(() => kept);         // die Datenbank schließt erst danach
      };
    });
  }

  /**
   * Neuer Verbindungsversuch: frischer Peer samt Abgleich, die Lobby betreut den Codeaustausch. notice = Grund aus dem
   * Abgleich: die Lobby öffnet dann mit dieser Meldung und wartet auf „Neue Einladung“.
   */
  function toLobby(notice = null) {
    if (!net) return;
    net.hold.clear();
    dropLink();
    const id = ++attempts;
    net.id = id;
    const mine = () => net && net.id === id && state !== 'closed';
    const peer = createPeer({
      iceServers: ICE,
      onMessage(channel, message) {
        if (!mine()) return;
        if (net.sync?.receive(channel, message)) return;
        if (message.type === 'away') { if (check(message, channel).ok) setHold('partner', message.away); return; }
        // Zwischen dem Ende des Abgleichs und der fertigen Partie darf nichts verloren gehen: Die Gastgeberin schickt ihre
        // ersten Revisionen (Inhaltsstand, Morgen), während das Gastgerät seinen Stand noch liest. ready() spielt sie ein.
        if (state === 'syncing' && channel === 'reliable') { (net.early ||= []).push([channel, message]); return; }
        net.play?.receive(channel, message);
      },
      onState(s) {
        if (!mine()) return;
        net.sync?.connection(s);
        if ((s === 'closed' || s === 'failed') && live()) pause(s);
      },
    });
    net.peer = peer;
    net.sync = createSync({
      peer, store: net.store,
      onReady: (info) => { if (mine()) ready(info); },
      onPause: (info) => { if (mine() && live()) pause(info?.reason || 'closed', info); },
      onQuiet: (quiet) => { if (mine()) setHold('quiet', quiet); },
      onChoice: (info) => { if (mine()) choice(info); },
      onSaveAt: (head) => (mine() ? saveAt(head) : Promise.reject(new Error('Sitzung beendet'))),
      onSaved: (info) => { if (mine()) saved(info?.head); },
      onSaveAsk: () => { if (mine()) saveTogether(); },
      describe: () => describeStand(net.store),
    });
    enter('lobby', () => mountLobby(over, {
      peer, role: net.role, notice, unsaved: net.role === 'guest' && isVolatile(net.store),
      onConnected: () => { if (mine()) startSync(); },
      onBack: () => { if (mine()) showMenu(); },
    }));
  }

  /** Beide Kanäle sind offen: Stand festhalten und abgleichen. Die Uhr startet erst nach dem vollständigen Abgleich. */
  async function startSync() {
    const id = net.id;
    enter('syncing', () => panel(over, { title: 'Spielstände werden abgeglichen', text: 'Gleich geht es los.', still: true,
      buttons: [{ id: 'cancel', label: 'Abbrechen', run: () => showMenu() }] }));
    net.early = null;
    try {
      if (net.play) net.head = await net.store.put(net.play.snapshot({ broadcast: false }));
    } catch (err) {
      console.error('[glimmer] Stand festhalten', err);
      if (net && net.id === id) pause('store', { reason: 'store' });
      return;
    }
    if (!net || net.id !== id || state !== 'syncing') return;
    net.sync.begin(net.role);
  }

  /** Auseinandergelaufene Stände: beide wählen, welcher bleibt (technik.md 9.9). */
  function choice(info) {
    if (!net || state !== 'syncing') return;
    if (net.choice) { net.choice.update(info); return; }
    const n = net;
    enter('syncing', () => {
      const view = mountChoice(over, {
        ...info,
        name: worldName(n.store.peek?.() || null),                  // beide Stände sind dieselbe Welt
        chapters: STORY_CHAPTERS,
        onPick: (pick) => { if (n === net) n.sync?.choose(pick); },
        onBack: () => { if (n === net) showMenu(); },
      });
      n.choice = view;
      return () => { if (n.choice === view) n.choice = null; view.dispose(); };
    });
  }

  /** Der Abgleich ist fertig: Partie aufbauen. Gelingt das nicht, erfahren beide den Grund (technik.md 9.9). */
  async function ready(info) {
    const n = net;
    const id = n.id;
    try { await startPlay(info); } catch (err) {
      console.error('[glimmer] Welt starten', err);
      if (n === net && n.id === id && live()) startFailed(err);
    }
  }
  function startFailed(err) {
    try { net.play?.dispose(); } catch (e) { console.error('[glimmer] Partie', e); }
    net.play = null;
    stage.replaceChildren();               // die Spielfläche hängt schon, bevor der Renderer scheitert
    dropNet('start_failed');
    const lift = err?.code === 'lift_failed' ? LIFT_TEXT.failed : err?.code === 'lift_backup' ? (LIFT_TEXT[err.cause?.code] ?? LIFT_TEXT.backup) : null;
    enter('menu', () => panel(over, {
      title: lift ? 'Diese Welt ist noch nicht umgestellt' : 'Die Welt startet auf diesem Gerät nicht',
      text: lift ?? (err?.code === 'no_webgl' ? 'Der Browser stellt keine 3D-Grafik bereit. Schließe andere Tabs, lade die Seite neu oder nimm einen anderen Browser.'
        : 'Beim Laden der Welt ging etwas schief. Der gespeicherte Stand bleibt erhalten.'),
      buttons: [{ id: 'menu', label: 'Zum Startmenü', primary: true, run: () => showMenu() }],
    }));
  }
  /**
   * Eine Welt älterer Fassung vor der ersten Partie: Umstellung zur Probe rechnen, dann den alten Stand als Kopie ablegen (technik.md 18).
   * Gelingt eines davon nicht, beginnt die Partie nicht, und die Welt bleibt, wie sie war. Öffnet jemand eine solche Kopie, bekommt die
   * umgestellte Welt einen eigenen Namen: „(vor dem Update)“ heißt nur, was es ist.
   * → { delta, name, saved } oder null: Delta der Umstellung, neuer Name oder null, Listeneintrag der Kopie oder null
   */
  async function beforeLift(store, checkpoint) {
    const rehearse = (name) => rehearseLift(checkpoint, { name, validate: (cp) => validateWorld(cp, { blocks, validatePlace }) });
    const plain = rehearse(null);
    if (!plain) return null;
    if (isVolatile(store)) return { delta: plain.delta, name: null, saved: null };
    let name, saved;
    try {
      name = await store.liftedName();
      saved = await store.backup();
    } catch (cause) {
      throw Object.assign(new Error('Vor der Umstellung ließ sich keine Kopie anlegen', { cause }), { code: 'lift_backup' });
    }
    return { delta: name ? rehearse(name).delta : plain.delta, name, saved };
  }
  async function startPlay({ head, actorId, lasting = true }) {
    const id = net.id;
    net.partnerLasting = lasting;
    net.store.bind(actorId);
    const checkpoint = await net.store.exportState();
    if (!net || net.id !== id || state !== 'syncing') return;
    // Hat der Abgleich einen anderen Stand gebracht als den der laufenden Partie, entsteht sie daraus neu.
    if (net.play && net.head?.hash !== head.hash) { graphics(null); net.play.dispose(); net.play = null; }
    const n = net;
    const lift = !n.play && n.role === 'host' ? await beforeLift(n.store, checkpoint) : null;
    if (n !== net || n.id !== id || state !== 'syncing') return;
    if (!n.play) {
      n.play = createPlay({
        root: stage, role: n.role, actorId, checkpoint,
        send: (channel, message) => (n === net && n.peer ? n.peer.send(channel, message) : false),
        onGap: () => { if (n === net && n.play && (state === 'playing' || held())) pause('gap'); },
        onMenu: () => { if (n === net && inPlay()) gameMenu(); },
        blocked: () => !!(closeGameMenu || closeHelp || dark?.off || upright),
        covered: () => !!(dark?.off || upright),       // eine Tafel über allem: Was sich sonst selbst Platz schafft, wartet
        onScene: () => { if (n === net) { closeGameMenu?.(); closeHelp?.(); } },       // eine Szene oder der Abspann beginnt: das Menü geht zu wie jede Tafel
        onDelta: (delta) => journal(n, delta),
        onContext: (what) => { if (n === net) graphics(what); },
      });
    } else n.play.resync();
    n.head = head;
    // Die Umstellung kommt vor allem, was die andere inzwischen geschickt hat: Sie rechnet mit dem abgeglichenen Stand
    let lifted = null;
    if (lift) {
      n.play.lift(lift.delta);
      lifted = keep(n);                    // gleich schreiben: Erst dann heißt die Welt umgestellt, und die Liste kennt ihren Namen
    }
    const both = n.store.confirmed?.();
    const aside = n.store.aside?.();
    showSave(lasting && both && both.hash === head.hash ? 'both' : 'idle');
    enter('playing');
    // Was seit dem Ende des Abgleichs ankam, in seiner Reihenfolge einspielen (Älteres als der Stand verwirft die Partie selbst)
    const early = n.early || [];
    n.early = null;
    for (const [channel, message] of early) { try { n.play.receive(channel, message); } catch (err) { console.error('[glimmer] Nachricht', err); } }
    if (aside) n.play.notify(`Auf diesem Gerät lag ein anderer Stand dieser Welt. Er ist nicht verloren: Im Startmenü heißt er „${aside.name}“.`);
    if (lift?.saved) lifted.then((done) => {
      if (done && n === net) n.play?.notify(`Eure Welt ist auf die neue Fassung umgestellt${lift.name ? ` und heißt jetzt „${lift.name}“` : ''}. Der Stand von vorher liegt im Startmenü als „${lift.saved.name}“.`);
    });
    tellAway();                            // beim ersten Verbinden ist eine oft noch im Messenger
    if (n === net && state === 'playing') { if (n.hold.size) halt(); else n.play.setRunning(true); }
    if (isTestWorld(head.worldId)) library().then((l) => pruneTests(l, head.worldId)).catch(() => {});
  }

  // ---------- Anhalten mit offener Verbindung (technik.md 9.9) ----------
  /** Angehalten, weil ein Grund in net.hold steht. Nach einem Verbindungsende ist die Menge leer. */
  const held = () => state === 'paused' && !!net?.hold.size;
  const live = () => state === 'playing' || state === 'syncing' || state === 'saving' || held();
  /**
   * Einen Grund setzen oder aufheben. In der Partie hält der erste an, mit dem letzten geht es weiter. Beim Abgleich und beim Sichern
   * wird er nur gemerkt, danach entscheiden startPlay() und saveTogether().
   */
  function setHold(reason, on) {
    if (!net?.peer || !live() || net.hold.has(reason) === on) return;
    const was = held();
    if (on) net.hold.add(reason); else net.hold.delete(reason);
    if (state === 'playing') halt();
    else if (was && net.hold.size) showHold();
    else if (was) { enter('playing'); net.play.setRunning(true); }
  }
  /** Anhalten und den Stand schreiben. Die letzte Revision der Gastgeberin geht mit, sonst fehlte sie der Gegenseite beim Weiterspielen. */
  function halt() {
    net.play.setRunning(false);
    showHold();
    keep(net);
  }
  function showHold() {
    enter('paused', () => panel(over, {
      title: 'Kurze Pause',
      text: net.hold.has('partner') ? `${net.play.partnerName() || PARTNER} ist gerade nicht am Spiel. Es geht von selbst weiter.`
        : net.hold.has('quiet') ? 'Die Verbindung hängt gerade. Wir versuchen es weiter, ihr müsst nichts tun.'
        : 'Du bist gerade nicht am Spiel. Es geht von selbst weiter.',
      still: true,
      buttons: [
        { id: 'again', label: 'Neu verbinden', run: () => toLobby() },
        { id: 'menu', label: 'Zum Startmenü', run: () => showMenu() },
      ],
    }));
  }
  /** Der anderen sagen, ob diese Seite verdeckt ist, und selbst anhalten oder weiterlaufen. */
  function tellAway() {
    if (!net?.peer || !net.play || state === 'syncing' || !live()) return;
    const away = document.visibilityState === 'hidden';
    if (net.hold.has('self') === away) return;
    net.peer.send('reliable', { type: 'away', away });
    setHold('self', away);
  }

  /**
   * Die Partie hält an. Verbindungsverlust und Lücke führen über eine Pausenansicht zurück in die Lobby. Jeder andere Grund
   * aus dem Abgleich (Fassung, Übertragung, Speicher) öffnet die Lobby gleich mit der passenden Meldung.
   */
  function pause(reason, info = null) {
    if (!net || state === 'closed' || (state === 'paused' && !held())) return;
    net.hold.clear();
    net.play?.setRunning(false);
    const kept = !net.play ? Promise.resolve(net.store.head?.() ?? null)
      : reason !== 'gap' && reason !== 'store' ? keep(net, { broadcast: false }) : Promise.resolve(null);
    if (!(reason in PAUSE_TEXT)) { toLobby(info || { reason }); return; }
    dropLink();
    const again = net.role === 'host' ? 'Neue Einladung' : 'Erneut beitreten';
    const left = reason === 'left';
    const buttons = [
      { id: 'again', label: again, primary: !left, run: () => toLobby() },
      { id: 'menu', label: 'Zum Startmenü', primary: left, run: () => showMenu() },
    ];
    enter('paused', () => panel(over, {
      title: left ? `${net.play?.partnerName() || PARTNER} hat das Spiel verlassen` : net.play ? 'Die Welt hält an' : 'Keine Verbindung',
      text: PAUSE_TEXT[reason] || describePause(info || { reason }, net.role),
      still: left,
      buttons: left ? buttons.reverse() : buttons,
    }));
    // „Gesichert“ steht erst da, wenn es stimmt: nach dem Schreiben und nur mit einem Speicher, der das Schließen übersteht
    const t = token;
    if (KEPT_TEXT[reason] && net.store.flush) kept.then((head) => { if (head && alive(t)) over.querySelector('.glim-panel p').textContent = KEPT_TEXT[reason]; });
  }

  // ---------- Gemeinsam sichern (technik.md 9.9) ----------
  /** Gastgeberin: Partie anhalten, schreiben, die Gegenseite schreiben lassen, beide Quittungen abwarten. */
  async function saveTogether() {
    if (!net?.play || !net.sync || net.role !== 'host' || state !== 'playing') return false;
    const n = net;
    const id = n.id;
    if (isVolatile(n.store)) { n.play.notify(VOLATILE_TEXT.host); return false; }      // auch die Gegenseite bestätigt dann nichts
    enter('saving');
    n.play.setRunning(false, { keep: true });
    showSave('saving');
    let ok = false;
    let why = null;
    let local = null;
    try {
      local = await n.store.put(n.play.snapshot());
      n.head = local;
      await n.store.flush?.();
      const both = await n.sync.save(local);
      await n.store.confirm?.(both || local);
      ok = true;
    } catch (err) {
      console.warn('[glimmer] Gemeinsam sichern', err);
      why = err?.remote === 'volatile' ? 'volatile' : err?.reason || err?.code || err?.message || null;
    }
    if (n !== net || n.id !== id || state !== 'saving') return ok;
    if (n.hold.size) { n.play.setRunning(false); showHold(); } else { enter('playing'); n.play.setRunning(true); }
    showSave(ok ? 'both' : local ? 'local' : 'error');
    n.play.notify(ok ? 'Auf beiden Geräten gesichert.' : SAVE_TEXT[why] || (local ? 'Nur auf diesem Gerät gesichert.' : 'Der Stand ließ sich nicht sichern.'));
    return ok;
  }
  /** Die Gegenseite sichert gemeinsam: den eigenen Stand schreiben und den Kopf melden. Ohne dauerhaften Speicher sagt der Code es ihr. */
  async function saveAt() {
    const n = net;
    if (isVolatile(n.store)) {
      n.play?.notify(VOLATILE_TEXT.guest);
      throw Object.assign(new Error(VOLATILE_TEXT.guest), { code: 'volatile' });
    }
    showSave('saving');
    const head = n.play ? await n.store.put(n.play.snapshot()) : n.store.head();
    await n.store.flush?.();
    n.head = head;
    return head;
  }
  async function saved(head) {
    const n = net;
    try {
      if (head) await n.store.confirm?.(head);
      if (n !== net) return;
      showSave('both');
      n.play?.notify('Auf beiden Geräten gesichert.');
    } catch (err) { storeTrouble(n, err); }
  }
  /** Spielmenü: das Gastgerät bittet die Gastgeberin, die Gastgeberin sichert selbst. */
  function askSave() {
    if (!net?.play || state !== 'playing') return;
    if (net.role === 'host') { saveTogether(); return; }
    const sent = net.sync?.askSave?.();
    const text = !net.partnerLasting && !isVolatile(net.store) ? VOLATILE_TEXT.partner : 'Sicherung angefragt …';      // die Gastgeberin erfährt es trotzdem
    net.play.notify(sent ? text : 'Gerade lässt sich nicht sichern.');
  }

  /**
   * Fokus zurück, wenn eine Fläche über der Partie zugeht. Was ihn vorher hatte, kann inzwischen verborgen sein: dann die laufende
   * Szene (steht eine Entscheidung da, die erste Antwort), sonst die Spielfläche.
   */
  function refocus(before) {
    const scene = stage.querySelector('.glim-scene[data-open="true"]');
    for (const el of [before === scene ? null : before, scene?.querySelector('[data-answer]'), scene, stage.querySelector('.glim-play canvas')]) {
      if (!el || !root.contains(el)) continue;
      el.focus({ preventScroll: true });
      if (document.activeElement === el) return;
    }
  }

  /** Seite „Steuerung“ (ui/controls.js) über Partie, Startmenü oder Lobby. In der Partie ruht die Bedienung so lange wie beim Spielmenü. */
  function showControls() {
    if (closeHelp || dark?.off || state === 'closed' || state === 'builder') return;      // „Das Bild ist weg“ bleibt die oberste Tafel
    closeGameMenu?.();
    const before = document.activeElement;
    const { touch, both } = deviceOf(net?.play ? stage.querySelector('.glim-play') : null);
    net?.play?.calm();
    const done = (close) => () => {
      const held = document.activeElement === document.body || over.contains(document.activeElement);
      closeHelp = null;
      close?.();
      if (held) refocus(before);
    };
    const close = mountControls(over, { touch, both, has: (id) => !net?.play || net.play.has(id), onClose: done(null) });
    closeHelp = done(close);
  }

  /**
   * Esc in der Partie: kleines Menü über der weiterlaufenden Welt. focus: Kennung des Knopfs, der den Fokus erhält.
   * Ist es schon offen, schließt der Aufruf es. Solange es offen ist, ruht die Bedienung der Partie (blocked).
   * Beginnt eine Szene oder der Abspann, geht es zu (onScene). Über einer laufenden Szene geöffnet, behält es Tasten und Fokus, bis es zugeht.
   */
  function gameMenu(focus = null) {
    if (closeGameMenu || closeHelp) { (closeGameMenu || closeHelp)(); return; }
    if (leave || !net || dark?.off) return;
    let off = null;
    const openedAt = focus ? -Infinity : performance.now();
    const before = document.activeElement;
    const closeMenu = () => {
      const held = document.activeElement === document.body || over.contains(document.activeElement);
      off?.();
      if (closeGameMenu === closeMenu) closeGameMenu = null;
      if (held) refocus(before);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        // Zeigerfreigabe und Taste gehören zu einer Betätigung, gehaltenes Esc ebenso (ui/input.js · menuAt)
        if (!e.repeat && performance.now() - openedAt >= 400) closeMenu();
        return true;
      }
      const box = over.querySelector('.glim-panel');
      return e.key === 'Tab' ? trapTab(box, e) : arrowFocus(box, e.key);
    };
    // Lautstärke je Gerät: ein Druck stellt die nächste Stufe, nach „laut“ folgt „aus“ (technik.md 11.11)
    const audio = net.play?.audio() || null;
    const volume = (id, name) => {
      const now = VOLUME_STEPS.reduce((best, s) => (Math.abs(s.value - audio[id]) < Math.abs(best.value - audio[id]) ? s : best));
      const next = VOLUME_STEPS[(VOLUME_STEPS.indexOf(now) + 1) % VOLUME_STEPS.length];
      return { id, label: `${name}: ${now.label}`, run: () => { net?.play?.audio({ [id]: next.value }); closeMenu(); gameMenu(id); } };
    };
    // Sichtweite je Gerät: ein Druck stellt die nächste Stufe, nach „weit“ folgt „nah“
    const range = () => {
      const i = VIEW_STEPS.findIndex((s) => s.value === net.play.view());
      return { id: 'view', label: `Sichtweite: ${VIEW_STEPS[i].label}`, run: () => { net?.play?.view(VIEW_STEPS[(i + 1) % VIEW_STEPS.length].value); closeMenu(); gameMenu('view'); } };
    };
    off = panel(over, {
      title: worldName(net.store.peek?.() || null),
      text: 'Die Welt läuft weiter, solange ihr verbunden seid.',
      buttons: [
        { id: 'resume', label: 'Weiter', primary: true, run: closeMenu },
        { id: 'save', label: 'Gemeinsam sichern', run: () => { closeMenu(); askSave(); } },
        { id: 'avatar', label: 'Figur gestalten', run: () => { closeMenu(); net?.play?.openAvatar(); } },
        { id: 'home', label: 'Zum Hof zurück', note: 'Wenn du feststeckst: Du stehst sofort wieder am Hof.', run: () => { closeMenu(); net?.play?.goHome(); } },
        { id: 'photo', label: 'Foto aufnehmen', run: () => { closeMenu(); net?.play?.photo(); } },
        { id: 'controls', label: 'Steuerung', run: () => showControls() },
        ...(audio ? [volume('sound', 'Klang'), volume('music', 'Musik'), volume('voice', 'Stimmen')] : []),
        ...(net.play ? [range()] : []),
        ...(screen.supported ? [{ id: 'fullscreen', label: screen.label, run: () => { screen.toggle(); closeMenu(); } }] : []),
        { id: 'menu', label: 'Zum Startmenü', run: () => showMenu() },
      ],
      onKey,
    });
    net.play?.calm();
    if (focus) over.querySelector(`.glim-panel button[data-act="${focus}"]`)?.focus({ preventScroll: true });
    closeGameMenu = closeMenu;
  }

  // Die Gastgeberin überführt regelmäßig Uhr und Figuren in eine Revision: so gehen bei einem Absturz höchstens Sekunden verloren.
  const keeper = setInterval(() => {
    if (state !== 'playing' || net?.role !== 'host' || !net.play) return;
    try { net.play.snapshot(); } catch (err) { console.error('[glimmer] Zwischenstand', err); }
  }, KEEP_EVERY);
  /** Alles Vorgemerkte dauerhaft schreiben. */
  const secure = async () => {
    if (!net?.play) return;
    const n = net;
    if (state === 'playing' && n.role === 'host') { try { n.play.snapshot(); } catch (err) { console.error('[glimmer] Zwischenstand', err); } }
    await n.store.flush?.().catch((err) => storeTrouble(n, err));
  };
  /** Verlässt die Spielerin den Tab, steht alles Vorgemerkte dauerhaft, und beide Partien halten an, bis sie zurück ist. */
  const onHide = () => {
    if (!net?.play) return;
    if (document.visibilityState === 'hidden') secure();
    tellAway();
  };
  document.addEventListener('visibilitychange', onHide);
  // Neuladen und geschlossener Tab: Dieser Lauscher steht vor dem des Peers, der die Verbindung schließt
  const onLeave = () => { net?.sync?.leave('left'); };
  window.addEventListener('pagehide', onLeave);

  showMenu();

  return {
    get state() { return state; },
    get play() { return net?.play || null; },
    get net() { return net; },
    get editor() { return editor; },
    features,
    screen,
    versions: VERSIONS,
    alive,
    library,
    createWorld,
    openProbe,
    openWorld,
    joinWorld,
    openBuilder,
    saveTogether,
    askSave,
    showControls,
    /** Löst auf, sobald der letzte Schnappschuss einer verlassenen Welt steht. */
    settled: () => settling,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Beendet jeden Zweig: erst keine neue Arbeit mehr annehmen, dann Partie, Abgleich und Verbindung freigeben. */
    close() {
      if (state === 'closed') return;
      enter('closed');
      clearInterval(keeper);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
      turnWatch.disconnect();
      frontWatch.disconnect();
      coarse.removeEventListener('change', checkTurn);
      upright?.();
      screen.dispose();
      dropNet();
      const held = db;
      const books = lib;
      db = null;
      lib = null;
      settling.then(() => books?.then((l) => l.close(), () => {})).catch(() => {}).then(() => held?.then((d) => d.close(), () => {}));
      listeners.clear();
      stage.remove();
      over.remove();
    },
  };
}
