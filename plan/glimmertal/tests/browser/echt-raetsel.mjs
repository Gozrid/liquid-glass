// Die vier Rätsel zu zweit mit echter Bedienung lösen (Korrekturen G2 und P1):
//   python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/echt-raetsel.mjs [spiegelsee] [kammgebirge] [daemmermoor] [finale]
// Die Gastgeberin spielt mit Maus und Tasten, der Gast am Tablet nur mit Fingern. Jede Welt beginnt gleich vor dem Rätsel, die beiden gehen selbst an ihren Platz.
// Sie handeln nach dem, was auf den Bildschirmen steht: Am See dreht jede, bis der Pegel der anderen an der Kerbe steht, und im Moor nennt nur die Sehende den
// Ort des Irrlichts. Geprüft ist auch, dass ohne die andere nichts aufgeht und dass das Kapitel danach weiter ist.

import path from 'node:path';
import { assertServer, closeAll, launch, mod, runDir, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import { WIN, finish, free, fromStore, player, press, read, scenes, seen, sleep, together, tries, turn, walk } from './echt.mjs';
import { open, playedWorld } from '../szenen/welt.mjs';

const { encodeWorld } = await import(mod('glimmer/save/codec.js'));
const { STORY_CHAPTERS } = await import(mod('glimmer/content/catalog.js'));
/** Kapitel → Schritt davor und, wo nötig, der Platz der beiden. */
const START = { spiegelsee: ['start'], kammgebirge: ['erzader'], daemmermoor: ['start'], finale: ['aufstieg', ['himmelsinseln', 'korb-inseln']] };
const asked = process.argv.slice(2).filter((c) => START[c]), chapters = asked.length ? asked : Object.keys(START);
await assertServer();
const run = runDir('echt-raetsel');
const t = tally(), J = JSON.stringify, logs = [], metrics = { raetsel: {} };
const plus = (a, b) => a.map((v, i) => v + b[i]), mid = (c) => plus(c, [0.5, 0.5, 0.5]);
const AROUND = [[0.5, 0.5, 0.5], [0.5, 1.4, 0.5], [2.5, 0.5, 0.5], [-1.5, 0.5, 0.5], [0.5, 0.5, 2.5], [0.5, 0.5, -1.5]];

const browser = await launch();
for (const chapter of chapters) {
  const [after, at = null] = START[chapter], step = STORY_CHAPTERS[chapter].steps.find((s) => s.puzzle || s.agree === 'together'), t0 = Date.now();
  const world = { ...playedWorld(chapter, after, { at, hour: 10, names: { 1: 'Lena', 2: 'Tom' } }), worldId: `w-echtraetsel-${chapter}` }, w = open(world);
  const mark = w.anchor(step.mark.placeId, step.mark.anchorId), other = w.anchor(step.partnerMark.placeId, step.partnerMark.anchorId);
  const A = await player(browser, { name: 'A' }), B = await player(browser, { name: 'B', touch: true }), both = [A, B];
  const rec = (p = A) => read(p, (d, id) => d.records().story[id], chapter), over = (p = A) => read(p, (d, [id, step]) => d.records().story[id].step !== step, [chapter, step.id]);
  const until = async (done, ms = 6000) => { for (const end = Date.now() + ms; ;) { const v = await done(); if (v || Date.now() > end) return v || null; await sleep(40); } };
  /** Hinsehen, bis „Benutzen“ die eigene Station bedient. */
  const face = async (p, key) => {
    const offers = (ms) => seen(p, (d, key) => { const u = d.use(); return u?.kind === 'story.agree' && u.payload.station === key && !d.pending(); }, key, ms);
    for (const o of AROUND) { await turn(p, plus(key === 'mark' ? mark : other, o), { tol: 0.03 }); if (await offers(700)) return; }
    throw new Error(`„Benutzen“ täte hier ${J(await read(p, (d) => d.use()))} statt ${key}`);
  };
  /** „Benutzen“ an der eigenen Station, bis done() gilt. */
  const pull = (p, key, done) => tries(`${p.name}: ${chapter} an ${key} „Benutzen“`, async () => {
    if (await done()) return;
    await face(p, key);
    await press(p, 'use');
    if (!await until(done)) throw new Error(`ohne Wirkung: ${J([await read(p, (d) => d.lastResult()), await rec()])}`);
  });
  const play = {
    async dials() {
      await Promise.all([walk(A, mark), walk(B, other)]);
      // Den Stand ihres Pegels liest jede am eigenen Rad ab und sagt ihn der anderen an
      const told = async (key) => { const [p, own] = key === 'mark' ? [B, 'partnerMark'] : [A, 'mark'], said = await seen(p, (d, own) => d.step()?.puzzle?.notes?.[own] ?? null, own); return said.match(/steht auf (\d) von \d, die Kerbe ist bei (\d)/).slice(1).map(Number); };
      let turns = 0;
      for (const [p, key] of [[A, 'mark'], [B, 'partnerMark']]) for (;;) {
        if (await over()) break;
        const [now, goal] = await told(key);
        if (now === goal) break;
        if (turns++ > 8) throw new Error(`der Pegel kommt nicht an die Kerbe: ${J(await rec())}`);
        await pull(p, key, async () => await over() || (await told(key))[0] !== now);
      }
      return turns;
    },
    async hold() {
      await walk(A, mark);
      const gate = step.then[0].offsets.map((o) => plus(mark, o)), open = (want) => until(async () => (await Promise.all(both.map((p) => read(p, (d, cells) => cells.every((c) => d.block(...c) === 'block.air'), gate)))).every((x) => x === want));
      t.check('kammgebirge: Ohne Halterin ist das Gatter zu', !!await open(false));
      await pull(A, 'mark', () => read(A, (d) => d.step()?.puzzle?.holding === true));
      t.check('kammgebirge: A hält die Winde, das Gatter ist für beide offen', !!await open(true));
      await walk(B, other);
      await B.shot(path.join(run.dir, 'kammgebirge-halle-B.png'));
      await pull(B, 'partnerMark', over);
      return 2;
    },
    async guide() {
      const pier = plus(mark, [0, 0, -2]);
      await Promise.all([walk(A, pier), walk(B, plus(pier, [1, 0, 0]))]);
      const sees = (p) => read(p, (d) => (d.step()?.agree === 'guide' ? d.step().mark : null)), seers = [];
      for (let n = 0; n < step.puzzle.stations.length; n++) {
        const want = plus(mark, step.puzzle.stations[n]).join();
        const cell = await until(async () => { const all = await Promise.all(both.map(sees)), i = all.findIndex(Boolean); if (i < 0 || all[1 - i] || all[i].join() !== want) return null; seers[n] = both[i].name; return all[i]; }, 8000);
        if (!cell) throw new Error(`Irrlicht ${n + 1}: ${J(await Promise.all(both.map(sees)))}, erwartet ${want}`);
        const moved = async () => await over() || (await rec()).puzzle?.n === n + 1;
        // Beide richten den Faden auf die genannte Stelle. Wer schon leuchtet, löst ihn erst und hält ihn dann dorthin
        for (let round = 0; !await moved(); round++) {
          if (round === 3) throw new Error(`Irrlicht ${n + 1} folgt nicht: ${J(await rec())}`);
          for (const p of both) { if (await moved()) break; await turn(p, mid(cell), { tol: 0.02 }); await sleep(150); await press(p, 'thread'); await until(() => read(p, (d) => !d.pending()), 2000); }
          await until(moved, 1500);
        }
        if (n === 1) for (const p of both) await p.shot(path.join(run.dir, `daemmermoor-${p.name}.png`));
      }
      t.check('daemmermoor: Sie sehen das Irrlicht abwechselnd', seers.every((s, i) => !i || s !== seers[i - 1]), J(seers));
      return step.puzzle.stations.length * 2;
    },
    async together() {
      await Promise.all([walk(A, mark), walk(B, other)]);
      const hits = async () => (await rec()).puzzle?.n ?? 0;
      await face(A, 'mark');
      await press(A, 'use');
      await sleep(2500);
      t.check('finale: Eine Harfe allein ist kein Akkord', await hits() === 0 && !await over(), J(await rec()));
      let chords = 0;
      while (!await over()) {
        const now = await hits();
        await tries(`Akkord ${now + 1}`, async () => {
          const done = async () => await over() || await hits() > now;
          if (await done()) return;
          await Promise.all([face(A, 'mark'), face(B, 'partnerMark')]);
          await Promise.all(both.map((p) => press(p, 'use')));
          chords += 1;
          if (!await until(done, 4000)) { await sleep(1700); throw new Error(`kein Akkord: ${J(await rec())}`); }
        });
        await sleep(1700);
      }
      return chords;
    },
  };
  try {
    await Promise.all(both.map(fromStore));
    await A.page.locator(`${WIN} [data-field="world-file"]`).setInputFiles({ name: 'raetsel.world', mimeType: 'application/json', buffer: Buffer.from(encodeWorld(world)) });
    await A.page.locator(`${WIN} .glim-world[data-world="${world.worldId}"]`).waitFor();
    await together(A, B, { worldId: world.worldId, figure: 1 });
    await scenes(both);
    if ((await rec()).step !== step.id) throw new Error(`Die Welt steht nicht vor ${step.id}: ${J(await rec())}`);
    const moves = await play[step.agree]();
    const end = await Promise.all(both.map((p) => seen(p, (d, [id, next]) => (d.records().story[id].step === next ? next : null), [chapter, step.next], 8000)));
    metrics.raetsel[chapter] = { art: step.agree, zuege: moves, sekunden: Math.round((Date.now() - t0) / 1000) };
    t.check(`${chapter}: „${step.title}“ ist mit Maus und Fingern gelöst, danach kommt „${step.next}“`, end.every((e) => e === step.next), J(metrics.raetsel[chapter]));
    await scenes(both, 6000);
    await Promise.all(both.map(free));
    for (const p of both) await p.shot(path.join(run.dir, `${chapter}-danach-${p.name}.png`));
    t.check(`${chapter}: beide Welten sind danach gleich`, !!await sameLive(A, B));
  } catch (err) {
    t.check(`${chapter}: ohne Abbruch`, false, err.stack);
    for (const p of both) await p.shot(path.join(run.dir, `abbruch-${chapter}-${p.name}.png`));
  }
  for (const p of both) { logs.push(...p.logs); await p.close(); }
}
await closeAll(browser);
process.exit(await finish(t, run, metrics, logs, 'node plan/glimmertal/tests/browser/echt-raetsel.mjs') ? 1 : 0);
