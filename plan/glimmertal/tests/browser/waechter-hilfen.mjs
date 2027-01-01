// waechter-hilfen.mjs — Kampf (W2) und Handlung am friedlichen Wächter (G10) für Browsertore, beide Figuren zugleich.
//
// Den Blick stellt die Prüfung über debug.look, gelaufen und geschlagen wird mit Tasten und derselben Aktion wie „Abbauen“. Was die Figuren tun, entscheidet
// moveOf aus tests/waechter.mjs. Mit Maus und Fingern besiegt echt-kampf.mjs die Wächter.
//
//   guardianOf(p) → Wächterfigur im Bild (guardianProps) oder null
//   fight(pair, chapterId, { rounds, watch, hit }) → { hits, ms }   bis der Schritt weiter ist oder rounds Runden gewonnen sind. hit(p): eigener Schlag.
//                                       Bricht sofort ab, wenn eine Figur vom Kampfplatz stürzt oder ohne Mut fällt: Zurück kommt dann keine
//   vote(pair, choice) → beide wählen diese Antwort im Tagebuch, der Stand auf beiden Geräten
//   calmDown(pair, chapterId) → tut, was der Wächter nach der richtigen Antwort sagt, bis der nächste Schritt da ist
import { mod, sleep } from '../lib.mjs';
import { dbg, sameLive, until, walkTo } from './1i-licht-mess.mjs';
import { closeJournal, journalAction, lookAt, stride } from './6i-hilfen.mjs';
import { calmPlaces, moveOf, places } from '../waechter.mjs';

const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
export const guardianOf = (p) => dbg(p, (d) => d.fight().guardians[0] ?? null);
/** Begehbare Zellen auf Höhe des Wächters. → Set aus 'x,z' */
export async function arena(p) {
  const list = await dbg(p, (d) => {
    const g = d.fight().guardians[0];
    if (!g) return null;
    const [gx, y, gz] = g.pos.map(Math.floor), solid = (x, y, z) => !!d.blocks.list[d.world.getIndex(x, y, z)]?.solid, out = [];
    for (let x = gx - 12; x <= gx + 12; x++) for (let z = gz - 12; z <= gz + 12; z++) if (solid(x, y - 1, z) && !solid(x, y, z) && !solid(x, y + 1, z) && d.block(x, y, z) !== 'block.water') out.push([x, z].join());
    return out;
  });
  if (!list) throw new Error('kein Wächter im Bild');
  return new Set(list);
}
const markOf = (g) => g.pos.map(Math.floor);
/** Wer welchem Platz näher ist, nimmt ihn: Sonst laufen beide auf dem schmalen Steg ineinander. */
async function nearest(pair, spots) {
  const pos = await Promise.all(pair.map((p) => dbg(p, (d) => d.me().pos))), far = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  return far(pos[0], spots[0]) + far(pos[1], spots[1]) > far(pos[0], spots[1]) + far(pos[1], spots[0]) ? [spots[1], spots[0]] : spots;
}
const recOf = (p, id) => dbg(p, (d, id) => d.records().story[id] ?? null, id);
const LOOK = 1.4;
/** Ist der Kampf für diese Figur vorbei, weil der Schritt weiter ist oder eine Szene läuft? */
const ended = (p, chapterId, from) => dbg(p, (d, [id, from]) => !!d.film().live || d.records().story[id]?.step !== from, [chapterId, from]);

/** Spielt eine Figur, bis over() gilt. */
async function play(p, chapterId, home, cells, over, watch, hit) {
  const { keyboard } = p.page;
  let down = false, last = '', low = 0;
  const walk = async (on) => { if (on !== down) { down = on; await keyboard[on ? 'down' : 'up']('KeyW'); } };
  try {
    while (!over.now) {
      const s = await dbg(p, (d, id) => ({ me: d.me().pos, g: d.fight().guardians[0] ?? null, actorId: d.actorId, rec: d.records().story[id], fallen: d.fight().fallen, sight: d.sight().guardian || d.sight().creature, live: !!d.film().live }), chapterId);
      if (!s?.g || s.live) { await walk(false); if (s?.rec) over.see(s.rec); await sleep(40); continue; }
      over.see(s.rec);
      if (over.now) break;
      const key = `${s.g.phase}${s.g.start}`;
      if (key !== last) { last = key; await watch?.(p, s.g); }
      if (s.fallen) throw new Error(`${p.tag ?? 'Figur'} ist ohne Mut gefallen, aufhelfen kann diese Prüfung nicht`);
      // Tiefer als LEVEL steht niemand mehr am Platz. Springen und ein Rückstoß dauern keine Sekunde
      low = s.me[1] < s.g.pos[1] - 3 ? low || Date.now() : 0;
      if (low && Date.now() - low > 1000) throw new Error(`${p.tag ?? 'Figur'} ist vom Kampfplatz gestürzt: ${s.me.map((v) => v.toFixed(1))}, der Wächter steht bei ${s.g.pos}`);
      const next = moveOf({ me: s.me, actorId: s.actorId, g: s.g, cells, home });
      if (next.go) { await dbg(p, (d, to) => { const m = d.me().pos; d.look(Math.atan2(-(to[0] - m[0]), -(to[2] - m[2])), 0); }, next.go); await walk(true); } else {
        await walk(false);
        await lookAt(p, [s.g.pos[0], s.g.pos[1] + LOOK, s.g.pos[2]]);
        // Der Siegtreffer der anderen öffnet vielleicht gerade die Szene: Dann geht dieser Schlag ins Leere und ist kein Fehler
        if (next.strike && s.sight && !await ended(p, chapterId, over.from)) await hit(p).catch(async (err) => { if (!await ended(p, chapterId, over.from)) throw err; });
      }
      await sleep(25);
    }
  } finally { await walk(false); }
}
export async function fight(pair, chapterId, { rounds = Infinity, watch = null, hit = (p) => dbg(p, (d) => d.act('break')), timeout = 240000 } = {}) {
  const t0 = Date.now(), g = await until(pair[0], (d) => d.fight().guardians[0] ?? null, null, 15000);
  if (!g) throw new Error(`${chapterId}: kein Wächter im Bild`);
  const cells = await arena(pair[0]), spots = await nearest(pair, places(cells, markOf(g))), from = (await recOf(pair[0], chapterId)).step;
  const over = { now: false, hits: 0, from, see(rec) { if (rec.step !== from || (rec.encounter?.hits ?? 0) >= rounds) this.now = true; this.hits = Math.max(this.hits, rec.encounter?.hits ?? 0); } };
  const late = setTimeout(() => { over.now = true; over.late = true; }, timeout);
  const one = (p, i) => play(p, chapterId, spots[i], cells, over, watch, hit).catch((err) => { over.now = true; throw err; });
  try {
    const bad = (await Promise.allSettled(pair.map(one))).find((r) => r.status === 'rejected');
    if (bad) throw bad.reason;
  } finally { clearTimeout(late); }
  if (over.late) throw new Error(`${chapterId}: der Kampf endet nicht: ${JSON.stringify(await recOf(pair[0], chapterId))}`);
  return { hits: over.hits, ms: Date.now() - t0 };
}

export async function vote(pair, choice) {
  for (const p of pair) await journalAction(p, `riddle-${choice}`);
  await sameLive(...pair);
}
export async function calmDown(pair, chapterId, { watch = null, thread = true } = {}) {
  for (const p of pair) await closeJournal(p);
  const g = await until(pair[0], (d) => { const g = d.fight().guardians[0]; return g?.calm ? g : null; }, null, 8000);
  // Stehen beide nach der Antwort schon richtig, ist die Handlung vielleicht vorbei, bevor diese Prüfung hinsieht (Sturmwächter)
  const rec = await recOf(pair[0], chapterId);
  if (!g && !rec.encounter && STORY_CHAPTERS[chapterId].steps.some((s) => s.agree === 'encounter' && rec.done.includes(s.id))) return rec.step;
  if (!g) throw new Error(`${chapterId}: der Wächter wartet auf keine Handlung: ${JSON.stringify(await recOf(pair[0], chapterId))}`);
  const kind = g.look.riddle.calm.kind, cells = await arena(pair[0]), spots = await nearest(pair, calmPlaces(kind, cells, markOf(g))), from = (await recOf(pair[0], chapterId)).step;
  await Promise.all(pair.map(async (p, i) => {
    const y = g.pos[1], to = [spots[i][0], y, spots[i][2]];
    await stride(p, to).catch(() => walkTo(p, to, { tol: 0.3 }));
    await lookAt(p, [g.pos[0], y + LOOK, g.pos[2]]);
  }));
  if (thread) for (const p of kind === 'faden' ? pair.slice(0, 1) : kind === 'faeden' ? pair : []) {
    await lookAt(p, [g.pos[0], g.pos[1] - 0.02, g.pos[2]]);
    for (let n = 0; n < 4 && !await until(p, (d) => d.thread(), null, 1200); n++) await p.page.keyboard.press('KeyT');
  }
  await watch?.(g);
  const ok = await until(pair[1], (d, [id, from]) => { const r = d.records().story[id]; return r && r.step !== from ? r.step : null; }, [chapterId, from], 25000);
  if (!ok) throw new Error(`${chapterId}: die Handlung „${kind}“ gelingt nicht: ${JSON.stringify([await recOf(pair[0], chapterId), await Promise.all(pair.map((p) => dbg(p, (d) => [d.me().pos, d.me().yaw, d.thread(), d.use()])))])}`);
  return ok;
}
