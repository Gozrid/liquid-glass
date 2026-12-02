// play.js — Glimmertal: die laufende Partie auf einem Gerät. Eigentümer: Integration (I).
// Baut aus einem Zwischenstand Welt, Simulation, Spielfläche, Eingabe und HUD zusammen, übersetzt Eingaben in Aktionen und
// verarbeitet die Nachrichten der Gegenstelle. Die Gastgeberin (role 'host') rechnet die Simulation im festen Schritt und
// verschickt Stände. Das Gastgerät sendet Eingaben und spielt Bestätigtes ein.
//
// createPlay({ root, role, actorId, checkpoint, send, onGap, onMenu, solo }) → {
//   receive(channel, message) → boolean     Nachrichten action, delta, result, move, pose
//   setRunning(boolean)                     Uhr und Eingabe anhalten bzw. fortsetzen (Pause bei Verbindungsverlust)
//   snapshot({ broadcast }) → Checkpoint    Gastgeberin: Uhr und Figuren in eine Revision überführen, dann den Stand lesen
//   resync()                                nach einem erneuten Abgleich: offene Bauwünsche verwerfen
//   debug                                   Prüfhaken, siehe unten
//   dispose()
// }
// send(channel, message) → boolean verschickt an die Gegenstelle (fehlt die Verbindung: false). solo: true lässt die
// Gastgeberin ohne Gegenstelle laufen.
// Die Fläche `.glim-play` (stage.js) trägt Zeichenfläche, Touch-Ebene (input.js) und HUD. Eingaben hängen nur an ihr.

import { blockTable, WORLD, HOTBAR } from './content/catalog.js';
import { createWorld } from './world/chunks.js';
import { moveBody, BODY } from './world/collision.js';
import { createSimulation, baseRules } from './sim/actions.js';
import { eyeOf, lookDir, PITCH_LIMIT } from './sim/movement.js';
import { createStage } from './stage.js';
import { attachInput } from './ui/input.js';
import { mountHud, targetMarks } from './ui/hud.js';

const POSE_DELAY = 100;         // ms, die das Gastgerät hinter den empfangenen Ständen zeichnet
const MOVE_EVERY = 1000 / 30;   // ms zwischen zwei Bewegungsmeldungen des Gastgeräts
const STALE_INPUT = 500;        // ms ohne Bewegungsmeldung, nach denen die andere Figur stehen bleibt

const lerp = (a, b, t) => a + (b - a) * t;

export function createPlay({ root, role, actorId, checkpoint, send = () => false, onGap = () => {}, onMenu = () => {}, solo = false }) {
  const host = role === 'host';
  const blocks = blockTable();
  const meta = { seed: checkpoint.seed, generator: checkpoint.generator, bounds: checkpoint.bounds };
  const world = createWorld({ meta, places: checkpoint.places, blocks, edits: checkpoint.blockEdits });
  const config = { ...WORLD.config };
  const sim = createSimulation({ world, state: checkpoint, rules: baseRules, config, physics: { moveBody, BODY }, blocks });
  const TICK = 1 / config.tickRate;
  const otherId = Object.keys(checkpoint.actors).find((id) => id !== actorId);

  // ---------- Fläche ----------
  const stage = createStage({ root, blocks, world, dataset: { view: 'play', role } });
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
  const remote = { right: 0, forward: 0, jump: false, yaw: checkpoint.actors[otherId].yaw, pitch: checkpoint.actors[otherId].pitch, seq: -1, at: 0 };
  let moveSeq = 0;
  let moveAt = 0;
  let slot = 0;
  let target = null;
  let aimMode = 'break';          // welche Zelle die Zielanzeige rahmt: die zuletzt benutzte Art
  let frames = 0;

  // Stände der Figuren: prev/cur für die Gastgeberin (Zwischenbild im Schritt), Puffer mit Empfangszeit für das Gastgerät
  const poseOf = (a) => ({ pos: [...a.pos], yaw: a.yaw, pitch: a.pitch });
  let cur = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, poseOf(a)]));
  let prev = cur;
  const buffer = [];              // { at, tick, actors }
  let poseTick = -1;
  let lastTick = checkpoint.clock?.tick || 0;
  const slots = Object.fromEntries(Object.entries(checkpoint.actors).map(([id, a]) => [id, a.slot]));

  // ---------- Material und HUD ----------
  let items = { ...(checkpoint.records?.inventory?.[actorId]?.items || {}) };
  function refreshItems() {
    items = { ...(sim.readState().records?.inventory?.[actorId]?.items || {}) };
    paintSlots();
  }
  // Die Leiste hat feste Plätze: erst die Reihenfolge aus dem Katalog, dann weiteres Material der Figur beim Start.
  const barIds = [...HOTBAR, ...Object.keys(items).filter((id) => !HOTBAR.includes(id)).sort()].slice(0, 9);
  const hotbar = () => barIds.map((blockId) => ({ blockId, count: items[blockId] || 0 }));
  function paintSlots() {
    hud.setSlots(hotbar(), slot);
  }
  function pickSlot(n) {
    const len = barIds.length;
    slot = ((Number(n) || 0) % len + len) % len;
    offInput?.setSlot(slot);
    paintSlots();
  }
  paintSlots();

  // ---------- Aktionen ----------
  let counter = checkpoint.lastActions?.[actorId]?.actionId || 0;
  let pending = null;             // gesendete, noch nicht bestätigte Aktion
  let lastResult = null;          // Ergebnis der letzten eigenen Aktion
  const waiting = [];             // Bauwünsche, die auf die Bestätigung der vorigen warten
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
  /** Gastgeberin: Aktion prüfen und anwenden, Delta und Ergebnis an die Gegenstelle. → Ergebnis */
  function apply(action) {
    let out;
    try { out = sim.submitAction(action); } catch (err) {
      // falsch geformte Aktion: nichts hat sich geändert, die Absenderin erhält eine Ablehnung ohne Revision
      console.warn('[glimmer] Aktion verworfen', err);
      out = { result: { actorId: action.actorId, actionId: action.actionId, accepted: false, reason: 'unknown_kind', rev: null }, delta: null, chunks: [] };
    }
    const { result, delta, chunks } = out;
    if (delta) { send('reliable', { type: 'delta', ...delta }); stage.dirty(chunks); refreshItems(); }
    if (action.actorId !== actorId) send('reliable', { type: 'result', ...result });
    return result;
  }
  /** Ergebnis der eigenen Aktion: Meldung bei Ablehnung, nächsten wartenden Bauwunsch absenden. */
  function settle(result) {
    lastResult = { actionId: result.actionId, accepted: !!result.accepted, reason: result.reason ?? null, rev: result.rev ?? null };
    pending = null;
    hud.setPending(false);
    if (!result.accepted) hud.setStatus(result.reason || 'unknown_kind');
    const next = waiting.shift();
    if (next) request(next.kind, next.payload);
  }
  function act(name) {
    if (name !== 'break' && name !== 'place') return;
    aimMode = name;
    if (!target) return;
    if (name === 'break') { request('block.remove', { pos: [...target.hit] }); return; }
    const s = hotbar()[slot];
    if (!s || !target.canPlace) return;
    if (s.count <= 0) { hud.setStatus('no_material'); return; }
    request('block.set', { pos: [...target.adjacent], blockId: s.blockId });
  }

  // ---------- Eingabe ----------
  offInput = attachInput(el, {
    onMove(m) { axes.right = m.right; axes.forward = m.forward; axes.jump = !!m.jump; },
    onLook(d) { if (running) { look.yaw += d.dyaw; look.pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, look.pitch + d.dpitch)); } },
    onAction(name, detail) {
      if (name === 'slot') pickSlot(detail);
      else if (name === 'camera') camera.setMode(camera.mode === 'shoulder' ? 'first' : 'shoulder');
      else if (name === 'menu') onMenu();
      else act(name);
    },
  }, { slots: barIds.length });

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
        if (r.applied) { stage.dirty(r.chunks); refreshItems(); }
        return true;
      }
      case 'result':
        if (!host && pending && m.actorId === actorId && m.actionId === pending.actionId) settle(m);
        return true;
      case 'move':
        if (host && m.seq > remote.seq) Object.assign(remote, { right: m.axes?.right || 0, forward: m.axes?.forward || 0, jump: !!m.axes?.jump, yaw: m.yaw, pitch: m.pitch, seq: m.seq, at: performance.now() });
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
    cur = Object.fromEntries(Object.entries(out.actors).map(([id, a]) => [id, poseOf(a)]));
    if (!solo) send('fast', { type: 'pose', tick: out.tick, actors: cur });
  }
  const mix = (a, b, t) => ({ pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)], yaw: b.yaw, pitch: b.pitch });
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
   * Zielblock im Blick: Strahl vom Auge der Figur, Reichweite bis zur Zellmitte (technik.md 8.1). In der Schulterkamera liegt
   * das Fadenkreuz auf dem Kamerastrahl. Deshalb zuerst den Punkt unter dem Fadenkreuz suchen und dann vom Auge dorthin zielen.
   */
  function aim(me, cam) {
    const eye = eyeOf(me.pos, BODY);
    const dir = lookDir(look.yaw, look.pitch);
    let toward = dir;
    if (cam && camera.mode !== 'first') {
      // Der Kamerastrahl beginnt auf Höhe der Figur, damit nichts zwischen Kamera und Figur zum Ziel wird.
      const t0 = Math.max(0, (eye[0] - cam.eye[0]) * dir[0] + (eye[1] - cam.eye[1]) * dir[1] + (eye[2] - cam.eye[2]) * dir[2]);
      const from = [cam.eye[0] + dir[0] * t0, cam.eye[1] + dir[1] * t0, cam.eye[2] + dir[2] * t0];
      const far = config.reach + 2;
      const seen = stage.raycast(from, dir, far);
      if (!seen || seen.distance > 0) {
        const d = seen ? seen.distance + 0.01 : far;            // ein Stück in den Block hinein: derselbe Block wird getroffen
        const v = [from[0] + dir[0] * d - eye[0], from[1] + dir[1] * d - eye[1], from[2] + dir[2] * d - eye[2]];
        if (Math.hypot(v[0], v[1], v[2]) > 1e-6) toward = v;
      }
    }
    const hit = stage.raycast(eye, toward, config.reach + 1);
    if (!hit) return null;
    const near = (c) => Math.hypot(c[0] + 0.5 - eye[0], c[1] + 0.5 - eye[1], c[2] + 0.5 - eye[2]) <= config.reach;
    if (!near(hit.hit)) return null;
    // adjacent fehlt, wenn der Strahl schon im Block beginnt: dann lässt sich dort nichts setzen
    const canPlace = !!hit.adjacent && near(hit.adjacent) && world.inBounds(...hit.adjacent);
    return { hit: hit.hit, adjacent: hit.adjacent, blockId: hit.blockId, canPlace };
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
        send('fast', { type: 'move', seq: ++moveSeq, axes: { right: axes.right, forward: axes.forward, jump: axes.jump }, yaw: look.yaw, pitch: look.pitch });
      }
    }
    const poses = posesAt(now);
    const me = poses[actorId];
    if (!me) return;
    const pose = { pos: me.pos, yaw: look.yaw, pitch: look.pitch };
    const cam = stage.look(pose);
    target = running ? aim(me, cam) : null;
    const ziel = target ? { hit: target.hit, adjacent: target.adjacent, blockId: target.blockId, mode: aimMode === 'place' && target.canPlace ? 'place' : 'break' } : null;
    hud.setTarget(ziel);
    const actors = Object.entries(poses)
      .filter(([id]) => !(id === actorId && camera.mode === 'first'))
      .map(([id, p]) => ({ id, slot: slots[id], pos: p.pos, yaw: id === actorId ? look.yaw : p.yaw, pitch: id === actorId ? look.pitch : p.pitch }));
    stage.draw({ actors, marks: targetMarks(ziel), time: now / 1000 });
    frames += 1;
  }
  raf = requestAnimationFrame(frame);

  return {
    receive,
    setRunning(on) {
      running = !!on;
      if (!running) { axes.right = 0; axes.forward = 0; axes.jump = false; acc = 0; offInput?.release(); }
      last = 0;
    },
    /**
     * Gastgeberin: Uhr und Figurenstände in eine Revision überführen, dann den Stand lesen. broadcast: false behält das Delta
     * für sich – vor einem neuen Abgleich, der die Gegenstelle ohnehin auf diesen Stand bringt.
     */
    snapshot({ broadcast = true } = {}) {
      if (host) {
        const delta = sim.flush();
        if (delta && broadcast) send('reliable', { type: 'delta', ...delta });
      }
      return sim.readState();
    },
    /** Nach einem erneuten Abgleich: offene Bauwünsche verwerfen, Zähler aus dem bestätigten Stand übernehmen. */
    resync() {
      const state = sim.readState();
      counter = Math.max(counter, state.lastActions?.[actorId]?.actionId || 0);
      pending = null;
      waiting.length = 0;
      hud.setPending(false);
      refreshItems();
    },
    /** Prüfhaken für die Browserprüfungen. Die Spielerin erreicht dasselbe über Eingabe und HUD. */
    debug: {
      world, sim, stage, blocks, el, hud, role, actorId, otherId,
      look(yaw, pitch) { look.yaw = yaw; look.pitch = pitch; },
      move(right, forward, jump = false) { axes.right = right; axes.forward = forward; axes.jump = jump; },
      act,
      request,
      slot: pickSlot,
      mode: () => aimMode,
      target: () => (target ? { ...target } : null),
      me: () => ({ ...(cur[actorId] || {}), yaw: look.yaw, pitch: look.pitch }),
      other: () => cur[otherId] || null,
      items: () => ({ ...items }),
      block: (x, y, z) => world.getBlock(x, y, z),
      rev: () => sim.readState().rev,
      tick: () => lastTick,
      pending: () => !!pending,
      lastResult: () => (lastResult ? { ...lastResult } : null),
      running: () => running,
      frames: () => frames,
      stats: () => stage.stats(),
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      running = false;
      cancelAnimationFrame(raf);
      try { offInput?.(); } catch (err) { console.error('[glimmer] Eingabe', err); }
      offInput = null;
      try { hud.dispose(); } catch (err) { console.error('[glimmer] HUD', err); }
      stage.dispose();
    },
  };
}
