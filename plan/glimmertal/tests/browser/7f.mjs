// 7f.mjs — Glimmertal: Pflanzen und Glimmerwesen (7F), Prüftor im echten Renderer:  node plan/glimmertal/tests/browser/7f.mjs
// Vertrag: technik.md 16.4 und 11.9. Testseite browser/pages/7f.html lädt renderer.js, render/actors.js und sim/farm.js wie die App.
//  1  Bildtafel: alle 24 neuen Pflanzen in vier Stufen und tot; jede Stufe sichtbar, Stufen und Arten unterscheidbar.
//  2  Obstbaum durch das Jahr: Kirsche, Birne, Apfel an acht Tagen über zwei Jahre (Stufen aus dem Baummodell, das unit/7f prüft).
//  3  Glimmerwesen neben ihrer Figur bei Tag und bei Nacht, nachts leuchtend; Wesen folgt einer laufenden Figur; wilde Wesen
//     über reifen Glimmerpflanzen; Nahaufnahmen für den Augenschein.
//  4  Zeichenzeit: volles Feld (200 Felder) mit neuen Pflanzen gegen dasselbe Feld mit den 16 bisherigen, dazu drei Wesen.
// Ergebnis, Protokoll, Messwerte und Bilder (JPEG) landen in berichte/7f/<lauf>/.

import fs from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, WHERE, assertServer, launch, openContext, runDir, tally, closeAll, mod } from '../lib.mjs';

const CF = await import(mod('glimmer/content/farm.js'));
const { tickAt, calendarOf } = await import(mod('glimmer/sim/clock.js'));
await assertServer();

const run = runDir('7f');
const t = tally();
const logs = [];
const metrics = { base: BASE, root: WHERE, when: new Date().toISOString() };
const browser = await launch();
const A = await openContext(browser, { width: 820, height: 520 });
const { page } = A;
const ev = (fn, arg) => page.evaluate(fn, arg);
const shotFile = (name) => page.locator('#c').screenshot({ path: path.join(run.dir, name), type: 'jpeg', quality: 88 });
const saveData = (name, url) => fs.writeFileSync(path.join(run.dir, name), Buffer.from(url.split(',')[1], 'base64'));
const pct = (v) => `${(v * 100).toFixed(1)} %`;

const NEW = CF.CROPS.slice(16);
const ANNUAL = NEW.filter((c) => !c.tree).map((c) => c.id);
const TREES = NEW.filter((c) => c.tree);
const names = Object.fromEntries(NEW.map((c) => [c.id, c.name]));

/** Baum am Tag 1 gesetzt, täglich gegossen, nie geerntet: { stage, ripe } am Morgen von Tag day (wie sim/farm.js treeMorning). */
function treeAt(c, day) {
  let days = 0, ripe = false;
  for (let d = 2; d <= day; d++) {
    const season = calendarOf(d).season;
    if (days < c.days && season !== 'winter') days += 1;
    if (days >= c.days) ripe = c.seasons.includes(season);
  }
  return { stage: ripe ? 3 : CF.stageOf(c, days), days, ripe };
}
const MOMENTS = [8, 18, 24, 34, 48, 64, 74, 90].map((day) => ({ day, ...calendarOf(day) }));
const SEASON_DE = { spring: 'Frühling', summer: 'Sommer', autumn: 'Herbst', winter: 'Winter' };

try {
  await page.goto(`${BASE}/plan/glimmertal/tests/browser/pages/7f.html`);
  await page.waitForFunction(() => window.ready === true, null, { timeout: 20000 });
  metrics.gl = await ev(() => {
    const gl = document.getElementById('c').getContext('webgl2');
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    return dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  t.note(`Grafik: ${metrics.gl}`);
  await ev(() => T.create());

  // ---------- 1 · Bildtafel ----------
  const s1 = await ev(async ({ ids, names }) => {
    const sky = T.skyAt(720);
    const out = [];
    const tiles = [];
    const ripe = {};
    const W = T.sheetWorld(['crop.carrot'], 2);
    T.build(W.world);
    await T.waitIdle();
    const field = W.props.find((p) => p.kind === 'field' && p.pos[0] === 0);
    for (const id of ids) {
      const tree = T.CF.cropById(id).tree;
      const camera = tree ? { eye: [0.5, 2.5, 4.6], yaw: 0, pitch: -0.12, fovY: 1.0 } : { eye: [0.5, 1.85, 1.75], yaw: 0, pitch: -0.5, fovY: 0.9 };
      const cell = tree ? T.boxRect([-0.5, 1, -0.5], [1.5, 3.6, 1.5], camera) : T.boxRect([0.1, 1, 0.1], [0.9, 1.8, 0.9], camera);
      await T.shot({ camera, sky, time: 1, props: [field] });
      await T.shot({ camera, sky, time: 1, props: [field] });
      const none = T.img;
      const st = [];
      for (let s = 0; s <= 4; s++) {
        await T.shot({ camera, sky, time: 1, props: [field, { kind: 'crop', pos: [0, 0, 0], id, stage: Math.min(3, s), dead: s === 4 }] });
        st.push(T.img);
      }
      ripe[id] = { img: st[3], cell };
      const seen = st.map((img) => T.diff(none, img, cell, 30));
      let minStage = Infinity;
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 5; j++) minStage = Math.min(minStage, T.diff(st[i], st[j], cell, 30));
      const crop = [Math.max(0, cell[0] - 10), Math.max(0, cell[1] - 10), Math.min(800, cell[2] + 10), Math.min(500, cell[3] + 10)];
      const sq = (r) => { const w = r[2] - r[0], h = r[3] - r[1], m = Math.max(w, h); const cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2; return [cx - m / 2, cy - m / 2, cx + m / 2, cy + m / 2]; };
      st.forEach((img, s) => tiles.push({ img, rect: sq(crop), label: s === 0 ? names[id] : s === 4 ? 'tot' : `Stufe ${s}` }));
      out.push({ id, seen, minStage, height: T.region(st[3], cell).n });
    }
    // Arten untereinander: reife Bilder derselben Zelle vergleichen (gleiche Kamera je Wuchsform)
    let minKind = Infinity, pair = '';
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const a = ripe[ids[i]], b = ripe[ids[j]];
      if (T.CF.cropById(ids[i]).tree !== T.CF.cropById(ids[j]).tree) continue;
      const d = T.diff(a.img, b.img, a.cell, 30);
      if (d < minKind) { minKind = d; pair = `${ids[i]} / ${ids[j]}`; }
    }
    const sheets = [];
    for (let k = 0; k < tiles.length; k += 60) sheets.push(T.compose(tiles.slice(k, k + 60), { cols: 10, tw: 120, th: 120 }));
    return { rows: out, minKind, pair, sheets };
  }, { ids: NEW.map((c) => c.id), names });
  s1.sheets.forEach((url, i) => saveData(`1-bildtafel-${i + 1}.jpg`, url));
  metrics.bildtafel = { rows: s1.rows, minKind: s1.minKind, pair: s1.pair };
  // Schwellen wie 2r: Keim klein, aber da (> 0,2 % der Zelle), ab Stufe 1 und tot mehr als 0,4 %
  const hidden = s1.rows.filter((r) => !(r.seen[0] > 0.002 && r.seen.slice(1).every((v) => v > 0.004)));
  t.check('Bildtafel: alle 24 neuen Pflanzen in jeder Stufe und tot sichtbar', hidden.length === 0,
    hidden.map((r) => `${r.id} ${r.seen.map(pct).join('/')}`).join('; ') || `Keim mindestens ${pct(Math.min(...s1.rows.map((r) => r.seen[0])))}`);
  const flat = s1.rows.filter((r) => r.minStage < 0.003);
  t.check('Bildtafel: die vier Stufen und tot je Art voneinander unterscheidbar (je Paar mindestens 0,3 % der Zelle anders)', flat.length === 0,
    flat.map((r) => `${r.id} ${pct(r.minStage)}`).join('; ') || `kleinster Unterschied ${pct(Math.min(...s1.rows.map((r) => r.minStage)))}`);
  const grow = s1.rows.filter((r) => !(r.seen[3] > r.seen[0] * 1.5));
  t.check('Bildtafel: reif deutlich größer als Keim oder Setzling', grow.length === 0, grow.map((r) => `${r.id} ${pct(r.seen[0])} → ${pct(r.seen[3])}`).join('; '));
  t.check('Bildtafel: reife Arten untereinander unterscheidbar (gleiche Zelle, gleiche Kamera)', s1.minKind > 0.02, `ähnlichstes Paar ${s1.pair}: ${pct(s1.minKind)} verschieden`);

  // ---------- 2 · Obstbaum durch das Jahr ----------
  const plan = MOMENTS.map((m) => ({ ...m, trees: TREES.map((c) => ({ id: c.id, ...treeAt(c, m.day) })) }));
  metrics.baumjahr = plan.map((m) => ({ day: m.day, year: m.year, season: m.season, trees: m.trees.map((x) => `${x.id.slice(5)} ${x.ripe ? 'reif' : `Stufe ${x.stage}`} (${x.days} Tage)`) }));
  const s2 = await ev(async ({ plan, SEASON_DE }) => {
    const W = T.treeWorld();
    T.build(W.world);
    await T.waitIdle();
    const camera = { eye: [4.5, 2.9, 7.0], yaw: 0, pitch: -0.1, fovY: 1.0 };
    const tiles = [];
    const looks = [];
    const xs = [0, 4, 8];
    const minute = { spring: 600, summer: 720, autumn: 900, winter: 780 };
    for (const m of plan) {
      const props = m.trees.flatMap((tr, i) => [{ kind: 'field', pos: [xs[i], 0, 0] }, { kind: 'crop', pos: [xs[i], 0, 0], id: tr.id, stage: tr.stage }]);
      const scene = { camera, sky: T.skyAt(minute[m.season]), time: 1, props, season: m.season };
      const bare = { ...scene, props: props.filter((p) => p.kind === 'field') };
      await T.shot(bare); await T.shot(bare);
      const empty = T.img;
      await T.shot(scene); await T.shot(scene);
      looks.push(m.trees.map((tr, i) => ({ id: tr.id, stage: tr.stage, img: T.img, empty, rect: T.boxRect([xs[i] - 1, 1, -1], [xs[i] + 2, 3.6, 2], camera) })));
      tiles.push({ img: T.img, label: `Jahr ${m.year} · Tag ${m.day} · ${SEASON_DE[m.season]}: ${m.trees.map((tr) => (tr.ripe ? 'reif' : ['Setzling', 'Jungbaum', 'ausgewachsen'][tr.stage])).join(' / ')}` });
    }
    // je Baum: sichtbare Fläche je Stufe, Unterschied reif gegen ausgewachsen
    const byStage = {};
    for (const row of looks) for (const tr of row) {
      (byStage[tr.id] ??= {})[tr.stage] ??= { seen: T.diff(tr.empty, tr.img, tr.rect, 30), img: tr.img, rect: tr.rect };
    }
    const out = {};
    for (const [id, s] of Object.entries(byStage)) {
      out[id] = { stages: Object.keys(s).map(Number), seen: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.seen])), fruit: s[2] && s[3] ? T.diff(s[2].img, s[3].img, s[3].rect, 30) : 0 };
    }
    return { out, sheet: T.compose(tiles, { cols: 2, tw: 400, th: 250 }) };
  }, { plan, SEASON_DE });
  saveData('2-obstbaum-jahr.jpg', s2.sheet);
  metrics.baum = s2.out;
  for (const c of TREES) {
    const r = s2.out[c.id];
    t.check(`Obstbaum ${c.name}: Setzling, Jungbaum, ausgewachsen und mit Früchten im Jahreslauf, jede Stufe sichtbar und größer`,
      r.stages.length === 4 && r.seen[0] > 0.002 && r.seen[1] > r.seen[0] * 1.5 && r.seen[2] > r.seen[1] && r.fruit > 0.02,
      `Fläche ${[0, 1, 2, 3].map((s) => pct(r.seen[s] ?? 0)).join(' / ')}, Früchte ändern ${pct(r.fruit)}`);
  }
  t.note(`Baumkalender: ${metrics.baumjahr.map((m) => `Tag ${m.day} ${m.trees.join(', ')}`).join(' · ')}`);

  // ---------- 3 · Glimmerwesen ----------
  const day = tickAt(10, 12), night = tickAt(10, 22);
  const s3 = await ev(async ({ day, night }) => {
    const W = T.petWorld();
    T.build(W.world);
    await T.waitIdle();
    const records = {
      story: { finale: { done: ['abspann'] } },
      pet: { a: { kind: 'pet.fox', mood: 4, since: 3 }, b: { kind: 'pet.moth', mood: 3, since: 3, gift: { itemId: 'item.honey', count: 1 } }, c: { kind: 'pet.hedgehog', mood: 2, since: 4 } },
      field: W.fields,
    };
    const actors = [
      { id: 'a', slot: 1, pos: [-3.0, 1, 2.5], yaw: Math.PI + 0.6, pitch: 0 },
      { id: 'b', slot: 2, pos: [1.0, 1, 2.8], yaw: Math.PI, pitch: 0 },
      { id: 'c', slot: 1, pos: [4.5, 1, 2.5], yaw: Math.PI + 0.25, pitch: 0 },
    ];
    const camera = { eye: [0.3, 3.4, 8.6], yaw: 0, pitch: -0.3, fovY: 1.1 };
    const res = {};
    const shots = {};
    for (const [name, tick, minute] of [['tag', day, 720], ['nacht', night, 1320]]) {
      const pets = T.SF.petProps({ records, actors, tick });
      const wild = T.SF.wildPetProps({ records, tick });
      const base = { camera, sky: T.skyAt(minute), time: 2, actors };
      const fieldProps = W.props;
      await T.shot({ ...base, props: fieldProps }); await T.shot({ ...base, props: fieldProps });
      const none = T.img;
      await T.shot({ ...base, props: [...fieldProps, ...pets, ...wild] }); await T.shot({ ...base, props: [...fieldProps, ...pets, ...wild] });
      const all = T.img;
      shots[name] = all;
      res[name] = {
        pets: pets.map((p) => {
          const owner = actors.find((a) => a.id === p.owner);
          const lift = T.CF.petById(p.id).fly ? 0.15 : 0;
          const rect = T.boxRect([p.pos[0] - 0.35, p.pos[1] - lift, p.pos[2] - 0.35], [p.pos[0] + 0.35, p.pos[1] + 0.7 - lift, p.pos[2] + 0.35], camera);
          const fig = T.boxRect([owner.pos[0] - 0.3, 1, owner.pos[2] - 0.3], [owner.pos[0] + 0.3, 2.8, owner.pos[2] + 0.3], camera);
          const pc = T.project(p.pos, camera), oc = T.project(owner.pos, camera);
          const bright = (r, g, b) => T.luma([r, g, b]) > 140;
          return { id: p.id, seen: T.diff(none, all, rect, 30), luma: T.region(all, rect).luma, peak: T.region(all, rect).peak, bright: T.region(all, rect, bright).hits, figLuma: T.region(all, fig).luma, figPeak: T.region(all, fig).peak, grass: T.region(none, rect).luma, side: (pc[0] - oc[0]) * Math.cos(owner.yaw), gap: Math.hypot(p.pos[0] - owner.pos[0], p.pos[2] - owner.pos[2]) };
        }),
        wild: wild.map((w) => ({ id: w.id, seen: T.diff(none, all, T.boxRect([w.pos[0] - 0.4, w.pos[1] - 0.2, w.pos[2] - 0.4], [w.pos[0] + 0.4, w.pos[1] + 0.8, w.pos[2] + 0.4], camera), 30) })),
      };
    }
    // Folgen: Figur a läuft vier Blöcke nach links, die Haltung kommt jedes Bild aus petProps (reine Anzeige)
    T.create(); T.build(W.world); await T.waitIdle();
    const walker = { id: 'a', slot: 1, pos: [2.5, 1, 1.5], yaw: Math.PI / 2, pitch: 0 };
    let pet = null;
    for (let k = 0; k <= 60; k++) {
      walker.pos = [2.5 - Math.min(4, k * 0.1), 1, 1.5];
      const tick = day + k * 0.5;
      pet = T.SF.petProps({ records: { pet: { a: records.pet.a } }, actors: [walker], tick })[0];
      await T.shot({ camera, sky: T.skyAt(720), time: 2 + k / 30, actors: [{ ...walker }], props: [...W.props, pet] });
    }
    const after = T.img;
    await T.shot({ camera, sky: T.skyAt(720), time: 4, actors: [{ ...walker }], props: W.props });
    const noPet = T.img;
    const rectAt = (p) => T.boxRect([p[0] - 0.35, 1, p[2] - 0.35], [p[0] + 0.35, 1.7, p[2] + 0.35], camera);
    const follow = { atPet: T.diff(noPet, after, rectAt(pet.pos), 30), atStart: T.diff(noPet, after, rectAt([3.35, 1, 1.05]), 30), pet: pet.pos, owner: walker.pos };
    // Bilder: Übersicht Tag und Nacht, Nahaufnahmen
    const tiles = [{ img: shots.tag, label: 'Tag: Funkelfuchs, Lichtfalter (Mitbringsel), Moosigel neben ihren Figuren' }, { img: shots.nacht, label: 'Nacht 22 Uhr: dieselben Wesen, dazu wilde über den reifen Glimmerpflanzen' }];
    const close = [];
    for (const [minute, tick, label] of [[720, day, 'Tag'], [1320, night, 'Nacht']]) {
      const pets = T.SF.petProps({ records, actors, tick });
      for (const p of pets) {
        const cam = { eye: [p.pos[0] - 0.3, p.pos[1] + 0.75, p.pos[2] + 1.7], yaw: -0.2, pitch: -0.38, fovY: 0.75 };
        T.create(); T.build(W.world); await T.waitIdle();
        const sc = { camera: cam, sky: T.skyAt(minute), time: 3, actors, props: [...W.props, ...pets, ...T.SF.wildPetProps({ records, tick })] };
        await T.shot(sc); await T.shot(sc);
        close.push({ img: T.img, rect: [100, 0, 700, 500], label: `${label}: ${T.CF.petById(p.id).name}` });
      }
    }
    T.create();
    return { res, follow, overview: T.compose(tiles, { cols: 1, tw: 800, th: 500 }), close: T.compose(close, { cols: 3, tw: 360, th: 300 }) };
  }, { day, night });
  saveData('3-wesen-tag-nacht.jpg', s3.overview);
  saveData('4-wesen-nah.jpg', s3.close);
  metrics.wesen = s3.res;
  metrics.folgen = s3.follow;
  for (const name of ['tag', 'nacht']) {
    const r = s3.res[name];
    t.check(`Wesen (${name}): alle drei neben ihrer Figur sichtbar`, r.pets.every((p) => p.seen > 0.08 && p.gap > 0.4 && p.gap < 1.4),
      r.pets.map((p) => `${p.id.slice(4)} ${pct(p.seen)}, ${p.gap.toFixed(2)} Blöcke von der Figur`).join('; '));
  }
  t.check('Wesen: stehen rechts neben ihrer Figur (Figuren schauen zur Kamera, die Wesen also links von ihnen im Bild)',
    s3.res.tag.pets.every((p) => p.side > 10), s3.res.tag.pets.map((p) => `${p.id.slice(4)} ${p.side.toFixed(0)} px`).join(', '));
  const nightPets = s3.res.nacht.pets;
  const dayPets = s3.res.tag.pets;
  // Die Figurfläche enthält von vorn oft das Wesen selbst; verglichen wird daher mit der Wiese an derselben Stelle ohne Wesen.
  t.check('Wesen (nacht): leuchten aus der dunklen Wiese (Spitze mindestens dreifach, mindestens 15 helle Pixel)', nightPets.every((p) => p.peak > p.grass * 3 && p.bright >= 15 && p.luma > p.grass),
    nightPets.map((p) => `${p.id.slice(4)} Spitze ${p.peak.toFixed(0)}, ${p.bright} helle Pixel, Mittel ${p.luma.toFixed(0)}; Figur Spitze ${p.figPeak.toFixed(0)}, Wiese ${p.grass.toFixed(0)}`).join('; '));
  t.note(`am Tag: ${dayPets.map((p) => `${p.id.slice(4)} Mittel ${p.luma.toFixed(0)}, Wiese ${p.grass.toFixed(0)}`).join('; ')}`);
  t.check('Wilde Wesen: nachts über den reifen Glimmerpflanzen, am Tag keine', s3.res.tag.wild.length === 0 && s3.res.nacht.wild.length === 3 && s3.res.nacht.wild.every((w) => w.seen > 0.05),
    `Tag ${s3.res.tag.wild.length}, Nacht ${s3.res.nacht.wild.map((w) => `${w.id.slice(4)} ${pct(w.seen)}`).join(', ')}`);
  t.check('Folgen: nach vier Blöcken Lauf steht das Wesen neben der Figur, nicht am Start', s3.follow.atPet > 0.1 && s3.follow.atStart < 0.02,
    `am Wesen ${pct(s3.follow.atPet)}, am alten Ort ${pct(s3.follow.atStart)}; Figur ${s3.follow.owner.map((v) => v.toFixed(2))}, Wesen ${s3.follow.pet.map((v) => v.toFixed(2))}`);

  // ---------- 4 · Zeichenzeit ----------
  const perf = await ev(async ({ newIds, oldIds }) => {
    const scene = (k) => {
      const a = k * 0.012;
      return { camera: { eye: [Math.sin(a) * 30, 46, Math.cos(a) * 30 - 6], yaw: a, pitch: -0.6, fovY: 1.2 }, sky: T.skyAt(720), time: k / 60 };
    };
    const setup = (ids, pets) => (terrain) => {
      const top = (x, z) => { for (let y = 47; y >= 0; y--) if (terrain(x, y, z)) return y; return 0; };
      const props = [];
      for (let i = 0; i < 200; i++) {
        const x = -10 + (i % 20), z = -14 + Math.floor(i / 20);
        const pos = [x, top(x, z), z];
        props.push({ kind: 'field', pos, wet: i % 3 === 0 });
        props.push({ kind: 'crop', pos, id: ids[i % ids.length], stage: i % 4, dead: i % 37 === 0 });
      }
      const actors = [{ id: 'a', slot: 1, pos: [0.5, top(0, 0) + 1, 0.5], yaw: 0, pitch: 0 }, { id: 'b', slot: 2, pos: [2.5, top(2, 0) + 1, 0.5], yaw: 1, pitch: 0 }, { id: 'c', slot: 1, pos: [-2.5, top(-2, 0) + 1, 0.5], yaw: 2, pitch: 0 }];
      return { props, actors, pets };
    };
    const hof = (k, x) => {
      const s = scene(k);
      const pets = x.pets ? T.SF.petProps({ records: { pet: { a: { kind: 'pet.fox', mood: 4, since: 1 }, b: { kind: 'pet.moth', mood: 3, since: 1 }, c: { kind: 'pet.hedgehog', mood: 3, since: 1 } } }, actors: x.actors, tick: 9000 + k }) : [];
      return { ...s, actors: x.actors, props: [...x.props, ...pets], season: 'summer' };
    };
    const out = [];
    for (const [which, ids, pets] of [['bisher: 16 Arten', oldIds, false], ['neu: 24 Arten', newIds, false], ['neu: 24 Arten und drei Wesen', newIds, true], ['bisher (Wiederholung)', oldIds, false]]) {
      out.push({ which, ...(await T.measure({ scene: hof, setup: setup(ids, pets) })) });
    }
    T.create();
    return out;
  }, { newIds: NEW.map((c) => c.id), oldIds: CF.CROPS.slice(0, 16).map((c) => c.id) });
  metrics.zeichenzeit = perf;
  for (const m of perf) t.note(`Zeichenzeit ${m.which}: draw() ⌀ ${m.cpuAvg.toFixed(3)} ms (p95 ${m.cpuP95.toFixed(3)}), mit GPU-Abschluss ⌀ ${m.syncAvg.toFixed(3)} ms (p95 ${m.syncP95.toFixed(3)}), ${m.triangles} Dreiecke Gelände, ${m.calls.instanced} instanzierte Aufrufe mit ${m.calls.instances} Quadern, ${m.calls.elements} übrige Aufrufe`);
  const old = Math.max(perf[0].cpuAvg, perf[3].cpuAvg);
  const fresh = perf.filter((m) => m.which.startsWith('neu'));
  t.check('Zeichenzeit: volles Feld mit neuen Pflanzen unter 4 ms CPU je Bild', fresh.every((m) => m.cpuAvg < 4), fresh.map((m) => m.cpuAvg.toFixed(2)).join(' / '));
  t.check('Zeichenzeit: neue Pflanzen höchstens 1 ms mehr als die bisherigen', fresh.every((m) => m.cpuAvg < old + 1), `bisher ${old.toFixed(2)}, neu ${fresh.map((m) => m.cpuAvg.toFixed(2)).join(' / ')}`);
  t.check('Zeichenzeit: Pflanzen bleiben instanziert (höchstens 4 Aufrufe)', fresh.every((m) => m.calls.instanced <= 4), fresh.map((m) => `${m.calls.instanced} Aufrufe, ${m.calls.instances} Quader`).join(' / '));
  t.check('Zeichenzeit: mit GPU-Abschluss unter 16 ms', fresh.every((m) => m.syncAvg < 16), fresh.map((m) => m.syncAvg.toFixed(2)).join(' / '));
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
fs.writeFileSync(path.join(run.dir, 'protokoll.txt'), `${[`Lauf ${run.id} · ${BASE} · ${new Date().toISOString()}`, 'node plan/glimmertal/tests/browser/7f.mjs', ...t.lines].join('\n')}\n`);
console.log(`Bericht: ${path.relative(ROOT, run.dir)}`);
process.exit(failed ? 1 : 0);
