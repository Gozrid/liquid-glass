// session.js — Glimmertal: Sitzungszustände und Verdrahtung der Module. Eigentümer: Integration (I).
//
// Zustände: menu → lobby → syncing → playing → paused (→ lobby → syncing), saving, builder (vom Menü allein), closed.
// Die Partie (play.js) bleibt über paused/lobby/syncing hinweg bestehen und liegt unter der jeweiligen Ansicht. Startmenü,
// Lobby, Abgleich und Pause hängen sich in die Ebene darüber. Ein Zustandswechsel räumt die vorherige Ansicht ab.
// Asynchrone Rückmeldungen prüfen `alive(token)` bzw. gehören zu einem Verbindungsversuch (`net.id`): Zusagen eines früheren
// Zweigs, eines früheren Beitritts oder eines geschlossenen Fensters verfallen.
//
// createSession({ win, root, args }) → { state, features, play, net, editor, on(fn) → abmelden, close() }
// Prüfhaken: root._glimmer = { session } (setzt glimmer.js). session.play ist die laufende Partie (play.debug), session.net
// der aktuelle Verbindungsversuch ({ role, peer, sync, store, head }), session.editor der offene Baumeister (editor.debug).
//
// Baumeister: Die Datenbank `fableos-glimmer` öffnet sich beim ersten Betreten einmal je Fenster und schließt mit ihm. Der
// Editor arbeitet allein in einer eigenen Welt mit festem Startwert. „Testwelt anlegen“ öffnet daraus eine neue Koop-Welt
// mit derselben Landschaft, in der der Entwurf den mitgelieferten Ort ersetzt.

import { h } from '../../../../core/util.js';
import { style } from '../../../kit.js';
import { STAGE, VERSIONS } from './versions.js';
import { mountStart } from './ui/start.js';
import { mountLobby, describePause } from './ui/lobby.js';
import { newWorld, createVolatileStore } from './state.js';
import { WORLD, PLACES, blockTable, worldPlaces } from './content/catalog.js';
import { validatePlace } from './place-format.js';
import { openDb } from './save/db.js';
import { createDrafts } from './save/drafts.js';
import { mountEditor } from './builder/editor.js';
import { createPeer } from './net/peer.js';
import { createSync } from './net/sync.js';
import { createPlay } from './play.js';

style('glimmer-session', `
.glim-stage { position: absolute; inset: 0; display: flex; flex-direction: column; }
.glim-over { position: absolute; inset: 0; display: flex; flex-direction: column; pointer-events: none; z-index: 10; }
.glim-over > * { pointer-events: auto; }
.glim-over:empty { display: none; }
.glim-panel { display: grid; place-items: center; flex: 1; min-height: 0; padding: 24px 18px; background: rgba(12, 22, 36, .62); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); color: #f6f1e4; }
.glim-panel-box { display: flex; flex-direction: column; align-items: center; gap: 12px; width: min(380px, 100%); padding: 22px 20px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 18px; background: rgba(20, 35, 58, .88); text-align: center; }
.glim-panel h2 { margin: 0; font-size: 20px; font-weight: 700; }
.glim-panel p { margin: 0; font-size: 13.5px; line-height: 1.45; color: rgba(246, 241, 228, .8); }
.glim-panel-btns { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 4px; }
.glim-panel button { min-height: 44px; padding: 8px 14px; border: .5px solid rgba(255, 232, 180, .3); border-radius: 12px; background: rgba(255, 244, 214, .12); color: inherit; font: inherit; font-size: 14.5px; font-weight: 600; }
.glim-panel button.primary { background: #ffd27a; border-color: #ffd27a; color: #2a2210; }
.glim-panel button:hover { filter: brightness(1.12); }
.glim-panel button:focus-visible { outline: 2px solid #ffe2a6; outline-offset: 2px; }
`);

const NEXT = {
  menu: ['lobby', 'builder', 'closed'],
  lobby: ['menu', 'syncing', 'paused', 'closed'],
  syncing: ['playing', 'lobby', 'paused', 'menu', 'closed'],
  playing: ['paused', 'lobby', 'saving', 'menu', 'closed'],
  paused: ['lobby', 'syncing', 'menu', 'closed'],
  saving: ['playing', 'menu', 'closed'],
  builder: ['menu', 'lobby', 'closed'],
  closed: [],
};

const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
/** Lokale Prüfungen verbinden sich ohne Hilfe; über das Internet hilft wie bei Sperrzone ein öffentlicher STUN-Dienst. */
const ICE = LOCAL ? [] : [{ urls: 'stun:stun.l.google.com:19302' }];

/** Landschaft des Baumeisters und der daraus angelegten Testwelten. */
const EDITOR_SEED = 20261202;
/** Welcher mitgelieferte Ort im Baumeister liegt. Phase 3 ergänzt Lindhain und eine Auswahl im Startmenü. */
const EDITOR_PLACE = 'weidenhang';

const PAUSE_TEXT = {
  closed: 'Die Verbindung ist getrennt. Die Welt hält an, bis ihr wieder verbunden seid.',
  failed: 'Die Verbindung kam nicht zustande.',
  gap: 'Es fehlen Änderungen der anderen Seite. Verbindet euch neu, dann wird der Stand abgeglichen.',
};

function panel(over, { title, text, buttons = [] }) {
  const el = h('div.glim-panel', { dataset: { view: 'panel' } }, h('div.glim-panel-box',
    h('h2', title), text ? h('p', text) : null,
    buttons.length ? h('div.glim-panel-btns', buttons.map((b) => h('button', { type: 'button', class: b.primary ? 'primary' : '', dataset: { act: b.id }, onclick: b.run }, b.label))) : null));
  over.append(el);
  el.querySelector('button')?.focus({ preventScroll: true });
  return () => el.remove();
}

export function createSession({ win, root, args = {} }) {
  let state = null;
  let token = 0;                 // wächst mit jedem Zustandswechsel
  let leave = null;              // Aufräumen der sichtbaren Ansicht
  let net = null;                // { id, role, store, peer, sync, play, head }
  let attempts = 0;
  let editor = null;             // offener Baumeister
  let db = null;                 // Promise der Datenbank dieses Fensters
  const listeners = new Set();

  const stage = h('div.glim-stage');     // die Partie
  const over = h('div.glim-over');       // Startmenü, Lobby, Abgleich, Pause
  root.append(stage, over);

  // Welche Wege das Startmenü anbietet – die Integration schaltet sie mit jeder Lieferung frei.
  const features = { open: true, join: true, build: true };

  const alive = (t) => state !== 'closed' && t === token;

  function enter(next, mount = null) {
    if (state === 'closed') return false;
    if (state !== null && state !== next && !NEXT[state].includes(next)) {
      console.warn(`[glimmer] Wechsel ${state} → ${next} ist nicht vorgesehen`);
      return false;
    }
    const prev = leave;
    leave = null;
    try { prev?.(); } catch (err) { console.error('[glimmer] Aufräumen', err); }
    state = next;
    token += 1;
    root.dataset.state = next;
    if (mount) {
      try { leave = mount(token) || null; } catch (err) { console.error(`[glimmer] ${next}`, err); }
    }
    for (const fn of [...listeners]) { try { fn(next); } catch (err) { console.error(err); } }
    return true;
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
  function dropNet() {
    if (!net) return;
    dropLink();
    try { net.play?.dispose(); } catch (err) { console.error('[glimmer] Partie', err); }
    net = null;
  }

  function showMenu() {
    dropNet();
    enter('menu', () => mountStart(over, {
      onOpen: features.open ? () => openWorld() : null,
      onJoin: features.join ? () => joinWorld() : null,
      onBuild: features.build ? () => openBuilder() : null,
      stage: STAGE,
    }));
  }

  // ---------- Baumeister ----------
  /** Eine Verbindung zur Datenbank je Fenster. Hebt ein anderes Fenster die Fassung an, öffnet der nächste Zugriff neu. */
  function database() {
    if (!db) {
      const opening = openDb({ onVersionChange: () => { if (db === opening) db = null; if (state === 'builder') builderLost(); } });
      db = opening;
      opening.catch(() => { if (db === opening) db = null; });
    }
    return db;
  }
  function builderLost() {
    enter('menu', () => panel(over, {
      title: 'Glimmertal wurde aktualisiert',
      text: 'Ein anderes Fenster hat den Speicher auf eine neuere Fassung gehoben. Schließe dieses Fenster und öffne Glimmertal neu.',
      buttons: [{ id: 'menu', label: 'Zum Startmenü', primary: true, run: () => showMenu() }],
    }));
  }
  /** Startmenü → Baumeister: allein, ohne Verbindung. Ohne Speicher im Browser gibt es eine Meldung statt des Editors. */
  async function openBuilder() {
    if (state !== 'menu') return;
    const t = token;
    let drafts;
    const blocks = blockTable();
    try {
      drafts = createDrafts({ db: await database(), validatePlace, blocks });
    } catch (err) {
      console.warn('[glimmer] Speicher für den Baumeister', err);
      if (!alive(t)) return;
      enter('menu', () => panel(over, {
        title: 'Der Baumeister braucht Speicher',
        text: err?.code === 'blocked' ? 'Ein anderes Fenster hält den Speicher von Glimmertal noch offen. Schließe es und versuche es erneut.'
          : 'Der Speicher dieses Browsers ist nicht erreichbar. Im privaten Modus lassen sich Entwürfe nicht sichern.',
        buttons: [{ id: 'menu', label: 'Zum Startmenü', primary: true, run: () => showMenu() }],
      }));
      return;
    }
    if (!alive(t)) return;
    const shipped = PLACES[EDITOR_PLACE];
    const origin = WORLD.places.find((p) => p.placeId === EDITOR_PLACE).origin;
    enter('builder', () => {
      const ed = mountEditor(stage, {
        blocks, shipped, origin, drafts,
        meta: { seed: EDITOR_SEED, generator: WORLD.generator, bounds: WORLD.bounds },
        onBack: () => { if (editor === ed) showMenu(); },
        onTestWorld: (place) => { if (editor === ed) openWorld({ [place.id]: place }, { seed: EDITOR_SEED }); },
      });
      editor = ed;
      return () => { if (editor === ed) editor = null; ed.dispose(); };
    });
  }

  /** Gastgeberin: neue Welt anlegen (overrides ersetzt mitgelieferte Orte durch Entwürfe) und zur Lobby. */
  async function openWorld(overrides = {}, { seed } = {}) {
    const t = token;
    const checkpoint = newWorld({ seed, generator: WORLD.generator, bounds: WORLD.bounds, places: worldPlaces(overrides), startItems: WORLD.startItems });
    const store = createVolatileStore({ actorId: Object.keys(checkpoint.actors)[0] });
    await store.put(checkpoint);
    if (!alive(t)) return;
    net = { id: 0, role: 'host', store, peer: null, sync: null, play: null, head: null };
    toLobby();
  }
  function joinWorld() {
    net = { id: 0, role: 'guest', store: createVolatileStore(), peer: null, sync: null, play: null, head: null };
    toLobby();
  }

  /**
   * Neuer Verbindungsversuch: frischer Peer samt Abgleich, die Lobby betreut den Codeaustausch. notice = Grund aus dem
   * Abgleich: die Lobby öffnet dann mit dieser Meldung und wartet auf „Neue Einladung“.
   */
  function toLobby(notice = null) {
    if (!net) return;
    dropLink();
    const id = ++attempts;
    net.id = id;
    const mine = () => net && net.id === id && state !== 'closed';
    const peer = createPeer({
      iceServers: ICE,
      onMessage(channel, message) {
        if (!mine()) return;
        if (net.sync?.receive(channel, message)) return;
        net.play?.receive(channel, message);
      },
      onState(s) {
        if (!mine()) return;
        net.sync?.connection(s);
        if ((s === 'closed' || s === 'failed') && (state === 'playing' || state === 'syncing')) pause(s);
      },
    });
    net.peer = peer;
    net.sync = createSync({
      peer, store: net.store,
      onReady: (info) => { if (mine()) ready(info); },
      onPause: (info) => { if (mine() && (state === 'playing' || state === 'syncing')) pause(info?.reason || 'closed', info); },
    });
    enter('lobby', () => mountLobby(over, {
      peer, role: net.role, notice,
      onConnected: () => { if (mine()) startSync(); },
      onBack: () => { if (mine()) showMenu(); },
    }));
  }

  /** Beide Kanäle sind offen: Stand festhalten und abgleichen. Die Uhr startet erst nach dem vollständigen Abgleich. */
  async function startSync() {
    const id = net.id;
    enter('syncing', () => panel(over, { title: 'Spielstände werden abgeglichen', text: 'Gleich geht es los.' }));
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

  async function ready({ head, actorId }) {
    const id = net.id;
    net.store.bind(actorId);
    const checkpoint = await net.store.exportState();
    if (!net || net.id !== id || state !== 'syncing') return;
    // Hat der Abgleich einen anderen Stand gebracht als den der laufenden Partie, entsteht sie daraus neu.
    if (net.play && net.head?.hash !== head.hash) { net.play.dispose(); net.play = null; }
    if (!net.play) {
      net.play = createPlay({
        root: stage, role: net.role, actorId, checkpoint,
        send: (channel, message) => (net?.peer ? net.peer.send(channel, message) : false),
        onGap: () => { if (net?.play && state === 'playing') pause('gap'); },
        onMenu: () => { if (net && state === 'playing') gameMenu(); },
      });
    } else net.play.resync();
    net.head = head;
    enter('playing');
    net.play.setRunning(true);
  }

  /**
   * Die Partie hält an. Verbindungsverlust und Lücke führen über eine Pausenansicht zurück in die Lobby. Jeder andere Grund
   * aus dem Abgleich (Fassung, Übertragung, Speicher) öffnet die Lobby gleich mit der passenden Meldung.
   */
  function pause(reason, info = null) {
    if (!net || state === 'paused' || state === 'closed') return;
    net.play?.setRunning(false);
    if (!(reason in PAUSE_TEXT)) { toLobby(info || { reason }); return; }
    dropLink();
    const again = net.role === 'host' ? 'Neue Einladung' : 'Erneut beitreten';
    enter('paused', () => panel(over, {
      title: net.play ? 'Die Welt hält an' : 'Keine Verbindung',
      text: PAUSE_TEXT[reason] || describePause(info || { reason }, net.role),
      buttons: [
        { id: 'again', label: again, primary: true, run: () => toLobby() },
        { id: 'menu', label: 'Zum Startmenü', run: () => showMenu() },
      ],
    }));
  }

  /** Esc in der Partie: kleines Menü über der weiterlaufenden Welt. */
  function gameMenu() {
    if (leave) return;
    let off = null;
    const closeMenu = () => { off?.(); if (leave === closeMenu) leave = null; };
    off = panel(over, {
      title: 'Glimmertal',
      text: 'Die Welt läuft weiter, solange ihr verbunden seid.',
      buttons: [
        { id: 'resume', label: 'Weiter', primary: true, run: closeMenu },
        { id: 'menu', label: 'Zum Startmenü', run: () => showMenu() },
      ],
    });
    leave = closeMenu;
  }

  showMenu();

  return {
    get state() { return state; },
    get play() { return net?.play || null; },
    get net() { return net; },
    get editor() { return editor; },
    features,
    versions: VERSIONS,
    alive,
    openWorld,
    joinWorld,
    openBuilder,
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    /** Beendet jeden Zweig: erst keine neue Arbeit mehr annehmen, dann Partie, Abgleich und Verbindung freigeben. */
    close() {
      if (state === 'closed') return;
      enter('closed');
      dropNet();
      const held = db;
      db = null;
      held?.then((d) => d.close(), () => {});
      listeners.clear();
      stage.remove();
      over.remove();
    },
  };
}
