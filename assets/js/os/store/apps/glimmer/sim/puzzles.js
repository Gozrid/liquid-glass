// puzzles.js — Glimmertal: die vier Rätsel zu zweit (Korrekturen G2). Eigentümer: Geschichte (G). Vertrag: technik.md 14, „Rätsel zu zweit“.
//
// Rein. sim/story.js ruft an: playPuzzle aus story.agree, guideStep nach jeder angenommenen Aktion, puzzleView für die Anzeige. Bei der
// Gastgeberin läuft dazu createPuzzleSystem. Der Zwischenstand liegt in story[kapitel].puzzle und fällt beim Weiterrücken von selbst weg.
//
// Ein Schritt nennt seine Art in agree, die beiden Stationen in mark und partnerMark und die Maße in puzzle. Alle Versätze gelten zu mark.
//
//   dials      „Zwei Pegel“. Jede Drehung hebt den Pegel am anderen Ufer um eine Stufe, nach der obersten beginnt er unten. Gelöst, wenn
//              beide Pegel an ihrer Kerbe stehen und an jedem Rad eine Figur.
//              puzzle { gauges: { mark, partnerMark }, goals: { mark, partnerMark }, wheel }   gauges[rad]: Zellen des Pegels, den dieses
//              Rad bewegt, von unten nach oben. goals[rad]: seine Zielstufe ab 0. Stand { dial: { mark, partnerMark } }
//   hold       „Eine hält, eine geht“. Wer an mark „Benutzen“ drückt, hält das Gatter aus der Folge openPassage offen, solange sie dort stehen
//              bleibt (THREAD_SLACK). Die andere löst an partnerMark. puzzle { wheel, text }
//              Stand { by, pos, open: [Zelle…] }   open: vom Halten geöffnete Zellen, sie schließen sich wieder, nie auf eine Figur. Ohne by hält niemand
//   guide      „Das Irrlicht führen“. Es schwebt an stations[n] und zieht weiter, sobald zwei Fäden verschiedener Figuren es treffen: Der
//              Faden zählt auf ganzer Länge (THREAD_GLOW), denn hinter dem Licht ist oft nur Luft oder Wasser. Sehen kann es nur eine, bei jeder Station die andere. Keine Zustimmung, keine Blöcke.
//              puzzle { stations, text }   Stand { n }
//   together   „Ein Akkord“. Beide spielen an verschiedenen Stationen binnen CHORD_WINDOW Ticks, gemessen mit der Uhr der Gastgeberin. Jeder
//              Akkord löst eine Reihe der Folge openPassage auf, von oben nach unten. Nach CHORD_PATIENCE vergeblichen Versuchen gilt
//              CHORD_WIDE. Stand { n, miss, at: { [actorId]: { tick, station, late? } } }
//
//   wheel: { mark?, partnerMark? }   Zellen der Former-Räder
//   text: { self, other }            Schritttext, sobald eine hält oder das Irrlicht sieht: für sie selbst und für die andere ({P}: ihr Name)
//
// checkPuzzle(step) → '' oder was nicht stimmt
// playPuzzle(ctx, run, actorId, station) → Delta-Gruppe oder { reject }      run = { chapter, step, rec, ids, mark, anchor }
// guideStep(ctx, view, run) → Delta-Gruppe oder null                         view: Sicht nach der Aktion { records, actors }
// createPuzzleSystem({ chapters, anchor }) → System 'puzzle'                 alle PUZZLE_EVERY Ticks: setzt fehlende Blöcke in freie Zellen (wo
//   jemand gebaut hat, bleibt es stehen), schließt ein losgelassenes Gatter, löst fertige Pegel, sobald beide am Rad stehen
// puzzleView(step, rec, { mark, partnerMark, actors, actorId, partner }) → { kind, text, status, goals, ready, mark?, notes?, holding?, wheels }
//   text '' gilt: Text des Kapitels · status: Zeile im Tagebuch · goals: Stationen, zu denen diese Figur jetzt soll · ready: 'none', solange
//   nicht an beiden Stationen jemand steht · notes[station]: zweite Zeile des Hinweises am Rad · mark (guide): die Zelle des Irrlichts oder null

import { THREAD_GLOW, THREAD_SLACK, threadActive } from '../content/thread.js';
import { AIR, actorInCell, isCell } from './building.js';
import { isDown } from './creatures.js';
import { eyeOf } from './movement.js';
import { TEXT_MAX, canPlay, completeStep, reachGoal, resolved } from './story.js';

export const PUZZLES = Object.freeze(['dials', 'hold', 'guide', 'together']);
export const isPuzzle = (kind) => PUZZLES.includes(kind);
export const PUZZLE_EVERY = 10;          // so oft sieht das System nach (Ticks)
export const CHORD_WINDOW = 30;          // 1,5 s
export const CHORD_WIDE = 60;            // 3 s
export const CHORD_PATIENCE = 8;
export const WHEEL = 'block.former_wheel', DARK = 'block.former_dark', LIGHT = 'block.former_light';
const KEYS = ['mark', 'partnerMark'];
const NEAR = 4;                          // so nah steht jemand für die Anzeige „an der Station“
const HALL = 12;                         // so weit reicht der Raum hinter dem Gatter, gemessen vom Gegengewicht

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isPos = (p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite);
const sameCell = (a, b) => a.every((v, i) => v === b[i]);
const plus = (a, b) => a.map((v, i) => v + b[i]);
const apart = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const otherOf = (ids, actorId) => ids.find((id) => id !== actorId);
const passageOf = (step) => step.then?.find((e) => e.op === 'openPassage') ?? null;
/** Reihen der Sperre von oben nach unten: [[Versatz…]…]. */
const rowsOf = ({ offsets }) => [...new Set(offsets.map((o) => o[1]))].sort((a, b) => b - a).map((y) => offsets.filter((o) => o[1] === y));

// ---------------------------------------------------------------------------
// Prüfen
// ---------------------------------------------------------------------------
const FIELDS = { dials: ['gauges', 'goals', 'wheel'], hold: ['wheel', 'text'], guide: ['stations', 'text'], together: [] };

export function checkPuzzle(step) {
  const { puzzle = {}, agree: kind } = step;
  if (!isObj(puzzle)) return 'puzzle muss ein Objekt sein';
  const odd = Object.keys(puzzle).find((key) => !FIELDS[kind].includes(key));
  if (odd) return `unbekanntes Feld „${odd}“`;
  const cells = (list) => Array.isArray(list) && list.length > 0 && list.every(isCell) && new Set(list.map(String)).size === list.length;
  if (puzzle.wheel !== undefined && !(isObj(puzzle.wheel) && Object.entries(puzzle.wheel).every(([key, pos]) => KEYS.includes(key) && isCell(pos)))) return 'wheel nennt je Station eine Zelle';
  if (FIELDS[kind].includes('text') && !['self', 'other'].every((key) => typeof puzzle.text?.[key] === 'string' && puzzle.text[key].trim() && puzzle.text[key].length <= TEXT_MAX)) return `text braucht self und other bis ${TEXT_MAX} Zeichen`;
  if (kind === 'dials' && !KEYS.every((key) => cells(puzzle.gauges?.[key]) && puzzle.gauges[key].length > 1 && Number.isInteger(puzzle.goals?.[key]) && puzzle.goals[key] > 0 && puzzle.goals[key] < puzzle.gauges[key].length)) return 'je Rad braucht es einen Pegel und eine Zielstufe über der untersten';
  if (kind === 'guide' && !cells(puzzle.stations)) return 'stations braucht eindeutige Zellen';
  if (['hold', 'together'].includes(kind) && !passageOf(step)) return 'die Folge openPassage fehlt';
  return '';
}

// ---------------------------------------------------------------------------
// Blöcke der Rätsel
// ---------------------------------------------------------------------------
const dialOf = (rec) => ({ mark: 0, partnerMark: 0, ...rec.puzzle?.dial });

/** Was an Rädern und Pegeln zu setzen ist. Nur freie Zellen und die eigenen Anzeigesteine ändern sich, nie etwas Gebautes, nie auf eine Figur.
 *  Alle drei Blöcke sind unzerbrechlich: Nachgesetztes bringt also nie Material ein. */
function display(ctx, { step, mark }, dial) {
  const { gauges = {}, wheel = {} } = step.puzzle ?? {}, out = [];
  const put = (offset, blockId, own = []) => {
    const pos = plus(mark, offset);
    if (!ctx.world.inBounds(...pos)) return;
    const now = ctx.world.getBlock(...pos);
    if (now !== blockId && (own.includes(now) || (now === AIR && !actorInCell(ctx, pos)))) out.push({ pos, blockId });
  };
  for (const offset of Object.values(wheel)) put(offset, WHEEL);
  for (const [key, cells] of Object.entries(gauges)) cells.forEach((offset, i) => put(offset, i === dial[key] ? LIGHT : DARK, [LIGHT, DARK]));
  return out;
}

/** Zellen der Sperre, in denen ihr Material noch steht, werden Luft. */
function clear(ctx, { mark }, { blockId }, offsets) {
  return offsets.map((o) => plus(mark, o)).filter((pos) => ctx.world.inBounds(...pos) && ctx.world.getBlock(...pos) === blockId).map((pos) => ({ pos, blockId: AIR }));
}

/** Neuer Stand des Rätsels. Stimmen aus 1.1 (votes.stations) fallen dabei weg. */
function save({ chapter, rec }, puzzle, blocks = []) {
  const { votes, puzzle: old, ...value } = rec;
  return { flush: true, records: [{ collection: 'story', id: chapter.id, value: { ...value, puzzle } }], ...(blocks.length ? { blocks } : {}) };
}

/** Der Schritt ist geschafft: seine Folgen und die letzten Blöcke des Rätsels in einer Gruppe. */
function finish(ctx, run, blocks = []) {
  const out = completeStep(ctx, run.chapter, run.step, run.rec, run.mark, run.anchor);
  if (out.reject || !blocks.length) return out;
  const fresh = blocks.filter(({ pos }) => !(out.blocks ?? []).some((b) => sameCell(b.pos, pos)));
  return { ...out, blocks: [...(out.blocks ?? []), ...fresh] };
}

// ---------------------------------------------------------------------------
// Regeln
// ---------------------------------------------------------------------------
/** Stimmen beide Pegel, und steht an jedem Rad eine andere? */
function dialsDone(ctx, { step, ids, mark, anchor }, dial) {
  if (!KEYS.every((key) => dial[key] === step.puzzle.goals[key])) return false;
  const cells = [mark, resolved(anchor, step.partnerMark)];
  const at = (id, cell) => isCell(cell) && reachGoal(ctx, ctx.state.actors[id], cell, false) === null;
  return ids.length === 2 && [cells, [...cells].reverse()].some((pair) => ids.every((id, i) => at(id, pair[i])));
}

/** Hält gerade jemand? Nur, wer steht und seit dem Griff am Platz geblieben ist. */
function holderOf(puzzle, { records, actors }) {
  const pos = actors[puzzle?.by]?.pos;
  return isPos(pos) && isPos(puzzle.pos) && apart(pos, puzzle.pos) <= THREAD_SLACK && !isDown(records, puzzle.by) ? puzzle.by : null;
}

export function playPuzzle(ctx, run, actorId, station) {
  const { step, rec, ids } = run, { puzzle } = rec;
  if (step.agree === 'dials') {
    const dial = dialOf(rec);
    dial[station] = (dial[station] + 1) % step.puzzle.gauges[station].length;
    const blocks = display(ctx, run, dial);
    return dialsDone(ctx, run, dial) ? finish(ctx, run, blocks) : save(run, { dial }, blocks);
  }
  if (step.agree === 'hold') {
    const by = holderOf(puzzle, ctx.state);
    if (station === 'partnerMark') return by && by !== actorId ? finish(ctx, run) : { reject: 'not_ready' };
    if (by === actorId) return {};
    const gate = passageOf(step), blocks = clear(ctx, run, gate, gate.offsets);
    return save(run, { by: actorId, pos: [...ctx.actor.pos], open: [...(puzzle?.open ?? []), ...blocks.map((b) => b.pos)] }, blocks);
  }
  const { tick } = ctx.state.clock, { n = 0, miss = 0, at = {} } = puzzle ?? {};
  const theirs = at[otherOf(ids, actorId)], late = !!theirs && theirs.station !== station && tick - theirs.tick > (miss >= CHORD_PATIENCE ? CHORD_WIDE : CHORD_WINDOW);
  if (theirs && theirs.station !== station && !late) {
    const gate = passageOf(step), rows = rowsOf(gate), blocks = clear(ctx, run, gate, rows[n]);
    return n + 1 >= rows.length ? finish(ctx, run, blocks) : save(run, { n: n + 1, miss }, blocks);
  }
  // Zu spät zählt als ein Versuch: Der Ton, der ihn beendet, zählt nicht gleich noch einmal
  const failed = late && !theirs.late;
  return save(run, { n, miss: miss + (failed ? 1 : 0), at: { ...at, [actorId]: { tick, station, ...(failed ? { late: true } : {}) } } });
}

/** Läuft der aktive Faden dieser Figur nah an der Mitte der Zelle vorbei? */
function touches(record, pos, cell, body) {
  if (!threadActive(record, pos)) return false;
  const eye = eyeOf(record.pos, body), way = record.target.map((v, i) => v - eye[i]), to = cell.map((v, i) => v + 0.5 - eye[i]);
  const at = Math.min(1, Math.max(0, way.reduce((sum, v, i) => sum + v * to[i], 0) / (way.reduce((sum, v) => sum + v * v, 0) || 1)));
  return Math.hypot(...to.map((v, i) => v - way[i] * at)) <= THREAD_GLOW;
}

export function guideStep(ctx, view, run) {
  const { step, rec, mark } = run, { stations } = step.puzzle, n = rec.puzzle?.n ?? 0;
  const ids = Object.keys(view.actors), cell = plus(mark, stations[n]);
  if (ids.length !== 2 || !ids.every((id) => touches(view.records.thread?.[id], view.actors[id]?.pos, cell, ctx.physics?.BODY))) return null;
  if (n + 1 >= stations.length) { const out = finish(ctx, run); return out.reject ? null : out; }
  // Beide Fäden erlöschen mit dem Aufbruch: Sonst träfe ein alter Strahl womöglich schon die nächste Stelle
  const out = save(run, { n: n + 1 });
  return { ...out, records: [...out.records, ...ids.map((id) => ({ collection: 'thread', id, value: null }))] };
}

// ---------------------------------------------------------------------------
// System der Gastgeberin
// ---------------------------------------------------------------------------
function tend(ctx, run) {
  const { step, rec } = run, { puzzle } = rec;
  const blocks = display(ctx, run, dialOf(rec));
  if (step.agree === 'dials' && dialsDone(ctx, run, dialOf(rec))) return finish(ctx, run, blocks);
  if (step.agree === 'hold' && puzzle && !holderOf(puzzle, ctx.state)) {
    const gate = passageOf(step).blockId, left = [];
    for (const pos of puzzle.open) {
      if (ctx.world.getBlock(...pos) !== AIR) continue;                       // dort steht inzwischen etwas anderes
      if (actorInCell(ctx, pos)) left.push(pos); else blocks.push({ pos, blockId: gate });
    }
    if (puzzle.by || left.length !== puzzle.open.length) return save(run, { open: left }, blocks);
  }
  return blocks.length ? { blocks } : null;
}

export function createPuzzleSystem({ chapters, anchor = () => null }) {
  const list = Object.values(chapters).filter((c) => c?.format === 2), byId = new Map(list.map((c) => [c.id, c]));
  return Object.freeze({
    id: 'puzzle',
    run(ctx) {
      const { records, actors, clock } = ctx.state;
      if (clock.tick % PUZZLE_EVERY || records.scene?.main) return null;
      for (const chapter of list) {
        const rec = records.story?.[chapter.id], step = rec && chapter.steps.find((s) => s.id === rec.step);
        if (!['dials', 'hold'].includes(step?.agree) || !canPlay(chapter, byId, records)) continue;
        const mark = resolved(anchor, step.mark);
        if (!isCell(mark)) continue;
        const out = tend(ctx, { chapter, step, rec, ids: Object.keys(actors).sort(), mark, anchor });
        if (out && !out.reject) return { ...(out.blocks ? { blocks: out.blocks } : {}), ...(out.records ? { records: out.records } : {}) };
      }
      return null;
    },
  });
}

// ---------------------------------------------------------------------------
// Anzeige
// ---------------------------------------------------------------------------
const named = (text, partner) => text.replaceAll('{P}', partner || 'Die andere');

export function puzzleView(step, rec, { mark, partnerMark = null, records = {}, actors = {}, actorId, partner = '' }) {
  const kind = step.agree, { puzzle } = rec, cells = { mark, partnerMark }, other = otherOf(Object.keys(actors), actorId);
  const here = (id, key) => isPos(actors[id]?.pos) && isCell(cells[key]) && apart(actors[id].pos, plus(cells[key], [0.5, 0, 0.5])) <= NEAR;
  const own = KEYS.find((key) => here(actorId, key)), their = KEYS.find((key) => here(other, key));
  const wheels = Object.fromEntries(Object.entries(step.puzzle?.wheel ?? {}).filter(() => isCell(mark)).map(([key, offset]) => [key, plus(mark, offset)]));
  // Wohin: an die eigene Station, sonst dorthin, wo die andere nicht schon steht
  const out = { kind, text: '', status: '', wheels, goals: own && own !== their ? [own] : KEYS.filter((key) => key !== their), ready: own && their && own !== their ? null : 'none' };
  if (kind === 'dials') {
    const dial = dialOf(rec), { gauges, goals } = step.puzzle, right = KEYS.filter((key) => dial[key] === goals[key]).length;
    // Am eigenen Ufer steht der Pegel, den das andere Rad bewegt
    const note = (key) => `Dein Pegel steht auf ${dial[key] + 1} von ${gauges[key].length}, die Kerbe ist bei ${goals[key] + 1}.`;
    return { ...out, notes: { mark: note('partnerMark'), partnerMark: note('mark') },
      status: right === 2 ? 'Beide Pegel stimmen. Stellt euch jede an ein Rad.' : right ? 'Ein Pegel stimmt, der andere noch nicht.' : 'Noch stimmt kein Pegel.' };
  }
  if (kind === 'hold') {
    const by = holderOf(puzzle, { records, actors });
    // Hinter dem geschlossenen Gatter ist die Winde nicht zu erreichen: Dort wartet das Gegengewicht, bis die andere wieder hält
    const me = actors[actorId]?.pos, gate = isCell(mark) ? mark[2] + passageOf(step).offsets[0][2] + 0.5 : 0;
    const inside = isPos(me) && isCell(mark) && isCell(partnerMark) && (me[2] - gate) * (partnerMark[2] - gate) > 0 && apart(me, partnerMark) <= HALL;
    if (!by) return { ...out, goals: [inside ? 'partnerMark' : 'mark'], status: 'Niemand hält die Winde, das Gatter ist zu.' };
    const holding = by === actorId;
    return { ...out, holding, ready: null, goals: [holding ? 'mark' : 'partnerMark'], text: named(step.puzzle.text[holding ? 'self' : 'other'], partner),
      status: holding ? 'Du hältst die Winde, das Gatter ist offen.' : named('{P} hält die Winde, das Gatter ist offen.', partner) };
  }
  if (kind === 'guide') {
    const { stations, text } = step.puzzle, n = puzzle?.n ?? 0, sees = Object.keys(actors).sort()[n % 2] === actorId;
    return { ...out, ready: null, goals: sees ? ['mark'] : [], mark: sees && isCell(mark) ? plus(mark, stations[n]) : null, text: named(sees ? text.self : text.other, partner),
      status: n ? `Das Irrlicht ist euch schon ${n} von ${stations.length} Mal gefolgt.` : 'Das Irrlicht wartet auf eure beiden Fäden.' };
  }
  const n = puzzle?.n ?? 0, all = rowsOf(passageOf(step)).length;
  return { ...out, status: n ? `${n} von ${all} Akkorden ${n === 1 ? 'ist' : 'sind'} gelungen.` : `Noch ist kein Akkord gelungen, es braucht ${['', 'einen', 'zwei', 'drei'][all] ?? all}.` };
}
