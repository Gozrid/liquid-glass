// 7m.mjs — Glimmertal 7M: Paketszene für Karte, Markierungen, Dorftagebuch, Inschriften und Steinhälften.
// Eine Seite ist entweder Gastgeberin (Simulation mit Systemen) oder Gast (spielt Deltas ein). Die Prüfung reicht Deltas und
// Aktionen zwischen zwei Profilen weiter. Neue Geschichtswelt mit Generator 2 (Wildnis, 7W). Ersatz in dieser Szene: die Regeln
// test.move (Figur versetzen über das Ergebnisfeld move aus 15.1) und test.set (Datensatz setzen, für Ruf und gelesene
// Inschriften in der Form records.lore[id] = { by, tick } aus 7W).
const base = '../../../../../assets/js/os/store/apps/glimmer';
await import(`${base}/ui/theme.js`);
const { storyWorld, REGIONS, WORLD, STORY_CHAPTERS, blockTable, worldStart } = await import(`${base}/content/catalog.js`);
const { createWorld } = await import(`${base}/world/chunks.js`);
const { BODY, moveBody, raycast } = await import(`${base}/world/collision.js`);
const { createSimulation, baseRules } = await import(`${base}/sim/actions.js`);
const M = await import(`${base}/sim/map.js`);
const { friendshipSystem } = await import(`${base}/sim/village.js`);
const { newWorld } = await import(`${base}/state.js`);
const { encodeWorld, decodeWorld } = await import(`${base}/save/codec.js`);
const { validatePlace } = await import(`${base}/place-format.js`);
const { mountJournal, createValleyMap } = await import(`${base}/ui/journal.js`);
const { createStage } = await import(`${base}/stage.js`);
const { tickAt } = await import(`${base}/sim/clock.js`);
const { skyAt } = await import(`${base}/render/sky.js`);
const { LORE } = await import(`${base}/content/lore.js`);

const blocks = blockTable();
const params = new URLSearchParams(location.search);
const role = params.get('role') === 'guest' ? 'guest' : 'host';


const testRules = {
  'test.move'(ctx, { actorId, payload }) { return { move: { [payload.actorId ?? actorId]: payload.pos } }; },
  'test.set'(ctx, { payload }) { return { records: [{ collection: payload.collection, id: payload.id, value: payload.value }] }; },
};

function allPlaces(state) {
  return [...state.places, ...REGIONS.filter(({ place }) => !state.places.some((p) => p.place.id === place.id))
    .map(({ origin, place }) => ({ origin: [...origin], place }))];
}

let sim, world, places, painter, journal, stage, state0;
const outbox = { deltas: [], actions: [] };
const root = document.querySelector('.glim');
let actorId = null;

function setup(state) {
  state0 = state;
  places = allPlaces(state);
  world = createWorld({ meta: state, places, edits: state.blockEdits, blocks });
  sim = createSimulation({
    world, state, rules: { ...baseRules, ...M.mapRules, ...testRules }, physics: { BODY, moveBody, raycast }, blocks,
    config: { ...WORLD.config }, systems: role === 'host' ? [M.createMapSystem({ places }), friendshipSystem] : [],
  });
  const ids = Object.keys(state.actors).sort((a, b) => state.actors[a].slot - state.actors[b].slot);
  actorId = role === 'host' ? ids[0] : ids[1];
  painter?.dispose();
  painter = createValleyMap({ world, blocks, places });
  journal?.dispose();
  journal = mountJournal(root, {
    blocks, map: painter, onClose: () => journal.close(),
    onAct(kind, payload) {
      if (role === 'host') submit(actorId, kind, payload);
      else outbox.actions.push({ actorId, kind, payload });
      refresh();
    },
  });
  painter.update(sim.readState().records);
}

function data(page) {
  const s = sim.readState();
  return { records: s.records, actors: s.actors, actorId, anchors: world.anchors(), chapters: STORY_CHAPTERS, view: null,
    lore: LORE, ...(page ? { page } : {}) };
}
function refresh() { painter.update(sim.readState().records); journal.update(data()); }

function submit(who, kind, payload) {
  const s = sim.readState();
  const out = sim.submitAction({ actorId: who, actionId: (s.lastActions[who]?.actionId ?? 0) + 1, kind, payload });
  if (out.delta) { outbox.deltas.push(out.delta); if (out.delta.blocks?.length) painter.changed(out.delta.blocks); }
  return out.result;
}

/** Oberste begehbare Zelle der Säule (Füße), ab yFrom abwärts. */
function standY(x, z, yFrom = 62) {
  for (let y = Math.min(yFrom, 62); y > 0; y--) {
    if (blocks.list[world.getIndex(x, y - 1, z)].solid && !blocks.list[world.getIndex(x, y, z)].solid && !blocks.list[world.getIndex(x, y + 1, z)].solid) return y;
  }
  return 40;
}

window.t = {
  role,
  /** Gastgeberin: neue Welt anlegen (oder Text laden). → Weltdatei */
  init(text = null) {
    let state;
    if (text) state = decodeWorld(text, { blocks, validatePlace });
    else {
      const start = worldStart();
      const sw = storyWorld();
      state = newWorld({ ...WORLD, generator: WORLD.storyGenerator, ...start, places: sw.places, seed: 4711, tick: tickAt(2, 9), records: { ...start.records, ...sw.records } });
    }
    setup(state);
    return encodeWorld(sim.readState());
  },
  save: () => encodeWorld(sim.readState()),
  /** Wie nach dem Laden eines Spielstands: frische Welt (leerer Teilstückspeicher), frischer Kartenmaler, frisches Tagebuch. */
  reload() { const t0 = performance.now(); setup(sim.readState()); return performance.now() - t0; },
  ids: () => Object.keys(sim.readState().actors).sort((a, b) => sim.readState().actors[a].slot - sim.readState().actors[b].slot),
  state: () => sim.readState(),
  anchors: () => world.anchors(),
  places: () => places.map(({ origin, place }) => ({ id: place.id, origin, size: place.size })),
  standY,
  /** Gastgeberin: Aktion einer Figur (Platz 1 oder 2). */
  act(slot, kind, payload) { const r = submit(this.ids()[slot - 1], kind, payload); refresh(); return r; },
  /** Gastgeberin: weitergereichte Aktion des Gasts. */
  actFor(action) { const r = submit(action.actorId, action.kind, action.payload); refresh(); return r; },
  apply(deltas) {
    for (const d of deltas) { const r = sim.applyDelta(d); if (!r.applied) return false; if (d.blocks?.length) painter.changed(d.blocks); }
    refresh();
    return true;
  },
  take() { const out = { deltas: outbox.deltas.splice(0), actions: outbox.actions.splice(0) }; return out; },
  /** Gastgeberin: einen Rundgang gehen. points = [[x, z, layer?]…], beide Figuren dicht beieinander, Schritt step Blöcke. */
  tour(points, step = 0.25) {
    const ids = this.ids();
    const t0 = performance.now();
    let moves = 0, systems = 0, skipped = 0;
    const sysDeltas = [];
    let [px, pz] = points[0];
    for (const [x, z, sky] of points.slice(1)) {
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, z - pz) / step));
      for (let i = 1; i <= n; i++) {
        const fx = px + (x - px) * i / n, fz = pz + (z - pz) * i / n;
        // nur jede vierte Teilstrecke als Bewegung (Gehtempo 5 Blöcke/s bei 20 Schritten/s), dazwischen nur Systeme
        if (i % 4 === 0 || i === n) {
          for (const [k, id] of ids.entries()) {
            const ax = Math.floor(fx) + k, az = Math.floor(fz);
            const y = sky ? standY(ax, az, 63) : standY(ax, az, (M.skyBoxesOf(places).find((b) => ax >= b.x0 && ax < b.x1 && az >= b.z0 && az < b.z1)?.y ?? 64) - 1);
            try { submit(id, 'test.move', { actorId: id, pos: [ax + 0.5, y, az + 0.5] }); moves++; } catch { skipped++; }
          }
        }
        const out = sim.step(0.05, {});
        for (const { delta } of out.deltas) { outbox.deltas.push(delta); sysDeltas.push(delta); systems++; }
      }
      [px, pz] = [x, z];
    }
    refresh();
    const map = sysDeltas.filter((d) => d.cause === 'sys.map');
    return { ms: performance.now() - t0, moves, skipped, systems, mapRevisions: map.length, mapBytes: map.reduce((n, d) => n + JSON.stringify(d).length, 0),
      seenBytes: JSON.stringify(sim.readState().records.mapSeen ?? null).length };
  },
  /** Kartenmaler: warten, bis das Bild fertig ist; misst die längste Pause zwischen zwei Bildern. */
  async waitMap(limit = 20000) {
    const t0 = performance.now();
    let worstGap = 0, last = performance.now(), frames = 0;
    while (!painter.ready() && performance.now() - t0 < limit) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now();
      worstGap = Math.max(worstGap, now - last);
      last = now;
      frames++;
    }
    return { waited: performance.now() - t0, ready: painter.ready(), frames, worstGap, ...painter.stats() };
  },
  /** Prüfsumme der gerechneten Bytes und des sichtbaren Ausschnitts im Tagebuch (gleicher Inhalt?). */
  mapHash() { return M.pixelHash(painter.pixels); },
  shownMatches() {
    const c = document.querySelector('.glim-journal-frame canvas');
    if (!c) return null;
    const [x0, z0, w, d] = c.closest('[data-view]').dataset.view.split(',').map(Number);
    const copy = document.createElement('canvas');
    copy.width = c.width; copy.height = c.height;
    const g = copy.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const shown = g.getImageData(0, 0, w, d).data;
    const { x0: gx, z0: gz, w: gw } = painter.grid;
    for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) for (let k = 0; k < 4; k++) {
      if (shown[(x + z * w) * 4 + k] !== painter.pixels[((x0 - gx + x) + (z0 - gz + z) * gw) * 4 + k]) return false;
    }
    return true;
  },
  /** Öffnen des Tagebuchs messen: Dauer des Aufrufs bis nach dem nächsten Bild. */
  async open(page) {
    journal.close();
    const t0 = performance.now();
    journal.open(data(page));
    const sync = performance.now() - t0;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return { sync, frame: performance.now() - t0 };
  },
  close: () => journal.close(),
  isOpen: () => journal.isOpen(),
  painterStats: () => painter.stats(),
  /** Steinhälften im echten Renderer: zwei Figuren an pos mit Abstand gap, Kamera vor ihnen. */
  stones({ pos, gap, story, yaw = 0, minute = 1170, frames = 90 }) {
    const el = document.getElementById('stage');
    el.dataset.on = 'true';
    journal.close();
    stage ??= createStage({ root: el, blocks, world, view: 3, mode: 'first', label: 'Steinhälften' });
    const glow = M.stoneGlow({ distance: gap, story });
    const actors = this.ids().map((id, i) => ({ id, slot: i + 1, pos: [pos[0] + (i ? gap / 2 : -gap / 2), pos[1], pos[2]], yaw, pitch: 0,
      look: sim.readState().records.look?.[id], stone: glow }));
    // nahe: beide Figuren im Bild; weiter auseinander: die Kamera bleibt vor Figur 1, damit die Bilder vergleichbar sind
    const eye = { pos: [gap > 3 ? actors[0].pos[0] : pos[0], pos[1] - 0.25, pos[2] - 2.6], yaw: Math.PI, pitch: 0.12 };
    return new Promise((resolve) => {
      let n = 0;
      const sky = skyAt(minute);
      const draw = () => {
        stage.look(eye);
        stage.draw({ actors, marks: [], time: performance.now() / 1000, sky });
        if (++n < frames) requestAnimationFrame(draw); else resolve({ glow });
      };
      requestAnimationFrame(draw);
    });
  },
  hideStage() { document.getElementById('stage').dataset.on = 'false'; },
};
window.dispatchEvent(new Event('t-ready'));
