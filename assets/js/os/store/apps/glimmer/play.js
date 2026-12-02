// play.js — Glimmertal: die laufende Partie auf einem Gerät. Eigentümer: Integration (I).
// Baut aus einem Zwischenstand Welt, Simulation, Spielfläche, Eingabe und HUD zusammen, übersetzt Eingaben in Aktionen und
// verarbeitet die Nachrichten der Gegenstelle. Die Gastgeberin (role 'host') rechnet die Simulation im festen Schritt und
// verschickt Stände. Das Gastgerät sendet Eingaben und spielt Bestätigtes ein.
//
// createPlay({ root, role, actorId, checkpoint, send, onGap, onMenu, onDelta, solo }) → {
//   receive(channel, message) → boolean     Nachrichten action, delta, result, move, pose
//   setRunning(boolean)                     Uhr und Eingabe anhalten bzw. fortsetzen (Pause bei Verbindungsverlust)
//   snapshot({ broadcast }) → Checkpoint    Gastgeberin: Uhr und Figuren in eine Revision überführen, dann den Stand lesen
//   resync()                                nach einem erneuten Abgleich: offene Bauwünsche verwerfen
//   setSave(kind)                           Sicherungsanzeige im HUD: 'idle' | 'saving' | 'local' | 'both' | 'error'
//   notify(text)                            kurze Meldung im HUD
//   openAvatar()                            Figuren-Editor über der Partie (Spielmenü der Sitzung)
//   closeViews() → boolean                  schließt Rad, Inventar und Figuren-Editor; true, wenn etwas offen war
//   debug                                   Prüfhaken, siehe unten
//   dispose()
// }
// send(channel, message) → boolean verschickt an die Gegenstelle (fehlt die Verbindung: false). solo: true lässt die
// Gastgeberin ohne Gegenstelle laufen. onDelta(delta) meldet jede Revision dieses Geräts in ihrer Reihenfolge: die Sitzung
// schreibt damit das Journal (technik.md 9.2).
// Die Fläche `.glim-play` (stage.js) trägt Zeichenfläche, Touch-Ebene (input.js) und HUD. Eingaben hängen nur an ihr.
//
// Phase 1 (technik.md 9.4 bis 9.10): Die Datensätze inventory, look, gesture und ghost spiegelt die Partie aus den Deltas.
// Uhrzeit und Himmel folgen dem Schritt der Simulation. Was eine Figur in der Hand hält, reist mit `move` und `pose`.
//
// Hofprobe 1K (technik.md 10.7): Die Regeln sind `withChapter({ ...baseRules, ...farmRules }, Kapitel)`. Die Datensätze thread,
// field, story und ability spiegelt die Partie wie die der Phase 1. Auslöser `thread` hält den Glimmerfaden auf den Blickpunkt
// oder löst ihn, `use` wirkt nach dem Zielblock (Saatgut nehmen, Gras hacken, säen). Je Bild gehen aktive Fäden, ihr Punktlicht,
// beleuchtetes Saatgut und das Ziel des Schritts an die Darstellung, der Schritt ans HUD.

import { blockTable, WORLD, startBar, CHAPTERS, chapterOf } from './content/catalog.js';
import { gestureDef, gestureActive } from './content/gestures.js';
import { itemDef } from './content/items.js';
import { THREAD_RANGE, THREAD_LIGHT, threadActive, litCells } from './content/thread.js';
import { SEED_SOURCES, cropOfSeed } from './content/farm.js';
import { createWorld } from './world/chunks.js';
import { moveBody, BODY, raycast } from './world/collision.js';
import { createSimulation, baseRules } from './sim/actions.js';
import { farmRules } from './sim/farm.js';
import { withChapter, chapterView } from './sim/story.js';
import { PITCH_LIMIT } from './sim/movement.js';
import { barOf } from './sim/inventory.js';
import { timeOf, DAY_START, DAY_TICKS, TICKS_PER_MINUTE } from './sim/clock.js';
import { skyAt } from './render/sky.js';
import { aimFrom, EYE } from './render/camera.js';
import { mountFigure } from './render/figure.js';
import { createStage } from './stage.js';
import { attachInput } from './ui/input.js';
import { mountHud, targetMarks, mountInventory } from './ui/hud.js';
import { mountAvatar, mountGestureWheel } from './ui/avatar.js';
import { savePhoto } from './ui/photo.js';

const POSE_DELAY = 100;         // ms, die das Gastgerät hinter den empfangenen Ständen zeichnet
const MOVE_EVERY = 1000 / 30;   // ms zwischen zwei Bewegungsmeldungen des Gastgeräts
const STALE_INPUT = 500;        // ms ohne Bewegungsmeldung, nach denen die andere Figur stehen bleibt
// Schwaches Licht an der eigenen Figur (technik.md 9.4). Mit 4,5/0,3 lag es schon ab zwei Blöcken unter minLight des Renderers
// (0,16): Boden und Wand in Griffweite waren in der Tiefe nicht heller als die Biegung zehn Blöcke voraus (Lichtprobe 1I).
const OWN_GLOW = { radius: 6, strength: 0.45 };
const HAND = 1.15;              // Höhe eines gehaltenen Lichts über dem Fußpunkt
const SELF_HIDE = 1.2;           // rückt die Schulterkamera näher an den Kopf (Wand im Rücken), entfällt die eigene Figur im Bild
const LOOK_RANGE = 48;          // so weit reicht der Blick für „Schau hier!“ (die Regel erlaubt 64)
const MIRRORED = ['inventory', 'look', 'gesture', 'ghost', 'thread', 'field', 'story', 'ability'];
const GOAL_LIFT = [0.5, 1.2, 0.5];   // der Leuchtpunkt eines Schrittziels schwebt über seinem Anker (technik.md 10.7)
/** Regeln der Partie: Phase 1, Hof und jedes mitgelieferte Kapitel. Ohne Datensatz in story reicht ein Kapitel alles unverändert durch. */
const RULES = Object.values(CHAPTERS).reduce((rules, chapter) => withChapter(rules, chapter), { ...baseRules, ...farmRules });
/** Leiste einer Figur ohne eigene Ordnung: die Reihenfolge des Katalogs. */
const BAR_FALLBACK = Object.freeze(startBar());

const lerp = (a, b, t) => a + (b - a) * t;
const plain = (v) => JSON.parse(JSON.stringify(v));
const cellKey = (c) => `${c[0]},${c[1]},${c[2]}`;

export function createPlay({ root, role, actorId, checkpoint, send = () => false, onGap = () => {}, onMenu = () => {}, onDelta = () => {}, solo = false }) {
  const host = role === 'host';
  const blocks = blockTable();
  const defOf = (blockId) => blocks.list[blocks.index[blockId]] || null;
  const meta = { seed: checkpoint.seed, generator: checkpoint.generator, bounds: checkpoint.bounds };
  const world = createWorld({ meta, places: checkpoint.places, blocks, edits: checkpoint.blockEdits });
  const config = { ...WORLD.config };
  const sim = createSimulation({ world, state: checkpoint, rules: RULES, config, physics: { moveBody, BODY, raycast }, blocks });
  const TICK = 1 / config.tickRate;
  const otherId = Object.keys(checkpoint.actors).find((id) => id !== actorId);

  // ---------- Fläche ----------
  const stage = createStage({ root, blocks, world, converge: true, dataset: { view: 'play', role } });
  const { el, camera } = stage;
  const hud = mountHud(el, { blocks, onSlot: (n) => pickSlot(n) });

  // ---------- Zustand ----------
  let disposed = false;
  let running = true;
  let raf = 0;
  let last = 0;
  let acc = 0;
  let offInput = null;
  const look = { yaw: checkpoint.actors[actorId].yaw, pitch: checkpoint.actors[actorId].pitch };
  const axes = { right: 0, forward: 0, jump: false };
  const remote = { right: 0, forward: 0, jump: false, yaw: checkpoint.actors[otherId].yaw, pitch: checkpoint.actors[otherId].pitch, held: null, seq: -1, at: 0 };
  let moveSeq = 0;
  let moveAt = 0;
  let slot = 0;
  let target = null;              // Zielblock
  let ghostTarget = null;         // Bauvorschlag im Blick (Zelle)
  let gaze = null;                // letzter Zielstrahl { eye, dir }
  let aimMode = 'break';          // welche Zelle die Zielanzeige rahmt: die zuletzt benutzte Art
  let suggest = false;            // Vorschlagsart (technik.md 9.10)
  let frames = 0;
  let shooting = false;
  let shown = null;               // Kamera, Himmel und Punktlichter des letzten Bilds (Prüfhaken view, scene)
  let litKey = '';                // für welche Fäden die Marken des beleuchteten Saatguts gelten ('' = neu bilden)
  let litMarks = [];
  let stepView = null;            // Schritt der Hofprobe, wie ihn das HUD zuletzt erhielt
  let stepKey = '';
  let holding = false;            // die eigene Figur hält einen aktiven Faden

  // Stände der Figuren: prev/cur für die Gastgeberin (Zwischenbild im Schritt), Puffer mit Empfangszeit für das Gastgerät
  const poseOf = (a, held = null) => ({ pos: [...a.pos], yaw: a.yaw, pitch: a.pitch, held });
  let cur = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, poseOf(a)]));
  let prev = cur;
  const buffer = [];              // { at, tick, actors }
  let poseTick = -1;
  let lastTick = checkpoint.clock?.tick || 0;
  const slots = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, a.slot]));

  // ---------- Datensätze der Phase 1: Spiegel des bestätigten Stands ----------
  const rec = Object.fromEntries(MIRRORED.map((name) => [name, {}]));
  let ghostCount = 0;
  function loadRecords(state) {
    for (const name of MIRRORED) rec[name] = plain(state.records?.[name] || {});
    ghostCount = Object.keys(rec.ghost).length;
  }
  /** Übernimmt die Datensätze eines Deltas und meldet, welche Sammlungen sich geändert haben. */
  function absorb(delta) {
    const touched = new Set();
    for (const r of delta.records || []) {
      if (!MIRRORED.includes(r.collection)) continue;
      if (r.value === null) delete rec[r.collection][r.id]; else rec[r.collection][r.id] = plain(r.value);
      touched.add(r.collection);
    }
    if (touched.has('ghost')) ghostCount = Object.keys(rec.ghost).length;
    if (touched.has('inventory')) paintSlots();
    if (delta.blocks?.length || touched.has('thread')) litKey = '';
    return touched;
  }
  loadRecords(checkpoint);

  // ---------- Material, Leiste und HUD ----------
  const inventory = () => rec.inventory[actorId] || { items: {} };
  /** Neun Plätze: die eigene Ordnung der Figur, sonst die Reihenfolge des Katalogs. */
  const hotbar = () => {
    const inv = inventory();
    return barOf(inv, BAR_FALLBACK).map((blockId) => (blockId ? { blockId, count: inv.items?.[blockId] || 0 } : null));
  };
  function paintSlots() {
    hud.setSlots(hotbar(), slot);
    if (views?.inventory.isOpen()) views.inventory.update(plain(inventory()));
  }
  function pickSlot(n) {
    slot = ((Number(n) || 0) % 9 + 9) % 9;
    offInput?.setSlot(slot);
    paintSlots();
  }
  /** Ein Platz der Leiste trägt einen Block oder einen Gegenstand aus content/items.js (das Feld heißt in beiden Fällen blockId). */
  const isItem = (id) => !defOf(id) && !!itemDef(id);
  /** Was die eigene Figur gerade in der Hand hält: der gewählte Platz, solange davon etwas da ist. */
  const heldOwn = () => { const s = hotbar()[slot]; return s && s.count > 0 ? s.blockId : null; };

  // ---------- Flächen über der Partie: Gestenrad, Inventar, Figuren-Editor ----------
  let views = null;
  let avatar = null;
  const calm = () => { axes.right = 0; axes.forward = 0; axes.jump = false; offInput?.release(); };
  function closeAvatar() {
    if (!avatar) return false;
    const a = avatar;
    avatar = null;
    try { a.dispose(); } catch (err) { console.error('[glimmer] Figuren-Editor', err); }
    return true;
  }
  /** Schließt die oberste offene Fläche. → true, wenn eine offen war */
  function closeTop() {
    if (closeAvatar()) return true;
    if (views.wheel.isOpen()) { views.wheel.close(); return true; }
    if (views.inventory.isOpen()) { views.inventory.close(); return true; }
    return false;
  }
  function closeViews() {
    let any = false;
    while (closeTop()) any = true;
    return any;
  }
  const viewOpen = () => !!avatar || views.wheel.isOpen() || views.inventory.isOpen();
  function openInventory() {
    if (!running || views.inventory.isOpen()) { views.inventory.close(); return; }
    closeViews();
    calm();
    views.inventory.open(plain(inventory()));
  }
  function openWheel() {
    if (!running || views.wheel.isOpen()) { views.wheel.close(); return; }
    closeViews();
    calm();
    views.wheel.open();
  }
  function openAvatar() {
    if (disposed || avatar) return;
    closeViews();
    calm();
    const mine = rec.look[actorId] || null;
    avatar = mountAvatar(el, {
      look: mine ? plain(mine) : undefined, slot: slots[actorId], figure: mountFigure,
      onSave: (next) => { closeAvatar(); request('look.set', { look: next }); },
      onCancel: () => closeAvatar(),
    });
  }
  function showGesture(kind) {
    const def = gestureDef(kind);
    if (!def) return;
    if (views.wheel.isOpen()) views.wheel.close();
    const payload = { kind };
    if (def.target) {
      const point = gazePoint();
      if (!point) { hud.setStatus('Dafür brauchst du ein Ziel im Blick.'); return; }
      payload.target = point;
    }
    request('gesture.show', payload);
  }
  views = {
    inventory: mountInventory(el, { blocks, onBar: (bar) => request('inventory.bar', { bar }), onClose: () => {} }),
    wheel: mountGestureWheel(el, { onPick: (kind) => showGesture(kind), onClose: () => {} }),
  };
  paintSlots();

  // ---------- Aktionen ----------
  let counter = checkpoint.lastActions?.[actorId]?.actionId || 0;
  let pending = null;             // gesendete, noch nicht bestätigte Aktion
  let lastResult = null;          // Ergebnis der letzten eigenen Aktion
  const waiting = [];             // Wünsche, die auf die Bestätigung der vorigen warten
  function request(kind, payload) {
    if (!running) return false;
    if (pending) { if (waiting.length < 3) waiting.push({ kind, payload }); return true; }
    dispatch({ actorId, actionId: ++counter, kind, payload });
    return true;
  }
  function dispatch(action) {
    if (host) { settle(apply(action)); return; }
    pending = action;
    hud.setPending(true);
    send('reliable', { type: 'action', ...action });
  }
  /** Eine Revision dieses Geräts: Spiegel nachführen, Journal benachrichtigen. */
  function record(delta) {
    absorb(delta);
    try { onDelta(delta); } catch (err) { console.error('[glimmer] Journal', err); }
  }
  /** Gastgeberin: Aktion prüfen und anwenden, Delta und Ergebnis an die Gegenstelle. → Ergebnis */
  function apply(action) {
    let out;
    try { out = sim.submitAction(action); } catch (err) {
      // falsch geformte Aktion: nichts hat sich geändert, die Absenderin erhält eine Ablehnung ohne Revision
      console.warn('[glimmer] Aktion verworfen', err);
      out = { result: { actorId: action.actorId, actionId: action.actionId, accepted: false, reason: 'unknown_kind', rev: null }, delta: null, chunks: [] };
    }
    const { result, delta, chunks } = out;
    if (delta) { send('reliable', { type: 'delta', ...delta }); stage.dirty(chunks); record(delta); }
    if (action.actorId !== actorId) send('reliable', { type: 'result', ...result });
    return result;
  }
  /** Ergebnis der eigenen Aktion: Meldung bei Ablehnung, nächsten wartenden Wunsch absenden. */
  function settle(result) {
    lastResult = { actionId: result.actionId, accepted: !!result.accepted, reason: result.reason ?? null, rev: result.rev ?? null };
    pending = null;
    hud.setPending(false);
    if (!result.accepted) hud.setStatus(result.reason || 'unknown_kind');
    const next = waiting.shift();
    if (next) request(next.kind, next.payload);
  }
  const othersGhosts = () => Object.values(rec.ghost).filter((g) => g.by !== actorId).length;
  /** Eigener Faden, solange die Figur noch an seinem Fußpunkt steht. */
  const ownThread = () => { const t = rec.thread[actorId]; return t && threadActive(t, cur[actorId]?.pos) ? t : null; };
  /** Auslöser „Faden“: einen aktiven eigenen Faden lösen, sonst auf den Punkt im Blick halten (technik.md 10.7). */
  function threadAct() {
    if (!rec.ability.thread) { hud.setStatus('locked'); return; }
    if (ownThread()) { request('thread.release', {}); return; }
    const point = gazePoint(THREAD_RANGE);
    if (!point) { hud.setStatus('Der Faden braucht ein Ziel in Sicht, höchstens 16 Blöcke entfernt.'); return; }
    request('thread.hold', { target: point });
  }
  /** Die Saat für das nächste Feld: der gewählte Platz, wenn er Saat trägt, sonst die erste Saat im Bestand. */
  function seedInHand() {
    const items = inventory().items || {};
    const picked = hotbar()[slot];
    if (picked && picked.count > 0 && cropOfSeed(picked.blockId)) return picked.blockId;
    return Object.keys(items).sort().find((id) => items[id] > 0 && cropOfSeed(id)) || null;
  }
  /** Auslöser „Benutzen“: wirkt nach dem Zielblock (technik.md 10.7). */
  /** Tut „Benutzen“ an diesem Ziel etwas? Die Taste gibt es nur mit der Freischaltung des Hofs (attachInput off). */
  const usable = (t) => !!rec.ability.farm && (!!SEED_SOURCES[t.blockId] || t.blockId === 'block.soil');
  function useAct() {
    if (!target) { hud.setStatus('Dafür brauchst du etwas in Griffweite im Blick.'); return; }
    const pos = [...target.hit];
    if (SEED_SOURCES[target.blockId]) { request('seed.take', { pos }); return; }
    if (target.blockId === 'block.grass') { request('farm.till', { pos }); return; }
    if (target.blockId === 'block.soil') {
      const itemId = seedInHand();
      if (!itemId) { hud.setStatus(rec.ability.farm ? 'no_material' : 'locked'); return; }
      request('farm.sow', { pos, itemId });
      return;
    }
    hud.setStatus(target.blockId === 'block.soil_sown' ? 'Hier ist schon gesät.' : 'Hier gibt es nichts zu benutzen.');
  }
  function act(name) {
    if (viewOpen()) return;
    if (name === 'thread') { threadAct(); return; }
    if (name === 'use') { useAct(); return; }
    // Ein Gegenstand ohne Block lässt sich nicht setzen: „Setzen“ benutzt ihn stattdessen.
    if (name === 'place' && isItem(hotbar()[slot]?.blockId)) { useAct(); return; }
    if (name === 'accept') {
      if (ghostTarget) request('ghost.accept', { pos: [...ghostTarget] });
      else if (othersGhosts()) request('ghost.accept', { all: true });
      else hud.setStatus('no_ghost');
      return;
    }
    if (name !== 'break' && name !== 'place') return;
    aimMode = name;
    if (suggest) {
      if (name === 'break') {
        if (ghostTarget) request('ghost.remove', { pos: [...ghostTarget] }); else hud.setStatus('no_ghost');
        return;
      }
      const s = hotbar()[slot];
      if (!s || !target?.canPlace) return;
      request('ghost.set', { pos: [...target.adjacent], blockId: s.blockId });
      return;
    }
    if (!target) return;
    if (name === 'break') { request('block.remove', { pos: [...target.hit] }); return; }
    const s = hotbar()[slot];
    if (!s || !target.canPlace) return;
    if (s.count <= 0) { hud.setStatus('no_material'); return; }
    request('block.set', { pos: [...target.adjacent], blockId: s.blockId });
  }
  function setSuggest(on) {
    suggest = !!on;
    hud.setMode({ suggest });
    offInput?.setSuggest?.(suggest);
  }
  /** Nächstes Bild ohne HUD als PNG nach Bilder/Glimmertal/ (technik.md 9.10). */
  async function photo() {
    if (shooting || disposed) return null;
    shooting = true;
    try {
      const blob = await stage.capture();
      const saved = await savePhoto(blob);
      if (!disposed) hud.setStatus(`Foto gesichert: ${saved.name}`);
      return saved;
    } catch (err) {
      console.warn('[glimmer] Foto', err);
      if (!disposed) hud.setStatus('Das Foto ließ sich nicht sichern.');
      return null;
    } finally { shooting = false; }
  }

  // ---------- Eingabe ----------
  offInput = attachInput(el, {
    onMove(m) { axes.right = m.right; axes.forward = m.forward; axes.jump = !!m.jump; },
    onLook(d) { if (running && !viewOpen()) { look.yaw += d.dyaw; look.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, look.pitch + d.dpitch)); } },
    onAction(name, detail) {
      if (name === 'menu') { if (!closeTop()) onMenu(); return; }
      if (name === 'slot') pickSlot(detail);
      else if (name === 'camera') camera.setMode(camera.mode === 'shoulder' ? 'first' : 'shoulder');
      else if (name === 'gesture') openWheel();
      else if (name === 'inventory') openInventory();
      else if (name === 'photo') photo();
      else if (name === 'suggest') { if (running) setSuggest(!suggest); }
      else act(name);
    },
  }, { slots: 9, off: [...(rec.ability.thread ? [] : ['thread']), ...(rec.ability.farm ? [] : ['use'])] });

  // ---------- Nachrichten ----------
  function receive(channel, m) {
    if (disposed || !m) return false;
    switch (m.type) {
      case 'action':
        if (!host) return true;
        if (m.actorId === otherId) apply({ actorId: m.actorId, actionId: m.actionId, kind: m.kind, payload: m.payload });
        return true;
      case 'delta': {
        if (host) return true;
        const { type, ...delta } = m;
        let r;
        try { r = sim.applyDelta(delta); } catch (err) { console.warn('[glimmer] Delta verworfen', err); onGap(); return true; }
        if (r.gap) { onGap(); return true; }
        if (r.applied) { stage.dirty(r.chunks); record(delta); }
        return true;
      }
      case 'result':
        if (!host && pending && m.actorId === actorId && m.actionId === pending.actionId) settle(m);
        return true;
      case 'move':
        if (host && m.seq > remote.seq) {
          Object.assign(remote, { right: m.axes?.right || 0, forward: m.axes?.forward || 0, jump: !!m.axes?.jump, yaw: m.yaw, pitch: m.pitch,
            held: typeof m.held === 'string' && (defOf(m.held) || itemDef(m.held)) ? m.held : null, seq: m.seq, at: performance.now() });
        }
        return true;
      case 'pose':
        if (!host && m.tick > poseTick) {
          poseTick = m.tick;
          lastTick = m.tick;
          buffer.push({ at: performance.now(), tick: m.tick, actors: m.actors });
          if (buffer.length > 12) buffer.shift();
        }
        return true;
      default:
        return false;
    }
  }

  // ---------- Schritt und Bild ----------
  function stepHost(now) {
    const fresh = solo ? false : now - remote.at < STALE_INPUT;
    const inputs = {
      [actorId]: { right: axes.right, forward: axes.forward, jump: axes.jump, yaw: look.yaw, pitch: look.pitch },
      [otherId]: fresh ? { right: remote.right, forward: remote.forward, jump: remote.jump, yaw: remote.yaw, pitch: remote.pitch }
        : { right: 0, forward: 0, jump: false, yaw: remote.yaw, pitch: remote.pitch },
    };
    const out = sim.step(TICK, inputs);
    lastTick = out.tick;
    prev = cur;
    const mine = heldOwn();
    cur = Object.fromEntries(Object.entries(out.actors).map(([id, a]) => [id, poseOf(a, id === actorId ? mine : remote.held)]));
    if (!solo) send('fast', { type: 'pose', tick: out.tick, actors: cur });
  }
  const mix = (a, b, t) => ({ pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)], yaw: b.yaw, pitch: b.pitch, held: b.held ?? null });
  function posesAt(now) {
    if (host) {
      const t = Math.min(1, acc / TICK);
      return Object.fromEntries(Object.keys(cur).map((id) => [id, mix(prev[id] || cur[id], cur[id], t)]));
    }
    if (!buffer.length) return cur;
    const at = now - POSE_DELAY;
    let a = buffer[0];
    let b = buffer[buffer.length - 1];
    for (let i = buffer.length - 1; i > 0; i--) {
      if (buffer[i - 1].at <= at) { a = buffer[i - 1]; b = buffer[i]; break; }
    }
    const t = b.at > a.at ? Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at))) : 1;
    cur = Object.fromEntries(Object.keys(b.actors).map((id) => [id, mix(a.actors[id] || b.actors[id], b.actors[id], t)]));
    return cur;
  }
  /**
   * Zielblock im Blick: Strahl vom Auge der Figur, Reichweite bis zur Zellmitte (technik.md 8.1). Die Schulterkamera blickt
   * auf denselben Punkt (converge in stage.js), unter dem Fadenkreuz liegt also in beiden Arten derselbe Block.
   * Setzt ghostTarget und gaze, liefert den Zielblock oder null.
   */
  function aim(me) {
    const ray = aimFrom({ pos: me.pos, yaw: look.yaw, pitch: look.pitch }, stage.raycast, config.reach);
    const { origin: eye, direction: dir, hit } = ray;
    gaze = { eye, dir };
    const near = (c) => Math.hypot(c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]) <= config.reach;
    // Bauvorschlag im Blick: die erste Zelle mit Vorschlag auf dem Weg bis zum Zielblock
    ghostTarget = null;
    if (ghostCount) {
      const free = hit ? hit.distance : config.reach + 1;
      for (let d = 0; d <= free; d += 0.08) {
        const c = [Math.floor(eye[0] + dir[0] * d), Math.floor(eye[1] + dir[1] * d), Math.floor(eye[2] + dir[2] * d)];
        if (rec.ghost[cellKey(c)]) { if (near(c)) ghostTarget = c; break; }
      }
    }
    if (!hit) return null;
    // adjacent fehlt, wenn der Strahl schon im Block beginnt: dann lässt sich dort nichts setzen
    const canPlace = !!hit.adjacent && near(hit.adjacent) && world.inBounds(...hit.adjacent);
    return { hit: hit.hit, adjacent: hit.adjacent, blockId: hit.blockId, canPlace };
  }
  /** Punkt, auf den die Figur schaut: der Treffpunkt auf dem ersten Block im Blick bis `range`, sonst null. */
  function gazePoint(range = LOOK_RANGE) {
    if (!gaze) return null;
    const far = stage.raycast(gaze.eye, gaze.dir, range);
    if (!far) return null;
    return [gaze.eye[0] + gaze.dir[0] * far.distance, gaze.eye[1] + gaze.dir[1] * far.distance, gaze.eye[2] + gaze.dir[2] * far.distance];
  }

  // ---------- Hofprobe: Faden, beleuchtetes Saatgut, Schritt (technik.md 10.7) ----------
  const chapter = chapterOf(checkpoint);
  /** Ziel je Schritt: der Anker seines Orts in Weltkoordinaten, als Punkt über der Zelle. */
  const goals = {};
  for (const step of chapter?.steps || []) {
    if (!step.mark) continue;
    const placed = checkpoint.places.find((p) => p.place.id === step.mark.placeId);
    const anchor = placed?.place.anchors?.find((a) => a.id === step.mark.anchorId);
    if (anchor) goals[step.id] = anchor.pos.map((v, i) => v + placed.origin[i] + GOAL_LIFT[i]);
  }
  const stepsById = Object.fromEntries((chapter?.steps || []).map((step) => [step.id, step]));
  /**
   * Welche Bedienung das HUD neben dem Schritt nennt (view.control, technik.md 10.5): nach der Bedingung des Schritts. Ein Schritt,
   * der auf einen Faden wartet, nennt den Faden, einer, der Felder zählt, das Benutzen. Wo es um einen Gegenstand geht, entscheidet
   * die Rolle: Die Halterin hält, die andere greift zu, ohne Faden braucht es beides.
   */
  function controlOf(view) {
    const op = stepsById[view.id]?.when?.op;
    if (!op) return null;
    if (op === 'threadOn') return 'thread';
    if (op === 'count') return 'use';
    return view.role === 'light' ? 'thread' : view.role === 'fetch' ? 'use' : 'both';
  }
  const viewFor = (poses) => {
    const view = chapter ? chapterView(chapter, { records: rec, actors: poses }, actorId) : null;
    return view ? { ...view, control: controlOf(view) } : null;
  };
  /** Ein beim Öffnen schon abgeschlossenes Kapitel zeigt das HUD nicht mehr. */
  const storyDone = !!viewFor(cur)?.final;
  /** Aktive Fäden [{ id, target }], nach Figur sortiert. Bildet nebenbei die Marken für beleuchtetes Saatgut neu, wenn sich Fäden oder Blöcke geändert haben. */
  function threadsAt(poses) {
    const active = [];
    for (const id of Object.keys(rec.thread).sort()) {
      const t = rec.thread[id];
      if (poses[id] && threadActive(t, poses[id].pos)) active.push({ id, target: t.target });
    }
    const key = active.map((a) => `${a.id}:${a.target.join(',')}`).join('|') || '-';
    if (key !== litKey) {
      litKey = key;
      litMarks = [];
      for (const a of active) {
        for (const c of litCells(a.target)) if (SEED_SOURCES[world.getBlock(c[0], c[1], c[2])]) litMarks.push({ pos: c, kind: 'lit', slot: slots[a.id] });
      }
    }
    return active;
  }

  // ---------- Uhr und Himmel ----------
  let clockLabel = '';
  /** Uhrzeit in Spielminuten seit Mitternacht (Bruchteile für einen gleitenden Himmel) und Anzeige im HUD. */
  function clockNow() {
    const part = host && running ? Math.min(1, acc / TICK) : 0;
    const minute = DAY_START + ((lastTick % DAY_TICKS) + part) / TICKS_PER_MINUTE;
    const t = timeOf(lastTick);
    if (t.label !== clockLabel) {
      clockLabel = t.label;
      hud.setClock({ label: t.label, day: t.day, night: t.hour >= 21 || t.hour < 6 });
    }
    return minute % 1440;
  }
  /** Geste einer Figur für die Darstellung, solange sie gilt (technik.md 9.6). */
  function gestureOf(id, pos) {
    const g = rec.gesture[id];
    if (!g || !gestureActive(g, lastTick, pos)) return null;
    const out = { kind: g.kind, age: Math.max(0, (lastTick - g.tick) * TICK) };
    if (g.target) out.target = g.target;
    if (g.with) out.with = g.with;
    return out;
  }

  function frame(now) {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    let dt = (now - (last || now)) / 1000;
    last = now;
    if (dt > 0.25) dt = 0;                       // nach Pause oder Tabwechsel den verstrichenen Zeitraum verwerfen
    if (running) {
      if (host) {
        acc += dt;
        let n = 0;
        while (acc >= TICK && n < 5) { stepHost(now); acc -= TICK; n += 1; }
        if (n === 5) acc = 0;
      } else if (now - moveAt >= MOVE_EVERY) {
        moveAt = now;
        send('fast', { type: 'move', seq: ++moveSeq, axes: { right: axes.right, forward: axes.forward, jump: axes.jump }, yaw: look.yaw, pitch: look.pitch, held: heldOwn() });
      }
    }
    const poses = posesAt(now);
    const me = poses[actorId];
    if (!me) return;
    const pose = { pos: me.pos, yaw: look.yaw, pitch: look.pitch };
    const view = stage.look(pose, dt);
    // Eigene Figur nicht zeichnen: in der Ich-Sicht und wenn die Schulterkamera vor einer Wand dicht an den Kopf rückt – sonst
    // füllt der Kopf ein Drittel des Bilds (Lichtprobe 1I, Standplatz vor der Haustür)
    const hideSelf = camera.mode === 'first' || (!!view && Math.hypot(view.eye[0] - me.pos[0], view.eye[1] - me.pos[1] - EYE, view.eye[2] - me.pos[2]) < SELF_HIDE);
    if (running) target = aim(me); else { target = null; ghostTarget = null; }
    let ziel = null;
    if (suggest && aimMode === 'break') ziel = ghostTarget ? { hit: ghostTarget, adjacent: null, mode: 'break' } : null;
    else if (target) {
      ziel = { hit: target.hit, adjacent: target.adjacent, blockId: target.blockId, mode: aimMode === 'place' && target.canPlace ? 'place' : 'break' };
      // Was sich nicht abbauen lässt, zeigt nicht „Abbauen“: „Benutzen“, wenn Q hier etwas tut, sonst nur den Namen
      if (ziel.mode === 'break' && world.blocks.list[world.blocks.index[target.blockId]]?.breakable === false) ziel.verb = usable(target) ? 'Benutzen' : '';
    }
    hud.setTarget(ziel);

    const mineHeld = heldOwn();
    const heldOf = (id, p) => (id === actorId ? mineHeld : p.held ?? null);
    // Die ausgeblendete eigene Figur bleibt in der Liste, aber verborgen: So findet die Umarmung der anderen ihre Partnerin.
    const actors = Object.entries(poses).map(([id, p]) => ({
      id, slot: slots[id], pos: p.pos, yaw: id === actorId ? look.yaw : p.yaw, pitch: id === actorId ? look.pitch : p.pitch,
      look: rec.look[id] || undefined, held: heldOf(id, p), gesture: gestureOf(id, p.pos),
      hidden: id === actorId && hideSelf,
    }));
    // Aktive Fäden: Band an der Figur (auch an der verborgenen eigenen), Punktlicht am Ziel, Schimmer um beleuchtetes Saatgut
    const threads = threadsAt(poses);
    for (const t of threads) { const a = actors.find((x) => x.id === t.id); if (a) a.thread = { target: t.target }; }
    // Punktlichter: ein schwaches an der eigenen Figur, dazu jedes leuchtende Material in einer Hand
    const lights = [{ pos: [me.pos[0], me.pos[1] + HAND, me.pos[2]], ...OWN_GLOW }];
    for (const [id, p] of Object.entries(poses)) {
      const glow = defOf(heldOf(id, p))?.light || 0;
      if (glow > 0) lights.push({ pos: [p.pos[0], p.pos[1] + HAND, p.pos[2]], radius: glow, strength: 1 });
    }
    for (const t of threads) lights.push({ pos: t.target, ...THREAD_LIGHT });
    const marks = targetMarks(ziel);
    for (const g of Object.values(rec.ghost)) marks.push({ pos: g.pos, kind: 'ghost', blockId: g.blockId, mine: g.by === actorId });
    // Den Leuchtpunkt einer gezeichneten Figur setzt die Darstellung selbst. Ist die eigene Figur ausgeblendet, setzt ihn die Partie.
    const own = hideSelf ? gestureOf(actorId, me.pos) : null;
    if (own?.kind === 'look' && own.target) marks.push({ pos: own.target, kind: 'beacon', slot: slots[actorId] });
    marks.push(...litMarks);
    // Schritt der Hofprobe: Text ans HUD, Leuchtpunkt über dem Ziel, Zustand des eigenen Fadens an die Touch-Fläche
    const story = storyDone ? null : viewFor(poses);
    if (story && !story.final && goals[story.id]) marks.push({ pos: goals[story.id], kind: 'goal' });
    const key = story ? JSON.stringify(story) : '';
    if (key !== stepKey) { stepKey = key; stepView = story; hud.setStep?.(story); }
    const mine = threads.some((t) => t.id === actorId);
    if (mine !== holding) { holding = mine; offInput?.setThread?.(holding); }
    const sky = skyAt(clockNow());
    stage.draw({ actors, marks, sky, lights, time: now / 1000 });
    shown = { view, sky, lights, actors: actors.filter((a) => !a.hidden).map((a) => a.id), threads, marks: marks.map((m) => ({ kind: m.kind, pos: m.pos })) };
    frames += 1;
  }
  raf = requestAnimationFrame(frame);
  hud.setMode({ suggest });

  return {
    receive,
    setRunning(on) {
      running = !!on;
      if (!running) { axes.right = 0; axes.forward = 0; axes.jump = false; acc = 0; closeViews(); offInput?.release(); }
      last = 0;
    },
    /**
     * Gastgeberin: Uhr und Figurenstände in eine Revision überführen, dann den Stand lesen. broadcast: false behält das Delta
     * für sich – vor einem neuen Abgleich, der die Gegenstelle ohnehin auf diesen Stand bringt. Das Journal erfährt es immer.
     */
    snapshot({ broadcast = true } = {}) {
      if (host) {
        const delta = sim.flush();
        if (delta) {
          if (broadcast) send('reliable', { type: 'delta', ...delta });
          record(delta);
        }
      }
      return sim.readState();
    },
    /** Nach einem erneuten Abgleich: offene Wünsche verwerfen, Zähler und Datensätze aus dem bestätigten Stand übernehmen. */
    resync() {
      const state = sim.readState();
      counter = Math.max(counter, state.lastActions?.[actorId]?.actionId || 0);
      pending = null;
      waiting.length = 0;
      hud.setPending(false);
      loadRecords(state);
      litKey = '';
      paintSlots();
      // Die Gegenstelle kann nach dem Abgleich eine neue Partie sein (nur ein Gerät hat neu geladen): Ihre Zähler für
      // Bewegung und Stände beginnen dann vorn. Ohne das bliebe ihre Figur stehen, bis der neue Zähler den alten überholt.
      remote.seq = -1;
      remote.at = 0;
      poseTick = -1;
      buffer.length = 0;
    },
    setSave(kind) { if (!disposed) hud.setSave(kind); },
    notify(text) { if (!disposed) hud.setStatus(text); },
    openAvatar,
    closeViews,
    /** Prüfhaken für die Browserprüfungen. Die Spielerin erreicht dasselbe über Eingabe und HUD. */
    debug: {
      world, sim, stage, blocks, el, hud, role, actorId, otherId,
      look(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; },
      move(right, forward, jump = false) { axes.right = right; axes.forward = forward; axes.jump = jump; },
      act,
      request,
      slot: pickSlot,
      mode: () => aimMode,
      suggest: (on) => { if (on !== undefined) setSuggest(on); return suggest; },
      gesture: showGesture,
      photo,
      openInventory, openWheel, openAvatar, closeViews,
      views: () => ({ inventory: views.inventory.isOpen(), gestures: views.wheel.isOpen(), avatar: !!avatar }),
      target: () => (target ? { ...target } : null),
      ghostTarget: () => (ghostTarget ? [...ghostTarget] : null),
      me: () => ({ ...(cur[actorId] || {}), yaw: look.yaw, pitch: look.pitch }),
      other: () => cur[otherId] || null,
      items: () => ({ ...(inventory().items || {}) }),
      bar: () => hotbar().map((s) => (s ? s.blockId : null)),
      held: () => ({ [actorId]: heldOwn(), [otherId]: (host ? remote.held : cur[otherId]?.held) ?? null }),
      records: () => plain(rec),
      /** Hofprobe: Schritt im HUD (View oder null), eigener aktiver Faden, Ziele der Schritte. */
      step: () => (stepView ? plain(stepView) : null),
      thread: () => { const t = ownThread(); return t ? plain(t) : null; },
      goals: () => plain(goals),
      chapter: () => chapter?.id ?? null,
      block: (x, y, z) => world.getBlock(x, y, z),
      light: (x, y, z) => world.lightAt(x, y, z),
      rev: () => sim.readState().rev,
      tick: () => lastTick,
      time: () => timeOf(lastTick),
      /** Gastgeberin: Uhr vorstellen (nie zurück), wirkt mit dem nächsten Schritt. */
      setClock: (tick) => { if (host) sim.setClock(tick); },
      pending: () => !!pending,
      lastResult: () => (lastResult ? { ...lastResult } : null),
      running: () => running,
      frames: () => frames,
      /** Kamera des letzten Bilds { eye, yaw, pitch, fovY }: damit projiziert eine Prüfung Weltpunkte ins Bild. */
      view: () => (shown?.view ? plain(shown.view) : null),
      /** Was das letzte Bild gezeichnet hat: Himmel (skyAt), Punktlichter und die Kennungen der gezeichneten Figuren. */
      scene: () => (shown ? plain(shown) : null),
      stats: () => stage.stats(),
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      closeAvatar();
      for (const v of Object.values(views)) { try { v.dispose(); } catch (err) { console.error('[glimmer] Fläche', err); } }
      try { offInput?.(); } catch (err) { console.error('[glimmer] Eingabe', err); }
      offInput = null;
      try { hud.dispose(); } catch (err) { console.error('[glimmer] HUD', err); }
      stage.dispose();
    },
  };
}
