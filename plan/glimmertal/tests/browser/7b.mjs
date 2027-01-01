// 7b.mjs — Glimmertal: Baustoffe und Möbel (7B), Prüftor im Browser:  node plan/glimmertal/tests/browser/7b.mjs
// Eigentümer: 7B. Testseite browser/pages/7b.html lädt Renderer, Welt (world/chunks.js mit echtem Licht) und Inhalte wie die App.
//  1  Messwert: Atlasgröße, Aufbauzeit des Atlas und Anlaufzeit des Renderers (bis zum ersten Bild), alte Palette gegen neue;
//     Ebenen unter MAX_ARRAY_TEXTURE_LAYERS.
//  2  Musterwand mit allen neuen Arten bei Tag und bei Nacht (Laternen in den Lücken): jede Art sichtbar (Vergleich mit der
//     leeren Wand), Farben jeder Familie bei Tag und nachts unterscheidbar (ΔE der gerenderten Mittelfarben), Lampen leuchten
//     nachts selbst.
//  3  Lichtbahnen: jede neue Lampe beleuchtet den Boden so weit, wie ihr Wert gegenüber der Laterne (14) erwarten lässt.
//  4  Eingerichtetes Zimmer bei Tag und Nacht mit Anzeige der Pendeluhr (clockReading wie bei „Benutzen“); Leuchten erhellen
//     das Zimmer nachts.
//  5  Symbole aller neuen Arten (swatchStyle aus ui/item-icons.js) nach Gruppen der Leiste.
// Ergebnis, Protokoll, Messwerte und Bilder landen in berichte/7b/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll, mod } from '../lib.mjs';

await assertServer();
const B = await import(mod('glimmer/content/blocks.js'));
const C = await import(mod('glimmer/sim/clock.js'));

const OLD = B.BLOCKS.findIndex((d) => d.id === 'block.crown_glow') + 1;
const NEW = B.BLOCKS.slice(OLD).filter((d) => d.group).map((d) => d.id);
const byGroup = (g) => NEW.filter((id) => B.groupOf(id) === g);
const fam = (f) => NEW.filter((id) => id === `block.${f}` || id.startsWith(`block.${f}_`)).filter((id) => id !== 'block.plank_dark' && id !== 'block.plank_light');
const FAMILIES = { wool: fam('wool'), plaster: fam('plaster'), shingle: fam('shingle') };
const inFam = new Set(Object.values(FAMILIES).flat());
const BUILD = byGroup('build');
const NATURE_FURN = [...byGroup('nature'), ...byGroup('furniture')];
const LIGHTS = byGroup('light');
// Fabius' vier Möbel (G25) hingen in der Möbelreihe über die 18 Plätze hinaus, sie stehen hinter den Lampen
const RARE = NATURE_FURN.splice(NATURE_FURN.indexOf('block.sky_globe'), 4);
const ROWS = [[...LIGHTS, ...RARE], NATURE_FURN, BUILD, FAMILIES.shingle, FAMILIES.plaster, FAMILIES.wool];
const LAMPS = NEW.filter((id) => B.BLOCKS.find((d) => d.id === id).light > 0);

const run = runDir('7b');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString(), newBlocks: NEW.length };
const browser = await launch();
const A = await openContext(browser, { width: 1200, height: 680 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const shotFile = (name, type = 'jpeg') => page.screenshot({ path: path.join(run.dir, name), clip: { x: 0, y: 0, width: 1200, height: 680 }, ...(type === 'jpeg' ? { type, quality: 90 } : { type }) });

// CIE-Lab-Abstand (ΔE76) zweier sRGB-Farben
function lab([r, g, b]) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const [R, G, Bl] = [lin(r), lin(g), lin(b)];
  const f = (v) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116);
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * Bl) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * Bl), z = f((0.0193 * R + 0.1192 * G + 0.9505 * Bl) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const dE = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const short = (id) => id.slice(6);

try {
  t.check('Neue Arten: 77 nach dem letzten Block des Basisstands, alle mit Gruppe', NEW.length === 77 && B.BLOCKS.length - OLD >= 77, `${NEW.length} neu, ${B.BLOCKS.length} insgesamt`);
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/7b.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 30000 });

  // ---------- 1 · Messwerte ----------
  const m = await ev(() => T.measure());
  metrics.atlas = m;
  t.note(`Grafik: ${m.gl}`);
  t.note(`Atlas alt: ${m.alt.blocks} Blöcke, ${m.alt.layers} Ebenen à ${m.alt.size}², ${m.alt.bytes} B, Aufbau ${m.alt.atlasMs} ms, Renderer bis zum ersten Bild ${m.alt.startMs} ms`);
  t.note(`Atlas vor 7B (mit 7W): ${m.vor7b.blocks} Blöcke, ${m.vor7b.layers} Ebenen, ${m.vor7b.bytes} B, Aufbau ${m.vor7b.atlasMs} ms, Renderer bis zum ersten Bild ${m.vor7b.startMs} ms`);
  t.note(`Atlas neu: ${m.neu.blocks} Blöcke, ${m.neu.layers} Ebenen à ${m.neu.size}², ${m.neu.bytes} B, Aufbau ${m.neu.atlasMs} ms, Renderer bis zum ersten Bild ${m.neu.startMs} ms`);
  t.check('Atlas: Ebenen der neuen Palette unter MAX_ARRAY_TEXTURE_LAYERS', m.neu.layers <= m.maxLayers, `${m.neu.layers} von ${m.maxLayers} (WebGL-2-Mindestwert 256)`);
  t.check('Atlas: alte Palette unverändert 78 Ebenen', m.alt.layers === 78, String(m.alt.layers));
  t.check('Anlaufzeit des Renderers mit der neuen Palette unter 1 s', m.neu.startMs < 1000, `${m.neu.startMs} ms`);

  // ---------- 2 · Musterwand ----------
  await ev(() => T.create());
  const DAY = 720, NIGHT = 1380;
  const CAMS = {
    full: { eye: [25.5, 6.5, 41], yaw: 0, pitch: 0, fovY: 1.2 },
    left: { eye: [16.5, 6.5, 31], yaw: 0, pitch: 0, fovY: 1.2 },
    right: { eye: [34.5, 6.5, 31], yaw: 0, pitch: 0, fovY: 1.2 },
  };
  const wallRun = await ev(async ({ rows, cams, DAY, NIGHT }) => {
    const out = { empty: {}, full: {} };
    const sample = (slots) => slots.map((s) => ({ id: s.id, rect: T.frontRect(s.pos, 0.08, 0.92), inner: T.frontRect(s.pos, 0.25, 0.75) }));
    // leere Wand (gleiche Laternen) als Vergleich
    const empty = T.wall(rows, { with: false });
    T.build(empty.edits);
    if (!await T.waitIdle()) return { error: 'leere Wand: Netze nicht fertig' };
    const imgs = {};
    for (const [tag, minute] of [['day', DAY], ['night', NIGHT]]) {
      await T.shot({ camera: cams.left, sky: T.skyAt(minute), time: 1 });
      await T.shot({ camera: cams.left, sky: T.skyAt(minute), time: 1 });
      imgs[`left-${tag}`] = T.img;
      await T.shot({ camera: cams.right, sky: T.skyAt(minute), time: 1 });
      await T.shot({ camera: cams.right, sky: T.skyAt(minute), time: 1 });
      imgs[`right-${tag}`] = T.img;
    }
    const full = T.wall(rows);
    T.build(full.edits);
    if (!await T.waitIdle()) return { error: 'Musterwand: Netze nicht fertig' };
    const res = [];
    for (const [tag, minute] of [['day', DAY], ['night', NIGHT]]) {
      for (const side of ['left', 'right']) {
        await T.shot({ camera: cams[side], sky: T.skyAt(minute), time: 1 });
        await T.shot({ camera: cams[side], sky: T.skyAt(minute), time: 1 });
        const img = T.img;
        const base = imgs[`${side}-${tag}`];
        const cx = cams[side].eye[0];
        for (const s of full.slots) {
          if (Math.abs(s.pos[0] + 0.5 - cx) > 9) continue;
          const rect = T.frontRect(s.pos, 0.08, 0.92), inner = T.frontRect(s.pos, 0.25, 0.75);
          // helle Texel (Flamme, Glas im Laternenlicht): Anteil über Luma 200 mit und ohne Block
          let hot = 0, hot0 = 0, n = 0;
          for (let y = Math.floor(rect[1]); y < Math.ceil(rect[3]); y++) for (let x = Math.floor(rect[0]); x < Math.ceil(rect[2]); x++) {
            const o = (y * img.w + x) * 4;
            n++;
            if (T.luma([img.px[o], img.px[o + 1], img.px[o + 2]]) > 200) hot++;
            if (T.luma([base.px[o], base.px[o + 1], base.px[o + 2]]) > 200) hot0++;
          }
          res.push({ tag, id: s.id, changed: T.diff(img, base, rect), mean: T.region(img, inner), hot: hot / n, hot0: hot0 / n, px: Math.round((rect[2] - rect[0]) * (rect[3] - rect[1])) });
        }
      }
    }
    return { res };
  }, { rows: ROWS, cams: CAMS, DAY, NIGHT });
  if (wallRun.error) throw new Error(wallRun.error);
  for (const [tag, minute] of [['tag', DAY], ['nacht', NIGHT]]) {
    for (const side of ['full', 'left', 'right']) {
      await ev(async ({ cam, minute }) => { await T.shot({ camera: cam, sky: T.skyAt(minute), time: 1 }); await T.shot({ camera: cam, sky: T.skyAt(minute), time: 1 }); }, { cam: CAMS[side], minute });
      await shotFile(`1-musterwand-${side === 'full' ? 'ganz' : side === 'left' ? 'links' : 'rechts'}-${tag}.jpg`);
    }
  }
  const W = wallRun.res;
  const at = (tag, id) => W.find((r) => r.tag === tag && r.id === id);
  const unseen = NEW.filter((id) => !(at('day', id)?.changed > 0.05));
  t.check('Musterwand: alle 77 Arten bei Tag sichtbar (über 5 % der Fläche anders als die leere Wand)', unseen.length === 0, unseen.length ? `nicht sichtbar: ${unseen.map(short).join(', ')}` : `kleinster Anteil ${Math.min(...NEW.map((id) => at('day', id).changed)).toFixed(2)} (${short(NEW.reduce((a, b) => (at('day', a).changed < at('day', b).changed ? a : b)))})`);
  const unseenN = NEW.filter((id) => !(at('night', id)?.changed > 0.05));
  t.check('Musterwand: alle 77 Arten nachts sichtbar', unseenN.length === 0, unseenN.map(short).join(', '));
  metrics.families = {};
  for (const [f, ids] of Object.entries(FAMILIES)) {
    const res = {};
    for (const tag of ['day', 'night']) {
      let min = Infinity, pair = '';
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
        const d = dE(at(tag, ids[i]).mean.rgb, at(tag, ids[j]).mean.rgb);
        if (d < min) { min = d; pair = `${short(ids[i])}/${short(ids[j])}`; }
      }
      res[tag] = { min: +min.toFixed(1), pair, colors: Object.fromEntries(ids.map((id) => [short(id), at(tag, id).mean.rgb])) };
    }
    metrics.families[f] = res;
    t.check(`Farben ${f}: bei Tag paarweise unterscheidbar (gerenderte Mittelfarbe, ΔE ≥ 10)`, res.day.min >= 10, `kleinster Abstand ${res.day.min} (${res.day.pair})`);
    t.check(`Farben ${f}: nachts im Laternenlicht unterscheidbar (ΔE ≥ 6)`, res.night.min >= 6, `kleinster Abstand ${res.night.min} (${res.night.pair})`);
  }
  // alle neuen Arten untereinander nachts (Mittelfarbe des inneren Ausschnitts): nur Paare melden
  {
    const solid = NEW.filter((id) => !inFam.has(id));
    let min = Infinity, pair = '';
    for (let i = 0; i < NEW.length; i++) for (let j = i + 1; j < NEW.length; j++) {
      if (inFam.has(NEW[i]) && inFam.has(NEW[j])) continue;
      const d = dE(at('night', NEW[i]).mean.rgb, at('night', NEW[j]).mean.rgb) + Math.abs(at('night', NEW[i]).mean.std - at('night', NEW[j]).mean.std);
      if (d < min) { min = d; pair = `${short(NEW[i])}/${short(NEW[j])}`; }
    }
    metrics.nightMinOther = { min: +min.toFixed(1), pair, others: solid.length };
    t.note(`Nachts kleinster Abstand (ΔE + Streuung) über alle übrigen Paare: ${min.toFixed(1)} (${pair})`);
  }
  const dark = LAMPS.filter((id) => !(at('night', id).hot > at('night', id).hot0 + 0.01 || (B.BLOCKS.find((d) => d.id === id).light > 0 && at('night', id).mean.luma >= 0.8 * at('day', id).mean.luma)));
  t.check('Musterwand: alle neuen Lampen leuchten nachts selbst (helle Texel oder Helligkeit wie bei Tag)', dark.length === 0, dark.length ? dark.map(short).join(', ') : LAMPS.map((id) => `${short(id)} ${(at('night', id).hot * 100).toFixed(0)} %`).join(', '));
  metrics.wall = W.map((r) => ({ tag: r.tag, id: short(r.id), changed: +r.changed.toFixed(3), rgb: r.mean.rgb, std: +r.mean.std.toFixed(1), hot: +r.hot.toFixed(3), px: r.px }));

  // ---------- 3 · Lichtbahnen ----------
  const laneIds = [...LAMPS].sort((a, b) => B.BLOCKS.find((d) => d.id === a).light - B.BLOCKS.find((d) => d.id === b).light);
  laneIds.push('block.lantern', null);
  const laneRun = await ev(async ({ ids, NIGHT }) => {
    const { edits, lanes } = T.lanes(ids);
    T.build(edits);
    if (!await T.waitIdle()) return { error: 'Lichtbahnen: Netze nicht fertig' };
    const cx = lanes[Math.floor(lanes.length / 2)].x + 0.5;
    const camera = { eye: [cx, 92, 17.5], yaw: 0, pitch: -1.5, fovY: 0.42 };
    // dunkle Nacht: Himmelslicht 0,05 statt 0,4, damit das Lampenlicht bis in die schwachen Stufen sichtbar bleibt
    const sky = { ...T.skyAt(NIGHT), light: 0.05 };
    await T.shot({ camera, sky, time: 1 });
    await T.shot({ camera, sky, time: 1 });
    const img = T.img;
    const ref = lanes[lanes.length - 1];
    const sample = (x, z) => { const q = T.project([x + 0.5, 1, z + 0.5], camera); return T.region(img, [q[0] - 3, q[1] - 3, q[0] + 4, q[1] + 4]).rgb; };
    return {
      camera,
      lanes: lanes.slice(0, -1).map((l) => {
        const prof = [];
        for (let d = 1; d <= 20; d++) {
          const a = sample(l.x, l.z0 + d), b = sample(ref.x, ref.z0 + d);
          prof.push(Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]));
        }
        let lit = 0;
        for (let d = 1; d <= 20; d++) if (prof[d - 1] > 6) lit = d;
        return { id: l.id, light: l.light, lit, prof, local: [1, 2, 3].map((d) => T.world.lightAt(l.x, 1, l.z0 + d).local) };
      }),
    };
  }, { ids: laneIds, NIGHT });
  if (laneRun.error) throw new Error(laneRun.error);
  await shotFile('2-lichtbahnen-nacht.jpg');
  const lantern = laneRun.lanes.find((l) => l.id === 'block.lantern');
  const off = lantern.lit - lantern.light;
  metrics.lanes = laneRun.lanes.map((l) => ({ id: short(l.id), light: l.light, lit: l.lit, profile: l.prof }));
  t.note(`Lichtbahnen (Wert → sichtbar beleuchtete Bodenfelder vor dem Nachthimmel): ${laneRun.lanes.map((l) => `${short(l.id)} ${l.light}→${l.lit}`).join(', ')}`);
  const wrongLocal = laneRun.lanes.filter((l) => l.local.some((v, i) => v !== Math.max(0, l.light - i - 1)));
  t.check('Lichtbahnen: Lichtfeld der Welt hat L − Abstand vor jeder Lampe', wrongLocal.length === 0, wrongLocal.map((l) => `${short(l.id)} ${l.local}`).join(', '));
  const badReach = laneRun.lanes.filter((l) => l.id !== 'block.lantern' && Math.abs((l.lit - l.light) - off) > 1);
  t.check('Lichtbahnen: jede neue Lampe reicht im Bild so weit wie ihr Wert (gegenüber der Laterne, ±1 Feld)', badReach.length === 0,
    badReach.length ? badReach.map((l) => `${short(l.id)} ${l.light}→${l.lit}, erwartet ${l.light + off}`).join(', ') : `Laterne 14→${lantern.lit}, Abstand Wert − sichtbar ${-off}`);

  // ---------- 4 · Zimmer ----------
  const tDay = C.tickAt(3, 14, 20), tNight = C.tickAt(3, 23, 0);
  const expect = (tick) => { const x = C.timeOf(tick); return B.clockReading({ ...x, ...C.calendarOf(x.day) }).text; };
  const ROOM = { eye: [14.5, 4.2, 26.5], yaw: 0, pitch: -0.16, fovY: 0.95 };
  const NEAR = { eye: [13.2, 3.4, 18.8], yaw: 0.05, pitch: -0.3, fovY: 1.0 };
  const roomRun = await ev(async ({ ROOM, NEAR, tDay, tNight }) => {
    const out = {};
    const area = () => T.quadRect([[10, 1, 10], [19, 1, 10], [10, 5, 10], [19, 5, 10], [10, 1, 17], [19, 1, 17]], ROOM, 0);
    T.build(T.room({ lights: false }));
    if (!await T.waitIdle()) return { error: 'Zimmer ohne Leuchten: Netze nicht fertig' };
    const n = T.clock(tNight);
    await T.shot({ camera: ROOM, sky: T.skyAt(n.minute), time: 1 });
    await T.shot({ camera: ROOM, sky: T.skyAt(n.minute), time: 1 });
    out.darkNight = T.region(T.img, area()).luma;
    T.build(T.room());
    if (!await T.waitIdle()) return { error: 'Zimmer: Netze nicht fertig' };
    await T.shot({ camera: ROOM, sky: T.skyAt(n.minute), time: 1 });
    await T.shot({ camera: ROOM, sky: T.skyAt(n.minute), time: 1 });
    out.litNight = T.region(T.img, area()).luma;
    out.night = n.reading;
    out.text = { night: document.getElementById('clock').textContent };
    return out;
  }, { ROOM, NEAR, tDay, tNight });
  if (roomRun.error) throw new Error(roomRun.error);
  await shotFile('3-zimmer-nacht.jpg');
  const view = async (cam, tick, file) => {
    const r = await ev(async ({ cam, tick }) => { const c = T.clock(tick); await T.shot({ camera: cam, sky: T.skyAt(c.minute), time: 1 }); await T.shot({ camera: cam, sky: T.skyAt(c.minute), time: 1 }); return document.getElementById('clock').textContent; }, { cam, tick });
    await shotFile(file);
    return r;
  };
  const dayText = await view(ROOM, tDay, '3-zimmer-tag.jpg');
  await view(NEAR, tDay, '3-zimmer-nah-tag.jpg');
  await view(NEAR, tNight, '3-zimmer-nah-nacht.jpg');
  await view({ eye: [3.5, 7, 30], yaw: -0.55, pitch: -0.3, fovY: 1.0 }, tNight, '3-garten-nacht.jpg');
  await view({ eye: [3.5, 7, 30], yaw: -0.55, pitch: -0.3, fovY: 1.0 }, tDay, '3-garten-tag.jpg');
  metrics.room = { ...roomRun, dayText };
  t.check('Uhr: Anzeige bei Tag wie clockReading aus timeOf und calendarOf', dayText === `Pendeluhr: ${expect(tDay)}`, dayText);
  t.check('Uhr: Anzeige nachts wie clockReading', roomRun.text.night === `Pendeluhr: ${expect(tNight)}` && roomRun.night.part === 'Nacht', roomRun.text.night);
  t.check('Zimmer: Leuchten erhellen das Zimmer nachts (mittlere Helligkeit mit / ohne Leuchten ≥ 1,15)', roomRun.litNight >= 1.15 * roomRun.darkNight,
    `${roomRun.litNight.toFixed(1)} / ${roomRun.darkNight.toFixed(1)} = ${(roomRun.litNight / roomRun.darkNight).toFixed(2)}`);
  await ev(() => T.hideClock());

  // ---------- 5 · Symbole ----------
  const groups = B.groupIds(NEW);
  metrics.groups = groups.map((g) => ({ id: g.id, name: g.name, count: g.ids.length }));
  t.check('Gruppen der Leiste: alle neuen Arten in Natur, Baustoff, Farbe, Möbel, Licht', groups.reduce((s, g) => s + g.ids.length, 0) === NEW.length && groups.every((g) => B.BLOCK_GROUPS.some((x) => x.id === g.id)),
    groups.map((g) => `${g.name} ${g.ids.length}`).join(', '));
  const WILD = B.BLOCKS.slice(OLD, B.BLOCKS.findIndex((d) => d.id === NEW[0])).map((d) => d.id);
  const icons = await ev((groups) => T.icons(groups), [...groups, { id: 'other', name: 'Andere Pakete vor 7B (ohne Gruppe, Rückfall über groupOf)', ids: WILD }]);
  await page.setViewportSize({ width: 1200, height: 1000 });
  await page.screenshot({ path: path.join(run.dir, '4-symbole.png'), fullPage: true });
  const wildIcons = icons.filter((i) => WILD.includes(i.id));
  t.check(`Symbole: auch die ${WILD.length} Blöcke anderer Pakete vor 7B (7W) haben Würfelsymbole aus dem Atlas`, wildIcons.length === WILD.length && wildIcons.every((i) => i.image.includes('data:image/png')), WILD.map(short).join(', '));
  const noImg = icons.filter((i) => !i.image.includes('data:image/png'));
  t.check('Symbole: jede neue Art hat ein Würfelsymbol aus dem Atlas und einen Namen', noImg.length === 0 && icons.every((i) => i.name && !i.name.startsWith('block.')), noImg.map((i) => short(i.id)).join(', '));
  t.check('Symbole: alle verschieden', new Set(icons.map((i) => i.image)).size === icons.length, `${new Set(icons.map((i) => i.image)).size} von ${icons.length}`);
  metrics.otherGroups = WILD.map((id) => `${short(id)}→${B.groupOf(id)}`);
  logs.push(...A.logs);
} catch (err) {
  t.check(`Ablauf ohne Ausnahme: ${err.message}`, false);
  await A.shot(path.join(run.dir, 'fehler.png'));
  logs.push(...A.logs);
} finally {
  await A.close();
  await closeAll(browser);
}

const failed = t.done(logs);
fs.writeFileSync(path.join(run.dir, 'messwerte.json'), `${JSON.stringify(metrics, null, 2)}\n`);
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/7b.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
