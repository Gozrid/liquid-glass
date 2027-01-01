// szene.mjs — Szenentor: spielt eine oder mehrere Szenen in einer echten Partie mit zwei Profilen. Vertrag: technik.md 17.10.
//
//   GLIMMER_ROOT="$PWD" GLIMMER_URL=http://127.0.0.1:<port> GLIMMER_PLAYWRIGHT=<playwright> \
//     python3 plan/glimmertal/tests/sperre.py node plan/glimmertal/tests/browser/szene.mjs <szene> [<szene>…]
//
// <szene>       Kennung aus content/scenes/, `alle` für jede ausgelieferte, `probe` für die Probeszene
// --bericht D   legt Bilderbögen und Protokoll zusätzlich im Ordner D ab (sonst nur unter plan/glimmertal/.lokal/szenen/)
// --kurz        nur Durchspielen ohne Wiedersehen und Überspringen
// --gefahren    in einer Welt mit Gefahren statt friedlich, für Szenen nach einem Kampf
// --bauten      in einer Welt, in der alle Dorfbauten schon stehen (content/people/builds.js)
//
// Je Szene: Prüfwelt aus szenen/welt.mjs, die Szene beginnt von selbst über ihren Auslöser · beide spielen durch (Computer und Handy hoch) mit
// Warten auf die andere, Entscheidung falsch und richtig · danach läuft das Spiel weiter (Uhr, HUD, gleicher Stand, Kapitelschritt) · Wiedersehen aus dem
// Tagebuch (Tablet und Handy quer) ohne Wirkung auf die Welt · Überspringen mit Rücknahme. Jeder Abschnitt wird in jedem Bildformat fotografiert.
import fs from 'node:fs';
import path from 'node:path';
import { PLAN, assertServer, closeAll, launch, mod, sleep, tally } from '../lib.mjs';
import { sameLive } from './1i-licht-mess.mjs';
import * as H from './szene-hilfen.mjs';
import { sceneWorld } from '../szenen/welt.mjs';
import { PROBE } from '../szenen/probe.js';

const args = process.argv.slice(2), report = args.includes('--bericht') ? args[args.indexOf('--bericht') + 1] : null, short = args.includes('--kurz');
const wanted = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--bericht');
if (!wanted.length) { console.error('Welche Szene? Aufruf: szene.mjs <kennung>… | alle | probe'); process.exit(2); }
await assertServer();
const { allScenes } = await import(mod('glimmer/scene/list.js'));
const extra = wanted.some((id) => id.startsWith('probe')) ? PROBE : [];
const scenes = allScenes(extra), ids = wanted.flatMap((id) => (id === 'alle' ? allScenes().map((s) => s.id) : id === 'probe' ? PROBE.map((s) => s.id) : [id]));
for (const id of ids) if (!scenes.some((s) => s.id === id)) { console.error(`Szene ${id} gibt es nicht. Bekannt: ${scenes.map((s) => s.id).join(', ')}`); process.exit(2); }

const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-'), base = path.join(PLAN, '.lokal/szenen', stamp);
const t = tally(), logs = [], browser = await launch(), started = Date.now(), story = (r) => JSON.stringify([r.story, r.sceneSeen]);
let A, B, failed = false;
try {
  [A, B] = await Promise.all([H.profile(browser, 'A', 'computer', extra), H.profile(browser, 'B', 'hoch', extra)]);
  for (const id of ids) {
    const scene = scenes.find((s) => s.id === id), dir = path.join(base, id), cam = H.camera(dir), check = (name, ok, more) => t.check(`${id} · ${name}`, ok, more), t0 = Date.now(), pair = [A, B];
    try {
      const world = sceneWorld(scene, { scenes, peaceful: !args.includes('--gefahren'), builds: args.includes('--bauten') });
      await Promise.all([H.setFormat(A, 'computer'), H.setFormat(B, 'hoch')]);
      await H.play(A, B, world);
      const hug = async () => { for (const p of pair) await H.dbg(p, (d) => d.request('gesture.show', { kind: 'hug' })); };
      let root = scene;
      if (root.after.hug) await hug();

      // 1 · Durchspielen
      const live = await H.both(pair, (p) => H.plays(p, id));
      if (!check('beginnt auf beiden Geräten von selbst', live.every(Boolean), JSON.stringify(live.every(Boolean) ? '' : await H.film(A)))) throw new Error('Szene beginnt nicht');
      check('HUD ist ausgeblendet', !(await H.hudShown(A)) && !(await H.hudShown(B)));
      const tick = await H.dbg(A, (d) => d.tick());
      if (scene.agree === false) { await H.both(pair, async (p) => { for (;;) { const l = (await H.film(p))?.live; if (!l || l.id !== id) return; if (l.phase === 'spielt' && l.beats[l.beat] && l.t >= l.beats[l.beat].dur * 0.6) await cam.shot(p, l.beat); await sleep(50); } }); }
      else {
        const res = await H.through(pair, scene, { cam, check, formats: ['tablet', 'quer'] });
        check('beide sehen dieselben Abschnitte', JSON.stringify(res.beats.A) === JSON.stringify(res.beats.B), JSON.stringify(res.beats));
        if (scene.beats.some((b) => b.choice && !(args.includes('--gefahren') && b.when?.peaceful))) check('Entscheidung kam vor', res.answered);
        check('Textfeld und Antworten lassen das Gesicht der sprechenden Figur frei', !res.hidden.length, res.hidden.join(' · '));
        for (const w of res.warnings) t.note(`Hinweis: ${w}`);
      }
      const held = await H.until(A, (d, id) => (d.film().seen[id] ? { how: d.film().seen[id].how, tick: d.tick() } : null), id);
      check('endet als gespielt, die Uhr stand', held?.how === 'gespielt' && held.tick - tick <= 25, JSON.stringify({ ...held, vorher: tick }));

      // Nach der Antwort folgt die Handlung am Wächter (G10). Am Sturmwächter stehen beide nach der Szene schon dicht zusammen: Dann gelingt sie von selbst,
      // und der nächste Schritt mit seiner Szene kommt, bevor hier das Wiedersehen beginnt
      const asked = scene.beats.find((b) => b.choice)?.choice, calm = asked && await H.until(A, (d, ch) => d.records().story[ch]?.encounter?.calm?.n > 0, asked.chapter, 1500);
      if (calm) check('die Handlung am Wächter führt weiter', !!await H.until(A, (d, [ch, st]) => d.records().story[ch].done.includes(st), [asked.chapter, asked.step], 15000), `${asked.chapter}/${asked.step}`);

      // 2 · Das Spiel geht weiter. Folgt gleich die nächste Szene, wird sie übersprungen
      const follow = [];
      for (let i = 0; i < 8; i++) {
        const l = await H.until(A, (d) => d.film().main, null, 1500);
        if (!l) break;
        if (l.id === id) { await sleep(300); continue; }
        follow.push(l.id);
        await H.dbg(A, (d, run) => d.sim.submitAction && d.request('scene.skip', { run, on: true }), l.run);
        await H.dbg(B, (d, run) => d.request('scene.skip', { run, on: true }), l.run);
        await H.until(A, (d, id) => d.film().main?.id !== id, l.id, 8000);
      }
      t.note(`danach: ${follow.join(', ') || 'keine weitere Szene'} · gesehen ${JSON.stringify((await H.film(A)).seen)}`);
      check('beide kommen ins Spiel zurück', (await H.both(pair, (p) => H.over(p))).every(Boolean));
      const from = await H.both(pair, (p) => H.dbg(p, (d) => d.tick()));
      await sleep(900);
      const to = await H.both(pair, (p) => H.dbg(p, (d) => d.tick()));
      check('Uhr läuft wieder, HUD ist da', to.every((v, i) => v > from[i] + 5) && await H.hudShown(A) && await H.hudShown(B), `${from} → ${to}`);
      const steps = await H.both(pair, (p) => H.dbg(p, (d) => ({ step: d.step()?.id ?? null, story: d.records().story })));
      check('Kapitel läuft weiter: beide zeigen denselben Schritt', steps[0].step === steps[1].step && JSON.stringify(steps[0].story) === JSON.stringify(steps[1].story), steps[0].step ?? '');
      const moved = await H.dbg(A, async (d) => { const a = [...d.me().pos]; d.move(0, 1); await new Promise((r) => setTimeout(r, 450)); d.move(0, 0); const b = d.me().pos; return Math.hypot(a[0] - b[0], a[2] - b[2]); });
      if (!(moved > 0.2)) t.note(`Schritt nach vorn: ${moved?.toFixed(2)} (Hindernis vor der Figur?)`);
      check('beide Geräte tragen denselben Stand', !!await sameLive(A, B, 12000));

      if (!short) {
        // 3 · Wiedersehen
        if ((await H.both(pair, H.endCredits)).some(Boolean)) t.note('Der Abspann hat sich nach der Szene geöffnet und ist übersprungen');
        await Promise.all([H.setFormat(A, 'tablet'), H.setFormat(B, 'quer')]);
        await sleep(300);
        const turn = H.node(B, '.glim-turn [data-act="sideways"]');      // „Bitte hochkant“ (B15): trotzdem weiter
        if (await turn.isVisible()) await turn.click();
        const before = await H.both(pair, (p) => H.dbg(p, (d) => d.records()));
        await H.both(pair, async (p) => { await H.openJournal(p, 'scenes'); await H.command(p, `scene-${id}`).click(); });
        const seen = await H.both(pair, (p) => H.plays(p, id));
        if (check('Wiedersehen: beginnt aus dem Tagebuch', seen.every((l) => l?.view === true))) {
          const views = await H.both(pair, (p) => (scene.agree === false ? (async () => { for (;;) { const l = (await H.film(p))?.live; if (!l) return; if (l.phase === 'spielt' && l.beats[l.beat] && l.t >= l.beats[l.beat].dur * 0.6) await cam.shot(p, l.beat); await sleep(50); } })() : H.through([p], scene, { cam, together: false })));
          const hidden = views.flatMap((v) => v?.hidden ?? []);
          if (scene.agree !== false) check('Wiedersehen: Gesicht der sprechenden Figur bleibt frei', !hidden.length, hidden.join(' · '));
          const after = await H.both(pair, (p) => H.dbg(p, (d) => d.records()));
          check('Wiedersehen: endet und ändert nichts', (await H.both(pair, (p) => H.over(p))).every(Boolean) && before.every((r, i) => story(r) === story(after[i])));
        }
        // 4 · Überspringen
        await H.dbg(A, (d, id) => d.startScene(id), id);
        const again = await H.both(pair, (p) => H.plays(p, id));
        if (check('beginnt ein zweites Mal für das Überspringen', again.every(Boolean))) {
          if (scene.agree === false) {
            await H.until(B, (d) => d.film().live?.t >= 0.4);
            await B.page.keyboard.press('Space');            // wer springend ankommt, drückt noch die Leertaste
            await sleep(400);
            const early = await H.film(B);
            check('zu früh getippt läuft sie weiter', early.live?.id === id && early.live.t < 2 && early.live.phase === 'spielt', JSON.stringify([early.live?.t, early.live?.phase]));
            await H.until(B, (d) => d.film().live?.t >= 2.1); await B.page.locator('.glim-scene').click({ position: { x: 40, y: 60 } });
          } else {
            await H.skip(A);
            const asked = await H.until(B, () => { const x = document.querySelector('.glim-scene-row p')?.textContent; return /überspringen/.test(x) ? x : null; }, null, 4000);
            check('Überspringen: eine Stimme reicht nicht, die andere erfährt davon', !!asked && !!(await H.film(A)).main, asked ?? '');
            await H.skip(A);
            check('Überspringen: lässt sich zurücknehmen', !!await H.until(B, (d) => d.film().main && !d.film().main.skip.length, null, 4000));
            await H.skip(B);
            await H.until(A, (d) => d.film().main?.skip.length === 1, null, 4000);
            await H.skip(A);
          }
          const ended = (await H.both(pair, (p) => H.over(p))).every(Boolean), how = (await H.film(B)).seen[id]?.how;
          check('Überspringen: beide sind zurück im Spiel', ended && how === 'uebersprungen', how);
        }
        check('am Ende tragen beide denselben Stand', !!await sameLive(A, B, 12000));
      }
    } catch (err) {
      failed = true;
      check('Durchlauf ohne Abbruch', false, err.stack);
      for (const p of pair) { fs.mkdirSync(dir, { recursive: true }); await p.shot(path.join(dir, `abbruch-${p.tag}.png`)); t.note(`${p.tag}: ${JSON.stringify(await H.film(p).catch(() => null))}`); }
    }
    const list = await H.sheets(browser, cam.taken, dir, scene.name);
    if (report && list.length) { fs.mkdirSync(report, { recursive: true }); for (const f of list) fs.copyFileSync(f, path.join(report, `${id}-${path.basename(f)}`)); }
    t.note(`${id}: ${((Date.now() - t0) / 1000).toFixed(0)} s, ${cam.taken.length} Bilder, Bögen in ${path.relative(PLAN, dir)}`);
    await H.both(pair, (p) => H.leave(p).catch(async () => { await p.page.reload(); await H.stateIs(p, 'menu', 3000); }));
  }
} catch (err) { failed = true; t.check('Aufbau', false, err.stack); }
for (const p of [A, B]) if (p) logs.push(...p.logs);
const bad = t.done(logs);
t.note(`Dauer ${((Date.now() - started) / 1000).toFixed(0)} s`);
if (report) { fs.mkdirSync(report, { recursive: true }); fs.writeFileSync(path.join(report, `szenentor-${ids.length === 1 ? ids[0] : stamp}.txt`), t.lines.join('\n').replaceAll(process.env.HOME, '~') + '\n'); }
await closeAll(browser);
process.exit(bad || failed ? 1 : 0);
