// raetsel-hilfen.mjs — spielt für Browsertore ein Rätsel zu zweit (G2, sim/puzzles.js) mit echten Tasten: gehen, hinsehen, Q und T.
//
// puzzleTogether([a, b], { go, look?, before? }) → { kind, moves }      a bedient mark, b partnerMark. Läuft, bis der Schritt geschafft ist
//   go(p, punkt)          geht mit echten Tasten dorthin (stride, go oder walk des Tors)
//   look(name)            Zwischenhalt für Bilder und Prüfungen: 'bereit' (beide stehen), 'halb' (Zwischenstand), 'hält' (nur hold), 'irrlicht-n'
//   stop                  nur guide: nach so vielen Stellen aufhören (Zwischenstand)
//   last(p, tun)          ersetzt den letzten Zug, wenn danach sofort eine Szene beginnt und kein Ergebnis mehr abzuwarten ist
// wispAt(pair, want?) → { seer, blind, cell }    wer das Irrlicht gerade sieht und wo es schwebt; want wartet auf diese Zelle
import { mod } from '../lib.mjs';
import { agreeHere, confirmed, lookAt } from './6i-hilfen.mjs';
import { dbg, until } from './1i-licht-mess.mjs';

const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
const mid = (c, y = 0.5) => [c[0] + 0.5, c[1] + y, c[2] + 0.5];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export async function wispAt(pair, want = null, timeout = 8000) {
  const end = Date.now() + timeout;
  for (;;) {
    const cells = await Promise.all(pair.map((p) => dbg(p, (d) => (d.step()?.agree === 'guide' ? d.step().mark : null)))), i = cells.findIndex(Boolean);
    if (i >= 0 && !cells[1 - i] && (!want || same(cells[i], want))) return { seer: pair[i], blind: pair[1 - i], cell: cells[i] };
    if (Date.now() > end) throw new Error(`Irrlicht: ${JSON.stringify(cells)}, erwartet ${want}`);
    await new Promise((done) => { setTimeout(done, 60); });
  }
}

/** Hinsehen und den Faden halten (T). */
async function thread(p, point, last) {
  await lookAt(p, point);
  await p.page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const press = () => p.page.keyboard.press('KeyT');
  return last ? press() : confirmed(p, press);
}
/** Blick auf die eigene Station, bis „Benutzen“ sie bedient. */
async function aim(p, station) {
  const cell = await dbg(p, (d, key) => d.step()?.[key] ?? null, station);
  for (const o of [[0.5, 0.5, 0.5], [0.5, 1.4, 0.5], [2.5, 0.5, 0.5], [-1.5, 0.5, 0.5], [0.5, 0.5, 2.5], [0.5, 0.5, -1.5]]) {
    await lookAt(p, cell.map((v, i) => v + o[i]));
    if (await until(p, (d, key) => d.use()?.kind === 'story.agree' && d.use().payload.station === key, station, 1200)) return;
  }
  throw new Error(`Station ${station} nicht im Blick`);
}

export async function puzzleTogether(pair, { go, look = async () => {}, last = null, stop = null } = {}) {
  const [a, b] = pair, view = await until(a, (d) => (d.step()?.puzzle ? d.step() : null), null, 10000);
  if (!view) throw new Error(`kein Rätsel: ${JSON.stringify(await dbg(a, (d) => d.step()?.id))}`);
  const { chapterId, id, agree: kind } = view, step = STORY_CHAPTERS[chapterId].steps.find((s) => s.id === id);
  const at = (m) => dbg(a, (d, m) => d.world.anchors().find((x) => x.placeId === m.placeId && x.id === m.anchorId).pos, m), [mark, other] = [await at(step.mark), await at(step.partnerMark)];
  const rec = (p = a) => dbg(p, (d, c) => d.records().story[c], chapterId), here = (c) => mid(c, 0);
  /** Der Stand nach einem Zug ist auf beiden Geräten angekommen. */
  const both = async (good) => { for (const p of pair) if (!await until(p, (d, [c, s, want]) => { const r = d.records().story[c]; return r.step !== s || JSON.stringify(r.puzzle ?? null) === want; }, [chapterId, id, JSON.stringify((await rec(good)).puzzle ?? null)], 10000)) throw new Error('Stand kommt nicht an'); };
  let moves = 0;
  const end = async (p, station) => { moves += 1; if (!last) return agreeHere(p, station); await aim(p, station); return last(p, () => p.page.keyboard.press('KeyQ')); };
  const turn = async (p, station) => { moves += 1; await agreeHere(p, station); await both(p); };

  if (kind === 'dials') {
    await Promise.all([go(a, here(mark)), go(b, here(other))]);
    await look('bereit');
    const { goals } = step.puzzle, todo = [];
    for (const [p, key] of [[a, 'mark'], [b, 'partnerMark']]) for (let n = (await rec()).puzzle?.dial?.[key] ?? 0; n !== goals[key]; n = (n + 1) % step.puzzle.gauges[key].length) todo.push([p, key]);
    for (const [i, [p, key]] of todo.entries()) { if (i === todo.length - 1) { await look('halb'); await end(p, key); } else await turn(p, key); }
  }
  if (kind === 'hold') {
    await go(a, here(mark));
    await go(b, [mark[0] - 0.5, mark[1], mark[2] + 1.5]);
    await look('bereit');
    await turn(a, 'mark');
    await look('hält');
    await go(b, here(other));
    await look('halb');
    await end(b, 'partnerMark');
  }
  if (kind === 'guide') {
    const pier = [mark[0] + 0.5, mark[1], mark[2] - 1.5];
    await Promise.all([go(a, pier), go(b, [pier[0] + 1, pier[1], pier[2]])]);
    await look('bereit');
    for (let n = (await rec()).puzzle?.n ?? 0; n < step.puzzle.stations.length; n++) {
      if (stop !== null && n >= stop) return { kind, moves };
      const { seer, blind, cell } = await wispAt(pair, step.puzzle.stations[n].map((v, i) => v + mark[i]));   // die Anzeige folgt dem Datensatz ein Bild später
      await thread(seer, mid(cell)); moves += 1;
      await look(`irrlicht-${n}`);
      const final = n === step.puzzle.stations.length - 1;
      moves += 1;
      if (final && last) await last(blind, () => thread(blind, mid(cell), true)); else await thread(blind, mid(cell));
      if (!final && !await until(a, (d, [c, n]) => d.records().story[c].puzzle?.n === n, [chapterId, n + 1], 8000)) throw new Error(`Irrlicht folgt nicht: ${JSON.stringify(await rec())}`);
    }
  }
  if (kind === 'together') {
    await Promise.all([go(a, here(mark)), go(b, here(other))]);
    await look('bereit');
    for (let n = 0; n < 12 && (await rec()).step === id; n++) {
      const before = (await rec()).puzzle?.n ?? 0;
      if (before === 2) await look('halb');
      await Promise.all([aim(a, 'mark'), aim(b, 'partnerMark')]);
      await Promise.all(pair.map((p) => p.page.keyboard.press('KeyQ')));
      moves += 2;
      if (last && before === 2) return { kind, moves };
      await until(a, (d, [c, s, n]) => { const r = d.records().story[c]; return r.step !== s || (r.puzzle?.n ?? 0) > n; }, [chapterId, id, before], 4000);
      await new Promise((done) => { setTimeout(done, 1700); });
    }
  }
  if (last) return { kind, moves };
  for (const p of pair) if (!await until(p, (d, [c, s]) => d.records().story[c].step !== s, [chapterId, id], 10000)) throw new Error(`${chapterId}/${id} nicht gelöst: ${JSON.stringify(await rec(p))}`);
  return { kind, moves };
}
